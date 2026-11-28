import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import ambientCss from "@ambientcss/css/ambient.css?raw";
import kitTsx from "./ui/kit.tsx?raw";
import kitCss from "./ui/kit.css?raw";
import * as K from "./ui/kit";
import { COMPONENTS, componentRecipes } from "./ui/catalog";
import { emitReact, previewClasses, reactNotes, type ReactOut } from "./ui/emit";
import { Baker, DARK_MEDIA, type BakeResult, type Mismatch } from "./engine";
import {
  LIBRARY, LIGHT_PRESETS, TEMPLATES, ambientClasses, basicRecipes, classList, defaultSettings, describe, effectiveThickness, expandRecipes, newId,
  type Edge, type Level, type Light, type Material, type Mode, type Recipe, type Settings, type Surface, type Thickness,
} from "./model";

/* ------------------------------------------------------------ persistence */

const readHash = (): Settings | null => {
  try {
    const h = location.hash.slice(1);
    if (!h) return null;
    const s = JSON.parse(decodeURIComponent(atob(h))) as Settings;
    if (!s.light || !Array.isArray(s.recipes)) return null;
    const d = defaultSettings();
    // older links predate dark mode, lume and variants: fill those in
    return {
      ...d, ...s,
      light: { ...d.light, ...s.light },
      dark: { ...d.dark, ...s.dark },
      recipes: s.recipes.map((r) => ({ ...r, elevations: r.elevations ?? [], thicknesses: r.thicknesses ?? [], id: r.id || newId() })),
    };
  } catch {
    return null;
  }
};
const writeHash = (s: Settings) => {
  const h = btoa(encodeURIComponent(JSON.stringify(s)));
  history.replaceState(null, "", `#${h}`);
};

const sameLight = (a: Light, b: Light) =>
  a.x === b.x && a.y === b.y && a.key === b.key && a.fill === b.fill && a.hue === b.hue && a.sat === b.sat && a.lume === b.lume;

const AMBIENT_BYTES = new Blob([ambientCss]).size;
const kb = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

/* ------------------------------------------------------------------ app */

export function Bake() {
  const [s, setS] = useState<Settings>(() => readHash() ?? defaultSettings());
  const [baker, setBaker] = useState<Baker | null>(null);
  const [view, setView] = useState<"baked" | "original">("baked");
  const [tab, setTab] = useState<"css" | "react" | "notes">("css");
  // a link with settings skips the start screen
  const [started, setStarted] = useState(() => !!location.hash);
  const isReact = s.target === "react";
  const dynamic = isReact && s.lighting === "dynamic";
  const [open, setOpen] = useState<string | null>(null);
  // which environment the sliders edit and the preview shows, in "both"
  const [editing, setEditing] = useState<Mode>("light");
  const shown: Mode = s.mode === "both" ? editing : s.mode;

  useEffect(() => {
    let alive = true;
    Baker.create(ambientCss).then((b) => {
      // handle for scripted sweeps while developing
      if (location.hostname === "localhost") Object.assign(window, { __bake: { baker: b, describe, TEMPLATES, LIGHT_PRESETS, LIBRARY, defaultSettings, newId, componentRecipes, emitReact, reactNotes, tpl: { tsx: kitTsx, css: kitCss } } });
      if (alive) setBaker(b);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (started) writeHash(s);
  }, [s, started]);

  const presetOf = (m: Mode) => LIGHT_PRESETS.find((p) => sameLight(m === "light" ? p.light : p.darkLight, s[m]));
  const preset =
    s.mode === "both" ? (presetOf("light")?.id === presetOf("dark")?.id ? presetOf("light") : undefined) : presetOf(s.mode);
  const labels = useMemo(() => {
    const l = (m: Mode) => {
      const p = presetOf(m);
      return p ? `"${p.label}"${m === "dark" ? " (dark)" : ""}` : "(custom)";
    };
    return { light: l("light"), dark: l("dark") };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.light, s.dark]);

  // the React target bakes its components' parts; their tokens are always needed
  const eff = useMemo<Settings>(
    () => (isReact ? { ...s, recipes: componentRecipes(s), basics: { elevations: [], thicknesses: [] }, tokens: true } : s),
    [s, isReact]
  );
  const result = useMemo<{ r: BakeResult; bad: Mismatch[] } | null>(() => {
    if (!baker) return null;
    const r = baker.bake(eff, describe, labels);
    const bad = dynamic ? [] : baker.verify(r.css, eff, r);
    return { r, bad };
  }, [baker, eff, labels, dynamic]);
  const react = useMemo<(ReactOut & { notes: string }) | null>(() => {
    if (!isReact || !result || !s.components.length) return null;
    const out = emitReact(s, { tsx: kitTsx, css: kitCss }, result.r.css, result.r.lightLines);
    return { ...out, notes: reactNotes(s, out, result.r.notes) };
  }, [isReact, result, s]);
  const shownTab = !isReact && tab === "react" ? "css" : tab;
  const text = !result
    ? "Measuring ambient.css…"
    : isReact && !react
      ? "Pick at least one component."
      : shownTab === "react"
        ? react!.tsx
        : shownTab === "notes"
          ? (react?.notes ?? result.r.notes)
          : (react?.css ?? result.r.css);
  const fileName =
    shownTab === "react" ? react!.tsxName : shownTab === "notes" ? `${s.prefix || "ambk"}-notes.md` : (react?.cssName ?? `${s.prefix || "ambk"}.css`);
  const pick = (target: Settings["target"]) => {
    setS((p) => ({ ...p, target }));
    setTab(target === "react" ? "react" : "css");
    setStarted(true);
  };


  const cur = s[shown];
  const setLight = (patch: Partial<Light>) => setS((p) => ({ ...p, [shown]: { ...p[shown], ...patch } }));
  const pickPreset = (pr: (typeof LIGHT_PRESETS)[number]) =>
    setS((p) => ({
      ...p,
      light: { ...pr.light, albedo: p.light.albedo },
      // the dark half's albedo is part of the preset (a dark ground), so it is taken as given
      dark: { ...pr.darkLight },
    }));
  const setRecipe = (id: string, patch: Partial<Recipe>) =>
    setS((p) => ({ ...p, recipes: p.recipes.map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
  const removeRecipe = (id: string) => setS((p) => ({ ...p, recipes: p.recipes.filter((r) => r.id !== id) }));
  const addRecipe = (tpl: Omit<Recipe, "id">) => {
    const taken = new Set(s.recipes.map((r) => r.name));
    let name = tpl.name;
    for (let i = 2; taken.has(name); i++) name = `${tpl.name}-${i}`;
    const id = newId();
    setS((p) => ({ ...p, recipes: [...p.recipes, { ...tpl, name, id }] }));
    setOpen(id);
  };

  const dupNames = useMemo(() => {
    const seen = new Set<string>(), dup = new Set<string>();
    for (const r of s.recipes) (seen.has(r.name) ? dup : seen).add(r.name);
    // a recipe may not take a basic class's name either
    for (const r of basicRecipes(s.basics)) if (r.classes!.length === 1 && seen.has(r.name)) dup.add(r.name);
    return dup;
  }, [s.recipes, s.basics]);

  if (!started) return <Start onPick={pick} />;

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden />
          <div>
            <h1>Bake</h1>
            <p>
              {isReact
                ? "Pick a lighting environment and the controls you need. Get React components and their stylesheet, with "
                : "Pick one lighting environment and the surfaces you need. Get plain, static CSS with "}
              <a href="/">Ambient CSS</a>'s physically based shadows{" "}
              {dynamic ? "live, re-lightable at runtime." : "already worked out: no variables, no runtime, just literals."}
            </p>
          </div>
        </div>
        <div className="seg target">
          <button className={!isReact ? "on" : ""} onClick={() => pick("css")}>CSS only</button>
          <button className={isReact ? "on" : ""} onClick={() => pick("react")}>React + CSS</button>
        </div>
      </header>

      <aside className="controls">
        <section>
          <h2>1 · Environment</h2>
          <div className="seg wide">
            {(["light", "dark", "both"] as const).map((m) => (
              <button key={m} className={s.mode === m ? "on" : ""} onClick={() => setS((p) => ({ ...p, mode: m }))}>
                {m === "light" ? "☀ Light" : m === "dark" ? "☾ Dark" : "☀ + ☾ Both"}
              </button>
            ))}
          </div>
          <div className="presets">
            {LIGHT_PRESETS.map((p) => (
              <button
                key={p.id}
                className={`chip ${preset?.id === p.id ? "on" : ""}`}
                title={`${p.blurb} After dark: ${p.dark}`}
                onClick={() => pickPreset(p)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="hint">
            {preset
              ? s.mode === "light" ? preset.blurb : s.mode === "dark" ? `After dark: ${preset.dark}` : `${preset.blurb} After dark: ${preset.dark}`
              : "Custom light."}
          </p>
          {s.mode === "both" && (
            <div className="seg wide sub">
              <span className="segl">Editing</span>
              <button className={editing === "light" ? "on" : ""} onClick={() => setEditing("light")}>☀ Light</button>
              <button className={editing === "dark" ? "on" : ""} onClick={() => setEditing("dark")}>☾ Dark</button>
            </div>
          )}

          <div className="dirrow">
            <DirPad x={cur.x} y={cur.y} onChange={(x, y) => setLight({ x, y })} />
            <div className="sliders">
              <Slider label="Light x" min={-1} max={1} step={0.05} value={cur.x} onChange={(x) => setLight({ x })} />
              <Slider label="Light y" min={-1} max={1} step={0.05} value={cur.y} onChange={(y) => setLight({ y })} />
            </div>
          </div>
          <Slider label="Key light" min={0} max={1} step={0.01} value={cur.key} onChange={(key) => setLight({ key })} />
          <Slider label="Fill light" min={0} max={1} step={0.01} value={cur.fill} onChange={(fill) => setLight({ fill })} />
          <Slider label="Light hue" min={0} max={360} step={1} value={cur.hue} onChange={(hue) => setLight({ hue })} hue />
          <Slider label="Light saturation" min={0} max={100} step={1} value={cur.sat} unit="%" onChange={(sat) => setLight({ sat })} />
          <Slider label="Lume hue" min={0} max={360} step={1} value={cur.lume} onChange={(lume) => setLight({ lume })} hue />
          {cur.key >= 0.5 && <p className="hint">Lume (the accent glow) only shows once the key drops below 0.5.</p>}
          <label className="field">
            <span>Surface colour (albedo)</span>
            <div className="albedo">
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(cur.albedo) ? cur.albedo : "#eaeaea"}
                onChange={(e) => setLight({ albedo: e.target.value })}
              />
              <input
                type="text"
                placeholder="reference ground (default)"
                value={cur.albedo}
                onChange={(e) => setLight({ albedo: e.target.value })}
              />
              {cur.albedo && (
                <button className="link" onClick={() => setLight({ albedo: "" })}>reset</button>
              )}
            </div>
          </label>
        </section>

        {isReact && (
          <section>
            <h2>2 · Components</h2>
            <div className="field">
              <span>Lighting</span>
              <div className="seg wide">
                <button className={!dynamic ? "on" : ""} onClick={() => setS((p) => ({ ...p, lighting: "baked" }))}>Baked</button>
                <button className={dynamic ? "on" : ""} onClick={() => setS((p) => ({ ...p, lighting: "dynamic" }))}>Dynamic</button>
              </div>
              <span className="hint">
                {dynamic
                  ? "Live ambient.css (87.6 KB) does the lighting: change it at runtime with setLight(). Needs @ambientcss/css."
                  : "The light is compiled into static classes: React is the only dependency. To change the light, re-bake."}
              </span>
            </div>
            <ul className="comps">
              {COMPONENTS.map((c) => {
                const on = s.components.includes(c.id);
                return (
                  <li key={c.id} className={on ? "on" : ""}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={(e) =>
                          setS((p) => ({
                            ...p,
                            components: e.target.checked
                              ? COMPONENTS.map((x) => x.id).filter((id) => id === c.id || p.components.includes(id))
                              : p.components.filter((id) => id !== c.id),
                          }))
                        }
                      />
                      <b>{c.label}</b> <span className="muted">{c.blurb}</span>
                    </label>
                    {on && c.material && (
                      <select
                        value={s.materials[c.material] ?? "matte"}
                        onChange={(e) => setS((p) => ({ ...p, materials: { ...p.materials, [c.material!]: e.target.value as Material } }))}
                      >
                        {MATERIALS.filter(([m]) => m !== "glass").map(([m, l]) => (
                          <option key={m} value={m}>{l}</option>
                        ))}
                      </select>
                    )}
                  </li>
                );
              })}
            </ul>
            <label className="field">
              <span>Accent (fills, pointers, LEDs)</span>
              <div className="albedo">
                <input type="color" value={/^#[0-9a-f]{6}$/i.test(s.accent) ? s.accent : "#ff7f50"} onChange={(e) => setS((p) => ({ ...p, accent: e.target.value }))} />
                <input type="text" value={s.accent} onChange={(e) => setS((p) => ({ ...p, accent: e.target.value }))} />
              </div>
            </label>
          </section>
        )}

        {!isReact && <section>
          <h2>2 · Features</h2>
          <p className="hint">Each recipe compiles to one self-contained class. Open one to add elevation / thickness siblings.</p>
          <ul className="recipes">
            {s.recipes.map((r) => (
              <RecipeRow
                key={r.id}
                r={r}
                prefix={s.prefix || "ambk"}
                open={open === r.id}
                dup={dupNames.has(r.name)}
                onToggle={() => setOpen(open === r.id ? null : r.id)}
                onChange={(p) => setRecipe(r.id, p)}
                onRemove={() => removeRecipe(r.id)}
              />
            ))}
          </ul>
          <select
            className="add"
            value=""
            onChange={(e) => {
              const t = TEMPLATES[Number(e.target.value)];
              if (t) addRecipe(t.recipe);
            }}
          >
            <option value="" disabled>+ Add a recipe…</option>
            {TEMPLATES.map((t, i) => (
              <option key={t.label} value={i}>{t.label}</option>
            ))}
          </select>
        </section>}

        {!isReact && <section>
          <h2>3 · Basic classes</h2>
          <p className="hint">
            Bare shadows for any element: <code>.{s.prefix || "ambk"}-elevation-N</code> and <code>.{s.prefix || "ambk"}-thickness-N</code>.
            Unlike recipes, they combine on one element: every pair you pick is baked.
          </p>
          <Levels
            label="Elevation"
            levels={[0, 1, 2, 3]}
            base={-1}
            on={s.basics.elevations}
            name={(l) => `.${s.prefix || "ambk"}-elevation-${l}`}
            onChange={(v) => setS((p) => ({ ...p, basics: { ...p.basics, elevations: v as Level[] } }))}
          />
          <Levels
            label="Thickness"
            levels={[0, 1, 2]}
            base={-1}
            on={s.basics.thicknesses}
            name={(l) => `.${s.prefix || "ambk"}-thickness-${l}`}
            onChange={(v) => setS((p) => ({ ...p, basics: { ...p.basics, thicknesses: v as Thickness[] } }))}
          />
        </section>}

        <section>
          <h2>{isReact ? 3 : 4} · Output</h2>
          <label className="field inline">
            <span>Class prefix</span>
            <input
              type="text"
              value={s.prefix}
              onChange={(e) => setS((p) => ({ ...p, prefix: e.target.value.replace(/[^a-z0-9-]/gi, "") }))}
            />
          </label>
          {!dynamic && <label className="check">
            <input type="checkbox" checked={s.minify} onChange={(e) => setS((p) => ({ ...p, minify: e.target.checked }))} />
            Minify
          </label>}
          {s.mode === "both" && (
            <div className="field">
              <span>Dark mode switches on</span>
              <div className="seg">
                <button className={s.darkTrigger === "media" ? "on" : ""} onClick={() => setS((p) => ({ ...p, darkTrigger: "media" }))}>
                  OS setting
                </button>
                <button className={s.darkTrigger === "class" ? "on" : ""} onClick={() => setS((p) => ({ ...p, darkTrigger: "class" }))}>
                  A class
                </button>
                {s.darkTrigger === "class" && (
                  <input
                    type="text"
                    className="dcls"
                    value={s.darkClass}
                    onChange={(e) => setS((p) => ({ ...p, darkClass: e.target.value.replace(/[^a-z0-9_-]/gi, "") }))}
                  />
                )}
              </div>
              <span className="hint mono">
                {s.darkTrigger === "media"
                  ? DARK_MEDIA + " { … }"
                  : dynamic
                    ? `<html class="${s.darkClass || "dark"}">`
                    : `:where(.${s.darkClass || "dark"}) .${s.prefix || "ambk"}-… { … }`}
              </span>
            </div>
          )}
          {!isReact && <label className="check">
            <input type="checkbox" checked={s.tokens} onChange={(e) => setS((p) => ({ ...p, tokens: e.target.checked }))} />
            Colour tokens (surface, text, lume) as <code>:root</code> constants
          </label>}
          <button className="link" onClick={() => setS({ ...defaultSettings(), target: s.target })}>Reset everything</button>
          <p className="hint">
            For AI agents: every preset is also prebaked, light / dark / both, at{" "}
            <a href="/baked/llms.txt">/baked/llms.txt</a> — plain files an agent can fetch without running this page.
          </p>
        </section>
      </aside>

      <main className="stage">
        <div className="stagebar">
          {!isReact && (
            <div className="seg">
              <button className={view === "baked" ? "on" : ""} onClick={() => setView("baked")}>Baked CSS only</button>
              <button className={view === "original" ? "on" : ""} onClick={() => setView("original")}>Original ambient.css</button>
            </div>
          )}
          {s.mode === "both" && (
            <div className="seg">
              <button className={editing === "light" ? "on" : ""} onClick={() => setEditing("light")}>☀</button>
              <button className={editing === "dark" ? "on" : ""} onClick={() => setEditing("dark")}>☾</button>
            </div>
          )}
          {result && !dynamic && <Verdict bad={result.bad} n={result.r.recipes.length} modes={result.r.modes.length} />}
          {dynamic && <span className="verdict ok">Live lighting: ambient.css computes it in the browser</span>}
        </div>
        {isReact ? (
          <ReactPreview s={s} out={react} mode={shown} />
        ) : (
          <Preview s={s} result={result?.r ?? null} view={view} mode={shown} />
        )}
      </main>

      <section className="output">
        <div className="outbar">
          <div className="seg">
            {isReact && (
              <button className={shownTab === "react" ? "on" : ""} onClick={() => setTab("react")}>{react?.tsxName ?? "React"}</button>
            )}
            <button className={shownTab === "css" ? "on" : ""} onClick={() => setTab("css")}>{isReact ? (react?.cssName ?? "CSS") : "CSS"}</button>
            <button className={shownTab === "notes" ? "on" : ""} onClick={() => setTab("notes")}>Notes for AI agents</button>
          </div>
          {result && (
            <span className="size">
              {isReact && react
                ? <>{kb(new Blob([react.css]).size)} CSS · {kb(new Blob([react.tsx]).size)} TSX{dynamic && <span className="muted"> + {kb(AMBIENT_BYTES)} ambient.css</span>}</>
                : <>{kb(result.r.bytes)} <span className="muted">vs {kb(AMBIENT_BYTES)} ambient.css source</span></>}
            </span>
          )}
          <div className="grow" />
          {result && (!isReact || react) && (
            <>
              <CopyButton text={text} />
              <button onClick={() => download(fileName, text)}>Download {fileName}</button>
            </>
          )}
        </div>
        <pre className="code">{text}</pre>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------- widgets */

function Slider(p: {
  label: string; min: number; max: number; step: number; value: number; unit?: string; hue?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <label className={`slider ${p.hue ? "hue" : ""}`}>
      <span>{p.label}</span>
      <input type="range" min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.onChange(Number(e.target.value))} />
      <output>{p.value}{p.unit ?? ""}</output>
    </label>
  );
}

function DirPad({ x, y, onChange }: { x: number; y: number; onChange: (x: number, y: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const set = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const q = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 20) / 20;
    onChange(q(((e.clientX - r.left) / r.width) * 2 - 1), q(((e.clientY - r.top) / r.height) * 2 - 1));
  };
  return (
    <div
      ref={ref}
      className="dirpad"
      title="Drag to place the light"
      onPointerDown={(e) => {
        (e.target as Element).setPointerCapture(e.pointerId);
        set(e);
      }}
      onPointerMove={(e) => e.buttons && set(e)}
    >
      <span className="sq" />
      <span className="sun" style={{ left: `${(x + 1) * 50}%`, top: `${(y + 1) * 50}%` }} />
    </div>
  );
}

const SURFACES: [Surface, string][] = [
  ["flat", "Flat"], ["concave", "Concave (dish)"], ["concave-h", "Concave, horizontal"],
  ["convex", "Convex (dome)"], ["groove", "Groove / well"], ["none", "None (transparent)"],
];
const EDGES: [Edge, string][] = [
  ["none", "None"], ["chamfer", "Chamfer"], ["chamfer-2", "Chamfer, wide"], ["fillet", "Fillet"], ["fillet-2", "Fillet, deep"],
];
const MATERIALS: [Material, string][] = [
  ["matte", "Matte"], ["shiny", "Shiny"], ["glass", "Frosted glass"], ["brushed", "Brushed metal"],
  ["brushed-round", "Spun metal"], ["blasted", "Bead-blasted rubber"],
];

function RecipeRow(p: {
  r: Recipe; prefix: string; open: boolean; dup: boolean;
  onToggle: () => void; onChange: (patch: Partial<Recipe>) => void; onRemove: () => void;
}) {
  const { r } = p;
  const lvl = (v: string): Level => Number(v) as Level;
  return (
    <li className={`recipe ${p.open ? "open" : ""}`}>
      <div className="rhead">
        <button className="rtoggle" onClick={p.onToggle} aria-expanded={p.open}>
          <code>.{p.prefix}-{r.name}</code>
          <span className="rdesc">
            {describe(r)}
            {r.elevations.length + r.thicknesses.length > 0 && ` · +${expandRecipes([r]).length - 1} siblings`}
          </span>
        </button>
        <button className="x" title="Remove" onClick={p.onRemove}>×</button>
      </div>
      {p.dup && <p className="warn">Two recipes share this name; the later one wins.</p>}
      {p.open && (
        <div className="rbody">
          <label className="field">
            <span>Class name</span>
            <input type="text" value={r.name} onChange={(e) => p.onChange({ name: e.target.value.replace(/[^a-z0-9-]/gi, "") || "x" })} />
          </label>
          <Select label="Surface" value={r.surface} options={SURFACES} onChange={(v) => p.onChange({ surface: v as Surface })} />
          <Select label="Edge" value={r.edge} options={EDGES} onChange={(v) => p.onChange({ edge: v as Edge })} />
          <Select
            label="Thickness"
            value={String(r.thickness)}
            options={[["auto", "Auto (from edge)"], ["0", "0 · sheet"], ["1", "1 · 4.5mm slab"], ["2", "2 · 9mm body"]]}
            onChange={(v) => p.onChange({ thickness: v === "auto" ? "auto" : (Number(v) as 0 | 1 | 2) })}
          />
          <Select
            label="Elevation"
            value={String(r.elevation)}
            options={[["0", "0 · resting"], ["1", "1 · 8px"], ["2", "2 · 16px"], ["3", "3 · 24px"]]}
            onChange={(v) => p.onChange({ elevation: lvl(v) })}
          />
          <Select label="Material" value={r.material} options={MATERIALS} onChange={(v) => p.onChange({ material: v as Material })} />
          <Select
            label=":hover"
            value={r.hover === null ? "" : String(r.hover)}
            options={[["", "No hover rule"], ["0", "→ elevation 0"], ["1", "→ elevation 1"], ["2", "→ elevation 2"], ["3", "→ elevation 3"]]}
            onChange={(v) => p.onChange({ hover: v === "" ? null : lvl(v) })}
          />
          <Select
            label=":active"
            value={r.active === null ? "" : String(r.active)}
            options={[["", "No active rule"], ["0", "→ elevation 0"], ["1", "→ elevation 1"], ["2", "→ elevation 2"], ["3", "→ elevation 3"]]}
            onChange={(v) => p.onChange({ active: v === "" ? null : lvl(v) })}
          />
          <label className="field">
            <span>Corner radius (px)</span>
            <input type="number" min={0} max={9999} value={r.radius} onChange={(e) => p.onChange({ radius: Math.max(0, Number(e.target.value) || 0) })} />
          </label>
          <Levels
            label="Also emit elevations"
            levels={[0, 1, 2, 3]}
            base={r.elevation}
            on={r.elevations}
            name={(l) => `-e${l}`}
            onChange={(elevations) => p.onChange({ elevations: elevations as Level[] })}
          />
          <Levels
            label="Also emit thicknesses"
            levels={[0, 1, 2]}
            base={effectiveThickness(r)}
            on={r.thicknesses}
            name={(l) => `-t${l}`}
            onChange={(thicknesses) => p.onChange({ thicknesses: thicknesses as Thickness[] })}
          />
          <label className="check">
            <input type="checkbox" checked={r.glow} onChange={(e) => p.onChange({ glow: e.target.checked })} />
            Glow halo (replaces the shadow)
          </label>
          <div className="field">
            <span>Preview size</span>
            <div className="wh">
              <input type="number" min={8} max={400} value={r.w} onChange={(e) => p.onChange({ w: Number(e.target.value) || 8 })} />
              ×
              <input type="number" min={8} max={400} value={r.h} onChange={(e) => p.onChange({ h: Number(e.target.value) || 8 })} />
            </div>
          </div>
          <p className="hint mono">= {ambientClasses(r).join(" ")}</p>
        </div>
      )}
    </li>
  );
}

function Levels(p: {
  label: string; levels: number[]; base: number; on: number[]; name: (l: number) => string; onChange: (v: number[]) => void;
}) {
  return (
    <div className="field">
      <span>{p.label}</span>
      <div className="levels">
        {p.levels.map((l) => {
          const isBase = l === p.base;
          const checked = isBase || p.on.includes(l);
          return (
            <button
              key={l}
              className={`chip ${checked ? "on" : ""}`}
              disabled={isBase}
              title={isBase ? "the recipe's own level" : `emit ${p.name(l)}`}
              onClick={() => p.onChange(checked ? p.on.filter((x) => x !== l) : [...p.on, l].sort())}
            >
              {l}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Select(p: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <label className="field">
      <span>{p.label}</span>
      <select value={p.value} onChange={(e) => p.onChange(e.target.value)}>
        {p.options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </label>
  );
}

function Verdict({ bad, n, modes }: { bad: Mismatch[]; n: number; modes: number }) {
  const [show, setShow] = useState(false);
  if (!bad.length)
    return (
      <span className="verdict ok" title="The baked CSS was loaded on its own, without ambient.css, and every computed style of every recipe (including ::before / ::after) matched the original.">
        ✓ Matches ambient.css on all {n} classes{modes > 1 ? ", light and dark" : ""}
      </span>
    );
  return (
    <span className="verdict bad">
      <button className="link" onClick={() => setShow(!show)}>⚠ {bad.length} computed-style differences</button>
      {show && (
        <ul className="mismatch">
          {bad.slice(0, 20).map((m, i) => (
            <li key={i}>
              <code>{m.recipe}{m.part === "host" ? "" : "::" + m.part}</code> {m.prop}: want <code>{m.expected ?? "—"}</code> got{" "}
              <code>{m.got ?? "—"}</code>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="primary"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        });
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: name.endsWith(".css") ? "text/css" : name.endsWith(".md") ? "text/markdown" : "text/plain" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* -------------------------------------------------------------- preview */

const lightRoot = (l: Light) =>
  `:root{--amb-light-x:${l.x};--amb-light-y:${l.y};--amb-key-light-intensity:${l.key};--amb-fill-light-intensity:${l.fill};--amb-light-hue:${l.hue};--amb-light-saturation:${l.sat}%;--amb-lume-hue:${l.lume};${l.albedo.trim() ? `--amb-albedo:${l.albedo.trim()};` : ""}}`;

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function Preview({ s, result, view, mode }: { s: Settings; result: BakeResult | null; view: "baked" | "original"; mode: Mode }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const f = ref.current!;
    f.onload = () => setReady(true);
    f.srcdoc = `<!doctype html><html><head><style id="layout"></style><style id="css"></style></head><body><div id="root"></div></body></html>`;
  }, []);

  useEffect(() => {
    if (!ready || !result) return;
    const doc = ref.current!.contentDocument!;
    const pre = s.prefix.trim() || "ambk";
    const mb = result.modes.find((b) => b.mode === mode) ?? result.modes[0]!;
    const { surface, text } = mb.tokens;
    // an iframe can't be told which colour scheme the OS prefers, so the
    // preview forces the dark switch the same way the verifier does
    const darkOn = s.mode === "both" && mode === "dark";
    doc.documentElement.className = s.mode === "both" && s.darkTrigger === "class" && darkOn ? s.darkClass || "dark" : "";
    doc.getElementById("layout")!.textContent = `
      html,body{margin:0;min-height:100%;background:${surface};color:${text};font:600 12px/1.3 system-ui,sans-serif}
      #root{display:flex;flex-wrap:wrap;gap:44px 40px;align-items:center;justify-content:center;padding:48px 40px;box-sizing:border-box;min-height:100vh}
      .tile{display:flex;flex-direction:column;align-items:center;gap:14px}
      .sample{display:flex;align-items:center;justify-content:center;box-sizing:border-box;letter-spacing:.03em;cursor:default;user-select:none}
      .cap{font:500 11px ui-monospace,SFMono-Regular,Menlo,monospace;opacity:.65}
      .bd{position:relative;padding:22px;border-radius:14px;background:
        radial-gradient(circle at 25% 35%,#ff5d73 0 18px,transparent 19px),
        radial-gradient(circle at 75% 65%,#2fb5ff 0 22px,transparent 23px),
        repeating-linear-gradient(135deg,${text} 0 2px,transparent 2px 12px)}
      .bd .label{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:800;opacity:.8}
    `;
    doc.getElementById("css")!.textContent =
      view === "baked"
        ? result.css.replace(/@media \(prefers-color-scheme: ?dark\)/g, darkOn ? "@media all" : "@media not all")
        : ambientCss + "\n" + lightRoot(mb.light);
    doc.getElementById("root")!.innerHTML = result.recipes
      .map((r) => {
        const cls = view === "baked" ? classList(pre, r).join(" ") : ambientClasses(r).join(" ");
        // bare feature classes draw no fill: show them on a page-coloured card
        const style = `width:${r.w}px;height:${r.h}px;${view === "original" && r.radius ? `border-radius:${r.radius}px;` : ""}${r.classes ? `background:${surface};border-radius:10px;` : ""}`;
        const label = r.w >= 56 && r.h >= 32 && r.material !== "glass" ? esc(r.name) : "";
        let el = `<div class="sample ${cls}" style="${style}">${label}</div>`;
        if (r.material === "glass") el = `<div class="bd"><div class="label">Aa</div>${el}</div>`;
        return `<div class="tile">${el}<span class="cap">${esc(classList(pre, r).map((c) => `.${c}`).join(" "))}</span></div>`;
      })
      .join("");
  }, [ready, result, view, mode, s.mode, s.darkTrigger, s.darkClass, s.prefix]);

  return <iframe ref={ref} className="preview" title="Preview" />;
}

/* ----------------------------------------------------------- start screen */

function Start({ onPick }: { onPick: (t: Settings["target"]) => void }) {
  return (
    <div className="start">
      <span className="logo" aria-hidden />
      <h1>Bake</h1>
      <p>Ambient CSS's physically based lighting, compiled for your light. What do you want to take away?</p>
      <div className="starts">
        <button onClick={() => onPick("css")}>
          <b>CSS only</b>
          <span>A stylesheet of self-contained classes (surfaces, cards, keys, wells, glass…) for one environment, light / dark / both. Static literals, no dependency.</span>
        </button>
        <button onClick={() => onPick("react")}>
          <b>React + CSS</b>
          <span>Components (panel, card, button, switch, segmented, knob, slider, field, LED) with their stylesheet. Lighting baked to static CSS, or left dynamic on ambient.css.</span>
        </button>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- react preview */

/** Renders the very components the .tsx is cut from, into an iframe that
    holds only what the person takes away (plus ambient.css when dynamic). */
function ReactPreview({ s, out, mode }: { s: Settings; out: ReactOut | null; mode: Mode }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const root = useRef<Root | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const f = ref.current!;
    f.onload = () => setReady(true);
    f.srcdoc = `<!doctype html><html><head><style id="base"></style><style id="css"></style><style>
      html,body{margin:0;min-height:100%;background:var(--ambk-surface);color:var(--ambk-text);font:500 14px/1.4 system-ui,sans-serif}
      #root{min-height:100vh}
      .sc{display:flex;flex-wrap:wrap;gap:36px 44px;align-items:center;justify-content:center;padding:44px 36px;box-sizing:border-box;min-height:100vh}
      .tile{display:flex;flex-direction:column;align-items:center;gap:12px}
      .row{display:flex;gap:14px;align-items:center}
      .cap{font:500 11px ui-monospace,SFMono-Regular,Menlo,monospace;opacity:.6}
    </style></head><body><div id="root"></div></body></html>`;
    return () => {
      const r = root.current;
      root.current = null;
      if (r) setTimeout(() => r.unmount());
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const doc = ref.current!.contentDocument!;
    const pre = s.prefix.trim() || "ambk";
    const dyn = s.lighting === "dynamic";
    const darkOn = s.mode === "both" && mode === "dark";
    doc.documentElement.className = s.mode === "both" && s.darkTrigger === "class" && darkOn ? s.darkClass || "dark" : "";
    // the template's layout classes are spelled ambk-ui-*; map the output back to them
    const css = (out?.css ?? "")
      .split(`${pre}-ui-`).join("ambk-ui-")
      .split(`--${pre}-`).join("--ambk-")
      .replace(/@media \(prefers-color-scheme: ?dark\)/g, darkOn ? "@media all" : "@media not all");
    doc.getElementById("base")!.textContent = dyn ? ambientCss : "";
    doc.getElementById("css")!.textContent = css;
    K.usePartClasses(previewClasses(s));
    root.current ??= createRoot(doc.getElementById("root")!);
    root.current.render(<Showcase ids={out ? s.components : []} />);
  }, [ready, out, s, mode]);

  return <iframe ref={ref} className="preview" title="Preview" />;
}

function Showcase({ ids }: { ids: string[] }) {
  const [on, setOn] = useState(true);
  const [latched, setLatched] = useState(true);
  const [view, setView] = useState("day");
  const [gain, setGain] = useState(0.62);
  const [level, setLevel] = useState(0.4);
  const [q, setQ] = useState("");
  const has = (id: string) => ids.includes(id);
  const tile = (cap: string, el: React.ReactNode) => (
    <div className="tile">
      {el}
      <span className="cap">{cap}</span>
    </div>
  );
  return (
    <div className="sc">
      {has("panel") && tile("<Panel>", <K.Panel style={{ width: 200 }}>Panel<br /><small style={{ opacity: 0.7 }}>group controls on it</small></K.Panel>)}
      {has("card") &&
        tile("<Card elevation={0…3}>", (
          <div className="row">
            {([0, 1, 2, 3] as const).map((e) => (
              <K.Card key={e} elevation={e} style={{ width: 64, height: 48 }}>{e}</K.Card>
            ))}
          </div>
        ))}
      {has("button") &&
        tile("<Button> · pressed", (
          <div className="row">
            <K.Button>Press</K.Button>
            <K.Button pressed={latched} onClick={() => setLatched(!latched)}>{latched ? "Latched" : "Toggle"}</K.Button>
          </div>
        ))}
      {has("switch") && tile("<Switch>", <K.Switch checked={on} onChange={setOn} label="Power" />)}
      {has("segmented") &&
        tile("<Segmented>", (
          <K.Segmented
            label="Mode"
            value={view}
            onChange={setView}
            options={[{ value: "day", label: "Day" }, { value: "dusk", label: "Dusk" }, { value: "night", label: "Night" }]}
          />
        ))}
      {has("knob") && tile(`<Knob> ${gain.toFixed(2)}`, <K.Knob label="Gain" value={gain} onChange={setGain} />)}
      {has("slider") && tile(`<Slider> ${level.toFixed(2)}`, <K.Slider label="Level" value={level} onChange={setLevel} style={{ width: 180 }} />)}
      {has("field") && tile("<Field>", <K.Field placeholder="Type here" value={q} onChange={(e) => setQ(e.target.value)} />)}
      {has("led") &&
        tile("<Led on>", (
          <div className="row">
            <K.Led on={on} />
            <K.Led on={!on} />
            <K.Led on={latched} />
          </div>
        ))}
    </div>
  );
}
