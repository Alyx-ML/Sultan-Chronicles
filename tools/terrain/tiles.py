"""python3 tools/terrain/tiles.py PHOTOS [OLD]
Puts the photographs of the ground (Poly Haven, CC0: NAME_Diff.png, NAME_Disp.png) into public/map/tiles.webp, one below the
other: colour on the left, height on the right. Each is brought to the mean colour that src/game/ground.ts lists for it."""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

N = 1024
LAYERS = [("forrest_ground_01", (89, 92, 41), .55), ("grass_ground", (144, 124, 94), .7), ("coast_sand_01", (194, 163, 128), .7), ("leaves_forest_ground", (96, 88, 57), .45), ("brown_mud_leaves_01", (93, 88, 63), .7), ("brown_mud_dry", (120, 96, 73), .7), ("aerial_rocks_02", (136, 118, 102), .5), ("snow_field_aerial", (172, 176, 186), .8)]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
rows = []
for name, mean, hue in LAYERS:
    c = np.asarray(Image.open(f"{sys.argv[1]}/{name}_Diff.png").convert("RGB").resize((N, N), Image.LANCZOS)).astype(np.float32)
    # wide stains would show as a pattern where the picture repeats
    c *= (c.mean((0, 1)) / np.maximum(nd.gaussian_filter(c, (N / 9, N / 9, 0), mode="wrap"), 1)) ** .75
    v = c / c.mean((0, 1)); grey = v.mean(2, keepdims=True); c = (grey + (v - grey) * hue) * np.array(mean)
    h = np.asarray(Image.open(f"{sys.argv[1]}/{name}_Disp.png").resize((N, N))).astype(np.float32); h = h[..., 0] if h.ndim > 2 else h
    h -= nd.gaussian_filter(h, N / 14, mode="wrap"); h = h / max(1e-6, h.std())
    fine = grey[..., 0] - nd.gaussian_filter(grey[..., 0], 12, mode="wrap"); h = h * .75 + fine / fine.std() * .4  # the blades themselves are finer than the scan
    rows.append(np.hstack([c, np.repeat((128 + h * 40)[..., None], 3, 2)])); print(name, c.mean((0, 1)).round())
Image.fromarray(np.clip(np.vstack(rows), 0, 255).astype(np.uint8)).save(f"{root}/public/map/tiles.webp", quality=82, method=4)
print(os.path.getsize(f"{root}/public/map/tiles.webp") // 1024, "KB")
