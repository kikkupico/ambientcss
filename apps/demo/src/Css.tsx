import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Scene } from "./Scene";
import type { Room } from "./rooms";

type Vars = Record<`--${string}`, number | string>;
type Sample = {
  name: string;
  classes: string;
  vars?: Vars | undefined;
  /** The part of it to read under the tile. */
  tells: string;
  round?: boolean | undefined;
};

const edged = (name: string, classes: string, tells: string, vars: Vars): Sample => ({ name, classes, tells, vars });
const SHAPES: Sample[] = [
  edged("Low", "amb-raised amb-edge", "--amb-height: 4", { "--amb-height": 4 }),
  edged("Higher", "amb-raised amb-edge", "--amb-height: 12", { "--amb-height": 12 }),
  edged("Highest", "amb-raised amb-edge", "--amb-height: 28", { "--amb-height": 28 }),
  edged("Sunk", "amb-sunk", "amb-sunk", { "--amb-depth": 10 }),
  edged("Dome", "amb-raised amb-dome amb-edge", "amb-dome", { "--amb-height": 8 }),
  edged("Dish", "amb-raised amb-dish amb-edge", "amb-dish", { "--amb-height": 8 }),
  edged("Satin edge", "amb-raised amb-edge-satin", "amb-edge-satin", { "--amb-height": 8, "--amb-edge-width": 2 }),
  edged("Cut edge", "amb-raised amb-edge-cut", "amb-edge-cut", { "--amb-height": 8, "--amb-edge-width": 2 }),
];

const finish = (name: string, classes: string, tells: string, paint?: string, round?: boolean): Sample => ({
  name,
  classes: `ambient amb-surface amb-chamfer ${classes}`.trim(),
  tells,
  vars: paint ? { "--amb-albedo": paint } : undefined,
  round,
});
const finishes = (room: Room): Sample[] => [
  finish("Matte", "", "amb-surface", room.signal),
  finish("Shiny", "amb-mat-shiny amb-surface-convex", "amb-mat-shiny", "#b3202a"),
  finish("Brushed", "amb-mat-brushed", "amb-mat-brushed", "#b9bcc2"),
  finish("Spun", "amb-mat-brushed-round", "amb-mat-brushed-round", "#c9b083", true),
  finish("Rubber", "amb-mat-blasted", "amb-mat-blasted", "#2b2d33"),
  finish("Glass", "amb-mat-glass", "amb-mat-glass"),
];

const tag = (classes: string, vars: Vars = {}) => {
  const style = Object.entries(vars).map(([key, value]) => `${key}: ${value}`).join("; ");
  return `<div class="${classes}"${style ? ` style="${style}"` : ""}>`;
};

function Code({ children }: { children: string }) {
  const [copied, setCopied] = useState("");
  return (
    <div className="code">
      <pre><code>{children}</code></pre>
      <button type="button" onClick={() => navigator.clipboard.writeText(children).then(() => setCopied(children), () => {})}>
        {copied === children ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function Lamp({ room }: { room: Room }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const x = at?.x ?? room.theme.lightX;
  const y = at?.y ?? room.theme.lightY;
  return (
    <>
      <Scene
        room={{ ...room, theme: { ...room.theme, lightX: x, lightY: y } }}
        className="scene-lamp"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - box.left) / box.width) * 2 - 1;
          const y = ((e.clientY - box.top) / box.height) * 2 - 1;
          if (Math.hypot(x, y) > 0.08) setAt({ x, y });
        }}
        onPointerLeave={() => setAt(null)}
      >
        {["amb-dome", "", "amb-dish", "", "amb-dome", "", "amb-dish", "", "amb-dome"].map((shape, i) => (
          <div key={i} className={`puck amb-raised amb-edge-cut ${shape}`} />
        ))}
      </Scene>
      <Code>
        {`${tag("amb-scene", { "--amb-light-x": x.toFixed(2), "--amb-light-y": y.toFixed(2) })}
  ${tag("amb-raised amb-dome amb-edge-cut", { "--amb-height": 14 })}</div>
</div>`}
      </Code>
    </>
  );
}

/** Tiles to pick from, and the HTML of the picked one. */
function Samples({ room, samples, start, className = "", behind }: { room: Room; samples: Sample[]; start: number; className?: string; behind?: (sample: Sample) => ReactNode }) {
  const [picked, setPicked] = useState(start);
  const { classes, vars } = samples[picked]!;
  return (
    <>
      <Scene room={room} className={`scene-grid ${className}`}>
        {samples.map((sample, i) => (
          <button key={sample.name} type="button" className="sample" aria-pressed={i === picked} onClick={() => setPicked(i)}>
            {behind?.(sample)}
            <span className={`tile ${sample.classes} ${sample.round ? "tile-round" : ""}`} style={sample.vars as CSSProperties} />
            <span className="sample-name">
              {sample.name}
              <code>{sample.tells}</code>
            </span>
          </button>
        ))}
      </Scene>
      <Code>{`${tag(classes, vars)}</div>`}</Code>
    </>
  );
}

/** The stylesheet by itself: one lamp, then what can stand under it. */
export function Css({ room }: { room: Room }) {
  return (
    <section id="css">
      <h2>One lamp, a few classes</h2>
      <p>It's a stylesheet, with no JavaScript. Move across the panel to move the lamp.</p>
      <Lamp room={room} />

      <h3>Shapes</h3>
      <p>Heights and depths are in pixels, and shadows are worked out from them. Pick one to see its HTML.</p>
      <Samples room={room} samples={SHAPES} start={1} />

      <h3>Finishes</h3>
      <p>Matched to ray traced samples of the real thing.</p>
      <Samples
        room={room}
        samples={finishes(room)}
        start={2}
        className="scene-finishes"
        behind={({ name }) => (name === "Glass" ? <span className="behind-glass" /> : null)}
      />

      <p className="get">
        <code>npm i @ambientcss/css</code>
        <a href="https://kikkupico.github.io/ambientcss/ambient-css/classes" target="_blank" rel="noopener noreferrer">
          All the classes
        </a>
      </p>
    </section>
  );
}
