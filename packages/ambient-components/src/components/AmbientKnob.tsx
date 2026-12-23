import { cn } from "../lib/cn";
import { AmbientRotary } from "../controls/AmbientRotary";
import type { AmbientRotaryProps } from "../controls/AmbientRotary";
import { useDress } from "../core/kit";
import type { KitLook } from "../core/kit";
import type { AmbientMaterial } from "../core/material";
import { pluginKit } from "../kits/plugin";

/** Printed scale dots on the panel around the knob: the arc's two ends, the
 *  full graduated ring, or nothing. */
export type AmbientKnobMarkers = "none" | "ends" | "full";

/** The pointer riding the rotating face: a radial bar or an offset dot. */
export type AmbientKnobIndicator = "rectangle" | "circle";

export type AmbientKnobSize = "sm" | "md" | "lg";

export type AmbientKnobProps = Omit<AmbientRotaryProps, "parts" | "size"> & {
  material?: AmbientMaterial | undefined;
  markers?: AmbientKnobMarkers | undefined;
  indicator?: AmbientKnobIndicator | undefined;
  size?: AmbientKnobSize | undefined;
  /** Which of the active kit's versions of this control to draw — a kit
   *  may ship a pill switch and a toggle switch side by side. Names are the
   *  kit's own (see `ControlKit.variants`); an unknown name, or none, draws
   *  the kit's first. */
  variant?: string | undefined;
  /** Look options in another kit's vocabulary. `material`, `markers` and
   *  `indicator` are the library's own words; a kit with others of its own
   *  takes them here, so a misspelt prop is still a compile error. */
  look?: KitLook | undefined;
};

/**
 * The rotary preset: `AmbientRotary` wearing whatever the active kit says a
 * knob looks like, and `pluginKit`'s knob when no kit is set.
 */
export function AmbientKnob({
  material,
  markers,
  indicator,
  variant,
  look,
  size = "md",
  className,
  travel,
  input,
  animate,
  ...rest
}: AmbientKnobProps) {
  const { dress, defaults } = useDress(
    "rotary",
    { variant, material, markers, indicator, ...look },
    pluginKit.rotary!
  );

  return (
    <AmbientRotary
      {...rest}
      /* Caller wins over kit, kit wins over the mechanism's own default. */
      travel={travel ?? defaults?.travel}
      input={input ?? defaults?.input}
      animate={animate ?? defaults?.animate}
      size={size}
      className={cn(dress.className, className)}
      parts={dress.parts}
    />
  );
}
