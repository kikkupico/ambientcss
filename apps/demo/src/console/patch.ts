export type Patch = {
  cutoff: number;
  attack: number;
  decay: number;
  reso: number;
  drive: number;
  echo: number;
  space: number;
  levels: number[];
  bank: string;
  tempo: number;
  swing: boolean;
  playing: boolean;
  steps: number[];
};

export const START: Patch = {
  cutoff: 62,
  attack: 18,
  decay: 46,
  reso: 64,
  drive: 34,
  echo: 72,
  space: 52,
  levels: [82, 58, 36, 70],
  bank: "1",
  tempo: 120,
  swing: true,
  playing: false,
  steps: [0, 3, 6, 8, 10, 13],
};

const BARS = 26;
export const STEPS = 16;
export const stepSeconds = (patch: Patch) => 60 / patch.tempo / 4;

/** The screen's bars, 0 to 1: a filter's curve that every sounding step kicks. */
export function spectrum(patch: Patch, time: number, running: boolean): number[] {
  const step = stepSeconds(patch);
  const loop = step * STEPS;
  const now = ((time % loop) + loop) % loop;
  const since = running && patch.steps.length ? Math.min(...patch.steps.map((s) => (now - s * step + loop) % loop)) : 0.12;
  const kick = Math.exp(-since / (0.08 + patch.decay / 260));
  const corner = 0.12 + (patch.cutoff / 100) * 0.86;
  const turn = (2 * Math.PI * now) / loop;
  return Array.from({ length: BARS }, (_, i) => {
    const x = i / (BARS - 1);
    const pass = 1 / (1 + (x / corner) ** 9);
    const peak = (patch.reso / 100) * 0.55 * Math.exp(-(((x - corner) / 0.07) ** 2));
    const level = patch.levels[Math.min(3, Math.floor(x * 4))]! / 100;
    const grain = 0.72 + 0.28 * Math.sin(i * 2.4 + 4 * turn) * Math.cos(i * 1.1 - 3 * turn);
    return Math.min(1, (pass * (0.3 + 0.55 * level) * grain + peak) * (0.42 + 0.58 * kick));
  });
}
