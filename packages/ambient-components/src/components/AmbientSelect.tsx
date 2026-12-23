import { cn } from "../lib/cn";
import { AmbientBank } from "../controls/AmbientBank";
import type { AmbientBankProps } from "../controls/AmbientBank";
import type { BankOption, BankOrientation } from "../core/useBank";
import { useDress } from "../core/kit";
import type { KitLook } from "../core/kit";
import { pluginKit } from "../kits/plugin";

export type AmbientSelectOption = BankOption;
export type AmbientSelectOrientation = BankOrientation;
export type AmbientSelectSize = "sm" | "md" | "lg";

export type AmbientSelectProps = Omit<
  AmbientBankProps,
  "keyParts" | "keyPartsOn" | "keyPartsOff" | "parts" | "size"
> & {
  size?: AmbientSelectSize | undefined;
  /** Which of the active kit's versions of this control to draw — a kit
   *  may ship a pill switch and a toggle switch side by side. Names are the
   *  kit's own (see `ControlKit.variants`); an unknown name, or none, draws
   *  the kit's first. */
  variant?: string | undefined;
  /** Look options in the active kit's vocabulary. */
  look?: KitLook | undefined;
};

/**
 * A bank of keys sharing a selection model, dressed by the active kit.
 *
 * By default the keys share one dark frame; the chosen one sits lower, with a
 * light under its name. A key's parts can differ outright between on and off:
 * that is what `AmbientBank`'s `keyPartsOn` / `keyPartsOff` are for.
 */
export function AmbientSelect({ size = "md", variant, look, className, ...rest }: AmbientSelectProps) {
  const { dress } = useDress("bank", { variant, ...look }, pluginKit.bank!);
  return (
    <AmbientBank
      {...rest}
      size={size}
      className={cn(dress.className, className)}
      parts={dress.panelParts}
      keyParts={dress.parts}
      keyPartsOn={dress.onParts}
      keyPartsOff={dress.offParts}
    />
  );
}
