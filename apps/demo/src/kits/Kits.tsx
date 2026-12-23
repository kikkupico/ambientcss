import { useState } from "react";
import type { ReactNode } from "react";
import {
  AmbientButton,
  AmbientFader,
  AmbientKitProvider,
  AmbientKnob,
  AmbientSelect,
  AmbientSlider,
  AmbientSwitch,
  fieldKit,
  pluginKit,
} from "@ambientcss/components";
import type { ControlKit } from "@ambientcss/components";
import { Scene } from "../Scene";
import { lowerLight } from "../rooms";
import type { Room } from "../rooms";
import { lineKit } from "./line";
import "./kits.css";

const START = { gain: 62, tone: 36, level: 64, mix: 45, bank: "B", loop: true, playing: false };
type Values = typeof START;

const DOCS = "https://kikkupico.github.io/ambientcss/ambient-components/";
const KITS: [name: string, kit: ControlKit, included: boolean, about: ReactNode][] = [
  ["Plugin", pluginKit, true, "The default look, in the panel's own paint."],
  ["Field", fieldKit, true, "Small hardware, in colours of its own."],
  [
    "Line",
    lineKit,
    false,
    <>
      Shows how far you can customise the same components.{" "}
      <a href={`${DOCS}kits/#writing-one`} target="_blank" rel="noopener noreferrer">
        Write your own
      </a>
    </>,
  ],
];

/** The same controls for every kit. Only `field` has words for a part's colour. */
function Panel({ kit, values, set }: { kit: ControlKit; values: Values; set: (next: Partial<Values>) => void }) {
  const paint = (color: string) => (kit === fieldKit ? { look: { color } } : null);
  return (
    <AmbientKitProvider kit={kit}>
      <div className="kit-row">
        <AmbientKnob label="Gain" {...paint("accent")} value={values.gain} onChange={(gain) => set({ gain })} />
        <AmbientKnob label="Tone" value={values.tone} onChange={(tone) => set({ tone })} />
      </div>
      <div className="kit-row">
        <AmbientFader label="Level" value={values.level} onChange={(level) => set({ level })} />
        <div className="kit-keys">
          <AmbientSwitch label="Loop" value={values.loop} onChange={(loop) => set({ loop })} />
          <AmbientButton {...paint("black")} mode="toggle" aria-label="Play" value={values.playing} onChange={(playing) => set({ playing })}>
            {values.playing ? "Stop" : "Play"}
          </AmbientButton>
        </div>
      </div>
      <AmbientSelect
        orientation="horizontal"
        aria-label="Bank"
        options={["A", "B", "C"].map((value) => ({ value }))}
        value={values.bank}
        onChange={(bank) => set({ bank: bank as string })}
      />
      <AmbientSlider label="Mix" value={values.mix} onChange={(mix) => set({ mix })} />
    </AmbientKitProvider>
  );
}

export function Kits({ room }: { room: Room }) {
  const [values, setValues] = useState(START);
  const set = (next: Partial<Values>) => setValues((now) => ({ ...now, ...next }));
  const lit = lowerLight(room);
  return (
    <section id="components">
      <h2>Ready-made components</h2>
      <p className="wide">
        Knobs, faders, sliders, switches, buttons and key banks for React, made with the same
        classes. The console at the top uses them. Each kit gives them a different look, and they
        work the same in all of them. Turn something and the others follow.
      </p>
      <div className="kits">
        {KITS.map(([name, kit, included, about]) => (
          <div key={name}>
            <Scene room={lit} className="kit-panel">
              <Panel kit={kit} values={values} set={set} />
            </Scene>
            <h3>
              {name} <small>{included ? "Included" : "Example, not included"}</small>
            </h3>
            <p>{about}</p>
          </div>
        ))}
      </div>
      <p className="get">
        <code>npm i @ambientcss/css @ambientcss/components</code>
        <a href={`${DOCS}kits/`} target="_blank" rel="noopener noreferrer">
          About kits
        </a>
      </p>
    </section>
  );
}
