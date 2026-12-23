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
  <div class="amb-raised amb-edge"
       style="--amb-height: 6; --amb-radius: 12; border-radius: 12px; padding: 24px">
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

Each element can also be lit on its own. Combine these layers:

- `ambient`: enables shadows and highlights.
- One surface class: `amb-surface`, `amb-surface-convex`, or `amb-surface-concave`.
- One edge class: `amb-chamfer` or `amb-fillet`.
- One elevation class: `amb-elevation-0` to `amb-elevation-3`.

```html
<div class="ambient amb-surface amb-chamfer amb-elevation-2 amb-rounded-lg">
  Raised card
</div>
```

For the React components, also import:

```ts
import "@ambientcss/components/styles.css";
```
