# @ambientcss/css

Ambient lighting primitives and surface utility CSS.

Grounded on Blender renders: every coefficient in `ambient.css` is fitted
from measured Cycles renders of an equivalent physical scene (see the
`ambient3d/` kit in the repository and the *Grounded on Blender renders*
docs page). The public API — every class name and `--amb-*` custom
property — is frozen by `api-baseline.json` and checked in CI; grounding
changes values, never names. `--amb-albedo` and `--amb-shade` paint a
surface any colour.

## Scenes

`.amb-scene` puts one lamp over everything inside it:

```html
<div class="amb-scene" style="padding: 40px; --amb-albedo: #3f434f; --amb-light-distance: 0">
  <div class="ambient amb-surface amb-fillet" style="--amb-thickness: 6">A raised plate</div>
</div>
```

## Install

```bash
pnpm add @ambientcss/css
```

## Usage

```css
@import "@ambientcss/css/ambient.css";
```

Or in JS:

```ts
import "@ambientcss/css/ambient.css";
```

`@ambientcss/css` contains foundational ambient primitives (lighting variables, edges,
surfaces, light position helpers, and generic utilities). Component styling
for the React controls (knob, slider, switch, button, and the rest) lives in
`@ambientcss/components/styles.css`.
