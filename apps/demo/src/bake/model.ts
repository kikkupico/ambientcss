/* The baker's inputs: ONE lighting environment, and the recipes — named
   combinations of Ambient CSS features — that get compiled under it. */

export type Light = {
  /** Light direction, -1..1 per axis (ambient's --amb-light-x / -y). */
  x: number;
  y: number;
  /** --amb-key-light-intensity, 0..1 */
  key: number;
  /** --amb-fill-light-intensity, 0..1 */
  fill: number;
  /** --amb-light-hue, 0..360 */
  hue: number;
  /** --amb-light-saturation, 0..100 (percent) */
  sat: number;
  /** --amb-albedo: any CSS colour; "" keeps ambient's calibrated reference ground. */
  albedo: string;
  /** --amb-lume-hue, 0..360: the accent glow, which only lights up as the key drops below 0.5 */
  lume: number;
};

export type Mode = "light" | "dark";

export type Edge = "none" | "chamfer" | "chamfer-2" | "fillet" | "fillet-2";
export type Surface = "none" | "flat" | "concave" | "concave-h" | "convex" | "groove";
export type Material = "matte" | "shiny" | "glass" | "brushed" | "brushed-round" | "blasted";
export type Level = 0 | 1 | 2 | 3;

export type Recipe = {
  id: string;
  /** Class name suffix: .{prefix}-{name} */
  name: string;
  surface: Surface;
  edge: Edge;
  /** "auto" = whatever the edge / groove / glass class implies. */
  thickness: "auto" | 0 | 1 | 2;
  elevation: Level;
  material: Material;
  glow: boolean;
  /** border-radius in px; 9999 = pill/circle */
  radius: number;
  /** Elevation to bake for :hover / :active, or null for no state rule. */
  hover: Level | null;
  active: Level | null;
  /** Extra elevation / thickness levels to emit as sibling classes
      (.{prefix}-{name}-e2, -t1, -e2-t1). Each is complete on its own. */
  elevations: Level[];
  thicknesses: Thickness[];
  /** Basic classes only: the class suffixes this recipe is spelled as, ANDed
      into one compound selector (.{prefix}-elevation-2.{prefix}-thickness-1).
      Absent = [name]. */
  classes?: string[];
  /** Preview sample size, px */
  w: number;
  h: number;
};

export type Thickness = 0 | 1 | 2;

export type Settings = {
  /** What Bake makes: a stylesheet of classes, or React components on top of one. */
  target: "css" | "react";
  /** React only: the components to generate (ids from ui/catalog). */
  components: string[];
  /** React only: material per component part that offers one. */
  materials: Record<string, Material>;
  /** React only: the colour of fills, pointers and lit LEDs. */
  accent: string;
  /** React only: lighting compiled to literals, or left live on ambient.css. */
  lighting: "baked" | "dynamic";
  /** Which environment(s) to bake: one, or both with a dark switch. */
  mode: Mode | "both";
  light: Light;
  dark: Light;
  /** How "both" switches: the OS preference, or a class on an ancestor. */
  darkTrigger: "media" | "class";
  darkClass: string;
  recipes: Recipe[];
  /** CSS only: bare feature classes, .{prefix}-elevation-{n} / -thickness-{n},
      that combine on one element the way ambient's own classes do. */
  basics: { elevations: Level[]; thicknesses: Thickness[] };
  prefix: string;
  minify: boolean;
  tokens: boolean;
};

type Preset = { id: string; label: string; blurb: string; dark: string; light: Light; darkLight: Light };
const L = (x: number, y: number, key: number, fill: number, hue: number, sat: number, lume = 17, albedo = ""): Light =>
  ({ x, y, key, fill, hue, sat, lume, albedo });
/* Dimming the lights alone bottoms out around #33375e: ambient's ground is
   a light-grey reflectance. A dark UI is a dark MATERIAL under dim light, so
   the dark half also lowers the albedo — the shadows keep their strength. */
const NIGHT = "#5a5a5a";

/* Every environment comes as a pair: the same room and the same direction,
   by day and after dark. Dark follows ambient's own convention (the demo's
   Night theme): the key drops to ~0.3, which flips the label colour and
   switches the lume accent on — so each pair also picks its lume hue. */
export const LIGHT_PRESETS: Preset[] = [
  {
    id: "studio", label: "Studio",
    blurb: "Ambient's calibrated default: cool softbox key from the top-left, bright fill.",
    dark: "the softbox dimmed on a dark ground, coral lume.",
    light: L(-1, -1, 0.9, 0.7, 234, 15), darkLight: L(-1, -1, 0.3, 0.06, 234, 25, 17, NIGHT),
  },
  {
    id: "overhead", label: "Overhead office",
    blurb: "Neutral ceiling panels straight above; soft, short shadows.",
    dark: "after hours: panels at a fraction, cyan lume.",
    light: L(0, -1, 0.8, 0.75, 215, 6), darkLight: L(0, -1, 0.3, 0.1, 215, 12, 195, NIGHT),
  },
  {
    id: "sun", label: "Sun / moon",
    blurb: "Strong high sun, weak sky fill: deep, crisp shadows.",
    dark: "moonlight from the same angle: cold, almost no fill.",
    light: L(0.4, -1, 1, 0.4, 48, 12), darkLight: L(0.4, -1, 0.3, 0.03, 222, 40, 205, NIGHT),
  },
  {
    id: "golden", label: "Golden hour / dusk",
    blurb: "Low warm sun from the right, amber cast.",
    dark: "the last of the sun: low amber, amber lume.",
    light: L(1, -0.5, 0.95, 0.45, 30, 45), darkLight: L(1, -0.5, 0.3, 0.04, 26, 32, 32, NIGHT),
  },
  {
    id: "overcast", label: "Overcast",
    blurb: "Diffuse blue-grey sky: fill nearly equals key, barely-there shadows.",
    dark: "a rainy evening: dim and even, teal lume.",
    light: L(-0.4, -1, 0.65, 0.7, 208, 18), darkLight: L(-0.4, -1, 0.32, 0.2, 208, 20, 185, NIGHT),
  },
  {
    id: "desk", label: "Desk lamp",
    blurb: "Warm lamp at the top-left in a bright room.",
    dark: "the same lamp in a dark room: high contrast, warm lume.",
    light: L(-1, -1, 0.85, 0.5, 36, 30), darkLight: L(-1, -1, 0.32, 0.02, 36, 34, 30, NIGHT),
  },
];

let seq = 0;
export const newId = () => `r${Date.now().toString(36)}${(seq++).toString(36)}`;

type Template = Omit<Recipe, "id">;
export const RECIPE_BASE: Template = {
  name: "item",
  surface: "flat",
  edge: "none",
  thickness: "auto",
  elevation: 0,
  material: "matte",
  glow: false,
  radius: 8,
  hover: null,
  active: null,
  elevations: [],
  thicknesses: [],
  w: 160,
  h: 96,
};

export const TEMPLATES: { label: string; recipe: Template }[] = [
  { label: "Surface (page / ground)", recipe: { ...RECIPE_BASE, name: "surface", radius: 0, w: 160, h: 96 } },
  { label: "Card (lifted sheet)", recipe: { ...RECIPE_BASE, name: "card", elevation: 1, thickness: 0, radius: 12, w: 180, h: 110 } },
  { label: "Panel (filleted slab)", recipe: { ...RECIPE_BASE, name: "panel", edge: "fillet", radius: 12, w: 180, h: 110 } },
  { label: "Button (chamfered, lifts on hover)", recipe: { ...RECIPE_BASE, name: "button", edge: "chamfer", radius: 8, hover: 1, w: 128, h: 44 } },
  { label: "Shiny key", recipe: { ...RECIPE_BASE, name: "key", edge: "fillet", material: "shiny", radius: 10, hover: 1, w: 64, h: 64 } },
  { label: "Well / input (groove)", recipe: { ...RECIPE_BASE, name: "well", surface: "groove", radius: 8, w: 180, h: 44 } },
  { label: "Knob (convex, deep fillet)", recipe: { ...RECIPE_BASE, name: "knob", surface: "convex", edge: "fillet-2", radius: 9999, w: 72, h: 72 } },
  { label: "Dish (concave)", recipe: { ...RECIPE_BASE, name: "dish", surface: "concave", edge: "chamfer", radius: 9999, w: 72, h: 72 } },
  { label: "Glass pane", recipe: { ...RECIPE_BASE, name: "glass", surface: "none", material: "glass", elevation: 1, radius: 16, w: 180, h: 110 } },
  { label: "Brushed metal plate", recipe: { ...RECIPE_BASE, name: "metal", edge: "chamfer", material: "brushed", radius: 6, w: 180, h: 110 } },
  { label: "Rubber pad (bead-blasted)", recipe: { ...RECIPE_BASE, name: "rubber", edge: "fillet", material: "blasted", radius: 12, w: 120, h: 72 } },
  { label: "Glow halo (LED)", recipe: { ...RECIPE_BASE, name: "led", glow: true, radius: 9999, w: 16, h: 16 } },
];

/** The prebaked library served at /baked/ for agents: every template, with
    pressables that press and a card that comes in every elevation. */
export const LIBRARY = (): Recipe[] =>
  TEMPLATES.map(({ recipe }) => {
    const r: Recipe = { ...recipe, id: `lib-${recipe.name}` };
    if (r.name === "card") r.elevations = [0, 2, 3];
    if (r.name === "button" || r.name === "key") r.active = 0;
    return r;
  });

export const DEFAULT_RECIPE_NAMES = ["surface", "card", "button", "well", "knob", "glass"];

export const defaultSettings = (): Settings => ({
  target: "css",
  components: ["panel", "card", "button", "switch", "segmented", "knob", "slider", "field", "led"],
  materials: {},
  accent: "#ff7f50",
  lighting: "baked",
  mode: "light",
  light: { ...LIGHT_PRESETS[0]!.light },
  dark: { ...LIGHT_PRESETS[0]!.darkLight },
  darkTrigger: "media",
  darkClass: "dark",
  recipes: DEFAULT_RECIPE_NAMES.map((n) => ({
    ...TEMPLATES.find((t) => t.recipe.name === n)!.recipe,
    id: newId(),
  })),
  basics: { elevations: [1, 2, 3], thicknesses: [1, 2] },
  prefix: "ambk",
  minify: false,
  tokens: true,
});

/** The bare feature classes. Each is ambient's .ambient plus that one level on
    a transparent, square box: only the shadow, which follows whatever
    border-radius the element has. Every chosen elevation × thickness pair is
    also baked as a compound selector, so the two combine on one element as
    amb-elevation-* / amb-thickness-* do (box-shadow itself can't be summed
    from two classes; the pair rule outranks both singles). */
export const basicRecipes = (b: Settings["basics"] | undefined): Recipe[] => {
  if (!b) return [];
  const mk = (e: Level, t: Thickness, classes: string[]): Recipe => ({
    ...RECIPE_BASE, id: `basic-${classes.join("-")}`, name: classes.join(" "), classes,
    surface: "none", radius: 0, elevation: e, thickness: t, w: 120, h: 72,
  });
  const es = [...new Set(b.elevations)].sort(), ts = [...new Set(b.thicknesses)].sort();
  return [
    ...es.map((e) => mk(e, 0, [`elevation-${e}`])),
    ...ts.map((t) => mk(0, t, [`thickness-${t}`])),
    ...es.flatMap((e) => ts.map((t) => mk(e, t, [`elevation-${e}`, `thickness-${t}`]))),
  ];
};

/** A baked recipe's class names, and the selector that matches them all. */
export const classList = (pre: string, r: Recipe): string[] => (r.classes ?? [r.name]).map((c) => `${pre}-${c}`);
export const selectorOf = (pre: string, r: Recipe): string => classList(pre, r).map((c) => `.${c}`).join("");

/** The thickness level the recipe actually renders at. */
export const effectiveThickness = (r: Recipe): Thickness => {
  if (r.thickness !== "auto") return r.thickness;
  if (r.edge === "chamfer-2" || r.edge === "fillet-2") return 2;
  if (r.edge !== "none" || r.surface === "groove" || r.material === "glass") return 1;
  return 0;
};

const clampLevel = (n: number): Level => Math.max(0, Math.min(3, n)) as Level;

/** A recipe plus the elevation / thickness siblings it asks for. Each sibling
    is a full recipe of its own (box-shadow can't be layered from two
    classes), named {name}-e{n} / -t{n} / -e{n}-t{n}; its :hover / :active
    keep the same lift relative to its own elevation. */
export const expandRecipes = (rs: Recipe[]): Recipe[] => {
  const out: Recipe[] = [];
  for (const r of rs) {
    out.push(r);
    const t0 = effectiveThickness(r);
    const es = Array.from(new Set([r.elevation, ...(r.elevations ?? [])])).sort();
    const ts = Array.from(new Set([t0, ...(r.thicknesses ?? [])])).sort();
    const shift = (l: Level | null, e: Level) => (l === null ? null : clampLevel(l - r.elevation + e));
    for (const e of es)
      for (const t of ts) {
        if (e === r.elevation && t === t0) continue;
        const name = `${r.name}${e !== r.elevation ? `-e${e}` : ""}${t !== t0 ? `-t${t}` : ""}`;
        out.push({
          ...r, id: `${r.id}~${name}`, name, elevation: e,
          thickness: t === t0 ? r.thickness : (t as Thickness),
          hover: shift(r.hover, e), active: shift(r.active, e), elevations: [], thicknesses: [],
        });
      }
  }
  return out;
};

/** The ambient.css classes a recipe stands for, in the order a person would write them. */
export const ambientClasses = (r: Recipe, elevation: Level = r.elevation): string[] => {
  const c = ["ambient"];
  if (r.surface === "flat") c.push("amb-surface");
  else if (r.surface === "groove") c.push("amb-groove");
  else if (r.surface !== "none") c.push("amb-surface", `amb-surface-${r.surface}`);
  if (r.edge !== "none") c.push(`amb-${r.edge}`);
  if (r.thickness !== "auto") c.push(`amb-thickness-${r.thickness}`);
  c.push(`amb-elevation-${elevation}`);
  if (r.material !== "matte") c.push(`amb-mat-${r.material}`);
  if (r.glow) c.push("amb-glow");
  return c;
};

const EDGE_WORDS: Record<Edge, string> = {
  none: "",
  chamfer: "chamfered edge",
  "chamfer-2": "wide chamfer",
  fillet: "rounded (filleted) edge",
  "fillet-2": "deep fillet",
};
const SURFACE_WORDS: Record<Surface, string> = {
  none: "no fill (transparent)",
  flat: "flat lit surface",
  concave: "concave (dished) face",
  "concave-h": "concave face, horizontal",
  convex: "convex (domed) face",
  groove: "recessed groove / well",
};
const MAT_WORDS: Record<Material, string> = {
  matte: "",
  shiny: "glossy",
  glass: "frosted glass (put it over content)",
  brushed: "brushed metal",
  "brushed-round": "spun metal",
  blasted: "bead-blasted rubber",
};
const THICK_WORDS = ["paper-thin sheet", "4.5mm slab", "9mm body"];
const ELEV_WORDS = ["resting on the surface", "lifted 8px", "lifted 16px", "lifted 24px"];

/** Plain-English description of a recipe, for the agent notes. */
export const describe = (r: Recipe): string => {
  if (r.classes)
    return `shadow only, no fill: ${r.thickness === 0 ? THICK_WORDS[0] : `${Number(r.thickness) * 4.5}mm body`}, ${ELEV_WORDS[r.elevation]}`;
  const parts = [
    SURFACE_WORDS[r.surface],
    EDGE_WORDS[r.edge],
    MAT_WORDS[r.material],
    r.surface === "groove" ? `${effectiveThickness(r) * 4.5}mm deep` : THICK_WORDS[effectiveThickness(r)],
    r.glow ? "emissive glow halo instead of a shadow" : ELEV_WORDS[r.elevation],
  ].filter(Boolean);
  let s = parts.join(", ");
  if (r.hover !== null) s += `; :hover → ${ELEV_WORDS[r.hover]}`;
  if (r.active !== null) s += `; :active → ${ELEV_WORDS[r.active]}`;
  return s;
};
