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
import { Head } from "../Head";
import { Scene } from "../Scene";
import { lowerLight } from "../rooms";
import type { Room } from "../rooms";
import { saveAs, zip } from "../../../docs/src/lib/zip";
/* Not in the package: the docs site serves these files, to copy into an app. */
import { arcadeKit } from "../../../docs/static/kits/arcade-kit";
import arcadeCode from "../../../docs/static/kits/arcade-kit.tsx?raw";
import arcadeStyles from "../../../docs/static/kits/arcade-kit.css?raw";
import { haloKit } from "../../../docs/static/kits/halo-kit";
import haloCode from "../../../docs/static/kits/halo-kit.tsx?raw";
import haloStyles from "../../../docs/static/kits/halo-kit.css?raw";
import { lineKit } from "../../../docs/static/kits/line-kit";
import lineCode from "../../../docs/static/kits/line-kit.tsx?raw";
import lineStyles from "../../../docs/static/kits/line-kit.css?raw";
import { receiverKit } from "../../../docs/static/kits/receiver-kit";
import receiverCode from "../../../docs/static/kits/receiver-kit.tsx?raw";
import receiverStyles from "../../../docs/static/kits/receiver-kit.css?raw";
import "./kits.css";

const START = { gain: 62, tone: 36, level: 64, mix: 45, bank: "B", loop: true, playing: false };

const DOCS = "https://kikkupico.github.io/ambientcss/ambient-components/";

type Entry = { name: string; kit: ControlKit; about: ReactNode; files?: [code: string, styles: string] };
const KITS: Entry[] = [
  { name: "Plugin", kit: pluginKit, about: "The default look, in the panel's own paint." },
  { name: "Field", kit: fieldKit, about: "Small hardware, in colours of its own." },
  {
    name: "Arcade",
    kit: arcadeKit,
    about: "A cabinet's control panel: glossy buttons, a steel spinner and a ball-top lever.",
    files: [arcadeCode, arcadeStyles],
  },
  {
    name: "Receiver",
    kit: receiverKit,
    about: "A 1970s hi-fi: spun aluminium, engraved scales and bat toggles.",
    files: [receiverCode, receiverStyles],
  },
  {
    name: "Halo",
    kit: haloKit,
    about: "A stage controller: black rubber and gloss, with LEDs that show every value.",
    files: [haloCode, haloStyles],
  },
  {
    name: "Line",
    kit: lineKit,
    about: "Outlines only. A short one to start your own from.",
    files: [lineCode, lineStyles],
  },
];

function download(name: string, [code, styles]: [string, string]) {
  const file = `${name.toLowerCase()}-kit`;
  saveAs(`${file}.zip`, zip([{ name: `${file}.tsx`, contents: code }, { name: `${file}.css`, contents: styles }]));
}

/** The same controls for every kit, each with values of its own: shared ones would
 *  redraw every panel for a turn of one knob, which phones can't keep up with.
 *  Only `field` and `arcade` have words for a part's colour. */
function Panel({ kit }: { kit: ControlKit }) {
  const [values, setValues] = useState(START);
  const set = (next: Partial<typeof START>) => setValues((now) => ({ ...now, ...next }));
  const paint = (field: string | null, arcade: string) =>
    kit === arcadeKit ? { look: { color: arcade } } : kit === fieldKit && field ? { look: { color: field } } : null;
  return (
    <AmbientKitProvider kit={kit}>
      <div className="kit-row">
        <AmbientKnob label="Gain" {...paint("accent", "red")} value={values.gain} onChange={(gain) => set({ gain })} />
        <AmbientKnob label="Tone" {...paint(null, "blue")} value={values.tone} onChange={(tone) => set({ tone })} />
      </div>
      <div className="kit-row">
        <AmbientFader label="Level" {...paint(null, "red")} value={values.level} onChange={(level) => set({ level })} />
        <div className="kit-keys">
          <AmbientSwitch label="Loop" {...paint(null, "green")} value={values.loop} onChange={(loop) => set({ loop })} />
          <AmbientButton {...paint("black", "red")} mode="toggle" aria-label="Play" value={values.playing} onChange={(playing) => set({ playing })}>
            {values.playing ? "Stop" : "Play"}
          </AmbientButton>
        </div>
      </div>
      <AmbientSelect
        {...paint(null, "yellow")}
        orientation="horizontal"
        aria-label="Bank"
        options={["A", "B", "C"].map((value) => ({ value }))}
        value={values.bank}
        onChange={(bank) => set({ bank: bank as string })}
      />
      <AmbientSlider label="Mix" {...paint(null, "blue")} value={values.mix} onChange={(mix) => set({ mix })} />
    </AmbientKitProvider>
  );
}

export function Kits({ room }: { room: Room }) {
  const lit = lowerLight(room);
  return (
    <section id="components">
      <Head title="Ready-made components">
        Knobs, faders, sliders, switches, buttons and key banks for React, made with the same
        classes. The console at the top uses them. Each kit gives them a different look, and they
        work the same in all of them. Two come with the package. The others are two files each, to
        put in your app and change as you like.
      </Head>
      <div className="kits">
        {KITS.map(({ name, kit, about, files }) => (
          <div key={name}>
            <Scene room={lit} className="kit-panel">
              <Panel kit={kit} />
            </Scene>
            <div className="kit-name">
              <h3>{name}</h3>
              {files ? (
                <button type="button" className="kit-get" aria-label={`Download the ${name} kit`} onClick={() => download(name, files)}>
                  Download
                </button>
              ) : (
                <small>Included</small>
              )}
            </div>
            <p>{about}</p>
          </div>
        ))}
      </div>
      <a className="more more-end" href={`${DOCS}kits/`} target="_blank" rel="noopener noreferrer">About kits</a>
    </section>
  );
}
