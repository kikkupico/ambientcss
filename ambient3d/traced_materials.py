"""Referents for the relief finishes and gloss, run inside Blender:

    blender -b -P traced_materials.py
    blender -b -P traced_materials.py -- --only rubber

    blender -b -P traced_materials.py -- --parts    # for measure/relief.py

The materials are amb_params.grain_material's, seen from a reader's distance
instead of the manifest's orthographic camera. --parts renders one light at a
time, which is what ambient.css is fitted to.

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
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
import skeuo_kit as kit
import amb_params as ap
from components.plate import build_cap, build_plate

ROOT = os.path.dirname(os.path.abspath(__file__))
VIEWER_MM = 1100.0      # @ambientcss/traced's default viewerDistance

ALBEDO = {"brushed": 0.49, "spun": 0.49, "rubber": ap.RUBBER_ALBEDO}

LIGHTS = [(-1.0, -1.0), (0.0, -1.0), (1.0, 0.0)]

# --parts: one light at a time, for ambient.css. Light adds up, so these give
# any key and fill; the key is low enough that the brightest band is not clipped.
PART_KEY, PART_FILL = 0.3, 0.7
PART_LIGHTS = {
    "brushed": [(0, -1), (0.5, -1), (-1, -1), (-1, -0.5), (1, 0), (0, -0.5)],
    "spun": [(0, -1), (-1, -1)],
    "rubber": [(0, -1), (-1, -1)],
}


def traced_material(finish, albedo=None):
    return ap.grain_material("Traced", albedo or ALBEDO[finish], "blasted" if finish == "rubber" else finish)


def shoot(png, samples):
    os.makedirs(os.path.dirname(png), exist_ok=True)
    kit.setup_render(png, resolution=ap.FRAME_MM * ap.PX_PER_MM, samples=samples)
    ap.finalize_calibration_render(samples=samples, filter_glossy=0.0)
    kit.render_and_save(png)
    print(f"WROTE {png}")


def view_from_reader(frame=ap.FRAME_MM):
    cam = bpy.context.scene.camera
    cam.data.type = "PERSP"
    cam.data.sensor_width = 36.0
    cam.data.lens = 36.0 * VIEWER_MM / frame
    cam.data.clip_end = VIEWER_MM * 2
    cam.location = (0.0, 0.0, VIEWER_MM)


def plate_frame(finish, a, png, samples, albedo=None, width=80, frame=ap.FRAME_MM):
    kit.reset_scene()
    ap.setup_calibration_rig(a, patches=False)
    view_from_reader(frame)
    build_plate(width=width, depth=80, thickness=ap.thickness_mm(a),
                location=(0, 0, ap.plate_z(a)), material=traced_material(finish, albedo=albedo))
    shoot(png, samples)


def parts(only, samples):
    for finish, lights in PART_LIGHTS.items():
        frames = [(f"{finish}_key_light={x:g},{y:g}", x, y, PART_KEY, 0.0) for x, y in lights]
        frames.append((f"{finish}_fill", -1, -1, 0.0, PART_FILL))
        if finish == "rubber":      # a second colour splits body from gloss
            frames += [(n.replace("rubber", "rubber-pale"), *rest) for n, *rest in frames]
        for name, x, y, key, fill in frames:
            if only in name:
                albedo = 0.4 if "pale" in name else None
                a = ap.amb(light_x=float(x), light_y=float(y),
                           key_light_intensity=key, fill_light_intensity=fill)
                plate_frame(finish, a, os.path.join(ROOT, "renders", "materials", name + ".png"), samples, albedo)
    # A panel as wide as a page: across it the lamp's angle to the grain changes.
    for x, y in ((-1, -1), (0, -1)):
        name = f"brushed-wide_key_light={x},{y}"
        if only in name:
            a = ap.amb(light_x=float(x), light_y=float(y), key_light_intensity=PART_KEY, fill_light_intensity=0.0)
            plate_frame("brushed", a, os.path.join(ROOT, "renders", "materials", name + ".png"), samples,
                        width=960, frame=1024)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="traced_materials.py")
    p.add_argument("--samples", type=int, default=128)
    p.add_argument("--only", default="")
    p.add_argument("--parts", action="store_true")
    args = p.parse_args(argv)
    if args.parts:
        return parts(args.only, args.samples)
    for finish in ("brushed", "spun", "rubber", "shiny", "shiny_ref"):
        for lx, ly in LIGHTS:
            name = f"{finish}_light={lx:g},{ly:g}"
            if args.only not in name:
                continue
            a = ap.amb(light_x=lx, light_y=ly)
            png = os.path.join(ROOT, "renders", "traced", name + ".png")
            if not finish.startswith("shiny"):
                plate_frame(finish, a, png, args.samples)
                continue
            # Under the rig's own camera, and with the same cap in matte:
            # what is compared is what the gloss adds.
            kit.reset_scene()
            ap.setup_calibration_rig(a, patches=False)
            b = dict(a, mat="shiny" if finish == "shiny" else "matte", albedo=0.2)
            build_cap(material=ap.material_for(b))
            shoot(png, args.samples)


if __name__ == "__main__":
    main()
