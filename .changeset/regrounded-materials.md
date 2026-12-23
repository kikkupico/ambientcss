---
"@ambientcss/css": minor
---

Shiny, Brushed, Brushed round and Blasted are re-grounded on new Blender renders, and look different.

- **Brushed and Brushed round are real metal.** Their brightness now follows the lamp: white with the light across the grain, dark along it, and running from bright to dark across a wide panel. The spun grain is concentric rings instead of spokes. An `--amb-albedo` above 0.538 counts as 0.538 on both, so a pale panel gets darker when it turns to metal.
- **Blasted is rubber**, not aluminium, with a faint gloss. For black rubber set `--amb-albedo: color(srgb-linear 0.066 0.066 0.066)`.
- **Shiny shows the lamp's reflection**, a small spot at the mirror angle, in place of a stripe, a rim and a studio gradient. It no longer sets `filter`.

These materials now set their own `--amb-exposure`. The metals and Shiny paint an opaque tone from `--amb-albedo` in `background-image`, so colour them with `--amb-albedo` rather than `background-color`. The relief uses only `::before`; `::after` is free again.
