# Light a design system without editing it

For a library with class names or attributes of its own: daisyUI, Radix Themes, Bootstrap, an in-house system. The result
is one stylesheet, loaded last. HTML, sizes and colours stay the same. Finished examples, to copy from:
[daisyUI](https://github.com/kikkupico/ambientcss/tree/master/apps/demo/compare/daisyui) and
[Radix Themes](https://github.com/kikkupico/ambientcss/tree/master/apps/demo/compare/radix), live at
<https://ambientcss.com/compare/>.

It pays most where the system already paints depth on (daisyUI's `--depth`, Radix's `classic`) and the theme is dark. On
a flat, pale system it is a change of style: say so before starting.

## 1. Find the parts

Open a page with every component in use, and list for each one the element, `::before` and `::after` that has a
background, a border or a `box-shadow`. The visible part is often a pseudo-element. Sort them: things that stand up,
wells, and things to leave flat (text, badges, tables, icons).

## 2. Write the stylesheet

`scripts/light.mjs` in this skill makes the selectors of the system stand in for Ambient's classes:

```js
import { readFileSync, writeFileSync } from "node:fs";
import { light } from "./light.mjs";

writeFileSync("ambient-theme.css", light({
  ambient: readFileSync("node_modules/@ambientcss/css/src/ambient.css", "utf8"),
  raised: [".card", ".btn"],
  curved: [".btn"],                      // of the raised, those that bulge: set --amb-curve
  sunk: [".input", ".slider-track"],
  scene: "body",                         // the page's own element with the background
  scope: [".portal"],                    // where menus and dialogs are drawn, if outside the scene
  drawn: [                               // pseudo-elements, and round knobs
    { on: ".toggle::before", shape: "dome", css: "--amb-albedo: match(currentColor); --amb-thickness: 3;" },
  ],
  theme: `
    :root {
      --amb-light-x: -.55; --amb-light-y: -.85; --amb-light-distance: .7; --amb-light-saturation: 0%;
      --amb-key-light-intensity: .72; --amb-fill-light-intensity: .15;      /* for a dark theme */
    }
    body  { --amb-albedo: match(var(--page-color)); }
    .card { --amb-albedo: match(var(--card-color)); --amb-ground: match(var(--page-color)); --amb-thickness: 7; }
    .card > * { --amb-ground: match(var(--card-color)); }
    .btn  { --amb-albedo: match(var(--button-color)); --amb-thickness: 3.5; --amb-curve: .14; }
    .btn:active { --amb-thickness: .8; }
    .input, .slider-track { --amb-albedo: match(var(--page-color)); --amb-thickness: -2.5; }   /* .input keeps its border */
  `,
}));
```

`match(<colour>)` is the paint that comes out as that colour on a flat face under this lamp. Without it, light turns a
theme's near-blacks grey and its bright colours dull. Use it on the element that has the light: on `body` for the page, not on `:root`.

Heights that work in a dark theme, in px: card 7 to 8, button 3.5 to 4, thumb 3 to 4, chosen tab 2 to 2.5, field and
track -2 to -2.5, checkbox -2, menu 2 with `--amb-elevation: 10`.

## 3. What goes wrong

- **The painted light is still there.** Remove the old gradients, borders and highlight pseudo-elements. Keep a
  border's width and make it transparent, or sizes change. **Not on fields**: see the next point.
- **A field without its border.** A well's shadow marks the sides near the lamp and leaves the others with almost no
  edge (1.06:1 on a pale page, where the border had 3:1). Let fields keep the border's colour. The well is drawn inside it.
- **The page's own element.** With `scene: "body"`, give `body` no margin and `min-height: 100vh`: the fade ends where
  the element does.
- **Vendor pseudo-elements** (`::-webkit-slider-thumb`, `::-moz-range-thumb`) need a rule each. In one list, a browser
  that doesn't know one drops them all.
- **A `box-shadow` that isn't light.** daisyUI fills a range with a huge shadow of its thumb. Keep it, last in the
  list: `edit` in `drawn` changes the written rules.
- **Parts that turn.** Light the parent that stays still. On an element with `rotate()`, the light turns too.
- **An empty checkbox in the dark** can't be seen by its shadow. Draw its rim, 1px.
- **Cascade layers** (Tailwind 4, daisyUI 5): leave the stylesheet out of any layer, and it wins.
- **Focus rings** must be outlines.
- **A part the system draws well** may gain little. Radix's `classic` buttons are one. Say so.

## 4. Check it

- The box of every element is the same in both versions: compare `getBoundingClientRect()` over `main *`.
- Sample the page, a card and a main button in both screenshots. Flat faces should be within a few points of 255.
- Look at both, one over the other, with a menu open, a key pressed, a box empty and a field focused.
- Look once more in high contrast mode (`forcedColors: "active"` in Playwright's `emulateMedia`). Lit parts get an
  outline there. What you draw yourself on a pseudo-element, outside `drawn`, needs its own.
- Moving the lamp restyles every lit part. It is fine now and then, not on each scroll or pointer move on a phone.
