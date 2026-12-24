---
title: Usage
---

Start by importing the CSS:

```ts
import "@ambientcss/css/ambient.css";
```

## Minimal markup

Put `amb-scene` on the panel, and shapes inside it:

```html
<div class="amb-scene" style="padding: 40px">
  <div class="ambient amb-surface amb-fillet"
       style="--amb-thickness: 6; border-radius: 12px; padding: 24px">
    A raised plate
  </div>
</div>
```

[Scenes](./scene.mdx) covers the light, the shapes and the edges.

## Set the light

```css
.my-panel {
  --amb-light-x: 0;
  --amb-light-y: -1;               /* lamp above */
  --amb-light-distance: 0;         /* near: dramatic */
  --amb-key-light-intensity: 0.95;
  --amb-fill-light-intensity: 0.2;
  --amb-light-saturation: 0%;      /* white light */
  --amb-albedo: #3f434f;           /* the panel's colour */
}
```

## Without a scene

The same classes light an element on its own, as if it were near the lamp. Combine:

- `ambient`: shadows and edges.
- One surface class: `amb-surface`, `amb-surface-convex`, or `amb-surface-concave`.
- One edge class, if it has an edge: `amb-chamfer` or `amb-fillet`.
- Its size: `--amb-thickness` and `--amb-elevation`, in px.

```html
<div class="ambient amb-surface amb-chamfer amb-elevation-2 amb-rounded-lg">
  Raised card
</div>
```

For the React components, also import:

```ts
import "@ambientcss/components/styles.css";
```
