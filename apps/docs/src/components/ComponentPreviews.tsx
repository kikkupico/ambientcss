import React, { useState } from "react";
import {
  AmbientButton,
  AmbientFader,
  AmbientKitProvider,
  AmbientKnob,
  AmbientPanel,
  AmbientSelect,
  AmbientSlider,
  AmbientSwitch,
  fieldKit
} from "@ambientcss/components";
import type { ControlKit } from "@ambientcss/components";
import { DocsScene } from "./DocsScene";

const DemoShell = DocsScene;

export function PanelPreview() {
  return (
    <DemoShell>
      <AmbientPanel className="docs-demo-panel">
        <AmbientButton>Power</AmbientButton>
        <AmbientSwitch label="Bypass" defaultValue />
      </AmbientPanel>
    </DemoShell>
  );
}

export function ButtonPreview() {
  const [count, setCount] = useState(0);

  return (
    <DemoShell>
      <div className="docs-demo-stack">
        <div className="docs-demo-row">
          <AmbientButton onClick={() => setCount((n) => n + 1)}>Trigger</AmbientButton>
          <AmbientButton disabled>Disabled</AmbientButton>
        </div>
        <p className="docs-demo-text">Triggered: {count}</p>
      </div>
    </DemoShell>
  );
}

export function SwitchPreview() {
  const [enabled, setEnabled] = useState(true);

  return (
    <DemoShell>
      <div className="docs-demo-row">
        <AmbientSwitch label="Power" value={enabled} onChange={setEnabled} led />
        <AmbientSwitch label="Record" defaultValue led="#ef4444" />
        <AmbientSwitch label="Small" size="sm" />
        <AmbientSwitch label="Large" size="lg" />
      </div>
    </DemoShell>
  );
}

const BANK = [{ value: "1" }, { value: "2" }, { value: "3" }, { value: "4" }];

export function SelectPreview() {
  const [bank, setBank] = useState("3");

  return (
    <DemoShell>
      <div className="docs-demo-row">
        <AmbientSelect
          label="Bank"
          options={BANK}
          value={bank}
          onChange={(next) => setBank(next as string)}
          color="#4ade80"
        />
        <AmbientSelect
          label="Accent"
          options={BANK}
          defaultValue="2"
        />
      </div>
    </DemoShell>
  );
}

export function SelectMultiPreview() {
  const [tracks, setTracks] = useState<string[]>(["A", "C"]);

  return (
    <DemoShell>
      <div className="docs-demo-stack">
        <AmbientSelect
          multiple
          orientation="horizontal"
          label="Tracks"
          color="#4ade80"
          options={[{ value: "A" }, { value: "B" }, { value: "C" }, { value: "D" }]}
          value={tracks}
          onChange={(next) => setTracks(next as string[])}
        />
        <p className="docs-demo-text">Armed: {tracks.length ? tracks.join(", ") : "none"}</p>
      </div>
    </DemoShell>
  );
}

export function SelectSizesPreview() {
  return (
    <DemoShell>
      <div className="docs-demo-row">
        <AmbientSelect size="sm" options={BANK} defaultValue="1" />
        <AmbientSelect size="md" options={BANK} defaultValue="2" />
        <AmbientSelect size="lg" options={BANK} defaultValue="3" />
      </div>
    </DemoShell>
  );
}

export function KnobPreview() {
  const [value, setValue] = useState(42);

  return (
    <DemoShell>
      <div className="docs-demo-stack">
        <AmbientKnob label="Drive" value={value} min={0} max={100} step={1} onChange={setValue} />
        <p className="docs-demo-text">Value: {value}</p>
      </div>
    </DemoShell>
  );
}

export function KnobMaterialsPreview() {
  return (
    <DemoShell>
      <div className="docs-demo-row">
        <AmbientKnob label="Paint" defaultValue={42} />
        <AmbientKnob label="Spun" material="brushed-round" defaultValue={25} />
        <AmbientKnob label="Shiny" material="shiny" defaultValue={70} />
        <AmbientKnob label="Rubber" material="blasted" defaultValue={55} />
      </div>
    </DemoShell>
  );
}

export function KnobMarkersPreview() {
  const [none, setNone] = useState(42);
  const [ends, setEnds] = useState(15);
  const [full, setFull] = useState(70);

  return (
    <DemoShell>
      <div className="docs-demo-row">
        <AmbientKnob label="None" value={none} onChange={setNone} />
        <AmbientKnob label="Ends" markers="ends" value={ends} onChange={setEnds} />
        <AmbientKnob label="Full" markers="full" value={full} onChange={setFull} />
      </div>
    </DemoShell>
  );
}

export function KnobIndicatorPreview() {
  const [line, setLine] = useState(42);
  const [dot, setDot] = useState(70);

  return (
    <DemoShell>
      <div className="docs-demo-row">
        <AmbientKnob label="Line" value={line} onChange={setLine} />
        <AmbientKnob label="Dot" indicator="circle" value={dot} onChange={setDot} />
      </div>
    </DemoShell>
  );
}

export function ButtonShapesPreview() {
  return (
    <DemoShell>
      <div className="docs-demo-row">
        <AmbientButton>Play</AmbientButton>
        <AmbientButton shape="round">On</AmbientButton>
        <AmbientButton shape="round" material="brushed-round" aria-label="Metal button" />
        <AmbientButton shape="square">FX</AmbientButton>
      </div>
    </DemoShell>
  );
}

export function SliderFaderPreview() {
  const [pan, setPan] = useState(50);
  const [level, setLevel] = useState(72);

  return (
    <DemoShell>
      <div className="docs-demo-row docs-demo-row-wide">
        <div className="docs-demo-stack">
          <AmbientSlider label="Pan" value={pan} min={0} max={100} onChange={setPan} />
          <p className="docs-demo-text">Pan: {pan}</p>
        </div>
        <div className="docs-demo-stack">
          <AmbientFader label="Level" value={level} min={0} max={100} onChange={setLevel} />
          <p className="docs-demo-text">Level: {level}</p>
        </div>
      </div>
    </DemoShell>
  );
}

export function CompositionPreview() {
  const [armed, setArmed] = useState(false);
  const [gain, setGain] = useState(45);
  const [level, setLevel] = useState(68);

  return (
    <DemoShell>
      <AmbientPanel className="docs-demo-panel docs-demo-panel-grid">
        <AmbientButton>Play</AmbientButton>
        <AmbientSwitch label="Arm" value={armed} onChange={setArmed} led="#ef4444" />
        <AmbientKnob label="Gain" value={gain} onChange={setGain} />
        <AmbientFader label="Level" value={level} onChange={setLevel} />
      </AmbientPanel>
    </DemoShell>
  );
}

/* ── Kits ────────────────────────────────────────────────────────────── */

/* The kit kits.md writes out: flat line drawing, styled in custom.css. */
const lineKit: ControlKit = {
  name: "line",
  rotary: () => ({
    className: "line-knob",
    parts: { base: <span className="line-ring" />, actuator: <span className="line-pointer" /> }
  }),
  latch: () => ({
    className: "line-switch",
    parts: { base: <span className="line-track" />, actuator: <span className="line-thumb" /> }
  }),
  looks: { rotary: [], latch: [] }
};

export function KitComparisonPreview() {
  const [level, setLevel] = useState(68);
  const [on, setOn] = useState(true);

  /* One call site, rendered twice: only the kit above it differs. */
  const controls = (
    <div className="docs-kit-row">
      <AmbientKnob label="Level" value={level} onChange={setLevel} />
      <AmbientSwitch label="On" value={on} onChange={setOn} />
    </div>
  );

  return (
    <DemoShell>
      <div className="docs-kit-columns">
        <div className="docs-kit-column">
          {controls}
          <p className="docs-demo-text">pluginKit (default)</p>
        </div>
        <div className="docs-kit-column">
          <AmbientKitProvider kit={lineKit}>{controls}</AmbientKitProvider>
          <p className="docs-demo-text">lineKit (below)</p>
        </div>
      </div>
    </DemoShell>
  );
}

export function FieldKitPreview() {
  const [playing, setPlaying] = useState(false);
  return (
    <DemoShell lowLight>
      <AmbientKitProvider kit={fieldKit}>
        <div className="docs-field">
          <div className="docs-field-row">
            <AmbientKnob label="Gain" look={{ color: "accent" }} defaultValue={62} />
            <AmbientKnob label="High" defaultValue={36} />
            <AmbientKnob label="Mid" look={{ color: "grey" }} defaultValue={70} />
            <AmbientKnob label="Low" look={{ color: "black" }} defaultValue={50} />
            <AmbientKnob label="Data" variant="encoder" defaultValue={80} />
          </div>
          <div className="docs-field-row">
            <AmbientFader label="Send" defaultValue={64} />
            <AmbientFader label="Main" look={{ color: "white" }} defaultValue={38} />
            <div className="docs-field-keys">
              <AmbientSelect
                orientation="horizontal"
                aria-label="Bank"
                options={["A", "B", "C", "D"].map((value) => ({ value }))}
                defaultValue="B"
              />
              <div className="docs-field-row">
                <AmbientButton>Cue</AmbientButton>
                <AmbientButton look={{ color: "accent" }}>Rec</AmbientButton>
                <AmbientButton look={{ color: "white" }} aria-pressed={playing} onClick={() => setPlaying(!playing)}>
                  {playing ? "Stop" : "Play"}
                </AmbientButton>
              </div>
            </div>
            <div className="docs-field-keys">
              <AmbientKnob label="Pan" variant="core" defaultValue={50} />
              <AmbientSwitch label="Loop" defaultValue />
            </div>
          </div>
        </div>
      </AmbientKitProvider>
    </DemoShell>
  );
}
