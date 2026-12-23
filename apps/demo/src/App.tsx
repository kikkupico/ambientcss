import { useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { AmbientProvider, AmbientSelect, AmbientSwitch } from "@ambientcss/components";
import { AmbientTraced } from "@ambientcss/traced/react";
import type { AmbientTracedStatus } from "@ambientcss/traced/react";
import "@ambientcss/traced/traced.css";
import { LiveConsole } from "./LiveConsole";
import { RoomDialog } from "./RoomDialog";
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

function Scene({ room, className = "", style, ...rest }: { room: Room; className?: string; style?: CSSProperties; children: ReactNode } & Omit<React.HTMLAttributes<HTMLElement>, "style">) {
  return (
    <div {...rest} className="panel">
      <AmbientProvider className={`scene ${className}`} theme={room.theme} style={{ ...roomStyle(room), "--amb-albedo": room.paint, ...style } as CSSProperties}>
        {rest.children}
      </AmbientProvider>
    </div>
  );
}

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
      <AmbientProvider scene={false} className="modes" theme={room.theme} style={{ ...roomStyle(room), "--amb-albedo": room.paint } as CSSProperties}>
        <AmbientSwitch
          size="md"
          label={status === "unsupported" ? "Needs WebGPU" : status === "preparing" ? "Starting" : "Ray traced"}
          aria-label="Ray traced"
          value={tracing && status !== "unsupported"}
          disabled={status === "unsupported"}
          onChange={setTracing}
        />
        <AmbientSelect
          size="sm"
          orientation="horizontal"
          aria-label="Light"
          options={(Object.keys(NAMES) as Mode[]).map((value) => ({ value, ariaLabel: NAMES[value], label: <Icon>{ICONS[value]}</Icon> }))}
          value={mode}
          onChange={(next) => {
            pick(next as Mode);
            if (next !== "custom") return;
            setTuning(true);
            live.current?.scrollIntoView();   /* the film can't show a custom room, the console can */
          }}
        />
      </AmbientProvider>
      {tuning ? <RoomDialog room={room} onChange={tune} onClose={() => setTuning(false)} /> : null}

      <AmbientTraced enabled={tracing} onStatus={setStatus}>
      <header className="hero">
        <h1>ambient</h1>
        <p>Physically based CSS. Place one lamp, and every shadow, edge and curve follows.</p>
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
