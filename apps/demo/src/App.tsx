import { useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { AmbientProvider, AmbientSelect, AmbientSwitch } from "@ambientcss/components";
import { AmbientTraced } from "@ambientcss/traced/react";
import type { AmbientTracedStatus } from "@ambientcss/traced/react";
import "@ambientcss/traced/traced.css";
import { LiveConsole } from "./LiveConsole";
import { RoomDialog } from "./RoomDialog";
import { Scene } from "./Scene";
import { Kits } from "./kits/Kits";
import { isDark, roomStyle } from "./rooms";
import type { Mode, Room } from "./rooms";
import { useRoom } from "./useRoom";
/* Made by tools/hero-film, both from one recording of the same component. */
import dayFilm from "./assets/console-day.mp4";
import dayPoster from "./assets/console-day.jpg";
import nightFilm from "./assets/console-night.mp4";
import nightPoster from "./assets/console-night.jpg";
import kubernetes3dShot from "./assets/kubernetes3d.jpg";

const ICONS: Record<Mode, ReactNode> = {
  day: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </>
  ),
  night: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  scifi: <path d="M12 3c.9 5.4 3.6 8.1 9 9-5.4.9-8.1 3.6-9 9-.9-5.4-3.6-8.1-9-9 5.4-.9 8.1-3.6 9-9z" />,
  custom: (
    <>
      <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
      <circle cx="16" cy="7" r="2.6" />
      <circle cx="8" cy="17" r="2.6" />
    </>
  ),
};
const NAMES: Record<Mode, string> = { day: "Day", night: "Night", scifi: "Sci-fi", custom: "Custom" };

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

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

const LINKS = [
  ["GitHub", "https://github.com/kikkupico/ambientcss"],
  ["Docs", "https://kikkupico.github.io/ambientcss/"],
  ["Bake CSS", "/bake"],
] as const;

export function App() {
  const { mode, room, pick, tune } = useRoom();
  const [tuning, setTuning] = useState(false);
  const [tracing, setTracing] = useState(() => location.pathname.startsWith("/traced"));
  const [status, setStatus] = useState<AmbientTracedStatus>("css");
  const live = useRef<HTMLElement>(null);
  const dark = isDark(room);

  return (
    <div className="page" data-dark={dark} style={roomStyle(room)}>
      <AmbientProvider scene={false} className="bar" theme={room.theme} style={{ ...roomStyle(room), "--amb-albedo": room.paint } as CSSProperties}>
        <a className="bar-name" href="/">ambient</a>
        <AmbientSelect
          size="md"
          orientation="horizontal"
          aria-label="Light"
          options={(Object.keys(NAMES) as Mode[]).map((value) => ({ value, label: <><Icon>{ICONS[value]}</Icon>{NAMES[value]}</> }))}
          value={mode}
          onChange={(next) => {
            pick(next as Mode);
            if (next !== "custom") return;
            setTuning(true);
            live.current?.scrollIntoView();   /* the film can't show a custom room, the console can */
          }}
        />
        <div className="bar-end">
          <AmbientSwitch
            size="md"
            label={status === "unsupported" ? "Needs WebGPU" : status === "preparing" ? "Starting" : "Ray traced"}
            aria-label="Ray traced"
            value={tracing && status !== "unsupported"}
            disabled={status === "unsupported"}
            onChange={setTracing}
          />
          <a className="bar-github" href="https://github.com/kikkupico/ambientcss" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub">
            <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" aria-hidden>
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
            </svg>
          </a>
        </div>
      </AmbientProvider>
      {tuning ? <RoomDialog room={room} onChange={tune} onClose={() => setTuning(false)} /> : null}

      <AmbientTraced enabled={tracing} onStatus={setStatus}>
      <header className="hero">
        <h1>Physically based CSS</h1>
        <p>Place one lamp, and every shadow, edge and curve follows.</p>
        <video
          key={dark ? "night" : "day"}
          className="film"
          src={dark ? nightFilm : dayFilm}
          poster={dark ? nightPoster : dayPoster}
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

      <Kits room={room} />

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

      <footer className="end">
        <a className="made" href="https://kubernetes3d.com/" target="_blank" rel="noopener noreferrer">
          <img src={kubernetes3dShot} alt="kubernetes3d.com, a live Kubernetes cluster drawn as a server room" loading="lazy" />
          <span>Made with Ambient CSS: kubernetes3d.com</span>
        </a>
        <nav>
          {LINKS.map(([name, href]) => (
            <a key={name} href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : null)}>
              {name}
            </a>
          ))}
        </nav>
      </footer>
      </AmbientTraced>
    </div>
  );
}
