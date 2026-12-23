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
import { Scene, Shell } from "../Shell";
import { lowerLight } from "../rooms";
import { lineKit } from "./line";
import "./kits.css";

const START = { gain: 62, high: 36, low: 70, pan: 50, send: 64, main: 38, mix: 45, bank: "B", loop: true, playing: false };
type Values = typeof START;

const KITS: [name: string, kit: ControlKit, about: ReactNode][] = [
  ["Plugin", pluginKit, "The default. Bright-cut caps in the panel's own paint, and one lit accent."],
  ["Field", fieldKit, "Small hardware: moulded caps in colours of their own, tight square keys and a sled switch."],
  [
    "Line",
    lineKit,
    <>
      Outlines only, with no light on them. It isn't in the package; the{" "}
      <a href="https://kikkupico.github.io/ambientcss/ambient-components/kits/#writing-one" target="_blank" rel="noopener noreferrer">
        docs
      </a>{" "}
      show how to write one like it.
    </>,
  ],
];

/** One panel for every kit. Only `field` has words for a part's colour and more
 *  than one knob, so only it is given any. */
function Panel({ kit, values, set }: { kit: ControlKit; values: Values; set: (next: Partial<Values>) => void }) {
  const field = kit === fieldKit;
  const paint = (color: string) => (field ? { look: { color } } : null);
  return (
    <AmbientKitProvider kit={kit}>
      <div className="kit-row">
        <AmbientKnob label="Gain" {...paint("accent")} value={values.gain} onChange={(gain) => set({ gain })} />
        <AmbientKnob label="High" value={values.high} onChange={(high) => set({ high })} />
        <AmbientKnob label="Low" {...paint("black")} value={values.low} onChange={(low) => set({ low })} />
        <AmbientKnob label="Pan" {...(field ? { variant: "encoder" } : null)} value={values.pan} onChange={(pan) => set({ pan })} />
      </div>
      <div className="kit-row">
        <AmbientFader label="Send" value={values.send} onChange={(send) => set({ send })} />
        <AmbientFader label="Main" {...paint("white")} value={values.main} onChange={(main) => set({ main })} />
        <div className="kit-keys">
          <AmbientSelect
            orientation="horizontal"
            aria-label="Bank"
            options={["A", "B", "C", "D"].map((value) => ({ value }))}
            value={values.bank}
            onChange={(bank) => set({ bank: bank as string })}
          />
          <div className="kit-buttons">
            <AmbientButton onClick={() => set(START)}>Reset</AmbientButton>
            <AmbientButton {...paint("accent")} mode="toggle" aria-label="Play" value={values.playing} onChange={(playing) => set({ playing })}>
              {values.playing ? "Stop" : "Play"}
            </AmbientButton>
          </div>
        </div>
        <div className="kit-keys">
          <AmbientSlider label="Mix" value={values.mix} onChange={(mix) => set({ mix })} />
          <AmbientSwitch label="Loop" value={values.loop} onChange={(loop) => set({ loop })} />
        </div>
      </div>
    </AmbientKitProvider>
  );
}

export function Kits() {
  const [values, setValues] = useState(START);
  const set = (next: Partial<Values>) => setValues((now) => ({ ...now, ...next }));
  return (
    <Shell>
      {(room) => (
        <>
          <header className="hero kits-hero">
            <h1>kits</h1>
            <p>A kit changes how every control looks and nothing about how it works. Here is one panel in three. Turn something and the others follow.</p>
          </header>
          {KITS.map(([name, kit, about]) => (
            <section key={name}>
              <h2>{name}</h2>
              <p>{about}</p>
              <Scene room={lowerLight(room)} className="kit-panel">
                <Panel kit={kit} values={values} set={set} />
              </Scene>
            </section>
          ))}
        </>
      )}
    </Shell>
  );
}
