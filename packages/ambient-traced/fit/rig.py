"""Score ray traced mode against ambient3d's calibration renders.

    python3 fit/rig.py cases > cases.json
    node fit/shoot.mjs <outDir> cases.json
    python3 fit/rig.py score <outDir> [sheet.png]

Every manifest scene, sweep frames that move the lamp, and the metals and
rubber of traced_materials.py; same framing, same light. The score is RMS L* error over the frame (the rig's white and black
patches masked out), its mean (bias), and the same inside the element.
Shiny is scored on what gloss ADDS to a matte cap: the page keeps the body flat
and lays the cap's normals over it for the reflection alone.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RIG = os.path.join(HERE, "../../../ambient3d")
sys.path.insert(0, RIG)
from amb_model import amb, reference_layout  # noqa: E402

CLS = {"matte": "", "glass": "amb-mat-glass", "brushed": "amb-mat-brushed",
       "spun": "amb-mat-brushed-round", "blasted": "amb-mat-blasted"}
SWEEPS = {"elevation": 4, "thickness": 3, "glass": 3, "glass_shadow": 4}


def jobs():
    from amb_model import manifest_jobs
    with open(os.path.join(RIG, "manifest.json")) as fh:
        m = json.load(fh)
    count = {}
    for rel, over, spec in manifest_jobs(m, scenes=[], sweeps=[], all_jobs=True):
        a = amb(**over)
        keep = np.ones_like(inside)
        for sx, sy in reference_layout(a, w, h).values() if "eye" not in spec else ():
            keep &= ~((abs(X - sx) < 5) & (abs(Y - sy) < 5))
        LA, LB = lstar(A), lstar(B)
        d = np.where(keep, LB - LA, 0)
        soft = box(LB, 6) - box(LA, 6)
        rms = lambda v: float(np.sqrt((v ** 2).mean()))
        rows.append((name, rms(d[keep]), d[keep].mean(), rms(d[inside]), d[inside].mean(), rms(soft[inside & keep])))
        tiles.append((LA, LB, d))
    print(f"{'':<42}{'frame':>7}{'bias':>7}{'inside':>8}{'bias':>7}{'blurred':>9}")
    for r in rows:
        print(f"{r[0][:41]:<42}{r[1]:7.2f}{r[2]:7.2f}{r[3]:8.2f}{r[4]:7.2f}{r[5]:9.2f}")
    print(f"{'mean':<42}{np.mean([r[1] for r in rows]):7.2f}{'':7}{np.mean([r[3] for r in rows]):8.2f}{'':7}{np.mean([r[5] for r in rows]):9.2f}")
    if sheet:
        cols = 5
        o = Image.new("L", (cols * 3 * 128 + (cols - 1) * 8, -(-len(tiles) // cols) * 134))
        for i, (LA, LB, d) in enumerate(tiles):
            for k, v in enumerate((LA * 2.55, LB * 2.55, 128 + d * 6)):
                t = Image.fromarray(np.clip(v, 0, 255).astype("uint8")).resize((126, 126), Image.BOX)
                o.paste(t, ((i % cols) * (3 * 128 + 8) + k * 128, (i // cols) * 134))
        o.save(sheet)


if __name__ == "__main__":
    if sys.argv[1] == "cases":
        print(json.dumps({n: css(a, s, g) for n, _, a, s, g in jobs()}))
    else:
        score(*sys.argv[2:])
