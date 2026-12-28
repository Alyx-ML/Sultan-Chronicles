"""Decides what covers the ground, and where the small scenery stands: thickets, copses, shrubs, grass, boulders, cliffs.

Usage, from the project folder: python3 tools/terrain/landscape.py [preview.png]   (needs numpy, scipy, Pillow)
Run it after tools/terrain/relief.py and tools/atlas/countryside.py; it keeps off the fields, roads, rivers and towns.

Writes  public/map/ground.webp       woodland floor (red), marsh (green) and dry or sandy soil (blue)
        public/map/meadow.webp       how thick grass (red) and corn (green) stand, and hay meadows with flowers (blue)
        src/data/landscape-data.ts   place, turn and size of everything that stands there
"""
import base64, io, json, math, re, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.spatial import cKDTree

rng = np.random.default_rng(1683)
world = open("src/data/world-data.ts").read()
world = json.JSONDecoder().raw_decode(world[world.index("WorldData = ") + 12:])[0]
W, H = world["width"], world["height"]
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)


def resized(a):
    return np.asarray(Image.fromarray(a.astype(np.float32)).resize((W, H), Image.BILINEAR))


def noise(size, seed):
    small = np.random.default_rng(seed).normal(size=(H // 4 + 1, W // 4 + 1))
    out = resized(nd.gaussian_filter(small, size / 10))
    return out / out.std()


url = re.search(r"base64,([A-Za-z0-9+/=]+)", open("src/data/coast-data.ts").read()).group(1)
shore = resized((np.asarray(Image.open(io.BytesIO(base64.b64decode(url))).convert("RGB"))[:, :, 0].astype(float) - 128) * 0.5)
relief = np.asarray(Image.open("public/map/relief.webp").convert("RGB")).astype(float)
rocky = resized(relief[..., 2] / 255)
slope = resized(np.hypot(relief[..., 0] - 128, relief[..., 1] - 128) / 127 * 1.2)
hollow = resized(np.asarray(Image.open("public/map/light.webp").convert("RGB"))[..., 2] / 255.0)

country = open("src/data/countryside-data.ts").read()
read = lambda name: json.loads(re.search(rf"export const {name}: number\[\]\[\] = (.*);", country).group(1))

decor = {}
for mesh in json.load(open("public/scene/example.babylon"))["meshes"]:
    for one in [mesh, *mesh.get("instances", [])]:
        x, _, z = one["position"]
        decor.setdefault(re.match(r"[A-Za-z]+", one["name"]).group(0), []).append((x / 10 + W / 2, H / 2 - z / 10, one["scaling"][0]))
of = lambda *kinds: np.array([p for k in kinds for p in decor.get(k, [])])


def heap(points, reach):
    """Smooth density of the points, 1 at a lone one."""
    spots = np.zeros((H, W), np.float32)
    for x, y, *_ in points:
        if 0 <= x < W and 0 <= y < H:
            spots[int(y), int(x)] += 1
    return nd.gaussian_filter(spots, reach) * 2 * math.pi * reach * reach


# ---------- what covers the ground ----------
spots = np.array([[p["lx"], p["ly"]] for p in world["provinces"]])
kind = np.array([p["terrain"] for p in world["provinces"]])[cKDTree(spots).query(np.dstack([X[::4, ::4], Y[::4, ::4]]))[1]]
kind = np.kron(kind == np.array(["forest", "jungle", "marsh"])[:, None, None], np.ones((1, 4, 4)))[:, :H, :W]
kind = np.pad(kind, [(0, 0), (0, H - kind.shape[1]), (0, W - kind.shape[2])], mode="edge")
forest, jungle, marsh = (nd.gaussian_filter(k.astype(np.float32), 14) for k in kind)
trees = of("PineTree", "OakTree", "PalmTree")
patchy = noise(26, 3) * 0.6 + noise(9, 4) * 0.4
woods = np.clip(1.15 * (1 - np.exp(-heap(trees, 9) * 0.9)) + 0.5 * forest + 0.6 * jungle + 0.16 * patchy - 0.1, 0, 1)
wet = np.clip(1.2 * (marsh + 0.7 * (1 - np.exp(-heap(of("Reeds"), 12)))) + 0.25 * patchy - 0.15 + hollow * 0.15, 0, 1) * (slope < 0.6)
warm = 1 - np.exp(-heap(decor["PalmTree"], 40) * 0.12)
dry = np.clip(0.95 * warm * (1 - jungle) + 0.22 * np.clip(noise(70, 8), 0, 2) + 0.12 * patchy + slope * 0.35 - 0.12 - wet, 0, 1)
Image.fromarray(np.round(np.dstack([woods, nd.gaussian_filter(wet, 2), dry]) * 255).astype(np.uint8)).resize((W // 2, H // 2), Image.BILINEAR).save("public/map/ground.webp", lossless=True, quality=100, method=6)

# ---------- where nothing may stand ----------
taken = Image.new("L", (W, H), 0)
pen = ImageDraw.Draw(taken)
for f in read("FIELDS"):
    pen.polygon([tuple(f[i:i + 2]) for i in range(0, 8, 2)], fill=1, outline=1)
for name in ("ROAD_LINES", "TRACKS"):
    for line in read(name):
        pen.line([tuple(line[i:i + 2]) for i in range(0, len(line), 2)], fill=1, width=3)
for line in read("RIVERS"):
    for i in range(0, len(line) - 3, 3):
        pen.line([tuple(line[i:i + 2]), tuple(line[i + 3:i + 5])], fill=1, width=round(line[i + 2] + 2))
disc = lambda x, y, r: pen.ellipse([x - r, y - r, x + r, y + r], fill=1)
for name, r in (("VILLAGES", 5), ("WINDMILLS", 3), ("WATERMILLS", 3), ("INNS", 3), ("BRIDGES", 3)):
    for x, y, *_ in read(name):
        disc(x, y, r)
for x, y, _ in of("City", "Stronghold", "Port"):
    disc(x, y, 12)
taken = np.asarray(taken) > 0
inside = (X > 30) & (X < W - 30) & (Y > 30) & (Y < H - 30)
free = ~taken & inside & (shore < -2.2)
# mountains stand on the land as models of their own
peaks = np.ones((H, W), np.float32) * 1e3
for x, y, s in decor["Mountain"]:
    x0, x1, y0, y1 = max(0, int(x) - 60), int(x) + 60, max(0, int(y) - 60), int(y) + 60
    peaks[y0:y1, x0:x1] = np.minimum(peaks[y0:y1, x0:x1], np.hypot(X[y0:y1, x0:x1] - x, Y[y0:y1, x0:x1] - y) / s)

# ---------- grass and corn that stand up close to the camera, see src/game/meadow.ts ----------
crops = Image.new("L", (W, H), 0)
pen = ImageDraw.Draw(crops)
for f in read("FIELDS"):
    pen.polygon([tuple(f[i:i + 2]) for i in range(0, 8, 2)], fill=int(f[8]) + 1)
crops = np.asarray(crops)
soft = lambda a, r=0.7: nd.gaussian_filter(a.astype(np.float32), r)
wild = np.clip(1.05 - 0.75 * np.clip(dry - 0.2, 0, 1) - 0.55 * woods - 1.1 * np.clip(rocky - 0.3, 0, 1) - 0.4 * wet + 0.18 * patchy, 0, 1)
wild = soft(wild * free) * (peaks > 11) * np.clip((-shore - 3.2) / 3, 0, 1)
hay = np.where(crops == 4, 1.0, np.where(crops == 6, 0.75, 0.0))
Image.fromarray(np.round(np.clip(np.dstack([np.maximum(wild, soft(hay)), soft((crops == 1) | (crops == 2)), soft(crops == 4)]), 0, 1) * 255).astype(np.uint8)).save("public/map/meadow.webp", quality=88, method=6)
at = lambda a, x, y: a[min(H - 1, max(0, int(y))), min(W - 1, max(0, int(x)))]

things = {k: [] for k in ("FIRS", "LEAFY", "PALMS", "SHRUBS", "GRASS", "BOULDERS", "CRAGS")}
rooms = {}


def put(name, x, y, size, apart, turn=None, ok=None):
    if not (0 <= x < W and 0 <= y < H) or not (at(free, x, y) if ok is None else ok):
        return False
    cells = rooms.setdefault("GRASS" if name == "GRASS" else "tall", {})
    cx, cy = int(x // 6), int(y // 6)
    for i in range(cx - 1, cx + 2):
        for j in range(cy - 1, cy + 2):
            for (px, py, r) in cells.get((i, j), ()):
                if (px - x) ** 2 + (py - y) ** 2 < (max(apart, r) * 0.5 + min(apart, r) * 0.5) ** 2:
                    return False
    cells.setdefault((cx, cy), []).append((x, y, apart))
    things[name].append((x, y, rng.uniform(0, 2 * math.pi) if turn is None else turn % (2 * math.pi), size))
    return True


for x, y, s in trees:  # the trees of the scene keep their room
    rooms.setdefault("tall", {}).setdefault((int(x // 6), int(y // 6)), []).append((x, y, 3.2))

# forests grow thick around the trees of the scene and thin out into saplings and shrubs
for name, source in (("FIRS", "PineTree"), ("LEAFY", "OakTree"), ("PALMS", "PalmTree")):
    for x, y, s in decor[source]:
        for _ in range(16 if name == "FIRS" else 13 if name == "LEAFY" else 6):
            far = abs(rng.normal(0, 6.5)) + 1.5
            a = rng.uniform(0, 2 * math.pi)
            px, py = x + math.cos(a) * far, y + math.sin(a) * far
            if at(peaks, px, py) < 11:
                continue
            grown = max(0.45, 1.12 - far * 0.045) * rng.uniform(0.8, 1.15)
            put(name, px, py, grown, 2.7 * grown + 0.6)
        for _ in range(5):
            far, a = rng.uniform(6, 15), rng.uniform(0, 2 * math.pi)
            px, py = x + math.cos(a) * far, y + math.sin(a) * far
            if at(peaks, px, py) > 12:
                put("SHRUBS", px, py, rng.uniform(0.6, 1.2), 1.8)

# copses and lone trees on the plains
ys, xs = np.nonzero(free & (woods < 0.45) & (peaks > 16) & (slope < 0.5) & (wet < 0.4))
for k in rng.permutation(len(ys))[:420]:
    x, y = xs[k], ys[k]
    firs = y < H * 0.35 and rng.random() < 0.5
    name = "PALMS" if at(warm, x, y) > 0.5 else "FIRS" if firs else "LEAFY"
    many = int(rng.choice([1, 2, 5, 9, 14], p=[0.3, 0.2, 0.24, 0.16, 0.1]))
    for i in range(many):
        far, a = math.sqrt(i) * 2.5 * rng.uniform(0.8, 1.2), i * 2.4 + rng.uniform(-0.5, 0.5)
        grown = rng.uniform(0.65, 1.05)
        put(name, x + math.cos(a) * far, y + math.sin(a) * far * 0.8, grown, 2.7 * grown + 0.4)
    for _ in range(many // 2 + 1):
        far, a = math.sqrt(many) * 2.5 + rng.uniform(0.5, 4), rng.uniform(0, 2 * math.pi)
        put("SHRUBS", x + math.cos(a) * far, y + math.sin(a) * far, rng.uniform(0.6, 1.1), 1.7)

# shrubs like hollows, stream banks and the edges of fields
edge = nd.binary_dilation(taken, iterations=3) & free
for chosen, many in ((edge & (peaks > 14), 1300), (free & (peaks > 12) & (hollow > 0.18), 900), (free & (peaks > 12), 900)):
    ys, xs = np.nonzero(chosen)
    for k in rng.permutation(len(ys))[:many]:
        put("SHRUBS", xs[k] + rng.random(), ys[k] + rng.random(), rng.uniform(0.5, 1.1), 1.8)

# long grass in drifts, wherever the ground is neither wooded nor bare
drift = noise(16, 12) * 0.6 + noise(6, 13) * 0.4
ys, xs = np.nonzero(free & (peaks > 13) & (drift > -0.35) & (woods < 0.8) & (rocky < 0.45) & (dry < 0.75))
for k in rng.permutation(len(ys))[:26000]:
    put("GRASS", xs[k] + rng.random(), ys[k] + rng.random(), rng.uniform(0.7, 1.25), 3.0)

# fallen rocks below the mountains, and a few boulders on open hillsides
ys, xs = np.nonzero(free & (peaks > 10) & (peaks < 27))
for k in rng.permutation(len(ys))[:520]:
    size = rng.choice([0.5, 0.8, 1.3, 2.0], p=[0.4, 0.33, 0.2, 0.07]) * rng.uniform(0.8, 1.2)
    put("BOULDERS", xs[k], ys[k], size, 1.1 * size + 0.4)
    for _ in range(4):
        put("BOULDERS", xs[k] + rng.normal(0, 2.2), ys[k] + rng.normal(0, 2.2), rng.uniform(0.22, 0.6), 0.9)
ys, xs = np.nonzero(free & (slope > 0.3) & (peaks > 27))
for k in rng.permutation(len(ys))[:420]:
    size = rng.uniform(0.35, 1.2)
    put("BOULDERS", xs[k], ys[k], size, 1.1 * size + 0.4)

# crags along the steep coasts, facing the sea, with rocks and a few stacks before them
gy, gx = np.gradient(nd.gaussian_filter(shore, 2))
crossed = (shore > -2.6) & (shore < -1.4) & inside & ~nd.binary_dilation(taken, iterations=2)
ys, xs = np.nonzero(crossed & (rocky > 0.42))
for k in rng.permutation(len(ys)):
    x, y = xs[k], ys[k]
    out = math.atan2(at(gx, x, y), -at(gy, x, y))  # turn around the vertical, from the scene's north to its east
    if put("CRAGS", x, y, (0.75 + 0.6 * at(rocky, x, y)) * rng.uniform(0.85, 1.15), 3.3, out, True) and rng.random() < 0.5:
        far, off = rng.uniform(3, 8), rng.uniform(-3, 3)
        sx, sy = x + math.sin(out) * far + math.cos(out) * off, y - math.cos(out) * far + math.sin(out) * off
        if 0 < sx < W and 0 < sy < H and at(shore, sx, sy) > 0.5:
            put("BOULDERS", sx, sy, rng.choice([0.6, 1.0, 1.9], p=[0.5, 0.35, 0.15]), 1.5, None, True)

with open("src/data/landscape-data.ts", "w") as f:
    f.write("/** Generated by tools/terrain/landscape.py. Six bytes each: x and y in twentieths of an atlas pixel, turn (256 to a circle), size in hundredths. */\n\n")
    for name, all_of in things.items():
        packed = np.zeros(len(all_of), dtype=[("x", "<u2"), ("y", "<u2"), ("turn", "u1"), ("size", "u1")])
        for i, (x, y, turn, size) in enumerate(all_of):
            packed[i] = (round(x * 20), round(y * 20), int(turn / (2 * math.pi) * 256) % 256, min(255, round(size * 100)))
        f.write(f'export const {name} = "{base64.b64encode(packed.tobytes()).decode()}";\n')
print({k: len(v) for k, v in things.items()})

if len(sys.argv) > 1:
    base = np.where((shore > 0)[..., None], [70, 100, 120], np.dstack([90 + 90 * dry, 110 + 40 * dry - 40 * woods, 60 + 90 * wet])).clip(0, 255).astype(np.uint8)
    image = Image.fromarray(np.where((taken & (shore < 0))[..., None], (base * 0.8).astype(np.uint8), base))
    pen = ImageDraw.Draw(image)
    for name, color, r in (("GRASS", (150, 190, 70), 0.5), ("SHRUBS", (60, 110, 30), 1), ("LEAFY", (30, 90, 20), 1.5), ("FIRS", (10, 60, 40), 1.5), ("PALMS", (0, 130, 60), 1.5), ("BOULDERS", (190, 190, 190), 1), ("CRAGS", (255, 90, 60), 1.5)):
        for x, y, *_ in things[name]:
            pen.ellipse([x - r, y - r, x + r, y + r], fill=color)
    image.save(sys.argv[1])
