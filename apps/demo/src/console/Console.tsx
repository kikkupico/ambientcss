import type { CSSProperties } from "react";
import {
  AmbientButton,
  AmbientFader,
  AmbientKnob,
  AmbientPanel,
  AmbientSelect,
  AmbientSwitch,
} from "@ambientcss/components";
import type { Patch } from "./patch";
import { spectrum } from "./patch";
import "./console.css";

/* The instrument. This one component is the live console on the page AND the
   source of the hero film: tools/hero-film measures it in a browser and
   ambient3d/v4/console.py builds what was measured. So its geometry is in the
   v4 classes (--amb-thickness...) and never in a picture. */

const DOTS = 41;
const SWEEP = 270;
const KNOBS = [
  ["attack", "Attack"],
  ["decay", "Decay"],
  ["reso", "Reso"],
  ["drive", "Drive"],
  ["echo", "Echo"],
  ["space", "Space"],
] as const;
const CHANNELS = ["Kick", "Snare", "Hat", "Bass"];

export function Console({
  patch,
  onChange,
  time = 0,
  playhead = null,
}: {
  patch: Patch;
  onChange: (patch: Patch) => void;
  /** Seconds since the pattern started; it moves the screen. */
  time?: number;
  /** The step sounding now, or null when stopped. */
  playhead?: number | null;
}) {
  const set = (part: Partial<Patch>) => onChange({ ...patch, ...part });
  const lit = Math.round((patch.cutoff / 100) * (DOTS - 1));

  return (
    <AmbientPanel className="console">
      <div className="console-screen ambient amb-surface amb-mat-shiny" aria-hidden>
        <span className="console-readout amb-self-lit">Pattern {"ABCD"[Number(patch.bank) - 1]}</span>
        <span className="console-readout console-readout-right amb-self-lit">{patch.tempo}</span>
        {spectrum(patch, time, playhead !== null).map((level, i) => (
          <i key={i} className="console-bar amb-self-lit" style={{ left: 16 + i * 7, height: 2 + level * 58 }} />
        ))}
      </div>
      <div className="console-banks">
        <AmbientSelect
          size="md"
          orientation="horizontal"
          aria-label="Pattern"
          options={["A", "B", "C", "D"].map((label, i) => ({ value: String(i + 1), label }))}
          value={patch.bank}
          onChange={(bank) => set({ bank: bank as string })}
        />
      </div>

      <div className="console-main">
        <span className="console-ring" aria-hidden>
          {Array.from({ length: DOTS }, (_, i) => (
            <i
              key={i}
              className={i <= lit ? "amb-self-lit is-lit" : undefined}
              style={{ "--at": `${-SWEEP / 2 + (SWEEP * i) / (DOTS - 1)}deg` } as CSSProperties}
            />
          ))}
        </span>
        <span className="console-collar ambient amb-surface-concave amb-fillet amb-edge-cut" />
        <AmbientKnob
          className="console-cutoff"
          data-stands-on="5"
          size="lg"
          aria-label="Cutoff"
          travel={SWEEP}
          value={patch.cutoff}
          onChange={(cutoff) => set({ cutoff })}
        />
        <span className="console-label">Cutoff</span>
      </div>

      <div className="console-faders">
        {CHANNELS.map((name, i) => (
          <AmbientFader
            key={name}
            size="md"
            label={name}
            value={patch.levels[i]!}
            onChange={(level) => set({ levels: patch.levels.map((old, k) => (k === i ? level : old)) })}
          />
        ))}
      </div>

      <div className="console-row">
        <AmbientButton
          shape="round"
          size="lg"
          aria-label={patch.playing ? "Stop" : "Play"}
          aria-pressed={patch.playing}
          className="console-play"
          onClick={() => set({ playing: !patch.playing })}
        >
          <svg viewBox="0 0 12 12" width="14" height="14" aria-hidden>
            <path d={patch.playing ? "M2 2h8v8H2z" : "M3 1.5v9l7.5-4.5z"} fill="currentColor" />
          </svg>
        </AmbientButton>
        {KNOBS.map(([key, name]) => (
          <AmbientKnob key={key} size="sm" label={name} value={patch[key]} onChange={(v) => set({ [key]: v })} />
        ))}
        <AmbientSwitch label="Swing" size="md" value={patch.swing} onChange={(swing) => set({ swing })} />
      </div>

      <div className="console-steps">
        {[0, 1, 2, 3].map((beat) => (
          <AmbientSelect
            key={beat}
            multiple
            orientation="horizontal"
            aria-label={`Steps ${beat * 4 + 1} to ${beat * 4 + 4}`}
            options={[0, 1, 2, 3].map((k) => {
              const step = beat * 4 + k;
              return {
                value: String(step),
                ariaLabel: `Step ${step + 1}`,
                label: <span className="console-tick" data-now={step === playhead || undefined} />,
              };
            })}
            value={patch.steps.filter((s) => Math.floor(s / 4) === beat).map(String)}
            onChange={(on) =>
              set({
                steps: [...patch.steps.filter((s) => Math.floor(s / 4) !== beat), ...(on as string[]).map(Number)].sort(
                  (a, b) => a - b,
                ),
              })
            }
          />
        ))}
      </div>
    </AmbientPanel>
  );
}
