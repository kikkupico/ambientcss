// How much work is one console, in CSS and ray traced?
//
//   pnpm build && pnpm speed
//
// Times the demo's console in Chrome, in each mode, under the same light, and
// writes the middle of the runs to apps/demo/src/speed.json, which the demo and
// (through scripts/sizes.mjs) the README quote. The numbers are this computer's:
// run it alone, with the GPU idle too, on mains power, and compare the columns, not two computers. They
// count the page's main thread only. The GPU's own time isn't in them: it can't be
// read from a page without the wait in the queue, and that differs from run to run
// even on an idle computer, so it is printed here (knobGpu, lightGpu) and not quoted.
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const ROUNDS = 6;
/** These repeat closely, so fewer do. */
const LONG_ROUNDS = 3;
const FRAMES = 90;

const repo = path.resolve(import.meta.dirname, "../..");
const { chromium } = createRequire(path.join(repo, "apps/demo/package.json"))("playwright");
const esbuild = createRequire(createRequire(path.join(repo, "packages/ambient-components/package.json")).resolve("tsup"))("esbuild");
const { outputFiles } = await esbuild.build({
  entryPoints: [path.join(import.meta.dirname, "speed/page.tsx")],
  bundle: true,
  minify: true,
  write: false,
  format: "esm",
  jsx: "automatic",
  outdir: "/out",
  nodePaths: [path.join(repo, "apps/demo/node_modules")],
  define: { "process.env.NODE_ENV": '"production"' },
});
const built = (type) => outputFiles.find((f) => f.path.endsWith(type)).text;
const read = (file) => readFile(path.join(repo, "packages", file), "utf8");
const [ambient, components, stage] = await Promise.all(
  ["ambient-css/dist/ambient.css", "ambient-components/dist/styles.css", "ambient-traced/dist/traced.css"].map(read),
);
const sheets = {
  css: `${ambient}${components}${built(".css")}`,
  traced: `${ambient}${components}${stage}${built(".css")}`,
};
const page = (mode, body) => `<!doctype html><style>${sheets[mode]}body{margin:0}</style>${body}`;
const app = (mode) => page(mode, `<div id="root"></div><script type="module">${built(".js").replaceAll("</script", "<\\/script")}</script>`);

const middle = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
};
const runs = {};
const note = (mode, what, value) => ((runs[mode] ??= {})[what] ??= []).push(value);

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-webgpu", "--use-angle=metal"] });
const open = async () => {
  const tab = await browser.newPage({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 2 });
  tab.on("pageerror", (error) => { throw error; });
  const devtools = await tab.context().newCDPSession(tab);
  await devtools.send("Performance.enable", { timeDomain: "threadTicks" });
  /** The page's own thread, in milliseconds so far: style, layout, paint, script. */
  const spent = async () => (await devtools.send("Performance.getMetrics")).metrics.find((m) => m.name === "TaskDuration").value * 1000;
  return { tab, spent };
};

let html;
const pictures = {};
for (let round = 0; round < ROUNDS; round++) {
  for (const mode of round < LONG_ROUNDS ? ["css", "traced"] : ["css"]) {
    const { tab, spent } = await open();
    await tab.route("http://localhost/**", (route) => route.fulfill({ contentType: "text/html", body: app(mode) }));
    await tab.goto("http://localhost/");
    html ??= await tab.evaluate(() => window.html);
    if (mode === "traced") {
      const first = await tab.evaluate(() => window.trace());
      if (first === null) throw new Error("This Chrome has no WebGPU, so there is nothing to ray trace with.");
      note(mode, "first", first);
    }
    for (const what of round >= LONG_ROUNDS ? ["knob"] : ["knob", "light"]) {
      await tab.evaluate((what) => window.move(what, 30), what);
      const before = await spent();
      const { gaps, gpu, scale } = await tab.evaluate(([what, frames]) => window.move(what, frames), [what, FRAMES]);
      note(mode, what, ((await spent()) - before) / FRAMES);
      note(mode, `${what}Fps`, (1000 * gaps.length) / gaps.reduce((a, b) => a + b));
      if (gpu.length) note(mode, `${what}Gpu`, middle(gpu));
      if (scale) note(mode, `${what}Scale`, scale);
    }
    if (process.argv[2]) await tab.screenshot({ path: path.join(process.argv[2], `speed-${mode}.png`) });
    await tab.close();
  }
}

// A first visit: a document the browser has not styled before, with no script.
const { tab, spent } = await open();
for (let i = -3; i < 40; i++) {
  await tab.setContent("");
  const before = await spent();
  await tab.setContent(page("css", html));
  await tab.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  if (i >= 0) note("css", "open", (await spent()) - before);
}
const chrome = browser.version().split(".")[0];
await browser.close();

for (const [mode, all] of Object.entries(runs)) {
  for (const [what, list] of Object.entries(all)) {
    console.log(mode.padEnd(7), what.padEnd(11), middle(list).toFixed(2).padStart(8), `  ${Math.min(...list).toFixed(2)} to ${Math.max(...list).toFixed(2)}`);
  }
}
const at = (mode, what) => +middle(runs[mode][what]).toFixed(1);
/** A light load lands on a fast or a slow core by luck, so its middle is a coin toss: give both ends. */
const range = (mode, what) => [Math.min(...runs[mode][what]), Math.max(...runs[mode][what])].map((v) => +v.toFixed(1));
const speed = {
  machine: `${os.cpus()[0].model}, Chrome ${chrome}`,
  css: { open: at("css", "open"), knob: range("css", "knob"), light: at("css", "light"), lightFps: Math.round(at("css", "lightFps")) },
  traced: { first: Math.round(at("traced", "first")), knob: range("traced", "knob"), light: at("traced", "light"), lightFps: Math.round(at("traced", "lightFps")) },
};
await writeFile(path.join(repo, "apps/demo/src/speed.json"), JSON.stringify(speed, null, 2) + "\n");
