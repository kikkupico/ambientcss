"""The ambientcss parameter vocabulary, mapped to physical scene values.

This module is the bridge between the CSS lighting model (--amb-* custom
properties) and the Blender kit: the same names, mapped to millimetres,
light positions, energies and BSDF settings. generate.py uses it to light
beauty shots from amb params; calibrate.py uses it to build the flat-on
orthographic rig whose renders ground the CSS coefficients.

Rig geometry (fixed design constants — the CSS is derived from these,
never the other way around):

  1 CSS px = 1 mm, rendered at PX_PER_MM px/mm for sub-pixel measurement.
  Orthographic camera at (0, 0, CAM_Z) looking straight down -Z with
  image-up = +Y, so CSS screen coords map as sx = X, sy = -Y.
  Key light: one AREA light of size LIGHT_SIZE at
  (LIGHT_R * light_x, -LIGHT_R * light_y, LIGHT_Z), tracked at the origin,
  energy E0 * key_light_intensity. Components deliberately unnormalized so
  per-axis behavior matches the per-axis CSS formulas.
  Fill light: the 'white studio' world (studio_world) — an overhead-softbox
  radiance profile normalized so an up-facing surface receives the same
  irradiance as a uniform background of strength S0 * fill_light_intensity
  (the CSS fill: a lift that softens shadows; the studio look lives in the
  reflections).
"""

import bpy

from components._common import prism_object

# The pure half of the model (constants, amb(), mm mappings) lives in
# amb_model.py so the measurement pipeline can import it without bpy.
from amb_model import (  # noqa: F401  (re-exported for callers)
    PX_PER_MM, FRAME_MM, CAM_Z, LIGHT_R, LIGHT_Z, LIGHT_SIZE,
    GROUND_MM, GROUND_ALBEDO, E0, S0, key_energy, SAGITTA_MM, DARKER_ALBEDO,
    DARKEST_ALBEDO, LIGHTER_ALBEDO, LIGHTEST_ALBEDO,
    CHAMFER_MM_PER_WIDTH, FILLET_MM_PER_WIDTH, ELEVATION_MM_PER_LEVEL,
    THICKNESS_MM_PER_LEVEL, SHEET_MM, SHEET_PROUD_MM, DECAL_PROUD_MM,
    AMB_DEFAULTS, amb, edge_mm, elevation_mm, plate_z, thickness_mm,
    silhouette_mm,
)


# ------------------------------------------------------------- materials ---

def calib_material(name, albedo, rough=1.0):
    """Near-Lambertian neutral: linear-space albedo, no specular sheen."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (albedo, albedo, albedo, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    for socket in ("Specular IOR Level", "Specular"):
        if socket in bsdf.inputs:
            bsdf.inputs[socket].default_value = 0.0
            break
    return mat


# ---- frosted glass ---------------------------------------------------------
#
# .amb-mat-glass's referent: a CLEAR dielectric slab (no tint — the CSS
# class ignores --amb-albedo for the same reason), satin on both faces.
# Roughness 0.65 was chosen from a preview strip (0.5 / 0.65 / 0.8, at rest
# and 16 mm up): 0.5 reads as satin, barely obscuring a stripe two
# elevations behind it; 0.8 is bathroom-window frost that smears the same
# stripe past the fitting window; 0.65 keeps a pattern under the resting
# pane readable and turns it into a proper frosted blur once the pane
# lifts — the behaviour the class is named for.
#
# Three render-side rules, each learned from a wrong picture:
#   * NO shadow-ray transparency trick. The classic "Is Shadow Ray ->
#     Transparent" mix double counts here: Cycles already carries the key
#     under the slab through caustic paths (a big soft area light through
#     rough glass converges in well under 100 samples), and adding direct
#     light on top blows the ground under the pane out to white.
#   * Filter Glossy must be 0 for glass frames (finalize_calibration_render
#     takes it): at its default of 1 it biases every after-diffuse
#     transmission bounce toward a rougher lobe, which loses ~12% of the
#     light reaching the camera from under the pane. Opaque scenes never
#     see this (their glossy-after-diffuse energy is negligible).
#   * A slab's bottom face must not be coplanar with the ground (plate_z).
GLASS_ROUGHNESS = 0.65
GLASS_IOR = 1.5


def glass_material(name, rough=GLASS_ROUGHNESS, ior=GLASS_IOR):
    """Clear frosted-glass slab material. Keeps the Principled BSDF's
    default specular level: the dielectric's Fresnel reflection IS the
    pane's surface, unlike calib_material's Lambertian base."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["IOR"].default_value = ior
    bsdf.inputs["Transmission Weight"].default_value = 1.0
    return mat


# ---- micro-relief materials (brushed / spun / blasted) -------------------
#
# Brushed and spun are aluminium, a true conductor; blasted is rubber, a dark
# dielectric taking the texture of a bead-blasted mould. Each is a Noise
# Texture height field bump-mapped at its grain, which for the metals also
# steers an anisotropic lobe. No geometry in this kit has a UV map, so every
# coordinate comes from Object space, in local mm.
#
# The periods are INPUTS, not fit outputs: the reference photographs carry no
# physical scale. Roughness, relief depth and albedo were solved against the
# photographs' tone, grain and skew (derived/notes/{brushed,blasted}.md).
GRAIN_ACROSS_MM = 2.5      # fine dimension: ridge pitch across the cut.
                           # Pinned to the rig's 4 px/mm resolution (10
                           # px/period), not to a real finish's grit: tried
                           # at 0.6mm first and measured almost no
                           # anisotropy (a 0/90deg light-angle RMS ratio of
                           # ~1.1) because 2.4 px/period sits at the Bump
                           # node's derivative estimate and Cycles' pixel AA
                           # low-pass corner, which crushes the fine axis and
                           # leaves the coarse axis untouched — an estimator
                           # artifact, not the physics. 2.5mm (10 px/period)
                           # measures a real ~2x std ratio between along- and
                           # across-grain light angles; going finer than the
                           # render can resolve just re-introduces the same
                           # crush.
GRAIN_ALONG_MM = 40.0      # coarse dimension: streak length along the cut
BLAST_PERIOD_MM = 2.5      # isotropic bead-blast dimple size — same grit
                           # pitch as the metals' across-grain ridges, for
                           # the same resolvability reason
GRAIN_ROUGHNESS = 0.55     # ground/lathe metal: some specular, well spread
GRAIN_ANISO = 0.75         # strong directional highlight from the grooves
# What --amb-albedo means for a metal. A conductor has no body colour, so its
# albedo is the tone it had when it was painted grey: .49 stands for aluminium,
# whose mirror reflectance is .91, and other colours scale with it.
METAL_F0_PER_ALBEDO = 0.91 / 0.49
RUBBER_ALBEDO = 0.066
RUBBER_ROUGHNESS = 0.43
GRAIN_BUMP_STRENGTH = 1.0
# Relief depth. Far above Blender's .001mm default, which samples a height
# field this smooth as flat.
METAL_BUMP_MM = 0.2
RUBBER_BUMP_MM = 0.32
GRAIN_REPR_RADIUS_MM = 28.0  # spun: representative radius converting the
                             # angular coordinate to an arc-length in mm, so
                             # its along-grain period shares GRAIN_ALONG_MM's
                             # units instead of tying pitch to plate size


def _height_field(nt, finish):
    """Noise-texture height field, anisotropically stretched to `finish`'s
    grain direction, and (for brushed/spun) the tangent that direction
    implies for the Anisotropic BSDF lobe. Returns
    (height_output_socket, tangent_output_socket_or_None)."""
    texco = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Detail"].default_value = 2.0
    noise.inputs["Roughness"].default_value = 0.6

    if finish == "blasted":
        mapping = nt.nodes.new("ShaderNodeMapping")
        s = 1.0 / BLAST_PERIOD_MM
        mapping.inputs["Scale"].default_value = (s, s, s)
        nt.links.new(texco.outputs["Object"], mapping.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
        return noise.outputs["Factor"], None

    if finish == "brushed":
        # Grain runs along local X: coarse (long-period) frequency on X,
        # fine (short-period) frequency on Y — mirrors the CSS tile's own
        # baseFrequency convention ("coarse in x, fine in y", grain
        # horizontal).
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (
            1.0 / GRAIN_ALONG_MM, 1.0 / GRAIN_ACROSS_MM, 1.0)
        nt.links.new(texco.outputs["Object"], mapping.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
        tangent = nt.nodes.new("ShaderNodeCombineXYZ")
        tangent.inputs["X"].default_value = 1.0
        return noise.outputs["Factor"], tangent.outputs["Vector"]

    if finish == "spun":
        # Polar remap: radius (Length of the object-space position) is the
        # ACROSS-grain axis, same fine pitch as brushed; angle * a
        # representative radius is the ALONG-grain axis (arc length in mm),
        # same coarse pitch as brushed — the lathe cuts circumferentially at
        # whatever grit the belt sands linearly.
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(texco.outputs["Object"], sep.inputs["Vector"])
        length = nt.nodes.new("ShaderNodeVectorMath")
        length.operation = "LENGTH"
        nt.links.new(texco.outputs["Object"], length.inputs[0])
        angle = nt.nodes.new("ShaderNodeMath")
        angle.operation = "ARCTAN2"
        nt.links.new(sep.outputs["Y"], angle.inputs[0])
        nt.links.new(sep.outputs["X"], angle.inputs[1])
        arc = nt.nodes.new("ShaderNodeMath")
        arc.operation = "MULTIPLY"
        arc.inputs[1].default_value = GRAIN_REPR_RADIUS_MM
        nt.links.new(angle.outputs["Value"], arc.inputs[0])
        along = nt.nodes.new("ShaderNodeMath")
        along.operation = "MULTIPLY"
        along.inputs[1].default_value = 1.0 / GRAIN_ALONG_MM
        nt.links.new(arc.outputs["Value"], along.inputs[0])
        across = nt.nodes.new("ShaderNodeMath")
        across.operation = "MULTIPLY"
        across.inputs[1].default_value = 1.0 / GRAIN_ACROSS_MM
        nt.links.new(length.outputs["Value"], across.inputs[0])
        combine = nt.nodes.new("ShaderNodeCombineXYZ")
        nt.links.new(along.outputs["Value"], combine.inputs["X"])
        nt.links.new(across.outputs["Value"], combine.inputs["Y"])
        nt.links.new(combine.outputs["Vector"], noise.inputs["Vector"])
        tangent = nt.nodes.new("ShaderNodeTangent")
        tangent.direction_type = "RADIAL"
        tangent.axis = "Z"
        return noise.outputs["Factor"], tangent.outputs["Tangent"]

    raise ValueError(f"unknown grain finish '{finish}'")


def grain_material(name, albedo, finish):
    """Brushed | spun aluminium, or blasted rubber."""
    metal = finish != "blasted"
    mat = calib_material(
        name, min(1.0, albedo * METAL_F0_PER_ALBEDO) if metal else albedo,
        rough=GRAIN_ROUGHNESS if metal else RUBBER_ROUGHNESS)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Metallic"].default_value = 1.0 if metal else 0.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.5

    height, tangent = _height_field(nt, finish)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = GRAIN_BUMP_STRENGTH
    bump.inputs["Distance"].default_value = METAL_BUMP_MM if metal else RUBBER_BUMP_MM
    nt.links.new(height, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    if metal:
        bsdf.inputs["Anisotropic"].default_value = GRAIN_ANISO
        # A quarter turn: Principled's wide axis is its tangent, and light
        # scatters ACROSS a groove (the groove renders of traced_metals.py).
        bsdf.inputs["Anisotropic Rotation"].default_value = 0.25
        nt.links.new(tangent, bsdf.inputs["Tangent"])
    return mat


_GRAIN_KINDS = ("brushed", "spun", "blasted")


def material_for(a, name="PlateMat", albedo=None):
    """Plate material for an amb material kind (calibration variant)."""
    if albedo is None:
        albedo = a["albedo"] if a["albedo"] is not None else GROUND_ALBEDO
    kind = a["mat"]
    if a["emit"]:
        mat = calib_material(name, 0.05)
        bsdf = next(n for n in mat.node_tree.nodes
                    if n.type == "BSDF_PRINCIPLED")
        from skeuo_kit import hex_to_linear
        bsdf.inputs["Emission Color"].default_value = (
            *hex_to_linear(a["emit"]), 1.0)
        # just over display white: reads as a lit LED face and trips the
        # bloom threshold without swamping the frame
        bsdf.inputs["Emission Strength"].default_value = 1.5
        return mat
    if kind == "matte":
        return calib_material(name, albedo, rough=1.0)
    if kind == "shiny":
        mat = calib_material(name, albedo, rough=0.08)
        bsdf = next(n for n in mat.node_tree.nodes
                    if n.type == "BSDF_PRINCIPLED")
        for socket in ("Specular IOR Level", "Specular"):
            if socket in bsdf.inputs:
                bsdf.inputs[socket].default_value = 0.5
                break
        return mat
    if kind == "glass":
        return glass_material(name)   # clear: albedo does not apply
    if kind in _GRAIN_KINDS:
        return grain_material(name, albedo, kind)
    raise ValueError(f"unknown material kind '{kind}'")


# --------------------------------------------------------------- lighting ---

def studio_world(a):
    """The 'white studio' fill world (see amb_model studio constants): a
    directional radiance profile over the world ray's z — overhead softbox
    plateau, neutral walls at the horizon, dimmer floor — normalized by
    studio_norm() so an up-facing surface receives exactly the irradiance
    of the uniform world this replaces (S0 * fill). The node graph mirrors
    amb_model.studio_profile: two Smooth Step Map Ranges (above / below the
    horizon) switched at z = 0."""
    from amb_model import (STUDIO_CAP_COS, STUDIO_TOP, STUDIO_BELOW,
                           STUDIO_EASE, studio_norm)

    world = bpy.data.worlds.new("AmbStudio")
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes["Background"]
    bg.inputs["Strength"].default_value = S0 * a["fill_light_intensity"]

    texco = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(texco.outputs["Generated"], sep.inputs["Vector"])
    z = sep.outputs["Z"]

    def map_range(lo, hi, out_lo, out_hi):
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.interpolation_type = "SMOOTHSTEP"
        mr.clamp = True
        mr.inputs["From Min"].default_value = lo
        mr.inputs["From Max"].default_value = hi
        mr.inputs["To Min"].default_value = out_lo
        mr.inputs["To Max"].default_value = out_hi
        nt.links.new(z, mr.inputs["Value"])
        return mr

    above = map_range(0.0, STUDIO_CAP_COS, 1.0, STUDIO_TOP)
    below = map_range(-STUDIO_EASE, 0.0, STUDIO_BELOW, 1.0)

    gate = nt.nodes.new("ShaderNodeMath")
    gate.operation = "GREATER_THAN"
    nt.links.new(z, gate.inputs[0])
    gate.inputs[1].default_value = 0.0

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    nt.links.new(gate.outputs["Value"], mix.inputs["Factor"])
    nt.links.new(below.outputs["Result"], mix.inputs["A"])
    nt.links.new(above.outputs["Result"], mix.inputs["B"])

    scale = nt.nodes.new("ShaderNodeMath")
    scale.operation = "MULTIPLY"
    nt.links.new(mix.outputs["Result"], scale.inputs[0])
    scale.inputs[1].default_value = studio_norm()

    nt.links.new(scale.outputs["Value"], bg.inputs["Color"])
    return world


def apply_lighting(a, target=(0.0, 0.0, 0.0)):
    """Key area light positioned from light-x/y + the studio fill world.
    Replaces any studio lights; returns the key light object."""
    scene = bpy.context.scene

    scene.world = studio_world(a)

    empty = bpy.data.objects.new("AmbLightTarget", None)
    empty.location = target
    bpy.context.collection.objects.link(empty)

    ldata = bpy.data.lights.new("AmbKey", type="AREA")
    ldata.energy = key_energy(a)
    ldata.size = LIGHT_SIZE
    key = bpy.data.objects.new("AmbKey", ldata)
    key.location = (LIGHT_R * a["light_x"], -LIGHT_R * a["light_y"], LIGHT_Z)
    bpy.context.collection.objects.link(key)
    tc = key.constraints.new("TRACK_TO")
    tc.target = empty
    tc.track_axis = "TRACK_NEGATIVE_Z"
    tc.up_axis = "UP_Y"
    return key


# ---------------------------------------------------------------- the rig ---

def _reference_patches(a, plate_w, plate_d):
    """White tile and black trap at the light-perpendicular anchors from
    amb_model.reference_layout — clear of bloom, shadow and the profile
    bands for every light direction and plate size. Measured values are
    anchored against these to neutralize exposure drift."""
    from amb_model import reference_layout

    layout = reference_layout(a, plate_w, plate_d)
    pts = [(-4, -4), (4, -4), (4, 4), (-4, 4)]
    for name, albedo in (("white", 1.0), ("black", 0.0)):
        sx, sy = layout[name]
        prism_object(f"Ref{name.capitalize()}", pts, 0.0, 0.2,
                     location=(sx, -sy, 0.0),  # screen mm -> blender Y flip
                     material=calib_material(f"Ref{name.capitalize()}", albedo))


def build_decals(decals):
    """Flush backdrop decals under a (glass) subject: each
    {"albedo": a, "rect": [sx0, sy0, sx1, sy1]} in screen mm becomes a
    thin dark/light tile embedded in the ground, DECAL_PROUD_MM above it —
    the same never-coplanar trick as the t0 sheet."""
    for i, decal in enumerate(decals or ()):
        sx0, sy0, sx1, sy1 = decal["rect"]
        # screen mm -> blender: X = sx, Y = -sy (CCW in blender space)
        pts = [(sx0, -sy1), (sx1, -sy1), (sx1, -sy0), (sx0, -sy0)]
        prism_object(f"Decal{i}", pts, -0.5, DECAL_PROUD_MM,
                     material=calib_material(f"Decal{i}", decal["albedo"]))


def setup_calibration_rig(a, plate_size=(80.0, 80.0), resolution=None,
                          patches=True):
    """Ground plane, reference patches, flat-on ortho camera and amb
    lighting. Call on a reset scene; add the subject afterwards (or before —
    order does not matter). Returns the ground object. `patches=False`
    drops the white/black reference patches (component grounding shots,
    which are published imagery rather than measured frames)."""
    scene = bpy.context.scene

    ground_mat = calib_material("GroundMat", GROUND_ALBEDO)
    g = GROUND_MM / 2
    # 12 mm of body below the surface: enough material for a knob-scale
    # groove recess to cut into (the slab is opaque either way)
    ground = prism_object("Ground", [(-g, -g), (g, -g), (g, g), (-g, g)],
                          -12.0, 0.0, material=ground_mat)

    if patches:
        _reference_patches(a, plate_size[0], plate_size[1])

    cam_data = bpy.data.cameras.new("CalibCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = FRAME_MM
    cam_data.clip_start = 1.0
    cam_data.clip_end = CAM_Z * 4
    cam = bpy.data.objects.new("CalibCam", cam_data)
    cam.location = (0.0, 0.0, CAM_Z)
    cam.rotation_euler = (0.0, 0.0, 0.0)  # looks down -Z, image-up = +Y
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    apply_lighting(a)

    res = resolution or FRAME_MM * PX_PER_MM
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    return ground


def enable_bloom(threshold=1.0, size=0.03):
    """Compositor Fog Glow for emissive scenes only — Cycles emission does
    not bleed on its own. Parameters are fixed so the halo is
    reproducible; recorded here, not in the manifest. Uses the Blender 5
    node-group compositor (glare options are input sockets there)."""
    scene = bpy.context.scene
    tree = bpy.data.node_groups.new("AmbBloom", "CompositorNodeTree")
    tree.interface.new_socket("Image", in_out="OUTPUT",
                              socket_type="NodeSocketColor")
    rl = tree.nodes.new("CompositorNodeRLayers")
    glare = tree.nodes.new("CompositorNodeGlare")
    for socket, value in (("Type", "Fog Glow"), ("Quality", "High"),
                          ("Threshold", threshold), ("Size", size)):
        try:
            glare.inputs[socket].default_value = value
        except (KeyError, TypeError):
            pass
    out = tree.nodes.new("NodeGroupOutput")
    tree.links.new(rl.outputs["Image"], glare.inputs["Image"])
    tree.links.new(glare.outputs["Image"], out.inputs["Image"])
    scene.compositing_node_group = tree


def finalize_calibration_render(samples=512, filter_glossy=1.0):
    """Deterministic, measurement-grade render settings. Call after
    skeuo_kit.setup_render(); asserts the Standard view transform, which the
    whole measurement pipeline depends on (AgX would poison every fit).
    `filter_glossy` is Cycles' Filter Glossy (default 1.0, as every opaque
    frame was rendered with); glass frames pass 0 — see GLASS_ROUGHNESS."""
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.cycles.blur_glossy = filter_glossy
    scene.cycles.seed = 0
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except TypeError:
        pass
    assert scene.view_settings.view_transform == "Standard", (
        "calibration renders require the Standard view transform")


# ---------------------------------------------------------------- argparse ---

def add_argparse_group(parser):
    """--amb-* flags mirroring the CSS custom properties, for generate.py.
    Returns the group. Use amb_from_args() to collect them."""
    group = parser.add_argument_group("ambientcss parameters")
    group.add_argument("--amb-light-x", type=float, default=None)
    group.add_argument("--amb-light-y", type=float, default=None)
    group.add_argument("--amb-key-light-intensity", type=float, default=None)
    group.add_argument("--amb-fill-light-intensity", type=float, default=None)
    group.add_argument("--amb-elevation", type=float, default=None)
    group.add_argument("--amb-thickness", type=float, default=None)
    group.add_argument("--amb-chamfer", type=float, default=None)
    group.add_argument("--amb-chamfer-width", type=float, default=None)
    group.add_argument("--amb-fillet", type=float, default=None)
    group.add_argument("--amb-fillet-width", type=float, default=None)
    group.add_argument("--amb-mat",
                       choices=["matte", "shiny", "glass",
                                "brushed", "spun", "blasted"],
                       default=None)
    group.add_argument("--amb-emit", default=None, metavar="HEX")
    return group


def amb_from_args(args):
    """Collect --amb-* argparse values into an amb dict; None if none given."""
    overrides = {}
    for key in AMB_DEFAULTS:
        val = getattr(args, f"amb_{key}", None)
        if val is not None:
            overrides[key] = val
    return amb(**overrides) if overrides else None
