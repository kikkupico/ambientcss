"""Fit the shadow of a part of height h to the `heights` sheets, in the form CSS
draws it:

    python3 v4/fit_shadow.py <dir of .npy> <0|1|2 lamp distance> [overhead]

    light left = prod(1 - s^e * A_i * copy_i) * prod(1 - (1 - s) * B_j * room_j)
                 * (1 + s * G * glow)

s is the lamp's share of the light. copy_i is the part's outline moved f_i of the
way along its shadow (cot * h, from where the lamp stands), blurred and grown
with f_i * h: together a streak. The room's two are blurs in place, fitted on
their own to .2 of 255. The glow is the light the part throws back at the lamp's
side. One set of numbers does for every height, size, outline, turn and mix.
Real shadows fan out from the lamp and lengthen away from it; a part in CSS does
not know where it is, so the fit allows for that and the CSS uses the centre's.
Judged as seen, on paint of tone 230.
"""
import re
import sys
import numpy as np

D, W, H, PAD = 4, 150, 112, 36
src, dist, over = sys.argv[1], int(sys.argv[2]), "overhead" in sys.argv
text, ns = open(__file__.replace("fit_shadow", "shapes")).read(), {}
exec(re.search(r"CASTERS = .*?\]\nSQUARES = .*?\n", text, re.S).group(0), ns)
BOX = [(x - d / 2, y - d / 2, x + d / 2, y + d / 2, d / 2, h) for x, y, d, h in ns["CASTERS"]] + \
      [(x - d / 2, y - d / 2, x + d / 2, y + d / 2, 5, h) for x, y, d, h in ns["SQUARES"]]
Y, X = np.mgrid[0:H + 2 * PAD, 0:W + 2 * PAD] * float(D) + D / 2 - PAD * D
fy, fx = np.fft.fftfreq(H + 2 * PAD)[:, None], np.fft.rfftfreq(W + 2 * PAD)[None]
F2 = -2 * np.pi ** 2 * (fx ** 2 + fy ** 2)
REACH = 1 + .8 * dist
FAN = (.2, .7, 1.0)[dist]
FRAC = (.3, .65, 1.0)
ROOM = ((1.15, .2, .23, .19), (4.46, 2.4, .50, .06))
SHARES = (.92, .6, .2)


def cell(a):
    return a[:H * 2 * D, :W * 2 * D].reshape(H, 2 * D, W, 2 * D).mean((1, 3))


def cover(x0, y0, x1, y1, r):
    r = min(max(r, .01), (x1 - x0) / 2, (y1 - y0) / 2)
    qx, qy = np.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2 + r, np.abs(Y - (y0 + y1) / 2) - (y1 - y0) / 2 + r
    return np.clip(.5 - (np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r) / D, 0, 1)


def soft(b, dx, dy, g, bl):
    x0, y0, x1, y1, r, _ = b
    if x1 - x0 + 2 * g < 1:
        return 0.0
    s = max(bl / 2 / D, .2)
    return np.fft.irfft2(np.fft.rfft2(cover(x0 + dx - g, y0 + dy - g, x1 + dx + g, y1 + dy + g, r + g)) * np.exp(F2 * s * s), X.shape)[PAD:-PAD, PAD:-PAD]


def ray(b, lamp):
    L, z = 390 * REACH, 215 * REACH - 40
    x, y = (b[0] + b[2]) / 2 - 300, (b[1] + b[3]) / 2 - 224
    if over:
        return x / np.hypot(L, z), y / np.hypot(L, z)
    along, across = x * -lamp[0] + y * -lamp[1], x * -lamp[1] - y * -lamp[0]
    f, s = (L + along) / z, FAN * across / z
    return -lamp[0] * f + -lamp[1] * s, -lamp[1] * f + lamp[0] * s


free = np.ones((H, W), bool)
for x0, y0, x1, y1, r, h in BOX:
    free &= cover(x0 - 3, y0 - 3, x1 + 3, y1 + 3, r + 3)[PAD:-PAD, PAD:-PAD] < .01
left = lambda n: cell(np.load(f"{src}/heights-pale-{n}.npy")) / cell(np.load(f"{src}/empty-pale-{n}.npy"))
Tf = left("fill")
shots = [((-np.sin(np.radians(t)), -np.cos(np.radians(t))), left(f"key{dist}-{t}" + "-lean0" * over)) for t in ((0,) if over else (0, 45))]
seen = lambda T: 230 * np.maximum(T, 1e-4) ** .4167
room = [soft(b, 0, 0, g * b[5], k * b[5] + k0) * B for k, k0, g, B in ROOM for b in BOX]
NAMES = "blur b0 spread A1 A2 A3 e glow-offset glow-blur glow-spread glow".split()


def model(p, lamp):
    bl, b0, g, *A, e, go, gb, gs, G = p
    dark, glow = [], []
    for b in BOX:
        h, (dx, dy) = b[5], ray(b, lamp)
        dark += [a * soft(b, dx * f * h, dy * f * h, g * f * h, bl * f * h + b0) for f, a in zip(FRAC, A)]
        glow.append(G * soft(b, -dx * go * h, -dy * go * h, gs * h, gb * h + b0))
    for s in SHARES:
        T = 1.0
        for q in dark:
            T = T * (1 - s ** e * q)
        for q in room:
            T = T * (1 - (1 - s) * q)
        for q in glow:
            T = T * (1 + s * q)
        yield s, T


def err(p, full=False):
    if min(p[:2]) < 0 or min(p[3:7]) < 0 or max(p[3:6]) > .98 or p[6] > 4 or min(p[7], p[8], p[10]) < 0 or p[10] > 1.2 or np.abs(p[[2, 9]]).max() > .8:
        return 1e6
    es = []
    for lamp, Tk in shots:
        for s, T in model(p, lamp):
            es.append(((seen(T) - seen(s * Tk + (1 - s) * Tf))[free] ** 2).mean())
    if full:
        print("   rms by share", SHARES, "for each turn:", np.sqrt(es).round(1))
    return float(np.sqrt(np.mean(es)))


p = np.array([[1.29, 3, .3], [1.0, 1, .2], [.5, .5, .15]][dist] + [.4, .5, .6, 1.5, .2, 1.2, .2, .5])
step = np.array([.25, .8, .08, .15, .15, .15, .4, .1, .4, .12, .15])
rng, best, n = np.random.default_rng(1), err(p), 620
for i in range(n):
    q = p + step * rng.normal(size=p.size) * (rng.random(p.size) < .45) * (1 - .9 * i / n)
    if (e := err(q)) < best:
        p, best = q, e
print(f"distance {dist / 2}: rms {best:.2f} of 255  ", "  ".join(f"{k} {v:.2f}" for k, v in zip(NAMES, p)))
err(p, True)
