# Scoring against Blender

Nothing in this renderer's materials is set by eye. Constants come from
`ambient3d`, or are solved against its renders, and this scores the result.

```sh
python3 fit/rig.py cases > cases.json
node fit/shoot.mjs <outDir> cases.json
python3 fit/rig.py score <outDir> sheet.png   # sheet: Blender, ours, difference
```

Referents are the calibration manifest's own frames, plus
`ambient3d/traced_materials.py` for the metals, the rubber and gloss: the same
materials, seen from a reader's distance. `ambient.css` is fitted to them too
(`ambient3d/measure/relief.py`).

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

## Scenes

The v4 classes are scored on the sheets `.amb-scene` was fitted to
(`ambient3d/v4/shapes.py`), by the CSS's own scorers:

```sh
python3 ambient3d/v4/score.py <renders> <work dir> traced
python3 ambient3d/v4/score_finishes.py <renders> <work dir> traced
python3 ambient3d/v4/score_gloss.py <renders> <work dir> traced
```

Mean difference as seen, of 255, over 24 sheets of heights, openings, gaps, curves
and edges, pale and dark, three lamp distances, two directions: **1.3**, against 2.6
for the CSS (99th percentile 9 against 19). Finishes, RMS L\* of the average tone over
nine lamps: brushed 2.0, spun 1.0, rubber 0.8. What gloss mirrors (`score_gloss.py`): 0.4 to 1.5 of 255. The demo's console against
its Blender film frame (`/film?traced&mode=day`): 2.2 by day and 2.0 by night, against
6.0 and 3.5 for the CSS.

Nothing was fitted for this. The lamps are `stage.py`'s: same places, sizes and
watts, with radiance watts / (pi area), checked on a bare diffuse plate.

## Where the constants come from

- **Metals**: aluminium F0 .91, the rig's roughness .55, anisotropy .75 and
  height field. Bump .2mm was solved for the photographed grain. Tone was not:
  it came out at L* 74.4 against the photograph's 74.2.
- **Rubber** (`.amb-mat-blasted`): roughness .43, bump .32mm, albedo .066,
  solved together for the photograph's tone, grain and bright skew.
- **Gloss**: a crowned coat mirroring the window of `stage.py`, worked out per pixel.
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
