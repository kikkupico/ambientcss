"""Numbers for one plate frame, render or screenshot alike (256px, 2 px/mm).

    python3 fit/compare.py a.png b.png ...

tone     mean linear value of the plate
wedge    spun: bearing of the brightest diameter (45 = towards a top-left lamp)
contrast spun: brightest over darkest 15-degree sector; width at half height
grain    RMS L* left after a 2mm box blur, and its row/column anisotropy
sweep    RMS L* of what that blur kept, across the plate
"""
import sys

import numpy as np
from PIL import Image


def linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lstar(y):
    return np.where(y > 0.008856, 116 * np.cbrt(y) - 16, 903.3 * y)


def blur(a, k):
    p = np.pad(a, k, mode="edge").cumsum(0).cumsum(1)
    p = np.pad(p, ((1, 0), (1, 0)))
    n = 2 * k + 1
    return (p[n:, n:] - p[:-n, n:] - p[n:, :-n] + p[:-n, :-n]) / n**2


def measure(path):
    im = Image.open(path).convert("RGB")
    if im.width != 256:
        im = im.resize((256, 256), Image.BOX)
    y = linear(np.asarray(im) / 255.0) @ [0.2126, 0.7152, 0.0722]
    yy, xx = np.mgrid[0:256, 0:256]
    x, z = (xx + 0.5 - 128) / 2, (yy + 0.5 - 128) / 2
    r, ang = np.hypot(x, z), np.degrees(np.arctan2(z, x)) % 180
    ring = (r > 12) & (r < 36)
    centres = np.arange(0, 180, 5)
    prof = np.array([y[ring & (np.minimum(abs(ang - c), 180 - abs(ang - c)) <= 7.5)].mean() for c in centres])
    half = (prof.max() + prof.min()) / 2
    L = lstar(y[60:196, 60:196])
    low = blur(L, 4)
    return {
        "tone": y[60:196, 60:196].mean(),
        "wedge": centres[prof.argmax()],
        "contrast": prof.max() / prof.min(),
        "width": 5 * (prof > half).sum(),
        "grain": np.sqrt(((L - low) ** 2).mean()),
        "aniso": np.sqrt((np.diff(L, axis=0) ** 2).mean() / (np.diff(L, axis=1) ** 2).mean()),
        "sweep": low.std(),
    }


if __name__ == "__main__":
    for f in sys.argv[1:]:
        print(f"{f.split('/')[-1]:<26}", "  ".join(f"{k} {v:6.2f}" for k, v in measure(f).items()))
