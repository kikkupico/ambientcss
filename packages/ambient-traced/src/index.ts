import { Renderer, getDevice } from "./renderer";
import { Scene, TILE } from "./scene";
import type { Region, SceneFrame } from "./scene";

export type TracedOptions = {
  /** Cap on device pixels traced per CSS pixel. Default 2. The renderer may
   *  drop below it on a GPU that cannot keep up. */
  maxScale?: number;
  /** Samples per pixel to converge to before the GPU goes idle. Default 256. */
  maxSamples?: number;
  /** Lens bloom around lamps and blown highlights, 0..1. Default 0.35. */
  bloom?: number;
  /** Height of the virtual viewer above the page, CSS px. Lower means more
   *  reflection drift across a surface. Default 1100. */
  viewerDistance?: number;
  /** Called after each rendered frame. */
  onFrame?: (stats: TracedStats) => void;
  /** The GPU went away; the page is back on plain CSS. */
  onLost?: () => void;
};

export type TracedStats = {
  samples: number;
  maxSamples: number;
  gpuMs: number;
  scale: number;
  hdr: boolean;
  slabs: number;
};

export type Traced = {
  /** Compile, build the scene and trace a first presentable image out of
   *  sight. Resolves false where WebGPU is missing: the CSS simply stays. */
  prepare(): Promise<boolean>;
  /** Hand painting over to the GPU. Synchronous once prepared, so it can run
   *  inside document.startViewTransition(). */
  enable(): void;
  /** Hand painting back to the CSS. */
  disable(): void;
  readonly enabled: boolean;
  destroy(): void;
};

export const isTracedSupported = async (): Promise<boolean> => (await getDevice()) !== null;

const WARM_SAMPLES = 24;
const OVERSCAN = 128;

/** Attach the ray traced renderer to a subtree lit by Ambient CSS.
 *
 *  `root` becomes a positioned, isolated box with a canvas at the bottom of
 *  its stack. Fixed and sticky descendants keep their CSS paint: they move on
 *  the compositor, and a canvas behind them could only ever chase. Give such
 *  a layer a root of its own instead. */
export function mountTraced(root: HTMLElement, options: TracedOptions = {}): Traced {
  const { maxScale = 2, maxSamples = 256, bloom = 0.35, viewerDistance = 1100, onFrame, onLost } = options;

  let renderer: Renderer | null = null;
  let scene: Scene | null = null;
  let stage: HTMLDivElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let preparing: Promise<boolean> | null = null;
  let warm: (() => void) | null = null;
  let enabled = false;
  let running = false;
  let destroyed = false;

  let raf = 0;
  let region: Region | null = null;
  let marked = new Map<Element, boolean>();
  let samples = 0; // samples in the least converged pixel
  let sequence = 0; // position in the sampling sequence
  let settleUntil = 0;
  let inFlight = 0;
  let gpuMs = 8;
  let spp = 1;
  let quality = 1;
  let slow = 0;
  let slabs = 0;
  let exposure = 1;
  let lostHistory = true;
  let eye: [number, number] = [0, 0];
  const cleanup: (() => void)[] = [];

  const wake = (ms = 120) => {
    settleUntil = Math.max(settleUntil, performance.now() + ms);
    if (running && !raf) raf = requestAnimationFrame(tick);
  };

  /** The slice of the page worth tracing: the viewport and some overscan, so
   *  ordinary scrolling moves finished pixels without re-rendering. */
  const place = (): Region | null => {
    const r = stage!.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return null;
    const axis = (start: number, size: number, view: number, old?: readonly [number, number]) => {
      const full = Math.ceil(size / TILE) * TILE;
      const len = Math.min(full, Math.ceil((view + 2 * OVERSCAN) / TILE) * TILE);
      const a = Math.max(0, Math.min(size, -start));
      const b = Math.max(0, Math.min(size, view - start));
      if (old && old[1] === len && old[0] + len <= full) {
        const slack = 48;
        if ((old[0] <= 0 || a - old[0] >= slack) && (old[0] + len >= full || old[0] + len - b >= slack)) return old;
      }
      const at = Math.round((-start - OVERSCAN) / TILE) * TILE;
      return [Math.max(0, Math.min(full - len, at)), len] as const;
    };
    const [x, w] = axis(r.left, r.width, innerWidth, region ? [region.x, region.w] : undefined);
    const [y, h] = axis(r.top, r.height, innerHeight, region ? [region.y, region.h] : undefined);
    return { x, y, w, h };
  };

  const mark = () => {
    const now = scene!.captured;
    for (const [el, square] of now) if (marked.get(el) !== square) el.setAttribute("data-ambt", square ? "square" : "");
    for (const el of marked.keys()) if (!now.has(el)) el.removeAttribute("data-ambt");
    marked = new Map(now);
  };
  const forget = () => {
    for (const el of marked.keys()) el.removeAttribute("data-ambt");
    root.closest(".amb-scene")?.removeAttribute("data-ambt-scene");
  };

  /** Anything mid-animation has to be re-read each frame. */
  const animating = (): boolean => {
    let any = false;
    for (const a of root.getAnimations({ subtree: true })) {
      if (a.playState !== "running") continue;
      const target = (a.effect as KeyframeEffect | null)?.target;
      if (!target) continue;
      const b = target.getBoundingClientRect();
      if (b.bottom < -OVERSCAN || b.top > innerHeight + OVERSCAN) continue;
      scene!.dirty.add(target);
      any = true;
    }
    return any;
  };

  const tick = () => {
    raf = 0;
    if (!running || destroyed) return;
    const now = performance.now();
    const moving = animating();
    if (moving) settleUntil = Math.max(settleUntil, now + 120);

    const next = place();
    if (!next) return;
    const old = region;
    const moved = !old || old.x !== next.x || old.y !== next.y || old.w !== next.w || old.h !== next.h;
    // Never queue frames faster than the GPU retires them — except when the
    // canvas itself has to move, which cannot wait without tearing.
    if (inFlight > 0 && !moved) {
      raf = requestAnimationFrame(tick);
      return;
    }

    const active = now < settleUntil || scene!.dirty.size > 0;
    let frame: SceneFrame | null = null;
    if (active || moved) {
      frame = scene!.build(next);
      slabs = frame.primCount;
      exposure = frame.exposure;
      mark();
    }

    const scale = Math.max(1, Math.min(devicePixelRatio || 1, maxScale)) * quality;
    if (renderer!.resize(Math.round(next.w * scale), Math.round(next.h * scale))) lostHistory = true;
    const shift: [number, number] = old ? [(next.x - old.x) * scale, (next.y - old.y) * scale] : [0, 0];
    if (moved) {
      if (!Number.isInteger(shift[0]) || !Number.isInteger(shift[1])) lostHistory = true;
      region = next;
      canvas!.style.left = `${next.x}px`;
      canvas!.style.top = `${next.y}px`;
      canvas!.style.width = `${next.w}px`;
      canvas!.style.height = `${next.h}px`;
      const r = stage!.getBoundingClientRect();
      eye = [innerWidth / 2 - r.left, next.y + next.h / 2];
    }
    if (moved || frame?.changed || lostHistory) samples = 0;
    if (frame) renderer!.setScene(frame);

    if (samples < maxSamples) {
      const count = samples < 8 && frame?.changed && frame.fresh > 0.25 ? Math.min(spp, 2) : spp;
      const t0 = performance.now();
      inFlight++;
      void renderer!
        .render({
          origin: [next.x, next.y],
          shift: [Math.round(shift[0]), Math.round(shift[1])],
          eye,
          eyeZ: viewerDistance,
          scale,
          sample: sequence,
          spp: count,
          keepHistory: !lostHistory,
          bloom,
          exposure,
          maxSamples,
          denoise: samples < 128
        })
        .then(() => {
          inFlight--;
          adapt(performance.now() - t0, count);
        }, () => void inFlight--);
      lostHistory = false;
      sequence = (sequence + count) % 1048576;
      samples = Math.min(maxSamples, samples + count);
      onFrame?.({ samples, maxSamples, gpuMs, scale, hdr: renderer!.hdr, slabs });
      if (warm && samples >= WARM_SAMPLES) {
        warm();
        warm = null;
      }
    }
    if (samples < maxSamples || now < settleUntil) raf = requestAnimationFrame(tick);
  };

  const adapt = (ms: number, count: number) => {
    // A backgrounded tab reports nonsense.
    if (ms > 400) return;
    gpuMs += (ms - gpuMs) * 0.15;
    const per = gpuMs / count;
    spp = Math.max(1, Math.min(8, Math.floor(11 / Math.max(per, 0.5))));
    slow = count === 1 && ms > 30 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 24 && quality > 0.5) {
      quality = Math.max(0.5, quality * 0.75);
      slow = 0;
    }
  };

  const listen = () => {
    const on = <T extends EventTarget>(t: T, type: string, fn: (e: Event) => void, capture = true) => {
      t.addEventListener(type, fn, { capture, passive: true });
      cleanup.push(() => t.removeEventListener(type, fn, { capture }));
    };
    const observer = new MutationObserver((records) => {
      let hit = false;
      for (const m of records) {
        const el = m.target instanceof Element ? m.target : m.target.parentElement;
        if (!el || stage!.contains(el)) continue;
        if (m.type === "childList" && [...m.addedNodes, ...m.removedNodes].every((n) => n === stage)) continue;
        scene!.dirty.add(root.contains(el) ? el : root);
        hit = true;
      }
      if (hit) wake();
    });
    const names = ["class", "style", "hidden", "disabled", "open", "aria-checked", "aria-pressed", "aria-selected", "data-on", "data-dragging", "data-disabled", "data-active", "data-state", "data-theme"];
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: names });
    // Theme classes usually live further up.
    for (let up = root.parentElement; up; up = up.parentElement) observer.observe(up, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    cleanup.push(() => observer.disconnect());

    const sizes = new ResizeObserver(() => wake());
    sizes.observe(root);
    cleanup.push(() => sizes.disconnect());

    // :hover, :active and :focus leave no other trace.
    const touch = (e: Event) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el || !root.contains(el)) return;
      scene!.dirty.add(el.closest(".ambx-control, button, a, label") ?? el);
      wake();
    };
    for (const type of ["pointerover", "pointerout", "pointerdown", "pointerup", "focusin", "focusout", "transitionrun", "animationstart", "load"]) on(root, type, touch);
    on(window, "scroll", () => wake(60));
    on(window, "resize", () => {
      region = null;
      lostHistory = true;
      scene!.dirty.add(root);
      wake();
    });
    on(document, "visibilitychange", () => wake());
    // Layout can shift with no event at all (a late font, a sibling's height).
    const poll = setInterval(() => {
      if (!document.hidden && running && !raf) wake(1);
    }, 500);
    cleanup.push(() => clearInterval(poll));
  };

  const start = () => {
    if (running) return;
    running = true;
    scene!.invalidate();
    region = null;
    lostHistory = true;
    samples = 0;
    wake();
  };
  const stop = () => {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const prepare = (): Promise<boolean> => {
    if (destroyed) return Promise.resolve(false);
    if (!preparing) {
      preparing = (async () => {
        if (matchMedia("(forced-colors: active)").matches) return false;
        const device = await getDevice();
        if (!device || destroyed) return false;
        root.dataset.ambTraced ??= "off";
        stage = document.createElement("div");
        stage.className = "ambt-stage";
        stage.setAttribute("aria-hidden", "true");
        canvas = document.createElement("canvas");
        stage.append(canvas);
        root.prepend(stage);
        try {
          renderer = await Renderer.create(device, canvas);
        } catch (e) {
          console.warn("[ambientcss/traced] falling back to CSS:", e);
          stage.remove();
          return false;
        }
        if (destroyed) {
          renderer.destroy();
          stage.remove();
          return false;
        }
        scene = new Scene(root, stage);
        listen();
        void device.lost.then(() => {
          if (destroyed) return;
          disable();
          onLost?.();
        });
        return true;
      })();
    }
    return preparing.then(async (ok) => {
      if (!ok || enabled) return ok;
      const ready = new Promise<void>((resolve) => (warm = resolve));
      start();
      await ready;
      return !destroyed;
    });
  };

  const enable = () => {
    if (destroyed || !renderer || enabled) return;
    enabled = true;
    root.dataset.ambTraced = "on";
    start();
  };
  const disable = () => {
    enabled = false;
    stop();
    if (root.dataset.ambTraced) root.dataset.ambTraced = "off";
  };

  return {
    prepare,
    enable,
    disable,
    get enabled() {
      return enabled;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      disable();
      warm?.();
      for (const fn of cleanup) fn();
      forget();
      renderer?.destroy();
      stage?.remove();
      delete root.dataset.ambTraced;
    }
  };
}
