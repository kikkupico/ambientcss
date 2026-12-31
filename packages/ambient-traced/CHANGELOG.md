# @ambientcss/traced

## 0.2.2

### Patch Changes

- b4f824c: Ray traced, the gap round a part is lined with the `--amb-ground` that part sets, so the black surround of the Plugin kit's buttons is black and no longer picks up the cap's colour. In the CSS, a scene much wider than its light's span can say so with `--_amb-wide`, and its lamp is then as bright as Blender's; other scenes are unchanged.

## 0.2.1

### Patch Changes

- 7b4a0e9: What `amb-mat-shiny` mirrors leans the same on a wide panel as in the CSS. It used to follow the panel's proportions.

## 0.2.0

### Minor Changes

- aa10287: One set of shape classes, sized in px.

  - `--amb-thickness` and `--amb-elevation` are in px. A negative thickness is a recess.
  - `amb-raised`, `amb-sunk`, `amb-dish`, `amb-dome`, `amb-edge` and `amb-groove` are gone. Use `ambient` with a thickness, `amb-surface-concave` or `-convex`, and `amb-fillet` or `amb-chamfer`.
  - `amb-edge-satin` and `amb-edge-cut` go on a fillet or a chamfer and leave its edge in bare metal.
  - `--amb-height`, `--amb-depth`, `--amb-edge-width`, `--amb-radius`, `--amb-curve-scale` and `--amb-curve-delta` are gone.
  - The same light laws, fitted to Blender, now apply in and out of a scene, and floating parts cast their own shadow in ray traced mode.
  - `--amb-light-x: 0; --amb-light-y: 0` puts the lamp straight overhead, and anything between there and the rim lifts it part of the way. It used to give no light direction at all. Fitted to Blender, in ray traced mode too.
  - Brushed and spun metal have the short, fine scratches of the renders instead of long lines and rings.
  - `amb-mat-shiny` mirrors a window, in and out of scenes, in place of a spot that scenes left out. It stays put when the lamp moves, and domes, dishes and troughs each bend it their own way.

## 0.1.2

### Patch Changes

- 8837362: Bright rims are smooth: a lamp mirrored in an edge no longer turns into stair-steps.

## 0.1.1

### Patch Changes

- 13b12c0: Plain backgrounds keep their exact colour in ray traced mode. White ones, such as the page beside a scene, turned slightly grey (`#f9f9f9`).

## 0.1.0

### Minor Changes

- 7b0dd25: Ray traced mode, first public release (experimental). Wrap a lit page in `<AmbientTraced>`, or call `mountTraced`, and its `.amb-scene` panels, parts and finishes are path traced on the GPU under the live DOM, from the same classes and `--amb-*` variables. Without WebGPU the CSS stays.
