"""Puts the hero films together:

    python3 assemble.py            # both modes, from out/{blender,css}/<mode>

The camera comes down over the Blender console, a wipe swaps in the CSS one, it
is played for two bars, a second wipe brings Blender back and the camera lifts
again, so the film loops. Writes, for day and night:

    apps/demo/src/assets/console-<mode>.mp4 and .jpg   the demo's film
    ambientcss-<mode>.gif                              the README's
    apps/demo/public/og-image.png                      the link preview
"""
import os
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
FPS, GIF_FPS, GIF_W = 30, 10, 640
OPEN, FLAT, WIPE, REST = .5, .5, .9, .3          # seconds
FONT = os.path.join(ROOT, "ambient3d", "fonts", "Michroma-Regular.ttf")


def tag(img, left, right, dark):
    """Which renderer is on which side."""
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(FONT, 20)
    ink = (225, 227, 232) if dark else (40, 42, 48)
    y = img.height - 40
    if left:
        d.text((40, y), left, font=f, fill=ink)
    if right:
        d.text((img.width - 40 - d.textlength(right, font=f), y), right, font=f, fill=ink)
    return img


def wipe(a, b, t, dark):
    """`b` comes in from the left over `a`."""
    x = round(a.width * t * t * (3 - 2 * t))
    out = a.copy()
    out.paste(b.crop((0, 0, x, b.height)), (0, 0))
    if 0 < x < a.width:
        ImageDraw.Draw(out).rectangle((x - 1, 0, x, a.height), fill=(235, 237, 240) if dark else (90, 93, 100))
    return out


def frames(mode):
    dark = mode == "night"
    load = lambda side: [Image.open(os.path.join(HERE, "out", side, mode, n)).convert("RGB")
                         for n in sorted(os.listdir(os.path.join(HERE, "out", side, mode)))]
    blender, css = load("blender"), load("css")
    assert blender[0].size == css[0].size, (blender[0].size, css[0].size)
    n = lambda s: round(s * FPS)
    b = lambda img: tag(img.copy(), None, "Blender", dark)
    c = lambda img: tag(img.copy(), "CSS", None, dark)
    move = [b(i) for i in blender]
    there = [tag(wipe(blender[-1], css[0], i / n(WIPE), dark), "CSS" if i > n(WIPE) * .3 else None, "Blender" if i < n(WIPE) * .85 else None, dark) for i in range(1, n(WIPE))]
    play = [c(i) for i in css]
    # The way back is the way there, reversed, so neither caption ever moves
    return [move[0]] * n(OPEN) + move + [move[-1]] * n(FLAT) + there + [play[0]] * n(REST) + play \
        + [play[0]] * n(REST) + there[::-1] + [move[-1]] * n(REST) + move[-2:0:-1]


def run(*cmd):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *cmd], check=True)


def film(mode):
    stage = os.path.join(HERE, "out", "film", mode)
    shutil.rmtree(stage, ignore_errors=True)
    os.makedirs(stage)
    seq = frames(mode)
    for i, img in enumerate(seq):
        img.save(os.path.join(stage, f"{i:04d}.png"), compress_level=1)
    src = ["-framerate", str(FPS), "-i", os.path.join(stage, "%04d.png")]
    out = os.path.join(ROOT, "apps", "demo", "src", "assets", f"console-{mode}")
    run(*src, "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out + ".mp4")
    seq[0].save(out + ".jpg", quality=85)
    if mode == "night":     # the link preview: 1200 x 630 of the opening view
        view = Image.open(os.path.join(HERE, "out", "blender", mode, "0000.png")).convert("RGB")
        w, h = view.size
        cut = (h - w * 630 / 1200) / 2
        view.crop((0, round(cut), w, round(h - cut))).resize((1200, 630), Image.LANCZOS).save(os.path.join(ROOT, "apps", "demo", "public", "og-image.png"))
    gif = os.path.join(ROOT, f"ambientcss-{mode}.gif")
    run(*src, "-filter_complex", f"fps={GIF_FPS},scale={GIF_W}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle", gif)
    size = lambda f: f"{os.path.basename(f)} {os.path.getsize(f) / 1e6:.1f} MB"
    print(f"{mode}: {len(seq) / FPS:.1f} s,", size(out + ".mp4"), size(out + ".jpg"), size(gif))


with ThreadPoolExecutor(2) as pool:
    list(pool.map(film, ("day", "night")))
