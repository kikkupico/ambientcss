/* What a family starts as.
 *
 *  Every family in this builder is composed: a list of parts and shapes you
 *  can open. A seed is where that list starts. `plugin` is the library's
 *  default kit as such a list, and `empty` is nothing at all. */

import { defaultPart, defaultShape } from "./model";
import type {
  BankKeyState,
  ElementOnly,
  FrameName,
  KitElement,
  PartName,
  PartProps,
  ShapeElement
} from "./model";

export type SeedName = "plugin" | "empty";

export const SEEDS: SeedName[] = ["plugin", "empty"];

export const SEED_LABELS: Record<SeedName, string> = {
  plugin: "Plugin",
  empty: "Blank"
};

export function part(
  frame: FrameName,
  name: PartName,
  props: PartProps = {},
  only?: ElementOnly,
  bankState?: BankKeyState
): KitElement {
  return {
    ...defaultPart(frame, name),
    props,
    ...(only ? { only } : null),
    ...(bankState ? { bankState } : null)
  };
}

export type ShapePatch = {
  box?: Partial<ShapeElement["box"]>;
  paint?: Partial<ShapeElement["paint"]>;
} & Partial<Omit<ShapeElement, "box" | "paint" | "id" | "kind" | "frame" | "name">>;

export function shape(frame: FrameName, name: string, patch: ShapePatch): ShapeElement {
  const base = defaultShape(frame, name);
  const { box, paint, ...rest } = patch;
  return {
    ...base,
    ...rest,
    box: { ...base.box, ...box },
    paint: { ...base.paint, ...paint }
  };
}

export function seedElements(family: string, seed: SeedName): KitElement[] {
  if (seed === "empty") return [];
  if (family === "rotary")
    return [
      part("panel", "PluginTicks", { count: 21 }),
      part("base", "PluginCap"),
      part("actuator", "PluginPointer", { dot: false })
    ];
  if (family === "travel") return [part("base", "PluginSlot"), part("actuator", "PluginCap")];
  if (family === "press") return [part("actuator", "PluginCap")];
  if (family === "latch") return [part("base", "PluginSwitchSlot"), part("actuator", "PluginCap")];
  return [part("actuator", "PluginKey")];
}

/** The library classes the control root wears, per seed.
 *
 *  `className` replaces rather than joins, so this string is the whole of
 *  what the root inherits from the library: it sizes the default parts and
 *  makes room for the knob's scale. A blank seed has none, so nothing shows
 *  that the layer list does not explain. */
export type SeedClasses = { rootClass: string; rootClassH: string };

export function seedRootClass(family: string, seed: SeedName): SeedClasses {
  if (seed === "empty") return { rootClass: "", rootClassH: "" };
  const root =
    {
      rotary: "amb-plugin-knob amb-plugin-knob-ticked",
      travel: "amb-plugin-travel",
      press: "amb-plugin-button amb-plugin-button-pill",
      latch: "amb-plugin-switch",
      bank: "amb-plugin-bank amb-plugin-tray ambient amb-surface"
    }[family] ?? "";
  return { rootClass: root, rootClassH: family === "travel" ? root : "" };
}

/** Root tokens a family starts with: room for graphics outside a knob, and
 *  the proportions of a switch, which is its own track. */
export function seedRoot(family: string): Record<string, number | boolean> | null {
  if (family === "rotary") return { clearanceTop: 0, clearanceSides: 0 };
  if (family === "latch") return { on: false, trackW: 12, trackH: 6, thumbW: 0.52, thumbH: 0.78, inset: 0.11 };
  return null;
}
