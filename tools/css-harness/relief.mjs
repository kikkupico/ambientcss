import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

// Shoot the relief materials under every lamp and light level that
// ambient3d/measure/relief.py scores, all on one page.
//
//   node relief.mjs ["--_grain-alpha: 1"]     then
//   python3 ../../ambient3d/measure/relief.py score
//
// The optional declaration is set on every panel, to fit a constant.
// Scale factor 1: the grain is authored in CSS px and its contrast is per px.

const here = path.dirname(fileURLToPath(import.meta.url));
const css = await readFile(path.join(here, "../../packages/ambient-css/src/ambient.css"), "utf8");
const extra = process.argv[2] ?? "";
const SIZE = 80, CELL = 88;
const LEVELS = [[0.9, 0.7], [0.9, 0.3], [0.5, 0.7]];
const MATS = [
  ["brushed", "amb-mat-brushed", 0.49, [[0, -1], [0.5, -1], [-1, -1], [-1, -0.5], [1, 0], [0, -0.5]]],
  ["spun", "amb-mat-brushed-round", 0.49, [[0, -1], [-1, -1]]],
  ["rubber", "amb-mat-blasted", 0.066, [[0, -1], [-1, -1]]],
  ["rubber-pale", "amb-mat-blasted", 0.4, [[0, -1], [-1, -1]]],
];
const panels = [];
let n = 0;
const add = (name, cls, albedo, [x, y], [key, fill], w) => {
  const wide = w > SIZE;
  const at = wide ? [4, 700 + 100 * n++] : [4 + CELL * (panels.length % 9), 4 + CELL * Math.floor(panels.length / 9)];
  panels.push({ name, light: `${x},${y}`, key, fill, box: [...at, w, SIZE], cls,
    style: `--amb-albedo:color(srgb-linear ${albedo} ${albedo} ${albedo});--amb-light-x:${x};--amb-light-y:${y};` +
      `--amb-light-saturation:0%;--amb-key-light-intensity:${key};--amb-fill-light-intensity:${fill};${extra}` });
};
for (const [name, cls, albedo, lights] of MATS)
  for (const light of lights) for (const level of LEVELS) add(name, cls, albedo, light, level, SIZE);
n = 0;
for (const light of [[-1, -1], [0, -1]]) add("brushed-wide", "amb-mat-brushed", 0.49, light, [0.5, 0], 960);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 980, height: 920 }, deviceScaleFactor: 1 });
await page.setContent(`<!doctype html><style>${css} body{margin:0} .p{position:absolute!important}</style>` + panels.map(({ box: [x, y, w, h], cls, style }) =>
  `<div class="p ambient amb-surface ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${style}"></div>`).join(""));
const out = path.join(here, "out");
await mkdir(out, { recursive: true });
await page.screenshot({ path: path.join(out, "relief.png") });
await writeFile(path.join(out, "relief.json"), JSON.stringify(panels.map(({ cls, style, ...p }) => p)));
await browser.close();
