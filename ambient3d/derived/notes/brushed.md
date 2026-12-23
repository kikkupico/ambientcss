# brushed — grounded fit

Fitted by `measure/relief.py` (numbers in `derived/relief.json`), scored by
`tools/css-harness/relief.mjs` + `measure/relief.py score`.

## The referent

Aluminium, a true conductor: F0 .91, roughness .55, anisotropy .75, relief
.2 mm deep. Only the depth was solved, for the grain of a photographed sheet
(RMS .86 L\*); the tone then came out at 74.6 against the photograph's 74.2.
`--amb-albedo: .49` stands for that aluminium, and other colours scale with it.

Until 2026-12-23 the referent was a painted dielectric, whose tone was a matte
face's and whose sheen the orthographic rig could not show. The band that
`ambient.css` painted instead slid along `--amb-light-y`. Rendered as metal,
seen from a reader's distance, the light moves along x, across the panel.

## The law

Key-only and fill-only renders, since light adds up. Light returned per unit of
albedo, for a lamp `x` along the grain and `y` across it:

    key:  0.078 + 2.087 / (1 + 3.26 x^2 / (1 + 0.765 y^2))^2
    fill: 0.956

RMS error 2.5% over 26 lamp positions, the spun disc's included, over a range
of 20 to 1. Across a panel, `x` shifts by .0027 per mm (960 mm panel).

## Result

Under six lamps and three light levels the tone is within 0.4 L\* RMS.

## Still approximate

- The grain's shape was chosen by eye, and its contrast is a compromise: about
  right for the corner lights, too weak when the lamp is square to the grain
  and nil when it runs along it.
- The law ignores the lamp being nearer one side of the panel, as every
  surface in `ambient.css` does.
