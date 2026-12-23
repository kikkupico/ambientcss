# blasted — grounded fit

Rubber, taking the texture of a bead-blasted mould. Roughness .43, relief
.32 mm and albedo .066 were solved together for a photographed crop: L\* 36.1
(36.1), grain RMS 2.5 (2.45), bright skew 1.5 (1.45).

Between 2026-08-21 and 2026-12-23 this class was grounded as bead-blasted
aluminium. That was a misreading of its rename from `.amb-mat-rubber`.

## The law

Two renders, at albedo .066 and .4, separate the body from the gloss:

    albedo * (0.5745 key + 0.5019 fill) + 0.022 (key + fill)

Tone is within 0.3 L\* RMS at both colours. Grain contrast is 10% under the
render on dark rubber and 15% over on pale. The render's bright skew is not
reproduced: the overlay is symmetric.
