/* Trace scenes written by ambient3d/v4/score.py and score_finishes.py:
   node fit/scenes.mjs <dir> <name>...   <dir>/<name>.html -> <dir>/<name>.png */
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const demo = createRequire(path.join(here, "../../../apps/demo/package.json"));
const { createServer } = await import(demo.resolve("vite"));
const { chromium } = demo("playwright");
const [dir, ...names] = process.argv.slice(2);

const server = await createServer({ root: here, configFile: false, logLevel: "error", server: { port: 5202, fs: { allow: [path.join(here, "../../..")] } } });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-webgpu", "--use-angle=metal"] });
try {
  const queue = [...names];
  const worker = async () => {
    const page = await browser.newPage({ viewport: { width: 600, height: 448 }, deviceScaleFactor: 2 });
    page.on("console", (m) => m.type() === "warning" && console.log(m.text()));
    page.on("pageerror", (e) => console.log(e.message));
    for (let next; (next = queue.shift()); ) {
      const html = (await readFile(path.join(dir, `${next}.html`), "utf8")).replace(/^[\s\S]*?(?=<div class="amb-scene")/, "");
      await page.goto(`${server.resolvedUrls.local[0]}?bare`);
      await page.waitForFunction(() => window.trace);
      await page.evaluate((h) => window.trace(h), html);
      await page.waitForFunction(() => document.title === "ready", null, { timeout: 60000 });
      await page.waitForTimeout(80);
      await page.screenshot({ path: path.join(dir, `${next}.png`) });
    }
  };
  await Promise.all([worker(), worker(), worker()]);
} finally {
  await browser.close();
}
process.exit(process.exitCode);   // closing the server can wait forever for its sockets
