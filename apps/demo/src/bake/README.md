# Bake

A UI-only page of the demo app that compiles Ambient CSS down to **one lighting environment**
(or one light/dark pair).

You pick:

- **An environment.** There are six presets, each a pair: the same room and light direction, by day and
  after dark. You can also set a custom light: direction, key, fill, hue, saturation, lume hue and
  surface colour.
- **A mode.** Light, dark, or both. With both, the dark half switches either on the OS setting
  (`@media (prefers-color-scheme: dark)`) or on a class on an ancestor (`:where(.dark) .ambk-…`).
- **A list of recipes.** A recipe is a named combination of ambient features: surface, edge, thickness,
  elevation, material, glow, and `:hover`/`:active` elevation. A recipe can also ask for **elevation /
  thickness siblings** (`.ambk-card-e2`, `.ambk-button-t2`, `.ambk-card-e2-t1`).

- **Basic classes** (CSS target only). Bare shadows for elements you style yourself:
  `.ambk-elevation-{0–3}` and `.ambk-thickness-{0–2}`, with no fill. Unlike recipes, these combine:
  every chosen elevation × thickness pair is also baked as a compound rule
  (`.ambk-elevation-2.ambk-thickness-1`), which outranks the single classes. So
  `class="ambk-elevation-2 ambk-thickness-1"` gets the shadow ambient.css would give that pair.

Each recipe and each sibling becomes one self-contained class of plain literal CSS, with no custom
properties, `calc()`, `color-mix()` or relative colours. You paste the output into any app, or hand it to an
AI agent together with the generated "Notes for AI agents".

The siblings are separate classes, not modifiers, because `box-shadow` can't be layered from two
classes. Swap `ambk-card` for `ambk-card-e2`; don't add both.

Dark presets follow ambient's Night convention: the key drops to about 0.3, which flips the label colour
and turns on the lume. They also lower the albedo, because dimming the lights alone never gets darker
than about `#33375e`. A dark UI is a dark material under dim light.

## Two targets

Bake opens with a choice. Links that carry settings skip it, and the header switches between the two.

- **CSS only.** The recipes above, as a stylesheet.
- **React + CSS.** The successor to the docs site's (now deprecated) Kit Builder. It generates
  `ambk-ui.tsx` and `ambk.css` for the chosen components: Panel, Card, Button, Switch, Segmented, Knob,
  Slider, Field and LED. Each component is built from fixed lit *parts* (`ui/catalog.ts`), and each part is
  an ordinary recipe. Lighting is either:
  - **Baked.** The parts are baked and verified like any recipe, and React is the only dependency.
  - **Dynamic.** The parts are written as live ambient.css classes. The environment becomes `:root`
    variables, `:hover`/`:active` become `--amb-elevation` changes, and `setLight()` re-lights the page at
    runtime. This needs `@ambientcss/css`.

  Knobs and sliders never rotate or stretch a lit part. The dial and track stay put, and only an unlit
  pointer, fill or thumb moves, so baking them is exact.

  `ui/kit.tsx` and `ui/kit.css` are the single source. The demo typechecks them, the preview renders them
  live in an iframe, and `ui/emit.ts` cuts the chosen components out of them by `#region` and writes the
  class map `C` for the chosen lighting. So the preview and the download can't disagree.

The default class prefix is `ambk`.

## How it works

Bake does not re-implement the lighting model. `engine.ts` loads the real `@ambientcss/css` source into a
hidden iframe and sets each light on that iframe's `:root`. It puts each recipe's ambient classes on a probe
element, at every elevation the recipe's states use, and reads `getComputedStyle` for the element and its
`::before`/`::after`. Then it:

1. keeps only what differs from an unstyled element,
2. normalises colours to hex and rounds numbers,
3. drops no-op shadow and gradient layers. Shadow layers are pruned *jointly* across states and modes, so
   the lists stay index-aligned and transitions interpolate.
4. prints compact shorthands and merges identical rule bodies (never `:hover`/`:active` ones, whose order
   matters).

**The dark layer** comes after every light rule, at the same specificity: inside the media query, or behind
a zero-specificity `:where(.dark)`. So it has to restate whatever the cascade would otherwise get wrong.
For example, a light `.x:hover` (0,2,0) outranks a dark `.x` (0,1,0), so the dark `:hover` has to override
the light `:hover` too. `overRules` works this out for each key, from the rules already emitted.

**Self-check.** The output is loaded on its own, with no ambient.css, into a second iframe and re-measured.
That covers every class, base state, `:hover`, `:active` and `:hover:active` (through stand-in classes), in
each mode (with the media query forced on or off, or the class set). The badge above the preview reports
any computed-style difference from the original.

## For agents: `/baked/`

`scripts/prebake.mjs` runs this page headless (Playwright), using its localhost-only `window.__bake`
handle, and writes these files to `public/baked/`:

- `{preset}.css`: both modes, switching on the OS setting.
- `{preset}-light.css` and `{preset}-dark.css`.
- `{preset}.md`: the agent notes.
- `manifest.json` and `llms.txt`.

Each file covers the `LIBRARY` recipes (prefix `ambk`), which are every template plus `card-e0/e2/e3`,
and the basic classes `elevation-1…3` × `thickness-1…2`. Every file is
verified, and a mismatch fails the script. The output is committed, so the site serves it statically at
`https://ambientcss.com/baked/`.

```sh
pnpm --filter demo prebake            # regenerate public/baked/
pnpm --filter demo prebake -- --preset golden --mode both --dark class:dark \
  --recipes card@e2@e3,button@t2,well --basics e123t12 --minify --out golden.css   # one custom bake
```

Re-run it whenever ambient.css changes.

It is served by the demo app at `/bake` (`src/main.tsx` routes by pathname). Run `pnpm --filter demo dev`
and open http://localhost:5173/bake. The state lives in the URL hash, so you can share a configuration as a
link.
