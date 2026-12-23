# @ambientcss/traced

**Experimental and unpublished.** A WebGPU path tracer for Ambient CSS. It reads
the page you already have (boxes, radii, `--amb-*` variables) as a 3D scene and
renders it on a canvas *underneath* the live DOM. Text, layout, focus, input
and ARIA stay ordinary HTML. Without WebGPU, the CSS simply stays.

Try it: `pnpm --filter demo dev`, then open `/traced`.

## Use

```tsx
import "@ambientcss/css/ambient.css";
import "@ambientcss/traced/traced.css";
import { AmbientTraced } from "@ambientcss/traced/react";

<AmbientTraced enabled={traced}>…your lit UI…</AmbientTraced>
```

```ts
import { mountTraced } from "@ambientcss/traced";

const traced = mountTraced(document.querySelector("#panel"));
if (await traced.prepare()) traced.enable(); // false: no WebGPU
```

## What it adds over the CSS

- Soft shadows from the area light the `ambient3d` rig uses, cast onto whatever
  is really there, including other controls and groove floors
- One bounce of indirect light, so colour bleeds between neighbours
- Lamps that light their surroundings. `--amb-lume` becomes a lamp by itself in
  a dark scene, because its tone is brighter than any reflector could be
- Microfacet materials: anisotropic brushed and spun metal, blasted grain,
  lacquer that mirrors the lamp itself, so its highlight moves with the light, and frosted glass that refracts what is beneath it
- Lens bloom, and real highlight headroom on HDR displays

Flat, open surfaces are normalised to land on the tone `--amb-lit` paints.
Materials are Blender's, scored against renders in [`fit/`](./fit/README.md).

## Cost

Samples accumulate while nothing changes and the GPU goes idle once they
converge. A change re-traces only the tiles it can reach; a light change
re-traces everything. Resolution drops on a GPU that cannot keep up.

## Authoring

Set these on your own parts. They do nothing when ray traced mode is off.

| Property | Meaning |
|---|---|
| `--ambt-emit` | Emission, in multiples of paper white, tinted by the background colour |
| `--ambt-metal`, `--ambt-rough`, `--ambt-spec` | Metalness, roughness, specular layer (0 to 1), as in Blender's Principled |
| `--ambt-crown` | Curvature the gloss is seen on: 0 is the flat face, 1 mirrors the whole room |
| `--ambt-aniso`, `--ambt-spun`, `--ambt-grain` | Highlight stretch, circular grain, relief depth in mm |
| `--ambt-dish-x`, `--ambt-dish-y` | Edge slope of a dished (+) or domed (−) face |
| `--ambt-scatter` | Frost radius of glass, px |
| `--ambt-knurl` | Rib count; the element becomes a knurled ring |

`data-amb-traced-skip` leaves a subtree to the CSS.

## Known limits

- `position: fixed` and `sticky` subtrees keep their CSS paint. Give such a
  layer its own root.
- Elements painted with a custom gradient or image stay in the DOM, above the canvas.
- Glass frosts other surfaces, not DOM text behind it.
- Corners use one radius per element, and skew and 3D transforms are ignored.
