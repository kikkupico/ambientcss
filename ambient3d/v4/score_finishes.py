"""The .amb-mat-* finishes inside a scene, against the `finishes` sheet:

    python3 v4/score_finishes.py <dir of .npy> <work dir> [traced] [leans]

What gloss mirrors is score_gloss.py's. Mean light on each patch (as linear light), and round the spun ones every 15 deg.
"""
import json
import os
import re
import subprocess
import sys
import numpy as np

# The renders' lamp and room in the units --amb-*-light-intensity has: a face at t = .2
REF = {q: (.935 + (.112 - .226 * d) * d) * np.exp(-.2 / (.4 + .23 * d)) + .103 + (.276 - .092 * d) * d for q, d in enumerate((0, .5, 1))}
# ...and with the lamp lifted, as score.py has it
face = lambda n, t: float((np.load(f"{sys.argv[1]}/empty-pale-{n}.npy") - np.load(f"{sys.argv[1]}/empty-dark-{n}.npy"))[int(896 * t) - 8:int(896 * t) + 8, 580:620].mean() / .755)
LEANS = {"0-lean0": .5, "0-lean50": .35, "45-lean50": .35} if "leans" in sys.argv else {}
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
src, out = sys.argv[1:3]
ns = {}
exec(re.search(r"FINISHES = .*?\]\n", open(f"{HERE}/shapes.py").read(), re.S).group(0), ns)
ALB = {"brushed": .49, "spun": .49, "blasted": .066, "shiny": .4}
CLS = {"spun": "brushed-round"}
KEY, FILL = .68, .2
names = []
for d in (0, 1, 2):
    for t in LEANS or ("0", "45", "90"):
        a, lean = np.radians(int(t.split("-")[0])), int((t + "-lean100").split("lean")[1].strip("-")) / 100
        ref = face(f"key{d}-0-{t.split('-')[1]}", LEANS[t]) if LEANS else REF[d]
        b = "".join(f'<div class="ambient amb-surface amb-chamfer amb-mat-{CLS.get(k, k)}" style="position:absolute;left:{x - s / 2}px;top:{y - s / 2}px;width:{s}px;height:{s}px;border-radius:{s / 2 if r else 8}px;--_mirror:0;--ambt-crown:.0001;--amb-albedo:color(srgb-linear {ALB[k]} {ALB[k]} {ALB[k]})"></div>' for x, y, s, r, k in ns["FINISHES"])
        n = f"finishes-{d}-{t}"
        names.append(n)
        open(f"{out}/{n}.html", "w").write(f"""<!DOCTYPE html><link rel="stylesheet" href="file://{ROOT}/packages/ambient-css/src/ambient.css"><style>body{{margin:0}}</style>
<div class="amb-scene" style="width:600px;height:448px;--_amb-lead:9999px;--amb-light-saturation:0%;--amb-light-saturation:0%;--amb-light-distance:{d / 2};--amb-key-light-intensity:{KEY * ref / .6396:.5f};--amb-fill-light-intensity:{FILL / .5773:.5f};--amb-light-x:{-np.sin(a) * lean:.4f};--amb-light-y:{-np.cos(a) * lean:.4f};--amb-albedo:color(srgb-linear .8 .8 .8)">{b}</div>""")
open(f"{out}/shoot.cjs", "w").write(f"""const pw=require("module").createRequire("{ROOT}/apps/demo/package.json")("playwright");
(async()=>{{const b=await pw.chromium.launch({{channel:"chrome"}});const c=await b.newContext({{viewport:{{width:600,height:448}},deviceScaleFactor:2}});
await Promise.all({json.dumps(names)}.map(async n=>{{const p=await c.newPage();await p.goto(`file://{out}/${{n}}.html`);await p.screenshot({{path:`{out}/${{n}}.png`}})}}));await b.close()}})()""")
if "traced" in sys.argv:
    subprocess.run(["node", f"{ROOT}/packages/ambient-traced/fit/scenes.mjs", os.path.abspath(out), *names], check=True)
else:
    subprocess.run(["node", f"{out}/shoot.cjs"], check=True)
Y, X = np.mgrid[0:896, 0:1200] / 2 + .25
lin = lambda v: np.where(v <= 10.3, v / 255 / 12.92, ((v / 255 + .055) / 1.055) ** 2.4)
enc = lambda v: np.clip(np.where(v <= .0031308, 12.92 * v, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055), 0, 1) * 255
keep = []
for n in names:
    _, d, t = n.split("-", 2)
    key, fill = (np.load(f"{src}/finishes-pale-{l}.npy")[:896, :1200] for l in (f"key{d}-{t}", "fill"))
    want, img = KEY * key + FILL * fill, np.asarray(Image.open(f"{out}/{n}.png").convert("L"), float)[:896, :1200]
    have = lin(img)
    keep.append(np.hstack([enc(want), img]))
    print(f"lamp {int(d) / 2} turn {t}")
    for x, y, s, r, k in ns["FINISHES"]:
        m = (np.hypot(X - x, Y - y) if r else np.maximum(abs(X - x), abs(Y - y))) < s / 2 - 6
        line = f"  {k:8s} y{y} lamp {key[m].mean():.3f} room {fill[m].mean():.3f} | blender {want[m].mean():.3f} css {have[m].mean():.3f}  grain {enc(want)[m].std():.1f} {img[m].std():.1f}"
        if r and y > 200:
            q = (np.degrees(np.arctan2(X - x, -(Y - y))) + int(t.split("-")[0])) % 180
            rows = [(want[m & (abs((q - c + 90) % 180 - 90) < 7)].mean(), have[m & (abs((q - c + 90) % 180 - 90) < 7)].mean()) for c in range(0, 91, 15)]
            line += "\n     round 0..90 from the lamp: blender " + " ".join(f"{a:.2f}" for a, _ in rows) + " | css " + " ".join(f"{b:.2f}" for _, b in rows)
        print(line)
Image.fromarray(np.vstack([keep[i] for i in (0, 4, 8)]).astype("uint8")).resize((1200, 1344)).save(f"{out}/finishes.png")
