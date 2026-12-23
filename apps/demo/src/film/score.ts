import { START, STEPS, stepSeconds } from "../console/patch";
import type { Patch } from "../console/patch";

export const FRAME = { width: 800, height: 480 };

/** The live part of the film: two bars, ending where it began. */
export const LIVE_SECONDS = stepSeconds(START) * STEPS * 2;

/** What the console shows `time` seconds in: someone playing it. Every move is a
 *  whole number of swings, so the last frame is the first. */
export function frameAt(time: number): { patch: Patch; playhead: number | null } {
  if (time <= 0 || time >= LIVE_SECONDS) return { patch: START, playhead: null };
  const turn = (2 * Math.PI * time) / LIVE_SECONDS;
  const ease = Math.sin(turn / 2) ** 2;
  return {
    playhead: Math.floor(time / stepSeconds(START)) % STEPS,
    patch: {
      ...START,
      playing: true,
      cutoff: START.cutoff - 44 * ease * Math.cos(turn),
      echo: START.echo - 40 * ease,
      drive: START.drive + 38 * ease,
      levels: START.levels.map((level, i) => level + [-22, 20, 40, -34][i]! * Math.sin(turn / 2 + i * 0.4) * ease),
    },
  };
}
