"""Build the RateIt website animations, animated WebP by default (docs/media) from screenshots/.
Usage: python3 scripts/build-site-animations.py screenshots docs/media /tmp/frames [tour rate library stats yours]
Needs Pillow and ffmpeg."""
import os, shutil, subprocess, sys
from PIL import Image

SRC = sys.argv[1]          # screenshots folder
OUT = sys.argv[2]          # docs/media
TMP = sys.argv[3]          # scratch frames dir
BG = (8, 8, 26)
CW, CH = 2940, 1674        # canvas, the main screenshot size
FORMAT = os.environ.get('FORMAT', 'webp')   # webp (default) or gif
FPS = int(os.environ.get('FPS', 25))   # 25 fps = an exact 4/100 s GIF frame delay

_cache = {}
def canvas(name):
    if name in _cache:
        return _cache[name]
    im = Image.open(os.path.join(SRC, name + ".png")).convert("RGBA")
    s = min(CW / im.width, CH / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    c = Image.new("RGBA", (CW, CH), BG + (255,))
    c.alpha_composite(im, ((CW - im.width) // 2, (CH - im.height) // 2))
    c = c.convert("RGB")
    _cache[name] = c
    return c

FULL = (0, 0, CW, CH)

def view(name, box, w, h):
    x, y, bw, bh = box
    return canvas(name).resize((w, h), Image.LANCZOS, box=(x, y, x + bw, y + bh))

def ease(t):
    return 4 * t ** 3 if t < 0.5 else 1 - (-2 * t + 2) ** 3 / 2

def lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(4))

def build(gif, steps, width, hold=2.4, fade=0.4, zoom=0.8):
    """steps: list of (screenshot, box). A step on the same screenshot as the one
    before it zooms; a new screenshot cross-fades. The loop fades back to the start."""
    h = round(width * CH / CW)
    d = os.path.join(TMP, gif)
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    frames = []
    def push(img, n=1):
        for _ in range(n):
            frames.append(img)
    cur = steps[0]
    push(view(cur[0], cur[1], width, h), round(hold * FPS))
    for nxt in steps[1:] + [steps[0]]:
        if nxt[0] == cur[0]:
            n = round(zoom * FPS)
            for i in range(1, n + 1):
                push(view(cur[0], lerp(cur[1], nxt[1], ease(i / n)), width, h))
        else:
            a = view(cur[0], cur[1], width, h)
            b = view(nxt[0], nxt[1], width, h)
            n = round(fade * FPS)
            for i in range(1, n + 1):
                push(Image.blend(a, b, ease(i / n)))
        cur = nxt
        if nxt is not steps[0]:
            push(view(cur[0], cur[1], width, h), round(hold * FPS))
    for i, f in enumerate(frames):
        f.save(os.path.join(d, f"{i:04d}.png"))
    if FORMAT == "gif":
        out = os.path.join(OUT, gif + ".gif")
        args = ["-filter_complex", os.environ.get("GIF_FILTER",
                "split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=floyd_steinberg:diff_mode=rectangle")]
    else:  # animated WebP: full colour, identical frames merged by the encoder
        out = os.path.join(OUT, gif + ".webp")
        args = ["-c:v", "libwebp_anim", "-lossless", "0", "-quality", os.environ.get("Q", "85"),
                "-compression_level", "6", "-pix_fmt", "yuv420p"]
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS),
                    "-i", os.path.join(d, "%04d.png"), *args, "-loop", "0", out], check=True)
    print(gif, len(frames), "frames", round(os.path.getsize(out) / 1e6, 2), "MB")

W_TOUR = int(os.environ.get('W_TOUR', 1920))
W = int(os.environ.get('W', 1600))

SCORE = (1660, 945, 1280, 729)
GRID = (437, 207, 1208, 688)
CARD = (644, 300, 1652, 941)
FAME = (812, 112, 1596, 909)
YEAR = (805, 362, 1619, 922)

which = sys.argv[4:] or ["tour", "rate", "library", "stats", "yours"]
if "tour" in which:
    build("tour", [("Main", FULL), ("Search", FULL), ("Rating", FULL), ("Rating", SCORE),
                   ("Rated_Albums", FULL), ("Gallery", FULL), ("Card", FULL),
                   ("custom_criteria", FULL), ("profile", FULL), ("year_review", FULL)], W_TOUR, hold=2.2)
if "rate" in which:
    build("rate", [("Search", FULL), ("Rating", FULL), ("Rating", SCORE)], W)
if "library" in which:
    build("library", [("Rated_Albums", FULL), ("Gallery", FULL), ("Gallery", GRID), ("Card", CARD)], W)
if "stats" in which:
    build("stats", [("profile", FULL), ("profile", FAME), ("year_review", FULL), ("year_review", YEAR)], W)
if "yours" in which:
    build("yours", [("custom_criteria", FULL), ("export_html", FULL), ("Sign_up", FULL)], W)
