# @ambientcss/extreme

**Experimental and unpublished.** A WebGPU path tracer for Ambient CSS. It reads
the page you already have (boxes, radii, `--amb-*` variables) as a 3D scene and
renders it on a canvas *underneath* the live DOM. Text, layout, focus, input
and ARIA stay ordinary HTML. Without WebGPU, the CSS simply stays.

Try it: `pnpm --filter demo dev`, then open `/extreme`.

## Use

```tsx
import "@ambientcss/css/ambient.css";
import "@ambientcss/extreme/extreme.css";
import { AmbientExtreme } from "@ambientcss/extreme/react";

<AmbientExtreme enabled={extreme}>…your lit UI…</AmbientExtreme>
```

```ts
import { mountExtreme } from "@ambientcss/extreme";

const extreme = mountExtreme(document.querySelector("#panel"));
if (await extreme.prepare()) extreme.enable(); // false: no WebGPU
```

## What it adds over the CSS

- Soft shadows from the area light the `ambient3d` rig uses, cast onto whatever
  is really there, including other controls and groove floors
- One bounce of indirect light, so colour bleeds between neighbours
- Lamps that light their surroundings. `--amb-lume` becomes a lamp by itself in
  a dark scene, because its tone is brighter than any reflector could be
- Microfacet materials: anisotropic brushed and spun metal, clearcoat lacquer,
  blasted grain, and frosted glass that refracts what is beneath it
- Lens bloom, and real highlight headroom on HDR displays

Flat, open surfaces are normalised to land on the tone `--amb-lit` paints.

## Cost

Samples accumulate while nothing changes and the GPU goes idle once they
converge. A change re-traces only the tiles it can reach; a light change
re-traces everything. Resolution drops on a GPU that cannot keep up.

## Authoring

Set these on your own parts. They do nothing when extreme mode is off.

| Property | Meaning |
|---|---|
| `--ambe-emit` | Emission, in multiples of paper white, tinted by the background colour |
| `--ambe-metal`, `--ambe-rough`, `--ambe-clear` | Metalness, roughness, clearcoat (0 to 1) |
| `--ambe-aniso`, `--ambe-spun`, `--ambe-grain` | Highlight stretch, circular grain, relief depth |
| `--ambe-wave`, `--ambe-lift` | Unevenness of a grained face, brightness of its reflection |
| `--ambe-dish-x`, `--ambe-dish-y` | Edge slope of a dished (+) or domed (−) face |
| `--ambe-scatter` | Frost radius of glass, px |
| `--ambe-knurl` | Rib count; the element becomes a knurled ring |

`data-amb-extreme-skip` leaves a subtree to the CSS.

## Known limits

- `position: fixed` and `sticky` subtrees keep their CSS paint. Give such a
  layer its own root.
- Elements painted with a custom gradient or image stay in the DOM, above the canvas.
- Glass frosts other surfaces, not DOM text behind it.
- Corners use one radius per element, and skew and 3D transforms are ignored.
