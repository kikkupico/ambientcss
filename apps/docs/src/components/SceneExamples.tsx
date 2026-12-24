import React, { type CSSProperties, useState } from "react";
import { AmbientKnob, AmbientSlider } from "@ambientcss/components";
import { DocsScene } from "./DocsScene";

/* Plain elements wearing the scene classes: what the page's markup makes. */

const box = (w: number, h: number, r: number, vars: Record<string, number> = {}): CSSProperties =>
  ({
    width: w,
    height: h,
    borderRadius: r,
    ...Object.fromEntries(Object.entries(vars).map(([k, v]) => [`--amb-${k}`, v]))
  }) as CSSProperties;

function Sample({ name, children }: { name: string; children?: React.ReactNode }) {
  return (
    <div className="docs-sample">
      {children}
      <code>{name}</code>
    </div>
  );
}

function Shapes() {
  return (
    <div className="docs-demo-row">
      <Sample name="--amb-thickness: 8">
        <div className="ambient amb-surface amb-fillet" style={box(72, 72, 12, { thickness: 8 })} />
      </Sample>
      <Sample name="--amb-thickness: -6">
        <div className="ambient amb-surface" style={box(72, 72, 12, { thickness: -6 })} />
      </Sample>
      <Sample name="amb-surface-convex">
        <div className="ambient amb-surface-convex amb-fillet" style={box(72, 72, 36, { thickness: 12, curve: 0.25 })} />
      </Sample>
      <Sample name="amb-surface-concave">
        <div className="ambient amb-surface-concave amb-fillet" style={box(72, 72, 36, { thickness: 12, curve: 0.25 })} />
      </Sample>
    </div>
  );
}

export function SceneShapes() {
  return (
    <DocsScene>
      <Shapes />
    </DocsScene>
  );
}

export function SceneHeights() {
  return (
    <DocsScene>
      <div className="docs-demo-row">
        {[-8, 1, 4, 8, 14, 20].map((thickness) => (
          <Sample key={thickness} name={String(thickness)}>
            <div className="ambient amb-surface amb-fillet" style={box(56, 56, 28, { thickness })} />
          </Sample>
        ))}
      </div>
    </DocsScene>
  );
}

export function SceneEdges() {
  return (
    <DocsScene>
      <div className="docs-demo-row">
        {["amb-fillet", "amb-fillet amb-edge-satin", "amb-fillet amb-edge-cut"].map((edge) => (
          <Sample key={edge} name={edge}>
            <div className={`ambient amb-surface ${edge}`} style={box(96, 60, 12, { thickness: 6, "fillet-width": 1.5 })} />
          </Sample>
        ))}
        <Sample name="--amb-gap: 2">
          <div className="ambient amb-surface amb-fillet amb-edge-cut" style={box(96, 60, 12, { thickness: 2.5, gap: 2 })} />
        </Sample>
      </div>
    </DocsScene>
  );
}

/** One scene, and its light on its own panel. */
export function LightLab() {
  const [angle, setAngle] = useState(-30);
  const [distance, setDistance] = useState(20);
  const [key, setKey] = useState(90);
  const [fill, setFill] = useState(30);
  const rad = (angle * Math.PI) / 180;
  return (
    <DocsScene
      theme={{
        lightX: Math.round(Math.sin(rad) * 1000) / 1000,
        lightY: Math.round(-Math.cos(rad) * 1000) / 1000,
        keyLight: key / 100,
        fillLight: fill / 100,
        lightDistance: distance / 100
      }}
    >
      <div className="docs-demo-stack docs-demo-wide">
        <Shapes />
        <div className="docs-demo-row">
          <AmbientKnob label="Lamp angle" value={angle} min={-180} max={180} travel={360} onChange={setAngle} />
          <AmbientSlider label="Distance" value={distance} onChange={setDistance} />
          <AmbientSlider label="Key" value={key} onChange={setKey} />
          <AmbientSlider label="Fill" value={fill} onChange={setFill} />
        </div>
        <p className="docs-demo-text">
          <code>
            --amb-light-x: {Math.sin(rad).toFixed(2)}; --amb-light-y: {(-Math.cos(rad)).toFixed(2)};
            --amb-light-distance: {distance / 100}
          </code>
        </p>
      </div>
    </DocsScene>
  );
}
