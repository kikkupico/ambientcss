/* Shoot plates: node fit/shoot.mjs <outDir> <cases.json>
   cases: { name: { class, style, scene } } -> <outDir>/<name>.png, 512px, the
   rig's own framing. Four pages run at once. */
import { readFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const demo = createRequire(path.join(here, "../../../apps/demo/package.json"));
const { createServer } = await import(demo.resolve("vite"));
const { chromium } = demo("playwright");
const [out, file] = process.argv.slice(2);
const cases = JSON.parse(await readFile(file, "utf8"));
await mkdir(out, { recursive: true });

const server = await createServer({
  root: here,
  configFile: false,
  logLevel: "error",
  server: { port: 5201, fs: { allow: [path.join(here, "../../..")] } }
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--use-angle=metal"] });
try {
  const queue = Object.entries(cases);
  const worker = async () => {
    const page = await browser.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 4 });
    page.on("console", (m) => m.type() === "warning" && console.log(m.text()));
    page.on("pageerror", (e) => console.log(e.message));
    for (let next; (next = queue.shift()); ) {
      const [name, c] = next;
      await page.goto(`${server.resolvedUrls.local[0]}?${new URLSearchParams(c)}`);
      await page.waitForFunction(() => document.title === "ready", null, { timeout: 30000 });
      await page.waitForTimeout(80);
      await page.screenshot({ path: path.join(out, `${name}.png`), clip: { x: 64, y: 64, width: 128, height: 128 } });
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
} finally {
  await browser.close();
  await server.close();
}
