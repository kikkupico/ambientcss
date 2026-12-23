import React, { type CSSProperties, useState } from "react";
import { AmbientKnob, AmbientSlider } from "@ambientcss/components";
import { DocsScene } from "./DocsScene";

/* Plain elements wearing the scene classes: what the page's markup makes. */

const box = (w: number, h: number, r: number, vars: Record<string, number> = {}): CSSProperties =>
  ({
    width: w,
    height: h,
    borderRadius: r,
    "--amb-radius": r,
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
      <Sample name="amb-raised">
        <div className="amb-raised amb-edge" style={box(72, 72, 12, { height: 8 })} />
      </Sample>
      <Sample name="amb-sunk">
        <div className="amb-sunk" style={box(72, 72, 12, { depth: 6 })} />
      </Sample>
      <Sample name="amb-dome">
        <div className="amb-raised amb-dome amb-edge" style={box(72, 72, 36, { height: 12, curve: 0.25 })} />
      </Sample>
      <Sample name="amb-dish">
        <div className="amb-raised amb-dish amb-edge" style={box(72, 72, 36, { height: 12, curve: 0.25 })} />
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
        {[1, 4, 8, 14, 20].map((height) => (
          <Sample key={height} name={String(height)}>
            <div className="amb-raised amb-edge" style={box(56, 56, 28, { height })} />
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
        {["amb-edge", "amb-edge-satin", "amb-edge-cut"].map((edge) => (
          <Sample key={edge} name={edge}>
            <div className={`amb-raised ${edge}`} style={box(96, 60, 12, { height: 6, "edge-width": 1.5 })} />
          </Sample>
        ))}
        <Sample name="--amb-gap: 2">
          <div className="amb-raised amb-edge-cut" style={box(96, 60, 12, { height: 2.5, gap: 2 })} />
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
