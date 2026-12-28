"""Lays out the countryside: rivers, winding roads, bridges, villages, fields, mills, inns, herds and fishing grounds.

Writes src/data/countryside-data.ts and the ROADS of src/data/routes-data.ts.
Run from the project folder after routes.py: python3 tools/atlas/countryside.py [preview.png]
Then run tools/terrain/landscape.py, and last tools/atlas/gates.py, which bends the roads to the gates of the forts.

It keeps to the handbook: roads and sites stay on land, nothing is ploughed in jungle, marsh or mountains,
and roads cross rivers only on bridges. All of it is scenery; the rules of the game never read it.
"""
import base64, io, json, math, re, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage.graph import MCP_Geometric

rng = np.random.default_rng(1622)
world = open("src/data/world-data.ts").read()
world = json.JSONDecoder().raw_decode(world[world.index("WorldData = ") + 12:])[0]
provinces = world["provinces"]
W, H = world["width"], world["height"]
MARGIN = 36
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)


def resized(a):
    r = np.linspace(0, a.shape[0] - 1, H)
    c = np.linspace(0, a.shape[1] - 1, W)
    return nd.map_coordinates(a, np.meshgrid(r, c, indexing="ij"), order=1).astype(np.float32)


url = re.search(r"base64,([A-Za-z0-9+/=]+)", open("src/data/coast-data.ts").read()).group(1)
shore = resized((np.asarray(Image.open(io.BytesIO(base64.b64decode(url))).convert("RGB"))[:, :, 0].astype(float) - 128) * 0.5)
relief = open("src/data/relief-data.ts").read()
cols, rows = (int(re.search(rf"RELIEF_{k} = (\d+)", relief).group(1)) for k in ("COLUMNS", "ROWS"))
height = resized(np.frombuffer(base64.b64decode(re.search(r'RELIEF = "([^"]+)"', relief).group(1)), "<u2").reshape(rows, cols) / 64.0)
gy, gx = np.gradient(nd.gaussian_filter(height, 3), 10)
slope = np.hypot(gx, gy)

scene = json.load(open("public/scene/example.babylon"))
decor = {}
for mesh in scene["meshes"]:
    for one in [mesh, *mesh.get("instances", [])]:
        x, _, z = one["position"]
        decor.setdefault(re.match(r"[A-Za-z]+", one["name"]).group(0), []).append((x / 10 + W / 2, H / 2 - z / 10, one["scaling"][0], one["name"]))
towns = [(x, y, k) for k in ("City", "Stronghold", "Port") for x, y, _, _ in decor[k]]


def far_from(points, radius=lambda p: 0):
    """Distance in pixels to the nearest of the points."""
    free = np.ones((H, W), bool)
    for p in points:
        if 0 <= p[0] < W and 0 <= p[1] < H:
            free[int(p[1]), int(p[0])] = False
    return nd.distance_transform_edt(free).astype(np.float32) if points else np.full((H, W), 1e6, np.float32)


from_town = far_from(towns)
from_peak = far_from(decor["Mountain"])
from_tree = far_from(decor["PineTree"] + decor["OakTree"] + decor["PalmTree"] + decor.get("Reeds", []))
from_palm = far_from(decor["PalmTree"])
inside = (X > MARGIN) & (X < W - MARGIN) & (Y > MARGIN) & (Y < H - MARGIN)
land = (shore < -2.5) & inside
terrain = np.array([p["terrain"] for p in provinces])
spots = np.array([[p["lx"], p["ly"]] for p in provinces])


def province(x, y):
    return int(np.argmin(np.hypot(spots[:, 0] - x, spots[:, 1] - y)))


# ---------- paths over a coarser grid ----------
G = 3
small = lambda a: a[G // 2::G, G // 2::G]
sland = small(land)
noise = lambda s: nd.gaussian_filter(rng.standard_normal(sland.shape), s)
unit = lambda a: (a - a.min()) / (a.max() - a.min())
parts, _ = nd.label(sland, np.ones((3, 3)))


def cell(x, y):
    r = min(sland.shape[0] - 1, max(0, int(y / G)))
    c = min(sland.shape[1] - 1, max(0, int(x / G)))
    return r, c


def near_land(x, y, part=None):
    r, c = cell(x, y)
    ok = sland if part is None else parts == part
    if ok[r, c]:
        return r, c
    rs, cs = np.nonzero(ok[max(0, r - 6): r + 7, max(0, c - 6): c + 7])
    if not len(rs):
        return None
    k = np.argmin((rs + max(0, r - 6) - r) ** 2 + (cs + max(0, c - 6) - c) ** 2)
    return rs[k] + max(0, r - 6), cs[k] + max(0, c - 6)


def chains_of(paths):
    """Splits overlapping paths of cells into pieces between forks. Returns the pieces and each path as [(piece, backwards)]."""
    links = {}
    for path in paths:
        for a, b in zip(path, path[1:]):
            links.setdefault(a, set()).add(b)
            links.setdefault(b, set()).add(a)
    ends = {p[0] for p in paths} | {p[-1] for p in paths}
    knot = lambda n: len(links[n]) != 2 or n in ends
    pieces, known, routes = [], {}, []
    for path in paths:
        route, run = [], [path[0]]
        for n in path[1:]:
            run.append(n)
            if knot(n):
                key = tuple(run)
                if key not in known:
                    known[key] = (len(pieces), False)
                    known[key[::-1]] = (len(pieces), True)
                    pieces.append(run)
                route.append(known[key])
                run = [n]
        routes.append(route)
    return pieces, routes


def smooth(run, soft, exact=None):
    """A curve through the cells with its ends in place, a point every few pixels."""
    pts = np.array([[c * G + G / 2, r * G + G / 2] for r, c in run], float)
    for i, at in (exact or {}).items():
        pts[i] = at
    if len(pts) > 3:
        ends = pts[[0, -1]].copy()
        line = np.linspace(0, 1, len(pts))[:, None] * (ends[1] - ends[0]) + ends[0]
        pts = nd.gaussian_filter1d(np.concatenate([-(pts - line)[::-1], pts - line, -(pts - line)[::-1]]), soft, axis=0)[len(run): 2 * len(run)] + line
        pts[[0, -1]] = ends
    at = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))])
    n = max(2, int(at[-1] / 4.5) + 1)
    to = np.linspace(0, at[-1], n)
    return np.stack([np.interp(to, at, pts[:, 0]), np.interp(to, at, pts[:, 1])], 1)


def wander(pts, most, long):
    """Bends a line sideways as water and old tracks do; its ends stay in place and it never leaves the land."""
    n = len(pts)
    if n < 5:
        return pts
    sway = nd.gaussian_filter1d(rng.standard_normal(n + 60), long)[30:30 + n]
    sway *= most / (np.abs(sway).max() + 1e-6) * np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / 5, 0, 1)
    way = np.gradient(nd.gaussian_filter1d(pts, 2, axis=0), axis=0)
    way /= np.maximum(np.hypot(*way.T), 1e-6)[:, None]
    out = pts + np.stack([-way[:, 1], way[:, 0]], 1) * sway[:, None]
    ok = land[np.clip(out[:, 1], 0, H - 1).astype(int), np.clip(out[:, 0], 0, W - 1).astype(int)]
    return np.where(ok[:, None], out, pts)


# ---------- rivers ----------
peaks = np.zeros((H, W), bool)
for x, y, s, _ in decor["Mountain"]:
    if 0 <= x < W and 0 <= y < H:
        peaks[int(y), int(x)] = True
ranges, count = nd.label(nd.distance_transform_edt(~peaks) < 13)
hill = unit(small(nd.gaussian_filter(height, 5)))
wet = 0.35 + 5 * hill + 2.4 * unit(noise(3)) + 26 * np.clip(1 - small(from_town) / 17, 0, 1) + 7 * np.clip(1 - small(from_peak) / 11, 0, 1)
river_paths, used = [], np.zeros(sland.shape, bool)
sizes = [(np.sum(peaks & (ranges == i)), i) for i in range(1, count + 1)]
for size, i in sorted(sizes, reverse=True):
    if size < 3:
        continue
    for k in range(1 if size < 12 else 2 if size < 30 else 3):
        ring = (ranges != i) & (nd.binary_dilation(ranges == i, iterations=4)) & land & (shore < -20)
        if k:
            for path in river_paths:
                ring[max(0, path[0][0] * G - 45): path[0][0] * G + 45, max(0, path[0][1] * G - 45): path[0][1] * G + 45] = False
        ys, xs = np.nonzero(ring)
        if not len(ys):
            continue
        best = np.argmax(height[ys, xs] + rng.random(len(ys)) * 12 + shore[ys, xs] * -0.25)
        start = near_land(xs[best], ys[best])
        cost = np.where(sland, np.where(used, wet * 0.25, wet), -1)
        beach = (small(shore) > -5) & sland & small(inside)
        mcp = MCP_Geometric(cost)
        found, _ = mcp.find_costs([start])
        found = np.where(beach, found, np.inf)
        if not np.isfinite(found).any():
            continue
        path = [tuple(map(int, p)) for p in mcp.traceback(np.unravel_index(np.argmin(found), found.shape))]
        if len(path) * G < 45:
            continue
        river_paths.append(path)
        for r, c in path:
            used[r, c] = True

flow = {}
for path in river_paths:
    for i, n in enumerate(path):
        flow[n] = max(flow.get(n, 0), i * G)
pieces, _ = chains_of(river_paths)
rivers = []
for run in pieces:
    pts = wander(smooth(run, 2.2), 6.5, 1.7)
    a, b = flow[run[0]], flow[run[-1]]
    if b < a:
        pts, a, b, run = pts[::-1], b, a, run[::-1]
    width = lambda d: 1.0 + 2.6 * min(1, d / 260) ** 0.7
    if shore[min(H - 1, int(pts[-1][1])), min(W - 1, int(pts[-1][0]))] > -8:
        # on into the sea
        way = pts[-1] - pts[max(0, len(pts) - 4)]
        gyx = np.array([np.gradient(shore[int(pts[-1][1]) - 6: int(pts[-1][1]) + 7, int(pts[-1][0]) - 6: int(pts[-1][0]) + 7], axis=k).mean() for k in (1, 0)])
        way = way / (np.hypot(*way) or 1) * 0.4 + gyx / (np.hypot(*gyx) or 1)
        way /= np.hypot(*way) or 1
        pts = np.concatenate([pts, [pts[-1] + way * 4, pts[-1] + way * 8]])
    wide = [width(a + (b - a) * i / (len(pts) - 1)) for i in range(len(pts))]
    rivers.append((pts, wide))


def drawn(lines):
    image = Image.new("1", (W, H), 1)
    pen = ImageDraw.Draw(image)
    for pts in lines:
        pen.line([tuple(p) for p in pts], fill=0)
    return nd.distance_transform_edt(np.asarray(image)).astype(np.float32)


from_river = drawn([r[0] for r in rivers]) if rivers else np.full((H, W), 1e6, np.float32)

# ---------- roads ----------
build = json.load(open("tools/atlas/data/build.json"))
effort = 1 + 26 * small(slope) + 1.7 * unit(noise(2.2)) + 14 * np.clip(1 - small(from_peak) / 13, 0, 1) + 3 * np.clip((small(shore) + 7) / 5, 0, 1) + 9 * np.clip(1 - small(from_river) / 4, 0, 1)
wanted, lost = {}, 0
for line in build["roads"]:
    ends = []
    for x, y in (line[0], line[-1]):
        t = min(towns, key=lambda t: math.hypot(t[0] - x, t[1] - y))
        ends.append((t[0], t[1]) if math.hypot(t[0] - x, t[1] - y) < 32 else (x, y))
    a, b = (near_land(*e) for e in ends)
    if a is None or b is None or a == b or parts[a] != parts[b]:
        lost += 1
        continue
    wanted.setdefault((min(a, b), max(a, b)), (ends if a < b else ends[::-1]))
worn = np.zeros(sland.shape, bool)
road_paths, road_ends = [], []
for (a, b), ends in sorted(wanted.items(), key=lambda kv: math.dist(*kv[0])):
    around = np.zeros_like(effort)
    for x, y, _ in towns:
        if all(math.hypot(x - e[0], y - e[1]) > 9 for e in ends):
            r, c = cell(x, y)
            around[max(0, r - 3): r + 4, max(0, c - 3): c + 4] = 7
    mcp = MCP_Geometric(np.where(sland, np.where(worn, effort * 0.3, effort) + around, -1))
    mcp.find_costs([a], [b])
    path = [tuple(map(int, p)) for p in mcp.traceback(b)]
    road_paths.append(path)
    road_ends.append(ends)
    for n in path:
        worn[n] = True
pieces, routes = chains_of(road_paths)
exact = {}
for path, ends in zip(road_paths, road_ends):
    exact[path[0]], exact[path[-1]] = ends
roads = [wander(smooth(run, 1.5, {i: exact[run[i]] for i in (0, -1) if run[i] in exact}), 2.6, 2) for run in pieces]
from_road = drawn(roads)
lines = []
for route, ends in zip(routes, road_ends):
    pts = np.concatenate([roads[k][::-1] if back else roads[k] for k, back in route])
    keep = [pts[0]]
    for p in pts[1:]:
        if math.dist(p, keep[-1]) > 0.5:
            keep.append(p)
    lines.append(dict(ends=[province(*ends[0]), province(*ends[1])], points=[round(float(v), 1) for p in keep for v in p]))

bridges = []
for line in roads:
    for (ax, ay), (bx, by) in zip(line, line[1:]):
        for pts, wide in rivers:
            for i, ((cx, cy), (dx, dy)) in enumerate(zip(pts, pts[1:])):
                if max(cx, dx) < min(ax, bx) - 1 or min(cx, dx) > max(ax, bx) + 1 or max(cy, dy) < min(ay, by) - 1 or min(cy, dy) > max(ay, by) + 1:
                    continue
                den = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx)
                if abs(den) < 1e-9:
                    continue
                t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / den
                u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / den
                if 0 <= t <= 1 and 0 <= u <= 1:
                    x, y = ax + (bx - ax) * t, ay + (by - ay) * t
                    if all(math.hypot(x - q[0], y - q[1]) > 7 for q in bridges):
                        # yaw in the scene, where z points north
                        sine = abs(den) / (math.hypot(bx - ax, by - ay) * math.hypot(dx - cx, dy - cy))
                        bridges.append([x, y, math.atan2(bx - ax, -(by - ay)), min(9, wide[i] / max(0.45, sine) + 2.2)])

# ---------- villages, mills and inns ----------
dry = land & (shore < -7) & (from_river > 5.5)
taken = [(x, y) for x, y, _ in towns]
villages = []


def put(x, y, apart, where):
    if not (0 <= x < W and 0 <= y < H and where[int(y), int(x)]):
        return False
    return all(math.hypot(x - a, y - b) >= apart for a, b in taken)


homely = dry & (from_peak > 15) & (slope < 0.35) & (from_road > 3.8) & (from_tree > 5) & (from_town > 24)
for p in provinces:
    if p["settlements"] or p["terrain"] in ("mountains", "marsh"):
        continue
    for _ in range(60):
        a, r = rng.random() * 6.283, 9 + rng.random() * 14
        x, y = p["lx"] + math.cos(a) * r, p["ly"] + math.sin(a) * r
        if put(x, y, 24, homely):
            villages.append((x, y))
            taken.append((x, y))
            break
for _ in range(60000):
    if len(villages) >= 125:
        break
    x, y = rng.random() * W, rng.random() * H
    if put(x, y, 36, homely) and from_road[int(y), int(x)] < 22 and terrain[province(x, y)] not in ("mountains", "marsh"):
        villages.append((x, y))
        taken.append((x, y))
from_village = far_from(villages)

windmills = []
for x, y in sorted(villages, key=lambda v: -height[int(v[1]), int(v[0])]):
    if len(windmills) >= 30 or terrain[province(x, y)] == "jungle":
        continue
    options = [(x + math.cos(a) * r, y + math.sin(a) * r) for a in np.linspace(0, 6.2, 16) for r in (8.5, 11)]
    options = [o for o in options if put(*o, 7.5, dry & (from_road > 3.2) & (from_tree > 5.5) & (from_peak > 14))]
    if options and all(math.hypot(x - a, y - b) > 60 for a, b in windmills):
        best = max(options, key=lambda o: height[int(o[1]), int(o[0])])
        windmills.append(best)
        taken.append(best)
watermills = []
for pts, wide in rivers:
    for i in range(4, len(pts) - 5):
        x, y = pts[i]
        dx, dy = pts[i + 1] - pts[i - 1]
        l = math.hypot(dx, dy) or 1
        for side in (-1, 1):
            off = wide[i] / 2 + 1.7
            mx, my = x - dy / l * side * off, y + dx / l * side * off
            if put(mx, my, 9, land & (shore < -8) & (from_road > 3.5) & (from_tree > 4) & (from_peak > 12)) and from_village[int(my), int(mx)] < 70 and all(math.hypot(mx - m[0], my - m[1]) > 85 for m in watermills):
                # facing: the wheel side, towards the river
                watermills.append([mx, my, math.atan2(dy / l * side, dx / l * side)])
                taken.append((mx, my))
inns = []
for line in roads:
    for i in range(3, len(line) - 4, 3):
        x, y = line[i]
        dx, dy = line[i + 1] - line[i - 1]
        l = math.hypot(dx, dy) or 1
        side = 1 if rng.random() < 0.5 else -1
        ix, iy = x - dy / l * side * 3.6, y + dx / l * side * 3.6
        if put(ix, iy, 16, land & (shore < -7) & (from_river > 6) & (from_tree > 4.5) & (from_peak > 13) & (from_road > 2.6)) and all(math.hypot(ix - q[0], iy - q[1]) > 105 for q in inns):
            inns.append([ix, iy, math.atan2(dy / l * side, dx / l * side)])
            taken.append((ix, iy))

# ---------- tracks from the villages to the road ----------
flags = np.ones((H, W), bool)
for line in roads:
    for x, y in line:
        flags[int(y), int(x)] = False
_, (toy, tox) = nd.distance_transform_edt(flags, return_indices=True)
tracks = []
for x, y in villages:
    goal = np.array([tox[int(y), int(x)], toy[int(y), int(x)]], float) + 0.5
    long = math.hypot(goal[0] - x, goal[1] - y)
    if not 5 < long < 60:
        continue
    line = np.linspace([x, y], goal, max(3, int(long / 4)))
    at = lambda a: a[line[:, 1].astype(int), line[:, 0].astype(int)]
    if at(land).all() and at(from_river).min() > 3 and at(from_peak).min() > 9:
        tracks.append(wander(line, 2.2, 1.8))
if tracks:
    from_road = np.minimum(from_road, drawn(tracks))

# ---------- fields ----------
KINDS = ["wheat", "barley", "fallow", "meadow", "vines", "orchard"]
MIX = {"plains", "forest", "hills", "mountains"}  # where people farm
from_site = far_from([(x, y) for x, y in taken if from_town[int(y), int(x)] > 1])
plough = land & (shore < -5.5) & (from_road > 1.9) & (from_river > 3.2) & (from_tree > 3.4) & (from_town > 11.5) & (from_peak > 12) & (from_site > 5.2) & (slope < 0.4)
fields = []
centres = [(x, y, 46) for x, y, k in towns if k == "City"] + [(x, y, 29) for x, y, k in towns if k == "Stronghold"] + [(x, y, 31) for x, y in villages]


def sow(quad, kind):
    """Takes the ground for a field, if all of it is free."""
    x0, x1, y0, y1 = int(min(q[0] for q in quad)), int(max(q[0] for q in quad)) + 1, int(min(q[1] for q in quad)), int(max(q[1] for q in quad)) + 1
    if x0 < 0 or y0 < 0 or x1 >= W or y1 >= H:
        return False
    mask = Image.new("1", (x1 - x0 + 1, y1 - y0 + 1))
    mx, my = np.mean(quad, 0)
    if any(terrain[province(x, y)] not in MIX for x, y in [(mx, my), *[(mx + (q[0] - mx) * 0.6, my + (q[1] - my) * 0.6) for q in quad]]):
        return False
    # a little inside its edge, so that neighbours may touch
    ImageDraw.Draw(mask).polygon([(mx + (q[0] - mx) * 0.84 - x0, my + (q[1] - my) * 0.84 - y0) for q in quad], fill=1, outline=1)
    mask = np.asarray(mask)
    if not plough[y0: y1 + 1, x0: x1 + 1][mask].all():
        return False
    plough[y0: y1 + 1, x0: x1 + 1][mask] = False
    fields.append((quad, kind))
    return True


def lay(quad, crop, long):
    """A field, or as much of it as a road, a brook or a house in its way leaves free."""
    if sow(quad, crop) or long < 7:
        return
    a, b, d, e = [np.array(q) for q in quad]
    m, n = (a + b) / 2, (e + d) / 2
    lay([tuple(a), tuple(m), tuple(n), tuple(e)], crop, long / 2)
    lay([tuple(m), tuple(b), tuple(d), tuple(n)], crop, long / 2)


# every field belongs to the nearest place, so that two patchworks never lie across each other
owner = np.zeros((H, W), np.int32)
best = np.full((H, W), 1e9, np.float32)
for k, (cx, cy, reach) in enumerate(centres):
    away = np.hypot(X - cx, Y - cy) / reach
    owner[away < best] = k
    best = np.minimum(best, away)

parted = 0
for k, (cx, cy, reach) in enumerate(centres):
    # as villages farmed then: three great fields, one of them resting, and small closes near the houses. Strips share their edges and bend with the land
    th = rng.random() * math.pi
    c, s = math.cos(th), math.sin(th)
    p1, p2, p3 = rng.random(3) * 6.28
    around, first = rng.random() * 6.28, len(fields)

    def bent(u, v):
        q = u + 2.6 * math.sin(v / 13 + p1) + 1.2 * math.sin(v / 5.5 + p3)
        r = v + 3.0 * math.sin(u / 17 + p2) + 1.0 * math.sin(u / 7 + p1)
        return cx + q * c - r * s, cy + q * s + r * c

    v = -reach
    while v < reach:
        deep = 7.0 + rng.random() * 2.5
        u = -reach + rng.random() * 6
        while u < reach:
            long = 12 + rng.random() * 6
            quad = [bent(u, v), bent(u + long, v), bent(u + long, v + deep), bent(u, v + deep)]
            u += long
            mx, my = np.mean(quad, 0)
            if not (0 <= mx < W and 0 <= my < H) or owner[int(my), int(mx)] != k:
                continue
            gone = math.hypot(mx - cx, my - cy) / reach
            angle = (math.atan2(my - cy, mx - cx) + around) % 6.2832
            # the outline of the whole swings in and out a little
            if gone > 0.80 + 0.14 * math.sin(angle * 2 + p2):
                continue
            kind = terrain[province(mx, my)]
            if kind not in MIX:
                continue
            warm = from_palm[int(my), int(mx)] < 60 and kind == "plains"
            great = int(angle / 2.0944)
            if gone < 0.40:
                crop = 5 if great != 1 or kind == "forest" else 4 if warm or kind == "hills" else 3
            elif kind == "mountains" or (kind == "forest" and great == 2):
                crop = 3
            else:
                crop = (0, 1, 2)[great] if kind != "hills" else (0, 4, 3)[great]
            lay(quad, crop, long)
        v += deep

    # fields that ended up on their own, or in twos and threes, go back to grass
    mine = fields[first:]
    del fields[first:]
    spot = [np.mean(q, 0) for q, _ in mine]
    group = list(range(len(mine)))
    def root(i):
        while group[i] != i:
            i = group[i]
        return i
    for i in range(len(mine)):
        for j in range(i):
            if min(math.dist(p, q) for p in mine[i][0] for q in mine[j][0]) < 2.5:
                group[root(i)] = root(j)
    size = {}
    for i in range(len(mine)):
        size[root(i)] = size.get(root(i), 0) + 1
    for i, field in enumerate(mine):
        if size[root(i)] >= 7:
            fields.append(field)
        else:
            parted += 1
print("lone fields left out", parted)

# ---------- herds, deer, boats and whales ----------
middle = lambda q: tuple(np.mean(q, 0))
herds = []
for quad, kind in fields:
    if kind == 3 and rng.random() < 0.5 and len(herds) < 110:
        x, y = middle(quad)
        herds.append([x, y, int(rng.random() < 0.4)])
deer = []
wild = land & (shore < -9) & (from_road > 9) & (from_town > 30) & (from_site > 24) & (from_tree < 16) & (from_tree > 5) & (from_peak > 12) & (from_river > 6) & plough
ys, xs = np.nonzero(wild)
for k in rng.permutation(len(ys)):
    if len(deer) >= 26:
        break
    if all(math.hypot(xs[k] - d[0], ys[k] - d[1]) > 50 for d in deer):
        deer.append([float(xs[k]), float(ys[k])])


def at_sea(low, high, apart, most, near=None):
    out = []
    ok = (shore > low) & (shore < high) & inside
    if near is not None:
        ok &= near < 90
    ys, xs = np.nonzero(ok)
    for k in rng.permutation(len(ys)):
        if len(out) >= most:
            break
        if from_port[ys[k], xs[k]] > 16 and all(math.hypot(xs[k] - d[0], ys[k] - d[1]) > apart for d in out):
            out.append([float(xs[k]), float(ys[k])])
    return out


from_port = far_from([t for t in towns if t[2] == "Port"])
boats = at_sea(9, 24, 34, 44, np.minimum(from_port, from_village))
deeps = at_sea(38, 999, 130, 16)

one = lambda v: round(float(v), 1)
two = lambda v: round(float(v), 2)
dump = lambda v: json.dumps(v, separators=(",", ":"))
flat = lambda pts: [one(v) for p in pts for v in p]
with open("src/data/countryside-data.ts", "w") as f:
    f.write("/** Generated by tools/atlas/countryside.py. Regenerate rather than edit by hand. Places are in atlas pixels, turns in radians around y. */\n\n")
    f.write("/** x, y, width for every point, from the spring to the mouth. */\n")
    f.write(f"export const RIVERS: number[][] = {dump([[one(v) for p, w in zip(*r) for v in (*p, w)] for r in rivers])};\n")
    f.write("/** x, y, x, y… of every stretch of road between two forks. */\n")
    f.write(f"export const ROAD_LINES: number[][] = {dump([flat(r) for r in roads])};\n")
    f.write(f"/** The same for the tracks from the villages to the road. */\nexport const TRACKS: number[][] = {dump([flat(t) for t in tracks])};\n")
    f.write(f"/** x, y, turn, length. */\nexport const BRIDGES: number[][] = {dump([[one(b[0]), one(b[1]), two(b[2]), one(b[3])] for b in bridges])};\n")
    f.write(f"/** x, y. */\nexport const VILLAGES: number[][] = {dump([[one(v) for v in p] for p in villages])};\n")
    f.write(f"/** x, y. */\nexport const WINDMILLS: number[][] = {dump([[one(v) for v in p] for p in windmills])};\n")
    f.write(f"/** x, y, turn: the front faces the river. */\nexport const WATERMILLS: number[][] = {dump([[one(m[0]), one(m[1]), two(m[2])] for m in watermills])};\n")
    f.write(f"/** x, y, turn: the front faces the road. */\nexport const INNS: number[][] = {dump([[one(m[0]), one(m[1]), two(m[2])] for m in inns])};\n")
    f.write(f"/** Four corners and what grows there: 0 wheat, 1 barley, 2 fallow, 3 meadow, 4 vines, 5 orchard. The first side runs along the furrows. */\nexport const FIELDS: number[][] = {dump([flat(q) + [k] for q, k in fields])};\n")
    f.write(f"/** x, y, 0 sheep or 1 cattle. */\nexport const HERDS: number[][] = {dump([[one(h[0]), one(h[1]), h[2]] for h in herds])};\n")
    f.write(f"/** x, y. */\nexport const DEER: number[][] = {dump(deer)};\n/** x, y of fishing boats near the coast. */\nexport const FISHING: number[][] = {dump(boats)};\n/** x, y of deep water, for dolphins and whales. */\nexport const DEEPS: number[][] = {dump(deeps)};\n")
source = open("src/data/routes-data.ts").read()
source = re.sub(r"export const ROADS: Route\[\] = .*;\n", lambda _: f"export const ROADS: Route[] = {dump(lines)};\n", source)
source = source.replace("/** Generated by tools/atlas/routes.py. Regenerate", "/** Generated by tools/atlas/routes.py and countryside.py. Regenerate")
open("src/data/routes-data.ts", "w").write(source)
print(f"rivers {len(rivers)} bridges {len(bridges)} | roads {len(build['roads'])} -> {len(lines)} routes on {len(roads)} stretches, {lost} without a way over land | villages {len(villages)} windmills {len(windmills)} watermills {len(watermills)} inns {len(inns)} tracks {len(tracks)}")
print("fields", len(fields), {KINDS[k]: sum(f[1] == k for f in fields) for k in range(6)}, "herds", len(herds), "deer", len(deer), "boats", len(boats), "deeps", len(deeps))

if len(sys.argv) > 1:
    base = np.where((shore > 0)[..., None], [60, 90, 110], np.stack([120 + height * 0.5, 120 + height * 0.4, 90 + height * 0.3], -1)).clip(0, 255).astype(np.uint8)
    image = Image.fromarray(base)
    pen = ImageDraw.Draw(image)
    paint = [(214, 180, 70), (190, 170, 90), (120, 85, 55), (110, 150, 60), (120, 60, 110), (60, 110, 50)]
    for q, k in fields:
        pen.polygon([tuple(p) for p in q], fill=paint[k])
    for pts, wide in rivers:
        for a, b, w in zip(pts, pts[1:], wide):
            pen.line([tuple(a), tuple(b)], fill=(70, 130, 200), width=max(1, round(w)))
    for r in roads + tracks:
        pen.line([tuple(p) for p in r], fill=(90, 55, 25), width=1)
    dot = lambda p, r, c: pen.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=c)
    for x, y, s, _ in decor["Mountain"]:
        dot((x, y), 7 * s, (150, 150, 150))
    for k in ("PineTree", "OakTree", "PalmTree"):
        for t in decor[k]:
            dot(t, 2, (20, 70, 20))
    for x, y, k in towns:
        dot((x, y), 7, {"City": (230, 60, 40), "Stronghold": (40, 40, 40), "Port": (30, 60, 220)}[k])
    for v in villages:
        dot(v, 3, (255, 240, 200))
    for v in windmills:
        dot(v, 2, (255, 0, 255))
    for v in watermills:
        dot(v, 2, (0, 255, 255))
    for v in inns:
        dot(v, 2, (255, 120, 0))
    for v in bridges:
        dot(v, 2, (255, 255, 255))
    image.save(sys.argv[1])
