"""Score ray traced mode against ambient3d's calibration renders.

    python3 fit/rig.py cases > cases.json
    node fit/shoot.mjs <outDir> cases.json
    python3 fit/rig.py score <outDir> [sheet.png]

Every manifest scene, sweep frames that move the lamp, and the metals and
rubber of traced_materials.py; same framing, same light. The score is RMS L* error over the frame (the rig's white and black
patches masked out), its mean (bias), and the same inside the element.
Shiny is scored on what gloss ADDS to a matte cap: the page keeps the body flat
and lays the cap's normals over it for the reflection alone.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RIG = os.path.join(HERE, "../../../ambient3d")
sys.path.insert(0, RIG)
from amb_model import amb, reference_layout  # noqa: E402

CLS = {"matte": "", "shiny": "amb-mat-shiny", "glass": "amb-mat-glass", "brushed": "amb-mat-brushed",
       "spun": "amb-mat-brushed-round", "blasted": "amb-mat-blasted"}
SWEEPS = {"elevation": 4, "thickness": 3, "glass": 3, "glass_shadow": 4}


def jobs():
    from amb_model import manifest_jobs
    with open(os.path.join(RIG, "manifest.json")) as fh:
        m = json.load(fh)
    count = {}
    for rel, over, spec in manifest_jobs(m, scenes=[], sweeps=[], all_jobs=True):
        a = amb(**over)
        if spec["builder"] == "cap":
            continue            # gloss is scored on traced_materials.py's frames
        if a["emit"]:
            continue
        if a["mat"] in ("brushed", "spun", "blasted"):
            continue            # superseded by traced_materials.py, below
        kind, name = rel.split("/")[0], rel.split("/")[1]
        if kind == "sweeps":
            if count.get(name, 0) >= SWEEPS.get(name, 0):
                continue
            count[name] = count.get(name, 0) + 1
        elif spec["builder"] == "ground":
            continue
        geo = spec.get("geometry") or m["plate"]
        yield rel.replace(".png", "").replace("/", "__"), rel, a, spec, geo

    for finish, mat, albedo in (("brushed", "brushed", 0.49), ("spun", "spun", 0.49), ("rubber", "blasted", 0.066)):
        for lx, ly in ((-1, -1), (0, -1), (1, 0)):
            rel = f"traced/{finish}_light={lx},{ly}.png"
            a = amb(light_x=lx, light_y=ly, mat=mat, albedo=albedo)
            yield rel.replace(".png", "").replace("/", "__"), rel, a, {"builder": "plate", "eye": 1100}, m["plate"]
    for finish, mat in (("shiny", "shiny"), ("shiny_ref", "matte")):
        for lx, ly in ((-1, -1), (0, -1), (1, 0)):
            rel = f"traced/{finish}_light={lx},{ly}.png"
            yield (rel.replace(".png", "").replace("/", "__"), rel, amb(light_x=lx, light_y=ly, mat=mat, albedo=0.2),
                   {"builder": "cap"}, {"size": [40, 40]})


def css(a, spec, geo):
    w, h = geo["size"]
    dome = spec["builder"] == "cap"
    groove = spec["builder"] == "groove"
    cls = ["ambient", "amb-surface"]
    if a["surface"] != "flat":
        cls.append(f"amb-surface-{a['surface']}")
    cls += [CLS[a["mat"]], "amb-chamfer" if a["chamfer"] else "", "amb-fillet" if a["fillet"] else ""]
    # The rig counts in steps: 4.5 mm thick, 8 up, and 1 of chamfer or 2 of fillet
    t = 0 if dome else a["thickness"] * (-4.5 if groove else 4.5)
    style = (f"left:{128 - w / 2}px;top:{128 - h / 2}px;width:{w}px;height:{h}px;"
             f"--amb-thickness:{t};--amb-elevation:{a['elevation'] * 8};"
             f"--amb-chamfer-width:{min(a['chamfer_width'], a['thickness'])};--amb-fillet-width:{min(a['fillet_width'], a['thickness']) * 2};")
    if a["albedo"] is not None:
        style += "--amb-albedo:color(srgb-linear {0} {0} {0});".format(a["albedo"])
    if dome:
        style += "border-radius:50%;"
    scene = (f"--amb-light-x:{a['light_x']};--amb-light-y:{a['light_y']};--amb-light-saturation:0%;"
             f"--amb-key-light-intensity:{a['key_light_intensity']};--amb-fill-light-intensity:{a['fill_light_intensity']};")
    decals = []
    for d in geo.get("decals") or ():
        x0, y0, x1, y1 = d["rect"]
        decals.append(f"left:{128 + x0}px;top:{128 + y0}px;width:{x1 - x0}px;height:{y1 - y0}px;"
                      "--amb-albedo:color(srgb-linear {0} {0} {0});".format(d["albedo"]))
    return {"class": " ".join(c for c in cls if c), "style": style, "scene": scene, "decals": json.dumps(decals),
            "eye": str(spec.get("eye", 1e6))}


def lin(path):
    c = np.asarray(Image.open(path).convert("RGB")) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4) @ [0.2126, 0.7152, 0.0722]


def lstar(y):
    y = np.clip(y, 0, 1)
    return np.where(y > 0.008856, 116 * np.cbrt(y) - 16, 903.3 * y)


def box(a, k):
    p = np.pad(np.pad(a, k, mode="edge").cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    n = 2 * k + 1
    return (p[n:, n:] - p[:-n, n:] - p[n:, :-n] + p[:-n, :-n]) / n ** 2


def score(out, sheet=None):
    yy, xx = np.mgrid[0:512, 0:512]
    X, Y = (xx + 0.5) / 4 - 64, (yy + 0.5) / 4 - 64
    rows, tiles = [], []
    for name, rel, a, spec, geo in jobs():
        mine = os.path.join(out, name + ".png")
        ref = os.path.join(RIG, "renders", rel)
        if not (os.path.exists(mine) and os.path.exists(ref)):
            continue
        w, h = geo["size"]
        inside = (abs(X) < w / 2) & (abs(Y) < h / 2)
        A, B = lin(ref), lin(mine)
        if spec["builder"] == "cap":
            inside = np.hypot(X, Y) < 19
            if a["mat"] != "shiny":
                continue
            m2 = mine.replace("shiny_", "shiny_ref_")
            r2 = ref.replace("shiny_", "shiny_ref_")
            if not (os.path.exists(m2) and os.path.exists(r2)):
                continue
            flat = lin(m2)
            A, B = np.where(inside, flat + A - lin(r2), 0), np.where(inside, B, 0)
        keep = np.ones_like(inside)
        for sx, sy in reference_layout(a, w, h).values() if "eye" not in spec else ():
            keep &= ~((abs(X - sx) < 5) & (abs(Y - sy) < 5))
        LA, LB = lstar(A), lstar(B)
        d = np.where(keep, LB - LA, 0)
        soft = box(LB, 6) - box(LA, 6)
        rms = lambda v: float(np.sqrt((v ** 2).mean()))
        rows.append((name, rms(d[keep]), d[keep].mean(), rms(d[inside]), d[inside].mean(), rms(soft[inside & keep])))
        tiles.append((LA, LB, d))
    print(f"{'':<42}{'frame':>7}{'bias':>7}{'inside':>8}{'bias':>7}{'blurred':>9}")
    for r in rows:
        print(f"{r[0][:41]:<42}{r[1]:7.2f}{r[2]:7.2f}{r[3]:8.2f}{r[4]:7.2f}{r[5]:9.2f}")
    print(f"{'mean':<42}{np.mean([r[1] for r in rows]):7.2f}{'':7}{np.mean([r[3] for r in rows]):8.2f}{'':7}{np.mean([r[5] for r in rows]):9.2f}")
    if sheet:
        cols = 5
        o = Image.new("L", (cols * 3 * 128 + (cols - 1) * 8, -(-len(tiles) // cols) * 134))
        for i, (LA, LB, d) in enumerate(tiles):
            for k, v in enumerate((LA * 2.55, LB * 2.55, 128 + d * 6)):
                t = Image.fromarray(np.clip(v, 0, 255).astype("uint8")).resize((126, 126), Image.BOX)
                o.paste(t, ((i % cols) * (3 * 128 + 8) + k * 128, (i // cols) * 134))
        o.save(sheet)


if __name__ == "__main__":
    if sys.argv[1] == "cases":
        print(json.dumps({n: css(a, s, g) for n, _, a, s, g in jobs()}))
    else:
        score(*sys.argv[2:])
