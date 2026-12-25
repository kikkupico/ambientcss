/* Writes the two copies of each compared page to public/compare. The lit copy is the
   plain one plus a stylesheet: nothing else may differ. Runs before `vite`. */
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { light } from "../../../skills/ambient-lighting/scripts/light.mjs";
import daisyui from "./daisyui/parts.mjs";
import radix from "./radix/parts.mjs";

const here = import.meta.dirname;
const out = join(here, "../public/compare");
const read = (...path) => readFileSync(join(here, ...path), "utf8");
for (const name of ["daisyui", "radix"]) mkdirSync(join(out, name), { recursive: true });

const modules = join(here, "../node_modules");
const ambient = readFileSync(join(modules, "@ambientcss/css/src/ambient.css"), "utf8");
const used = ["base/properties", "base/reset", "base/rootcolor", "base/svg", ...["button", "card", "range", "toggle", "checkbox", "radio", "input", "select", "tab", "kbd", "progress"].map((c) => `components/${c}`), "utilities/join"];
writeFileSync(join(out, "daisyui/daisyui.css"), ["theme/dark", ...used].map((f) => readFileSync(join(modules, `daisyui/${f}.css`), "utf8")).join("\n"));
writeFileSync(join(out, "daisyui/ambient-daisyui.css"), light({ ambient, ...daisyui }));
for (const file of ["layout.css", "page.js"]) cpSync(join(here, "daisyui", file), join(out, "daisyui", file));
const page = read("daisyui/page.html");
const last = '<link rel="stylesheet" href="layout.css">';
if (!page.includes(last)) throw new Error("page.html has lost its last stylesheet");
writeFileSync(join(out, "daisyui/plain.html"), page);
writeFileSync(join(out, "daisyui/lit.html"), page.replace(last, `${last}\n<link rel="stylesheet" href="ambient-daisyui.css">`));

cpSync(join(modules, "@radix-ui/themes/styles.css"), join(out, "radix/radix.css"));
cpSync(join(here, "radix/layout.css"), join(out, "radix/layout.css"));
writeFileSync(join(out, "radix/ambient-radix.css"), light({ ambient, ...radix }));
