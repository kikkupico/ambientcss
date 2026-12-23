import { useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Copy, Get } from "./Copy";
import { Head } from "./Head";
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

/** HTML on a screen let into the panel, like the console's. */
function Screen({ children }: { children: string }) {
  return (
    <div className="screen amb-sunk">
      <pre className="amb-self-lit">
        <code>{children.split(/(--amb[\w-]*: [^;"]+|amb[\w-]*)/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</code>
      </pre>
      <div className="amb-self-lit"><Copy text={children} /></div>
    </div>
  );
}

/** What stands under the lamp; a phone shows the first twelve. */
const PUCKS = Array.from({ length: 18 }, (_, i) => ["amb-dome", "", "amb-dish"][(i + Math.floor(i / 6)) % 3]);

function Lamp({ room }: { room: Room }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const x = at?.x ?? room.theme.lightX;
  const y = at?.y ?? room.theme.lightY;
  return (
    <Scene
      room={{ ...room, theme: { ...room.theme, lightX: x, lightY: y } }}
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - box.left) / box.width) * 2 - 1;
        const y = ((e.clientY - box.top) / box.height) * 2 - 1;
        if (Math.hypot(x, y) > 0.08) setAt({ x, y });
      }}
      onPointerLeave={() => setAt(null)}
    >
      <div className="pucks">
        {PUCKS.map((shape, i) => (
          <div key={i} className={`puck amb-raised amb-edge-cut ${shape}`} />
        ))}
      </div>
      <Screen>
        {`${tag("amb-scene", { "--amb-light-x": x.toFixed(2), "--amb-light-y": y.toFixed(2) })}
  ${tag("amb-raised amb-dome amb-edge-cut", { "--amb-height": 14 })}</div>
</div>`}
      </Screen>
    </Scene>
  );
}

/** Tiles to pick from, and the HTML of the picked one. */
function Samples({ room, samples, start, className = "", behind }: { room: Room; samples: Sample[]; start: number; className?: string; behind?: (sample: Sample) => ReactNode }) {
  const [picked, setPicked] = useState(start);
  const { classes, vars } = samples[picked]!;
  return (
    <Scene room={room}>
      <div className={`samples ${className}`}>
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
      </div>
      <Screen>{`${tag(classes, vars)}</div>`}</Screen>
    </Scene>
  );
}

/** The stylesheet by itself: one lamp, then what can stand under it. */
export function Css({ room }: { room: Room }) {
  return (
    <section id="css">
      <Head title="One lamp, a few classes">It's a stylesheet, with no JavaScript. Move across the panel to move the lamp.</Head>
      <Lamp room={room} />

      <Head sub title="Shapes">Heights and depths are in pixels, and shadows are worked out from them. Pick one to see its HTML.</Head>
      <Samples room={room} samples={SHAPES} start={1} />

      <Head sub title="Finishes">Matched to ray traced samples of the real thing.</Head>
      <Samples
        room={room}
        samples={finishes(room)}
        start={2}
        className="samples-finishes"
        behind={({ name }) => (name === "Glass" ? <span className="behind-glass" /> : null)}
      />

      <Get command="npm i @ambientcss/css" href="https://kikkupico.github.io/ambientcss/ambient-css/classes" link="All the classes" />
    </section>
  );
}
