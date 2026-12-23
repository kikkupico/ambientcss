# shiny — grounded fit

The referent is a shallow glossy cap (roughness .08) whose rim leans 45
degrees, so it mirrors the whole room to the reader and none of the page. It
replaces a hemisphere, whose steep rim mirrored the ground and gave the old fit
its "Fresnel rim". A matte cap is subtracted, leaving what gloss adds.

What it adds is the lamp's image:

| | rendered | law |
|---|---|---|
| distance out, corner / side lamp | .644 / .534 | sin(half the lamp's angle) / sin 45: .650 / .541 |
| side, as a share of the radius | .281 / .338 | shrinks with the lamp's distance |
| light added, per key | .92 / .50 | .177 * distance^3: .92 / .50 |

plus an even .0255 of the fill, while the body gives up 4%.

`ambient.css` paints a disc of the same area, because a gradient cannot turn a
square to face the lamp.
