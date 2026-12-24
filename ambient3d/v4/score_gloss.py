"""What .amb-mat-shiny mirrors, against the `gloss` sheet:

    python3 v4/score_gloss.py <dir of gloss.npy> <work dir> [traced]

The light it adds to a coat with nothing to mirror, on black, grey and pale: the render's own is the
same on all three. Prints the mean and 95th percentile difference in levels.
"""
import json
import os
import re
import subprocess
import sys
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
src, out = map(os.path.abspath, sys.argv[1:3])
ns = {}
exec(re.search(r"GLOSS = .*?\]\n", open(f"{HERE}/shapes.py").read(), re.S).group(0), ns)
names = []
face = lambda cx, cy: ("amb-surface",) if not cx else ("amb-surface-convex",) if cx > 0 else ("amb-surface-concave",) if cy else ("amb-surface-concave-h",)
off = {"plain": "--_mirror:0;--ambt-crown:.0001;", "shiny": ""}   # the same coat with nothing to mirror
for light in ("0", "45", "90", "0-lean50", "45-lean50", "0-lean0"):
    a, lean = np.radians(int(light.split("-")[0])), int((light + "-lean100").split("lean")[1].strip("-")) / 100
    for paint in (.01, .2, .7):
        for cls in off:
            b = "".join(f'<div class="ambient {face(cx, cy)[0]} amb-mat-shiny" style="{off[cls]}--amb-curve:{abs(cx)};position:absolute;left:{x - s / 2}px;top:{y - s / 2}px;width:{s}px;height:{s}px;border-radius:{s / 2 if r else 8}px"></div>' for x, y, s, r, cx, cy in ns["GLOSS"])
            names.append(f"gloss-{light}-{paint}-{cls}")
            open(f"{out}/{names[-1]}.html", "w").write(f"""<!DOCTYPE html><link rel="stylesheet" href="file://{ROOT}/packages/ambient-css/src/ambient.css"><style>body{{margin:0}}</style>
<div class="amb-scene" style="width:600px;height:448px;--_amb-lead:9999px;--amb-light-saturation:0%;--amb-key-light-intensity:.9;--amb-fill-light-intensity:0;--amb-light-x:{-np.sin(a) * lean:.4f};--amb-light-y:{-np.cos(a) * lean:.4f};--amb-albedo:color(srgb-linear {paint} {paint} {paint})">{b}</div>""")
open(f"{out}/shoot-gloss.cjs", "w").write(f"""const pw=require("module").createRequire("{ROOT}/apps/demo/package.json")("playwright");
(async()=>{{const b=await pw.chromium.launch({{channel:"chrome"}});const c=await b.newContext({{viewport:{{width:600,height:448}},deviceScaleFactor:2}});
await Promise.all({json.dumps(names)}.map(async n=>{{const p=await c.newPage();await p.goto(`file://{out}/${{n}}.html`);await p.screenshot({{path:`{out}/${{n}}.png`}})}}));await b.close()}})()""")
subprocess.run(["node", f"{ROOT}/packages/ambient-traced/fit/scenes.mjs", out, *names] if "traced" in sys.argv else ["node", f"{out}/shoot-gloss.cjs"], check=True)
Y, X = np.mgrid[0:896, 0:1200] / 2 + .25
lin = lambda v: np.where(v <= 10.3, v / 255 / 12.92, ((v / 255 + .055) / 1.055) ** 2.4)
enc = lambda v: np.clip(np.where(v <= .0031308, 12.92 * v, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055), 0, 1) * 255
m = np.zeros(X.shape, bool)
for x, y, s, r, cx, cy in ns["GLOSS"]:
    m |= (np.hypot(X - x, Y - y) if r else np.maximum(abs(X - x), abs(Y - y))) < s / 2 - 4
keep = []
for i in range(0, len(names), 2):
    plain, shiny = (np.asarray(Image.open(f"{out}/{n}.png").convert("L"), float)[:896, :1200] for n in names[i:i + 2])
    light, paint = names[i][6:].rsplit("-", 2)[:2]
    want = enc(lin(plain) + .9 * np.load(f"{src}/gloss.npy")[:896, :1200])
    each = []
    for x, y, s, r, cx, cy in ns["GLOSS"]:
        one = (np.hypot(X - x, Y - y) if r else np.maximum(abs(X - x), abs(Y - y))) < s / 2 - 4
        each.append(f"{abs(shiny - want)[one].mean():.0f}")
    diff = (shiny - want)[m]
    keep.append(np.hstack([np.where(m, want, plain), shiny]))
    print(f"{light:10s} paint {paint:4s} mean {abs(diff).mean():4.1f}  p95 {np.percentile(abs(diff), 95):4.1f}  bias {diff.mean():+.1f}  each {' '.join(each)}")
Image.fromarray(np.vstack(keep[3:6]).astype("uint8")).resize((1200, 1344)).save(f"{out}/gloss.png")
