"""Draw the test shapes with the v4 classes and score them against Blender:

    python3 v4/score.py <dir of .npy> <work dir> [webkit | traced] [leans]

Prints the difference as seen (of 255) and writes pairs-*.png to look at.
"""
import json
import os
import re
import subprocess
import sys
import numpy as np

# The renders' lamp and room in the units --amb-*-light-intensity has: a face at t = .2
REF = {q: (.935 + (.112 - .226 * d) * d) * np.exp(-.2 / (.4 + .23 * d)) + .103 + (.276 - .092 * d) * d for q, d in enumerate((0, .5, 1))}
# ...with the lamp lifted: light at the same face, .3 leans of a span from the middle
pale = lambda n: (np.load(f"{sys.argv[1]}/empty-pale-{n}.npy") - np.load(f"{sys.argv[1]}/empty-dark-{n}.npy"))
face = lambda n, t: float(pale(n)[int(896 * t) - 8:int(896 * t) + 8, 580:620].mean() / .755)
LEANS = {"0-lean0": .5, "0-lean50": .35, "45-lean50": .35} if "leans" in sys.argv else {}
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
src, out = sys.argv[1:3]
engine = (sys.argv + ["chrome"])[3]
text, ns = open(f"{HERE}/shapes.py").read(), {}
for a, b in ((r"CASTERS = ", r"SQUARES = .*?\n"), (r"FLOATS = ", r"\n\n\ndef"), (r"OPENINGS = ", r"\n\n\ndef")):
    exec(re.search(a + ".*?" + b, text, re.S).group(0).split("\n\n\ndef")[0], ns)
MIX = {"pale": {0: (.46, .5), 1: (.6, .35), 2: (.68, .2)}, "dark": {0: (1, .08), 1: (1, .14), 2: (1, .2)}}
PAINT = {"dark": .045, "pale": .8}


def box(cls, x, y, w, h, r, **v):
    css = "".join(f"--amb-{k.replace('_', '-')}:{q};" for k, q in v.items())
    return f'<div class="{cls}" style="position:absolute;left:{x - w / 2}px;top:{y - h / 2}px;width:{w}px;height:{h}px;border-radius:{r}px;{css}"></div>'


def heights(b):
    return "".join(box("ambient amb-surface amb-fillet", x, y, d, d, d / 2, thickness=h, fillet_width=min(1.2, h / 2), bounce=b) for x, y, d, h in ns["CASTERS"]) + \
        "".join(box("ambient amb-surface amb-fillet", x, y, d, d, 5, thickness=h, fillet_width=1.2, bounce=b) for x, y, d, h in ns["SQUARES"])


def floats(b):
    return "".join(box("ambient amb-surface amb-fillet", x, y, d, d, 8, thickness=t, elevation=up, fillet_width=.4, bounce=b) for x, y, d, t, up in ns["FLOATS"])


def forms(b):
    o = ""
    for x, y, w, h, r, depth, lip, cap in ns["OPENINGS"]:
        if cap:
            g, proud = cap
            o += box("ambient amb-surface amb-fillet", x, y, w - 2 * g, h - 2 * g, max(r - g, 3), thickness=proud, gap=g, fillet_width=1.2, bounce=b)
        else:
            o += box("ambient amb-surface", x, y, w, h, r, thickness=-depth, bounce=b)
    for x, y, d, sink in ns["CURVES"]:
        o += box("ambient amb-fillet amb-surface-" + ("concave" if sink > 0 else "convex"), x, y, d, d, d / 2, thickness=4 + (sink if sink > 0 else 0), curve=4 * abs(sink) / d, fillet_width=.8, bounce=b)
    for x, y, d, r, w, k in ns["EDGES"]:
        o += box("ambient amb-surface amb-fillet" + ("" if k == "paint" else " amb-edge-" + k), x, y, d, d, r, thickness=5, fillet_width=w, bounce=b)
    return o


shots = []
for sheet in ("heights", "floats", "forms"):
    for paint, p in PAINT.items():
        for d, (key, fill) in MIX[paint].items():
            for turn in LEANS or ("0", "45"):
                n = f"{sheet}-{paint}-{d}-{turn}"
                a, lean = np.radians(int(turn[:2].strip("-"))), int((turn + "-lean100").split("lean")[1].strip("-")) / 100
                ref = face(f"key{d}-0-{turn.split('-')[1]}", LEANS[turn]) if LEANS else REF[d]
                body = globals()[sheet](1)
                open(f"{out}/{n}.html", "w").write(f"""<!DOCTYPE html><link rel="stylesheet" href="file://{ROOT}/packages/ambient-css/src/ambient.css">
<style>body{{margin:0}}</style>
<div class="amb-scene" style="width:600px;height:448px;--_amb-lead:9999px;--amb-light-saturation:0%;--amb-light-distance:{d / 2};--amb-key-light-intensity:{key * ref / .6396:.5f};--amb-fill-light-intensity:{fill / .5773:.5f};--amb-light-x:{-np.sin(a) * lean:.4f};--amb-light-y:{-np.cos(a) * lean:.4f};--amb-light-span:448px;--amb-albedo:color(srgb-linear {p} {p} {p})">{body}</div>""")
                shots.append(n)
js = f"""const {{createRequire}}=require("module");const pw=createRequire("{ROOT}/apps/demo/package.json")("playwright");
(async()=>{{const b=await {'pw.webkit.launch()' if engine == 'webkit' else 'pw.chromium.launch({channel:"chrome"})'};const c=await b.newContext({{viewport:{{width:600,height:448}},deviceScaleFactor:2}});
await Promise.all([0,1,2,3].map(async i=>{{const p=await c.newPage();for(const n of {json.dumps(shots)}.filter((_,k)=>k%4==i)){{await p.goto(`file://{out}/${{n}}.html`);await p.screenshot({{path:`{out}/${{n}}.png`}})}}}}));await b.close()}})()"""
open(f"{out}/shoot.cjs", "w").write(js)
if "traced" in sys.argv:
    subprocess.run(["node", f"{ROOT}/packages/ambient-traced/fit/scenes.mjs", os.path.abspath(out), *shots], check=True)
else:
    subprocess.run(["node", f"{out}/shoot.cjs"], check=True)

enc = lambda v: np.clip(np.where(v <= .0031308, 12.92 * v, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055), 0, 1) * 255
rows = {}
for n in shots:
    sheet, paint, d, turn = n.split("-", 3)
    key, fill = MIX[paint][int(d)]
    get = lambda l: np.load(f"{src}/{sheet}-{paint}-{l}.npy")[:896, :1200]
    want = enc(key * get(f"key{d}-{turn}") + fill * get("fill"))
    have = np.asarray(Image.open(f"{out}/{n}.png").convert("L"), float)[:896, :1200]
    e = np.abs(have - want)
    Y = np.arange(896) / 2
    parts = {"all": e} if sheet != "forms" else {"all": e, "openings": e[40:200], "gaps": e[280:440], "curves": e[500:660], "edges": e[720:860]}
    print(f"{n:22s}", "  ".join(f"{k} {np.median(v):.1f}/{v.mean():.1f}" for k, v in parts.items()), f" p99 {np.percentile(e, 99):.0f}")
    rows.setdefault((sheet, paint), []).append(np.hstack([want, have, np.clip(128 + (have - want) * 2, 0, 255)]))
for k, v in rows.items():
    Image.fromarray(np.vstack([v[0], v[-1]]).astype("uint8")).resize((1800, 896)).save(f"{out}/pairs-{'-'.join(k)}.png")
