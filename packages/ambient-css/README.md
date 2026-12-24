# @ambientcss/css

Physically based light for CSS. Place one lamp, and every shadow, edge and highlight follows from it.
One stylesheet of 10 kB gzipped, no JavaScript. [Demo](https://ambientcss.com/) ·
[Docs](https://kikkupico.github.io/ambientcss/)

```bash
npm install @ambientcss/css
```

```css
@import "@ambientcss/css/ambient.css";
/* Tailwind 4: @import "@ambientcss/css/ambient.css" layer(components); */
```

```html
<div class="amb-scene" style="padding: 40px; --amb-albedo: #3f434f; --amb-light-distance: 0">
  <div class="ambient amb-surface amb-fillet" style="--amb-thickness: 6">A raised plate</div>
  <div class="ambient amb-surface" style="--amb-thickness: -4">A sunken one</div>
</div>
```

- `--amb-thickness` and `--amb-elevation` are heights in px. Negative thickness is a recess.
- `--amb-albedo` is the paint, any CSS colour.
- Materials: gloss, frosted glass, brushed and spun metal, rubber.

Every rule is fitted to Blender renders, and whole layouts are
[compared with Blender](https://github.com/kikkupico/ambientcss/tree/master/tools/truth) on every change.

**With an AI agent:** `npx skills add kikkupico/ambientcss`, then ask it to light your app. The skill is in this package too.

React knobs, faders and switches are in [`@ambientcss/components`](https://www.npmjs.com/package/@ambientcss/components).
