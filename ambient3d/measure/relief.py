"""Fit the relief materials (.amb-mat-brushed, -brushed-round, -blasted) from
the one-light-at-a-time renders of traced_materials.py --parts.

    python3 measure/relief.py            # -> derived/relief.json
    node ../tools/css-harness/relief.mjs
    python3 measure/relief.py score      # the shipped CSS against the renders

Light is additive, so key-only and fill-only frames give every key and fill.
Coefficients are in --amb-exposure's units: light returned per unit albedo.
"""

import json
import os
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from measure.fit import srgb_to_linear
from measure.metrics import _box_blur, load

DIR = os.path.join(ROOT, "renders", "materials")
KEY, FILL = 0.3, 0.7                    # traced_materials.PART_KEY, PART_FILL
METAL, RUBBER, PALE = 0.49, 0.066, 0.4
FACE = (slice(156, 356),) * 2           # middle 50 mm of the plate


def light(name, level):
    img = np.asarray(load(os.path.join(DIR, name + ".png")), float)
    img = img[..., 1] if img.ndim == 3 else img
    return srgb_to_linear(img) / level


def lstar(y):
    y = np.clip(y, 0, 1)
    return np.where(y > 0.008856, 116 * np.cbrt(y) - 16, 903.3 * y)


def grain(y):
    l = lstar(y)
    return float((l - _box_blur(l, 8))[FACE].std())


def ring_grain(y, mm):
    """Relief on a spun face: what is left once its fan of light, which
    depends on the bearing alone, is taken out."""
    l = lstar(y)
    c = (np.arange(l.shape[0]) - (l.shape[0] - 1) / 2) * mm
    r, t = np.hypot(c, c[:, None]), np.degrees(np.arctan2(c[:, None], c))
    on = (r > 10) & (r < 36)
    b, v = ((t[on] + 180) // 4).astype(int) % 90, l[on]
    fan = (np.bincount(b, v, 90) / np.bincount(b, minlength=90))
    fine = np.interp((t[on] + 180) / 4 - 0.5, np.arange(-1, 91), np.r_[fan[-1], fan, fan[0]])
    return float((v - fine).std())


def least_squares(resid, p, steps=400):
    """Levenberg-Marquardt with a numeric Jacobian; numpy has none."""
    p, lam = np.array(p, float), 1e-2
    r = resid(p)
    for _ in range(steps):
        J = np.stack([(resid(p + np.eye(len(p))[i] * 1e-5) - r) / 1e-5 for i in range(len(p))], 1)
        A = J.T @ J
        q = p - np.linalg.solve(A + lam * np.diag(np.diag(A) + 1e-12), J.T @ r)
        s = resid(q)
        if (s ** 2).sum() < (r ** 2).sum():
            p, r, lam = q, s, lam * 0.4
        else:
            lam = min(lam * 4, 1e8)
    return p, r


def lobe(p, x, y):
    """Key light a metal sends straight up, for a lamp x along the grain and
    y across it: a floor plus a lobe that falls off along the grain only."""
    base, peak, narrow, wide = p
    return base + peak / (1 + narrow * x * x / (1 + wide * y * y)) ** 2


def fit_metal():
    pts, slopes = [], []
    px = (np.arange(512) - 255.5) / 4
    for x, y in ((0, -1), (0.5, -1), (-1, -1), (-1, -0.5), (1, 0), (0, -0.5)):
        img = light(f"brushed_key_light={x:g},{y:g}", KEY) / METAL
        pts.append((abs(x), abs(y), float(img[FACE].mean())))
        col = img[FACE].mean(0)
        slopes.append((x, y, float(np.polyfit(px[FACE[1]], col, 1)[0] / col.mean())))
    X, Y = np.meshgrid(px, -px)
    R = np.hypot(X, Y)
    for x, y in ((0, -1), (-1, -1)):
        img = light(f"spun_key_light={x:g},{y:g}", KEY) / METAL
        size = np.hypot(x, y)
        off = np.degrees(np.arccos(np.clip(np.abs(X * x - Y * y) / np.maximum(R, 1e-6) / size, 0, 1)))
        for a in range(0, 91, 10):
            m = (R > 10) & (R < 36) & (np.abs(off - a) < 3)
            pts.append((size * np.sin(np.radians(a)), size * np.cos(np.radians(a)), float(img[m].mean())))
    pts = np.array(pts)
    p, r = least_squares(lambda p: np.log(lobe(p, pts[:, 0], pts[:, 1]) / pts[:, 2]), [0.15, 2.0, 2.0, 0.3])
    fill = [float(light(f"{n}_fill", FILL)[FACE].mean() / METAL) for n in ("brushed", "spun")]
    return {
        "model": "exposure = key*(base + peak/(1 + narrow*x^2/(1 + wide*y^2))^2) + fill*f; "
                 "x, y = lamp along and across the grain",
        "base": p[0], "peak": p[1], "narrow": p[2], "wide": p[3], "fill": np.mean(fill),
        "rms_error_pct": 100 * r.std(), "max_error_pct": 100 * np.abs(r).max(),
        "points": pts.tolist(), "slope_per_mm": slopes,
    }


def fit_rubber():
    out = {"model": "light = albedo*(key*k + fill*f) + key*gloss_k + fill*gloss_f"}
    for part, frames, level in (("key", ("key_light=0,-1", "key_light=-1,-1"), KEY), ("fill", ("fill",), FILL)):
        dark, pale = (np.mean([light(f"{n}_{f}", level)[FACE].mean() for f in frames]) for n in ("rubber", "rubber-pale"))
        out[part] = (pale - dark) / (PALE - RUBBER)
        out["gloss_" + part] = dark - out[part] * RUBBER
    return out


def grain_table():
    """Relief contrast (RMS L*) at the page's default light and two others."""
    out = {}
    for name, lights in (("brushed", ("0,-1", "0.5,-1", "-1,-1", "-1,-0.5", "1,0", "0,-0.5")),
                         ("spun", ("0,-1", "-1,-1")), ("rubber", ("0,-1", "-1,-1")), ("rubber-pale", ("0,-1", "-1,-1"))):
        f = light(name + "_fill", FILL)
        for l in lights:
            k = light(f"{name}_key_light={l}", KEY)
            out[f"{name} {l}"] = {f"{a}/{b}": grain(a * k + b * f) for a, b in ((0.9, 0.7), (0.9, 0.3), (0.5, 0.7), (0.0, 0.7))}
            out[f"{name} {l}"]["lstar"] = float(lstar(0.9 * k + 0.7 * f)[FACE].mean())
    return out


def main():
    def tidy(v):
        if isinstance(v, dict):
            return {k: tidy(x) for k, x in v.items()}
        if isinstance(v, (list, tuple)):
            return [tidy(x) for x in v]
        return v if isinstance(v, str) else round(float(v), 4)
    out = tidy({"metal": fit_metal(), "rubber": fit_rubber(), "grain_rms_lstar": grain_table()})
    with open(os.path.join(ROOT, "derived", "relief.json"), "w") as fh:
        json.dump(out, fh, indent=2)
    return out


def score():
    """Tone (L*), grain (RMS L*) and light's spread over the face, per panel."""
    out = os.path.join(ROOT, "..", "tools", "css-harness", "out")
    shot = np.asarray(load(os.path.join(out, "relief.png")), float)
    shot = srgb_to_linear(shot[..., 1] if shot.ndim == 3 else shot)
    with open(os.path.join(out, "relief.json")) as fh:
        panels = json.load(fh)
    errs, rows = [], []
    for p in panels:
        x, y, w, h = p["box"]
        css = shot[y:y + h, x:x + w]
        truth = p["key"] * light(f"{p['name']}_key_light={p['light']}", KEY)
        if w > h:       # wide panel: brightness along it, less the lamp's own falloff
            lx, ly = (float(v) for v in p["light"].split(","))
            mm = (np.arange(512) - 255.5) * 2
            near = ((1 + lx * lx + ly * ly) / (1 + (lx - mm / 800) ** 2 + ly * ly)) ** 1.5
            t = lstar(truth[246:266].mean(0) / near)
            c = lstar(css[10:70].mean(0))
            at = range(-420, 421, 105)
            pair = [(float(np.interp(m, mm, t)), float(c[480 + m - 8:480 + m + 8].mean())) for m in at]
            print(f"  {p['name']} {p['light']}: L* every 105px, Blender/CSS", " ".join(f"{a:.0f}/{b:.0f}" for a, b in pair))
            continue
        truth = truth + p["fill"] * light(p["name"] + "_fill", FILL)
        t, c = lstar(truth)[104:408, 104:408], lstar(css)[2:78, 2:78]
        t4 = t.reshape(76, 4, 76, 4).mean((1, 3))       # Blender at one sample per mm
        blur = lambda v: _box_blur(v, 4)[6:70, 6:70]
        rows.append((p["name"], p["light"], p["key"], p["fill"], t.mean(), c.mean(), ring_grain(truth, 0.25) if p["name"] == "spun" else grain(truth),
                     ring_grain(css, 1) if p["name"] == "spun" else float((c - _box_blur(c, 8))[12:64, 12:64].std()),
                     float(np.sqrt(((blur(t4) - blur(c)) ** 2).mean()))))
    print(f"  {'':30}{'tone L*':>14}{'grain':>14}{'smooth err':>12}   (Blender, CSS)")
    for n, l, k, f, a, b, ga, gb, e in rows:
        print(f"  {n:12}{l:>8} {k}/{f}  {a:7.1f}{b:7.1f}{ga:7.2f}{gb:7.2f}{e:12.2f}")
    for n in dict.fromkeys(r[0] for r in rows):
        r = np.array([q[4:] for q in rows if q[0] == n])
        print(f"  {n:12} tone RMS error {np.sqrt(((r[:, 0] - r[:, 1]) ** 2).mean()):.2f}   "
              f"grain CSS/Blender {(r[:, 2] * r[:, 3]).sum() / (r[:, 3] ** 2).sum():.3f} (scale alpha by this)   smooth {r[:, 4].mean():.2f}")


if __name__ == "__main__" and sys.argv[1:] == ["score"]:
    score()
elif __name__ == "__main__":
    o = main()
    print({k: v for k, v in o["metal"].items() if k != "points"})
    for x, y, v in o["metal"]["points"]:
        m = o["metal"]
        print(f"  {x:5.2f} {y:5.2f}  blender {v:.3f}  fit {lobe([m['base'], m['peak'], m['narrow'], m['wide']], x, y):.3f}")
    print(o["rubber"])
    for k, v in o["grain_rms_lstar"].items():
        print(f"  {k:22}", v)
