import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  AmbientButton,
  AmbientFader,
  AmbientKitProvider,
  AmbientKnob,
  AmbientPanel,
  AmbientProvider,
  AmbientSelect,
  AmbientSlider,
  AmbientSwitch,
  consoleKit,
  type AmbientTheme
} from "@ambientcss/components";
import { AmbientExtreme, type AmbientExtremeStatus } from "@ambientcss/extreme/react";
import type { ExtremeStats } from "@ambientcss/extreme";

type Scene = Required<Omit<AmbientTheme, "highlightColor">>;

const SCENES: Record<string, Scene> = {
  Day: { lightX: -0.7, lightY: -0.8, keyLight: 0.9, fillLight: 0.55, lightHue: 234, lightSaturation: 5, lumeHue: 17 },
  Golden: { lightX: -1.5, lightY: -0.35, keyLight: 0.95, fillLight: 0.22, lightHue: 32, lightSaturation: 38, lumeHue: 17 },
  Dusk: { lightX: 0.9, lightY: -0.7, keyLight: 0.3, fillLight: 0.12, lightHue: 262, lightSaturation: 32, lumeHue: 28 },
  Night: { lightX: 0.6, lightY: -0.9, keyLight: 0.09, fillLight: 0.03, lightHue: 222, lightSaturation: 30, lumeHue: 172 }
};

const albedo = (color: string, extra?: CSSProperties) => ({ "--amb-albedo": color, ...extra }) as CSSProperties;

const FINISHES = [
  { name: "Matte", cls: "amb-mat-matte", color: "#d9472b" },
  { name: "Lacquer", cls: "amb-mat-shiny", color: "#14181f" },
  { name: "Brushed", cls: "amb-mat-brushed", color: "color(srgb-linear 0.48 0.48 0.49)" },
  { name: "Spun", cls: "amb-mat-brushed-round", color: "color(srgb-linear 0.62 0.45 0.22)" },
  { name: "Blasted", cls: "amb-mat-blasted", color: "color(srgb-linear 0.12 0.2 0.3)" }
];

export function ExtremeDemo() {
  const [name, setName] = useState("Day");
  const [theme, setTheme] = useState<Scene>(SCENES.Day!);
  const [on, setOn] = useState(true);
  const [follow, setFollow] = useState(false);
  const [status, setStatus] = useState<AmbientExtremeStatus>("css");
  const meter = useRef<HTMLSpanElement>(null);

  // Written straight to the DOM: a re-render per frame would be the most
  // expensive thing on the page.
  const onStats = useCallback((s: ExtremeStats) => {
    if (!meter.current) return;
    const done = s.samples >= s.maxSamples;
    meter.current.textContent = `${s.samples}/${s.maxSamples} samples · ${done ? "GPU idle" : `${s.gpuMs.toFixed(1)} ms`} · ${s.slabs} slabs${s.hdr ? " · HDR" : ""}`;
  }, []);

  /* Scene changes sweep the lamp rather than cutting. */
  const live = useRef(theme);
  live.current = theme;
  const anim = useRef(0);
  const go = (next: string) => {
    setName(next);
    setFollow(false);
    cancelAnimationFrame(anim.current);
    const from = live.current;
    const to = SCENES[next]!;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / 900);
      const k = 1 - (1 - t) ** 3;
      setTheme(Object.fromEntries((Object.keys(to) as (keyof Scene)[]).map((p) => [p, from[p] + (to[p] - from[p]) * k])) as Scene);
      if (t < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  useEffect(() => {
    if (!follow) return;
    const move = (e: PointerEvent) => {
      setTheme((t) => ({
        ...t,
        lightX: (e.clientX / innerWidth - 0.5) * 3,
        lightY: (e.clientY / innerHeight - 0.5) * 3
      }));
    };
    addEventListener("pointermove", move);
    return () => removeEventListener("pointermove", move);
  }, [follow]);

  const [power, setPower] = useState(true);
  const [drive, setDrive] = useState(false);
  const [mode, setMode] = useState("2");
  const [step, setStep] = useState("1");

  return (
    <AmbientProvider theme={theme} className="xt-page amb-surface">
      <AmbientExtreme enabled={on} onStatus={setStatus} onFrameStats={onStats} className="xt-stage amb-surface">
        <header className="xt-head">
          <h1>Extreme mode</h1>
          <p>
            The same HTML and the same <code>--amb-*</code> variables, path traced on your GPU underneath the live
            page. Every control still works.
          </p>
        </header>

        <AmbientPanel className="xt-device" material="matte">
          <div className="xt-row">
            <AmbientKnob size="lg" label="Cutoff" defaultValue={64} markers="full" material="brushed-round" knurlColor="#1b1c20" style={albedo("color(srgb-linear 0.6 0.6 0.62)")} />
            <AmbientKnob size="lg" label="Reso" defaultValue={28} markers="full" material="shiny" knurlColor="#101114" style={albedo("#1b1d22")} />
            <AmbientKitProvider kit={consoleKit}>
              <AmbientKnob size="lg" label="Drive" defaultValue={42} />
            </AmbientKitProvider>
            <div className="xt-faders">
              {[70, 45, 82, 30].map((v, i) => (
                <AmbientFader key={i} size="md" defaultValue={v} aria-label={`Level ${i + 1}`} />
              ))}
            </div>
          </div>

          <div className="xt-row">
            <AmbientSelect
              size="lg"
              orientation="horizontal"
              color="#ff5a1f"
              value={mode}
              onChange={(v) => setMode(v as string)}
              options={["1", "2", "3", "4"].map((value) => ({ value }))}
              aria-label="Pattern"
            />
            <AmbientSwitch size="lg" label="Power" led="#38ff7a" value={power} onChange={setPower} />
            <AmbientKitProvider kit={consoleKit}>
              <AmbientSwitch size="lg" label="Sync" led="#38c6ff" value={drive} onChange={setDrive} />
            </AmbientKitProvider>
            <AmbientSlider size="lg" label="Glide" defaultValue={55} />
          </div>

          <div className="xt-row">
            <AmbientButton size="lg" shape="round" material="shiny" aria-label="Record" style={albedo("#c8231a")} />
            <AmbientButton size="lg">Play</AmbientButton>
            <AmbientButton size="lg" material="brushed" style={albedo("color(srgb-linear 0.5 0.5 0.52)")}>Stop</AmbientButton>
            <AmbientButton size="lg" shape="square" material="blasted" style={albedo("#e8a417")}>FX</AmbientButton>
            <AmbientKitProvider kit={consoleKit}>
              <AmbientSelect
                size="lg"
                orientation="horizontal"
                color="#38c6ff"
                value={step}
                onChange={(v) => setStep(v as string)}
                options={["1", "2", "3", "4"].map((value) => ({ value, label: "", ariaLabel: `Step ${value}` }))}
                aria-label="Step"
              />
            </AmbientKitProvider>
          </div>
        </AmbientPanel>

        <section className="xt-shelf" aria-label="Finishes">
          {FINISHES.map((f, i) => (
            <figure key={f.name}>
              <div
                className={`xt-puck ambient amb-surface amb-thickness-2 amb-elevation-${i % 3} ${i % 2 ? "amb-fillet-2" : "amb-chamfer-2"} ${f.cls}`}
                style={albedo(f.color)}
              />
              <figcaption>{f.name}</figcaption>
            </figure>
          ))}
          <figure>
            <div className="xt-puck xt-under">
              <span className="amb-surface" style={albedo("#e23b2e")} />
              <span className="amb-surface" style={albedo("#f3b61f")} />
              <span className="amb-surface" style={albedo("#2467d6")} />
              <div className="xt-pane ambient amb-mat-glass amb-fillet-2 amb-elevation-1" />
            </div>
            <figcaption>Glass</figcaption>
          </figure>
        </section>
      </AmbientExtreme>

      <nav className="xt-bar ambient amb-surface amb-chamfer amb-elevation-2" aria-label="Scene">
        <button type="button" aria-pressed={on} onClick={() => setOn((v) => !v)}>
          {on ? "Extreme" : "Plain CSS"}
        </button>
        <span className="xt-sep" />
        {Object.keys(SCENES).map((s) => (
          <button key={s} type="button" aria-pressed={!follow && name === s} onClick={() => go(s)}>
            {s}
          </button>
        ))}
        <button type="button" aria-pressed={follow} onClick={() => setFollow((v) => !v)}>
          Lamp follows pointer
        </button>
        <span className="xt-meter" data-status={status}>
          {status === "unsupported" ? "WebGPU is not available here, so this is the plain CSS." : null}
          {status === "preparing" ? "Compiling shaders…" : null}
          {status === "css" ? "box-shadow and gradients only" : null}
          <span ref={meter} hidden={status !== "extreme"} />
        </span>
      </nav>
    </AmbientProvider>
  );
}
