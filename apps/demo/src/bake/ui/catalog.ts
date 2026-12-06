/* The React target's catalogue: which components exist, and which lit PARTS
   each is built from. A part is an ordinary Bake recipe with a fixed name, so
   with baked lighting the components ride on exactly the classes (and the
   verifier) the CSS target uses; with dynamic lighting the same recipe is
   spelled as live ambient.css classes instead. */

import { RECIPE_BASE, ambientClasses, type Material, type Recipe, type Settings } from "../model";

type Part = Omit<Recipe, "id">;
const part = (p: Partial<Part> & { name: string }): Part => ({ ...RECIPE_BASE, w: 64, h: 40, ...p });

export const PARTS = {
  panel: part({ name: "panel", edge: "fillet", radius: 14, w: 200, h: 110 }),
  // the card swaps class to change elevation, so all four are emitted
  card: part({ name: "card", thickness: 0, elevation: 1, radius: 12, elevations: [0, 2, 3], w: 140, h: 90 }),
  // rests lifted, lifts further on hover, goes down on press; latched /
  // selected = the same key held down (-e0)
  button: part({ name: "button", edge: "chamfer", radius: 8, elevation: 1, hover: 2, active: 0, elevations: [0], w: 110, h: 40 }),
  track: part({ name: "track", surface: "groove", radius: 9999, w: 120, h: 14 }),
  thumb: part({ name: "thumb", surface: "convex", edge: "fillet", radius: 9999, w: 22, h: 22 }),
  tray: part({ name: "tray", surface: "groove", radius: 10, w: 200, h: 44 }),
  socket: part({ name: "socket", surface: "groove", radius: 9999, w: 64, h: 64 }),
  dial: part({ name: "dial", surface: "convex", edge: "fillet-2", radius: 9999, elevation: 1, w: 46, h: 46 }),
  field: part({ name: "field", surface: "groove", radius: 8, w: 200, h: 40 }),
  lens: part({ name: "lens", surface: "groove", radius: 9999, w: 12, h: 12 }),
} satisfies Record<string, Part>;
export type PartName = keyof typeof PARTS;

export type Component = {
  id: string;
  label: string;
  blurb: string;
  parts: PartName[];
  /** The part whose material the person may pick. */
  material?: PartName;
};

export const COMPONENTS: Component[] = [
  { id: "panel", label: "Panel", blurb: "Filleted slab to group controls on", parts: ["panel"], material: "panel" },
  { id: "card", label: "Card", blurb: "Lifted sheet, elevation 0–3", parts: ["card"], material: "card" },
  { id: "button", label: "Button", blurb: "Chamfered key; lifts on hover, presses on click, can latch", parts: ["button"], material: "button" },
  { id: "switch", label: "Switch", blurb: "On/off toggle: groove track, domed thumb", parts: ["track", "thumb"] },
  { id: "segmented", label: "Segmented", blurb: "Radio group of keys in a tray", parts: ["tray", "button"] },
  { id: "knob", label: "Knob", blurb: "Rotary control: domed dial in a socket, turning pointer", parts: ["socket", "dial"], material: "dial" },
  { id: "slider", label: "Slider", blurb: "Linear control: groove track, fill, domed thumb", parts: ["track", "thumb"] },
  { id: "field", label: "Field", blurb: "Text input recessed into the surface", parts: ["field"] },
  { id: "led", label: "LED", blurb: "Indicator lamp in a recessed lens", parts: ["lens"] },
];

/** The parts the selected components need, once each, in catalogue order. */
export const partsFor = (ids: string[]): PartName[] => {
  const want = new Set(COMPONENTS.filter((c) => ids.includes(c.id)).flatMap((c) => c.parts));
  return (Object.keys(PARTS) as PartName[]).filter((p) => want.has(p));
};

const MATERIAL_PARTS = new Set(COMPONENTS.map((c) => c.material).filter(Boolean));

export const partRecipe = (s: Pick<Settings, "materials">, name: PartName): Recipe => {
  const r: Recipe = { ...PARTS[name], id: `ui-${name}` };
  const m: Material | undefined = s.materials[name];
  if (m && MATERIAL_PARTS.has(name)) r.material = m;
  return r;
};

/** The recipes Bake compiles for the React target. */
export const componentRecipes = (s: Pick<Settings, "components" | "materials">): Recipe[] =>
  partsFor(s.components).map((n) => partRecipe(s, n));

/** Dynamic lighting: the live ambient.css classes for one part. */
export const liveClasses = (r: Recipe, extra: Partial<Recipe> = {}): string =>
  ambientClasses({ ...r, ...extra }).join(" ");
