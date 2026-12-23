"""Fit the fade, curves, gaps, openings and edges to the raw light of the
`empty` and `forms` sheets:   python3 v4/fit_forms.py <dir of .npy>

Lit tone = paint * diffuse + sheen, per light; two paints give both unknowns.
"""
import re
import sys
import numpy as np

src, ns = sys.argv[1], {}
text = open(__file__.replace("fit_forms", "shapes")).read()
exec(re.search(r"OPENINGS = .*?\n\n\ndef", text, re.S).group(0)[:-3], ns)
load = lambda s, p, l: np.load(f"{src}/{s}-{p}-{l}.npy")[:896, :1200]
PD, PP = .045, .80
Y, X = np.mgrid[0:896, 0:1200] / 2 + .25
small = lambda a: a.reshape(112, 8, 150, 8).mean((1, 3))
split = lambda s, l: ((load(s, "pale", l) - load(s, "dark", l)) / (PP - PD),
                      load(s, "dark", l) - PD * (load(s, "pale", l) - load(s, "dark", l)) / (PP - PD))

d, g = split("empty", "fill")
print("room: diffuse %.3f sheen %.4f" % (d.mean(), g.mean()))
fade = {}
for q in (0, 1, 2):
    T, D, G = [], [], []
    for t in (0, 45):
        r = np.radians(t)
        T.append(small((X - 300) * np.sin(r) + (Y - 224) * np.cos(r)).ravel() / 448 + .5)
        d, g = split("empty", f"key{q}-{t}")
        D.append(small(d).ravel()), G.append(small(g).ravel())
    T, D, G = map(np.concatenate, (T, D, G))
    best = (9,)
    for L in np.arange(.15, 1.5, .01):
        B = np.stack([np.exp(-T / L), np.ones_like(T)], 1)
        w = D ** -.58
        c = np.linalg.lstsq(B * w[:, None], D * w, rcond=None)[0]
        cg = np.linalg.lstsq(B, G, rcond=None)[0]
        e = np.sqrt((((B @ c).clip(1e-4) ** .4167 - D ** .4167) ** 2).mean()) * 255
        if e < best[0]:
            best = e, L, c, cg, np.sqrt(((B @ cg - G) ** 2).mean())
    e, L, c, cg, eg = best
    fade[q] = L, c, cg
    print("fade %d: diffuse %.3f e^(-t/%.2f) + %.3f (rms %.1f)   sheen %.4f e + %.4f (rms %.4f)" % (q, c[0], L, c[1], e, *cg, eg))

ratio = lambda p, l: load("forms", p, l) / load("empty", p, l)
print("\ncurves: light = 1 + c * slope * (position along lamp axis, -1..1); slope = 4 sink / diameter")
for l in ["key%d-%d" % (q, t) for q in (0, 1, 2) for t in (0, 45)] + ["fill"]:
    r = np.radians(int(l.split("-")[1])) if "-" in l else 0
    row = []
    for p in ("pale", "dark"):
        k, xs, ys = ratio(p, l), [], []
        for x, y, di, sink in ns["CURVES"]:
            u = ((X - x) * np.sin(r) + (Y - y) * np.cos(r)) / (di / 2)
            m = np.hypot(X - x, Y - y) < di / 2 * .85
            s = 4 * sink / di
            b = [(u[m & (np.abs(u - c) < .06)] .mean() * s, k[m & (np.abs(u - c) < .06)].mean()) for c in (-.75, -.5, -.25, .25, .5, .75)]
            xs += [q[0] for q in b]; ys += [q[1] for q in b]
        xs, ys = np.array(xs), np.array(ys)
        c = np.linalg.lstsq(np.stack([xs, xs ** 2], 1), ys - 1, rcond=None)[0]
        row.append("%s %.2f s %+.2f s^2 (max err %.2f)" % (p, *c, np.abs(1 + c[0] * xs + c[1] * xs ** 2 - ys).max()))
    print(" ", l, " | ".join(row))

print("\ngaps, light left on each side: lamp side, far side, flank")
for l in ("fill", "key0-0", "key1-0", "key2-0"):
    for p in ("pale", "dark"):
        k = ratio(p, l); out = []
        for x, y, w, h, rr, dep, lip, cap in ns["OPENINGS"]:
            if cap:
                gp = cap[0]; at = lambda x0, x1, y0, y1: k[int(2 * y0):int(np.ceil(2 * y1)), int(2 * x0):int(np.ceil(2 * x1))].mean()
                out.append((gp, cap[1], *(round(float(v), 2) for v in (at(x - 4, x + 4, y - h / 2 + .3, y - h / 2 + gp), at(x - 4, x + 4, y + h / 2 - gp, y + h / 2 - .3), at(x + w / 2 - gp, x + w / 2 - .3, y - 4, y + 4)))))
        print(" ", l, p, out)

print("\nedges, mean light over the band by direction from the lamp (0 facing .. 180), less paint: raw")
for i, (x, y, di, rr, w, kind) in enumerate(ns["EDGES"]):
    for p in (("pale", "dark") if kind == "paint" else ("dark",)):
        for l in ("fill", "key0", "key1", "key2"):
            row = {}
            for t in ((0, 45) if l != "fill" else (0,)):
                a = load("forms", p, f"{l}-{t}" if l != "fill" else l)
                r = np.radians(t)
                for ang in ((0, 90, 180, 270) if rr < 30 else range(0, 360, 15)):
                    q = np.radians(ang); nx, ny = -np.sin(q), -np.cos(q)
                    u, v = (X - x) * nx + (Y - y) * ny, (X - x) * -ny + (Y - y) * nx
                    m = (u > di / 2 - w) & (u < di / 2) & (np.abs(v) < (6 if rr < 30 else 2.5))
                    row.setdefault(round(min((ang - t) % 360, (t - ang) % 360)), []).append(a[m].mean())
            print("  %-5s w%.1f %s %-4s %s" % (kind, w, p, l, " ".join(f"{k}:{np.mean(v):.3f}" for k, v in sorted(row.items()))))
