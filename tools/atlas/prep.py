"""Turn the Sultan Chronicles world export into game data for the Babylon.js strategy game.

Usage: python3 -I prep.py <world.json> <atlas.js> <out_dir>
Writes: provinces.json (everything), plus stats to stdout.
"""
import json, sys, re, math, random, collections
import numpy as np
from scipy import ndimage

W, H = 1790, 1342
G = 2  # province grid cell size in map pixels
GW, GH = W // G, H // G

world = json.load(open(sys.argv[1]))
js = open(sys.argv[2], encoding="utf-8").read()
out_dir = sys.argv[3]


def js_array(name):
    m = re.search(r"[,;\s(]" + name + r"=(\[\[)", js)
    start = m.start(1)
    depth = 0
    for i in range(start, len(js)):
        c = js[i]
        if c == "[":
            depth += 1
        elif c == "]":
            depth -= 1
            if depth == 0:
                return json.loads(js[start : i + 1])
    raise ValueError(name)


def rows_to_mask(rows):
    mask = np.zeros((H, W), bool)
    for y, row in enumerate(rows[:H]):
        for i in range(0, len(row), 2):
            a = int(round(row[i]))
            b = int(round(row[i + 1])) if i + 1 < len(row) else W
            mask[y, max(0, a) : min(W, b)] = True
    return mask


land = rows_to_mask(js_array("Ce"))
coast = rows_to_mask(js_array("u2"))
palette = re.search(r"ie=(\[\"#[^\]]*\])", js)
palette = json.loads(palette.group(1))

entries = []
for k, v in world.items():
    v = dict(v)
    v["id"] = k
    v["realm"] = int(v.get("realm") or 0)
    v["updated"] = int(v.get("updated") or 0)
    p = json.loads(v["path"]) if isinstance(v.get("path"), str) else v.get("path")
    if isinstance(p, dict):
        v["meta"] = p.get("meta")
        p = p.get("points", [])
    v["points"] = p or []
    entries.append(v)
by = collections.defaultdict(list)
for e in entries:
    by[e["type"]].append(e)

yy, xx = np.mgrid[0:H, 0:W]


def stroke_mask(points, default_r=28):
    m = np.zeros((H, W), bool)
    for p in points:
        x, y = p[0], p[1]
        r = p[2] if len(p) > 2 else default_r
        x0, x1 = max(0, int(x - r)), min(W, int(x + r) + 1)
        y0, y1 = max(0, int(y - r)), min(H, int(y + r) + 1)
        if x0 >= x1 or y0 >= y1:
            continue
        sub = (xx[y0:y1, x0:x1] - x) ** 2 + (yy[y0:y1, x0:x1] - y) ** 2 <= r * r
        m[y0:y1, x0:x1] |= sub
    return m


# ---- territory (same rules as the atlas: later strokes override other realms) ----
owner = np.full((H, W), -1, np.int8)
for e in sorted(by["region"], key=lambda e: e["updated"]):
    m = stroke_mask(e["points"])
    if re.search(r"\bClaim:\s*unclaimed\b", e.get("lore") or "", re.I):
        m &= owner == -1
    owner[m] = e["realm"]
owner[~land] = -1

# ---- terrain brushes ----
TERRAIN_TYPES = ["pine", "oak", "jungle", "meadow", "hill", "marsh", "mountain"]
terrain = np.full((H, W), -1, np.int8)
for e in sorted([e for t in TERRAIN_TYPES for e in by[t]], key=lambda e: e["updated"]):
    m = stroke_mask(e["points"], 32) & land
    terrain[m] = TERRAIN_TYPES.index(e["type"])

# ---- downsample to province grid ----
def down(a, mode):
    a = a[: GH * G, : GW * G].reshape(GH, G, GW, G)
    if mode == "any":
        return a.any(axis=(1, 3))
    return a[:, 0, :, 0]

gland = land[: GH * G, : GW * G].reshape(GH, G, GW, G).mean(axis=(1, 3)) >= 0.5
gowner = down(owner, "pick").copy()
gowner[~gland] = -1
gterrain = down(terrain, "pick")

# drop tiny land specks
lab, n = ndimage.label(gland)
sizes = ndimage.sum(gland, lab, range(1, n + 1))
for i, s in enumerate(sizes):
    if s < 60:
        gland[lab == i + 1] = False
gowner[~gland] = -1

# ---- seeds ----
SETTLE = ["city", "stronghold", "port"]
seeds = []  # (gx, gy, owner, settlement entry or None)
landcells = np.argwhere(gland)


def snap(x, y):
    gx, gy = int(x // G), int(y // G)
    gx, gy = min(max(gx, 0), GW - 1), min(max(gy, 0), GH - 1)
    if gland[gy, gx]:
        return gx, gy
    d = (landcells[:, 0] - gy) ** 2 + (landcells[:, 1] - gx) ** 2
    i = int(np.argmin(d))
    if d[i] > (30 / G) ** 2:
        return None
    return int(landcells[i, 1]), int(landcells[i, 0])


settlements = []
for t in SETTLE:
    for e in by[t]:
        if not e["points"]:
            continue
        x, y = e["points"][0][:2]
        s = snap(x, y)
        if not s:
            continue
        settlements.append(dict(id=e["id"], type=t, name=e["name"].strip() or t.title(), realm=e["realm"], x=x, y=y, gx=s[0], gy=s[1], lore=e.get("lore") or ""))

# merge settlements closer than MIN apart into one province seed
MIN_SEED = 34 / G
for s in settlements:
    placed = False
    for sd in seeds:
        if (sd["gx"] - s["gx"]) ** 2 + (sd["gy"] - s["gy"]) ** 2 < MIN_SEED**2:
            sd["settlements"].append(s)
            placed = True
            break
    if not placed:
        o = int(gowner[s["gy"], s["gx"]])
        seeds.append(dict(gx=s["gx"], gy=s["gy"], owner=o, settlements=[s]))

random.seed(1622)
SPACING = 78 / G


def add_poisson(region_mask, spacing):
    cells = np.argwhere(region_mask)
    if not len(cells):
        return
    order = list(range(len(cells)))
    random.shuffle(order)
    pts = [(sd["gx"], sd["gy"]) for sd in seeds]
    arr = np.array(pts, float) if pts else np.zeros((0, 2))
    for i in order:
        gy, gx = cells[i]
        if len(arr) and np.min((arr[:, 0] - gx) ** 2 + (arr[:, 1] - gy) ** 2) < spacing**2:
            continue
        seeds.append(dict(gx=int(gx), gy=int(gy), owner=int(gowner[gy, gx]), settlements=[]))
        arr = np.vstack([arr, [gx, gy]])


# interior points only (distance from water) so seeds aren't on thin shores
dist_in = ndimage.distance_transform_edt(gland)
add_poisson(gland & (dist_in > 3), SPACING)


def grow(constrained):
    prov = np.full((GH, GW), -1, np.int32)
    from collections import deque
    q = deque()
    for i, sd in enumerate(seeds):
        if prov[sd["gy"], sd["gx"]] == -1:
            prov[sd["gy"], sd["gx"]] = i
            q.append((sd["gx"], sd["gy"]))
    # BFS with random tie-breaking via round-robin from shuffled queue
    while q:
        x, y = q.popleft()
        i = prov[y, x]
        o = seeds[i]["owner"]
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < GW and 0 <= ny < GH and gland[ny, nx] and prov[ny, nx] == -1:
                if constrained and gowner[ny, nx] != o:
                    continue
                prov[ny, nx] = i
                q.append((nx, ny))
    return prov


# iterate: seed leftover owner fragments
for it in range(6):
    prov = grow(True)
    left = gland & (prov == -1)
    lab, n = ndimage.label(left)
    if n == 0:
        break
    added = 0
    for i in range(1, n + 1):
        comp = lab == i
        size = comp.sum()
        if size < 120:
            continue
        cells = np.argwhere(comp)
        dd = ndimage.distance_transform_edt(comp)
        gy, gx = np.unravel_index(np.argmax(dd), dd.shape)
        seeds.append(dict(gx=int(gx), gy=int(gy), owner=int(gowner[gy, gx]), settlements=[]))
        added += 1
        # big fragments get extra seeds
        if size > (SPACING**2) * 1.3:
            region = comp & (dd > 2)
            add_poisson(region, SPACING)
    if not added:
        break

# final: fill remaining small leftovers with unconstrained growth from existing provinces
prov = grow(True)
from collections import deque
q = deque((x, y) for y, x in np.argwhere(prov >= 0))
while q:
    x, y = q.popleft()
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < GW and 0 <= ny < GH and gland[ny, nx] and prov[ny, nx] == -1:
            prov[ny, nx] = prov[y, x]
            q.append((nx, ny))
# islands without any seed
lab, n = ndimage.label(gland & (prov == -1))
for i in range(1, n + 1):
    comp = lab == i
    dd = ndimage.distance_transform_edt(comp)
    gy, gx = np.unravel_index(np.argmax(dd), dd.shape)
    seeds.append(dict(gx=int(gx), gy=int(gy), owner=int(gowner[gy, gx]), settlements=[]))
    prov[comp] = len(seeds) - 1

# merge provinces that ended up tiny into their biggest neighbour (unless they hold a settlement)
def neighbours_count(p):
    cnt = collections.defaultdict(collections.Counter)
    a, b = p[:, :-1], p[:, 1:]
    m = (a != b) & (a >= 0) & (b >= 0)
    for u, v in zip(a[m], b[m]):
        cnt[u][v] += 1
        cnt[v][u] += 1
    a, b = p[:-1, :], p[1:, :]
    m = (a != b) & (a >= 0) & (b >= 0)
    for u, v in zip(a[m], b[m]):
        cnt[u][v] += 1
        cnt[v][u] += 1
    return cnt

for _ in range(3):
    sizes = np.bincount(prov[prov >= 0], minlength=len(seeds))
    nb = neighbours_count(prov)
    changed = False
    for i, sd in enumerate(seeds):
        if 0 < sizes[i] < 260 and not sd["settlements"] and nb.get(i):
            same = [(c, j) for j, c in nb[i].items() if seeds[j]["owner"] == sd["owner"]]
            pool = same or [(c, j) for j, c in nb[i].items()]
            j = max(pool)[1]
            prov[prov == i] = j
            sizes[j] += sizes[i]
            sizes[i] = 0
            changed = True
    if not changed:
        break

# re-index
used = sorted(set(np.unique(prov)) - {-1})
remap = {old: new for new, old in enumerate(used)}
lut = np.full(len(seeds) + 1, -1, np.int32)
for o, nidx in remap.items():
    lut[o] = nidx
prov = np.where(prov >= 0, lut[prov], -1)
seeds = [seeds[o] for o in used]
P = len(seeds)

# ---- province attributes ----
sizes = np.bincount(prov[prov >= 0], minlength=P)
nb = neighbours_count(prov)
gcoast = down(coast, "any") | (ndimage.binary_dilation(~gland, iterations=2) & gland)

SYL_A = ["Gon", "Ron", "Kon", "Ton", "Pon", "Bin", "Hil", "Var", "Mur", "Zan", "Kel", "Dor", "Tash", "Qar", "Sel", "Bal", "Ish", "Az", "Fen", "Ost", "Lur", "Mak", "Ner", "Sab"]
SYL_B = ["ka", "ri", "do", "mar", "bel", "zar", "ten", "lo", "vi", "gar", "esh", "un", "ra", "mi", "ko", "dan"]
SYL_C = ["stan", "mark", "dale", "hold", "reach", "moor", "wick", "abad", "kent", "ford", "shire", "pur", "vale", "garth", "eth", "um"]
rng = random.Random(99)
names_used = set()


def gen_name():
    while True:
        n = rng.choice(SYL_A) + (rng.choice(SYL_B) if rng.random() < 0.5 else "") + rng.choice(SYL_C)
        if n not in names_used:
            names_used.add(n)
            return n


realms = []
for e in sorted(by["realm"], key=lambda e: e["realm"]):
    meta = e.get("meta") or {}
    x, y = e["points"][0][:2]
    realms.append(dict(id=e["realm"], name=e["name"], color=palette[meta.get("color", e["realm"])], capitalX=x, capitalY=y, lore=e.get("lore") or ""))

TERRAIN_NAMES = ["forest", "forest", "jungle", "plains", "hills", "marsh", "mountains"]
provinces = []
for i, sd in enumerate(seeds):
    cells = np.argwhere(prov == i)
    cy, cx = cells.mean(axis=0)
    # label point: cell inside province closest to centroid
    d = (cells[:, 0] - cy) ** 2 + (cells[:, 1] - cx) ** 2
    ly, lx = cells[int(np.argmin(d))]
    owners = collections.Counter(int(gowner[y, x]) for y, x in cells)
    if sd["settlements"]:
        own = sd["owner"]
    else:
        own = owners.most_common(1)[0][0]
    terr = collections.Counter(int(gterrain[y, x]) for y, x in cells if gterrain[y, x] >= 0)
    tname = "plains"
    if terr:
        t, c = terr.most_common(1)[0]
        if c > len(cells) * 0.25:
            tname = TERRAIN_NAMES[t]
    coastal = bool(gcoast[prov == i].any())
    sett = sd["settlements"]
    main = None
    for pref in ("city", "stronghold", "port"):
        for s in sett:
            if s["type"] == pref:
                main = main or s
    name = main["name"] if main else gen_name()
    if len(name) > 28:
        name = name[:26].rstrip() + "…"
    cities = sum(1 for s in sett if s["type"] == "city")
    forts = sum(1 for s in sett if s["type"] == "stronghold")
    ports = sum(1 for s in sett if s["type"] == "port")
    area = int(sizes[i]) * G * G
    provinces.append(
        dict(
            id=i,
            name=name,
            owner=own,
            x=float(cx * G + G / 2),
            y=float(cy * G + G / 2),
            labelX=float(lx * G + G / 2),
            labelY=float(ly * G + G / 2),
            area=area,
            terrain=tname,
            coastal=coastal,
            cities=cities,
            forts=forts,
            ports=ports,
            settlements=[dict(type=s["type"], name=s["name"], x=s["x"], y=s["y"], realm=s["realm"]) for s in sett],
            neighbours=sorted(int(j) for j in nb.get(i, {})),
            sea=[],
            road=0,
        )
    )

# capitals: province containing realm marker (or the realm's biggest city province)
for r in realms:
    gx, gy = int(r["capitalX"] // G), int(r["capitalY"] // G)
    s = snap(r["capitalX"], r["capitalY"])
    pid = int(prov[s[1], s[0]]) if s else -1
    if pid < 0 or provinces[pid]["owner"] != r["id"]:
        own = [p for p in provinces if p["owner"] == r["id"]]
        own.sort(key=lambda p: (-(p["cities"] * 3 + p["forts"] * 2 + p["ports"]), -p["area"]))
        pid = own[0]["id"] if own else pid
    r["capital"] = pid


def prov_at(x, y, radius=40):
    s = snap(x, y)
    if not s:
        return -1
    return int(prov[s[1], s[0]])


# roads: provinces along each road get infrastructure; consecutive provinces get a road link
roads = []
road_links = set()
for e in by["road"]:
    pts = e["points"]
    if len(pts) < 2:
        continue
    key = json.dumps(pts)
    roads.append(pts)
seen = set()
uniq_roads = []
for pts in roads:
    k = json.dumps(pts)
    if k in seen:
        continue
    seen.add(k)
    uniq_roads.append(pts)
    chain = []
    for a, b in zip(pts, pts[1:]):
        L = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 4))
        for t in range(L + 1):
            x = a[0] + (b[0] - a[0]) * t / L
            y = a[1] + (b[1] - a[1]) * t / L
            gx, gy = int(x // G), int(y // G)
            if 0 <= gx < GW and 0 <= gy < GH and prov[gy, gx] >= 0:
                pid = int(prov[gy, gx])
                if not chain or chain[-1] != pid:
                    chain.append(pid)
    for pid in set(chain):
        provinces[pid]["road"] = min(3, provinces[pid]["road"] + 1)
    for a, b in zip(chain, chain[1:]):
        if b in provinces[a]["neighbours"]:
            road_links.add((min(a, b), max(a, b)))

# shipping lanes: connect nearest coastal provinces at each end
lanes = []
seen = set()
for e in by["shipping"]:
    pts = e["points"]
    if len(pts) < 2:
        continue
    k = json.dumps(pts)
    if k in seen:
        continue
    seen.add(k)
    lanes.append(pts)
coastal_cells = np.argwhere(gcoast & (prov >= 0))


def coastal_prov(x, y):
    d = (coastal_cells[:, 0] - y / G) ** 2 + (coastal_cells[:, 1] - x / G) ** 2
    i = int(np.argmin(d))
    if d[i] > (60 / G) ** 2:
        return -1
    gy, gx = coastal_cells[i]
    return int(prov[gy, gx])


sea_links = set()
for pts in lanes:
    a = coastal_prov(*pts[0][:2])
    b = coastal_prov(*pts[-1][:2])
    if a >= 0 and b >= 0 and a != b:
        sea_links.add((min(a, b), max(a, b)))
for a, b in sea_links:
    provinces[a]["sea"].append(b)
    provinces[b]["sea"].append(a)
    provinces[a]["coastal"] = provinces[b]["coastal"] = True

# ---- diplomacy from lore ----
treaties = []
history = []
for e in sorted(by["lore"], key=lambda e: e["updated"]):
    name, lore = e["name"], e.get("lore") or ""
    m = re.search(r"Treaty type: (\w+)", lore)
    pm = re.search(r"Partner realm #(\d+)", lore)
    date = re.search(r"(Winter|Spring|Summer|Autumn) (\d{4})", lore)
    when = date.group(0) if date else ""
    if name.startswith("📜") and m and pm and "Accepted" in lore:
        treaties.append(dict(a=e["realm"], b=int(pm.group(1)), kind=m.group(1), title=name.split(":", 1)[1].strip(), when=when))
        history.append(dict(when=when, text=f"{realms[e['realm']]['name']} and {realms[int(pm.group(1))]['name']} signed a {m.group(1)} treaty: \u201c{name.split(':',1)[1].strip()}\u201d."))
    tm = re.search(r"Target realm #(\d+)", lore)
    if tm and ("WAR" in name or "PEACE" in name or "TRUCE" in name):
        tgt = int(tm.group(1))
        title = name.split(":", 1)[1].strip() if ":" in name else name
        outcome = "decisive victory" if "DECISIVE VICTORY" in lore else ("peace" if "Peace" in lore else "war")
        history.append(dict(when=when, text=f"{realms[e['realm']]['name']} went to war with {realms[tgt]['name']} (\u201c{title}\u201d) \u2014 {outcome}."))
        treaties.append(dict(a=e["realm"], b=tgt, kind="war", title=title, when=when))
    if name.startswith("⛵") :
        history.append(dict(when=when, text=f"{realms[e['realm']]['name']} launched the ship \u201c{name.split(':',1)[1].strip()}\u201d."))

# relations: start 0, each treaty/war adjusts; final active treaties = last non-war treaty per pair after last war
rel = {}
active = {}
for t in treaties:
    a, b = sorted((t["a"], t["b"]))
    if a == b:
        continue
    k = f"{a}-{b}"
    if t["kind"] == "war":
        rel[k] = rel.get(k, 0) - 40
        active.pop(k, None)
    else:
        rel[k] = rel.get(k, 0) + {"alliance": 35, "peace": 20, "trade": 25, "tribute": 15}.get(t["kind"], 10)
        if t["kind"] == "alliance":
            active[k] = "alliance"
        elif active.get(k) != "alliance":
            active[k] = t["kind"]
rel = {k: max(-100, min(100, v)) for k, v in rel.items()}

heroes = [dict(name=e["name"], realm=e["realm"], lore=e.get("lore") or "") for e in by["hero"]]

# ---- mesh data: greedy rectangles per province ----
rects = [[] for _ in range(P)]
done = np.zeros((GH, GW), bool)
for y in range(GH):
    x = 0
    row = prov[y]
    while x < GW:
        p = row[x]
        if p < 0 or done[y, x]:
            x += 1
            continue
        x2 = x
        while x2 + 1 < GW and row[x2 + 1] == p and not done[y, x2 + 1]:
            x2 += 1
        y2 = y
        while y2 + 1 < GH and np.all(prov[y2 + 1, x : x2 + 1] == p) and not done[y2 + 1, x : x2 + 1].any():
            y2 += 1
        done[y : y2 + 1, x : x2 + 1] = True
        rects[p].append([x * G, y * G, (x2 + 1) * G, (y2 + 1) * G])
        x = x2 + 1

# ---- borders: segments between different provinces (pair) and coast ----
pair_segments = collections.defaultdict(list)
# vertical edges between (x-1,y) and (x,y)
for y in range(GH):
    row = prov[y]
    for x in range(1, GW):
        a, b = row[x - 1], row[x]
        if a != b:
            key = (min(a, b), max(a, b))
            pair_segments[key].append((x * G, y * G, x * G, (y + 1) * G))
for y in range(1, GH):
    a_row, b_row = prov[y - 1], prov[y]
    for x in range(GW):
        a, b = a_row[x], b_row[x]
        if a != b:
            key = (min(a, b), max(a, b))
            pair_segments[key].append((x * G, y * G, (x + 1) * G, y * G))


def merge_segments(segs):
    # merge collinear touching unit segments
    hz = collections.defaultdict(list)
    vt = collections.defaultdict(list)
    for x1, y1, x2, y2 in segs:
        if y1 == y2:
            hz[y1].append((x1, x2))
        else:
            vt[x1].append((y1, y2))
    out = []
    for y, l in hz.items():
        l.sort()
        s, e = l[0]
        for a, b in l[1:]:
            if a == e:
                e = b
            else:
                out.append([s, y, e, y])
                s, e = a, b
        out.append([s, y, e, y])
    for x, l in vt.items():
        l.sort()
        s, e = l[0]
        for a, b in l[1:]:
            if a == e:
                e = b
            else:
                out.append([x, s, x, e])
                s, e = a, b
        out.append([x, s, x, e])
    return out


borders = []
for (a, b), segs in pair_segments.items():
    borders.append(dict(a=int(a), b=int(b), segs=merge_segments(segs)))

# ---- scatter points for terrain decoration ----
scatter = collections.defaultdict(list)
dec_rng = np.random.default_rng(7)
for t_i, t in enumerate(TERRAIN_TYPES):
    m = (terrain == t_i) & land
    cells = np.argwhere(m)
    if not len(cells):
        continue
    density = {"pine": 1 / 260, "oak": 1 / 300, "jungle": 1 / 260, "mountain": 1 / 420, "hill": 1 / 700, "meadow": 0, "marsh": 1 / 1400}[t]
    n = int(len(cells) * density)
    n = min(n, 900)
    if n <= 0:
        continue
    idx = dec_rng.choice(len(cells), n, replace=False)
    for y, x in cells[idx]:
        scatter[t].append([int(x), int(y)])

# realm stats
for r in realms:
    own = [p for p in provinces if p["owner"] == r["id"]]
    r["provinces"] = len(own)

summary = dict(P=P, realms=[(r["name"], r["provinces"], r["capital"]) for r in realms], unclaimed=sum(1 for p in provinces if p["owner"] < 0), rects=sum(len(r) for r in rects), borders=len(borders), border_segs=sum(len(b["segs"]) for b in borders), sea_links=len(sea_links), road_links=len(road_links), lanes=len(lanes), roads=len(uniq_roads), scatter={k: len(v) for k, v in scatter.items()}, treaties=active, rel=rel, sizes=(int(sizes[sizes > 0].min()), int(np.median(sizes[sizes > 0])), int(sizes.max())))
print(json.dumps(summary, indent=1, ensure_ascii=False))

json.dump(
    dict(
        width=W,
        height=H,
        realms=realms,
        provinces=provinces,
        rects=rects,
        borders=borders,
        roadLinks=sorted(road_links),
        lanes=lanes,
        roads=uniq_roads,
        scatter=scatter,
        relations=rel,
        pacts=active,
        history=history,
        heroes=heroes,
        palette=palette,
    ),
    open(out_dir + "/gamedata.json", "w"),
    ensure_ascii=False,
)
np.save(out_dir + "/prov.npy", prov)
np.save(out_dir + "/owner.npy", owner)
np.save(out_dir + "/land.npy", land)
