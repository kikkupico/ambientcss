"""Ambient v4: geometry helpers, materials, studio light and camera.

1 mm = 1 CSS px. Layout coordinates run from the frame's top left, y down;
z is up off the desk. The camera is orthographic, looking straight down.
"""

import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

import bmesh
import bpy
from mathutils import Matrix, Vector
import skeuo_kit as kit

W, H = 600.0, 448.0


def at(px, py):
    return px - W / 2, H / 2 - py


def rrect(box, r, inset=0.0, segs=20):
    """CCW rounded rectangle, `inset` inward; r of half the side is a circle."""
    x0, y0, x1, y1 = box
    (ax, ay), (bx, by) = at(x0, y1), at(x1, y0)
    ax, ay, bx, by = ax + inset, ay + inset, bx - inset, by - inset
    r = min(max(r - inset, 0.02), (bx - ax) / 2, (by - ay) / 2)
    return [(cx + r * math.cos(math.radians(a0 + 90 * i / segs)), cy + r * math.sin(math.radians(a0 + 90 * i / segs)))
            for cx, cy, a0 in ((bx - r, by - r, 0), (ax + r, by - r, 90), (ax + r, ay + r, 180), (bx - r, ay + r, 270))
            for i in range(segs + 1)]


def disc(cx, cy, r):
    return (cx - r, cy - r, cx + r, cy + r)


def mesh_object(name, bm, materials):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in materials:
        mesh.materials.append(m)
    for p in mesh.polygons:
        p.use_smooth = True
    mesh.set_sharp_from_angle(angle=math.radians(24))
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    return o


def skin(bm, rings, close=True):
    """Skin (points, z, material index of the band below) rings into bm."""
    loops = [[bm.verts.new((x, y, z)) for x, y in pts] for pts, z, _ in rings]
    n = len(loops[0])
    for a, b, (_, _, m) in zip(loops, loops[1:], rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i])).material_index = m
    if close:
        bm.faces.new(loops[-1]).material_index = rings[-1][2]
        bm.faces.new(list(reversed(loops[0]))).material_index = rings[0][2]


def body(name, box, r, z0, z1, materials, fillet=1.0, draft=0.0, dish=0.0, wall=None, rim=0):
    """A moulded or machined solid: walls with `draft` mm of lean, a round-over
    of `fillet`, and a top that sinks (`dish` > 0) or swells (< 0) by that much.
    `wall(theta)` modulates a round wall, for knurls; `rim` is the round-over's
    material index."""
    half = min(box[2] - box[0], box[3] - box[1]) / 2
    rings = [(rrect(box, r), z0, 0), (rrect(box, r, draft), z1 - fillet, 0)]
    for i in range(1, 9):
        t = i / 8 * math.pi / 2
        rings.append((rrect(box, r, draft + fillet * (1 - math.cos(t))), z1 - fillet + fillet * math.sin(t), rim))
    if rim and not dish:
        rings.append((rrect(box, r, draft + fillet + .01), z1, 0))
    if dish:
        reach = half - draft - fillet
        for i in range(1, 15):
            u = i / 15
            rings.append((rrect(box, r, draft + fillet + reach * u * .98), z1 - dish * (1 - (1 - u) ** 2), 0))
    if wall:
        cx, cy = at((box[0] + box[2]) / 2, (box[1] + box[3]) / 2)
        k = lambda pts, on: [(cx + (x - cx) * (1 - on * wall(math.atan2(y - cy, x - cx))), cy + (y - cy) * (1 - on * wall(math.atan2(y - cy, x - cx)))) for x, y in pts]
        rings = [(k(p, 1.0 if i < 4 else max(0.0, 1 - (i - 3) / 3)), z, m) for i, (p, z, m) in enumerate(rings)]
    bm = bmesh.new()
    skin(bm, rings)
    return mesh_object(name, bm, materials)


class Cuts:
    """Openings milled in one part, applied as a single boolean. Faces of an
    opening take the part's `lining` material; the lip keeps material 0."""

    def __init__(self, part, top):
        self.part, self.top, self.bm = part, top, bmesh.new()

    def add(self, box, r, depth, lip=0.0, segs=20, lining=1):
        z, rings = self.top, [(rrect(box, r, segs=segs), self.top - depth, lining), (rrect(box, r, segs=segs), self.top - lip, lining)]
        for i in range(1, 6):                       # a rounded lip, not a chamfer
            t = i / 5 * math.pi / 2
            if lip:
                rings.append((rrect(box, r, -lip * (1 - math.cos(t)), segs), z - lip + lip * math.sin(t), 0))
        rings.append((rrect(box, r, -lip, segs), z + 4, 0))
        skin(self.bm, rings)

    def apply(self):
        cutter = mesh_object("Cutter", self.bm, list(self.part.data.materials))
        cutter.hide_render = True
        m = self.part.modifiers.new("Cut", "BOOLEAN")
        m.operation, m.object, m.solver = "DIFFERENCE", cutter, "EXACT"
        # A rolled lip runs tangent into the face: weigh normals by area, or the
        # lip's shading bleeds across the whole flat panel.
        n = self.part.modifiers.new("Normals", "WEIGHTED_NORMAL")
        n.mode, n.weight, n.keep_sharp = "FACE_AREA", 100, True


# ------------------------------------------------------------- materials ---

def finish(name, color, rough, metallic=0.0, grain=0.0, grain_size=0.55, spec=0.5):
    """Paint, plastic or metal. `grain` is the height in mm of the bead-blast
    or mould texture, `grain_size` its pitch in mm."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Specular IOR Level"].default_value = spec
    if grain:
        geo, tex, bump = (nt.nodes.new(k) for k in ("ShaderNodeNewGeometry", "ShaderNodeTexNoise", "ShaderNodeBump"))
        tex.inputs["Scale"].default_value = 1 / grain_size
        tex.inputs["Detail"].default_value = 2.0
        bump.inputs["Distance"].default_value = grain
        nt.links.new(geo.outputs["Position"], tex.inputs["Vector"])
        nt.links.new(tex.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def ink(name, color, strength=1.0):
    """Lit from inside. Print is a paint (see `print_`), not this."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e, o = nt.nodes.new("ShaderNodeEmission"), nt.nodes.new("ShaderNodeOutputMaterial")
    e.inputs["Color"].default_value, e.inputs["Strength"].default_value = (*color, 1), strength
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


# ----------------------------------------------------------------- print ---

def text(s, px, py, size, z, material, align="CENTER"):
    c = bpy.data.curves.new(s, "FONT")
    c.body, c.size, c.align_x, c.align_y = s, size, align, "CENTER"
    c.space_character = 1.06
    c.font = bpy.data.fonts.load(os.path.join(os.path.dirname(HERE), "fonts", "Michroma-Regular.ttf"), check_existing=True)
    c.materials.append(material)
    o = bpy.data.objects.new(s, c)
    o.location = (*at(px, py), z + 0.04)
    bpy.context.collection.objects.link(o)


def mark(px, py, length, width, z, material, angle=0.0, height=0.05, round_=False):
    """Flat printed bar centred on a layout point; angle CCW from +x."""
    box = (W / 2 - length / 2, H / 2 - width / 2, W / 2 + length / 2, H / 2 + width / 2)
    bm = bmesh.new()
    skin(bm, [(rrect(box, width / 2 if round_ else 0.02, segs=8), q, 0) for q in (0, height)])
    o = mesh_object("Mark", bm, [material])
    o.location, o.rotation_euler = (*at(px, py), z), (0, 0, math.radians(angle))
    return o


# ------------------------------------------------------- light and camera ---

def area(name, loc, target, size, watts, color):
    d = bpy.data.lights.new(name, "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", *size, watts, color
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)
    return o


def lamp(distance):
    """Softbox for a lamp distance, 0 near to 1 far: how far out along its line
    it sits, and its size. Near is a wide low strip over the frame's edge, for
    drama; far is a smaller, squarer box, for even light and long shadows."""
    mix = lambda a, b: a + (b - a) * distance
    return dict(reach=mix(1.0, 2.6), size=(mix(1100, 520), mix(200, 430)))


def overhead(distance, lean):
    """The softbox lifted towards straight above the frame, on an arc about its
    centre: `lean` 1 is where `lamp` has it, 0 is overhead, and a shadow is `lean`
    times as long. Overhead no side is the lamp's, so the box becomes a square of
    its own area and the strips, which stand on the lamp's axis, go out."""
    reach, (a, b) = (lamp(distance)[k] for k in ("reach", "size"))
    y, z = 390 * reach, 215 * reach - 40
    side, up = math.sqrt(a * b), math.hypot(y, z) / math.hypot(lean * y / z, 1)
    mix = lambda q: side + (q - side) * lean
    return dict(loc=(0, up * lean * y / z, up + 40), target=(0, 60 / reach * lean, 40), size=(mix(a), mix(b)))


CROWN = 6.0     # degrees a gloss part's face leans at its rim, whatever its size
WINDOW = 65.0   # degrees the window stands round from the top, anticlockwise


def lacquer(cx, cy, half, curve=(0, 0), rough=.05, color=(0, 0, 0)):
    """A clear gloss over a paint, crowned: its normals lean CROWN degrees at `half`
    mm from the centre, along each axis, while the part stays flat. `curve` is the
    slope there of a dome (+), which adds to that, or of a dish (-), which takes
    its place."""
    m = finish("Lacquer", color, 1, spec=0)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Coat Weight"].default_value, b.inputs["Coat Roughness"].default_value, b.inputs["Coat IOR"].default_value = 1, rough, 1.5
    geo, off, up, unit = (nt.nodes.new(k) for k in ("ShaderNodeNewGeometry",) + ("ShaderNodeVectorMath",) * 3)
    off.operation, up.operation, unit.operation = "MULTIPLY_ADD", "ADD", "NORMALIZE"
    own = math.tan(math.radians(CROWN))
    k, l = ((own + c if c >= 0 else min(c, -own)) / half for c in curve)
    x, y = at(cx, cy)
    off.inputs[1].default_value, off.inputs[2].default_value = (k, l, 0), (-x * k, -y * l, 0)
    up.inputs[1].default_value = (0, 0, 1)
    for a, z in ((geo.outputs["Position"], off), (off.outputs[0], up), (up.outputs[0], unit)):
        nt.links.new(a, z.inputs[0])
    nt.links.new(unit.outputs[0], b.inputs["Coat Normal"])
    return m


# The window gloss mirrors, across its width: how far out it is seen on a crowned face
# (1 is the rim on the window's side) and how bright, 1 being a sheet of white paper there
PANES = [(-.36, 0), (-.36, 1.05), (-.12, 1.05), (-.12, 0), (.04, 0), (.04, 2.7), (1.4, .4), (2.4, 0)]


def window(level=1.0, on=()):
    """What gloss mirrors: a softbox as product photographers hang it, lit from
    behind so that it is hot at its near edge and fades outwards, with a bar across
    it that leaves a thin strip. It is part of the room and stays put, wherever the
    lamp goes. Only gloss sees it, so it lights nothing. A crowned face shows
    2 * CROWN degrees of room each way, so its size doesn't matter, and the box is so
    far off that every part sees it alike. `on` is the parts it shows in, if not all."""
    seen = bpy.data.collections.new("Glossy") if on else None
    for part in on:
        seen.objects.link(part)
    z = 1e5
    y = lambda q: math.tan(math.radians(2 * CROWN) * q) * z
    last = PANES[-1][1]
    for (a, p), (b, q) in zip(PANES, PANES[1:] + [(4, last)]):
        n = max(1, round((b - a) / .05)) if p != q else 1
        for i in range(n if b > a and p + q else 0):
            u0, u1, e = a + (b - a) * i / n, a + (b - a) * (i + 1) / n, p + (q - p) * (i + .5) / n
            me = bpy.data.meshes.new("Pane")
            me.from_pydata([(-2e5, y(u0), z), (2e5, y(u0), z), (2e5, y(u1), z), (-2e5, y(u1), z)], [], [(0, 1, 2, 3)])
            pane = ink("Pane", (1, 1, 1), e * level)
            pane.cycles.emission_sampling = "NONE"   # met by reflections only: sampled as a lamp, it lights the paint too
            me.materials.append(pane)
            o = bpy.data.objects.new("Pane", me)
            bpy.context.collection.objects.link(o)
            o.rotation_euler = (0, 0, math.radians(WINDOW))
            if on:
                o.light_linking.receiver_collection = seen
            for ray in ("camera", "diffuse", "transmission", "volume_scatter", "shadow"):
                setattr(o, f"visible_{ray}", False)


def studio(key=0.68, fill=0.20, turn=28.0, distance=1.0, tint=(1.0, 0.99, 0.975), strips=1.0, lean=1.0):
    """The studio light: a softbox past the frame's lamp side (`distance`, see
    `lamp`), a strip beyond it and one opposite, which only edges notice, and
    the room. `turn` swings the lamps, degrees CCW from the top."""
    reach, box, strips = lamp(distance)["reach"], overhead(distance, lean), strips * lean
    lamps = [area("Softbox", box["loc"], box["target"], box["size"], 3.1e6 * key * reach ** 2, tint),
             area("TopStrip", (0, 900, 130), (0, 0, 45), (1600, 60), 0.45e6 * key * strips, tint),
             area("LowStrip", (0, -900, 95), (0, 0, 45), (1600, 50), 5.0e6 * key * strips, tint)]
    for o in lamps:
        o.matrix_world = Matrix.Rotation(math.radians(turn), 4, "Z") @ o.matrix_basis
        o.hide_render = not key
    w = bpy.data.worlds.new("Room")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*tint, 1), fill
    bpy.context.scene.world = w


def shoot(out, samples=96, scale=2, crop=None):
    """Render the frame at `scale` px per mm; `crop` is a layout box."""
    x0, y0, x1, y1 = crop or (0, 0, W, H)
    d = bpy.data.cameras.new("Eye")
    d.type, d.ortho_scale, d.clip_end = "ORTHO", max(x1 - x0, y1 - y0), 5000
    o = bpy.data.objects.new("Eye", d)
    o.location = (*at((x0 + x1) / 2, (y0 + y1) / 2), 2000)
    bpy.context.collection.objects.link(o)
    s = bpy.context.scene
    s.camera = o
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    kit.setup_render(out, 100, samples)
    s.render.resolution_x, s.render.resolution_y = round((x1 - x0) * scale), round((y1 - y0) * scale)
    s.cycles.use_denoising = True
    if out.endswith(".npy"):
        shoot_light(out)
    else:
        kit.render_and_save(out)
    print("WROTE", out)


def shoot_light(out):
    """Save raw light (linear, unclipped, luminance) instead of a picture."""
    import numpy as np
    s, exr = bpy.context.scene, out[:-4] + ".exr"
    s.render.image_settings.file_format, s.render.image_settings.color_depth = "OPEN_EXR", "32"
    s.render.filepath = exr
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(exr)
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    np.save(out, (a.reshape(h, w, 4)[::-1, :, :3] @ np.float32([.2126, .7152, .0722])).astype(np.float32))
    os.remove(exr)
