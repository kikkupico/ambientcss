"""Ambient v4 parts, built the way real hardware is.

Proportions are measured from flat-on product photographs, with heights from
the matching side views; `D` is a part's own width. Each part goes on a panel
whose face is at `top`; openings are collected in that panel's `Cuts`.
"""

import math

from v4.stage import body, disc, finish, ink, mark, text


class Finishes:
    def __init__(self, dark=False):
        blast = dict(grain=0.035, grain_size=0.55)
        mould = dict(grain=0.02, grain_size=0.9)
        self.alu = finish("Aluminium", (0.84, 0.84, 0.835), 0.46, 0.35, **blast)
        if dark:
            self.alu = finish("Anodised", (0.034, 0.037, 0.045), 0.42, 0.35, **blast)
        self.dark = dark
        self.lining = finish("Lining", (0.012, 0.012, 0.013), 0.5)
        self.white = finish("White", (0.82, 0.815, 0.80), 0.42, **mould)
        self.pale = finish("Pale", (0.56, 0.555, 0.55), 0.42, **mould)
        self.grey = finish("Grey", (0.17, 0.17, 0.175), 0.42, **mould)
        self.black = finish("Black", (0.016, 0.016, 0.018), 0.38, **mould)
        self.accent = finish("Accent", (0.90, 0.062, 0.004), 0.42, **mould)
        self.ink, self.ink_pale = finish("Ink", (0.02, 0.02, 0.022), 0.6), finish("InkPale", (0.80, 0.80, 0.79), 0.6)
        self.glass = finish("Glass", (0.006, 0.006, 0.007), 0.08)
        self.lamp, self.lamp_off = ink("Lamp", (1.0, 0.045, 0.012), 1.9), finish("LampOff", (0.05, 0.045, 0.045), 0.25)
        self.screen = ink("Screen", (1.0, 0.16, 0.015), 1.0)

    def on(self, m):
        """The print that reads on a finish."""
        return self.ink if m in (self.white, self.pale) or (m is self.alu and not self.dark) else self.ink_pale


def turned(cx, cy, d, value, sweep=270.0):
    """Unit vector, y down, of a pointer at `value`."""
    a = math.radians(-sweep / 2 + sweep * value)
    return math.sin(a), -math.cos(a), 90 - math.degrees(a)


def knob(f, cx, cy, top, D=64, m=None, value=0.5):
    """Skirt and stem. Stem .5 D wide, .58 D tall over a skirt .09 D thick,
    which floats a hair off the panel so its edge has a dark line under it."""
    m = m or f.white
    s, zs = D / 64, top + 0.095 * D
    body("Shank", disc(cx, cy, D * .44), D, top - 1, top + 1.2 * s, [f.lining], 0.2)
    body("Skirt", disc(cx, cy, D / 2), D, top + 0.9 * s, zs, [m], 1.3 * s, dish=0.9 * s)
    body("Stem", disc(cx, cy, D * .25), D, zs - 2 * s, top + .58 * D, [m], 1.5 * s, draft=.5 * s, dish=.35 * s)
    ux, uy, ang = turned(cx, cy, D, value)
    # A key let into the stem, standing over the skirt
    r = D * .315
    k = mark(cx + ux * r, cy + uy * r, D * .15, D * .115, zs - 1.2 * s, f.white if m in (f.black, f.grey, f.accent) else f.grey, ang, height=.22 * D)
    return k


def core_knob(f, cx, cy, top, D=30, core=None, value=0.5):
    """Small machined knob: an aluminium tube round a coloured core, its
    pointer a slot cut through the wall. Taller than it is wide."""
    core = core or f.accent
    z = top + 1.25 * D
    body("Core", disc(cx, cy, D * .27), D, top, z - .06 * D, [core], 0.5)
    from v4.stage import Cuts
    tube = body("Tube", disc(cx, cy, D / 2), D, top + .4, z, [f.alu, core], .045 * D)
    c = Cuts(tube, z)
    c.add(disc(cx, cy, D * .235), D, .10 * D, lip=.35)
    c.apply()
    ux, uy, ang = turned(cx, cy, D, value)
    mark(cx + ux * D * .35, cy + uy * D * .35, D * .30, D * .11, z, core, ang, height=.06)


def encoder(f, cx, cy, top, D=52, m=None):
    """Endless encoder: fine knurl, smooth cap, on a seated ring with a seam."""
    m = m or f.white
    ring = D * .86
    body("RingGap", disc(cx, cy, ring), D, top - 1, top + .12, [f.lining], .05)
    body("Ring", disc(cx, cy, ring - .8), D, top - 1, top + .5, [f.alu], .5)
    body("Knurl", disc(cx, cy, D / 2), D, top + 1.2, top + .40 * D, [m], .8, wall=lambda t: .06 * (0.5 + 0.5 * math.cos(60 * t)) ** 1.4)
    body("Cap", disc(cx, cy, D * .455), D, top + .38 * D, top + .50 * D, [m], 1.6, dish=.5)


def key(f, cuts, box, top, m=None, r=4.0, proud=5.0, gap=1.6, label=None, size=8, lamp=None):
    """Cap in a tight, square-shouldered opening. Low, softly rounded,
    flat on top."""
    m = m or f.black
    x0, y0, x1, y1 = box
    cuts.add(box, 1.6, 9, lip=.35)
    body("Key", (x0 + gap, y0 + gap, x1 - gap, y1 - gap), r, top - 8, top + proud, [m], 1.5, draft=.25)
    if label:
        text(label, (x0 + x1) / 2, (y0 + y1) / 2, size, top + proud, f.on(m))
    if lamp is not None:
        led(f, cuts, (x0 + x1) / 2, y0 - 9, top, lamp)


def round_key(f, cuts, cx, cy, top, D=44, m=None):
    m = m or f.alu
    cuts.add(disc(cx, cy, D / 2), D, 9, lip=.4)
    body("RoundKey", disc(cx, cy, D / 2 - 1.1), D, top - 8, top + 1.6, [m], 1.2, dish=2.2)


def led(f, cuts, cx, cy, top, on=True, D=6.4):
    cuts.add(disc(cx, cy, D / 2), D, 4, lip=.5)
    body("Led", disc(cx, cy, D / 2 - .15), D, top - 3.5, top - .5, [f.lamp if on else f.lamp_off], .8, dish=-.5)


def fader(f, cuts, cx, y0, y1, top, value=.5, D=32, m=None):
    """A narrow slot with a rolled lip and a round post riding over it. The
    index line is printed on the panel, and shows either side of the cap."""
    m = m or f.grey
    w = D * .30
    cuts.add((cx - w / 2, y0, cx + w / 2, y1), w / 2, 14, lip=1.0)
    y = y1 - D * .35 - (y1 - y0 - D * .7) * value
    mark(cx, (y0 + y1) / 2, D * 1.6, .8, top, f.on(f.alu))
    body("Post", disc(cx, y, D * .14), D, top - 10, top + 5, [f.lining], .3)
    body("FaderCap", disc(cx, y, D / 2), D, top + 3.5, top + D * .62, [m], 1.5, draft=.8, dish=.9)


def slide_switch(f, cuts, box, top, on=True, m=None):
    """Sled in a scooped trough: two positions, colour showing when it is on."""
    m = m or f.accent
    x0, y0, x1, y1 = box
    h = y1 - y0
    cuts.add(box, 3, 10, lip=.6)
    body("Trough", (x0 + .3, y0 + .3, x1 - .3, y1 - .3), 2.6, top - 9.5, top - 6, [m if on else f.grey], .3)
    x = x1 - h * .5 - 2 if on else x0 + h * .5 + 2
    body("Sled", (x - h * .42, y0 + 2, x + h * .42, y1 - 2), 4, top - 6, top + 5.5, [m if on else f.pale], 1.8, draft=.5)


def screen(f, cuts, box, top):
    """Glass a touch under the panel, its picture under the glass."""
    x0, y0, x1, y1 = box
    cuts.add(box, 5, 5, lip=.5)
    body("Glass", (x0 + .5, y0 + .5, x1 - .5, y1 - .5), 4.6, top - 4.5, top - .9, [f.glass], .3)
    return top - .86


def grille(f, cuts, box, pitch=8.0, D=4.4):
    x0, y0, x1, y1 = box
    nx, ny = round((x1 - x0) / pitch), round((y1 - y0) / pitch)
    for i in range(nx + 1):
        for j in range(ny + 1):
            cuts.add(disc(x0 + i * (x1 - x0) / nx, y0 + j * (y1 - y0) / ny, D / 2), D, 7, lip=.4, segs=6)
