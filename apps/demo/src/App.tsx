import { useRef, useState } from "react";
import type { CSSProperties } from "react";
import { LiveConsole } from "./LiveConsole";
import { Scene, Shell } from "./Shell";
import { isDark } from "./rooms";
import type { Room } from "./rooms";
/* Made by tools/hero-film, both from one recording of the same component. */
import dayFilm from "./assets/console-day.mp4";
import dayPoster from "./assets/console-day.jpg";
import nightFilm from "./assets/console-night.mp4";
import nightPoster from "./assets/console-night.jpg";
import kubernetes3dShot from "./assets/kubernetes3d.jpg";

function Lamp({ room }: { room: Room }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const lit: Room = at ? { ...room, theme: { ...room.theme, lightX: at.x, lightY: at.y } } : room;
  return (
    <Scene
      room={lit}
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
  );
}

const SHAPES: [name: string, classes: string, vars: Record<string, number>][] = [
  ["Raised 4", "amb-raised amb-edge", { "--amb-height": 4 }],
  ["Raised 12", "amb-raised amb-edge", { "--amb-height": 12 }],
  ["Raised 28", "amb-raised amb-edge", { "--amb-height": 28 }],
  ["Sunk", "amb-sunk", { "--amb-depth": 10 }],
  ["Dome", "amb-raised amb-dome amb-edge", { "--amb-height": 8 }],
  ["Dish", "amb-raised amb-dish amb-edge", { "--amb-height": 8 }],
  ["Satin edge", "amb-raised amb-edge-satin", { "--amb-height": 8, "--amb-edge-width": 2 }],
  ["Cut edge", "amb-raised amb-edge-cut", { "--amb-height": 8, "--amb-edge-width": 2 }],
];
const FINISHES: [name: string, finish: string, paint?: string][] = [
  ["Matte", "", "var(--console-signal)"],
  ["Shiny", "amb-mat-shiny amb-surface-convex", "#b3202a"],
  ["Brushed", "amb-mat-brushed", "#b9bcc2"],
  ["Spun", "amb-mat-brushed-round", "#c9b083"],
  ["Rubber", "amb-mat-blasted", "#2b2d33"],
  ["Glass", "amb-mat-glass"],
];

export function App() {
  const live = useRef<HTMLElement>(null);
  return (
    <Shell
      /* the film can't show a custom room, the console can */
      onCustom={() => live.current?.scrollIntoView()}
      end={
        <a className="made" href="https://kubernetes3d.com/" target="_blank" rel="noopener noreferrer">
          <img src={kubernetes3dShot} alt="kubernetes3d.com, a live Kubernetes cluster drawn as a server room" loading="lazy" />
          <span>Made with Ambient CSS: kubernetes3d.com</span>
        </a>
      }
    >
      {(room, status) => (
      <>
      <header className="hero">
        <h1>ambient</h1>
        <p>Physically based CSS. Place one lamp, and every shadow, edge and curve follows.</p>
        <video
          key={isDark(room) ? "night" : "day"}
          className="film"
          src={isDark(room) ? nightFilm : dayFilm}
          poster={isDark(room) ? nightPoster : dayPoster}
          width={1600}
          height={960}
          autoPlay={!window.matchMedia("(prefers-reduced-motion: reduce)").matches}
          controls={window.matchMedia("(prefers-reduced-motion: reduce)").matches}
          loop
          muted
          playsInline
          aria-label="An instrument console ray traced in Blender turns to face the viewer, then a wipe reveals the same console drawn in CSS, being played."
        />
      </header>

      <section ref={live}>
        <h2>The same console, live</h2>
        <p>{status === "traced"
            ? "The same HTML, now ray traced on your GPU with Blender's lamps. It still plays."
            : "Every part is HTML and box-shadow. Press play and turn something."}</p>
        <LiveConsole room={room} />
      </section>

      <section>
        <h2>One lamp</h2>
        <p>Move across the panel to move the lamp.</p>
        <Lamp room={room} />
      </section>

      <section>
        <h2>Shapes</h2>
        <p>Heights and depths are in pixels. Shadows are worked out from them.</p>
        <Scene room={room} className="scene-grid">
          {SHAPES.map(([name, classes, vars]) => (
            <figure key={name}>
              <div className={`tile ${classes}`} style={vars as CSSProperties} />
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </Scene>
      </section>

      <section>
        <h2>Finishes</h2>
        <p>Matched to ray traced samples of the real thing.</p>
        <Scene room={room} className="scene-grid scene-finishes">
          {FINISHES.map(([name, finish, paint]) => (
            <figure key={name}>
              {name === "Glass" ? <span className="behind-glass" /> : null}
              <div
                className={`tile ambient amb-surface amb-chamfer ${finish} ${name === "Spun" ? "tile-round" : ""}`}
                style={paint ? ({ "--amb-albedo": paint } as CSSProperties) : undefined}
              />
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </Scene>
      </section>
      </>
      )}
    </Shell>
  );
}
