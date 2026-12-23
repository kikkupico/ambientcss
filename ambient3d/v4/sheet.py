"""Every v4 part on one panel:

    blender -b -P v4/sheet.py -- [--out x.png] [--samples 96] [--scale 2]
        [--turn 28] [--key .68] [--fill .2] [--crop x0,y0,x1,y1]
"""

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import skeuo_kit as kit
from v4 import parts as p
from v4.stage import Cuts, body, finish, mark, shoot, studio, text

TOP = 40.0


def build(dark=False):
    f = p.Finishes(dark)
    desk = (0.035, 0.037, 0.043) if dark else (0.42, 0.42, 0.425)
    body("Desk", (-1500, -1500, 2100, 2100), 10, -10, 0, [finish("Desk", desk, .6)], 1)
    panel = body("Panel", (32, 22, 568, 426), 16, 2, TOP, [f.alu, f.lining], 1.6)
    cuts = Cuts(panel, TOP)

    for x, m, v, name in ((88, f.accent, .5, "GAIN"), (168, f.white, .36, "HIGH"), (248, f.grey, .62, "MID"), (328, f.black, .5, "LOW")):
        text(name, x, 49, 9, TOP, f.on(f.alu))
        p.knob(f, x, 96, TOP, 64, m, v)
    for x, a, b in ((398, f.black, f.accent), (438, f.white, f.black)):
        p.core_knob(f, x, 70, TOP, 25, a, .5)
        p.core_knob(f, x, 116, TOP, 25, b, .3)
    p.encoder(f, 510, 94, TOP, 52)

    key = lambda x, y, w, h, m, **k: p.key(f, cuts, (x, y, x + w, y + h), TOP, m, **k)
    for i, (m, lab, on) in enumerate(((f.pale, "A", True), (f.black, "7", False), (f.black, "8", True))):
        key(56 + i * 64, 176, 52, 52, m, label=lab, size=13, lamp=on)
    for i, (m, lab) in enumerate(((f.black, "CUE"), (f.accent, "REC"), (f.white, "FX"))):
        key(56 + i * 64, 244, 52, 27, m, label=lab, size=9)

    for x, v, m in ((276, .62, f.grey), (334, .34, f.white)):
        p.fader(f, cuts, x, 166, 286, TOP, v, 32, m)
    p.slide_switch(f, cuts, (376, 172, 432, 200), TOP, True)
    p.slide_switch(f, cuts, (376, 216, 432, 244), TOP, False)
    p.round_key(f, cuts, 404, 276, TOP, 40)

    z = p.screen(f, cuts, (458, 164, 546, 296), TOP)
    text("087", 502, 184, 15, z, f.screen)
    for i in range(12):
        for j, n in enumerate((8, 11, 10, 7)):
            if i < n:
                mark(478 + j * 16, 280 - i * 7, 11, 4.4, z, f.screen)

    for i, (glyph, m) in enumerate((("o", f.accent), (">", f.on(f.alu)), ("s", f.on(f.alu)))):
        x = 56 + i * 82
        key(x, 322, 80, 74, f.alu, r=3, proud=3.0, gap=.9)
        if glyph == "o":
            body("Dot", (x + 34, 340, x + 46, 352), 6, TOP + 2, TOP + 3.05, [m], .05)
        elif glyph == "s":
            body("Stop", (x + 35, 341, x + 45, 351), .3, TOP + 2, TOP + 3.05, [m], .05)
        else:
            for k in range(11):
                mark(x + 35.5 + k, 346, 1.05, 11 - k, TOP + 3.0, m)
    p.grille(f, cuts, (334, 330, 542, 390), 8)
    cuts.apply()


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--out", default=os.path.join(kit.__file__.rsplit("/", 1)[0], "out", "v4-sheet.png"))
    a.add_argument("--samples", type=int, default=96)
    a.add_argument("--scale", type=float, default=2)
    a.add_argument("--turn", type=float, default=28)
    a.add_argument("--key", type=float, default=.68)
    a.add_argument("--fill", type=float, default=.20)
    a.add_argument("--distance", type=float, default=1, help="lamp, 0 near to 1 far")
    a.add_argument("--dark", action="store_true")
    a.add_argument("--crop", default=None)
    a = a.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    kit.reset_scene()
    build(a.dark)
    studio(a.key, a.fill, a.turn, a.distance)
    shoot(a.out, a.samples, a.scale, tuple(map(float, a.crop.split(","))) if a.crop else None)
