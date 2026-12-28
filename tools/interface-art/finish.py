"""python3 tools/interface-art/finish.py RAW: outlines, shadows, the icon sheet and the panel ground."""
import re, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

raw, root = Path(sys.argv[1]), Path(__file__).resolve().parents[2]
art, public = root / "src/interface/art", root / "public/ui"
art.mkdir(exist_ok=True); public.mkdir(parents=True, exist_ok=True)


def dress(im, line, drop, blur, strength=0.75, apart=False):
    """A dark contour and a soft shadow keep the metal legible on any ground."""
    a = im.getchannel("A")
    edge = a.filter(ImageFilter.MaxFilter(line * 2 + 1)).filter(ImageFilter.GaussianBlur(line * 0.5))
    soft = Image.new("L", im.size); soft.paste(a, (0, drop)); soft = soft.filter(ImageFilter.GaussianBlur(blur))
    under = np.maximum(np.asarray(edge) * 0.85, np.asarray(soft) * strength).clip(0, 255).astype("uint8")
    base = Image.merge("RGBA", [Image.new("L", im.size, v) for v in (18, 8, 9)] + [Image.fromarray(under)])
    return base if apart else Image.alpha_composite(base, im)


names = re.findall(r"\w+", re.search(r"ICONS = .*?\((book.*?)\)}", (root / "tools/interface-art/icons.py").read_text())[1])
names = [n.strip("_") for n in names]
cell, cols = 96, 8
sheet = Image.new("RGBA", (cols * cell, -(-len(names) // cols) * cell))
for i, n in enumerate(names):
    big = Image.new("RGBA", (216, 216)); big.paste(Image.open(raw / f"icon-{n}.png"), (12, 10))
    sheet.paste(dress(big, 2, 5, 5).resize((cell, cell), Image.LANCZOS), (i % cols * cell, i // cols * cell))
sheet.save(art / "icons.webp", quality=90, method=6)
(root / "src/interface/art/icons.json").write_text(__import__("json").dumps(names) + "\n")

for n, line, drop, blur in (("medal", 2, 3, 3), ("medal-large", 2, 5, 5), ("frame", 1, 2, 2), ("plaque-left", 1, 5, 4), ("plaque-right", 1, 5, 4), ("dock", 1, 3, 4), ("desk-end", 1, 3, 4), ("arch", 1, 2, 2), ("dial", 2, 5, 4), ("needle", 2, 3, 3), ("primary", 1, 3, 3), ("nameplate", 1, 2, 2)):
    dress(Image.open(raw / f"{n}.png"), line, drop, blur).save(art / f"{n}.webp", quality=90, method=6)
for i in range(8):
    dress(Image.open(raw / f"flag-{i}.png"), 2, 5, 5).resize((240, 176), Image.LANCZOS).save(public / f"flag-{i}.webp", quality=90, method=6)

# plain cloth over its contour and shadow, for flags the player designs (src/game/flags.ts)
bare = Image.open(raw / "flag-cloth.png").convert("RGBA")
pair = Image.new("RGBA", (240, 352))
for i, im in enumerate((bare, dress(bare, 2, 5, 5, apart=True))): pair.paste(im.resize((240, 176), Image.LANCZOS), (0, 176 * i))
pair.save(public / "flag-cloth.webp", lossless=True, exact=True, method=6)

# lacquered leather: fine grain that repeats without a seam
rng = np.random.default_rng(7); n = 256
f = np.hypot(*np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))) + 1e-6
h = np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * np.exp(-((f - 0.09) / 0.05) ** 2)))
c = np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) / f ** 1.4 * ((f > 0.002) & (f < 0.08))))
relief = (np.roll(h, 1, 0) - np.roll(h, -1, 0) + np.roll(h, 1, 1) - np.roll(h, -1, 1)); relief /= relief.std(); c /= c.std()
tone = 1 + relief * 0.075 + c * 0.06
Image.fromarray((np.array([36, 21, 23]) * tone[..., None]).clip(0, 255).astype("uint8")).save(art / "ground.webp", quality=88, method=6)
