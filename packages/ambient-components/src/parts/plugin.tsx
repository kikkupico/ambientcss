import type { CSSProperties, ReactNode } from "react";
import { cn } from "../lib/cn";
import { useBankKey, useControlState } from "../core/context";
import type { AmbientMaterial } from "../core/material";

/* The parts of the plug-in look. Each is an element or two wearing the light
   classes of @ambientcss/css (.ambient, .amb-fillet, .amb-edge-cut), with sizes
   and heights in the stylesheet. They take the panel's paint, so the same parts
   are dark on a dark panel and pale on a pale one. */

type PartProps = { className?: string | undefined };

/** A cap: raised, with a bright-cut edge. Everything one touches here is one. */
export function PluginCap({
  className,
  material,
  children
}: PartProps & { material?: AmbientMaterial | undefined; children?: ReactNode | undefined }) {
  return (
    <span className={cn("amb-plugin-cap ambient amb-surface amb-fillet amb-edge-cut", className)}>
      {material && material !== "matte" ? (
        <span className={cn("amb-plugin-finish amb-surface", `amb-mat-${material}`)} />
      ) : null}
      {children}
    </span>
  );
}

/** The knob's pointer: a line, or a dot. */
export function PluginPointer({ className, dot }: PartProps & { dot?: boolean | undefined }) {
  return <span className={cn("amb-plugin-pointer", dot && "amb-plugin-pointer-dot", className)} />;
}

/** Ticks round a knob: a fine scale, longer at the ends and the middle. */
export function PluginTicks({ className, count = 21 }: PartProps & { count?: number | undefined }) {
  const { travelStart, travelSweep } = useControlState();
  const last = Math.max(1, count - 1);
  return (
    <span className={cn("amb-plugin-ticks", className)} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={cn("amb-plugin-tick", (i % (last / 2) === 0) && "amb-plugin-tick-major")}
          style={{ "--amb-marker-angle": `${travelStart + (i / last) * travelSweep}deg` } as CSSProperties}
        />
      ))}
    </span>
  );
}

/** The slot a fader or slider runs in. */
export function PluginSlot({ className }: PartProps) {
  return <span className={cn("amb-plugin-slot amb-plugin-well ambient amb-surface", className)} />;
}

/** The switch's opening. The strip beside the cap is lit when it is on. */
export function PluginSwitchSlot({ className }: PartProps) {
  return (
    <span className={cn("amb-plugin-switch-slot amb-plugin-well ambient amb-surface", className)}>
      <span className="amb-plugin-switch-light amb-self-lit" />
    </span>
  );
}

/** One key of a bank: its cap, its name, and a light under the name. */
export function PluginKey({ className, children }: PartProps & { children?: ReactNode | undefined }) {
  const { option } = useBankKey();
  return (
    <PluginCap className={cn("amb-plugin-key", className)}>
      <span className="amb-plugin-key-text">{children ?? option.label ?? option.value}</span>
      <span className="amb-plugin-key-light amb-self-lit" />
    </PluginCap>
  );
}
