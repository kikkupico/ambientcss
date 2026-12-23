"""The "studio" look, as one scene: a dark audio module under product-photo
light. A target for a richer lighting setup than the calibration rig's, run
inside Blender:

    blender -b -P studio_drive.py -- [--samples 128] [--scale 100] [--out x.png]

1 mm = 1 CSS px; the frame is 600 x 448.5 mm. What the rig does not have:
  - a softbox close behind the top edge, so every face is a gradient
  - strips low above and below, seen only by the edges facing them
  - satin faces with bright-cut edges, and parts nested in recesses
"""

import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh
import bpy
from mathutils import Matrix, Vector
import skeuo_kit as kit
from components._common import boolean_cut

ROOT = os.path.dirname(os.path.abspath(__file__))
W, H, EYE = 600.0, 448.5, 1500.0

# heights, mm
FLOOR, CHASSIS, TRAY, MODULE = 0.0, 46.0, 30.0, 49.0

KEY, TOP_STRIP, LOW_STRIP, AMBIENT = 1.0, 1.0, 1.0, 1.0   # trims on the lights below


def at(px, py):
    """Layout position (origin top left, y down, mm) -> scene x, y."""
    return px - W / 2, H / 2 - py


def rrect(x0, y0, x1, y1, r, inset=0.0, segs=24):
    """CCW rounded rectangle in layout coordinates, `inset` inward."""
    (ax, ay), (bx, by) = at(x0, y1), at(x1, y0)
    ax, ay, bx, by, r = ax + inset, ay + inset, bx - inset, by - inset, max(r - inset, 0.05)
    out = []
    for cx, cy, a0 in ((bx - r, by - r, 0), (ax + r, by - r, 90), (ax + r, ay + r, 180), (bx - r, ay + r, 270)):
        for i in range(segs + 1):
            a = math.radians(a0 + 90 * i / segs)
            out.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return out


def loft(name, rings, materials, cap=0, base=False):
    """Skin (points, z, material index of the band up to it) rings."""
    bm = bmesh.new()
    loops = [[bm.verts.new((x, y, z)) for x, y in pts] for pts, z, _ in rings]
    n = len(loops[0])
    for a, b, (_, _, m) in zip(loops, loops[1:], rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])).material_index = m
    bm.faces.new(loops[-1]).material_index = cap
    if base:
        bm.faces.new(list(reversed(loops[0]))).material_index = cap
    # Corner arcs of a full circle meet at shared points, which would shade as a seam.
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    for m in materials:
        mesh.materials.append(m)
    bpy.context.collection.objects.link(obj)
    return obj


def slab(name, box, r, z0, z1, edge, materials, crown=0.0):
    """Rounded slab with a quarter-round top edge in materials[1]. `crown` mm
    of dome over a round face turns its near side to the light."""
    rings = [(rrect(*box, r), z0, 0), (rrect(*box, r), z1 - edge, 0)]
    for i in range(1, 11):
        t = i / 10 * math.pi / 2
        rings.append((rrect(*box, r, edge * (1 - math.cos(t))), z1 - edge + edge * math.sin(t), 1))
    if crown:
        reach = r - edge
        for i in range(1, 24):
            rings.append((rrect(*box, r, edge + reach * i / 24), z1 + crown * (1 - (1 - i / 24) ** 2), 0))
    obj = loft(name, rings, materials, base=True)
    if crown:
        for f in obj.data.polygons:
            f.use_smooth = f.material_index == 0 and f.normal.z > 0.5
    return obj


def lip(name, box, r, z, width, height, material):
    """A fine half-round bead running round an opening."""
    rings = []
    for i in range(9):
        t = i / 8 * math.pi
        rings.append((rrect(*box, r, -width / 2 - width / 2 * math.cos(t) + width / 2), z + height * math.sin(t), 0))
    bm = bmesh.new()
    loops = [[bm.verts.new((x, y, q)) for x, y in pts] for pts, q, _ in rings]
    n = len(loops[0])
    for a, b in zip(loops, loops[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def cut(target, box, r, z0, z1):
    boolean_cut(target, loft("Cutter", [(rrect(*box, r), z0, 0), (rrect(*box, r), z1, 0)], [], base=True))


def paint(name, color, rough, metallic=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Specular IOR Level"].default_value = spec
    return m


def ink(name, color, strength):
    """Print, and anything lit from inside: it does not depend on the lamps."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e, o = nt.nodes.new("ShaderNodeEmission"), nt.nodes.new("ShaderNodeOutputMaterial")
    e.inputs["Color"].default_value = (*color, 1)
    e.inputs["Strength"].default_value = strength
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def text(body, px, py, size, z, material, align="LEFT", stretch=1.0):
    c = bpy.data.curves.new(body, "FONT")
    c.body, c.size, c.align_x, c.align_y = body, size, align, "CENTER"
    c.space_character = 1.04
    for path in (os.path.join(ROOT, "fonts", "Michroma-Regular.ttf"),):
        try:
            c.font = bpy.data.fonts.load(path, check_existing=True)
        except RuntimeError:
            pass
    c.materials.append(material)
    o = bpy.data.objects.new(body, c)
    o.location = (*at(px, py), z + 0.05)
    o.scale = (stretch, 1, 1)
    bpy.context.collection.objects.link(o)
    return o


def bar(cx, cy, length, width, angle, z, material, height=0.1):
    """Flat round-ended mark centred on a layout point; angle CCW from +x."""
    o = loft("Bar", [(rrect(-length / 2 + W / 2, H / 2 - width / 2, length / 2 + W / 2, H / 2 + width / 2, width / 2, segs=6), q, 0)
                     for q in (0, height)], [material])
    o.location = (*at(cx, cy), z)
    o.rotation_euler = (0, 0, math.radians(angle))
    return o


def knob(cx, cy, r, z, height, rim, materials, crown):
    return slab("Knob", (cx - r, cy - r, cx + r, cy + r), r, z, z + height, rim, materials, crown)


def area(name, loc, target, size, watts, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", size[0], size[1], watts, color
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)


def build():
    face = paint("Face", (0.030, 0.034, 0.048), 0.48)
    panel = paint("Panel", (0.040, 0.045, 0.062), 0.45)
    cap = paint("Cap", (0.042, 0.047, 0.064), 0.42)
    edge = paint("BrightCut", (0.55, 0.58, 0.66), 0.22, metallic=1.0)
    soft = paint("SoftEdge", (0.10, 0.11, 0.14), 0.30, metallic=1.0)
    dark = paint("Dark", (0.004, 0.004, 0.006), 0.5)
    white, grey, dim = ink("White", (0.80, 0.82, 0.90), 1.0), ink("Grey", (0.22, 0.23, 0.28), 1.0), ink("Dim", (0.075, 0.08, 0.10), 1.0)

    bpy.ops.mesh.primitive_plane_add(size=4000)
    bpy.context.object.data.materials.append(paint("Desk", (0.011, 0.013, 0.019), 0.6))

    # Chassis, open in the middle for the tray the modules sit in.
    box, tray = (91, -300, 1200, 379), (133.5, 108.5, 1100, 334.5)
    rings = [(rrect(*box, 66), FLOOR + 6, 0), (rrect(*box, 66), CHASSIS - 3, 0)]
    for i in range(1, 11):
        t = i / 10 * math.pi / 2
        rings.append((rrect(*box, 66, 3 * (1 - math.cos(t))), CHASSIS - 3 + 3 * math.sin(t), 1))
    rings += [(rrect(*tray, 33), CHASSIS, 0), (rrect(*tray, 33, 1), CHASSIS - 1, 3), (rrect(*tray, 33, 1), TRAY, 3)]
    loft("Chassis", rings, [face, soft, soft, dark], cap=3)

    m1, m2 = (135, 110.5, 449.5, 332), (454, 110.5, 900, 332)
    left = slab("Drive", m1, 31, TRAY, MODULE, 1.6, [panel, edge])
    right = slab("Filter", m2, 31, TRAY, MODULE, 1.6, [panel, edge])
    top = MODULE

    # Openings: a well with a fine bright bead round it.
    def well(obj, b, r, depth=9.0, bead=0.7):
        cut(obj, b, r, top - depth, top + 5)
        lip("Bead", b, r, top - 0.15, bead, 0.45, soft)
    slot, bypass, phones, display = (407, 129.5, 431, 299), (154, 286.5, 230, 317.5), (355.5, 286.5, 386.5, 317.5), (472, 280, 900, 316)
    well(left, slot, 12, 12)
    well(left, bypass, 15.5)
    well(left, phones, 15.5)
    well(right, display, 18, 5)
    for b, r, d in ((slot, 12, 11.8), (display, 18, 4.95)):      # black floors
        loft("Floor", [(rrect(*b, r, 0.2), top - d - 0.1, 0), (rrect(*b, r, 0.2), top - d, 0)], [dark])
    for row in range(3):
        for col in range(14):
            x, y = 475.5 + 9.87 * col, 134 + 9.75 * row
            cut(right, (x - 2.2, y - 2.2, x + 2.2, y + 2.2), 2.2, top - 7, top + 5)

    slab("Bypass", (156.6, 289.1, 227.4, 314.9), 12.9, top - 8, top + 1.6, 1.3, [cap, edge])
    slab("Phones", (358.1, 289.1, 383.9, 314.9), 12.9, top - 8, top + 1.6, 1.3, [cap, edge])
    text("BYPASS", 191.5, 301.3, 8.6, top + 1.6, ink("Label", (0.33, 0.35, 0.41), 1), "CENTER")

    # Headphones: a band and two cups.
    band = [at(371 + 4.6 * math.cos(a), 301.5 - 4.6 * math.sin(a)) for a in (math.pi * i / 16 for i in range(17))]
    c = bpy.data.curves.new("Band", "CURVE")
    c.dimensions, c.bevel_depth = "3D", 0.45
    s = c.splines.new("POLY")
    s.points.add(len(band) - 1)
    for p, (x, y) in zip(s.points, band):
        p.co = (x, y, top + 1.7, 1)
    c.materials.append(white)
    bpy.context.collection.objects.link(bpy.data.objects.new("Band", c))
    for x in (367.2, 374.8):
        bar(x, 303.6, 4.4, 1.7, 90, top + 1.65, white)

    # Knobs.
    knob(299.8, 222.3, 48.8, top, 24, 1.3, [cap, edge], 4.0)
    bar(316.5, 205.3, 24.5, 3.4, 45, top + 27.9, white)
    knob(168, 141.6, 13, top, 7, 0.8, [cap, edge], 0.8)
    bar(172, 137.1, 8, 1.2, 45, top + 7.8, white)

    # Scale: 270 degrees clockwise from nine o'clock, fading towards the end.
    for i in range(29):
        a, long = 180 - 270 / 28 * i, i % 2 == 0
        if i in (28,) or abs(a - 45) < 4 or abs(a + 77) < 0:
            continue
        r0, r1 = (59, 69) if long else (62.5, 64)
        mid, fade = (r0 + r1) / 2, 1 - 0.55 * max(0, (i - 14) / 14)
        x, y = 299.8 + mid * math.cos(math.radians(a)), 222.3 - mid * math.sin(math.radians(a))
        bar(x, y, r1 - r0, 0.55 if long else 0.7, a, top, ink("Tick", tuple(v * fade for v in (0.17, 0.18, 0.22)), 1))

    # Fader: two lit lines in the slot, the handle riding above.
    for x, y0 in ((414.8, 152), (421.8, 163)):
        for y in range(int(y0), 294):
            t = (y - y0) / (294 - y0)
            glow = (1 - t) ** 1.6 * 0.95 + 0.05
            bar(x, y + 0.5, 1.9, 1.3, 90, top - 11.5, ink("Lamp", (1.0 * glow, 0.19 * glow, 0.030 * glow), 1.25))
    slab("Handle", (408.5, 191.5, 429.5, 203.5), 5.5, top - 6, top + 6, 1.0, [cap, edge])
    bar(419, 197.5, 9.5, 1.7, 0, top + 6, white)

    # Display: a filter curve over a dark glass floor.
    pts = [(515, 312), (521, 306), (528, 299.5), (535, 297), (545, 296.5), (900, 296.5)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        bar((x0 + x1) / 2, (y0 + y1) / 2, math.hypot(x1 - x0, y1 - y0) + 0.8, 0.8, math.degrees(math.atan2(y0 - y1, x1 - x0)), top - 4.9, white)

    text("ambient", 155, 57, 19.2, CHASSIS, white)
    text("AUDIO UI COMPONENTS", 457, 57.5, 8.4, CHASSIS, ink("Quiet", (0.13, 0.14, 0.17), 1))
    text("ATTACK", 188.5, 141.3, 9.9, top, white)
    text("DRIVE", 156, 223.3, 15.1, top, white)
    text("FILTER", 473.5, 223.3, 15.1, top, white)
    text("OUT", 419, 312.3, 9.9, top, white, "CENTER")
    text("-60", 230, 235.7, 13.6, top, white, "CENTER")
    text("0", 355.3, 165, 13.6, top, white, "CENTER")
    text("+12", 285.5, 290, 12.8, top, grey, "CENTER")
    text("40 Hz", 481.5, 297, 8.5, top - 4.9, grey)


def light(turn=0.0):
    """All of the look that the calibration rig lacks lives here. `turn`
    swings the lights about the page, degrees counter-clockwise."""
    cool = (0.86, 0.91, 1.0)
    area("Softbox", (0, 390, 215), (0, 60, 40), (1100, 200), 3.1e6 * KEY, cool)
    area("TopStrip", (0, 900, 130), (0, 0, 45), (1600, 60), 0.45e6 * TOP_STRIP, cool)
    area("LowStrip", (0, -900, 95), (0, 0, 45), (1600, 50), 5.0e6 * LOW_STRIP, cool)
    for o in [o for o in bpy.data.objects if o.type == "LIGHT"]:
        o.matrix_world = Matrix.Rotation(math.radians(turn), 4, "Z") @ o.matrix_basis
    world = bpy.data.worlds.new("Room")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.55, 0.65, 1.0, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.10 * AMBIENT
    bpy.context.scene.world = world


def camera(perspective=False):
    d = bpy.data.cameras.new("Eye")
    d.sensor_width, d.lens, d.clip_end = 36.0, 36.0 * (EYE - MODULE) / W, EYE * 3
    if not perspective:
        d.type, d.ortho_scale = "ORTHO", W
    o = bpy.data.objects.new("Eye", d)
    o.location = (0, 0, EYE)
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="studio_drive.py")
    p.add_argument("--samples", type=int, default=128)
    p.add_argument("--scale", type=int, default=100)
    p.add_argument("--out", default=os.path.join(ROOT, "renders", "studio", "drive.png"))
    p.add_argument("--blend", default=None)
    p.add_argument("--perspective", action="store_true")
    p.add_argument("--turn", type=float, default=0.0)
    p.add_argument("--bare", action="store_true", help="surfaces only: no print, no lamps, for fitting")
    args = p.parse_args(argv)
    kit.reset_scene()
    build()
    if args.bare:
        for o in bpy.data.objects:
            m = o.data.materials[0] if getattr(o.data, "materials", None) else None
            o.hide_render = o.hide_render or bool(m and m.node_tree.nodes.get("Emission"))
    light(args.turn)
    camera(args.perspective)
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    kit.setup_render(args.out, 1200, args.samples)
    r = bpy.context.scene.render
    r.resolution_y, r.resolution_percentage = 897, args.scale
    bpy.context.scene.cycles.use_denoising = True
    kit.render_and_save(args.out, args.blend)
    print("WROTE", args.out)


main()
