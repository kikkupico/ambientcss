"""Fit the studio look's CSS numbers to the bare renders of studio_drive.py.

    python3 studio_fit.py <bare turn 0> <bare turn 45>

Everything is fitted in sRGB, the space CSS composites in. Lengths are CSS px.
"""
import sys
import numpy as np
from PIL import Image

D = 2                                      # css px per fitting cell (render is 2 px/css px)
W, H = 600 // D, 448 // D
load = lambda p: np.asarray(Image.open(p).convert("RGB").crop((0, 0, 1200, 896)).resize((W, H), Image.BOX), float)
A, B = load(sys.argv[1]), load(sys.argv[2])
Y, X = np.mgrid[0:H, 0:W] * D + D / 2
LAMPS = ((0.0, -1.0), (-np.sqrt(.5), -np.sqrt(.5)))


def rr(x0, y0, x1, y1, r, grow=0.0):
    """Coverage of a rounded box, grown like a box-shadow spread."""
    x0, y0, x1, y1, r = x0 - grow, y0 - grow, x1 + grow, y1 + grow, max(r + grow, .01)
    qx, qy = np.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2 + r, np.abs(Y - (y0 + y1) / 2) - (y1 - y0) / 2 + r
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    return np.clip(.5 - d / D, 0, 1)


PAD = 160                                  # cells, so blurs do not wrap
fy, fx = np.fft.fftfreq(H + 2 * PAD)[:, None], np.fft.rfftfreq(W + 2 * PAD)[None]


def blur(m, css):
    s = css / 2 / D                        # CSS blur radius is two sigma
    k = np.exp(-2 * np.pi ** 2 * s * s * (fx ** 2 + fy ** 2))
    return np.fft.irfft2(np.fft.rfft2(np.pad(m, PAD, mode="edge")) * k, (H + 2 * PAD, W + 2 * PAD))[PAD:-PAD, PAD:-PAD]


def search(f, p, step, n=700, seed=1):
    rng, p, best = np.random.default_rng(seed), np.array(p, float), f(p)
    step = np.array(step, float)
    for i in range(n):
        q = p + step * rng.normal(size=p.size) * (rng.random(p.size) < .5) * (1 - .9 * i / n)
        e = f(q)
        if e < best:
            p, best = q, e
    return p, best


CH, TR = (91, -300, 1200, 379, 66), (133.5, 108.5, 1100, 334.5, 33)
M1, M2 = (135, 110.5, 449.5, 332, 31), (454, 110.5, 900, 332, 31)
face = (rr(*CH, grow=-5) > .99) & (rr(*TR, grow=3) < .01)

# --- the fade: chassis face, gain over its dimmest tone along the lamp's axis
print("FADE  px along the lamp axis from frame centre, face rgb")
curves = []
for img, (lx, ly) in zip((A, B), LAMPS):
    t = (X - 300) * -lx + (Y - 224) * -ly
    far = face & (Y < 105)
    if lx:                                 # the strips beside and below too
        far = face & ((Y < 105) | (X < 125))
    ts, out = np.arange(-320, 330, 40), []
    for a in ts:
        m = (far | (face & (Y > 350))) & (np.abs(t - a) < 6)
        out.append(np.median(img[m], 0) if m.sum() > 15 else [np.nan] * 3)
    curves.append(np.array(out))
    print(f"  lamp {lx:+.2f},{ly:+.2f}")
    for a, o in zip(ts, out):
        print(f"   {a:5d}", np.round(o, 1))

# one curve: v = floor + span * exp(-(t+224)/len), fitted over both lamps
obs = []
for img, (lx, ly) in zip((A, B), LAMPS):
    t = (X - 300) * -lx + (Y - 224) * -ly
    m = face & ((Y < 100) | (X < 122) | (Y > 355)) & (X < 520)
    obs.append((t[m][::7], img[m][::7]))
def fade(p, t):
    p = np.asarray(p, float)
    return p[None, 0:3] + p[None, 3:6] * np.exp(-(t[:, None] + 224) / p[6])
fit_all = lambda p, sets: np.sqrt(np.mean([np.mean((fade(p, t) - v) ** 2) for t, v in sets]))
for name, sets in (("both", obs), ("top only", obs[:1]), ("45 only", obs[1:])):
    p, e = search(lambda p: fit_all(p, sets) + (1e3 if p[6] < 20 else 0), [22, 25, 34, 40, 42, 45, 200], [3, 3, 3, 3, 3, 3, 30], 2500)
    print(f"  exp fit {name}: floor {np.round(p[:3],1)} span {np.round(p[3:6],1)} length {p[6]:.0f}  rms {e:.2f}")

# --- shadows: two blurred copies of the caster, black, moved away from the lamp
def shade(p, box, lamp):
    out = 1.0
    for o, b, g, a in np.reshape(p, (-1, 4)):
        lx, ly = lamp
        x0, y0, x1, y1, r = box
        out = out * (1 - a * blur(rr(x0 - lx * o, y0 - ly * o, x1 - lx * o, y1 - ly * o, r, g), max(b, .5)))
    return out


def shadow(name, box, masks, start, base):
    def err(p, full=False):
        q = np.reshape(p, (-1, 4))
        if (q[:, 1] < 1).any() or (q[:, 3] < 0).any() or (q[:, 3] > 1).any() or (q[:, 0] < 0).any() or (box[4] + q[:, 2] < 1).any():
            return 1e6
        es = []
        for img, lamp, m in zip((A, B), LAMPS, masks):
            T, v = shade(p, box, lamp)[m], img[m].mean(1)
            # the unshadowed face: a plane-ish ramp solved for each time
            t = ((X - 300) * -lamp[0] + (Y - 224) * -lamp[1])[m] / 200
            G = np.stack([np.ones_like(t), t, t * t], 1) * T[:, None]
            c = np.linalg.lstsq(G, v, rcond=None)[0]
            es.append(np.mean((G @ c - v) ** 2))
            if full:
                print(f"    lamp {lamp[0]:+.2f} rms {np.sqrt(es[-1]):.2f}  no-shadow rms {np.std(v):.2f}")
        return np.sqrt(np.mean(es))
    p, e = min((search(err, start, [6, 8, 3, .12] * (len(start) // 4), 260, s) for s in (1, 2)), key=lambda r: r[1])
    print(f"SHADOW {name}: rms {e:.2f} of 255"); err(p, True)
    for o, b, g, a in np.reshape(p, (-1, 4)):
        print(f"    offset {o:.1f}  blur {b:.1f}  spread {g:.1f}  alpha {a:.2f}")


knob = (251, 173.5, 348.6, 271.1, 48.8)
holes = [(407, 129.5, 431, 299, 12), (154, 286.5, 230, 317.5, 15.5), (355.5, 286.5, 386.5, 317.5, 15.5), (155, 128.6, 181, 154.6, 13)]
clear = (rr(*M1, grow=-5) > .99) & (rr(*knob, grow=2.5) < .01)
for h in holes:
    clear &= rr(*h, grow=4 if h is not holes[3] else 26) < .01
shadow("large knob", knob, (clear, clear), [12, 30, 0, .3, 30, 70, 0, .4], None)
tiny = (155, 128.6, 181, 154.6, 13)
near = (rr(*M1, grow=-5) > .99) & (rr(*tiny, grow=2.5) < .01) & (rr(*tiny, grow=30) > .5)
shadow("small knob", tiny, (near, near), [3, 5, 0, .3, 9, 14, 0, .5], None)
desk = rr(*CH, grow=3) < .01


def desk_err(p, full=False):
    q, length = np.reshape(p[:8], (-1, 4)), p[8]
    if (q[:, 1] < 1).any() or (q[:, 3] < 0).any() or (q[:, 3] > 1).any() or (q[:, 0] < 0).any() or length < 40:
        return 1e6
    G, v = [], []
    for img, lamp in zip((A, B), LAMPS):
        t = ((X - 300) * -lamp[0] + (Y - 224) * -lamp[1])[desk]
        T = shade(p[:8], CH, lamp)[desk]
        G.append(np.stack([T, T * np.exp(-(t + 224) / length)], 1))
        v.append(img[desk])
    G, v = np.concatenate(G), np.concatenate(v)
    c = np.linalg.lstsq(G, v, rcond=None)[0]
    if full:
        print(f"  floor {np.round(c[0], 1)} span {np.round(c[1], 1)} length {length:.0f}")
    return np.sqrt(np.mean((G @ c - v) ** 2))


p, e = min((search(desk_err, [55, 54, 7, .26, 80, 85, 11, .2, 200], [8, 10, 4, .1, 12, 20, 6, .1, 30], 300, s) for s in (1, 2)), key=lambda r: r[1])
print(f"DESK, one fade for both lamps: rms {e:.2f}"); desk_err(p, True)
for o, b, g, a in np.reshape(p[:8], (-1, 4)):
    print(f"    offset {o:.1f}  blur {b:.1f}  spread {g:.1f}  alpha {a:.2f}")
