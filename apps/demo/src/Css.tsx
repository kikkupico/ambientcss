import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { Copy } from "./Copy";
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
  edged("Low", "ambient amb-surface amb-fillet", "--amb-thickness: 4", { "--amb-thickness": 4 }),
  edged("Higher", "ambient amb-surface amb-fillet", "--amb-thickness: 12", { "--amb-thickness": 12 }),
  edged("Highest", "ambient amb-surface amb-fillet", "--amb-thickness: 28", { "--amb-thickness": 28 }),
  edged("Sunk", "ambient amb-surface", "--amb-thickness: -10", { "--amb-thickness": -10 }),
  edged("Dome", "ambient amb-surface-convex amb-fillet", "amb-surface-convex", { "--amb-thickness": 8 }),
  edged("Dish", "ambient amb-surface-concave amb-fillet", "amb-surface-concave", { "--amb-thickness": 8 }),
  edged("Satin edge", "ambient amb-surface amb-fillet amb-edge-satin", "amb-edge-satin", { "--amb-thickness": 8, "--amb-fillet-width": 2 }),
  edged("Cut edge", "ambient amb-surface amb-fillet amb-edge-cut", "amb-edge-cut", { "--amb-thickness": 8, "--amb-fillet-width": 2 }),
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
  finish("Shiny", "amb-mat-shiny", "amb-mat-shiny", "#b3202a"),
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
    <div className="screen ambient amb-surface">
      <pre className="amb-self-lit">
        <code>{children.split(/(--amb[\w-]*: [^;"]+|amb[\w-]*)/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}</code>
      </pre>
      <div className="amb-self-lit"><Copy text={children} /></div>
    </div>
  );
}

/** Three by three: each circle is a side for the lamp to stand on, and the
 *  middle one is straight overhead. */
const SPOTS = ["Top left", "Top", "Top right", "Left", "Overhead", "Right", "Bottom left", "Bottom", "Bottom right"];
const SHAPES_OF_SPOTS = ["amb-surface-convex", "", "amb-surface-concave"];
/** Sunk circles beside them, for panels with room to spare. */
const HOLES = Array.from({ length: 12 }, (_, i) => i);

type Direction = { x: number; y: number };

/** The direction, swinging round to where it is told to be, or up overhead. */
function useSwing(to: Direction, moving: boolean): Direction {
  const [at, setAt] = useState(to);
  const shown = useRef(at);
  shown.current = at;
  const { x, y } = to;
  useEffect(() => {
    const from = shown.current;
    const [near, far] = [Math.min(1, Math.hypot(from.x, from.y)), Math.min(1, Math.hypot(x, y))];
    /* Overhead has no angle of its own: rise and come down straight. */
    const end = far < 0.01 ? Math.atan2(from.y, from.x) : Math.atan2(y, x);
    const start = near < 0.01 ? end : Math.atan2(from.y, from.x);
    const turn = Math.atan2(Math.sin(end - start), Math.cos(end - start));
    if (!moving || (Math.abs(turn) < 1e-4 && Math.abs(far - near) < 1e-4) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setAt({ x, y });
    const began = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, now - began) / 450);
      const k = 1 - (1 - t) ** 3;
      const [angle, lean] = [start + turn * k, near + (far - near) * k];
      setAt({ x: Math.cos(angle) * lean, y: Math.sin(angle) * lean });
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [x, y, moving]);
  return at;
}

function Lamp({ room }: { room: Room }) {
  /* None until one is picked: the panel opens under the room's own lamp. */
  const [spot, setSpot] = useState<number | null>(null);
  const to = spot === null ? { x: room.theme.lightX, y: room.theme.lightY } : { x: (spot % 3) - 1, y: Math.floor(spot / 3) - 1 };
  /* The room glides by itself; only a pick needs the swing. */
  const at = useSwing(to, spot !== null);
  return (
    <Scene room={{ ...room, theme: { ...room.theme, lightX: at.x, lightY: at.y } }}>
      <div className="pucks">
        {HOLES.map((i) => (
          <span key={i} className="puck puck-hole ambient amb-surface" aria-hidden />
        ))}
        <div className="spots" role="group" aria-label="Where the lamp is">
          {SPOTS.map((name, i) => (
            <button
              key={name}
              type="button"
              className={`puck ambient amb-surface amb-fillet ${SHAPES_OF_SPOTS[(i + Math.floor(i / 3)) % 3]}`}
              aria-label={name}
              aria-pressed={i === spot}
              onClick={() => setSpot(i)}
            >
              <span className="puck-light amb-self-lit" />
            </button>
          ))}
        </div>
      </div>
      <Screen>
        {`${tag("amb-scene", { "--amb-light-x": +to.x.toFixed(2), "--amb-light-y": +to.y.toFixed(2) })}
  ${tag("ambient amb-surface-convex amb-fillet", { "--amb-thickness": 14 })}</div>
</div>`}
      </Screen>
    </Scene>
  );
}

/** Tiles to pick from, and the HTML of the picked one. */
function Samples({ room, samples, start, className = "", behind }: { room: Room; samples: Sample[]; start: number; className?: string; behind?: (sample: Sample) => ReactNode }) {
  const [picked, setPicked] = useState(start);
  const { classes, vars } = samples[picked]!;
  /* What moves in here costs every frame, so it only does while it can be seen. */
  const tiles = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([tile]) => setSeen(tile!.isIntersecting));
    watch.observe(tiles.current!);
    return () => watch.disconnect();
  }, []);
  return (
    <Scene room={room}>
      <div ref={tiles} className={`samples ${className} ${seen ? "is-seen" : ""}`}>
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
      <Head title="One lamp, a few classes">It's a stylesheet, with no JavaScript. Pick a circle to put the lamp on that side of the panel, or the middle one for straight overhead.</Head>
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

      <a className="more more-end" href="https://kikkupico.github.io/ambientcss/ambient-css/classes" target="_blank" rel="noopener noreferrer">All the classes</a>
    </section>
  );
}
