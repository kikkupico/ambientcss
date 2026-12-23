/* The DOM, read as a scene.

   Everything here is derivation, not configuration: an element's footprint is
   its box, its height is its --amb-thickness and --amb-elevation, its
   reflectance is its painted colour divided by the light it was painted under,
   and what it stands on is whatever lies beneath it. */

import { lampTint, parseColor, toLinear } from "./color";
import { FLAG, LIGHT_FLOATS, PRIM_FLOATS } from "./shaders";
import { studioLight } from "./studio";
import type { SceneLight } from "./studio";

/** The ambient3d rig: mm per level, and the key softbox. */
const MM_THICKNESS = 4.5;
const MM_ELEVATION = 8;
const MM_SHEET = 0.15;
const LAMP_DISTANCE = 800;
const LAMP_RADIUS = 280;

export const TILE = 32;
const SKIP = "[data-amb-traced], [data-amb-traced-skip], .ambt-stage, svg, script, style, template";

/** The parts made for a scene. They are lit by its studio wherever they are. */
const PARTS = ["amb-raised", "amb-sunk", "amb-dish", "amb-dome", "amb-edge", "amb-edge-satin", "amb-edge-cut"];
/** How the rig makes paint, and its two bare edges (ambient3d/v4/shapes.py). */
const PAINT_ROUGH = 0.46;
const EDGE_ROUGH = { satin: 0.32, cut: 0.22 };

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
  /** A part or a scene: heights in px, not in levels. */
  part: "raised" | "sunk" | "flat" | null;
  /** Lit by the v4 studio, which needs these. */
  studio: Omit<SceneLight, "box"> | null;
  rise: number;
  gap: number;
  gapDepth: number;
  edge: number;
  rim: readonly [number, number, number] | null;
  rimRough: number;
  /** Shows its own colour whatever the light, and lights nothing: print. */
  ink: boolean;
  zoom: number;
};

/** A light in use: legacy numbers, or a studio over one scene. */
type Lamp = { x: number; y: number; exposure: number; data: (level: number) => number[]; studio: boolean; level: number; area: number };

type Item = {
  el: Element | null;
  /** What it is across frames: its element, or a stand-in for the gap round it. */
  id: object | null;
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
  /** Share of the tiles that start over. */
  fresh: number;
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
  private previous = new Map<object | null, { data: Float32Array; reach: Box; emits: boolean }>();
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

  private read(el: Element, inScene: boolean, selfLit: boolean): Look {
    const s = getComputedStyle(el);
    const p = (n: string) => num(s.getPropertyValue(n));
    const cls = el.classList;
    const ambient = cls.contains("ambient");
    const groove = cls.contains("amb-groove") && !ambient;
    const glass = cls.contains("amb-mat-glass");
    const knurl = p("--ambt-knurl");
    const pinned = s.position === "fixed" || s.position === "sticky";

    const has = (c: string) => cls.contains(c);
    const scene = has("amb-scene");
    const madeForScene = PARTS.some(has);
    const studio = scene || inScene || madeForScene;
    const zoom = (el as Element & { currentCSSZoom?: number }).currentCSSZoom ?? 1;

    let known = ambient || groove || glass || knurl > 0 || scene || madeForScene;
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
    const plain = bg[3] > 0.01 && s.backgroundImage === "none";
    const captured = known || plain;

    const key = Math.max(0, p("--ambt-key"));
    const fill = Math.max(0, p("--ambt-fill"));
    const split = splitColor([bg[0], bg[1], bg[2]], exposureOf(key, fill), p("--ambt-emit"));
    // Glass's wash is scattered light, however bright it paints: never a lamp.
    let rho: readonly [number, number, number] = split.rho;
    let emit: readonly [number, number, number] = glass && p("--ambt-emit") <= 0 ? [0, 0, 0] : split.emit;
    let ink = false;
    if (studio && !glass && p("--ambt-emit") <= 0) {
      const tone = (name: string, by = 1): [number, number, number] => {
        const c = parseColor(s.getPropertyValue(name));
        return [c[0] * by, c[1] * by, c[2] * by];
      };
      const bare = has("amb-edge") || has("amb-edge-satin") || has("amb-edge-cut");
      emit = [0, 0, 0];
      if (scene) rho = tone("--ambt-ground");
      else if (madeForScene) rho = plain && !bare ? [bg[0], bg[1], bg[2]] : tone("--ambt-paint");
      else if (known) rho = tone("--ambt-paint", p("--ambt-shade"));
      else {
        rho = [0, 0, 0];
        emit = [bg[0], bg[1], bg[2]];
        ink = !selfLit;
      }
      if (madeForScene || scene) bg = [bg[0], bg[1], bg[2], 1];
    }
    const painted = studio && !glass && !ink && p("--ambt-spec") <= 0 && p("--ambt-metal") <= 0 && rho[0] + rho[1] + rho[2] > 0;
    const curve = has("amb-dish") ? p("--ambt-curve") : has("amb-dome") ? -p("--ambt-curve") : 0;
    const rimmed = has("amb-edge-satin") || has("amb-edge-cut");
    const rim = parseColor(s.getPropertyValue("--ambt-edge"));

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
      thickness: (ambient || groove ? Math.max(0, p("--ambt-thickness")) : 0) * zoom,
      elevation: (ambient ? Math.max(0, p("--amb-elevation")) : 0) * zoom,
      chamfer: p("--ambt-chamfer"),
      fillet: p("--ambt-fillet"),
      radius: num(radius) * (radius.includes("%") ? 1 : zoom),
      radiusPct: radius.includes("%"),
      width: num(s.width),
      height: num(s.height),
      rough: painted ? PAINT_ROUGH : Math.min(1, Math.max(0.05, p("--ambt-rough"))),
      metal: Math.min(1, Math.max(0, p("--ambt-metal"))),
      spec: painted ? 1 : Math.max(0, p("--ambt-spec")),
      aniso: Math.min(0.95, Math.max(0, p("--ambt-aniso"))),
      spun: p("--ambt-spun") > 0,
      crown: studio ? 0 : p("--ambt-crown"),   // a scene shows a flat face flat
      grain: Math.max(0, p("--ambt-grain")),
      dishX: curve || p("--ambt-dish-x"),
      dishY: curve || p("--ambt-dish-y"),
      scatter: p("--ambt-scatter"),
      knurl,
      light: [p("--ambt-lx"), p("--ambt-ly"), key, fill, p("--ambt-hue"), p("--ambt-sat") / 100],
      part: scene ? "flat" : has("amb-raised") ? "raised" : has("amb-sunk") ? "sunk" : madeForScene ? "flat" : null,
      studio: studio
        ? { x: p("--ambt-lx"), y: p("--ambt-ly"), key, fill, distance: p("--ambt-distance"), span: num(s.getPropertyValue("--ambt-span")) * zoom, lead: num(s.getPropertyValue("--ambt-lead")) * zoom }
        : null,
      rise: Math.max(0, has("amb-sunk") ? p("--ambt-depth") : p("--ambt-height")) * zoom,
      gap: has("amb-raised") ? Math.max(0, p("--ambt-gap")) * zoom : 0,
      gapDepth: p("--ambt-gap-depth") * zoom,
      edge: rimmed || has("amb-edge") ? Math.max(0, p("--ambt-edge-width")) * zoom : 0,
      rim: rimmed ? [rim[0], rim[1], rim[2]] : null,
      rimRough: has("amb-edge-satin") ? EDGE_ROUGH.satin : EDGE_ROUGH.cut,
      ink,
      zoom
    };
  }

  private collect(): Item[] {
    const items: Item[] = [];
    const lights = new Map<string, number>();
    this.lightTable = [];
    this.scenes.clear();
    const lightId = (key: string, make: () => Omit<Lamp, "level" | "area">) => {
      let id = lights.get(key);
      if (id === undefined) {
        id = this.lightTable.length;
        lights.set(key, id);
        this.lightTable.push({ level: 0, area: 0, ...make() });
      }
      return id;
    };
    const legacy = ([lx, ly, key, fill, hue, sat]: number[]) =>
      lightId([lx, ly, key, fill, hue, sat].map((v) => v!.toFixed(4)).join(), () => ({
        x: lx!, y: ly!, studio: false, exposure: exposureOf(key!, fill!),
        data: () => {
          const d = new Array<number>(LIGHT_FLOATS).fill(0);
          d.splice(0, 9, lx! * LAMP_DISTANCE, ly! * LAMP_DISTANCE, LAMP_DISTANCE, LAMP_RADIUS, ...lampTint(hue!, sat!), key! * 0.6396, fill! * 0.5496);
          return d;
        }
      }));
    /** The studio over `box`, or lighting everything alike where there is no scene. */
    const studio = (s: Omit<SceneLight, "box">, box: Box | null) =>
      lightId(`studio ${Object.values(s).map((v) => v.toFixed(4)).join()} ${box ? Object.values(box).map((v) => v.toFixed(1)).join() : ""}`, () => {
        const l = Math.hypot(s.x, s.y) || 1;
        return {
          x: s.x / l, y: s.y / l, studio: true, exposure: exposureOf(s.key, s.fill),
          data: (level) => studioLight({ ...s, box }, level)
        };
      });
    const own = (k: Look, scene: number) => (!k.studio ? legacy(k.light) : scene >= 0 ? scene : studio(k.studio, null));

    const origin = this.stage.getBoundingClientRect();
    const all: Box = { l: -1e6, t: -1e6, r: 1e6, b: 1e6 };

    const rootDirty = this.dirty.has(this.root);
    /* A scene the root is in, or is. */
    const around = this.root.closest(".amb-scene");
    let rootLook = this.looks.get(this.root);
    if (!rootLook || rootDirty) this.looks.set(this.root, (rootLook = this.read(this.root, !!around, false)));
    let outer = -1;
    let ground: Look | null = null;
    if (around) {
      this.scenes.add(around);
      around.setAttribute("data-ambt-scene", "");
      ground = around === this.root ? rootLook : this.read(around, false, false);
      const b = around.getBoundingClientRect();
      outer = studio(ground.studio!, { l: b.left - origin.left, t: b.top - origin.top, r: b.right - origin.left, b: b.bottom - origin.top });
      this.lightTable[outer]!.area = (b.width * b.height) / 16;
    }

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
    // A page with scenes on it is not itself in one: it keeps its flat colour.
    const page = !around && this.root.querySelector(".amb-scene") !== null;
    let paper: readonly [number, number, number] = [0, 0, 0];
    if (page) {
      let c = rootLook.alpha >= 0.5 ? parseColor(getComputedStyle(this.root).backgroundColor) : null;
      for (let up = this.root.parentElement; up && !c; up = up.parentElement) {
        const b = parseColor(getComputedStyle(up).backgroundColor);
        if (b[3] > 0.5) c = b;
      }
      paper = c ? [c[0], c[1], c[2]] : [1, 1, 1];
      floor = [0, 0, 0];
    }
    const none = { part: null, rise: 0, gap: 0, edge: 0, rim: null } as const;
    if (ground) {
      items.push({
        el: null, id: null, look: { ...ground, captured: true, layer: 0 },
        box: { l: -1e4, t: -1e4, r: origin.width + 1e4, b: origin.height + 1e4 },
        cx: origin.width / 2, cy: origin.height / 2, hw: origin.width / 2 + 1e4, hh: origin.height / 2 + 1e4,
        r: 0, angle: 0, opacity: 1, layer: 0, clip: all,
        zb: 0, zt: 0, flags: 0, light: outer, wall: ground.color, support: -1
      });
    } else items.push({
      el: null, id: null,
      look: { ...rootLook, ...none, ink: page, emit: page ? paper : rootLook.emit, captured: true, ambient: false, groove: false, glass: false, color: floor, alpha: 1, thickness: 0, dishX: 0, dishY: 0, knurl: 0, metal: 0, spec: 0, crown: 0, rough: 1, grain: 0, aniso: 0, spun: false, chamfer: 0, fillet: 0 },
      box: { l: -1e4, t: -1e4, r: origin.width + 1e4, b: origin.height + 1e4 },
      cx: origin.width / 2, cy: origin.height / 2,
      hw: origin.width / 2 + 1e4, hh: origin.height / 2 + 1e4,
      r: 0, angle: 0, opacity: 1, layer: 0, clip: all,
      zb: 0, zt: 0, flags: 0, light: legacy(rootLook.light), wall: floor, support: -1
    });

    const walk = (el: Element, fresh: boolean, angle: number, opacity: number, layer: number, clip: Box, scene: number, selfLit: boolean) => {
      if (el.matches(SKIP)) return;
      fresh ||= this.dirty.has(el);
      selfLit ||= el.classList.contains("amb-self-lit");
      let look = this.looks.get(el);
      if (!look || fresh) this.looks.set(el, (look = this.read(el, scene >= 0, selfLit)));
      if (look.hidden) return;
      angle += look.angle;
      opacity *= look.opacity;
      layer += look.layer;
      if (opacity < 0.004) return;

      if (look.captured || look.clips) {
        const b = el.getBoundingClientRect();
        const box: Box = { l: b.left - origin.left, t: b.top - origin.top, r: b.right - origin.left, b: b.bottom - origin.top };
        if (look.studio && el.classList.contains("amb-scene")) {
          scene = studio(look.studio, box);
          this.scenes.add(el);
        }
        if (look.captured && b.width > 0.4 && b.height > 0.4) {
          // Unrotated, the client rect IS the box, sub-pixels and scale
          // included. Rotated, it is the hull: only its centre is usable.
          const turned = Math.abs(Math.sin(2 * angle)) > 1e-3;
          const quarter = !turned && Math.abs(Math.sin(angle)) > 0.5;
          const w = turned ? ((el as HTMLElement).offsetWidth || look.width) * look.zoom : quarter ? b.height : b.width;
          const h = turned ? ((el as HTMLElement).offsetHeight || look.height) * look.zoom : quarter ? b.width : b.height;
          const half = Math.min(w, h) / 2;
          const item: Item = {
            el, id: el, look, box,
            cx: (box.l + box.r) / 2, cy: (box.t + box.b) / 2,
            hw: w / 2, hh: h / 2,
            r: look.knurl > 0 ? half : Math.min(half, look.radiusPct ? (look.radius / 100) * Math.min(w, h) : look.radius),
            angle, opacity, layer, clip,
            zb: 0, zt: 0, flags: 0, light: own(look, scene), wall: look.color, support: 0
          };
          if (look.gap > 0) {
            // The opening it sits in, cut through whatever it is on.
            const g = look.gap;
            let id = this.gaps.get(el);
            if (!id) this.gaps.set(el, (id = {}));
            items.push({
              ...item, el: null, id,
              look: { ...look, ...none, part: "sunk", rise: look.gapDepth, dishX: 0, dishY: 0, grain: 0 },
              box: { l: box.l - g, t: box.t - g, r: box.r + g, b: box.b + g },
              hw: item.hw + g, hh: item.hh + g, r: item.r + g
            });
          }
          items.push(item);
        }
        if (look.clips) {
          clip = { l: Math.max(clip.l, box.l), t: Math.max(clip.t, box.t), r: Math.min(clip.r, box.r), b: Math.min(clip.b, box.b) };
        }
      }
      for (let c = el.firstElementChild; c; c = c.nextElementSibling) walk(c, fresh, angle, opacity, layer, clip, scene, selfLit);
    };
    for (let c = this.root.firstElementChild; c; c = c.nextElementSibling) walk(c, rootDirty, 0, 1, 0, all, outer, false);
    this.dirty.clear();

    // CSS paint order, near enough: z-index, then document order.
    const order = items.map((it, i) => [it, i] as const);
    order.sort((a, b) => a[0].layer - b[0].layer || a[1] - b[1]);
    const placed = stack(order.map((o) => o[0]));
    /* The studio's lit face is the top of the scene's main plate, if it has one. */
    for (const it of placed) {
      const lamp = this.lightTable[it.light]!;
      const area = it.hw * it.hh;
      if (it.look.part === "flat" && it.el && this.scenes.has(it.el)) lamp.area = area / 4;
      else if (it.look.part === "raised" && lamp.area > 0 && area > lamp.area) {
        lamp.area = area;
        lamp.level = it.zt;
      }
    }
    return placed;
  }

  private lightTable: Lamp[] = [];
  private readonly gaps = new WeakMap<Element, object>();
  /** The .amb-scene elements at work, whose fade is now traced. */
  readonly scenes = new Set<Element>();

  build(region: Region): SceneFrame {
    const items = this.collect();
    this.captured.clear();
    for (const it of items) if (it.el) this.captured.set(it.el, it.look.radius === 0);

    const lights = new Float32Array(Math.max(1, this.lightTable.length) * LIGHT_FLOATS);
    const lightData = this.lightTable.map((l) => l.data(l.level));
    lightData.forEach((d, i) => lights.set(d, i * LIGHT_FLOATS));

    const exposure = (this.lightTable.find((l) => l.studio) ?? this.lightTable[0]!).exposure;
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
    const next = new Map<object | null, { data: Float32Array; reach: Box; emits: boolean }>();
    const lightKey = lightData.map((l) => l.map((v) => v.toFixed(4)).join()).join("|");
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
      const lamp = this.lightTable[it.light]!;
      const lx = lamp.x;
      const ly = lamp.y;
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
      if (lamp.studio && body > 0.05) {
        // As tall as it stands over the last broad thing under it, since that is
        // what its shadow falls on. The softbox is wide and low: long shadows
        // away from it, and soft ones to the sides.
        let under = items[it.support];
        while (under && under.support >= 0 && under.hw * under.hh < 4 * it.hw * it.hh) under = items[under.support];
        const tall = Math.max(1, it.zt - (under?.zt ?? 0));
        const side = Math.min(14 + 2.2 * tall, 150);
        const ext = (k: number) => side + Math.max(0, k) * Math.max(0, Math.min(14 + 4.2 * tall, 260) - side);
        reach.l = it.box.l - ext(lx);
        reach.r = it.box.r + ext(-lx);
        reach.t = it.box.t - ext(ly);
        reach.b = it.box.b + ext(-ly);
      }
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
      const bevel = k.part
        ? Math.min(k.edge, t, Math.min(it.hw, it.hh) * 0.98)
        : Math.max(0, Math.min(cut * k.zoom, t - 0.5, Math.min(it.hw, it.hh) * 0.98));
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
        pane?.lit ?? 0, pane?.far ?? 0, k.rimRough, 0,
        ...(k.rim ?? k.color), 0,
        ...(lamp.studio ? [reach.l, reach.t, reach.r, reach.b] : [-1e9, -1e9, 1e9, 1e9])
      ], o);
      u[o + 10] = it.flags | (fillet ? FLAG.fillet : 0) | (k.spun ? FLAG.spun : 0) | (k.rim ? FLAG.rim : 0) | (k.ink ? FLAG.ink : 0);
      u[o + 11] = it.light;

      const emits = !k.ink && Math.max(...k.emit) > 0.02 && (it.flags & FLAG.unseen) === 0;
      const data = f.slice(o, o + PRIM_FLOATS);
      const old = this.previous.get(it.id);
      next.set(it.id, { data, reach, emits });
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
    let fresh = 0;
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
      if (relit || tiles[t * 4 + 3]! >= RESET) fresh++;
      for (const id of e) this.listData[at++] = id;
    }

    return { prims: f, primCount: n, lights, tiles, lists: this.listData, listCount: at, cols, rows, exposure, changed, fresh: fresh / Math.max(1, cols * rows) };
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
    if (k.part) {
      const sunk = s ? (s.flags & FLAG.groove) !== 0 : false;
      if (k.part === "sunk") {
        if (!it.el && sunk) {
          // A gap round something already in an opening is that opening.
          it.flags |= FLAG.unseen;
          it.zb = it.zt = base;
          return;
        }
        it.flags |= FLAG.groove;
        it.zb = base;
        it.zt = base - k.rise;
        // The gap round a cap is lined with what it is cut in.
        if (!it.el && s) {
          it.look = { ...k, color: s.look.color };
          it.wall = s.look.color;
        }
        return;
      }
      // Heights are over the panel, for a cap in an opening too; its foot is on
      // the opening's floor.
      it.zb = base;
      it.zt = k.part === "raised" ? (sunk ? s!.zb : base) + k.rise : base;
      return;
    }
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
