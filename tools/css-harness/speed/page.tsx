import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { CSSProperties } from "react";
import { AmbientProvider } from "@ambientcss/components";
import type { AmbientTheme } from "@ambientcss/components";
import { mountTraced } from "@ambientcss/traced";
import type { Traced, TracedStats } from "@ambientcss/traced";
import { Console } from "../../../apps/demo/src/console/Console";
import { START } from "../../../apps/demo/src/console/patch";

/* The demo's console under the default light, for ../speed.mjs to time. */
const host = document.getElementById("root")!;
const root = createRoot(host);
const paint = {
  "--amb-albedo": "#c9ccd2",
  "--console-paint": "#e7e9ec",
  "--console-signal": "#ff5a1a",
  "--ambx-accent": "#ff6a1f",
  width: 800,
  height: 480,
} as CSSProperties;

const draw = (cutoff: number, theme?: AmbientTheme) =>
  flushSync(() =>
    root.render(
      <AmbientProvider className="console-desk" style={paint} {...(theme && { theme })}>
        <Console patch={{ ...START, cutoff }} onChange={() => undefined} />
      </AmbientProvider>,
    ),
  );
const frame = () => new Promise<number>((done) => requestAnimationFrame(done));

let traced: Traced | undefined;
let stats: TracedStats | undefined;
const moves = {
  /** The big knob, there and back. */
  knob: (t: number) => draw(50 + 40 * Math.sin(2 * Math.PI * t)),
  /** The lamp, once round the console. */
  light: (t: number) => draw(START.cutoff, { lightX: Math.cos(2 * Math.PI * t), lightY: Math.sin(2 * Math.PI * t) }),
};

draw(START.cutoff);

Object.assign(window, {
  html: host.innerHTML,
  /** Milliseconds until there is a picture to show, or null without WebGPU. */
  async trace() {
    const start = performance.now();
    traced = mountTraced(host, { onFrame: (s) => (stats = s) });
    if (!(await traced.prepare())) return null;
    traced.enable();
    return performance.now() - start;
  },
  /** Gaps between frames, and the ray tracer's resolution, while something moves. */
  async move(what: keyof typeof moves, frames: number) {
    const gaps: number[] = [];
    const gpu: number[] = [];
    let last = await frame();
    for (let i = 1; i <= frames; i++) {
      moves[what](i / frames);
      const now = await frame();
      gaps.push(now - last);
      if (stats) gpu.push(stats.gpuMs);
      last = now;
    }
    return { gaps, gpu, scale: stats?.scale };
  },
});
