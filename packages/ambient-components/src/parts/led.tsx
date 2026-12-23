import type { CSSProperties } from "react";
import { cn } from "../lib/cn";

/** A pinprick indicator lamp. `color` is any CSS colour; unset it takes the
 *  scene's own lamp colour, the same `--amb-led-color` a bank reads. */
export function Led({
  on = true,
  color,
  className
}: {
  on?: boolean | undefined;
  color?: string | undefined;
  className?: string | undefined;
}) {
  return (
    <span
      className={cn("amb-led", !on && "amb-led-off", className)}
      style={color ? ({ "--amb-led-color": color } as CSSProperties) : undefined}
    />
  );
}
