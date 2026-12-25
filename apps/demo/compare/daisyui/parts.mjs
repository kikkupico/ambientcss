import { readFileSync } from "node:fs";

/* daisyUI fills a range with a huge shadow of its thumb. A lit thumb has its own list of
   shadows, so the fill goes last in it, and the thumb's dot is drawn over its paint. */
const knob = (rules) => {
  const filled = rules.replace(/(\n\s*box-shadow:[^;]*);/, "$1,\n    var(--range-fill-x) var(--range-fill-y) 0 var(--range-fill-spread) currentColor;");
  const dotted = filled.replace("background: var(--_glare),", "background: radial-gradient(circle, var(--range-thumb) 0 7px, #0000 7.8px), var(--_glare),");
  if (filled === rules || dotted === filled) throw new Error("The range's thumb can't be drawn: ambient.css has changed");
  return dotted;
};

export default {
  raised: [".card", ".btn", ".kbd", ".tab-active"],
  sunk: [".input", ".select", ".tabs-box", ".progress", ".toggle", ".checkbox", ".radio", ".range"],
  also: [".art"],
  scene: "body",
  drawn: [
    ...["webkit-slider-thumb", "moz-range-thumb"].map((name) => ({ on: `.range::-${name}`, shape: "dome", edit: knob, css: "--amb-albedo: match(currentColor); --amb-thickness: 4; border: 0;" })),
    { on: ".toggle::before", shape: "dome", css: "--amb-albedo: match(currentColor); --amb-thickness: 3;" },
    { on: ".radio:checked::before", shape: "dome", css: "--amb-albedo: match(currentColor); --amb-thickness: 1.5;" },
  ],
  theme: ".range::-webkit-slider-runnable-track { background: none; }\n.range::-moz-range-track { background: none; }\n" + readFileSync(new URL("theme.css", import.meta.url), "utf8"),
};
