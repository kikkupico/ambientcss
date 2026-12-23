"""Referents for extreme mode's two aluminium finishes, run inside Blender:

    blender -b -P extreme_metals.py -- --samples 256
    blender -b -P extreme_metals.py -- --only spun_groove

Deliberately NOT part of manifest.json. The calibration rig is orthographic
and builds brushed/spun as dielectrics, both on purpose (see
derived/notes/brushed_sheen.md), and so contains no metallic highlight to fit
a renderer to. These frames keep the rig's lamp, studio world and exposure
anchors, and change two things: the metal is a conductor, and the camera is a
perspective one at extreme mode's viewer distance.

Two constructions per finish:
  groove  explicit sub-pixel grooves on an isotropic conductor. The lobe is
          whatever the geometry makes it, so this is the referee for which
          WAY an anisotropic highlight runs.
  aniso   the Principled anisotropic lobe at the rig's GRAIN_ROUGHNESS /
          GRAIN_ANISO, turned `--rotation` of a circle.
Writes renders/extreme/<name>.png, 2 px/mm, linear-anchored like the rig.
"""

import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
import skeuo_kit as kit
import amb_params as ap
from components.plate import build_plate

ROOT = os.path.dirname(os.path.abspath(__file__))
VIEWER_MM = 1100.0          # @ambientcss/extreme's default viewerDistance
PX_PER_MM = 2
ALBEDO = 0.49               # the rig's shared aluminium
GROOVE_PITCH_MM = 0.31      # under a pixel: a lobe, not a texture
GROOVE_SLOPE = 0.42         # peak wall slope of the sine groove
GROOVE_ROUGHNESS = 0.38     # of the metal between grooves

LIGHTS = {"tl": (-1.0, -1.0), "top": (0.0, -1.0)}


def conductor(finish, construction, rotation):
    mat = ap.calib_material("ExtremeMetal", ALBEDO, rough=ap.GRAIN_ROUGHNESS)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.5

    def node(kind, op=None, **inputs):
        n = nt.nodes.new(kind)
        if op:
            n.operation = op
        for k, v in inputs.items():
            n.inputs[int(k[1:])].default_value = v
        return n

    if construction == "aniso":
        if finish == "spun":
            t = nt.nodes.new("ShaderNodeTangent")
            t.direction_type, t.axis = "RADIAL", "Z"
            out = t.outputs["Tangent"]
        else:
            t = nt.nodes.new("ShaderNodeCombineXYZ")
            t.inputs["X"].default_value = 1.0
            out = t.outputs["Vector"]
        bsdf.inputs["Anisotropic"].default_value = ap.GRAIN_ANISO
        bsdf.inputs["Anisotropic Rotation"].default_value = rotation
        nt.links.new(out, bsdf.inputs["Tangent"])
        return mat

    # normal = normalize(Z + across * slope * sin(2 pi d / pitch))
    bsdf.inputs["Roughness"].default_value = GROOVE_ROUGHNESS
    tex = nt.nodes.new("ShaderNodeTexCoord")
    keep = (1.0, 1.0, 0.0) if finish == "spun" else (0.0, 1.0, 0.0)
    flat = node("ShaderNodeVectorMath", "MULTIPLY", _1=keep)
    nt.links.new(tex.outputs["Object"], flat.inputs[0])
    if finish == "spun":
        across = node("ShaderNodeVectorMath", "NORMALIZE")
        nt.links.new(flat.outputs["Vector"], across.inputs[0])
        across_out = across.outputs["Vector"]
        dist = node("ShaderNodeVectorMath", "LENGTH")
        nt.links.new(flat.outputs["Vector"], dist.inputs[0])
        d = dist.outputs["Value"]
    else:
        c = nt.nodes.new("ShaderNodeCombineXYZ")
        c.inputs["Y"].default_value = 1.0
        across_out = c.outputs["Vector"]
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(flat.outputs["Vector"], sep.inputs["Vector"])
        d = sep.outputs["Y"]
    ph = node("ShaderNodeMath", "MULTIPLY", _1=2 * math.pi / GROOVE_PITCH_MM)
    nt.links.new(d, ph.inputs[0])
    sin = node("ShaderNodeMath", "SINE")
    nt.links.new(ph.outputs[0], sin.inputs[0])
    amp = node("ShaderNodeMath", "MULTIPLY", _1=GROOVE_SLOPE)
    nt.links.new(sin.outputs[0], amp.inputs[0])
    sc = node("ShaderNodeVectorMath", "SCALE")
    nt.links.new(across_out, sc.inputs[0])
    nt.links.new(amp.outputs[0], sc.inputs["Scale"])
    add = node("ShaderNodeVectorMath", "ADD", _1=(0.0, 0.0, 1.0))
    nt.links.new(sc.outputs["Vector"], add.inputs[0])
    nrm = node("ShaderNodeVectorMath", "NORMALIZE")
    nt.links.new(add.outputs["Vector"], nrm.inputs[0])
    nt.links.new(nrm.outputs["Vector"], bsdf.inputs["Normal"])
    return mat


def render(name, finish, construction, rotation, light, fill, samples):
    a = ap.amb(light_x=light[0], light_y=light[1],
               key_light_intensity=0.9, fill_light_intensity=fill)
    kit.reset_scene()
    ap.setup_calibration_rig(a, patches=False)
    cam = bpy.context.scene.camera
    cam.data.type = "PERSP"
    cam.data.sensor_width = 36.0
    cam.data.lens = 36.0 * VIEWER_MM / ap.FRAME_MM
    cam.data.clip_end = VIEWER_MM * 2
    cam.location = (0.0, 0.0, VIEWER_MM)
    build_plate(width=80, depth=80, thickness=ap.thickness_mm(a),
                location=(0, 0, ap.plate_z(a)),
                material=conductor(finish, construction, rotation))
    png = os.path.join(ROOT, "renders", "extreme", f"{name}.png")
    os.makedirs(os.path.dirname(png), exist_ok=True)
    kit.setup_render(png, resolution=ap.FRAME_MM * PX_PER_MM, samples=samples)
    ap.finalize_calibration_render(samples=samples, filter_glossy=0.0)
    kit.render_and_save(png)
    print(f"WROTE {png}")


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="extreme_metals.py")
    p.add_argument("--samples", type=int, default=256)
    p.add_argument("--only", default="", help="substring filter on names")
    args = p.parse_args(argv)
    for finish in ("spun", "brushed"):
        for cons, rot in (("groove", 0.0), ("aniso", 0.0), ("aniso", 0.25)):
            for lname, light in LIGHTS.items():
                tag = cons if cons == "groove" else f"aniso{int(rot * 100):02d}"
                name = f"{finish}_{tag}_{lname}"
                if args.only in name:
                    render(name, finish, cons, rot, light, 0.7, args.samples)


main()
