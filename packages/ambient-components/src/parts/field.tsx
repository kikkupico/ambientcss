import type { CSSProperties, ReactNode } from "react";
import { cn } from "../lib/cn";
import { useBankKey } from "../core/context";
import type { AmbientMaterial } from "../core/material";

/* The parts of the field look: moulded caps with a painted edge, each in its own
   colour whatever the panel's. Proportions come from ambient3d/v4/parts.py. */

/** The kit's own colours, `panel` for the panel's paint, or any CSS colour. */
export type FieldColor = "white" | "pale" | "grey" | "black" | "accent" | "panel" | (string & {});

const NAMED = ["white", "pale", "grey", "black", "accent", "panel"];

type Painted = { color: FieldColor; className?: string | undefined; children?: ReactNode | undefined };

function paint(color: FieldColor): { className: string; style?: CSSProperties | undefined } {
  return NAMED.includes(color)
    ? { className: `amb-field-${color}` }
    : { className: "", style: { "--amb-albedo": color } as CSSProperties };
}

/** Anything moulded: a skirt, a stem, a key, a fader's cap. */
export function FieldCap({
  color,
  className,
  material,
  children
}: Painted & { material?: AmbientMaterial | undefined }) {
  const p = paint(color);
  return (
    <span className={cn("amb-field-cap ambient amb-surface amb-fillet", p.className, className)} style={p.style}>
      {material && material !== "matte" ? (
        <span className={cn("amb-plugin-finish amb-surface", `amb-mat-${material}`)} />
      ) : null}
      {children}
    </span>
  );
}

/** What turns with a knob. The light on it is turned back, so it stays put. */
export function FieldTurn({ color, className, children }: Painted) {
  const p = paint(color);
  return (
    <span className={cn("amb-field-turn", p.className)} style={p.style}>
      <span className={cn("amb-field-turned", className)}>{children}</span>
    </span>
  );
}

/** One key of a bank, in an opening of its own, with a lamp above it. */
export function FieldKey({ color }: { color: FieldColor }) {
  const { option } = useBankKey();
  return (
    <>
      <span className="amb-field-lamp ambient amb-surface">
        <span className="amb-field-lamp-on amb-self-lit" />
      </span>
      <span className="amb-field-opening ambient amb-surface">
        <FieldCap color={color} className="amb-field-key">
          <span className="amb-field-text">{option.label ?? option.value}</span>
        </FieldCap>
      </span>
    </>
  );
}
