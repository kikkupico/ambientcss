#!/usr/bin/env node
/* Prebake: run Bake headless and write static, ready-to-fetch stylesheets.
 *
 *   pnpm --filter demo prebake
 *     Regenerates public/baked/: every preset in light, dark and both (OS
 *     switch), with the agent notes, a manifest.json and an llms.txt index.
 *     Served at https://ambientcss.com/baked/ — fetchable by agents with no JS.
 *
 *   pnpm --filter demo prebake -- --preset golden --mode both --recipes card@e2@e3,button,well [--out file.css]
 *     One custom bake, to stdout or a file. Options:
 *       --preset   studio | overhead | sun | golden | overcast | desk   (default studio)
 *       --mode     light | dark | both                                  (default light)
 *       --dark     media | class:<name>   how "both" switches           (default media)
 *       --recipes  template names, comma-separated; name@e2 / name@t1 (repeatable) add -e2 / -t1 siblings
 *       --basics   bare .ambk-elevation-N / -thickness-N classes: e123t12 (default), e0123t012, or none
 *       --prefix   class prefix                                         (default ambk)
 *       --minify   --notes (print the agent notes instead of the CSS)
 *
 * Bake measures the real ambient.css in a real browser, so this drives the
 * Bake page itself (through its localhost-only window.__bake handle) rather
 * than re-implementing anything. Every bake is verified; a mismatch fails. */

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, "..");
const SITE = "https://ambientcss.com";

const args = process.argv.slice(2).filter((a) => a !== "--");
const opt = (k) => {
  const i = args.indexOf(`--${k}`);
  return i < 0 ? undefined : args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : true;
};
const custom = ["preset", "mode", "recipes", "basics", "out", "notes"].some((k) => opt(k) !== undefined);

/* ---------------------------------------------------------- dev server */

const PORT = 5299 + Math.floor(Math.random() * 400);
const server = spawn("pnpm", ["exec", "vite", "--port", String(PORT), "--strictPort", "--host", "localhost"], {
  cwd: app,
  stdio: ["ignore", "pipe", "pipe"],
});
const stop = () => server.kill("SIGTERM");
process.on("exit", stop);
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error("vite did not start")), 30000);
  server.stdout.on("data", (d) => /Local:/.test(String(d)) && (clearTimeout(t), res()));
  server.on("exit", (c) => rej(new Error(`vite exited ${c}`)));
});

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://localhost:${PORT}/bake`);
await page.waitForFunction(() => window.__bake, null, { timeout: 30000 });

/** One bake + verify inside the page. */
const bake = (spec) =>
  page.evaluate((spec) => {
    const { baker, describe, LIGHT_PRESETS, LIBRARY, TEMPLATES, defaultSettings } = window.__bake;
    const p = LIGHT_PRESETS.find((x) => x.id === spec.preset);
    if (!p) throw new Error(`unknown preset ${spec.preset}; one of ${LIGHT_PRESETS.map((x) => x.id).join(", ")}`);
    let recipes = LIBRARY();
    if (spec.recipes) {
      recipes = spec.recipes.map((tok) => {
        const [name, ...mods] = tok.split(/(?=@)/);
        const t = LIBRARY().find((r) => r.name === name) ?? TEMPLATES.find((x) => x.recipe.name === name)?.recipe;
        if (!t) throw new Error(`unknown recipe ${name}; one of ${TEMPLATES.map((x) => x.recipe.name).join(", ")}`);
        const r = { ...t, id: `cli-${tok}`, elevations: [...(t.elevations ?? [])], thicknesses: [...(t.thicknesses ?? [])] };
        for (const m of mods) {
          const lv = (m.match(/\d/g) ?? []).map(Number);
          if (/^@e/.test(m)) r.elevations.push(...lv);
          if (/^@t/.test(m)) r.thicknesses.push(...lv);
        }
        return r;
      });
    }
    const s = {
      ...defaultSettings(),
      mode: spec.mode,
      light: { ...p.light },
      dark: { ...p.darkLight },
      darkTrigger: spec.dark.startsWith("class") ? "class" : "media",
      darkClass: spec.dark.split(":")[1] || "dark",
      recipes,
      ...(spec.basics ? { basics: spec.basics } : {}),
      prefix: spec.prefix,
      minify: spec.minify,
      tokens: true,
    };
    const r = baker.bake(s, describe, { light: `"${p.label}"`, dark: `"${p.label}" (dark)` });
    const bad = baker.verify(r.css, s, r);
    return {
      css: r.css,
      notes: r.notes,
      bytes: r.bytes,
      bad: bad.slice(0, 5).map((b) => `${b.recipe}/${b.part}/${b.prop}`),
      badCount: bad.length,
      classes: r.recipes.map((x) => ({
        name: x.name,
        selector: (x.classes ?? [x.name]).map((c) => `.${spec.prefix}-${c}`).join(""),
        description: describe(x),
      })),
      tokens: Object.fromEntries(r.modes.map((m) => [m.mode, m.tokens])),
      preset: { id: p.id, label: p.label, blurb: p.blurb, dark: p.dark },
    };
  }, spec);

const check = (spec, r) => {
  if (r.badCount) throw new Error(`${spec.preset}/${spec.mode}: ${r.badCount} mismatches, e.g. ${r.bad.join(", ")}`);
  return r;
};

try {
  if (custom) {
    const spec = {
      preset: opt("preset") ?? "studio",
      mode: opt("mode") ?? "light",
      dark: typeof opt("dark") === "string" ? opt("dark") : "media",
      recipes: typeof opt("recipes") === "string" ? opt("recipes").split(",").filter(Boolean) : null,
      basics: typeof opt("basics") === "string" ? parseBasics(opt("basics")) : null,
      prefix: typeof opt("prefix") === "string" ? opt("prefix") : "ambk",
      minify: opt("minify") === true,
    };
    const r = check(spec, await bake(spec));
    const text = opt("notes") === true ? r.notes : r.css;
    const out = opt("out");
    if (typeof out === "string") {
      writeFileSync(out, text);
      console.error(`wrote ${out} (${r.bytes} B CSS, verified)`);
    } else process.stdout.write(text);
  } else {
    const dir = path.join(app, "public", "baked");
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const presets = await page.evaluate(() => window.__bake.LIGHT_PRESETS.map((p) => p.id));
    const manifest = { generator: `${SITE}/bake`, prefix: "ambk", presets: [] };
    let classes = [];
    for (const id of presets) {
      const entry = { files: {} };
      for (const mode of ["both", "light", "dark"]) {
        const spec = { preset: id, mode, dark: "media", recipes: null, prefix: "ambk", minify: false };
        const r = check(spec, await bake(spec));
        const file = mode === "both" ? `${id}.css` : `${id}-${mode}.css`;
        writeFileSync(path.join(dir, file), r.css);
        if (mode === "both") {
          writeFileSync(path.join(dir, `${id}.md`), r.notes + "\n");
          Object.assign(entry, r.preset, { tokens: r.tokens });
          classes = r.classes;
        }
        entry.files[mode] = { url: `/baked/${file}`, bytes: r.bytes };
        console.error(`  ${file.padEnd(22)} ${r.bytes} B  verified`);
      }
      entry.notes = `/baked/${id}.md`;
      manifest.presets.push(entry);
    }
    manifest.classes = classes;
    writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    writeFileSync(path.join(dir, "llms.txt"), llms(manifest));
    console.error(`wrote ${path.relative(process.cwd(), dir)}/`);
  }
} finally {
  await browser.close();
  stop();
}

/** e123t12 → { elevations: [1, 2, 3], thicknesses: [1, 2] }; "none" → neither. */
function parseBasics(v) {
  if (v === "none") return { elevations: [], thicknesses: [] };
  const lv = (k, max) => [...(v.match(new RegExp(`${k}(\\d+)`))?.[1] ?? "")].map(Number).filter((n) => n <= max);
  return { elevations: lv("e", 3), thicknesses: lv("t", 2) };
}

function llms(m) {
  const P = m.presets;
  return `# Ambient CSS, baked

> Static CSS for physically based shadows, edges and materials under ONE lighting environment, precompiled from Ambient CSS (${SITE}). No variables, no JavaScript, no dependency: link one stylesheet and put one class on an element.

## How to use (for AI agents)

1. Pick an environment below and link its stylesheet. \`{preset}.css\` switches light/dark with the OS (\`prefers-color-scheme\`); \`{preset}-light.css\` and \`{preset}-dark.css\` are single-mode.
2. Set the page background to \`var(--ambk-surface)\` and text colour to \`var(--ambk-text)\`. Use \`var(--ambk-lume)\` for an accent / indicator glow.
3. Give each element ONE \`ambk-*\` recipe class. Recipes are complete on their own; never combine two of them on one element. To change elevation, swap \`ambk-card\` for \`ambk-card-e2\`, don't add a class. The one exception is the basic classes: \`ambk-elevation-N\` and \`ambk-thickness-N\` are bare shadows (no fill) for elements you style yourself, and one of each combines (\`class="ambk-elevation-2 ambk-thickness-1"\`).
4. Choose by what the thing IS: the page is \`ambk-surface\`; floating things (cards, menus, dialogs) are \`ambk-card\` / \`ambk-card-e2\` / \`ambk-card-e3\`, higher the more they float; pressable things are \`ambk-button\` / \`ambk-key\` (they lift on hover and press on click); inputs and tracks are \`ambk-well\`; knobs and dials \`ambk-knob\`; overlays \`ambk-glass\` (over content).
5. Set size, padding, layout, typography and \`border-radius\` freely. Do NOT override \`box-shadow\`, \`background\`, \`filter\` or \`backdrop-filter\` on these classes, and don't mirror or rotate them — the light direction is baked in.

For other combinations (another light, prefix, surface colour, class-based dark switch, more elevations or thicknesses), use the Bake tool at ${SITE}/bake — its "Notes for AI agents" tab explains the result.

## Environments

${P.map(
  (p) =>
    `- [${p.label}](${SITE}${p.files.both.url}): ${p.blurb} After dark: ${p.dark} Surface ${p.tokens.light.surface} / ${p.tokens.dark.surface}. [light only](${SITE}${p.files.light.url}) · [dark only](${SITE}${p.files.dark.url}) · [notes](${SITE}${p.notes})`
).join("\n")}

## Classes (in every stylesheet)

${m.classes.map((c) => `- \`${c.selector}\` — ${c.description}`).join("\n")}

## Machine-readable

- [manifest.json](${SITE}/baked/manifest.json): presets, file URLs, sizes, colour tokens, classes.
`;
}
