---
title: Concept
---

import { ConceptScene } from "@site/src/components/ConceptScene";

## Motivation

People understand light intuitively. You can tell when something is raised off a surface, when it's recessed into one, when it's caught by a strong directional beam versus sitting in soft ambient glow. This is not learned design language — it's just how vision works. Shadows tell you where objects sit in space because your brain already knows where light comes from.

CSS design systems don't use any of this. They define shadows as a fixed scale — `shadow-sm`, `shadow-md`, `shadow-lg` — where the names are t-shirt sizes and the values are hand-tuned blur radii that looked reasonable to whoever picked them. There's no light source behind the numbers. A card with `shadow-lg` next to a button with `shadow-sm` doesn't imply a shared physical scene; they're just two unrelated visual effects that happen to coexist on the same page.

This means elevation is decorative rather than spatial. Making a shadow bigger is supposed to suggest "further from the surface," but without a consistent light direction, it just looks heavier. And the model stops at outer shadows entirely — there's no account for how light catches the top edge of a raised button, or how a recessed input should darken on the side facing away from the source. Those details get left to one-off manual styling, if they're addressed at all.

Ambient CSS starts from the other end. Instead of choosing shadow values per component, you describe a lighting environment — where the light is, how strong it is, how far each element sits from the background — and the shadows, highlights, and surface gradients follow from that.

## How it works

<ConceptScene />

The model treats the UI as flat surfaces viewed straight on (orthographic projection) — the scene above, dragged to a front-on angle, is what the CSS is approximating in 2D. There's no perspective distortion; depth comes entirely from lighting and edge treatment, not from anything geometric.

### Light environment

Every element reads from the same CSS custom properties:

| Property | Controls |
|---|---|
| `--amb-light-x`, `--amb-light-y` | Light direction (-1 to 1 on each axis) |
| `--amb-key-light-intensity` | Primary light strength (0 to 1) |
| `--amb-fill-light-intensity` | Secondary light strength (0 to 1) |
| `--amb-light-hue`, `--amb-light-saturation` | Light color |
| `--amb-light-distance` | How near the lamp is, in a [scene](/ambient-css/scene) (0 near to 1 far) |

Since all elements read from the same variables, changing a value updates every element in the scene.

### Two-light system

The model uses two lights:

**Key light** — the dominant source. It produces the strongest highlights and sharpest shadows. It determines where surfaces appear raised or recessed.

**Fill light** — the secondary source. It lifts shadow regions so they don't go fully dark. The key-to-fill ratio controls contrast:

```
key = 0.85, fill = 0.80  →  soft, diffuse
key = 0.90, fill = 0.72  →  balanced
key = 0.95, fill = 0.50  →  high contrast
```

### One lamp over the whole panel

A real lamp doesn't light every part of a panel the same. The end nearest to it is
brighter, and how much brighter depends on how close the lamp is. A
[scene](/ambient-css/scene) does this: put `amb-scene` on the panel and everything
inside shares one lamp.

- **A near lamp** fades quickly across the panel and leaves deep shadows. It looks
  dramatic.
- **A far lamp** lights the panel evenly. It looks calm.

Both come from the same classes. Only `--amb-light-distance` changes.

### What a part is

| Question | Classes |
| --- | --- |
| Does it stand up or go in? | `ambient` with `--amb-thickness`: positive or negative |
| Is its face curved? | `amb-surface-convex`, `amb-surface-concave` |
| What is its edge like? | `amb-chamfer` or `amb-fillet`, plus `amb-edge-satin` or `amb-edge-cut` for bare metal |
| What is it made of? | `--amb-albedo`, or a [material](/ambient-css/classes#materials) |

You say how high a part is, and the shadow follows: its length from the height, its
direction from the lamp, and its darkness from how much room light there is to fill
it in.

### Without a scene

The same classes work on their own, each element lit as if it were alone:

```
┌─────────────┬───────────────────────────────────┐
│ Structure   │ ambient                           │
│ Surface     │ amb-surface / -concave / -convex  │
│ Edge        │ amb-chamfer / amb-fillet          │
│ Depth       │ --amb-thickness, --amb-elevation  │
└─────────────┴───────────────────────────────────┘
```

They read the same light variables. See
[Classes](/ambient-css/classes).
