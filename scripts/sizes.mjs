import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";

// Measures what a page downloads, and writes it where it is quoted: the table in
// README.md and apps/demo/src/sizes.json. The README's speeds come from
// apps/demo/src/speed.json, which `pnpm speed` measures.
//
// Usage: pnpm build && pnpm sizes

const at = (file) => new URL(`../${file}`, import.meta.url);
const esbuild = createRequire(createRequire(at("packages/ambient-components/package.json")).resolve("tsup"))("esbuild");

const size = (code) => ({ raw: Buffer.byteLength(code), gzip: gzipSync(code, { level: 9 }).length });
const file = async (path) => size(await readFile(at(`packages/${path}`)));
/** A package as an app gets it: bundled and minified, without React. */
const script = async (code) => {
  const { outputFiles } = await esbuild.build({
    stdin: { contents: code, resolveDir: at("packages/ambient-components/dist").pathname },
    bundle: true,
    minify: true,
    write: false,
    format: "esm",
    external: ["react", "react/jsx-runtime", "react-dom"],
    define: { "process.env.NODE_ENV": '"production"' },
  });
  return size(outputFiles[0].contents);
};

const sizes = {
  css: await file("ambient-css/dist/ambient.css"),
  styles: await file("ambient-components/dist/styles.css"),
  field: await file("ambient-components/dist/field.css"),
  components: await script('export * from "./index.js"'),
  knob: await script('export { AmbientProvider, AmbientKnob } from "./index.js"'),
  traced: await script('export * from "../../ambient-traced/dist/react.js"'),
  tracedCss: await file("ambient-traced/dist/traced.css"),
};
await writeFile(at("apps/demo/src/sizes.json"), JSON.stringify(sizes, null, 2) + "\n");

const kb = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;
const row = (name, what, { raw, gzip }) => `| ${name} | ${what} | ${kb(raw)} | **${kb(gzip)}** |`;
const table = [
  "| File | What it is | Minified | Gzipped |",
  "|---|---|---:|---:|",
  row("`@ambientcss/css/ambient.css`", "Every class", sizes.css),
  row("`@ambientcss/components`", "Every React control", sizes.components),
  row("`@ambientcss/components/styles.css`", "Their styles", sizes.styles),
  row("`@ambientcss/components/field.css`", "The optional Field kit", sizes.field),
  row("`@ambientcss/traced`", "The optional ray traced mode", sizes.traced),
  row("`@ambientcss/traced/traced.css`", "Its styles", sizes.tracedCss),
].join("\n");

const speed = JSON.parse(await readFile(at("apps/demo/src/speed.json"), "utf8"));
const ms = (time) => `${Math.round(time)} ms`;
const range = ([low, high]) => (Math.round(low) === Math.round(high) ? ms(high) : `${Math.round(low)} to ${ms(high)}`);
const modes = [
  "| | CSS | Ray traced |",
  "|---|---:|---:|",
  `| Download, gzipped | **${kb(sizes.css.gzip)}** | **${kb(sizes.css.gzip + sizes.traced.gzip + sizes.tracedCss.gzip)}** |`,
  `| First draw | ${ms(speed.css.open)} | ${ms(speed.css.open)}, then ${(speed.traced.first / 1000).toFixed(1)} s to trace |`,
  `| Turning a knob, each frame | ${range(speed.css.knob)} | ${range(speed.traced.knob)}, and the GPU |`,
  `| Moving the light, each frame | ${ms(speed.css.light)} | ${ms(speed.traced.light)}, and the GPU |`,
  "",
  `Main thread time for the demo's console on one computer (${speed.machine}), without`,
  "the components' JavaScript in the download. A frame at 60 fps has 16.7 ms.",
  `Drawing counts too: the moving light ran at ${speed.css.lightFps} fps in CSS and`,
  `${speed.traced.lightFps} fps ray traced, which lowers its resolution to keep up. The knob ran at 60 in both.`,
].join("\n");

let readme = await readFile(at("README.md"), "utf8");
for (const [name, text] of Object.entries({ sizes: table, modes })) {
  const marked = new RegExp(`(<!-- ${name}[^>]*-->\\n)[\\s\\S]*?(\\n<!-- /${name} -->)`);
  if (!marked.test(readme)) throw new Error(`README.md has no <!-- ${name} --> block`);
  readme = readme.replace(marked, (_, open, close) => open + text + close);
}
await writeFile(at("README.md"), readme);
console.log(`${table}\n\n${modes}\n`);
console.log(`One knob and the provider: ${kb(sizes.knob.gzip)} gzipped`);
