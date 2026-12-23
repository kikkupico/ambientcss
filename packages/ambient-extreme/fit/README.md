# Checking the metals against Blender

```sh
cd ambient3d && blender -b -P extreme_metals.py -- --samples 64
cd ../packages/ambient-extreme
node fit/shoot.mjs <outDir> <cases.json>   # { name: { class, style, scene } }
python3 fit/compare.py ../../ambient3d/renders/extreme/*.png <outDir>/*.png
```

`extreme_metals.py` is separate from the calibration manifest, whose rig is
orthographic and builds these finishes as dielectrics.

## Grounded: the highlight lobe

Pure conductor, albedo .49, no grain, wave or lift, key .9, fill .7. Blender is
the `aniso25` construction. The `groove` renders, made of real grooves, settle
which way the highlight runs: towards the lamp.

| | Blender | extreme |
|---|---|---|
| Spun, lamp top left: bearing, width | 45°, 45° | 45°, 45° |
| Spun, lamp top left: contrast, tone | 3.22, .33 | 3.28, .31 |
| Spun, lamp at top: contrast, tone | 2.97, .34 | 3.10, .32 |
| Brushed, lamp top left: tone | .24 | .22 |
| Brushed, lamp at top: tone | .64 | .62 |

## Not grounded

- **Shipped metal, lift and wave** are by eye. A flat brushed plate is one even
  grey in Blender too; the belly that gives it a sweep is an invention.
- **Tone.** The shipped brushed plate averages .37 with the lamp top left and
  .65 with it at the top. The CSS paints .47 for both.
- **Grain.** The rig's relief (RMS 1.6 L*, row/column 4.8 for brushed) is a
  dielectric's. The shipped brushed plate reads 1.6 and 1.5 with the lamp top
  left, 4.4 and 5.0 with it at the top. About 1 L* of the first is sampling
  noise: a plate with no grain at all measures 1.05.
