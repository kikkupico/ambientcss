"""Ground truth for tools/truth: builds each measured page out of solids and renders it.

    node tools/truth/truth.mjs render [name ...]      (which runs this)
    blender -b -P ambient3d/v4/truth.py -- <dir> [--samples 128] <id> ...

Reads <dir>/<id>.json, writes <dir>/<id>.png. Nothing is placed or coloured by hand.
"""
import argparse
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import bpy
from mathutils import Matrix, Vector
import amb_params as ap
import skeuo_kit as kit
from v4 import stage
from v4.stage import Cuts, body, finish

# Light on a face at the middle of the CSS's own scale, for a lamp of 1 at distance 0, .5, 1 (score.py's `face`)
LIFTED = {.5: 1.1262, 0: 1.3902}      # leaning by half and overhead, both at distance .5
RIMS = {"cut": ((.62, .63, .66), .22), "satin": ((.32, .33, .35), .32)}   # as in shapes.py


def lamp(l):
    """CSS light settings as this rig's: key, fill, turn, distance and lean."""
    d, lean = l["distance"], min(1, math.hypot(l["x"], l["y"]))
    if lean > .9:
        ref, lean = (.935 + (.112 - .226 * d) * d) * math.exp(-.2 / (.4 + .23 * d)) + .103 + (.276 - .092 * d) * d, 1
    else:
        assert d == .5, "lifted lamps are only calibrated at distance .5"
        lean = .5 if lean > .25 else 0
        ref = LIFTED[lean]
    turn = math.degrees(math.atan2(-l["x"], -l["y"])) if lean else 0
    return dict(key=l["key"] * .6396 / ref, fill=l["fill"] * .5773, turn=turn, distance=d, lean=lean)


class Paints:
    def __init__(self):
        self.made = {}

    def get(self, color, mat=None):
        key = (*(round(c, 4) for c in color), mat)
        if key not in self.made:
            grey = sum(c * w for c, w in zip(color, (.2126, .7152, .0722)))
            name = f"{mat or 'Paint'}{len(self.made)}"
            self.made[key] = ap.glass_material(name) if mat == "glass" else ap.grain_material(name, grey, mat) if mat else finish(name, color, .46)
        return self.made[key]

    def rim(self, s):
        return finish(s["rim"], *RIMS[s["rim"]], 1.0) if s["rim"] else self.get(s["paint"], s["mat"] if s["mat"] != "shiny" else None)


def centred(o):
    """Grain is laid out from an object's own origin; put that in its middle."""
    c = sum((Vector(q) for q in o.bound_box), Vector()) / 8
    c.z = 0
    o.data.transform(Matrix.Translation(-c))
    o.location = c


def build(d, light):
    """A raised part's height counts from the face its opening is cut in, as in the CSS;
    a sunk one's depth from what it is cut into."""
    p, glossy = Paints(), []
    ground = body("Ground", (-900, -900, 1500, 1350), 10, -60, 0, [p.get(d["ground"])], 1)
    made = []          # per solid: the part to cut into, that part's face, this one's own face, its floor if sunk
    cuts = {}
    # An opening in an opening is a cut of its own: one cutter can't overlap itself
    cutter = lambda part, z, level: cuts.setdefault((part.name, level), Cuts(part, z))

    def cut(part, z, box, r, depth, paint, level=0):
        slots = part.data.materials
        if paint.name not in slots:
            slots.append(paint)
        cutter(part, z, level).add(box, r, depth, lining=slots.find(paint.name))

    for s in d["solids"]:
        host, face, floor, level = made[s["on"]] if s["on"] >= 0 else (ground, 0.0, 0.0, 0)
        (x0, y0, x1, y1), r = s["box"], s["radius"]
        half = min(x1 - x0, y1 - y0) / 2
        middle = ((x0 + x1) / 2, (y0 + y1) / 2)
        if s["height"] < 0:
            depth = face - floor - s["height"]
            under = host.get("thick", 60)
            if depth >= under:
                raise ValueError(f"Error: a well {depth:g} deep goes through a part {under:g} thick")
            cut(host, face, s["box"], r, depth, p.get(s["paint"]), level)
            if s["mat"] == "shiny":
                glossy.append(gloss(s, middle, face - depth, half))
            made.append((host, face, face - depth, level + 1))
            continue
        base = face + s["up"]
        z = base + s["height"]
        low = base if s["up"] else floor - .5
        if s["mat"] == "glass":
            low = max(low, face + .05)
        if s["gap"]:
            g = s["gap"]
            cut(host, face, (x0 - g, y0 - g, x1 + g, y1 + g), r + g, 9, p.get(s["paint"]), level)
            low = face - 8.5
        if s["sink"] >= z - low:
            raise ValueError(f"Error: a dish {s['sink']:g} deep in a part {z - low:g} thick")
        paint = p.get(s["paint"], s["mat"] if s["mat"] != "shiny" else None)
        o = body("Part", s["box"], r if r < half - .1 else 2 * half, low, z, [paint, p.rim(s)], min(s["edge"], s["height"] * .9), dish=s["sink"], rim=1)
        if s["mat"] == "shiny":
            o.data.materials[0] = o.data.materials[1] = lacquer(s, middle, half)
            glossy.append(o)
        elif s["mat"] in ("brushed", "spun", "blasted"):
            centred(o)
        o["thick"] = z - low
        made.append((o, z, z, 0))
    for c in cuts.values():
        c.apply()
    if glossy:
        stage.window(light["key"], glossy)


def lacquer(s, middle, half):
    """Crowned alike both ways, across towards the window, as the CSS has it."""
    a = math.radians(stage.WINDOW)
    x, y = abs(math.sin(a)), abs(math.cos(a))
    x0, y0, x1, y1 = s["box"]
    reach = ((x1 - x0) / 2 * x + (y1 - y0) / 2 * y) / (x + y)
    return stage.lacquer(*middle, reach, color=s["paint"])


def gloss(s, middle, z, half):
    import bmesh
    bm = bmesh.new()
    stage.skin(bm, [(stage.rrect(s["box"], s["radius"]), z + q, 0) for q in (-.2, .012)])
    return stage.mesh_object("Gloss", bm, [lacquer(s, middle, half)])


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("dir")
    a.add_argument("ids", nargs="+")
    a.add_argument("--samples", type=int, default=128)
    a = a.parse_args(sys.argv[sys.argv.index("--") + 1:])
    for i in a.ids:
        d = json.load(open(f"{a.dir}/{i}.json"))
        kit.reset_scene()
        build(d, d["light"])
        stage.studio(**lamp(d["light"]), tint=(1, 1, 1))
        # studio() lights a panel whose face is at 40
        for o in bpy.data.objects:
            if o.type == "LIGHT":
                m = o.matrix_basis.copy()
                m.translation.z -= 40
                o.matrix_world = m
        bpy.context.scene.cycles.blur_glossy = 0
        stage.shoot(f"{a.dir}/{i}.png", a.samples)
