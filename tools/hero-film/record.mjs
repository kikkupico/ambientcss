#!/usr/bin/env node
/* Records the CSS side of the hero film, and measures it for Blender.

     node record.mjs measure          -> out/<mode>.json
     node record.mjs frames [--fps]   -> out/css/<mode>/0000.png ...

   Drives apps/demo's /film page, which draws any moment on request, so frames
   are exact and never dropped. */
import { spawn } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { measure } from "./measure.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const demo = path.join(here, "../../apps/demo");
const { chromium } = createRequire(path.join(demo, "package.json"))("playwright");
export const SCALE = 2;
const what = process.argv[2] ?? "measure";
const fps = Number(process.argv[3] ?? 30);
const PORT = 4519;

const server = spawn("npx", ["vite", "--port", String(PORT), "--strictPort"], { cwd: demo, stdio: "ignore", detached: true });
const stop = () => { try { process.kill(-server.pid); } catch { /* already gone */ } };
process.on("exit", stop);
for (let i = 0; ; i++) {
  if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break;
  if (i > 60) throw new Error("the demo's dev server did not start");
  await new Promise((r) => setTimeout(r, 250));
}

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
await Promise.all(["day", "night"].map(async (mode) => {
  const page = await browser.newPage({ viewport: { width: 800, height: 480 }, deviceScaleFactor: SCALE });
  page.on("pageerror", (e) => { throw e; });
  await page.goto(`http://localhost:${PORT}/film?mode=${mode}`);
  await page.waitForFunction(() => window.showFilm);
  await page.evaluate(() => document.fonts.load("10px Michroma"));
  await page.evaluate(() => document.fonts.ready);
  if (what === "measure") {
    await mkdir(path.join(here, "out"), { recursive: true });
    const found = await page.evaluate(measure);
    await writeFile(path.join(here, "out", `${mode}.json`), JSON.stringify(found, null, 1));
    console.log(mode, Object.entries(found).filter(([, v]) => Array.isArray(v) && typeof v[0] === "object").map(([k, v]) => `${v.length} ${k}`).join(", "));
    return;
  }
  const dir = path.join(here, "out/css", mode);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const seconds = await page.evaluate(() => window.filmSeconds);
  const count = Math.round(seconds * fps);
  for (let i = 0; i < count; i++) {
    await page.evaluate((t) => window.showFilm(t), i / fps);
    await page.screenshot({ path: path.join(dir, `${String(i).padStart(4, "0")}.png`) });
  }
  console.log(mode, `${count} frames`);
}));
await browser.close();
stop();
