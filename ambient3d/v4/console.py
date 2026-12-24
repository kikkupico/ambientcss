"""The demo's console, built from its own page and filmed.

    node tools/hero-film/record.mjs measure
    blender -b -P ambient3d/v4/console.py -- day|night [--still] [--frames 66]
        [--samples 96] [--scale 2]

tools/hero-film/measure.js lists what is raised, sunk, printed and lit, in mm.
Nothing is placed or coloured by hand here, so the last frame, seen from
straight above, falls on the CSS pixel for pixel.
"""

import argparse
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.dirname(HERE))

import bmesh
import bpy
from mathutils import Euler, Vector
import skeuo_kit as kit
from v4 import stage
from v4.stage import Cuts, body, finish, ink, mesh_object, rrect, skin

FILM = os.path.join(ROOT, "tools", "hero-film", "out")
BLACK = (.004, .0043, .0055)
DESK = 0.0


class Paints:
    """One material per colour. Print is flat colour, as in the
    CSS, and fades into what it lies on."""

    def __init__(self):
        self.made = {}

    def get(self, color, light=False, metal=False, shown=1.0):
        key = (tuple(round(c, 4) for c in color), light, metal, round(shown, 2))
        if key not in self.made:
            name = f"Paint{len(self.made)}"
            m = ink(name, key[0]) if light else finish(name, key[0], .22 if metal else .46, 1.0 if metal else 0.0)
            if shown < .99:
                nt = m.node_tree
                out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
                src = out.inputs[0].links[0].from_socket
                mix, clear = nt.nodes.new("ShaderNodeMixShader"), nt.nodes.new("ShaderNodeBsdfTransparent")
                mix.inputs[0].default_value = shown
                nt.links.new(clear.outputs[0], mix.inputs[1])
                nt.links.new(src, mix.inputs[2])
                nt.links.new(mix.outputs[0], out.inputs[0])
            self.made[key] = m
        return self.made[key]


def box_of(s, grow=0.0):
    (x, y), w, h = s["at"], s["w"] / 2 + grow, s["h"] / 2 + grow
    return x - w, y - h, x + w, y + h


def levels(theme):
    """CSS light levels as this rig's (see REF in score.py)."""
    d = theme["lightDistance"]
    ref = (.935 + (.112 - .226 * d) * d) * math.exp(-.2 / (.4 + .23 * d)) + .103 + (.276 - .092 * d) * d
    return theme["keyLight"] * .6396 / ref, theme["fillLight"] * .5773


def flat(points, z, material, height=.05):
    bm = bmesh.new()
    skin(bm, [([stage.at(*p) for p in points], z + q, 0) for q in (0, height)])
    return mesh_object("Shape", bm, [material])


def label(t, z, material, fonts):
    """Print, stretched onto the box the browser measured."""
    c = bpy.data.curves.new(t["text"], "FONT")
    c.body, c.size, c.font = t["text"], 10, fonts
    c.space_character = 1.1
    c.materials.append(material)
    o = bpy.data.objects.new(t["text"], c)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.update()
    lo, hi = Vector(o.bound_box[0]), Vector(o.bound_box[6])
    x0, y0, x1, y1 = t["box"]
    o.scale = ((x1 - x0) / (hi.x - lo.x), (y1 - y0) / (hi.y - lo.y), 1)
    left, low = stage.at(x0, y1)
    o.location = (left - lo.x * o.scale.x, low - lo.y * o.scale.y, z + .06)


def sheet(s, z):
    """A gloss face on the floor of an opening. It curves alike both ways, as the CSS
    has it: 6 degrees at the rim, measured across towards the window."""
    a = math.radians(stage.WINDOW)
    x, y = abs(math.sin(a)), abs(math.cos(a))
    half = (s["w"] / 2 * x + s["h"] / 2 * y) / (x + y)
    bm = bmesh.new()
    skin(bm, [(rrect(box_of(s), s["radius"]), z + q, 0) for q in (-.2, .012)])
    return mesh_object("Gloss", bm, [stage.lacquer(*s["at"], half, color=s["paint"])])


def build(d):
    p = Paints()
    black = p.get(BLACK)
    fonts = bpy.data.fonts.load(os.path.join(HERE, "..", "fonts", "Michroma-Regular.ttf"))
    body("Desk", (-4000, -4000, 4800, 4500), 10, DESK - 10, DESK, [p.get(d["desk"])], 1)

    device, *parts = d["solids"]
    metal = lambda s: p.get((.62, .63, .66), metal=True) if s["cut"] else p.get(s["paint"])
    top = DESK + device["height"]
    shell = body("Device", box_of(device), device["radius"], DESK, top, [p.get(device["paint"]), metal(device), black], device["edge"], rim=1)
    cuts, glossy = Cuts(shell, top), []
    for s in parts:
        z = DESK + s["z"]
        if s["kind"] == "sunk":
            cuts.add(box_of(s), s["radius"], -s["height"], lining=2)
            if s["shiny"]:
                glossy.append(sheet(s, top + s["height"]))
            continue
        floor = z - .5
        if s["gap"]:
            cuts.add(box_of(s, s["gap"]), s["radius"] + s["gap"], 9, lining=2)
        if s["gap"] or s["inside"]:
            floor = z - 8.5
        round_ = abs(s["w"] - s["h"]) < .1 and s["radius"] >= s["w"] / 2 - .1
        body("Cap", box_of(s), s["radius"] if not round_ else s["w"], floor, z + s["height"], [p.get(s["paint"]), metal(s)], s["edge"], dish=s["sink"], rim=1)
    cuts.apply()
    if glossy:
        stage.window(d["theme"]["keyLight"], glossy)

    for m in d["marks"]:
        z = DESK + m["z"]
        o = stage.mark(*m["at"], m["w"], m["h"], z, p.get(m["color"], True, shown=m["shown"]), -m["angle"], round_=m["radius"] >= .9)
        o.location.z += .02
    for s in d["shapes"]:
        flat(s["points"], DESK + s["z"] + .02, p.get(s["color"][:3], True))
    for t in d["texts"]:
        label(t, DESK + t["z"], p.get(t["color"], True, shown=t["shown"]), fonts)


def light(d):
    """The studio light, grown from its own frame to this one."""
    t = d["theme"]
    key, fill = levels(t)
    stage.studio(key, fill, math.degrees(math.atan2(-t["lightX"], -t["lightY"])), t["lightDistance"], tint=(1, 1, 1))
    grow, level = stage.H / 448, d["solids"][0]["height"]
    wide = (stage.W / stage.H) / (600 / 448)
    for o in bpy.data.objects:
        if o.type != "LIGHT":
            continue
        m = o.matrix_basis.copy()
        x, y, z = m.translation
        m.translation = (x * grow, y * grow, level + (z - 40) * grow)
        o.matrix_world = m
        o.data.size *= grow * wide
        o.data.size_y *= grow
        o.data.energy *= grow ** 2 * wide


def eye(level, scale):
    c = bpy.data.cameras.new("Eye")
    c.type, c.clip_end = "ORTHO", 9000
    o = bpy.data.objects.new("Eye", c)
    bpy.context.collection.objects.link(o)
    s = bpy.context.scene
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = round(stage.W * scale), round(stage.H * scale)

    def pose(t):
        """0 is a three-quarter view, 1 straight down at the measured frame."""
        e = 1 - (t * t * t * (t * (6 * t - 15) + 10))
        o.rotation_euler = Euler((math.radians(50) * e, 0, math.radians(-32) * e))
        o.location = Vector((0, -14 * e, level * e)) + o.rotation_euler.to_matrix() @ Vector((0, 0, 2500))
        c.ortho_scale = stage.W * (1 + .10 * e)
    return pose


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("mode", choices=("day", "night"))
    a.add_argument("--still", action="store_true", help="only the first and last view")
    a.add_argument("--frames", type=int, default=66)
    a.add_argument("--samples", type=int, default=96)
    a.add_argument("--scale", type=float, default=2)
    a = a.parse_args(sys.argv[sys.argv.index("--") + 1:])
    d = json.load(open(os.path.join(FILM, a.mode + ".json")))
    stage.W, stage.H = d["frame"]["width"], d["frame"]["height"]
    kit.reset_scene()
    build(d)
    light(d)
    out = os.path.join(FILM, "blender", a.mode)
    os.makedirs(out, exist_ok=True)
    pose = eye(d["solids"][0]["height"], a.scale)
    s = bpy.context.scene
    size = s.render.resolution_x, s.render.resolution_y
    kit.setup_render(out, 100, a.samples)
    s.render.resolution_x, s.render.resolution_y = size
    s.cycles.use_denoising = True
    s.render.use_persistent_data = True
    for i in (0, a.frames - 1) if a.still else range(a.frames):
        pose(i / (a.frames - 1))
        s.render.filepath = os.path.join(out, f"{i:04d}.png")
        bpy.ops.render.render(write_still=True)
    print("WROTE", out)
