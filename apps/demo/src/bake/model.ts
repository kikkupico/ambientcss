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
};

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
  /** Preview sample size, px */
  w: number;
  h: number;
};

export type Settings = {
  light: Light;
  recipes: Recipe[];
  prefix: string;
  minify: boolean;
  tokens: boolean;
};

export const LIGHT_PRESETS: { id: string; label: string; blurb: string; light: Light }[] = [
  {
    id: "studio",
    label: "Studio",
    blurb: "Ambient's calibrated default: cool softbox key from the top-left, bright fill.",
    light: { x: -1, y: -1, key: 0.9, fill: 0.7, hue: 234, sat: 15, albedo: "" },
  },
  {
    id: "overhead",
    label: "Overhead office",
    blurb: "Neutral ceiling panels straight above; soft, short shadows.",
    light: { x: 0, y: -1, key: 0.8, fill: 0.75, hue: 215, sat: 6, albedo: "" },
  },
  {
    id: "noon",
    label: "Hard noon sun",
    blurb: "Strong high sun, weak sky fill: deep, crisp shadows.",
    light: { x: 0.4, y: -1, key: 1, fill: 0.4, hue: 48, sat: 12, albedo: "" },
  },
  {
    id: "golden",
    label: "Golden hour",
    blurb: "Low warm sun from the right, amber cast.",
    light: { x: 1, y: -0.5, key: 0.95, fill: 0.45, hue: 30, sat: 45, albedo: "" },
  },
  {
    id: "overcast",
    label: "Overcast",
    blurb: "Diffuse blue-grey sky: fill nearly equals key, barely-there shadows.",
    light: { x: -0.4, y: -1, key: 0.65, fill: 0.7, hue: 208, sat: 18, albedo: "" },
  },
  {
    id: "desk",
    label: "Desk lamp at night",
    blurb: "Warm lamp at the top-left, a dark room: high contrast.",
    light: { x: -1, y: -1, key: 0.8, fill: 0.2, hue: 36, sat: 40, albedo: "" },
  },
  {
    id: "dim",
    label: "Dim room",
    blurb: "Low key and fill: dark surfaces, and ambient's lume accent switches on.",
    light: { x: -1, y: -1, key: 0.38, fill: 0.32, hue: 232, sat: 20, albedo: "" },
  },
];

let seq = 0;
export const newId = () => `r${Date.now().toString(36)}${(seq++).toString(36)}`;

type Template = Omit<Recipe, "id">;
const base: Template = {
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
  w: 160,
  h: 96,
};

export const TEMPLATES: { label: string; recipe: Template }[] = [
  { label: "Surface (page / ground)", recipe: { ...base, name: "surface", radius: 0, w: 160, h: 96 } },
  { label: "Card (lifted sheet)", recipe: { ...base, name: "card", elevation: 1, thickness: 0, radius: 12, w: 180, h: 110 } },
  { label: "Panel (filleted slab)", recipe: { ...base, name: "panel", edge: "fillet", radius: 12, w: 180, h: 110 } },
  { label: "Button (chamfered, lifts on hover)", recipe: { ...base, name: "button", edge: "chamfer", radius: 8, hover: 1, w: 128, h: 44 } },
  { label: "Shiny key", recipe: { ...base, name: "key", edge: "fillet", material: "shiny", radius: 10, hover: 1, w: 64, h: 64 } },
  { label: "Well / input (groove)", recipe: { ...base, name: "well", surface: "groove", radius: 8, w: 180, h: 44 } },
  { label: "Knob (convex, deep fillet)", recipe: { ...base, name: "knob", surface: "convex", edge: "fillet-2", radius: 9999, w: 72, h: 72 } },
  { label: "Dish (concave)", recipe: { ...base, name: "dish", surface: "concave", edge: "chamfer", radius: 9999, w: 72, h: 72 } },
  { label: "Glass pane", recipe: { ...base, name: "glass", surface: "none", material: "glass", elevation: 1, radius: 16, w: 180, h: 110 } },
  { label: "Brushed metal plate", recipe: { ...base, name: "metal", edge: "chamfer", material: "brushed", radius: 6, w: 180, h: 110 } },
  { label: "Rubber pad (bead-blasted)", recipe: { ...base, name: "rubber", edge: "fillet", material: "blasted", radius: 12, w: 120, h: 72 } },
  { label: "Glow halo (LED)", recipe: { ...base, name: "led", glow: true, radius: 9999, w: 16, h: 16 } },
];

export const DEFAULT_RECIPE_NAMES = ["surface", "card", "button", "well", "knob", "glass"];

export const defaultSettings = (): Settings => ({
  light: { ...LIGHT_PRESETS[0]!.light },
  recipes: DEFAULT_RECIPE_NAMES.map((n) => ({
    ...TEMPLATES.find((t) => t.recipe.name === n)!.recipe,
    id: newId(),
  })),
  prefix: "bk",
  minify: false,
  tokens: true,
});

/** The thickness level the recipe actually renders at. */
export const effectiveThickness = (r: Recipe): number => {
  if (r.thickness !== "auto") return r.thickness;
  if (r.edge === "chamfer-2" || r.edge === "fillet-2") return 2;
  if (r.edge !== "none" || r.surface === "groove" || r.material === "glass") return 1;
  return 0;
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
