"""python3 tools/models/plants.py CELLS LEAVES BARKS
Puts the pictures of scans.py (CELLS), those of foliage.py (LEAVES: palm frond, corn) and photographs of bark on one sheet:
public/models/foliage.webp and foliage-normal.webp. Every plant is divided by its mean colour and halved, so the models say how green it is.
Cells, counted from the bottom left, are listed in src/game/foliage.ts."""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

cells, leaves, barks = sys.argv[1:4]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
N, C = 2048, 512
sheet, bump = np.zeros((N, N, 4), np.float32), np.tile(np.array([.5, .5, 1], np.float32), (N, N, 1))


def fill(img, ok):
    """Carries the colours on into the empty parts, or the edges would turn dark from afar."""
    levels = [(img * ok, ok)]
    while levels[-1][1].shape[0] > 4:
        half = lambda a: (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
        levels.append((half(levels[-1][0]), half(levels[-1][1])))
    c, w = levels[-1]
    out = c / np.maximum(w, 1e-5)
    for c, w in reversed(levels[:-1]):
        up = out.repeat(2, 0).repeat(2, 1)
        out = np.where(w > .001, c / np.maximum(w, 1e-5), up)
    return out


def put(at, color, normal, wide=1, soft=.8):
    x, y = at[0] * C, N - (at[1] + 1) * C
    a = color[..., 3:]; solid = (a > .5).astype(np.float32)
    mean = (color[..., :3] * solid).sum((0, 1)) / max(1, solid.sum())
    rgb = fill(color[..., :3], solid) / np.maximum(mean, .01); grey = rgb.mean(2, keepdims=True)
    rgb = np.clip((grey + (rgb - grey) * .3) * .5, 0, 1)
    edge = np.ones(a.shape[:2], np.float32); edge[:4] = edge[-3:] = 0; edge[:, :4] = edge[:, -4:] = 0  # nothing may bleed into the next cell
    sheet[y:y + C, x:x + C * wide] = np.dstack([rgb, a[..., 0] * edge])
    n = normal[..., :3] * 2 - 1
    n *= np.where(n[..., 2:] < 0, -1, 1); n[..., :2] *= soft; n[..., 2] = np.maximum(n[..., 2], .35)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    bump[y:y + C, x:x + C * wide] = fill(n, solid) * .5 + .5
    print(at, "covers", round(float(solid.mean()), 2), "mean", mean.round(3))


read = lambda f, mode="RGBA": np.asarray(Image.open(f).convert(mode)).astype(np.float32) / 255
for name, at in dict(grass0=(0, 1), grass1=(1, 1), broad0=(2, 1), broad1=(3, 1), thick0=(2, 2), thick1=(3, 2), fir0=(0, 3), fir1=(1, 3), fern=(2, 3), shruba=(3, 3)).items():
    put(at, read(f"{cells}/{name}.png"), read(f"{cells}/{name}-normal.png"))


def sward():
    """A tuft of a few broad blades that can still be told apart when it is drawn small; it fills the lower half of its cell."""
    from PIL import ImageDraw
    k, r = 4, np.random.default_rng(12); pic = Image.new("RGBA", (C * k, C * k), (0, 0, 0, 0)); nor = Image.new("RGB", (C * k, C * k), (128, 128, 255)); pen, npen = ImageDraw.Draw(pic), ImageDraw.Draw(nor)
    blades = sorted(((r.uniform(.12, .88), r.uniform(.24, .485) * (1 - i % 3 * .12), r.uniform(.6, 1)) for i in range(30)), key=lambda b: -b[1])
    for x, tall, tone in blades:
        lean = (x - .5) * .55 + r.uniform(-.13, .13); half = r.uniform(.010, .016); steps = 14
        spine = [(x + lean * (t / steps) ** 1.8, tall * (t / steps) * (1 - .12 * abs(lean) * (t / steps))) for t in range(steps + 1)]
        for t in range(steps):
            (x0, y0), (x1, y1) = spine[t], spine[t + 1]; w0, w1 = half * (1 - (t / steps) ** 1.6), half * (1 - ((t + 1) / steps) ** 1.6)
            c = tone * (.45 + .6 * (t / steps)); q = lambda a, b: (a * C * k, (1 - b) * C * k)
            for side, light in ((-1, .86), (1, 1.1)):
                shape = [q(x0, y0), q(x0 + side * w0, y0), q(x1 + side * w1, y1), q(x1, y1)]
                v = int(np.clip(c * light * 200, 0, 255)); pen.polygon(shape, fill=(v, v, int(v * .93), 255)); npen.polygon(shape, fill=(128 + side * 45, 140, 225))
    small = lambda im, mode: np.asarray(im.resize((C, C), Image.LANCZOS).convert(mode)).astype(np.float32) / 255
    put((3, 0), small(pic, "RGBA"), small(nor, "RGB"))


sward()
own, ownn = read(f"{leaves}/leaves.png"), read(f"{leaves}/leaves-normal.png")
cut = lambda a, x, y, w=1: a[N - (y + 1) * C:N - y * C, x * C:(x + w) * C]
frond = cut(own, 0, 2, 2).copy()
frond[..., 3] = nd.grey_erosion(frond[..., 3], size=(5, 7))  # gaps between the leaflets that still show from afar
y, x = np.mgrid[0:C, 0:C * 2]; away = np.abs(y - C / 2)
frond[..., 3] *= np.clip(((x * .62 - away) % 34 - 9) / 3 + (away < 5) * 9, 0, 1)
put((0, 2), frond, cut(ownn, 0, 2, 2), 2)
put((2, 0), cut(own, 1, 1), cut(ownn, 1, 1))


calm = lambda v: v.mean(2, keepdims=True) * .6 + v * .4


def bark(at, name, x0, w):
    pic = Image.open(f"{barks}/{name}_Diff.png").convert("RGB").resize((C, C), Image.LANCZOS).crop((0, 0, w, C))
    rgb = np.asarray(pic).astype(np.float32) / 255
    h = np.asarray(Image.open(f"{barks}/{name}_Disp.png").resize((C, C))).astype(np.float32)
    if h.ndim > 2: h = h[..., 0]
    h = (h - h.mean()) / max(1e-6, h.std()); gy, gx = np.gradient(h[:, :w])
    n = np.dstack([-gx * 1.1, gy * 1.1, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    x, y = at[0] * C + x0, N - (at[1] + 1) * C
    sheet[y:y + C, x:x + w] = np.dstack([np.clip(calm(rgb / rgb.mean((0, 1))) * .5, 0, 1), np.ones((C, w))]); bump[y:y + C, x:x + w] = n * .5 + .5


bark((0, 0), "bark_willow", 0, 256); bark((0, 0), "palm_tree_bark", 256, 256); bark((1, 0), "pine_bark", 0, 512)
im = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8))
im(sheet).save(f"{root}/public/models/foliage.webp", quality=88, alpha_quality=92, method=4, exact=True)
im(bump).resize((1024, 1024), Image.LANCZOS).save(f"{root}/public/models/foliage-normal.webp", quality=90, method=4)
for f in ("foliage", "foliage-normal"): print(f, os.path.getsize(f"{root}/public/models/{f}.webp") // 1024, "KB")
back = Image.new("RGBA", (N, N), (120, 140, 190, 255)); back.alpha_composite(im(sheet)); back.convert("RGB").resize((1100, 1100)).save(f"{cells}/../sheet.jpg")
