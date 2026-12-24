"""Measure the lamp as it lifts to overhead, from the lean0 and lean50 shots:

    python3 v4/fit_overhead.py <dir of .npy>

Everything is per lamp distance (0, .5, 1). `lean` is how far --amb-light-x/y is
from the middle: 1 is the lamp the other fits have, 0 is straight above.
"""
import re
import sys
import numpy as np

src, ns = sys.argv[1], {}
text = open(__file__.replace("fit_overhead", "shapes")).read()
exec(re.search(r"OPENINGS = .*?\n\n\ndef", text, re.S).group(0)[:-3], ns)
load = lambda s, p, l: np.load(f"{src}/{s}-{p}-{l}.npy")[:896, :1200]
PD, PP = .045, .80
Y, X = np.mgrid[0:896, 0:1200] / 2 + .25
R = np.hypot(X - 300, Y - 224) / 448


def split(s, l):
    k = (load(s, "pale", l) - load(s, "dark", l)) / (PP - PD)
    return k, load(s, "dark", l) - PD * k


print("face under the lamp, by distance from the middle of the frame (of 448)")
bins = np.arange(0, .84, .06)
for q in (0, 1, 2):
    d, g = split("empty", f"key{q}-0-lean0")
    ring = lambda a: np.array([a[(R >= b) & (R < b + .06)].mean() for b in bins])
    r, D, G = bins + .03, ring(d), ring(g)
    best = min(((np.sqrt((((k * (1 + r ** 2 / w ** 2) ** -2) / D - 1) ** 2).mean()), w, k)
                for w in np.arange(.4, 5, .01) for k in [(D * (1 + r ** 2 / w ** 2) ** 2).mean()]))
    bg = min(((np.abs(k * np.exp(-r ** 2 / w ** 2) + c - G).mean(), w, k, c) for w in np.arange(.1, 3, .02)
              for k, c in [np.linalg.lstsq(np.stack([np.exp(-r ** 2 / w ** 2), np.ones_like(r)], 1), G, rcond=None)[0]]))
    print(f"  {q}: diffuse {best[2]:.4f} / (1 + r^2/{best[1]:.2f}^2)^2 (rms {best[0] * 100:.1f}%)   sheen {bg[2]:.4f} e^(-r^2/{bg[1]:.2f}^2) + {bg[3]:.4f} (mean err {bg[0]:.4f})")
    print("     D", D.round(3), "\n     G", G.round(4))
    for l in (f"key{q}-0-lean50", f"key{q}-0"):
        d, g = split("empty", l)
        t = np.arange(4, 448, 40)
        print(f"     {l:14s} by t:", np.array([d[int(2 * v) - 8:int(2 * v) + 8, 500:700].mean() for v in t]).round(3), "sheen", np.array([g[int(2 * v) - 8:int(2 * v) + 8, 500:700].mean() for v in t]).round(4))

print("\ncurves: light over bare panel, by distance from the middle (0 .. .9 of the radius)")
for l in ("key0-0-lean0", "key1-0-lean0", "key2-0-lean0", "fill"):
    for p in ("pale", "dark"):
        k = load("forms", p, l) / load("empty", p, l)
        for x, y, di, sink in ns["CURVES"]:
            r = np.hypot(X - x, Y - y) / (di / 2)
            print(f"  {l} {p} slope {4 * sink / di:+.1f}", np.array([k[(r >= b) & (r < b + .15)].mean() for b in np.arange(0, .85, .15)]).round(2))

print("\nedges: raw light over the round-over, mean and by side (top, right, bottom, left)")
for x, y, di, rr, w, kind in ns["EDGES"]:
    for p in (("pale", "dark") if kind == "paint" else ("dark",)):
        for l in ("key0-0-lean0", "key1-0-lean0", "key2-0-lean0", "fill"):
            a, side = load("forms", p, l), []
            for nx, ny in ((0, -1), (1, 0), (0, 1), (-1, 0)):
                u, v = (X - x) * nx + (Y - y) * ny, (X - x) * -ny + (Y - y) * nx
                side.append(a[(u > di / 2 - w) & (u < di / 2) & (np.abs(v) < 6)].mean())
            face = a[np.hypot(X - x, Y - y) < di * .25].mean()
            print(f"  {kind:5s} w{w} {p} {l}: {np.mean(side):.3f}  {np.round(side, 3)}  face {face:.3f}")

print("\nopenings: light left on the floor (middle; 2 from the wall) and in gaps")
for l in ("key0-0-lean0", "key1-0-lean0", "key2-0-lean0", "fill"):
    k = load("forms", "pale", l) / load("empty", "pale", l)
    row = []
    for x, y, w, h, rr, dep, lip, cap in ns["OPENINGS"]:
        at = lambda x0, x1, y0, y1: k[int(2 * y0):int(np.ceil(2 * y1)), int(2 * x0):int(np.ceil(2 * x1))].mean()
        row.append((f"gap{cap[0]}", round(float(at(x - 4, x + 4, y - h / 2 + .3, y - h / 2 + cap[0])), 2)) if cap else
                   (f"d{dep}", round(float(at(x - 3, x + 3, y - 3, y + 3)), 2), round(float(at(x - 4, x + 4, y - h / 2 + 1.5, y - h / 2 + 2.5)), 2)))
    print(" ", l, row)

print("\nfinishes: mean light on each patch of the lower row, and its spread")
exec(re.search(r"FINISHES = .*?\]\n", text, re.S).group(0), ns)
for l in [f"key{q}-0{e}" for q in (0, 1, 2) for e in ("-lean0", "-lean50", "")]:
    a = load("finishes", "pale", l)
    print(f"  {l:14s}", " ".join(f"{k}@{y} {a[m].mean():.3f}+-{a[m].std():.3f}" for x, y, s, r, k in ns["FINISHES"]
                                for m in [(np.hypot(X - x, Y - y) if r else np.maximum(abs(X - x), abs(Y - y))) < s / 2 - 6]))
