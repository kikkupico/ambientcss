# Ambient CSS

**A physics-based lighting system for CSS.** Define a light source, and every shadow, highlight, and surface gradient follows from it — no more hand-tuned `shadow-sm` / `shadow-md` / `shadow-lg`.

[Live Demo](https://ambientcss.com/) &nbsp;&bull;&nbsp; [Documentation](https://kikkupico.github.io/ambientcss/) &nbsp;&bull;&nbsp; [npm (@ambientcss/css)](https://www.npmjs.com/package/@ambientcss/css) &nbsp;&bull;&nbsp; [npm (@ambientcss/components)](https://www.npmjs.com/package/@ambientcss/components)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./ambientcss-night.gif">
  <img src="./ambientcss-day.gif" alt="An instrument console ray traced in Blender turns to face the viewer, then a wipe reveals the same console drawn by Ambient CSS, being played">
</picture>

<sub>The same console, twice: ray traced in Blender ([`ambient3d`](./ambient3d)) on one side of the wipe, live HTML under `@ambientcss/css` on the other. Blender builds its model from the sizes, heights, colours and lamp measured off the web page. Made by [`tools/hero-film`](./tools/hero-film).</sub>

---

## Why?

Traditional CSS shadow scales are decorative — a card with `shadow-lg` next to a button with `shadow-sm` doesn't imply a shared physical scene. They're just two unrelated blur values coexisting on the same page.

Ambient CSS starts from physical lighting principles. You describe a lighting environment — light direction, key/fill intensity, hue, and elevation — and all shadows, edge highlights, and surface gradients follow deterministically. Change the light vector on a container, and *every child element updates consistently*.

## How It Works

The engine models UI surfaces as physical materials under a two-light system (key light + fill light). Every element reads shared CSS custom properties and generates a 5-layer composite `box-shadow`:

1. **Drop shadow** — directional umbra & penumbra scaled by physical elevation
2. **Fillet highlight** — specular inner edge highlight facing the light source
3. **Fillet shadow** — soft inner shadow on the opposite edge
4. **Chamfer highlight** — wide, beveled inner glow along lit facets
5. **Chamfer shadow** — dark bevel shadow on shadowed edges

Each element combines five core material concerns:

```
Structure ─── ambient               (enables lighting calculations)
Surface ───── flat / concave / convex (background lighting gradient)
Edge ──────── chamfer / fillet / groove (beveled & rounded edge cuts)
Material ──── matte / shiny / glass  (specular reflection & translucency)
Depth ──────── elevation 0–3          (drop shadow height)
```

Lighting behavior is physically grounded and calibrated against raytraced 3D reference models built with Blender ([`ambient3d`](./ambient3d)).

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
<!-- Set up light environment on any parent -->
<div class="amb-light-tl">
  <button class="ambient amb-surface amb-chamfer amb-elevation-1 amb-rounded">
    Click me
  </button>
</div>
```

### React components

```bash
npm install @ambientcss/components @ambientcss/css
```

```tsx
import { AmbientProvider, AmbientButton, AmbientKnob, AmbientPanel } from "@ambientcss/components";
import "@ambientcss/css/ambient.css";
import "@ambientcss/components/styles.css";

function App() {
  return (
    <AmbientProvider theme={{ lightX: -1, lightY: -1, keyLight: 0.9, fillLight: 0.7 }}>
      <AmbientPanel>
        <AmbientButton>Press</AmbientButton>
        <AmbientKnob label="Gain" defaultValue={50} />
      </AmbientPanel>
    </AmbientProvider>
  );
}
```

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
| Download, gzipped | **9.8 kB** | **38.3 kB** |
| First draw | 11 ms | 11 ms, then 0.8 s to trace |
| Turning a knob, each frame | 2 to 4 ms | 4 ms, and the GPU |
| Moving the light, each frame | 10 ms | 17 ms, and the GPU |

Main thread time for the demo's console on one computer (Apple M4, Chrome 159), without
the components' JavaScript in the download. A frame at 60 fps has 16.7 ms.
Drawing counts too: the moving light ran at 46 fps in CSS and
60 fps ray traced, which lowers its resolution to keep up. The knob ran at 60 in both.
<!-- /modes -->

File by file:

<!-- sizes: written by `pnpm sizes` -->
| File | What it is | Minified | Gzipped |
|---|---|---:|---:|
| `@ambientcss/css/ambient.css` | Every class | 91.0 kB | **9.8 kB** |
| `@ambientcss/components` | Every React control | 25.6 kB | **8.2 kB** |
| `@ambientcss/components/styles.css` | Their styles | 13.5 kB | **2.8 kB** |
| `@ambientcss/components/field.css` | The optional Field kit | 7.6 kB | **1.9 kB** |
| `@ambientcss/traced` | The optional ray traced mode | 67.5 kB | **25.9 kB** |
| `@ambientcss/traced/traced.css` | Its styles | 8.8 kB | **2.6 kB** |
<!-- /sizes -->

React itself is not counted. Controls you don't import are left out of your bundle.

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

## CSS API Overview

### Light Direction & Environment

Set on any ancestor element, inherited by all descendants:

`.amb-light-tl` `.amb-light-tr` `.amb-light-bl` `.amb-light-br` `.amb-light-top` `.amb-light-bottom` `.amb-light-left` `.amb-light-right`

Custom CSS variables for granular light manipulation:

```css
.my-scene {
  --amb-light-x: -0.7;               /* Horizontal (-1 left, 1 right) */
  --amb-light-y: -0.8;               /* Vertical (-1 top, 1 bottom) */
  --amb-key-light-intensity: 0.9;    /* Primary directional light (0..1) */
  --amb-fill-light-intensity: 0.6;   /* Ambient fill light (0..1) */
  --amb-light-hue: 234;              /* Light hue (0..360) */
  --amb-light-saturation: 15%;       /* Light saturation */
}
```

### Surfaces & Gradients

`.amb-surface` `.amb-surface-concave` `.amb-surface-concave-h` `.amb-surface-convex`

A surface is its **material** under the scene's light, not a fixed colour, so
one class covers every hue and shade:

```css
.my-panel {
  --amb-albedo: crimson;   /* the colour under full illumination */
  --amb-shade: 1;          /* multiplier on that reflectance */
}
```

`--amb-albedo` takes any CSS colour and both variables inherit, so a panel
colours everything inside it: grooves, dishes and the controls of the components
package. Dim the key light and a crimson
panel darkens like crimson; give the lamp a hue and it takes the cast.

The former `.amb-surface-darker`, `-darkest`, `-lighter` and `-lightest`
classes were five fixed albedos of this one law; the equivalent shades are
`0.38`, `0.07`, `1.11` and `1.16`.

### Edge Cuts & Treatments

`.amb-chamfer` `.amb-chamfer-2` `.amb-fillet` `.amb-fillet-2` `.amb-groove`

### Materials & Finishes

`.amb-mat-matte` `.amb-mat-shiny` `.amb-mat-glass` `.amb-mat-brushed`
`.amb-mat-brushed-round` `.amb-mat-blasted`

`.amb-mat-brushed` and `.amb-mat-brushed-round` are aluminium, brushed across the
page or spun about the element's centre (put that one on round faces). Metal shows
the lamp, so both are bright where the light crosses the grain and dark where it
runs along it. `.amb-mat-blasted` is rubber. All three carry a fitted
micro-relief whose bumps stay put while the shading crosses over them; scale it
with `--amb-grain-amount` (default `1`).

### Physical Depth & Elevation

- **Elevation (drop shadow scale):** `.amb-elevation-0` `.amb-elevation-1` `.amb-elevation-2` `.amb-elevation-3`
- **Material Thickness:** `.amb-thickness-0` `.amb-thickness-1` `.amb-thickness-2`

### Emissive Lights & Glow

- **Emissive Indicators:** `.amb-emit-red` `.amb-emit-green` `.amb-emit-amber` `.amb-emit-cyan` `.amb-emit-blue` `.amb-emit-white`
- **Bloom / Glow Effect:** `.amb-glow`

### Shape Utilities

`.amb-rounded` `.amb-rounded-md` `.amb-rounded-lg` `.amb-rounded-xl` `.amb-rounded-full`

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

