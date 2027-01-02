---
title: Your design system
description: Light daisyUI, Radix Themes or a design system of your own from one stylesheet, without editing a component.
---

Many design systems paint their depth on: a pale line on top of a button, a shadow under it, the same on every page.
Ambient CSS can put a lamp there instead, and leave the rest alone.

**[Compare them, before and after](https://ambientcss.com/compare/)**: daisyUI and Radix Themes, plain and lit, with a
divider to drag. The HTML is the same, every element has the same size and place, and flat faces keep the theme's colour.

## When it is worth it

| The system | What light adds |
| --- | --- |
| Already paints depth on, in a dark theme (daisyUI's `--depth`, Radix's `classic`) | The most. Cards leave the page, knobs are round, a pressed key goes in |
| Quiet and pale (shadcn/ui) | A little: buttons, fields and menus are told apart sooner. [How to](./tailwind-shadcn.md) |
| Flat on purpose | A change of style, not an improvement |

## How it works

You need three things: which parts stand up, which are wells, and what colour each should come out as. A small script,
[`light.mjs`](https://github.com/kikkupico/ambientcss/blob/master/skills/ambient-lighting/scripts/light.mjs), writes one
stylesheet from them. Load it last, outside any cascade layer.

```bash
npm i @ambientcss/css
curl -O https://raw.githubusercontent.com/kikkupico/ambientcss/master/skills/ambient-lighting/scripts/light.mjs
```

```js title="make-theme.mjs"
import { readFileSync, writeFileSync } from "node:fs";
import { light } from "./light.mjs";

writeFileSync("ambient-theme.css", light({
  ambient: readFileSync("node_modules/@ambientcss/css/src/ambient.css", "utf8"),
  raised: [".card", ".btn"],
  sunk: [".input"],
  scene: "body",
  theme: `
    :root {
      --amb-light-x: -.55; --amb-light-y: -.85; --amb-light-distance: .7; --amb-light-saturation: 0%;
      --amb-key-light-intensity: .72; --amb-fill-light-intensity: .15;
    }
    body   { --amb-albedo: match(var(--color-base-300)); }
    .card  { --amb-albedo: match(var(--color-base-100)); --amb-ground: match(var(--color-base-300)); --amb-thickness: 7; }
    .btn   { --amb-albedo: match(var(--btn-color, var(--color-base-200))); --amb-thickness: 3.5; border-color: transparent; }
    .btn:active { --amb-thickness: .8; }
    .input { --amb-albedo: match(var(--color-base-300)); --amb-thickness: -2.5; }
  `,
}));
```

`match()` works out the paint for a colour, so that a flat face comes out as that colour under the lamp.

Cards and buttons lose their borders, because the light draws their edges. **Let text fields keep theirs**: a well's
shadow marks the sides near the lamp, and the others would have almost no edge.

Sliders, switches and menus take a few lines more. The complete files for
[daisyUI](https://github.com/kikkupico/ambientcss/tree/master/apps/demo/compare/daisyui) and
[Radix Themes](https://github.com/kikkupico/ambientcss/tree/master/apps/demo/compare/radix) are good to start from. They
cover the parts on the comparison pages, in the dark theme, not the whole libraries.

## With an AI agent

The `ambient-lighting` [skill](./ai-agents.md) has the method step by step, and what goes wrong:

```bash
npx skills add kikkupico/ambientcss
```

Then ask: "Light our design system with Ambient CSS, and keep its colours."

## What it costs

About 14 kB of CSS, compressed. In our tests the sliders still ran at 60 frames a second with the
processor slowed four times. Moving the lamp restyles every lit part:
fine on a computer, slow on a modest phone.
