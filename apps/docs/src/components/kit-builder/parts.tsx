/* Every element the builder can put in a frame, defined ONCE as the pair of
   things that must never drift: the React node the preview renders, and the
   source line the export prints.

   Library parts and generated shapes go through the same door. A shape is a
   `<span>` wearing ambient classes and a generated class whose rule `css.ts`
   writes — which is what a part IS in this library. */

import { Fragment } from "react";
import type { ReactNode } from "react";
import {
  PluginCap,
  PluginKey,
  PluginPointer,
  PluginSlot,
  PluginSwitchSlot,
  PluginTicks
} from "@ambientcss/components";
import type { AmbientMaterial } from "@ambientcss/components";
import { shapeAmbientClasses } from "./css";
import { mountClass, shapeClass } from "./model";
import type { KitElement, PartName, PartOption, PartProps, ShapeElement } from "./model";
import type { MaterialChoice } from "./config";

export type Piece = { node: ReactNode; code: string; imports: string[] };

/** What a part may need from the control it is being dressed into. Only one
 *  thing so far, and it is not decoration: a button's legend is the caller's
 *  and arrives through the look, so whatever part carries it has to be told. */
export type BuildContext = {
  children?: ReactNode | undefined;
  /** What generated class names are scoped by: the family, or the family
   *  and version name (`latch-toggle`) for a version after the first. */
  scope?: string | undefined;
};

/* ── helpers shared by both views ─────────────────────────────────────── */

function material(value: unknown): AmbientMaterial | undefined {
  return value === undefined || value === "default" ? undefined : (value as AmbientMaterial);
}

function attr(name: string, value: string | undefined): string {
  return value === undefined ? "" : ` ${name}="${value}"`;
}

function str(props: PartProps, key: string): string | undefined {
  const value = props[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function bool(props: PartProps, key: string, fallback: boolean): boolean {
  const value = props[key];
  return typeof value === "boolean" ? value : fallback;
}

function num(props: PartProps, key: string, fallback: number): number {
  const value = props[key];
  return typeof value === "number" ? value : fallback;
}

const MATERIAL_OPTION: PartOption = { key: "material", kind: "material", label: "Material" };

export type PartSpec = {
  label: string;
  /** One line for the picker: what this part is, physically. */
  note: string;
  /** The frame it belongs in. A lens under a glass cap has to paint first;
   *  a pointer has to turn. Getting this wrong is how a lamp goes out. */
  frame: "panel" | "base" | "actuator" | "fixture";
  options: PartOption[];
  build: (props: PartProps, ctx: BuildContext, family: string) => Piece;
};

export const PARTS: Record<PartName, PartSpec> = {
  /* The default kit's parts. One cap dresses four families; what differs is
     a class, and a button's cap is the one that carries the caller's legend. */
  PluginCap: {
    label: "Cap",
    note: "a raised cap with a bright-cut edge, in the panel's own paint",
    frame: "actuator",
    options: [MATERIAL_OPTION],
    build: (props, ctx, family) => {
      const mat = material(props.material);
      const shape = family === "rotary" ? "amb-surface-convex" : family === "travel" ? "amb-plugin-thumb" : undefined;
      const open = `<PluginCap${attr("className", shape)}${attr("material", mat)}`;
      const legend = family === "press";
      return {
        node: (
          <PluginCap className={shape} material={mat}>
            {legend ? <span className="amb-plugin-text">{ctx.children}</span> : null}
          </PluginCap>
        ),
        code: legend
          ? `${open}><span className="amb-plugin-text">{look.children as ReactNode}</span></PluginCap>`
          : `${open} />`,
        imports: ["PluginCap"]
      };
    }
  },
  PluginPointer: {
    label: "Pointer",
    note: "a line near the rim of the knob, or a dot",
    frame: "actuator",
    options: [{ key: "dot", kind: "boolean", label: "Dot" }],
    build: (props) => {
      const dot = bool(props, "dot", false);
      return {
        node: <PluginPointer dot={dot} />,
        code: `<PluginPointer${dot ? " dot" : ""} />`,
        imports: ["PluginPointer"]
      };
    }
  },
  PluginTicks: {
    label: "Tick scale",
    note: "a fine scale round the knob, longer at the ends and the middle",
    frame: "panel",
    options: [{ key: "count", kind: "number", label: "Ticks", min: 2, max: 41, step: 1 }],
    build: (props) => {
      const count = num(props, "count", 21);
      return {
        node: <PluginTicks count={count} />,
        code: `<PluginTicks count={${count}} />`,
        imports: ["PluginTicks"]
      };
    }
  },
  PluginSlot: {
    label: "Slot",
    note: "the narrow dark opening a fader or slider runs in",
    frame: "base",
    options: [],
    build: () => ({ node: <PluginSlot />, code: "<PluginSlot />", imports: ["PluginSlot"] })
  },
  PluginSwitchSlot: {
    label: "Switch slot",
    note: "the switch's opening, with an accent strip that lights when it is on",
    frame: "base",
    options: [],
    build: () => ({
      node: <PluginSwitchSlot />,
      code: "<PluginSwitchSlot />",
      imports: ["PluginSwitchSlot"]
    })
  },
  PluginKey: {
    label: "Key",
    note: "one key of a bank: its cap, its name and a light under the name",
    frame: "actuator",
    options: [],
    build: () => ({ node: <PluginKey />, code: "<PluginKey />", imports: ["PluginKey"] })
  }
};

/** Which parts are worth offering for a family. Nothing enforces this — a
 *  kit may put any markup in any frame — but a pointer in a key bank is a
 *  mistake rather than a choice. */
export const FAMILY_PARTS: Record<string, PartName[]> = {
  rotary: ["PluginCap", "PluginPointer", "PluginTicks"],
  travel: ["PluginSlot", "PluginCap"],
  press: ["PluginCap"],
  latch: ["PluginSwitchSlot", "PluginCap"],
  bank: ["PluginKey", "PluginCap"]
};

/* ── Shapes ───────────────────────────────────────────────────────────── */

function shapeContent(shape: ShapeElement, ctx: BuildContext): { node: ReactNode; code: string } {
  if (shape.content === "text") return { node: shape.text, code: `{${JSON.stringify(shape.text)}}` };
  if (shape.content === "legend")
    return { node: ctx.children, code: "{look.children as ReactNode}" };
  return { node: null, code: "" };
}

/** One shape, as markup. Everything that makes it look like anything lives
 *  in the generated stylesheet — which is what the library means when it
 *  says most of a kit is a stylesheet and a handful of spans. */
export function shapePiece(
  shape: ShapeElement,
  slug: string,
  family: string,
  ctx: BuildContext
): Piece {
  const scope = ctx.scope ?? family;
  const classes = [...shapeAmbientClasses(shape), shapeClass(slug, scope, shape)].join(" ");
  const content = shapeContent(shape, ctx);

  const inner = content.code
    ? {
        node: <span className={classes}>{content.node}</span>,
        code: `<span className="${classes}">${content.code}</span>`
      }
    : {
        node: <span className={classes} />,
        code: `<span className="${classes}" />`
      };

  if (!shape.steadyLight) return { ...inner, imports: [] };

  const mount = mountClass(slug, scope, shape);
  return {
    node: <span className={mount}>{inner.node}</span>,
    code: `<span className="${mount}">${inner.code}</span>`,
    imports: []
  };
}

/** An element of either kind, as its pair of views. */
export function elementPiece(
  element: KitElement,
  slug: string,
  family: string,
  ctx: BuildContext
): Piece {
  return element.kind === "part"
    ? PARTS[element.part].build(element.props, ctx, family)
    : shapePiece(element, slug, family, ctx);
}

/** A default material for a part, so the picker can show what it will do. */
export function partDefaults(part: PartName): PartProps {
  const props: PartProps = {};
  for (const option of PARTS[part].options) {
    if (option.kind === "boolean") props[option.key] = option.key !== "flush" && option.key !== "dot";
    if (option.kind === "material") props[option.key] = "default" as MaterialChoice;
    if (option.kind === "number") props[option.key] = option.key === "count" ? (part === "PluginTicks" ? 21 : 13) : option.min;
    if (option.kind === "choice") props[option.key] = option.values[0]!;
  }
  return props;
}

/* Fragments, for a frame holding more than one element. */
export function nodesOf(pieces: Piece[]): ReactNode {
  if (pieces.length === 1) return pieces[0]!.node;
  return (
    <>
      {pieces.map((piece, i) => (
        <Fragment key={i}>{piece.node}</Fragment>
      ))}
    </>
  );
}
