# Scoring against Blender

Nothing in this renderer's materials is set by eye. Constants come from
`ambient3d`, or are solved against its renders, and this scores the result.

```sh
python3 fit/rig.py cases > cases.json
node fit/shoot.mjs <outDir> cases.json
python3 fit/rig.py score <outDir> sheet.png   # sheet: Blender, ours, difference
```

Referents are the calibration manifest's own frames, plus
`ambient3d/traced_materials.py` for the metals, the rubber and gloss, where the
manifest's materials were chosen to suit a CSS fit rather than to be realistic.
`ambient.css` is still calibrated on the manifest and is not touched by this.

RMS L* error inside the element, per pixel:

| | error |
|---|---|
| Flat, chamfer, fillet, raised, groove | 0.5 to 1.7 |
| Curved surfaces | 2.4 (we keep the outline and shadow of a flat slab) |
| Brushed | 0.8 to 1.2 |
| Spun | 1.4 |
| Rubber | 1.9 (average tone within 0.5) |
| Shiny (what gloss adds) | 0.8 |
| Glass, resting / raised | 1.1 to 2.2 / 3.1 to 4.1 |
| Mean of all scenes | 1.4 |

## Where the constants come from

- **Metals**: aluminium F0 .91, the rig's roughness .55, anisotropy .75 and
  height field. Bump .2mm was solved for the photographed grain. Tone was not:
  it came out at L* 74.4 against the photograph's 74.2.
- **Rubber** (`.amb-mat-blasted`): roughness .43, bump .32mm, albedo .066,
  solved together for the photograph's tone, grain and bright skew.
- **Gloss**: roughness .08, on a cap whose rim leans 45 degrees.
- **Glass**: the transfer, blur and edge bands measured in
  `ambient3d/derived/notes/glass.md`. It has no lamp highlight because a pane of
  roughness .65 shows none in Blender either.

The photographs' figures are in `.plans/amb-mat-brushed-rubber.md`. Their
physical scale is unknown, so grain size is the rig's assumption.

## Still approximate

- Raised glass: its shadow in Blender has a dark rim and a bright halo; ours is
  even. `GLASS_KEY` is the best single value.
- Not scored yet: lamps, bloom, knurled rims, and whole components.
- Sampling noise is about 1 L* at 256 samples and is part of every figure.
