---
"@ambientcss/css": minor
"@ambientcss/components": minor
"@ambientcss/traced": minor
---

One set of shape classes, sized in px.

- `--amb-thickness` and `--amb-elevation` are in px. A negative thickness is a recess.
- `amb-raised`, `amb-sunk`, `amb-dish`, `amb-dome`, `amb-edge` and `amb-groove` are gone. Use `ambient` with a thickness, `amb-surface-concave` or `-convex`, and `amb-fillet` or `amb-chamfer`.
- `amb-edge-satin` and `amb-edge-cut` go on a fillet or a chamfer and leave its edge in bare metal.
- `--amb-height`, `--amb-depth`, `--amb-edge-width`, `--amb-radius`, `--amb-curve-scale` and `--amb-curve-delta` are gone.
- The same light laws, fitted to Blender, now apply in and out of a scene, and floating parts cast their own shadow in ray traced mode.
