#!/usr/bin/env node
/* Compares combinations of classes with Blender.

     node truth.mjs check  [--traced] [name ...]   scores the CSS against the stored renders; fails if it got worse
     node truth.mjs accept [--traced] [name ...]   the same, and stores the scores as the ones to beat
     node truth.mjs render [name ...]              builds and renders the truth again (needs Blender)

   Scores are differences as seen, in levels of 255. `tone` blurs both pictures by 4px
   first: colour, light and where shadows fall. `detail` compares pixel by pixel, edges
   and grain included. A change that only spoils one place is caught by `spots`, the
   detail of each 40px square. out/report.html has every pair side by side. */
import { execFileSync, spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { measure } from "./measure.mjs";
import { LIGHTS, SCENES, SHOTS, page as html } from "./scenes.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "../..");
const out = path.join(here, "out");
const { chromium } = createRequire(path.join(root, "apps/demo/package.json"))("playwright");
const args = process.argv.slice(2);
const [what = "check", ...names] = args.filter((a) => !a.startsWith("--"));
const traced = args.includes("--traced");
const engine = traced ? "traced" : "css";
for (const n of names) if (!SCENES[n]) throw new Error(`no scene "${n}": ${Object.keys(SCENES).join(", ")}`);
const shots = SHOTS.filter((s) => !names.length || names.includes(s.name));
/** How much worse than the stored score passes: browsers and graphics cards differ a little. */
const SLACK = { tone: 0.3, detail: 0.5, spot: 1 };

const stylesheet = pathToFileURL(path.join(root, "packages/ambient-css/src/ambient.css")).href;
const dir = path.join(out, engine);
await mkdir(dir, { recursive: true });
await mkdir(path.join(out, "blender"), { recursive: true });
await mkdir(path.join(here, "truth"), { recursive: true });
const file = (id) => path.join(dir, `${id}.html`);
await Promise.all(shots.map((s) => writeFile(file(s.id), html(s.name, s.light, stylesheet))));

/* Drawn without the graphics card: cards differ by a level or so, and this is the same everywhere. */
const flags = { args: ["--force-color-profile=srgb", "--disable-gpu"] };
const browser = await chromium.launch({ channel: "chrome", ...flags }).catch(() => chromium.launch(flags));
const context = await browser.newContext({ viewport: { width: 600, height: 448 }, deviceScaleFactor: 2 });
/** Runs `job` over `list` on four pages. */
async function each(list, job) {
  const queue = [...list];
  await Promise.all([0, 1, 2, 3].map(async () => {
    const page = await context.newPage();
    for (let next; (next = queue.shift()); ) await job(page, next);
    await page.close();
  }));
}
const url = async (f) => `data:image/${path.extname(f).slice(1)};base64,${(await readFile(f)).toString("base64")}`;

if (what === "render") {
  const work = path.join(out, "blender");
  await each(shots, async (page, s) => {
    await page.goto(pathToFileURL(file(s.id)).href);
    await writeFile(path.join(work, `${s.id}.json`), JSON.stringify({ light: LIGHTS[s.light], ...(await page.evaluate(measure)) }, null, 1));
  });
  await new Promise((done, fail) => {
    const blender = spawn("blender", ["-b", "-P", path.join(root, "ambient3d/v4/truth.py"), "--", work, ...shots.map((s) => s.id)]);
    let log = "";
    for (const pipe of [blender.stdout, blender.stderr]) pipe.on("data", (d) => { log += d; for (const l of String(d).split("\n")) if (l.startsWith("WROTE")) console.log(path.basename(l)); });
    blender.on("exit", () => (/Traceback|Error:/.test(log) ? fail(new Error(log.slice(-3000))) : done()));
    blender.on("error", fail);
  });
  await each(shots, async (page, s) => {
    const webp = await page.evaluate(async (src) => {
      const img = await createImageBitmap(await (await fetch(src)).blob());
      const c = new OffscreenCanvas(img.width, img.height);
      c.getContext("2d").drawImage(img, 0, 0);
      const bytes = new Uint8Array(await (await c.convertToBlob({ type: "image/webp", quality: 0.95 })).arrayBuffer());
      return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
    }, await url(path.join(work, `${s.id}.png`)));
    await writeFile(path.join(here, "truth", `${s.id}.webp`), Buffer.from(webp, "base64"));
  });
  await browser.close();
  process.exit();
}

if (traced && !args.includes("--no-shoot")) execFileSync("node", [path.join(root, "packages/ambient-traced/fit/scenes.mjs"), dir, ...shots.map((s) => s.id)], { stdio: "inherit" });
else if (!traced) await each(shots, async (page, s) => {
  await page.goto(pathToFileURL(file(s.id)).href);
  await page.screenshot({ path: path.join(dir, `${s.id}.png`) });
});

/** In the page: both scores, and a picture of the difference. */
async function compare([truth, have]) {
  const read = async (src, blur) => {
    const img = await createImageBitmap(await (await fetch(src)).blob());
    const c = new OffscreenCanvas(img.width, img.height);
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    if (blur) {
      /* The edge is stretched outwards first, or the blur would fade it */
      const pad = 24;
      const big = new OffscreenCanvas(c.width + 2 * pad, c.height + 2 * pad);
      const b = big.getContext("2d");
      b.drawImage(c, 0, 0, big.width, big.height);
      b.drawImage(c, pad, pad);
      g.filter = `blur(${blur}px)`;
      g.drawImage(big, -pad, -pad);
    }
    return g.getImageData(0, 0, c.width, c.height);
  };
  const score = async (blur) => {
    const [a, b] = await Promise.all([read(truth, blur), read(have, blur)]);
    if (a.width !== b.width || a.height !== b.height) throw new Error("the pictures differ in size");
    let sum = 0;
    const across = Math.ceil(a.width / 80);
    const spots = new Array(across * Math.ceil(a.height / 80)).fill(0);
    const heat = new ImageData(a.width, a.height);
    for (let i = 0; i < a.data.length; i += 4) {
      let light = 0;
      const x = (i / 4) % a.width;
      const y = Math.floor(i / 4 / a.width);
      const at = across * Math.floor(y / 80) + Math.floor(x / 80);
      for (let k = 0; k < 3; k++) {
        const d = b.data[i + k] - a.data[i + k];
        sum += Math.abs(d);
        spots[at] += Math.abs(d) / (3 * Math.min(80, a.width - 80 * (at % across)) * Math.min(80, a.height - 80 * Math.floor(at / across)));
        light += d / 3;
      }
      /* red: the CSS is too bright; blue: too dark */
      heat.data.set([Math.max(0, light * 8), 0, Math.max(0, -light * 8), 255], i);
    }
    const c = new OffscreenCanvas(a.width, a.height);
    c.getContext("2d").putImageData(heat, 0, 0);
    return [sum / ((a.data.length / 4) * 3), c, spots];
  };
  const [[tone, heat], [detail, , spots]] = [await score(8), await score(0)];
  const bytes = new Uint8Array(await (await heat.convertToBlob({ type: "image/webp", quality: 0.8 })).arrayBuffer());
  return { tone, detail, spots, heat: btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")) };
}

const book = path.join(here, "scores.json");
const stored = JSON.parse(await readFile(book, "utf8").catch(() => "{}"));
const best = (stored[engine] ??= {});
const results = {};
await each(shots, async (page, s) => {
  results[s.id] = await page.evaluate(compare, await Promise.all([url(path.join(here, "truth", `${s.id}.webp`)), url(path.join(dir, `${s.id}.png`))]));
});
await browser.close();

const round = (v) => Math.round(v * 100) / 100;
let worse = 0;
for (const { id, name } of shots) {
  const r = results[id];
  const before = best[id]?.spots.split(" ").map(Number);
  const spoiled = before ? r.spots.filter((v, i) => v > before[i] + (SCENES[name].spot ?? SLACK.spot)).length : 0;
  const bad = !best[id] || spoiled || ["tone", "detail"].some((k) => r[k] > best[id][k] + SLACK[k]);
  r.bad = what === "check" && Boolean(bad);
  worse += r.bad;
  const was = (k) => (best[id] ? ` (${best[id][k].toFixed(2)})` : " (new)");
  console.log(`${r.bad ? "WORSE" : "ok   "} ${id.padEnd(20)} tone ${r.tone.toFixed(2)}${was("tone")}  detail ${r.detail.toFixed(2)}${was("detail")}${spoiled ? `  ${spoiled} spots` : ""}`);
}
const mean = (k) => shots.reduce((sum, s) => sum + results[s.id][k], 0) / shots.length;
console.log(`      ${shots.length} pictures, mean  tone ${mean("tone").toFixed(2)}  detail ${mean("detail").toFixed(2)}`);
await writeFile(path.join(out, `report-${engine}.html`), `<!DOCTYPE html><meta charset="utf-8"><title>Ambient CSS and Blender</title>
<style>body{font:14px system-ui;margin:24px;background:#222;color:#eee}section{margin:0 0 40px}img{width:32%;margin-right:1%}.bad{color:#ff8a70}</style>
<h1>Blender, ${traced ? "ray traced" : "CSS"}, difference</h1><p>Red: too bright. Blue: too dark. Drawn 8 times as strong.</p>
${Object.entries(SCENES).filter(([n]) => shots.some((s) => s.name === n)).map(([n, sc]) => `<section><h2>${n}</h2><p>${sc.asks}</p>${shots.filter((s) => s.name === n).map((s) => `
<p class="${results[s.id].bad ? "bad" : ""}">${s.light}: tone ${round(results[s.id].tone)}, detail ${round(results[s.id].detail)}</p><img src="../truth/${s.id}.webp"><img src="${engine}/${s.id}.png"><img src="data:image/webp;base64,${results[s.id].heat}">`).join("")}</section>`).join("")}`);
if (what === "accept") {
  for (const { id } of shots) best[id] = { tone: round(results[id].tone), detail: round(results[id].detail), spots: results[id].spots.map((v) => Math.round(v * 10) / 10).join(" ") };
  const known = new Set(SHOTS.map((s) => s.id));
  for (const id of Object.keys(best)) if (!known.has(id)) delete best[id];
  stored[engine] = Object.fromEntries(Object.entries(best).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(book, JSON.stringify(stored, null, 1) + "\n");
}
if (worse) {
  console.log(`\n${worse} got worse. Look at ${path.relative(process.cwd(), path.join(out, `report-${engine}.html`))}. If the new look is right, run \`accept\`.`);
  process.exit(1);
}
