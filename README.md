# Ambient CSS

**Physically based light for CSS.** Place one lamp, and every shadow, edge and highlight on the page follows from it. No more hand-tuned `shadow-sm`, `shadow-md`, `shadow-lg`.

```bash
npm install @ambientcss/css
```

[Live demo](https://ambientcss.com/) &nbsp;&bull;&nbsp; [Documentation](https://kikkupico.github.io/ambientcss/) &nbsp;&bull;&nbsp; [Kits](#kits) &nbsp;&bull;&nbsp; [Use it with an AI agent](#with-an-ai-agent)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./ambientcss-night.gif">
  <img src="./ambientcss-day.gif" alt="An instrument console ray traced in Blender turns to face the viewer, then a wipe reveals the same console drawn by Ambient CSS, being played">
</picture>

<sub>The same console, twice: ray traced in Blender ([`ambient3d`](./ambient3d)) on one side of the wipe, live HTML under `@ambientcss/css` on the other. Blender builds its model from the sizes, heights, colours and lamp measured off the web page. Made by [`tools/hero-film`](./tools/hero-film).</sub>

---

## How it works

Parts have a **height in px**, not a shadow. The light is set once, and shared:

```html
<div class="amb-scene" style="padding: 40px; --amb-albedo: #3f434f; --amb-light-x: -.4; --amb-light-distance: .3">
  <button class="ambient amb-surface amb-fillet"
          style="--amb-thickness: 6; border: 0; border-radius: 10px; padding: 12px 20px; color: var(--amb-label)">
    Play
  </button>
</div>
```

- **One lamp.** Move it, and every part answers. Dim it, and you have a dark mode.
- **Real heights.** `--amb-thickness: 6` stands 6px off the panel, `-4` is sunk 4px into it, `--amb-elevation: 24` floats.
- **Real materials.** Paint of any colour, gloss, frosted glass, brushed and spun metal, rubber.
- **Only CSS.** It is all `box-shadow` and gradients in one stylesheet of 10 kB, with no JavaScript.

### How accurate is it?

Every rule is fitted to renders of the same shapes in Blender. On top of that, 32 pictures of whole layouts (cards
with controls, keys in a tray, gloss, glass, metal) are [compared with Blender on every change](./tools/truth). They
differ by about 3 levels in 255 on average. The same page tells you where it is weakest.

---

## Installation

Start with the stylesheet. Add the React components or the ray traced mode if you want them.

### CSS

```bash
npm install @ambientcss/css
```

```js
import "@ambientcss/css/ambient.css";
```

```html
<div class="amb-scene" style="padding: 40px">
  <div class="ambient amb-surface amb-fillet amb-rounded-lg" style="--amb-thickness: 6">Card</div>
</div>
```

### React components

```bash
npm install @ambientcss/components @ambientcss/css
```

```tsx
import { AmbientProvider, AmbientButton, AmbientKnob } from "@ambientcss/components";
import "@ambientcss/css/ambient.css";
import "@ambientcss/components/styles.css";

function App() {
  return (
    <AmbientProvider theme={{ lightX: -0.4, lightY: -1, lightDistance: 0.4 }} style={{ padding: 40 }}>
      <AmbientButton>Press</AmbientButton>
      <AmbientKnob label="Gain" defaultValue={50} />
    </AmbientProvider>
  );
}
```

### Tailwind and shadcn/ui

In Tailwind 4, import it into the components layer, so that utilities can set sizes:

```css
@import "tailwindcss";
@import "@ambientcss/css/ambient.css" layer(components);
```

```html
<div class="ambient amb-surface amb-fillet rounded-xl p-4 [--amb-thickness:6]">Card</div>
```

This repository is also a [shadcn registry](https://ui.shadcn.com/docs/registry/github). The first item sets up the
stylesheet and a light and dark lamp, the others are [kits](#kits):

```bash
npx shadcn@latest add kikkupico/ambientcss/ambient
```

### Your design system

One more stylesheet can light a design system you already use, without editing a component. See
[daisyUI and Radix Themes, before and after](https://ambientcss.com/compare/), and
[how to do it](https://kikkupico.github.io/ambientcss/guide/design-systems).

### With an AI agent

Two skills teach Claude Code, Cursor, Codex and others to use it properly: `ambient-lighting` lights an app or design
system you already have, and `ambient-kits` builds control panels and new kits.

```bash
npx skills add kikkupico/ambientcss
```

Then ask: *"Light this app with Ambient CSS"*, or *"Build a drum machine with the arcade kit"*. In Claude Code you can
also install them as a plugin:

```
/plugin install ambientcss --marketplace kikkupico/ambientcss
```

They come with the npm packages too, for `npx skills sync`.

### Ray traced mode (experimental)

```bash
npm install @ambientcss/css @ambientcss/traced
```

```tsx
import "@ambientcss/css/ambient.css";
import "@ambientcss/traced/traced.css";
import { AmbientTraced } from "@ambientcss/traced/react";

<AmbientTraced>…your lit UI…</AmbientTraced>
```

It draws the same HTML with a path tracer, and needs WebGPU. Without it, the page stays
in CSS. More in its [README](./packages/ambient-traced).

### Without a build step

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@ambientcss/css@4/dist/ambient.css" />
```

### Size and speed

<!-- modes: written by `pnpm speed` -->
| | CSS | Ray traced |
|---|---:|---:|
| Download, gzipped | **10.3 kB** | **39.1 kB** |
| First draw | 11 ms | 11 ms, then 0.8 s to trace |
| Turning a knob, each frame | 2 to 4 ms | 4 ms, and the GPU |
| Moving the light, each frame | 10 ms | 17 ms, and the GPU |

Main thread time for the demo's console on one computer (Apple M4, Chrome 159), without
the components' JavaScript in the download. A frame at 60 fps has 16.7 ms.
Drawing counts too: the moving light ran at 45 fps in CSS and
59 fps ray traced, which lowers its resolution to keep up. The knob ran at 60 in both.
<!-- /modes -->

File by file:

<!-- sizes: written by `pnpm sizes` -->
| File | What it is | Minified | Gzipped |
|---|---|---:|---:|
| `@ambientcss/css/ambient.css` | Every class | 94.9 kB | **10.3 kB** |
| `@ambientcss/components` | Every React control | 25.6 kB | **8.2 kB** |
| `@ambientcss/components/styles.css` | Their styles | 13.8 kB | **2.8 kB** |
| `@ambientcss/components/field.css` | The optional Field kit | 7.6 kB | **1.9 kB** |
| `@ambientcss/traced` | The optional ray traced mode | 68.0 kB | **26.1 kB** |
| `@ambientcss/traced/traced.css` | Its styles | 8.8 kB | **2.6 kB** |
<!-- /sizes -->

React itself is not counted. Controls you don't import are left out of your bundle.

---

## Kits

A kit gives every knob, fader, switch, button and key bank another look. Two are in the package. The others are two
files each, to copy into your app and change:

| Kit | | |
|---|---|---|
| Plugin | Quiet caps in the panel's own paint | included |
| Field | Small moulded hardware | included |
| Arcade | Glossy buttons, a steel spinner, a ball-top lever | `npx shadcn@latest add kikkupico/ambientcss/arcade-kit` |
| Receiver | A 1970s hi-fi | `npx shadcn@latest add kikkupico/ambientcss/receiver-kit` |
| Halo | A stage controller, with LEDs | `npx shadcn@latest add kikkupico/ambientcss/halo-kit` |
| Line | Outlines, to start your own from | `npx shadcn@latest add kikkupico/ambientcss/line-kit` |

[Try them all](https://kikkupico.github.io/ambientcss/kit-builder) under Ready-made kits, or [get them without shadcn](https://kikkupico.github.io/ambientcss/ambient-components/kits/#kits-to-download).

---

## Composing Controls

Each component is a **preset**: a mechanism that owns the kinematics, the value
and the ARIA, paired with a set of parts that own the paint. Reach past the
preset and the mechanism will wear whatever you draw:

```tsx
<AmbientRotary
  value={gain} onChange={setGain}
  travel={240} input="drag"
  parts={{ base: <PluginCap className="amb-surface-convex" />, actuator: <MyPointer /> }}
/>
```

The control publishes `--ambx-percent`, `--ambx-angle` and `--ambx-size` on its
own root, so a part can be pure CSS. See
[Composing controls](https://kikkupico.github.io/ambientcss/ambient-components/composing).

---

## Monorepo Packages & Modules

| Package | Path | Description |
|---|---|---|
| [`@ambientcss/css`](./packages/ambient-css) | [`packages/ambient-css`](./packages/ambient-css) | Pure CSS lighting framework — zero dependencies, works with any framework or plain HTML |
| [`@ambientcss/components`](./packages/ambient-components) | [`packages/ambient-components`](./packages/ambient-components) | Tactile React component library — composable control mechanisms, ready-made controls and kits to restyle them |
| [`@ambientcss/traced`](./packages/ambient-traced) _(experimental)_ | [`packages/ambient-traced`](./packages/ambient-traced) | Ray traced mode: a WebGPU path tracer that renders an Ambient CSS scene underneath the live DOM |
| [`ambient3d`](./ambient3d) | [`ambient3d`](./ambient3d) | Parametric Blender 3D component kit & ground-truth raytracing calibration engine |
| `docs` | [`apps/docs`](./apps/docs) | Interactive Docusaurus documentation website & live code playground |
| `demo` | [`apps/demo`](./apps/demo) | The demo at ambientcss.com: an instrument console, live and on film |

---

## The classes

| | |
|---|---|
| Light | `amb-scene`, a panel with a lamp over it. `amb-scope`, a lamp only. `--amb-light-x`, `-y`, `-distance`, `--amb-key-light-intensity`, `--amb-fill-light-intensity`, `--amb-light-hue`, `-saturation` |
| Shape | `ambient` with `amb-surface`, `amb-surface-convex` or `amb-surface-concave`. `--amb-thickness`, `--amb-elevation`, `--amb-curve` |
| Edge | `amb-fillet`, `amb-chamfer`, and `amb-edge-satin` or `amb-edge-cut` for bare metal |
| Material | `amb-mat-shiny`, `amb-mat-glass`, `amb-mat-brushed`, `amb-mat-brushed-round`, `amb-mat-blasted` |
| Paint | `--amb-albedo`, any CSS colour, and `--amb-shade` |
| Lamps | `amb-self-lit`, `amb-glow`, `amb-emit-*` |

More in [Scenes](https://kikkupico.github.io/ambientcss/ambient-css/scene) and [Classes](https://kikkupico.github.io/ambientcss/ambient-css/classes).

---

## Starter Examples

Check out the [`examples/`](./examples) directory for ready-to-run starters:

- **CSS & HTML:** [`css-basic`](./examples/css-basic), [`css-purecss`](./examples/css-purecss), [`css-tailwind`](./examples/css-tailwind)
- **React:** [`react-ambientcss`](./examples/react-ambientcss), [`react-basic`](./examples/react-basic), [`react-bootstrap`](./examples/react-bootstrap), [`react-tailwind`](./examples/react-tailwind)

---

## Development & Contributing

```bash
# Clone repository
git clone https://github.com/kikkupico/ambientcss.git
cd ambientcss

# Install workspace dependencies
pnpm install

# Build all packages
pnpm build

# Typecheck workspace
pnpm typecheck

# Start demo app
pnpm --filter demo dev

# Start documentation site
pnpm docs:dev

# Run release checks
pnpm release:check
```

See [RELEASING.md](./RELEASING.md) for publishing workflows and changeset instructions.

---

## License

[MIT](./LICENSE)

