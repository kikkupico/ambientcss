# Truth

Visual tests of classes *put together*: cards with controls on them, keys in a tray, knobs next to
plates, wells in wells. Each scene is drawn by the CSS and by Blender, and compared.

```bash
pnpm truth                      # score the CSS; fails if a scene got worse
pnpm truth form keys            # only these
pnpm truth --traced             # the ray traced mode (needs WebGPU)
node tools/truth/truth.mjs accept          # store the scores after a change you want
node tools/truth/truth.mjs render keys     # render the truth again (needs Blender)
```

`out/report-css.html` shows every pair and where they differ.

- **`scenes.mjs`**: the scenes, in the public classes, each with the question it asks.
- **`measure.mjs`** reads a drawn page as solids; **`ambient3d/v4/truth.py`** builds and renders
  them. Nothing is described twice, so a scene and its truth can't drift apart.
- **`truth/`**: the renders. The check needs a browser but not Blender.
- **`scores.json`**: how far off each scene is, in levels of 255. `tone` is after a 4px blur: colour,
  light and where shadows fall. `detail` is pixel by pixel.

The single-class sheets the CSS is fitted to are in `ambient3d/v4`. These scenes are not for
fitting: they check that what was fitted alone holds in company.

## Adding a scene

Add it to `scenes.mjs`, then run `render <name>` and `accept <name>`. It has to be something one could build:
a well can't be deeper than the part it is cut in, and the builder says so. Follow the docs, as a
page would: `--amb-bounce: 0` over a dark opening, `amb-tall` for tall parts.

## What it knows is off

- Shadows don't know what they fall on: one that crosses from the panel to a key next to it, or
  into a well, is drawn as if the panel went on.
- Close under a tall part, shadows are too light.
- Shadows of parts away from the middle, under an overhead lamp, should lean outwards.
- Very dark paint in a bright room is a little light.
- Glass is a little bright, blurs a little less than it should and casts too soft a shadow; ray traced, it casts none.
- Brushed metal is too bright with the lamp at an angle to its grain.
