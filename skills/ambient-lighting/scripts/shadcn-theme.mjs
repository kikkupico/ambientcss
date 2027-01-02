#!/usr/bin/env node
/* Lights a shadcn/ui app without editing a component.

     node shadcn-theme.mjs [src/ambient-shadcn.css]

   Run it in the app, with @ambientcss/css installed. It writes one stylesheet: Ambient CSS,
   with shadcn's own parts standing in for its classes, then the light and the sizes, which
   are yours to change. Import it after the app's stylesheet, outside any layer. Run it
   again after updating @ambientcss/css: everything below "YOURS" is kept. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const out = process.argv[2] ?? "src/ambient-shadcn.css";
const from = "node_modules/@ambientcss/css/src/ambient.css";
if (!existsSync(from)) {
  console.error(`${from} is not there. Run this in the app, after: npm i @ambientcss/css`);
  process.exit(1);
}

const slot = (...names) => names.map((n) => `[data-slot=${n}]`);
/* A composed part (<DialogTrigger render={<Button/>}>) keeps the button's classes but not
   its data-slot, so buttons are found by class. Ghosts and links are not things. */
const KEY = [".group\\/button:is(.bg-primary, .bg-secondary, .bg-background, .border-border)", "[data-slot=button]:is(.bg-primary, .bg-secondary, .bg-background)", "[data-slot=sidebar-menu-button].bg-primary"];
const TOGGLE = ["[data-slot=toggle-group-item]"];
const PANEL = slot("card", "alert");
const FLOAT = slot("dropdown-menu-content", "dropdown-menu-sub-content", "context-menu-content", "menubar-content", "select-content", "popover-content", "hover-card-content", "combobox-content");
const DIALOG = slot("dialog-content", "alert-dialog-content", "sheet-content", "drawer-content", "drawer-popup");
const FIELD = slot("input", "textarea", "select-trigger", "input-group");
const BOX = slot("checkbox", "radio-group-item");
const TRACK = slot("switch", "slider-track", "progress-track", "progress");
const THUMB = slot("switch-thumb", "slider-thumb");
const TABS = ["[data-slot=tabs-list]:not([data-variant=line])"];
const TAB = [":is([data-slot=tabs-list]:not([data-variant=line])) [data-slot=tabs-trigger]:is([data-active], [data-state=active])"];
const PAGE = slot("sidebar-inset");
const TIP = slot("tooltip-content");

const raised = [KEY, TOGGLE, PANEL, FLOAT, DIALOG, THUMB, TAB, PAGE, TIP].flat();
const parts = [...raised, FIELD, BOX, TRACK, TABS].flat();

let css = readFileSync(from, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n\s*\n+/g, "\n");
/* Parts place themselves: only what wears .ambient gets its position. */
css = css.replace(/:where\(\.ambient\) \{\s*position: relative;/, ":where(.ambient) { position: relative; }\n:where(.ambient) {");
for (const [name, list] of [["ambient", parts], ["amb-surface", parts], ["amb-fillet", raised]]) {
  const before = css;
  css = css.replace(new RegExp(`(^|[\\s,(])\\.${name}(?![\\w-])(?=[^{}]*\\{)`, "gm"), (_, lead) => `${lead}:is(.${name}, :where(${list.join(", ")}))`);
  if (css === before) throw new Error(`.${name} is not in ${from}: this script is for another version`);
}

const is = (...lists) => `:is(${lists.flat().join(", ")})`;
const ON = ":is([data-checked], [data-state=checked])";
const paint = (v) => `color(from var(${v}) srgb-linear calc(r * var(--amb-exposure)) calc(g * var(--amb-exposure)) calc(b * var(--amb-exposure)))`;
const yours = `
/* ---- the light ---- */
:root {
  --amb-light-x: -.2; --amb-light-y: -1; --amb-light-distance: 1;
  --amb-key-light-intensity: .85; --amb-fill-light-intensity: .85; --amb-light-saturation: 0%;
  --page: oklch(.955 .002 265); --plate: oklch(.985 0 0);   /* the paint of the page, and of what is on it */
  --well: .93; --hover: .95;                                /* less light in a well, and under the pointer */
  --amb-albedo: var(--page);
  --background: var(--amb-lit); --sidebar: var(--amb-lit);
  --card: ${paint("--plate")}; --popover: var(--card);
  --muted-foreground: oklch(.49 0 0);
}
.dark {
  --amb-key-light-intensity: .95; --amb-fill-light-intensity: .55;
  --page: oklch(.2 .004 265); --plate: oklch(.26 .004 265);
  --well: .6; --hover: 1.25;
  --muted-foreground: oklch(.74 0 0);
}

/* ---- the parts, and their heights in px ---- */
${is(PANEL, FLOAT, DIALOG)} { --amb-albedo: var(--plate); --amb-ground: var(--page); --amb-thickness: 2; --amb-fillet-width: .6; background-image: none; }
${is(FLOAT)} { --amb-elevation: 5; --amb-bounce: 0; }
${is(DIALOG)} { --amb-elevation: 16; --amb-bounce: 0; }
${is(TIP)} { --amb-albedo: var(--foreground); --amb-thickness: 1; --amb-elevation: 5; --amb-bounce: 0; }
${is(PAGE)} { --amb-thickness: 1.5; --amb-fillet-width: .6; }

${is(KEY, TOGGLE)} { --amb-albedo: var(--plate); --amb-thickness: 1.8; --amb-fillet-width: .6; border-color: transparent; background-clip: border-box; transition: none; }
${is(KEY)}.bg-primary { --amb-albedo: var(--primary); }
${is(KEY, TOGGLE)}:hover { --amb-shade: var(--hover); }
${is(KEY)}:active { --amb-thickness: .4; }
${is(TOGGLE)}:is([data-pressed], [data-state=on]) { --amb-thickness: -1.2; --amb-shade: var(--well); }

${is(FIELD, TABS)} { --amb-thickness: -1.2; --amb-shade: var(--well); }   /* a field keeps its border: a well alone has no edge on the side away from the lamp */
${is(TABS)} { border-color: transparent; }
${is(FIELD)}.border-transparent:not(:hover, :focus-visible) { --amb-thickness: 0; background-color: transparent; }
[data-slot=input-group] [data-slot=input] { --amb-thickness: 0; background-color: transparent; }
${is(TAB)} { --amb-albedo: var(--plate); --amb-thickness: 1.5; --amb-fillet-width: .6; --amb-shade: 1; border-color: transparent; }
${is(BOX)} { --amb-albedo: var(--plate); --amb-thickness: -.6; border-color: color-mix(in oklab, var(--foreground) 32%, transparent); }
${is(BOX)}${ON} { --amb-albedo: var(--primary); }
${is(TRACK)} { --amb-albedo: var(--page); --amb-shade: .7; --amb-thickness: -1.5; border-color: transparent; }
.dark ${is(TRACK)} { --amb-shade: .5; }
[data-slot=switch]${ON} { --amb-albedo: var(--primary); --amb-shade: 1; }
[data-slot=progress]:has([data-slot=progress-track]) { --amb-thickness: 0; background-color: transparent; }
${is(THUMB)} { --amb-albedo: oklch(.97 0 0); --amb-ground: var(--page); --amb-shade: 1; --amb-thickness: 1.8; --amb-fillet-width: .6; border-color: transparent; }
.dark [data-slot=switch]${ON} [data-slot=switch-thumb] { --amb-albedo: var(--page); }

/* In the dark a shadow in a well cannot be seen, so its rim is drawn. */
.dark ${is(FIELD)}:not(.border-transparent) { border-color: oklch(1 0 0 / 17%); }
.dark ${is(TABS, TRACK)}:not(:has([data-slot=progress-track])) { outline: 1px solid oklch(1 0 0 / 18%); outline-offset: -1px; }

/* A ring drawn as a shadow would take the place of the part's light. */
${is(KEY, TOGGLE, FIELD, BOX, THUMB, slot("switch", "tabs-trigger"))}:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px; }
${is(FIELD, BOX, slot("switch"))}[aria-invalid=true] { outline: 2px solid var(--destructive); }
`;

const mark = "/* ==== YOURS: the light and the sizes. Kept when this file is written again. ==== */";
const old = existsSync(out) ? readFileSync(out, "utf8").split(mark)[1] : undefined;
writeFileSync(out, `/* Written by shadcn-theme.mjs from @ambientcss/css. Edit below "YOURS" only. */\n${css.trim()}\n\n${mark}${old ?? yours}`);
console.log(`${out}: ${old ? "library part renewed, yours kept" : `written. Import it after your stylesheet:  import "./${out.split("/").pop()}"`}`);
