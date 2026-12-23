import { useEffect, useRef } from "react";
import type { HTMLAttributes } from "react";
import { mountExtreme } from "./index";
import type { Extreme, ExtremeOptions, ExtremeStats } from "./index";

export type AmbientExtremeStatus = "css" | "preparing" | "extreme" | "unsupported";

export type AmbientExtremeProps = HTMLAttributes<HTMLDivElement> & {
  /** Trace this subtree on the GPU. Off, it is an ordinary div. */
  enabled?: boolean | undefined;
  /** Read once, at mount. */
  options?: Omit<ExtremeOptions, "onFrame" | "onLost"> | undefined;
  onStatus?: ((status: AmbientExtremeStatus) => void) | undefined;
  onFrameStats?: ((stats: ExtremeStats) => void) | undefined;
};

/** Wrap a lit subtree to path trace it. Falls back to the CSS, silently and
 *  completely, wherever WebGPU is not available. */
export function AmbientExtreme({
  enabled = true,
  options,
  onStatus,
  onFrameStats,
  children,
  ...rest
}: AmbientExtremeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const handle = useRef<Extreme | null>(null);
  const callbacks = useRef({ onStatus, onFrameStats });
  callbacks.current = { onStatus, onFrameStats };

  useEffect(() => {
    if (!enabled) return;
    const report = (s: AmbientExtremeStatus) => callbacks.current.onStatus?.(s);
    let cancelled = false;
    handle.current ??= mountExtreme(ref.current!, {
      ...options,
      onFrame: (s) => callbacks.current.onFrameStats?.(s),
      onLost: () => report("unsupported")
    });
    const extreme = handle.current;
    report("preparing");
    void extreme.prepare().then((ok) => {
      if (cancelled) return;
      if (!ok) return report("unsupported");
      const swap = () => {
        extreme.enable();
        report("extreme");
      };
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (document.startViewTransition && !still) document.startViewTransition(() => cancelled || swap());
      else swap();
    });
    return () => {
      cancelled = true;
      extreme.disable();
      report("css");
    };
    // `options` is deliberately mount-only.
  }, [enabled]);

  useEffect(
    () => () => {
      handle.current?.destroy();
      handle.current = null;
    },
    []
  );

  return (
    <div {...rest} ref={ref}>
      {children}
    </div>
  );
}
