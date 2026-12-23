import { useEffect, useRef } from "react";
import type { HTMLAttributes } from "react";
import { mountTraced } from "./index";
import type { Traced, TracedOptions, TracedStats } from "./index";

export type AmbientTracedStatus = "css" | "preparing" | "traced" | "unsupported";

export type AmbientTracedProps = HTMLAttributes<HTMLDivElement> & {
  /** Trace this subtree on the GPU. Off, it is an ordinary div. */
  enabled?: boolean | undefined;
  /** Read once, at mount. */
  options?: Omit<TracedOptions, "onFrame" | "onLost"> | undefined;
  onStatus?: ((status: AmbientTracedStatus) => void) | undefined;
  onFrameStats?: ((stats: TracedStats) => void) | undefined;
};

/** Wrap a lit subtree to path trace it. Falls back to the CSS, silently and
 *  completely, wherever WebGPU is not available. */
export function AmbientTraced({
  enabled = true,
  options,
  onStatus,
  onFrameStats,
  children,
  ...rest
}: AmbientTracedProps) {
  const ref = useRef<HTMLDivElement>(null);
  const handle = useRef<Traced | null>(null);
  const callbacks = useRef({ onStatus, onFrameStats });
  callbacks.current = { onStatus, onFrameStats };

  useEffect(() => {
    if (!enabled) return;
    const report = (s: AmbientTracedStatus) => callbacks.current.onStatus?.(s);
    let cancelled = false;
    handle.current ??= mountTraced(ref.current!, {
      ...options,
      onFrame: (s) => callbacks.current.onFrameStats?.(s),
      onLost: () => report("unsupported")
    });
    const traced = handle.current;
    report("preparing");
    void traced.prepare().then((ok) => {
      if (cancelled) return;
      if (!ok) return report("unsupported");
      const swap = () => {
        traced.enable();
        report("traced");
      };
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (document.startViewTransition && !still) document.startViewTransition(() => cancelled || swap());
      else swap();
    });
    return () => {
      cancelled = true;
      traced.disable();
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
