"""Test shapes for the v4 classes: plain geometry, one property at a time.

    blender -b -P v4/shapes.py -- <sheet> <out dir> [--paint dark|pale] [--samples 64]

Every sheet is shot once per light: the lamp alone at each distance and turn,
and the room alone, then the lamp halfway up to overhead and overhead. Light adds, so any key/fill mix is a sum of these. Files
are raw light, <sheet>-<paint>-<light>.npy, and `empty` is the bare panel that
turns a shot into "share of the light left".
"""

import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import bpy
import skeuo_kit as kit
from v4.stage import Cuts, body, disc, finish, lacquer, shoot, studio, window

TOP = 40.0
PAINT = {"dark": (0.045,) * 3, "pale": (0.80,) * 3}
LIGHTS = [(f"key{d}-{t}", dict(key=1.0, fill=0.0, distance=d / 2, turn=t)) for d in (0, 1, 2) for t in (0, 45, 90)] \
    + [("fill", dict(key=0.0, fill=1.0))] \
    + [(f"key{d}-{t}-lean{round(lean * 100)}", dict(key=1.0, fill=0.0, distance=d / 2, turn=t, lean=lean))
       for d in (0, 1, 2) for lean, t in ((0, 0), (.5, 0), (.5, 45))]

# Heights: round and square, centre x, y, size, height
CASTERS = [(70, 70, 48, 2), (190, 70, 48, 4), (310, 70, 48, 8), (440, 70, 48, 16),
           (90, 230, 48, 32), (260, 240, 96, 24), (430, 230, 24, 24), (520, 230, 24, 8)]
SQUARES = [(80, 380, 52, 5), (230, 380, 52, 12), (390, 380, 52, 24)]


def panel(paint):
    m = finish("Paint", PAINT[paint], .46)
    body("Panel", (-900, -900, 1500, 1350), 10, 0, TOP, [m], 1)
    return m


def empty(m):
    pass


def heights(m):
    for x, y, d, h in CASTERS:
        body("Round", disc(x, y, d / 2), d, TOP - 1, TOP + h, [m], min(1.2, h / 2))
    for x, y, d, h in SQUARES:
        body("Square", (x - d / 2, y - d / 2, x + d / 2, y + d / 2), 5, TOP - 1, TOP + h, [m], 1.2)

# Narrow for their height, as stems and machined knobs are (.amb-tall): centre x, y, diameter, height
TALL = [(60, 90, 32, 31), (170, 90, 25, 31), (280, 90, 32, 20), (390, 90, 52, 21), (510, 90, 16, 31),
        (60, 290, 16, 10), (170, 290, 40, 50), (280, 290, 24, 16), (390, 290, 12, 15), (510, 290, 64, 40)]


def tall(m):
    for x, y, d, h in TALL:
        body("Round", disc(x, y, d / 2), d, TOP - 1, TOP + h, [m], 1.2)


# Floating (--amb-elevation): centre x, y, size, thickness, underside
FLOATS = [(80, 80, 60, 4.5, 8), (230, 80, 60, 4.5, 16), (400, 80, 60, 4.5, 24), (530, 80, 60, 1, 8),
          (100, 270, 110, 4.5, 8), (290, 270, 110, 4.5, 24), (480, 270, 110, 1, 16)]


def floats(m):
    for x, y, d, t, up in FLOATS:
        body("Sheet", (x - d / 2, y - d / 2, x + d / 2, y + d / 2), 8, TOP + up, TOP + up + t, [m], .4)


# Openings: centre x, y, width, height, corner radius, depth, lip, cap (gap, proud) or None
OPENINGS = [(60, 60, 60, 60, 4, 3, 0, None), (150, 60, 60, 60, 4, 8, 0, None), (240, 60, 60, 60, 4, 20, 0, None),
            (330, 60, 60, 60, 30, 8, 0, None), (420, 60, 60, 60, 4, 8, 1.2, None), (520, 60, 14, 80, 7, 14, 1, None),
            (70, 180, 60, 60, 4, 9, .4, (1.6, 5)), (170, 180, 60, 60, 4, 9, .4, (1.6, 0)), (270, 180, 60, 60, 4, 9, .4, (4, 5)),
            (370, 180, 60, 60, 30, 9, .4, (1.6, 2)), (490, 180, 120, 60, 4, 9, .4, (1, 3))]
# Curved faces, 4 mm plus the curve proud: centre x, y, diameter, sink (+ dish, - dome)
CURVES = [(60, 290, 60, 1.5), (150, 290, 60, 3), (240, 290, 60, 6), (330, 290, 60, -1.5), (420, 290, 60, -3), (510, 290, 60, -6)]
# Edges, 5 proud: centre x, y, size, corner radius, round-over, finish
EDGES = [(50 + 80 * i, 395, 60, 30 if i in (2, 5) else 8, w, k)
         for i, (w, k) in enumerate(((1, "paint"), (2, "paint"), (1.5, "paint"), (1, "satin"), (1, "cut"), (1, "cut"), (2, "cut")))]


def forms(m):
    f = {"satin": finish("Satin", (.32, .33, .35), .32, 1.0), "cut": finish("Cut", (.62, .63, .66), .22, 1.0), "paint": m}
    for o in list(bpy.data.objects):
        if o.name.startswith("Panel"):
            top = o
    cuts = Cuts(top, TOP)
    for x, y, w, h, r, depth, lip, cap in OPENINGS:
        box = (x - w / 2, y - h / 2, x + w / 2, y + h / 2)
        cuts.add(box, r, depth, lip)
        if cap:
            g, proud = cap
            body("Cap", (box[0] + g, box[1] + g, box[2] - g, box[3] - g), max(r - g, 3), TOP - depth + 1, TOP + proud, [m], 1.2)
    cuts.apply()
    for x, y, d, sink in CURVES:
        body("Curve", disc(x, y, d / 2), d, TOP - 1, TOP + 4 + abs(sink), [m], .8, dish=sink)
    for x, y, d, r, w, k in EDGES:
        body("Edge", (x - d / 2, y - d / 2, x + d / 2, y + d / 2), r, TOP - 1, TOP + 5, [m, f[k]], w, rim=1)


# Finishes: centre x, y, size, round, finish; slabs 5 proud, each with its own origin (spun turns about it)
FINISHES = [(70, 80, 100, 0, "brushed"), (190, 80, 100, 1, "spun"), (310, 80, 100, 0, "blasted"), (430, 80, 100, 0, "shiny"),
            (70, 360, 100, 0, "brushed"), (190, 360, 100, 1, "spun"), (310, 360, 100, 0, "blasted"), (430, 360, 100, 0, "shiny")]


def finishes(m):
    import amb_params as ap
    from mathutils import Matrix, Vector
    for x, y, d, rnd, kind in FINISHES:
        box = disc(x, y, d / 2) if rnd else (x - d / 2, y - d / 2, x + d / 2, y + d / 2)
        mat = ap.material_for(ap.amb(mat="shiny"), albedo=.4) if kind == "shiny" else ap.grain_material(kind, .49 if kind != "blasted" else ap.RUBBER_ALBEDO, kind)
        body(kind.title(), box, d if rnd else 8, TOP - 1, TOP + 5, [mat], 1)
        o = next(o for o in bpy.data.objects if o.name.startswith(kind.title()) and o.location.length == 0)
        c = sum((Vector(v.co) for v in o.data.vertices), Vector()) / len(o.data.vertices)
        c.z = 0
        o.data.transform(Matrix.Translation(-c))
        o.location = c


# Gloss, lit by nothing but its window: centre x, y, size, round, slope at the rim across and down (+ dome, - dish)
GLOSS = [(80, 90, 104, 0, 0, 0), (215, 90, 104, 1, 0, 0), (350, 90, 104, 1, .2, .2), (485, 90, 104, 0, .4, .4), (60, 230, 48, 0, 0, 0),
         (215, 230, 104, 1, -.2, -.2), (350, 230, 104, 0, -.4, -.4), (485, 230, 104, 0, -.3, 0), (90, 360, 130, 1, 0, 0), (300, 365, 130, 1, .1, .1), (500, 365, 130, 1, -.1, -.1)]


def gloss(m):
    for x, y, d, rnd, cx, cy in GLOSS:
        box = disc(x, y, d / 2) if rnd else (x - d / 2, y - d / 2, x + d / 2, y + d / 2)
        body("Gloss", box, d if rnd else 8, TOP - 1, TOP + 5, [lacquer(x, y, d / 2, (cx, cy))], 1)


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("sheet")
    a.add_argument("out")
    a.add_argument("--paint", default="pale")
    a.add_argument("--samples", type=int, default=64)
    a.add_argument("--only", default="")
    a = a.parse_args(sys.argv[sys.argv.index("--") + 1:])
    for name, light in LIGHTS:
        if name.endswith("-90") and a.sheet != "finishes":
            continue
        if a.sheet == "gloss" and name != "key0-0":   # it is lit by its window, not by these
            continue
        if a.only and a.only not in name:
            continue
        kit.reset_scene()
        globals()[a.sheet](panel(a.paint))
        if a.sheet == "gloss":
            studio(key=0, fill=0)
            window()
        else:
            studio(**light)
        shoot(os.path.join(a.out, "gloss.npy" if a.sheet == "gloss" else f"{a.sheet}-{a.paint}-{name}.npy"), a.samples)
