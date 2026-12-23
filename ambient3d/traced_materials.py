"""Referents for ray traced mode's relief finishes, run inside Blender:

    blender -b -P traced_materials.py
    blender -b -P traced_materials.py -- --only rubber

NOT part of manifest.json, whose brushed/spun are dielectrics and whose
blasted is a sparkling conductor: choices made so that a CSS diffuse tone
could be fitted to them, and still what ambient.css is calibrated on. A path
tracer has no such limit, so here the metals are metal and .amb-mat-blasted
is the bead-blasted elastomer it was first measured from.

Height fields are the rig's (_height_field). Everything else is physical, or
solved against the photographed crops in .plans/amb-mat-brushed-rubber.md
under the rig's default light:

              constant                      photo              this render
  brushed   aluminium F0 .91              L* 74.2            74.4
            bump .2mm                     grain RMS .86      .85
  rubber    albedo .066                   L* 36.1            36.1
            roughness .43, bump .32mm     RMS 2.45, skew 1.45 2.5, 1.5

Spun is brushed's constants on the lathe's height field. The camera is a
perspective one at ray traced mode's viewer distance: the sweep of light
across a metal face does not exist in an orthographic view.
Writes renders/traced/<finish>_light=<x>,<y>.png in the rig's framing.
"""

import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh
import bpy
import skeuo_kit as kit
import amb_params as ap
from components._common import _finish
from components.plate import build_plate

ROOT = os.path.dirname(os.path.abspath(__file__))
VIEWER_MM = 1100.0      # @ambientcss/traced's default viewerDistance

ALUMINIUM_F0 = 0.91     # what --amb-albedo .49, the shared aluminium, stands for
METAL_BUMP_MM = 0.2
RUBBER_ALBEDO = 0.066
RUBBER_ROUGHNESS = 0.43
RUBBER_BUMP_MM = 0.32

LIGHTS = [(-1.0, -1.0), (0.0, -1.0), (1.0, 0.0)]


def traced_material(finish, bump=None, rough=None, albedo=None):
    metal = finish != "rubber"
    mat = ap.grain_material("Traced", albedo or (ALUMINIUM_F0 if metal else RUBBER_ALBEDO),
                            finish if metal else "blasted")
    nodes = mat.node_tree.nodes
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Metallic"].default_value = 1.0 if metal else 0.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.5
    bsdf.inputs["Roughness"].default_value = rough or (ap.GRAIN_ROUGHNESS if metal else RUBBER_ROUGHNESS)
    # A quarter turn: Principled's wide axis is its tangent, and light
    # scatters ACROSS a groove (see the groove renders of traced_metals.py).
    bsdf.inputs["Anisotropic"].default_value = ap.GRAIN_ANISO if metal else 0.0
    bsdf.inputs["Anisotropic Rotation"].default_value = 0.25
    next(n for n in nodes if n.type == "BUMP").inputs["Distance"].default_value = (
        bump or (METAL_BUMP_MM if metal else RUBBER_BUMP_MM))
    return mat


def shoot(png, samples):
    os.makedirs(os.path.dirname(png), exist_ok=True)
    kit.setup_render(png, resolution=ap.FRAME_MM * ap.PX_PER_MM, samples=samples)
    ap.finalize_calibration_render(samples=samples, filter_glossy=0.0)
    kit.render_and_save(png)
    print(f"WROTE {png}")


def build_cap(half=20.0, material=None, segs=128, rings=48):
    """Spherical cap `half` mm in radius whose rim leans 45 degrees: the
    shallowest-to-steepest range of slopes that mirrors the whole room to a
    flat-on viewer and none of the page. The referent for a glossy face,
    where the rig's hemisphere also mirrors its surroundings round the rim."""
    radius = half / math.sin(math.pi / 4)
    bm = bmesh.new()
    apex = bm.verts.new((0, 0, radius * (1 - math.cos(math.pi / 4))))
    loops = []
    for j in range(1, rings + 1):
        phi = j / rings * math.pi / 4
        loops.append([bm.verts.new((radius * math.sin(phi) * math.cos(2 * math.pi * i / segs),
                                    radius * math.sin(phi) * math.sin(2 * math.pi * i / segs),
                                    radius * (math.cos(phi) - math.cos(math.pi / 4)))) for i in range(segs)])
    for i in range(segs):
        bm.faces.new((apex, loops[0][i], loops[0][(i + 1) % segs]))
    for a, b in zip(loops, loops[1:]):
        for i in range(segs):
            bm.faces.new((a[i], b[i], b[(i + 1) % segs], a[(i + 1) % segs]))
    return _finish(bm, "Cap", (0, 0, 0.02), material, smooth=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="traced_materials.py")
    p.add_argument("--samples", type=int, default=128)
    p.add_argument("--only", default="")
    args = p.parse_args(argv)
    for finish in ("brushed", "spun", "rubber", "shiny", "shiny_ref"):
        for lx, ly in LIGHTS:
            name = f"{finish}_light={lx:g},{ly:g}"
            if args.only not in name:
                continue
            a = ap.amb(light_x=lx, light_y=ly)
            kit.reset_scene()
            ap.setup_calibration_rig(a, patches=False)
            png = os.path.join(ROOT, "renders", "traced", name + ".png")
            if finish.startswith("shiny"):
                # Under the rig's own camera, and with the same cap in matte:
                # what is compared is what the gloss adds.
                b = dict(a, mat="shiny" if finish == "shiny" else "matte", albedo=0.2)
                build_cap(material=ap.material_for(b))
                shoot(png, args.samples)
                continue
            cam = bpy.context.scene.camera
            cam.data.type = "PERSP"
            cam.data.sensor_width = 36.0
            cam.data.lens = 36.0 * VIEWER_MM / ap.FRAME_MM
            cam.data.clip_end = VIEWER_MM * 2
            cam.location = (0.0, 0.0, VIEWER_MM)
            build_plate(width=80, depth=80, thickness=ap.thickness_mm(a),
                        location=(0, 0, ap.plate_z(a)), material=traced_material(finish))
            shoot(png, args.samples)


if __name__ == "__main__":
    main()
