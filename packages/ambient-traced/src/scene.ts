/* The DOM, read as a scene.

   Everything here is derivation, not configuration: an element's footprint is
   its box, its height is its --amb-thickness and --amb-elevation, its
   reflectance is its painted colour divided by the light it was painted under,
   and what it stands on is whatever lies beneath it. */

import { lampTint, parseColor, toLinear } from "./color";
import { FLAG, LIGHT_FLOATS, PRIM_FLOATS } from "./shaders";

/** The ambient3d rig: mm per level, and the key softbox. */
const MM_THICKNESS = 4.5;
const MM_ELEVATION = 8;
const MM_SHEET = 0.15;
const LAMP_DISTANCE = 800;
const LAMP_RADIUS = 280;

export const TILE = 32;
const SKIP = "[data-amb-traced], [data-amb-traced-skip], .ambt-stage, svg, script, style, template";

type Box = { l: number; t: number; r: number; b: number };

/** The style-derived half of an element: re-read only when it may have moved. */
type Look = {
  hidden: boolean;
  /** Paints something this renderer can draw. */
  captured: boolean;
  opacity: number;
  angle: number;
  layer: number;
  clips: boolean;
  ambient: boolean;
  groove: boolean;
  glass: boolean;
  color: readonly [number, number, number];
  alpha: number;
  emit: readonly [number, number, number];
  thickness: number;
  elevation: number;
  chamfer: number;
  fillet: number;
  radius: number;
  radiusPct: boolean;
  width: number;
  height: number;
  rough: number;
  metal: number;
  spec: number;
  /** The background's own linear tone, before exposure is divided out. */
  lit: number;
  aniso: number;
  spun: boolean;
  crown: number;
  grain: number;
  dishX: number;
  dishY: number;
  scatter: number;
  knurl: number;
  light: number[];
};

type Item = {
  el: Element | null;
  look: Look;
  box: Box;
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  r: number;
  angle: number;
  opacity: number;
  layer: number;
  clip: Box;
  zb: number;
  zt: number;
  flags: number;
  light: number;
  wall: readonly [number, number, number];
  support: number;
};

export type Region = { x: number; y: number; w: number; h: number };

export type SceneFrame = {
  prims: Float32Array<ArrayBuffer>;
  primCount: number;
  lights: Float32Array<ArrayBuffer>;
  tiles: Uint32Array<ArrayBuffer>;
  lists: Uint32Array<ArrayBuffer>;
  listCount: number;
  cols: number;
  rows: number;
  /** The root light's exposure. */
  exposure: number;
  /** Something on screen differs from the previous frame. */
  changed: boolean;
};

const num = (s: string) => {
  const v = parseFloat(s);
  return Number.isFinite(v) ? v : 0;
};

/** Split a painted linear colour into reflectance and emission. Light beyond
 *  what a white surface could return under `exposure` has to be emitted —
 *  which is how --amb-lume, bright ink in a dark room, turns into a lamp
 *  without anything having to say so. */
export function splitColor(
  c: readonly [number, number, number],
  exposure: number,
  emitGain: number
): { rho: [number, number, number]; emit: [number, number, number] } {
  if (emitGain > 0) {
    const peak = Math.max(c[0], c[1], c[2], 1e-4);
    return {
      rho: [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3],
      emit: [(c[0] / peak) * emitGain, (c[1] / peak) * emitGain, (c[2] / peak) * emitGain]
    };
  }
  const e = Math.max(exposure, 0.004);
  const rho: [number, number, number] = [c[0] / e, c[1] / e, c[2] / e];
  const peak = Math.max(...rho);
  // A little headroom, because plain white under default light sits at 1.04.
  if (peak <= 1.12) return { rho, emit: [0, 0, 0] };
  const k = 0.9 / peak;
  return {
    rho: [rho[0] * k, rho[1] * k, rho[2] * k],
    emit: [c[0] * (1 - k), c[1] * (1 - k), c[2] * (1 - k)]
  };
}

export const exposureOf = (key: number, fill: number) => key * 0.6396 + fill * 0.5496;

const encode = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.max(c, 0) ** (1 / 2.4) - 0.055);

/** The CSS paints glass as the rig measured it: `out = T * backdrop + V`, but
 *  in sRGB. This is the line through the same two readings (a pane over the
 *  reference ground, and over the dark stripe) in linear light, plus the edge
 *  bands, from derived/notes/glass.md. */
export function glassTransfer(alpha: number, lit: number, key: number, fill: number) {
  const e = Math.max(exposureOf(key, fill), 0.004);
  const out = (b: number) => (1 - alpha) * encode(b) + alpha * encode(lit);
  const [light, dark] = [0.82 * e, 0.06 * e];
  const slope = (toLinear(out(light)) - toLinear(out(dark))) / (light - dark);
  const veil = (toLinear(out(dark)) - slope * dark) / e;
  const band = (d: number) => toLinear(out(light) + d) - toLinear(out(light));
  return {
    through: slope,
    veil,
    lit: band(-0.0847 * key + 0.0219 * fill - 0.0439),
    far: band(0.0668 * key - 0.0335 * fill + 0.0219)
  };
}

export class Scene {
  /** Elements whose subtree must have its computed style re-read. */
  readonly dirty = new Set<Element>();
  /** What is being drawn, and whether its box has square corners. */
  readonly captured = new Map<Element, boolean>();

  private looks = new WeakMap<Element, Look>();
  private previous = new Map<Element | null, { data: Float32Array; reach: Box; emits: boolean }>();
  private previousLights = "";
  private primData = new Float32Array(PRIM_FLOATS * 64);
  private listData = new Uint32Array(4096);

  constructor(
    private readonly root: HTMLElement,
    private readonly stage: HTMLElement
  ) {}

  /** Forget everything on screen; the next build reports itself changed. */
  invalidate() {
    this.previous.clear();
    this.previousLights = "";
    this.dirty.add(this.root);
  }

  private read(el: Element): Look {
    const s = getComputedStyle(el);
    const p = (n: string) => num(s.getPropertyValue(n));
    const cls = el.classList;
    const ambient = cls.contains("ambient");
    const groove = cls.contains("amb-groove") && !ambient;
    const glass = cls.contains("amb-mat-glass");
    const knurl = p("--ambt-knurl");
    const pinned = s.position === "fixed" || s.position === "sticky";

    let known = ambient || groove || glass || knurl > 0;
    if (!known) for (const c of cls) if (c.startsWith("amb-surface") || c.startsWith("amb-mat-")) known = true;

    let bg = parseColor(s.backgroundColor);
    // The curved surfaces paint a gradient over no colour: use the tone they
    // are built from. A bare .ambient box with no paint only casts.
    if (bg[3] < 0.01) {
      for (const c of cls) if (c.startsWith("amb-surface")) bg = parseColor(s.getPropertyValue("--ambt-lit"));
    }
    // Painted by the library's own law: undo the material, which is traced.
    const lit = parseColor(s.getPropertyValue("--ambt-lit"));
    if (bg[3] > 0.99 && Math.hypot(bg[0] - lit[0], bg[1] - lit[1], bg[2] - lit[2]) < 0.004) {
      bg = parseColor(s.getPropertyValue("--ambt-face"));
    }
    const captured = known || (bg[3] > 0.01 && s.backgroundImage === "none");

    const key = Math.max(0, p("--ambt-key"));
    const fill = Math.max(0, p("--ambt-fill"));
    const split = splitColor([bg[0], bg[1], bg[2]], exposureOf(key, fill), p("--ambt-emit"));
    // Glass's wash is scattered light, however bright it paints: never a lamp.
    const rho = split.rho;
    const emit = glass && p("--ambt-emit") <= 0 ? ([0, 0, 0] as const) : split.emit;

    let angle = s.rotate && s.rotate !== "none" ? (num(s.rotate) * Math.PI) / 180 : 0;
    const m = /^matrix\(([^,]+),([^,]+)/.exec(s.transform);
    if (m) angle += Math.atan2(num(m[2]!), num(m[1]!));

    const z = s.zIndex === "auto" ? 0 : num(s.zIndex);
    const radius = s.borderTopLeftRadius;
    return {
      hidden: s.display === "none" || pinned,
      captured: captured && s.visibility !== "hidden",
      opacity: num(s.opacity),
      angle,
      layer: Math.max(0, Math.min(z, 1000)),
      clips: s.overflowX !== "visible" || s.overflowY !== "visible",
      ambient,
      groove,
      glass,
      color: rho,
      lit: bg[1],
      alpha: bg[3],
      emit,
      // --amb-thickness inherits; only a body or a cut gives it meaning.
      thickness: ambient || groove ? Math.max(0, p("--ambt-thickness")) : 0,
      elevation: ambient ? Math.max(0, p("--amb-elevation")) : 0,
      chamfer: p("--ambt-chamfer"),
      fillet: p("--ambt-fillet"),
      radius: num(radius),
      radiusPct: radius.includes("%"),
      width: num(s.width),
      height: num(s.height),
      rough: Math.min(1, Math.max(0.05, p("--ambt-rough"))),
      metal: Math.min(1, Math.max(0, p("--ambt-metal"))),
      spec: Math.max(0, p("--ambt-spec")),
      aniso: Math.min(0.95, Math.max(0, p("--ambt-aniso"))),
      spun: p("--ambt-spun") > 0,
      crown: p("--ambt-crown"),
      grain: Math.max(0, p("--ambt-grain")),
      dishX: p("--ambt-dish-x"),
      dishY: p("--ambt-dish-y"),
      scatter: p("--ambt-scatter"),
      knurl,
      light: [p("--ambt-lx"), p("--ambt-ly"), key, fill, p("--ambt-hue"), p("--ambt-sat") / 100]
    };
  }

  private collect(): Item[] {
    const items: Item[] = [];
    const lights = new Map<string, number>();
    this.lightTable = [];
    const lightId = (l: number[]) => {
      const k = l.map((v) => v.toFixed(4)).join();
      let id = lights.get(k);
      if (id === undefined) {
        id = this.lightTable.length;
        lights.set(k, id);
        this.lightTable.push(l);
      }
      return id;
    };

    const origin = this.stage.getBoundingClientRect();
    const all: Box = { l: -1e6, t: -1e6, r: 1e6, b: 1e6 };

    const rootDirty = this.dirty.has(this.root);
    let rootLook = this.looks.get(this.root);
    if (!rootLook || rootDirty) this.looks.set(this.root, (rootLook = this.read(this.root)));

    // The page itself: whatever opaque colour is behind the root.
    let floor = rootLook.color;
    if (rootLook.alpha < 0.5) {
      let up = this.root.parentElement;
      let c = parseColor("rgb(255, 255, 255)");
      while (up) {
        const b = parseColor(getComputedStyle(up).backgroundColor);
        if (b[3] > 0.5) {
          c = b;
          break;
        }
        up = up.parentElement;
      }
      floor = splitColor([c[0], c[1], c[2]], exposureOf(rootLook.light[2]!, rootLook.light[3]!), 0).rho;
    }
    items.push({
      el: null,
      look: { ...rootLook, captured: true, ambient: false, groove: false, glass: false, color: floor, alpha: 1, thickness: 0, dishX: 0, dishY: 0, knurl: 0, metal: 0, spec: 0, crown: 0, rough: 1, grain: 0, aniso: 0, spun: false, chamfer: 0, fillet: 0 },
      box: { l: -1e4, t: -1e4, r: origin.width + 1e4, b: origin.height + 1e4 },
      cx: origin.width / 2, cy: origin.height / 2,
      hw: origin.width / 2 + 1e4, hh: origin.height / 2 + 1e4,
      r: 0, angle: 0, opacity: 1, layer: 0, clip: all,
      zb: 0, zt: 0, flags: 0, light: lightId(rootLook.light), wall: floor, support: -1
    });

    const walk = (el: Element, fresh: boolean, angle: number, opacity: number, layer: number, clip: Box) => {
      if (el.matches(SKIP)) return;
      fresh ||= this.dirty.has(el);
      let look = this.looks.get(el);
      if (!look || fresh) this.looks.set(el, (look = this.read(el)));
      if (look.hidden) return;
      angle += look.angle;
      opacity *= look.opacity;
      layer += look.layer;
      if (opacity < 0.004) return;

      if (look.captured || look.clips) {
        const b = el.getBoundingClientRect();
        const box: Box = { l: b.left - origin.left, t: b.top - origin.top, r: b.right - origin.left, b: b.bottom - origin.top };
        if (look.captured && b.width > 0.4 && b.height > 0.4) {
          // Unrotated, the client rect IS the box, sub-pixels and scale
          // included. Rotated, it is the hull: only its centre is usable.
          const turned = Math.abs(Math.sin(2 * angle)) > 1e-3;
          const quarter = !turned && Math.abs(Math.sin(angle)) > 0.5;
          const w = turned ? (el as HTMLElement).offsetWidth || look.width : quarter ? b.height : b.width;
          const h = turned ? (el as HTMLElement).offsetHeight || look.height : quarter ? b.width : b.height;
          const half = Math.min(w, h) / 2;
          items.push({
            el, look, box,
            cx: (box.l + box.r) / 2, cy: (box.t + box.b) / 2,
            hw: w / 2, hh: h / 2,
            r: look.knurl > 0 ? half : Math.min(half, look.radiusPct ? (look.radius / 100) * Math.min(w, h) : look.radius),
            angle, opacity, layer, clip,
            zb: 0, zt: 0, flags: 0, light: lightId(look.light), wall: look.color, support: 0
          });
        }
        if (look.clips) {
          clip = { l: Math.max(clip.l, box.l), t: Math.max(clip.t, box.t), r: Math.min(clip.r, box.r), b: Math.min(clip.b, box.b) };
        }
      }
      for (let c = el.firstElementChild; c; c = c.nextElementSibling) walk(c, fresh, angle, opacity, layer, clip);
    };
    for (let c = this.root.firstElementChild; c; c = c.nextElementSibling) walk(c, rootDirty, 0, 1, 0, all);
    this.dirty.clear();

    // CSS paint order, near enough: z-index, then document order.
    const order = items.map((it, i) => [it, i] as const);
    order.sort((a, b) => a[0].layer - b[0].layer || a[1] - b[1]);
    return stack(order.map((o) => o[0]));
  }

  private lightTable: number[][] = [];

  build(region: Region): SceneFrame {
    const items = this.collect();
    this.captured.clear();
    for (const it of items) if (it.el) this.captured.set(it.el, it.look.radius === 0);

    const lights = new Float32Array(Math.max(1, this.lightTable.length) * LIGHT_FLOATS);
    this.lightTable.forEach(([lx, ly, key, fill, hue, sat], i) => {
      const o = i * LIGHT_FLOATS;
      lights.set([lx! * LAMP_DISTANCE, ly! * LAMP_DISTANCE, LAMP_DISTANCE, LAMP_RADIUS], o);
      lights.set(lampTint(hue!, sat!), o + 4);
      lights[o + 7] = key! * 0.6396;
      lights[o + 8] = fill! * 0.5496;
    });

    const exposure = lights[7]! + lights[8]!;
    const cols = Math.ceil(region.w / TILE);
    const rows = Math.ceil(region.h / TILE);
    const tiles = new Uint32Array(cols * rows * 4);
    const buckets: number[][] = Array.from({ length: cols * rows }, () => []);
    const emitters: number[][] = Array.from({ length: cols * rows }, () => []);
    const each = (b: Box, fn: (t: number) => void) => {
      const x0 = Math.max(0, Math.floor((b.l - region.x) / TILE));
      const x1 = Math.min(cols - 1, Math.floor((b.r - region.x) / TILE));
      const y0 = Math.max(0, Math.floor((b.t - region.y) / TILE));
      const y1 = Math.min(rows - 1, Math.floor((b.b - region.y) / TILE));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(y * cols + x);
    };

    if (this.primData.length < items.length * PRIM_FLOATS) {
      this.primData = new Float32Array(items.length * PRIM_FLOATS * 2);
    }
    const f = this.primData;
    const u = new Uint32Array(f.buffer);
    const next = new Map<Element | null, { data: Float32Array; reach: Box; emits: boolean }>();
    const lightKey = this.lightTable.map((l) => l.map((v) => v.toFixed(4)).join()).join("|");
    // Light ids are positional, so any change to the table touches them all.
    const relit = lightKey !== this.previousLights;
    this.previousLights = lightKey;
    let changed = relit;
    const reset = (b: Box, emits: boolean) => {
      changed = true;
      const g = emits ? EMIT_REACH : 6;
      each({ l: b.l - g, t: b.t - g, r: b.r + g, b: b.b + g }, (t) => (tiles[t * 4 + 3] = RESET));
    };

    let n = 0;
    for (const it of items) {
      const body = it.zt - it.zb;
      const lx = this.lightTable[it.light]![0]!;
      const ly = this.lightTable[it.light]![1]!;
      // Far enough out that light thrown back by a lit wall has died away.
      const near = body > 0.05 ? 14 + Math.min(4 * it.zt, 80) : 8;
      // The shadow runs from the slab's top, plus the lamp's own spread.
      const run = body > 0.05 ? Math.min(it.zt * 1.35, 90) : 0;
      const reach: Box = {
        l: it.box.l - near - Math.max(0, lx) * run,
        r: it.box.r + near + Math.max(0, -lx) * run,
        t: it.box.t - near - Math.max(0, ly) * run,
        b: it.box.b + near + Math.max(0, -ly) * run
      };
      const onscreen =
        reach.r > region.x && reach.l < region.x + region.w && reach.b > region.y && reach.t < region.y + region.h;
      if (!onscreen) continue;

      const o = n * PRIM_FLOATS;
      const k = it.look;
      const t = body > 0.05 ? body : 0;
      const fillet = k.fillet > 0 || k.chamfer <= 0;
      // The rig's edge_mm: 1mm of chamfer or 2mm of fillet per width level,
      // never wider than the body is thick.
      const cut = k.fillet > 0 ? 2 * Math.min(k.fillet, k.thickness) : Math.min(k.chamfer, k.thickness);
      const bevel = Math.max(0, Math.min(cut, t - 0.5, Math.min(it.hw, it.hh) * 0.98));
      const pane = k.glass ? glassTransfer(k.alpha, k.lit, k.light[2]!, k.light[3]!) : undefined;
      f.set([
        it.cx, it.cy, it.hw, it.hh,
        Math.cos(it.angle), Math.sin(it.angle), it.zb, it.zt,
        it.r, bevel, 0, 0,
        k.dishX, k.dishY, k.knurl, k.glass ? it.opacity : it.opacity * k.alpha,
        ...(pane ? k.color.map((c) => (pane.veil * c) / Math.max(...k.color, 1e-4)) : k.color), pane ? 1 : k.alpha,
        ...k.emit, k.scatter >= 0 ? k.scatter : 0.1884 * Math.max(0, it.zb - (items[it.support]?.zt ?? 0)) + 0.1393 * t,
        k.rough, k.metal, k.aniso, k.grain,
        it.clip.l, it.clip.t, it.clip.r, it.clip.b,
        ...it.wall, it.layer,
        k.spec, k.knurl > 0 ? it.hw * 0.89 : 0, k.crown, pane?.through ?? 0,
        pane?.lit ?? 0, pane?.far ?? 0, 0, 0
      ], o);
      u[o + 10] = it.flags | (fillet ? FLAG.fillet : 0) | (k.spun ? FLAG.spun : 0);
      u[o + 11] = it.light;

      const emits = Math.max(...k.emit) > 0.02 && (it.flags & FLAG.unseen) === 0;
      const data = f.slice(o, o + PRIM_FLOATS);
      const old = this.previous.get(it.el);
      next.set(it.el, { data, reach, emits });
      if (!old) reset(reach, emits);
      else if (data.some((v, i) => !Object.is(v, old.data[i]) && Math.abs(v - old.data[i]!) > 1e-4)) {
        reset(old.reach, old.emits);
        reset(reach, emits);
      }
      const id = n++;
      each(reach, (ti) => buckets[ti]!.push(id));
      if (emits && it.hw * it.hh > 0.5) {
        const g = EMIT_REACH;
        each({ l: it.box.l - g, t: it.box.t - g, r: it.box.r + g, b: it.box.b + g }, (ti) => emitters[ti]!.push(id));
      }
    }
    for (const [el, old] of this.previous) if (!next.has(el)) reset(old.reach, old.emits);
    this.previous = next;

    let total = 0;
    for (let t = 0; t < buckets.length; t++) total += buckets[t]!.length + Math.min(emitters[t]!.length, MAX_EMITTERS);
    if (this.listData.length < total) this.listData = new Uint32Array(total * 2);
    let at = 0;
    for (let t = 0; t < buckets.length; t++) {
      const b = buckets[t]!;
      let e = emitters[t]!;
      if (e.length > MAX_EMITTERS) {
        const cx = region.x + ((t % cols) + 0.5) * TILE;
        const cy = region.y + (Math.floor(t / cols) + 0.5) * TILE;
        const pull = (id: number) => {
          const o = id * PRIM_FLOATS;
          const d = (f[o]! - cx) ** 2 + (f[o + 1]! - cy) ** 2 + 400;
          return ((f[o + 20]! + f[o + 21]! + f[o + 22]!) * f[o + 2]! * f[o + 3]!) / d;
        };
        e = e.sort((a, c) => pull(c) - pull(a)).slice(0, MAX_EMITTERS);
      }
      tiles[t * 4] = at;
      tiles[t * 4 + 1] = b.length;
      for (const id of b) this.listData[at++] = id;
      tiles[t * 4 + 2] = at;
      tiles[t * 4 + 3] = (e.length | (relit ? RESET : tiles[t * 4 + 3]!)) >>> 0;
      for (const id of e) this.listData[at++] = id;
    }

    return { prims: f, primCount: n, lights, tiles, lists: this.listData, listCount: at, cols, rows, exposure, changed };
  }
}

const RESET = 0x80000000;
const EMIT_REACH = 130;
const MAX_EMITTERS = 16;

type Stackable = Pick<Item, "el" | "look" | "box" | "layer" | "zb" | "zt" | "flags" | "wall" | "support">;

/** Give every item a height. Each rests on the last thing painted beneath it
 *  that contains its whole footprint: a cap stands on its well's floor, a
 *  thumb wider than its track rides on the panel either side. CSS has no such
 *  relation — siblings are just siblings — so it is found geometrically. */
export function stack<T extends Stackable>(items: T[]): T[] {
  const within = (a: Box, b: Box, by: number) => a.l >= b.l - by && a.t >= b.t - by && a.r <= b.r + by && a.b <= b.b + by;
  items.forEach((it, i) => {
    const k = it.look;
    if (i > 0) {
      let j = i - 1;
      while (j > 0) {
        const s = items[j]!;
        if (s.look.knurl <= 0 && (s.flags & FLAG.unseen) === 0 && within(it.box, s.box, 0.75)) break;
        j--;
      }
      it.support = j;
    }
    const s = items[it.support];
    const base = s ? s.zt : 0;
    if (k.glass) it.flags |= FLAG.glass;
    if (k.groove) {
      it.flags |= FLAG.groove;
      it.zb = base;
      it.zt = base - k.thickness * MM_THICKNESS;
      it.wall = s ? s.look.color : k.color;
      return;
    }
    const thick = k.knurl > 0 ? 1.7 : k.thickness;
    if (!k.glass && k.alpha < 0.01) it.flags |= FLAG.unseen;
    // A finish layered over the very box it finishes (.ambx-cap-face) is the
    // same slab wearing a different material, not a second slab on top.
    if (s && it.support > 0 && k.ambient && s.look.ambient && s.zt > s.zb && within(s.box, it.box, 0.75) && s.el?.contains(it.el)) {
      it.zb = s.zb;
      it.zt = s.zt;
      s.zt = s.zb;
      s.flags |= FLAG.unseen;
      return;
    }
    it.zb = base + k.elevation * MM_ELEVATION;
    // A sheet has no thickness to speak of, but once raised it does cast.
    it.zt = it.zb + Math.max(thick * MM_THICKNESS, k.ambient && k.elevation > 0 ? MM_SHEET : 0);
  });
  return items;
}
