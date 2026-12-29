"""Bakes the height of the land and the shapes of the mountains.

Usage, from the project folder: python3 tools/terrain/relief.py   (needs numpy, scipy, Pillow)
It reads the rivers from src/data/countryside-data.ts to cut their valleys.
Run it again after moving mountains, hills or settlements in the editor, or after changing the coast. Then run
tools/atlas/countryside.py and tools/terrain/landscape.py, which lay rivers, roads and scenery on this land.

Writes  src/data/relief-data.ts   height of the land on a coarse grid, for everything that stands or lies on it
        public/map/relief.webp    its slopes in fine detail (red, green) and how rocky it is (blue); at sea, how
                                  steep the nearest coast is
        public/map/light.webp     how high the land rises towards the morning sun (red) and the evening sun (green), and
                                  how deep a place lies between its surroundings (blue)
        public/map/mountains.webp slopes (red, green) and height (blue) of the mountain shapes, side by side
"""
import base64, io, json, re, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

W, H, SCALE = 1790, 1342, 10  # atlas pixels, centimetres per pixel
CELL = 60                     # centimetres between the points of the coarse grid
LAND_SLOPE = 1.2              # steepest slope the picture of the land can hold, see atmosphere.ts
rng = np.random.default_rng(1622)


def noise(shape, size, seed):
    """Smooth noise around 0 with blobs about `size` samples wide."""
    raw = np.random.default_rng(seed).normal(size=shape)
    out = ndimage.gaussian_filter(raw, size / 2.5, mode="wrap")
    return out / out.std()


def rain(height, drops, seed, life=48, strength=0.3, where=None, batch=None, most=None):
    """Lets raindrops run downhill: they carve gullies where they speed up and drop the soil where they slow down.

    `height` is 0..1. Drops roll in any direction, so unlike flow on a grid this leaves no straight grooves.
    Small batches and `most`, the largest change in one round, keep it steady where many drops meet in a valley.
    """
    h = height.copy()
    n, m = h.shape
    r = np.random.default_rng(seed)
    spots = np.argwhere(where) if where is not None else None
    batch = batch or max(200, n * m // 60)
    for _ in range(drops // batch):
        if spots is None:
            y, x = r.uniform(1, n - 2, batch), r.uniform(1, m - 2, batch)
        else:
            y, x = (spots[r.integers(0, len(spots), batch)] + r.random((batch, 2))).clip(1, [n - 2.01, m - 2.01]).T
        vy, vx, speed, water, soil = np.zeros(batch), np.zeros(batch), np.ones(batch), np.ones(batch), np.zeros(batch)
        change = np.zeros_like(h)
        alive = np.ones(batch, bool)
        for _ in range(life):
            i, j = y.astype(int), x.astype(int)
            fy, fx = y - i, x - j
            a, b, c, d = h[i, j], h[i, j + 1], h[i + 1, j], h[i + 1, j + 1]
            gx = (b - a) * (1 - fy) + (d - c) * fy
            gy = (c - a) * (1 - fx) + (d - b) * fx
            here = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy
            vx, vy = vx * 0.12 - gx * 0.88, vy * 0.12 - gy * 0.88
            size = np.hypot(vx, vy)
            alive &= size > 1e-7
            vx, vy = vx / np.maximum(size, 1e-9), vy / np.maximum(size, 1e-9)
            nx, ny = x + vx, y + vy
            alive &= (nx > 1) & (nx < m - 2.01) & (ny > 1) & (ny < n - 2.01)
            if not alive.any():
                break
            nx, ny = np.where(alive, nx, x), np.where(alive, ny, y)
            p, q = ny.astype(int), nx.astype(int)
            ey, ex = ny - p, nx - q
            there = h[p, q] * (1 - ex) * (1 - ey) + h[p, q + 1] * ex * (1 - ey) + h[p + 1, q] * (1 - ex) * ey + h[p + 1, q + 1] * ex * ey
            fall = here - there
            room = np.maximum(fall, 0.002) * speed * water * 4
            drop = np.where(fall < 0, np.minimum(soil, -fall), np.maximum(soil - room, 0) * 0.3)
            dig = np.where((fall > 0) & (soil < room), np.minimum((room - soil) * strength, fall), 0)
            moved = np.where(alive, drop - dig, 0)
            soil -= moved
            for di, dj, w in ((0, 0, (1 - fx) * (1 - fy)), (0, 1, fx * (1 - fy)), (1, 0, (1 - fx) * fy), (1, 1, fx * fy)):
                np.add.at(change, (i + di, j + dj), moved * w)
            speed = np.sqrt(np.maximum(speed ** 2 + fall * 4, 0.01))
            water *= 0.98
            x, y = nx, ny
        change = ndimage.gaussian_filter(change, 0.75)
        h += change if most is None else np.clip(change, -most, most)
    return h


def slopes(height, spacing):
    dy, dx = np.gradient(height, spacing)
    return dx, -dy  # towards east and north


def pack(v, most):
    return np.clip(np.round(128 + v / most * 127), 0, 255).astype(np.uint8)


# ---------- mountains ----------
N, KINDS = 192, 6
SLOPE = 5  # steepest slope the picture can hold, see mountains.ts


def mountain(kind):
    r = np.random.default_rng(700 + kind)
    y, x = np.mgrid[-1:1:N * 1j, -1:1:N * 1j]
    # peaks strung along a crooked ridge: massif, twin peaks, long ridge, sharp horn, broad shoulder, broken crest
    count = [3, 2, 5, 1, 4, 6][kind]
    turn = r.uniform(0, np.pi)
    h = np.zeros((N, N))
    warp = noise((N, N), 46, 40 + kind) * 0.09
    for i in range(count):
        t = 0 if count == 1 else (i / (count - 1) - 0.5) * [0.7, 0.62, 1.05, 0, 0.8, 1.0][kind]
        off = r.uniform(-0.13, 0.13)
        cx, cy = t * np.cos(turn) - off * np.sin(turn), t * np.sin(turn) + off * np.cos(turn)
        tall = 1.0 if i == count // 2 else r.uniform(0.55, 0.88)
        wide = r.uniform(0.5, 0.66) if count > 1 else 0.8
        d = np.hypot(x - cx + warp, y - cy - warp) / wide
        h = np.maximum(h, tall * np.clip(1 - d, 0, None) ** [1.15, 1.1, 1.2, 1.35, 1.05, 1.2][kind])
    ribs = 1 - np.abs(noise((N, N), 26, 80 + kind)) * 0.5
    fine = 1 - np.abs(noise((N, N), 12, 160 + kind))
    h = h * (0.55 + 0.32 * ribs + 0.13 * fine) + h * noise((N, N), 7, 120 + kind) * 0.04
    h = np.clip(h, 0, None)
    h = rain(h / h.max(), 90000, 900 + kind)
    h = ndimage.gaussian_filter(h, 0.6)
    # the foot runs out into the plain before the edge of the tile
    rim = np.clip((1 - np.maximum(np.hypot(x, y) + warp * 0.8, 0)) / 0.3, 0, 1)
    h = np.clip(h, 0, None) * rim ** 1.2
    return (h / h.max()) ** 1.3  # hollow flanks: steep above, running out gently below


tiles = []
for k in range(KINDS):
    h = mountain(k)
    dx, dz = slopes(h, 2 / (N - 1))
    tiles.append(np.dstack([pack(dx, SLOPE), pack(dz, SLOPE), np.round(h * 255).astype(np.uint8)]))
sheet = np.vstack([np.hstack(tiles[:3]), np.hstack(tiles[3:])])
Image.fromarray(sheet).save("public/map/mountains.webp", quality=92, method=6, exact=True, lossless=True)
# a coarse copy the game can read at once, to build the meshes from
M = 33
coarse = b"".join(np.round(ndimage.zoom(t[..., 2].astype(float), M / N, order=1)).clip(0, 255).astype(np.uint8).tobytes() for t in tiles)

# ---------- land ----------
scene = json.load(open("public/scene/example.babylon"))
places = {"Mountain": [], "Hill": [], "Town": [], "Port": []}
for mesh in scene["meshes"]:
    kind = "Town" if re.match(r"(City|Port|Stronghold) - ", mesh["name"]) else mesh["name"]
    if kind in places:
        for one in [mesh] + mesh.get("instances", []):
            px, _, pz = one["position"]
            places[kind].append((px / SCALE + W / 2, H / 2 - pz / SCALE, one["scaling"][0], one["scaling"][1]))
            if mesh["name"].startswith("Port"):
                places["Port"].append(places[kind][-1])
print({k: len(v) for k, v in places.items()})

url = re.search(r"base64,([A-Za-z0-9+/=]+)", open("src/data/coast-data.ts").read()).group(1)
coast = Image.open(io.BytesIO(base64.b64decode(url))).convert("L").resize((W // 2, H // 2), Image.BILINEAR)
h2, w2 = H // 2, W // 2  # worked out at two atlas pixels per sample
shore = (np.asarray(coast).astype(float) - 128) * 0.5  # atlas pixels out to sea
inland = np.clip(-shore, 0, None)
far = ndimage.distance_transform_edt(inland > 0) * 2
yy, xx = np.mgrid[0:h2, 0:w2] * 2.0


def heap(points, reach):
    total = np.zeros((h2, w2))
    for px, py, wide, tall in points:
        total += np.exp(-((xx - px) ** 2 + (yy - py) ** 2) / (2 * (reach * wide) ** 2)) * tall
    return total


rise = 1 - np.exp(-np.clip(far - 3, 0, None) / 22)
ranges = heap(places["Mountain"], 24)
ranges = 1 - np.exp(-ranges * 0.75)
hills = heap(places["Hill"], 9)
hills = 1.25 * (1 - np.exp(-hills * 0.9))
rolling = np.clip(0.5 + 0.32 * noise((h2, w2), 75, 5) + 0.14 * noise((h2, w2), 30, 6), 0, 1.6)
# winding valleys between the hills, and ridges that run along them
winding = noise((h2, w2), 62, 21) + 0.35 * noise((h2, w2), 24, 22)
valley = np.exp(-(winding / 0.34) ** 2)
ridge = np.clip(1 - np.abs(noise((h2, w2), 40, 23)) * 1.5, 0, 1) ** 1.6

# steep coasts: more of them below mountains and hills, none at a town or port
steep = np.clip((noise((h2, w2), 58, 41) + 1.1 * ranges + 0.7 * np.clip(hills, 0, 1) - 0.25) / 0.7, 0, 1)
for px, py, *_ in places["Town"]:
    steep *= np.clip((np.hypot(xx - px, yy - py) - 26) / 24, 0, 1)
for px, py, *_ in places["Port"]:
    steep *= np.clip((np.hypot(xx - px, yy - py) - 40) / 26, 0, 1)

land = rise * (14 + 82 * rolling + 34 * ridge * (0.4 + rolling) + 135 * ranges + 104 * hills * (0.8 + 0.2 * noise((h2, w2), 12, 7)))
land *= 1 - 0.55 * valley * (1 - 0.6 * ranges)
# downs and dells all over the plains, so that no country is flat
downs = 1 - np.abs(noise((h2, w2), 26, 24)) * 0.9
detailed = land + rise * (30 * np.clip(downs, -0.6, 1) + 13 * noise((h2, w2), 15, 8) * (0.7 + 0.6 * ranges + 0.4 * hills) + 4 * noise((h2, w2), 6, 9) * (0.4 + ranges + hills * 0.6))
detailed += steep * (46 + 8 * noise((h2, w2), 14, 43)) * np.clip((far - 1) / 5, 0, 1) * np.exp(-np.clip(far - 6, 0, None) / 38)
detailed = rain(np.clip(detailed, 0, None) / 300, 300000, 31, life=44, strength=0.12, where=far > 4, batch=5000, most=0.004) * 300

# rivers have cut valleys with a level floor, wide in the plains and deep and narrow through the ranges
rivers = Image.new("L", (W, H), 0)
source = open("src/data/countryside-data.ts").read()
for line in json.loads(re.search(r"RIVERS: number\[\]\[\] = (.*);", source).group(1)):
    ImageDraw.Draw(rivers).line([(line[i], line[i + 1]) for i in range(0, len(line), 3)], fill=255, width=2)
near = ndimage.distance_transform_edt(np.asarray(rivers.resize((w2, h2), Image.BILINEAR)) < 60) * 2
near = near + noise((h2, w2), 16, 91) * 2.2
wide = 26 - 11 * ranges
cut = 1 - ndimage.gaussian_filter(np.clip((near - 4) / wide, 0, 1) ** 1.3, 1.2).clip(0, 1)
detailed *= 1 - (0.62 + 0.14 * ranges) * cut

# gentler ground around every town, blending into the slopes
calm = np.ones((h2, w2))
for px, py, *_ in places["Town"]:
    d = np.hypot(xx - px, yy - py) + noise((h2, w2), 24, 77) * 3
    keep = np.clip((d - 9) / 34, 0, 1)
    calm = np.minimum(calm, keep * keep * (3 - 2 * keep))
weight = ndimage.gaussian_filter((far > 0).astype(float), 11)
smooth = ndimage.gaussian_filter(detailed, 11) / np.maximum(weight, 0.05)
detailed = smooth + (detailed - smooth) * calm

rim = np.minimum(np.minimum(xx, W - xx), np.minimum(yy, H - yy))
rim = np.clip((rim - 4) / 95, 0, 1)
detailed *= rim * rim * (3 - 2 * rim)
detailed *= np.clip((far - 2) / (6 - 3 * steep), 0, 1)
detailed[far < 2] = 0

columns, rows = round(W * SCALE / CELL) + 1, round(H * SCALE / CELL) + 1
gy, gx = np.mgrid[0:h2 - 1:rows * 1j, 0:w2 - 1:columns * 1j]
soft = ndimage.gaussian_filter(detailed, 1.4)
soft[far < 2] = 0
grid = ndimage.map_coordinates(soft, [gy, gx], order=1)
values = np.clip(np.round(grid * 64), 0, 65535).astype("<u2")
with open("src/data/relief-data.ts", "w") as f:
    f.write("/** Generated by tools/terrain/relief.py. Heights are 16-bit, 64 steps to a centimetre, from the north-west corner. */\n\n")
    f.write(f"export const RELIEF_COLUMNS = {columns};\nexport const RELIEF_ROWS = {rows};\n")
    f.write(f'export const RELIEF = "{base64.b64encode(values.tobytes()).decode()}";\n\n')
    f.write(f"/** Mountain shapes: how many, points along a side, heights 0..255. */\nexport const MOUNTAIN_KINDS = {KINDS};\nexport const MOUNTAIN_POINTS = {M};\n")
    f.write(f'export const MOUNTAINS = "{base64.b64encode(coarse).decode()}";\n')

dx, dz = slopes(detailed, 2 * SCALE)
cliffs = steep * np.where(shore > 0, np.clip((44 - shore) / 14, 0, 1), np.exp(-np.clip(far - 5, 0, None) / 7)) * np.clip(rim * 3, 0, 1)
sheer = np.clip((np.hypot(dx, dz) - 0.42) / 0.4, 0, 1)
rocky = np.maximum(np.clip(ranges * 1.15 - 0.12, 0, 1) * rise + 0.8 * sheer * (far > 0), cliffs).clip(0, 1)
Image.fromarray(np.dstack([pack(dx, LAND_SLOPE), pack(dz, LAND_SLOPE), np.round(rocky * 255).astype(np.uint8)])).save("public/map/relief.webp", lossless=True, quality=100, method=6)


def skyline(east):
    """How steeply one looks up, from every place, to the highest land towards the low sun in the south-east or south-west."""
    most = np.zeros((h2, w2))
    base = ndimage.gaussian_filter(detailed, 0.8)
    for step in range(1, 70):
        d = step * (1 + step * 0.012)
        there = ndimage.shift(base, (-0.36 * d, (-0.93 if east else 0.93) * d), order=1, mode="nearest")
        most = np.maximum(most, (there - base) / (d * 2 * SCALE))
    return ndimage.gaussian_filter(most, 0.7)


around = lambda s: ndimage.gaussian_filter(detailed, s) / np.maximum(ndimage.gaussian_filter((far > 0).astype(float), s), 0.2)
hollow = np.clip((around(5) - detailed) / 16, 0, 1) * 0.55 + np.clip((around(16) - detailed) / 48, 0, 1) * 0.45
light = [np.clip(skyline(e) / 0.8, 0, 1) for e in (True, False)] + [hollow * (far > 2)]
Image.fromarray(np.round(np.dstack(light) * 255).astype(np.uint8)).save("public/map/light.webp", lossless=True, quality=100, method=6)
print("land up to", round(float(detailed.max())), "| grid", columns, rows, "| slope 99%", round(float(np.percentile(np.hypot(dx, dz)[far > 4], 99)), 2))

if len(sys.argv) > 1:  # a look at the result, lit from the north-west
    lit = lambda ax, az, s: np.clip(0.55 + (0.6 * ax - 0.5 * az) * s, 0, 1)
    Image.fromarray((np.dstack([lit(dx, dz, 1.0) * (1 - 0.5 * np.clip((light[1] - 0.2) * 5, 0, 1)), lit(dx, dz, 1.0) * (1 - 0.4 * light[2]), np.where(far > 0, rocky, 0.6 + 0.4 * rocky)]) * 255).astype(np.uint8)).save(sys.argv[1] + "/land.png")
    m = [lit(*slopes(t[..., 2] / 255, 2 / (N - 1)), 0.35) * 255 for t in tiles]
    Image.fromarray(np.vstack([np.hstack(m[:3]), np.hstack(m[3:])]).astype(np.uint8)).save(sys.argv[1] + "/mountains.png")
