# Bake

A UI-only page of the demo app that compiles Ambient CSS down to **one lighting environment**.

Pick a light (preset or custom: direction, key, fill, hue, saturation, surface
colour) and a list of *recipes*: named combinations of ambient features
(surface, edge, thickness, elevation, material, glow, `:hover`/`:active`
elevation). Each recipe becomes one self-contained class of plain literal CSS,
with no custom properties, `calc()`, `color-mix()` or relative colours. That
output can be pasted into any app or handed to an AI agent, along with the
generated "Notes for AI agents".

## How it works

Bake does not re-implement the lighting model. `engine.ts` loads the real
`@ambientcss/css` source into a hidden iframe and sets the chosen light on that
iframe's `:root`. It puts each recipe's ambient classes on a probe element and
reads `getComputedStyle` for the element and its `::before`/`::after`. Then it:

1. keeps only what differs from an unstyled element,
2. normalises colours to hex and rounds numbers,
3. drops no-op shadow and gradient layers (a chamfer band at alpha 0, and so on),
4. prints compact shorthands and merges identical rule bodies.

**Self-check.** The output is loaded on its own (no ambient.css) into a second
iframe and re-measured. The badge above the preview reports any computed-style
difference from the original. `:hover`/`:active` rules are measured the same
way but cannot be re-verified through computed style. The preview's "Original
ambient.css" toggle renders the same markup with the live library for
comparison.

It is served by the demo app at `/bake` (`src/main.tsx` routes by
pathname); run `pnpm --filter demo dev` and open http://localhost:5173/bake.

The state lives in the URL hash, so a configuration can be shared as a link.
