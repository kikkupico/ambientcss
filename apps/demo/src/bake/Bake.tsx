import { useEffect, useMemo, useRef, useState } from "react";
import ambientCss from "@ambientcss/css/ambient.css?raw";
import { Baker, type BakeResult, type Mismatch } from "./engine";
import {
  LIGHT_PRESETS, TEMPLATES, ambientClasses, defaultSettings, describe, newId,
  type Edge, type Level, type Light, type Material, type Recipe, type Settings, type Surface,
} from "./model";

/* ------------------------------------------------------------ persistence */

const readHash = (): Settings | null => {
  try {
    const h = location.hash.slice(1);
    if (!h) return null;
    const s = JSON.parse(decodeURIComponent(atob(h))) as Settings;
    if (!s.light || !Array.isArray(s.recipes)) return null;
    return { ...defaultSettings(), ...s, recipes: s.recipes.map((r) => ({ ...r, id: r.id || newId() })) };
  } catch {
    return null;
  }
};
const writeHash = (s: Settings) => {
  const h = btoa(encodeURIComponent(JSON.stringify(s)));
  history.replaceState(null, "", `#${h}`);
};

const sameLight = (a: Light, b: Light) =>
  a.x === b.x && a.y === b.y && a.key === b.key && a.fill === b.fill && a.hue === b.hue && a.sat === b.sat;

const AMBIENT_BYTES = new Blob([ambientCss]).size;
const kb = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

/* ------------------------------------------------------------------ app */

export function Bake() {
  const [s, setS] = useState<Settings>(() => readHash() ?? defaultSettings());
  const [baker, setBaker] = useState<Baker | null>(null);
  const [view, setView] = useState<"baked" | "original">("baked");
  const [tab, setTab] = useState<"css" | "notes">("css");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Baker.create(ambientCss).then((b) => {
      // handle for scripted sweeps while developing
      if (location.hostname === "localhost") Object.assign(window, { __bake: { baker: b, describe, TEMPLATES, LIGHT_PRESETS, newId } });
      if (alive) setBaker(b);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => writeHash(s), [s]);

  const preset = LIGHT_PRESETS.find((p) => sameLight(p.light, s.light));
  const lightLabel = preset ? `"${preset.label}"` : "(custom)";

  const result = useMemo<{ r: BakeResult; bad: Mismatch[] } | null>(() => {
    if (!baker) return null;
    const r = baker.bake(s, describe, lightLabel);
    const bad = baker.verify(r.css, s, r);
    return { r, bad };
  }, [baker, s, lightLabel]);

  const setLight = (patch: Partial<Light>) => setS((p) => ({ ...p, light: { ...p.light, ...patch } }));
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
    return dup;
  }, [s.recipes]);

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden />
          <div>
            <h1>Bake</h1>
            <p>
              Pick one lighting environment and the surfaces you need. Get plain, static CSS with{" "}
              <a href="/">Ambient CSS</a>'s physically based
              shadows already worked out: no variables, no runtime, just literals.
            </p>
          </div>
        </div>
      </header>

      <aside className="controls">
        <section>
          <h2>1 · Environment</h2>
          <div className="presets">
            {LIGHT_PRESETS.map((p) => (
              <button
                key={p.id}
                className={`chip ${preset?.id === p.id ? "on" : ""}`}
                title={p.blurb}
                onClick={() => setLight({ ...p.light, albedo: s.light.albedo })}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="hint">{preset ? preset.blurb : "Custom light."}</p>

          <div className="dirrow">
            <DirPad x={s.light.x} y={s.light.y} onChange={(x, y) => setLight({ x, y })} />
            <div className="sliders">
              <Slider label="Light x" min={-1} max={1} step={0.05} value={s.light.x} onChange={(x) => setLight({ x })} />
              <Slider label="Light y" min={-1} max={1} step={0.05} value={s.light.y} onChange={(y) => setLight({ y })} />
            </div>
          </div>
          <Slider label="Key light" min={0} max={1} step={0.01} value={s.light.key} onChange={(key) => setLight({ key })} />
          <Slider label="Fill light" min={0} max={1} step={0.01} value={s.light.fill} onChange={(fill) => setLight({ fill })} />
          <Slider label="Light hue" min={0} max={360} step={1} value={s.light.hue} onChange={(hue) => setLight({ hue })} hue />
          <Slider label="Light saturation" min={0} max={100} step={1} value={s.light.sat} unit="%" onChange={(sat) => setLight({ sat })} />
          <label className="field">
            <span>Surface colour (albedo)</span>
            <div className="albedo">
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(s.light.albedo) ? s.light.albedo : "#eaeaea"}
                onChange={(e) => setLight({ albedo: e.target.value })}
              />
              <input
                type="text"
                placeholder="reference ground (default)"
                value={s.light.albedo}
                onChange={(e) => setLight({ albedo: e.target.value })}
              />
              {s.light.albedo && (
                <button className="link" onClick={() => setLight({ albedo: "" })}>reset</button>
              )}
            </div>
          </label>
        </section>

        <section>
          <h2>2 · Features</h2>
          <p className="hint">Each recipe compiles to one self-contained class.</p>
          <ul className="recipes">
            {s.recipes.map((r) => (
              <RecipeRow
                key={r.id}
                r={r}
                prefix={s.prefix || "bk"}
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
        </section>

        <section>
          <h2>3 · Output</h2>
          <label className="field inline">
            <span>Class prefix</span>
            <input
              type="text"
              value={s.prefix}
              onChange={(e) => setS((p) => ({ ...p, prefix: e.target.value.replace(/[^a-z0-9-]/gi, "") }))}
            />
          </label>
          <label className="check">
            <input type="checkbox" checked={s.minify} onChange={(e) => setS((p) => ({ ...p, minify: e.target.checked }))} />
            Minify
          </label>
          <label className="check">
            <input type="checkbox" checked={s.tokens} onChange={(e) => setS((p) => ({ ...p, tokens: e.target.checked }))} />
            Colour tokens (surface, text, lume) as <code>:root</code> constants
          </label>
          <button className="link" onClick={() => setS(defaultSettings())}>Reset everything</button>
        </section>
      </aside>

      <main className="stage">
        <div className="stagebar">
          <div className="seg">
            <button className={view === "baked" ? "on" : ""} onClick={() => setView("baked")}>Baked CSS only</button>
            <button className={view === "original" ? "on" : ""} onClick={() => setView("original")}>Original ambient.css</button>
          </div>
          {result && <Verdict bad={result.bad} n={s.recipes.length} />}
        </div>
        <Preview s={s} result={result?.r ?? null} view={view} />
      </main>

      <section className="output">
        <div className="outbar">
          <div className="seg">
            <button className={tab === "css" ? "on" : ""} onClick={() => setTab("css")}>CSS</button>
            <button className={tab === "notes" ? "on" : ""} onClick={() => setTab("notes")}>Notes for AI agents</button>
          </div>
          {result && (
            <span className="size">
              {kb(result.r.bytes)} <span className="muted">vs {kb(AMBIENT_BYTES)} ambient.css source</span>
            </span>
          )}
          <div className="grow" />
          {result && (
            <>
              <CopyButton text={tab === "css" ? result.r.css : result.r.notes} />
              <button
                onClick={() => download(tab === "css" ? "ambient-baked.css" : "ambient-baked.md", tab === "css" ? result.r.css : result.r.notes)}
              >
                Download
              </button>
            </>
          )}
        </div>
        <pre className="code">{result ? (tab === "css" ? result.r.css : result.r.notes) : "Measuring ambient.css…"}</pre>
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
          <span className="rdesc">{describe(r)}</span>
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

function Verdict({ bad, n }: { bad: Mismatch[]; n: number }) {
  const [show, setShow] = useState(false);
  if (!bad.length)
    return (
      <span className="verdict ok" title="The baked CSS was loaded on its own, without ambient.css, and every computed style of every recipe (including ::before / ::after) matched the original.">
        ✓ Matches ambient.css on all {n} recipes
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
  a.href = URL.createObjectURL(new Blob([text], { type: name.endsWith(".css") ? "text/css" : "text/markdown" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* -------------------------------------------------------------- preview */

const lightRoot = (l: Light) =>
  `:root{--amb-light-x:${l.x};--amb-light-y:${l.y};--amb-key-light-intensity:${l.key};--amb-fill-light-intensity:${l.fill};--amb-light-hue:${l.hue};--amb-light-saturation:${l.sat}%;${l.albedo.trim() ? `--amb-albedo:${l.albedo.trim()};` : ""}}`;

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function Preview({ s, result, view }: { s: Settings; result: BakeResult | null; view: "baked" | "original" }) {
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
    const pre = s.prefix.trim() || "bk";
    const { surface, text } = result.tokens;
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
      view === "baked" ? result.css : ambientCss + "\n" + lightRoot(s.light);
    doc.getElementById("root")!.innerHTML = s.recipes
      .map((r) => {
        const cls = view === "baked" ? `${pre}-${r.name}` : ambientClasses(r).join(" ");
        const style = `width:${r.w}px;height:${r.h}px;${view === "original" && r.radius ? `border-radius:${r.radius}px;` : ""}`;
        const label = r.w >= 56 && r.h >= 32 && r.material !== "glass" ? esc(r.name) : "";
        let el = `<div class="sample ${cls}" style="${style}">${label}</div>`;
        if (r.material === "glass") el = `<div class="bd"><div class="label">Aa</div>${el}</div>`;
        return `<div class="tile">${el}<span class="cap">.${esc(pre)}-${esc(r.name)}</span></div>`;
      })
      .join("");
  }, [ready, result, view, s.light, s.recipes, s.prefix]);

  return <iframe ref={ref} className="preview" title="Preview" />;
}
