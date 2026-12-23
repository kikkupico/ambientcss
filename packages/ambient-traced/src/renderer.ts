/// <reference types="@webgpu/types" />

import { FRAME_BYTES, PRIM_FLOATS, bloomWGSL, denoiseWGSL, presentWGSL, traceWGSL } from "./shaders";
import { TILE } from "./scene";
import type { SceneFrame } from "./scene";

export type FrameInput = {
  origin: readonly [number, number];
  shift: readonly [number, number];
  eye: readonly [number, number];
  eyeZ: number;
  scale: number;
  sample: number;
  spp: number;
  keepHistory: boolean;
  bloom: number;
  exposure: number;
  maxSamples: number;
  denoise: boolean;
};

let shared: Promise<GPUDevice | null> | undefined;

/** One device for every root on the page. */
export function getDevice(): Promise<GPUDevice | null> {
  shared ??= (async () => {
    if (typeof navigator === "undefined" || !navigator.gpu) return null;
    try {
      const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
      const device = (await adapter?.requestDevice()) ?? null;
      // Lost devices are not reusable; let the next mount ask again.
      void device?.lost.then(() => (shared = undefined));
      return device;
    } catch {
      return null;
    }
  })();
  return shared;
}

const STORAGE = 0x80; // GPUBufferUsage.STORAGE
const UNIFORM = 0x40;
const COPY_DST = 0x08;

export class Renderer {
  readonly hdr: boolean;
  private readonly ctx: GPUCanvasContext;
  private readonly trace: GPUComputePipeline;
  private readonly denoise: GPUComputePipeline;
  private readonly bloom: GPUComputePipeline;
  private readonly present: GPURenderPipeline;
  private readonly frame: GPUBuffer;
  private readonly steps: GPUBuffer[];
  private readonly modes: GPUBuffer[];
  private readonly sampler: GPUSampler;
  private buffers: Record<"prims" | "lights" | "tiles" | "lists", GPUBuffer | null> = {
    prims: null,
    lights: null,
    tiles: null,
    lists: null
  };
  private targets: {
    w: number;
    h: number;
    history: [GPUTexture, GPUTexture];
    guide: GPUTexture;
    ping: [GPUTexture, GPUTexture];
    bloom: [GPUTexture, GPUTexture];
  } | null = null;
  private flip = 0;
  private cols = 1;
  private rows = 1;

  static async create(device: GPUDevice, canvas: HTMLCanvasElement): Promise<Renderer> {
    const compute = (code: string, label: string) =>
      device.createComputePipelineAsync({
        label,
        layout: "auto",
        compute: { module: device.createShaderModule({ code, label }), entryPoint: "main" }
      });
    const module = device.createShaderModule({ code: presentWGSL, label: "present" });
    const [trace, denoise, bloom, present] = await Promise.all([
      compute(traceWGSL, "trace"),
      compute(denoiseWGSL, "denoise"),
      compute(bloomWGSL, "bloom"),
      device.createRenderPipelineAsync({
        label: "present",
        layout: "auto",
        vertex: { module, entryPoint: "vs" },
        fragment: { module, entryPoint: "fs", targets: [{ format: "rgba16float" }] }
      })
    ]);
    return new Renderer(device, canvas, trace, denoise, bloom, present);
  }

  private constructor(
    private readonly device: GPUDevice,
    private readonly canvas: HTMLCanvasElement,
    trace: GPUComputePipeline,
    denoise: GPUComputePipeline,
    bloom: GPUComputePipeline,
    present: GPURenderPipeline
  ) {
    this.trace = trace;
    this.denoise = denoise;
    this.bloom = bloom;
    this.present = present;
    this.ctx = canvas.getContext("webgpu")!;
    const wantsHdr = matchMedia("(dynamic-range: high)").matches;
    this.ctx.configure({
      device,
      format: "rgba16float",
      alphaMode: "opaque",
      ...(wantsHdr ? { toneMapping: { mode: "extended" as const } } : null)
    });
    // Browsers without extended tone mapping ignore the member; ask what stuck.
    this.hdr = wantsHdr && this.ctx.getConfiguration?.()?.toneMapping?.mode === "extended";
    this.frame = device.createBuffer({ size: FRAME_BYTES, usage: UNIFORM | COPY_DST });
    const constant = (v: number) => {
      const b = device.createBuffer({ size: 16, usage: UNIFORM | COPY_DST });
      device.queue.writeBuffer(b, 0, new Uint32Array([v, 0, 0, 0]));
      return b;
    };
    this.steps = [1, 2, 4].map(constant);
    this.modes = [0, 1, 2].map(constant);
    this.sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  }

  setScene(s: SceneFrame) {
    this.upload("prims", s.prims, Math.max(1, s.primCount) * PRIM_FLOATS * 4);
    this.upload("lights", s.lights, s.lights.byteLength);
    this.upload("tiles", s.tiles, s.tiles.byteLength);
    this.upload("lists", s.lists, Math.max(1, s.listCount) * 4);
    this.cols = s.cols;
    this.rows = s.rows;
  }

  private upload(name: keyof Renderer["buffers"], data: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>, bytes: number) {
    let b = this.buffers[name];
    if (!b || b.size < bytes) {
      b?.destroy();
      b = this.buffers[name] = this.device.createBuffer({
        label: name,
        size: Math.ceil((bytes * 1.5) / 16) * 16,
        usage: STORAGE | COPY_DST
      });
    }
    this.device.queue.writeBuffer(b, 0, data.buffer, data.byteOffset, bytes);
  }

  /** Returns true if the history was lost. */
  resize(w: number, h: number): boolean {
    if (this.targets?.w === w && this.targets.h === h) return false;
    this.freeTargets();
    this.canvas.width = w;
    this.canvas.height = h;
    const tex = (label: string, tw = w, th = h) =>
      this.device.createTexture({
        label,
        size: [tw, th],
        format: "rgba16float",
        usage: 0x04 | 0x08 // TEXTURE_BINDING | STORAGE_BINDING
      });
    const bw = Math.ceil(w / 4);
    const bh = Math.ceil(h / 4);
    this.targets = {
      w,
      h,
      history: [tex("history a"), tex("history b")],
      guide: tex("guide"),
      ping: [tex("ping"), tex("pong")],
      bloom: [tex("bloom a", bw, bh), tex("bloom b", bw, bh)]
    };
    return true;
  }

  render(f: FrameInput): Promise<undefined> {
    const { device } = this;
    const t = this.targets!;
    const data = new ArrayBuffer(FRAME_BYTES);
    const F = new Float32Array(data);
    const U = new Uint32Array(data);
    const I = new Int32Array(data);
    F.set([t.w, t.h, f.origin[0], f.origin[1]], 0);
    I.set([f.shift[0], f.shift[1]], 4);
    F.set([f.eye[0], f.eye[1], f.scale, f.eyeZ, TILE, this.hdr ? 3.5 : 1], 6);
    U.set([this.cols, f.sample, f.spp, f.keepHistory ? 1 : 0], 12);
    F.set([f.bloom, f.exposure, f.maxSamples], 16);
    U[19] = this.rows;
    device.queue.writeBuffer(this.frame, 0, data);

    const enc = device.createCommandEncoder();
    const from = t.history[this.flip]!;
    this.flip ^= 1;
    const to = t.history[this.flip]!;
    const bind = (p: GPUComputePipeline | GPURenderPipeline, r: [number, GPUBindingResource][]) =>
      device.createBindGroup({
        layout: p.getBindGroupLayout(0),
        entries: r.map(([binding, resource]) => ({ binding, resource }))
      });
    const buf = (b: GPUBuffer) => ({ buffer: b });
    const gx = Math.ceil(t.w / 8);
    const gy = Math.ceil(t.h / 8);

    const pass = enc.beginComputePass();
    pass.setPipeline(this.trace);
    pass.setBindGroup(0, bind(this.trace, [
      [0, buf(this.frame)],
      [1, buf(this.buffers.prims!)],
      [2, buf(this.buffers.lights!)],
      [3, buf(this.buffers.tiles!)],
      [4, buf(this.buffers.lists!)],
      [5, from.createView()],
      [6, to.createView()],
      [7, t.guide.createView()]
    ]));
    pass.dispatchWorkgroups(gx, gy);

    let image = to;
    if (f.denoise) {
      pass.setPipeline(this.denoise);
      this.steps.forEach((step, i) => {
        const out = t.ping[i & 1]!;
        pass.setBindGroup(0, bind(this.denoise, [
          [0, buf(this.frame)],
          [1, buf(step)],
          [2, image.createView()],
          [3, t.guide.createView()],
          [4, out.createView()]
        ]));
        pass.dispatchWorkgroups(gx, gy);
        image = out;
      });
    }

    pass.setPipeline(this.bloom);
    const chain = [image, t.bloom[0], t.bloom[1], t.bloom[0]];
    this.modes.forEach((mode, i) => {
      pass.setBindGroup(0, bind(this.bloom, [
        [0, buf(this.frame)],
        [1, buf(mode)],
        [2, chain[i]!.createView()],
        [4, chain[i + 1]!.createView()]
      ]));
      pass.dispatchWorkgroups(Math.ceil(gx / 4), Math.ceil(gy / 4));
    });
    pass.end();

    const draw = enc.beginRenderPass({
      colorAttachments: [{ view: this.ctx.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store" }]
    });
    draw.setPipeline(this.present);
    draw.setBindGroup(0, bind(this.present, [
      [0, buf(this.frame)],
      [1, image.createView()],
      [2, t.bloom[0].createView()],
      [3, this.sampler],
      [4, t.guide.createView()]
    ]));
    draw.draw(3);
    draw.end();
    device.queue.submit([enc.finish()]);
    return device.queue.onSubmittedWorkDone();
  }

  private freeTargets() {
    const t = this.targets;
    if (t) for (const x of [...t.history, t.guide, ...t.ping, ...t.bloom]) x.destroy();
    this.targets = null;
  }

  destroy() {
    this.freeTargets();
    for (const b of [this.frame, ...this.steps, ...this.modes, ...Object.values(this.buffers)]) b?.destroy();
    this.ctx.unconfigure();
  }
}
