/* The React target's emitter: cuts the component template (kit.tsx, kit.css)
   down to the chosen components, writes the class map for the chosen
   lighting, and renames the prefix. Pure string work — the template is the
   same source the preview renders, so what you see is what you copy. */

import { ambientClasses, type Light, type Mode, type Recipe, type Settings } from "../model";
import { COMPONENTS, PARTS, partRecipe, partsFor, type PartName } from "./catalog";
import type { Classes, Elevation } from "./kit";

export const SITE = "https://ambientcss.com";

/** Keep the lines outside regions, and the regions `keep` accepts. Region
    names are space-separated: a region is kept if any of its names is. */
function cut(text: string, keep: (names: string[]) => boolean, replace: Record<string, string> = {}): string {
  const out: string[] = [];
  let skip = 0;
  const stack: boolean[] = [];
  for (const line of text.split("\n")) {
    const open = line.match(/^\s*(?:\/\/|\/\*) #region (.+?)(?: \*\/)?\s*$/);
    if (open) {
      const names = open[1]!.split(" ");
      const kept = keep(names);
      stack.push(kept);
      if (!kept) skip++;
      const r = names.find((n) => n in replace);
      if (kept && r) {
        out.push(replace[r]!);
        stack[stack.length - 1] = false;
        skip++;
      }
      continue;
    }
    if (/^\s*(?:\/\/|\/\*) #endregion/.test(line)) {
      if (!stack.pop()) skip--;
      continue;
    }
    if (!skip) out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

const q = (s: string) => JSON.stringify(s);

/** The `C` class map, for exactly the parts in use. */
function classMap(s: Settings, pre: string, parts: PartName[]): string {
  const dyn = s.lighting === "dynamic";
  const live = (r: Recipe, extra: Partial<Recipe> = {}) =>
    [...ambientClasses({ ...r, ...extra }, extra.elevation ?? r.elevation), `${pre}-p-${r.name}`].join(" ");
  const lines = parts.map((n) => {
    const r = partRecipe(s, n);
    if (n === "card") {
      if (!dyn) return `  card: (e: Elevation) => (e === 1 ? "${pre}-card" : \`${pre}-card-e\${e}\`),`;
      const t = live(r, { elevation: 0 }).replace("amb-elevation-0", "amb-elevation-${e}");
      return `  card: (e: Elevation) => \`${t}\`,`;
    }
    if (n === "button") {
      const [on, off] = dyn ? [live(r, { elevation: 0 }), live(r)] : [`${pre}-button-e0`, `${pre}-button`];
      return `  button: (pressed: boolean) => (pressed ? ${q(on)} : ${q(off)}),`;
    }
    return `  ${n}: ${q(dyn ? live(r) : `${pre}-${n}`)},`;
  });
  const what = dyn
    ? "live ambient.css classes: the light can change at runtime (see setLight)"
    : `one baked class each, from ${pre}.css`;
  return `/* The lit parts — ${what}. */\nconst C = {\n${lines.join("\n")}\n};`;
}

const vars = (l: Light) =>
  [
    `--amb-light-x: ${l.x}`, `--amb-light-y: ${l.y}`,
    `--amb-key-light-intensity: ${l.key}`, `--amb-fill-light-intensity: ${l.fill}`,
    `--amb-light-hue: ${l.hue}`, `--amb-light-saturation: ${l.sat}%`, `--amb-lume-hue: ${l.lume}`,
    ...(l.albedo.trim() ? [`--amb-albedo: ${l.albedo.trim()}`] : []),
  ].map((d) => `  ${d};`).join("\n");

/** Dynamic lighting: the environment as live variables, plus each part's
    radius and its :hover / :active as elevation changes ambient animates. */
function dynamicCss(s: Settings, pre: string, parts: PartName[], lightLines: string[]): string {
  const cls = s.darkClass.trim().replace(/^\./, "") || "dark";
  const first: Mode = s.mode === "both" ? "light" : s.mode;
  const out = [
    `/* Ambient CSS, live — needs @ambientcss/css (ambient.css) loaded first.\n${lightLines.map((l) => `   ${l}\n`).join("")}   Change the light at runtime with setLight() from ${pre}-ui.tsx, or by setting these variables. */`,
    `:root {\n${s.mode === "both" ? `  color-scheme: ${s.darkTrigger === "media" ? "light dark" : "light"};\n` : first === "dark" ? "  color-scheme: dark;\n" : ""}${vars(s[first])}\n  --${pre}-surface: var(--amb-lit);\n  --${pre}-text: var(--amb-label);\n  --${pre}-lume: var(--amb-lume);\n}`,
  ];
  if (s.mode === "both") {
    const body = vars(s.dark);
    out.push(
      s.darkTrigger === "media"
        ? `@media (prefers-color-scheme: dark) {\n  :root {\n${body.replace(/^/gm, "  ")}\n  }\n}`
        : `/* dark: put class="${cls}" on <html> (the light's derived colours are computed there) */\n:root.${cls} {\n  color-scheme: dark;\n${body}\n}`
    );
  }
  for (const n of parts) {
    const r = partRecipe(s, n);
    const k = `.${pre}-p-${n}`;
    const decl = [`border-radius: ${r.radius}px`];
    if (r.hover !== null || r.active !== null) decl.push("transition: --amb-elevation .2s ease");
    out.push(`${k} { ${decl.join("; ")}; }`);
    if (r.hover !== null) out.push(`${k}:hover { --amb-elevation: ${r.hover}; }`);
    if (r.active !== null) out.push(`${k}:active { --amb-elevation: ${r.active}; }`);
    // a sibling elevation keeps the same lift, as the baked -e{n} classes do
    const shift = (l: number, e: number) => Math.max(0, Math.min(3, l - r.elevation + e));
    for (const e of r.elevations.filter((x) => x !== r.elevation)) {
      if (r.hover !== null) out.push(`${k}.amb-elevation-${e}:hover { --amb-elevation: ${shift(r.hover, e)}; }`);
      if (r.active !== null) out.push(`${k}.amb-elevation-${e}:active { --amb-elevation: ${shift(r.active, e)}; }`);
    }
  }
  return out.join("\n\n");
}

export type ReactOut = { tsx: string; css: string; tsxName: string; cssName: string };

export function emitReact(
  s: Settings,
  tpl: { tsx: string; css: string },
  bakedCss: string | null,
  lightLines: string[]
): ReactOut {
  const pre = s.prefix.trim() || "ambk";
  const ids = s.components;
  const parts = partsFor(ids);
  const dyn = s.lighting === "dynamic";
  const keepT = (names: string[]) =>
    names.some((n) => (n === "dynamic" ? dyn : n === "classes" ? true : n !== "preview" && ids.includes(n)));
  const tsxName = `${pre}-ui.tsx`;
  const cssName = `${pre}.css`;
  const rename = (t: string) => t.replace(/\bambk-/g, `${pre}-`);

  const tsx = rename(
    cut(tpl.tsx, keepT, { classes: classMap(s, pre, parts) })
      .replace("{{FILE}}", tsxName)
      .replace("{{URL}}", `${SITE}/bake`)
      .replace(
        "{{LIGHTING}}",
        dyn
          ? "Lighting is LIVE: ambient.css computes it, so\n   setLight() can move, dim or recolour the light at runtime."
          : `Lighting is BAKED for one environment into\n   ${cssName}: static literals, nothing computed at runtime.`
      )
      .replace("{{DEPS}}", dyn ? " and @ambientcss/css" : ` and ${cssName}`)
      .replace(
        "// {{IMPORTS}}",
        dyn ? `import "@ambientcss/css/ambient.css";\nimport "./${cssName}";` : `import "./${cssName}";`
      )
  );

  const layout = rename(cut(tpl.css, (n) => n.some((x) => ids.includes(x)))).replace(
    /--ambk-accent: [^;]+;|--[\w-]+-accent: coral;/,
    `--${pre}-accent: ${s.accent || "coral"};`
  );
  const lit = dyn ? dynamicCss(s, pre, parts, lightLines) : (bakedCss ?? "").trimEnd();
  return { tsx, css: `${lit}\n\n${layout.trim()}\n`, tsxName, cssName };
}

/** The agent / human notes for the React target. */
export function reactNotes(s: Settings, out: ReactOut, cssNotes: string): string {
  const pre = s.prefix.trim() || "ambk";
  const dyn = s.lighting === "dynamic";
  const use: Record<string, string> = {
    panel: `<Panel>…</Panel>`,
    card: `<Card elevation={2}>…</Card>  // 0–3, default 1`,
    button: `<Button onClick={…}>Save</Button>  ·  <Button pressed={on} onClick={toggle}>Bold</Button>`,
    switch: `<Switch checked={on} onChange={setOn} label="Wi-Fi" />`,
    segmented: `<Segmented label="View" options={[{ value: "a", label: "A" }, …]} value={v} onChange={setV} />`,
    knob: `<Knob label="Gain" value={g} onChange={setG} min={0} max={1} step={0.01} />`,
    slider: `<Slider label="Volume" value={v} onChange={setV} />`,
    field: `<Field placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />`,
    led: `<Led on={recording} />`,
  };
  const comps = COMPONENTS.filter((c) => s.components.includes(c.id));
  return [
    `## ${out.tsxName} — React components with Ambient CSS lighting`,
    ``,
    `Files: \`${out.tsxName}\` and \`${out.cssName}\` side by side; the .tsx imports the .css.${dyn ? " Also install `@ambientcss/css` (the .tsx imports its ambient.css)." : " No dependency but React."}`,
    `Lighting: ${dyn ? "dynamic — computed live by ambient.css; call `setLight({ key: 0.3, … })` to change it at runtime (it re-lights everything)." : "baked — static literals for the environment below; to change the light, re-bake."}`,
    ``,
    `Components (each passes className, style, aria-* and handlers through):`,
    ``,
    ...comps.map((c) => `- \`${c.label}\` — ${c.blurb}. \`${use[c.id]}\``),
    ``,
    `Page: set \`background: var(--${pre}-surface); color: var(--${pre}-text)\` on the page or the container these sit on. Accent (fills, pointers, LEDs): \`--${pre}-accent\`.`,
    `Don't override box-shadow, background, filter or backdrop-filter on the components; size and spacing are yours (font-size scales them).`,
    ``,
    // the class notes, as reference only: in React the components pick the classes
    dyn
      ? ""
      : "### Reference: the baked classes underneath\n\nThe components apply these for you. Use them directly only for something the components don't cover.\n\n" +
        cssNotes.split("\n").slice(1).join("\n").replace(/^Static CSS — [^\n]*\n/m, ""),
  ].join("\n");
}

/** The preview's class map: what the emitted `C` holds, as live values. */
export function previewClasses(s: Settings): Classes {
  const pre = s.prefix.trim() || "ambk";
  const all = Object.keys(PARTS) as PartName[];
  if (s.lighting !== "dynamic") {
    const m = Object.fromEntries(all.map((n) => [n, `${pre}-${n}`])) as Record<PartName, string>;
    return {
      ...m,
      card: (e: Elevation) => (e === 1 ? `${pre}-card` : `${pre}-card-e${e}`),
      button: (pressed: boolean) => (pressed ? `${pre}-button-e0` : `${pre}-button`),
    };
  }
  const live = (n: PartName, extra: Partial<Recipe> = {}) => {
    const r = { ...partRecipe(s, n), ...extra };
    return [...ambientClasses(r, r.elevation), `${pre}-p-${n}`].join(" ");
  };
  const m = Object.fromEntries(all.map((n) => [n, live(n)])) as Record<PartName, string>;
  return {
    ...m,
    card: (e: Elevation) => live("card", { elevation: e }),
    button: (pressed: boolean) => (pressed ? live("button", { elevation: 0 }) : live("button")),
  };
}
