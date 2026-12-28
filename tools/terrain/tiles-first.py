"""Turns the sheet of ground materials into seamless tiles, one below the other.

Usage, from the project folder: python3 tools/terrain/tiles.py   (needs numpy, scipy, Pillow)
Reads  tools/terrain/art/ground-sheet.webp (3 by 2: grass, steppe, sand, forest floor, marsh, soil) and public/map/rock.webp
Writes public/map/tiles.webp; the order is that of TILES in src/game/ground.ts
"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd

N = 512
sheet = Image.open("tools/terrain/art/ground-sheet.webp").convert("RGB")
s = sheet.width // 3
cells = [sheet.crop((i * s + 5, j * s + 5, (i + 1) * s - 5, (j + 1) * s - 5)) for j in range(2) for i in range(3)]
cells.append(Image.open("public/map/rock.webp").convert("RGB"))
# how much colour is kept, and the tint that makes the seven sit together in one landscape
TONE = [(0.72, (1.16, 1.02, 0.98)), (0.85, (0.98, 1.0, 0.98)), (0.82, (0.98, 0.98, 1.0)), (0.85, (1.0, 1.06, 1.0)), (0.85, (1.0, 1.0, 1.0)), (0.9, (1.05, 1.0, 0.96)), (1.0, (1.12, 1.1, 1.08))]
y, x = np.mgrid[0:N, 0:N]
edge = np.minimum(np.minimum(x, N - 1 - x), np.minimum(y, N - 1 - y))
out = []
for k, (cell, (chroma, tint)) in enumerate(zip(cells, TONE)):
    a = np.asarray(cell.resize((N, N), Image.LANCZOS)).astype(float) / 255
    if k < 6:
        # the same picture moved by half its size covers the edges; the brighter blades of either stay on top
        moved = np.roll(a, (N // 2, N // 2), (0, 1))
        w = np.clip((edge - 14) / 60, 0, 1)
        lum = lambda c: c.mean(-1)
        w = np.clip(w + (lum(a) - lum(moved)) * 1.4 * (1 - np.abs(2 * w - 1)), 0, 1)
        w = nd.gaussian_filter(w, 1.0)[..., None]
        a = a * w + moved * (1 - w)
    # large light and dark patches would show as a pattern from high up
    soft = nd.gaussian_filter(a, (70, 70, 0), mode="wrap")
    a = a * (1 + 0.75 * (a.mean((0, 1)) / np.maximum(soft, 0.02) - 1))
    grey = a.mean(-1, keepdims=True)
    a = np.clip((grey + (a - grey) * chroma) * np.array(tint), 0, 1)
    out.append(a)
    print(k, np.round(a.mean((0, 1)), 3))
Image.fromarray((np.vstack(out) * 255).astype(np.uint8)).save("public/map/tiles.webp", quality=88, method=6)
