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
- `--amb-light-x: 0; --amb-light-y: 0` puts the lamp straight overhead, and anything between there and the rim lifts it part of the way. It used to give no light direction at all. Fitted to Blender, in ray traced mode too.
- Brushed and spun metal have the short, fine scratches of the renders instead of long lines and rings.
- `amb-mat-shiny` mirrors a window, in and out of scenes, in place of a spot that scenes left out. It stays put when the lamp moves, and domes, dishes and troughs each bend it their own way.
