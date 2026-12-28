"""Bends the roads near every fort, so that they lead to its front or back gate instead of into a wall.

Usage, from the project folder: python3 tools/atlas/gates.py [preview.png]   (needs numpy, scipy, Pillow)
Run it after tools/atlas/countryside.py and tools/terrain/landscape.py. Running it again changes nothing.

Rewrites ROAD_LINES in src/data/countryside-data.ts and ROADS in src/data/routes-data.ts, clears the new stretches of
the scenery in src/data/landscape-data.ts and takes the long grass off them in public/map/meadow.webp.
"""
import base64, io, json, math, re, sys
import numpy as np
from PIL import Image, ImageDraw

# in atlas pixels, 10 units of the map each; the fort itself is stronghold() in src/game/town-models.ts
GATE, DOOR = 5.7, 8.6  # the gate, and where the causeway in front of it ends
REACH = 13.5  # roads are bent from here on
world = open("src/data/world-data.ts").read()
world = json.JSONDecoder().raw_decode(world[world.index("WorldData = ") + 12:])[0]
W, H = world["width"], world["height"]
url = re.search(r"base64,([A-Za-z0-9+/=]+)", open("src/data/coast-data.ts").read()).group(1)
coast = Image.open(io.BytesIO(base64.b64decode(url))).convert("RGB").resize((W, H), Image.BILINEAR)
shore = (np.asarray(coast)[:, :, 0].astype(float) - 128) * 0.5
files = {k: open(f"src/data/{k}-data.ts").read() for k in ("countryside", "routes", "landscape")}


def read(name, file):
    text = files[file]
    at = re.search(rf"export const {name}\b[^=]*= ", text).end()
    return json.JSONDecoder().raw_decode(text[at:])[0]


def write(name, file, value):
    text = files[file]
    at = re.search(rf"export const {name}\b[^=]*= ", text).end()
    end = at + json.JSONDecoder().raw_decode(text[at:])[1]
    files[file] = text[:at] + json.dumps(value, separators=(",", ":")) + text[end:]


forts, decor = [], []
for mesh in json.load(open("public/scene/example.babylon"))["meshes"]:
    for one in [mesh, *mesh.get("instances", [])]:
        x, _, z = one["position"]
        at = (x / 10 + W / 2, H / 2 - z / 10)
        if one["name"].startswith("Stronghold - "):
            forts.append((one["name"][13:], *at))
        elif re.match(r"(Pine|Oak|Palm)Tree|Mountain", one["name"]):
            decor.append(at)


def ring(turn):
    """How far from the middle the way around the fort runs, by the turn from the gate: wide around the corner towers."""
    return 11.0 - 0.9 * max(0.0, 1 - turn / 0.6) ** 2


def place(side, turn, far):
    """A point by its turn from a gate. `side` is 1 for the front gate (south, larger y) and -1 for the back gate."""
    return math.sin(turn) * far, math.cos(turn) * far * side


def curve(a, b, c, d, n=8):
    """A bend from a to d that sets out towards b and arrives from c."""
    return [tuple((1 - t) ** 3 * p + 3 * t * (1 - t) ** 2 * q + 3 * t * t * (1 - t) * r + t ** 3 * u for p, q, r, u in zip(a, b, c, d)) for t in np.linspace(0, 1, n)]


def turned(entry, side):
    turn = math.atan2(entry[0], entry[1] * side)
    return math.copysign(1, turn), abs(turn)


SWING = 0.3  # the turn at which the way around the fort swings in towards the gate


def around(side, way, join):
    """The way around the fort from a turn to the gate, with the last stretch up to it."""
    if not join:
        return []
    steps = max(1, math.ceil((join - SWING) / 0.13))
    out = [place(side, way * (join + (SWING - join) * i / steps), ring(join + (SWING - join) * i / steps)) for i in range(steps + 1)] if join > SWING else [place(side, way * join, ring(join))]
    return out[:-1] + curve(out[-1], place(side, way * join * 0.4 if join < SWING else way * 0.12, ring(0)), (0, (DOOR + 0.9) * side), (0, (DOOR - 0.6) * side)) + [(0, GATE * side)]


def lead(entry, heading, side):
    """From a point on the rim, where a road arrives with a heading, on to the way around the fort."""
    way, turn = turned(entry, side)
    if turn < 0.68:  # it comes from the front already
        return curve(entry, (entry[0] + heading[0] * 1.4, entry[1] + heading[1] * 1.4), (0, (DOOR + 2.6) * side), (0, (DOOR - 0.6) * side)) + [(0, GATE * side)], way, 0
    join = max(0.12, turn - 0.5)
    end = place(side, way * join, ring(join))
    before = place(side, way * (join + 0.2), ring(join + 0.2))
    return curve(entry, (entry[0] + heading[0] * 1.6, entry[1] + heading[1] * 1.6), before, end), way, join


def clear(points, cx, cy):
    """Whether a way keeps on land and off the corner towers."""
    return all(shore[min(H - 1, max(0, round(cy + y))), min(W - 1, max(0, round(cx + x)))] < -1.0 and math.hypot(abs(x) - 5.6, abs(y) - 5.6) > 2.3 for x, y in points)


def ways(entries, cx, cy):
    """For every entry (point, heading) its way to a gate, in two parts: up to the way around the fort, and along it. None where there is none."""
    out, groups = [None] * len(entries), {}
    for i, (entry, heading) in enumerate(entries):
        for side in sorted((1, -1), key=lambda s: turned(entry, s)[1]):
            first, way, join = lead(entry, heading, side)
            if clear(first + around(side, way, join), cx, cy):
                groups.setdefault((side, way), []).append((turned(entry, side)[1], i))
                out[i] = (first, side, way, join)
                break
    # roads that arrive close together meet before they turn to the gate
    for (side, way), all_of in groups.items():
        head = None
        for turn, i in sorted(all_of):
            if head is None or turn - head[0] > 0.6:
                head = (turn, i)
                continue
            main, entry, heading = out[head[1]][0], *entries[i]
            meet, after = main[4], main[5]
            back = (meet[0] - (after[0] - meet[0]) * 1.2, meet[1] - (after[1] - meet[1]) * 1.2)
            link = curve(entry, (entry[0] + heading[0] * 0.8, entry[1] + heading[1] * 0.8), back, meet, 6)
            if clear(link, cx, cy):
                out[i] = (link, side, way, out[head[1]][3], main[4:])
    return out


def rim(p, q):
    """Where the line from p, outside, to q, inside, meets the rim."""
    dx, dy = q[0] - p[0], q[1] - p[1]
    a, b, c = dx * dx + dy * dy, 2 * (p[0] * dx + p[1] * dy), p[0] ** 2 + p[1] ** 2 - REACH ** 2
    t = (-b - math.sqrt(max(0, b * b - 4 * a * c))) / (2 * a)
    return p[0] + dx * t, p[1] + dy * t


def split(points):
    """Cuts a line into runs outside and inside the rim; the runs share their ends."""
    out, run = [], [points[0]]
    inside = math.hypot(*points[0]) < REACH
    for p, q in zip(points, points[1:]):
        now = math.hypot(*q) < REACH
        if now != inside:
            cut = rim(p, q) if now else rim(q, p)
            out.append((inside, run + [cut]))
            run, inside = [cut], now
        run.append(q)
    return out + [(inside, run)]


pairs = lambda flat, cx, cy: [(flat[i] - cx, flat[i + 1] - cy) for i in range(0, len(flat), 2)]
flat = lambda line, cx, cy: [round(v, 1) for x, y in line for v in (x + cx, y + cy)]
lines, routes = read("ROAD_LINES", "countryside"), read("ROADS", "routes")
fresh, report = [], []
for name, cx, cy in forts:
    near = [l for l in lines if any(math.hypot(x, y) < REACH for x, y in pairs(l, cx, cy))]
    # roads that already end at a gate were bent before
    if not any(math.hypot(x, y) < GATE - 1 for l in near for x, y in pairs(l, cx, cy)):
        report.append(f"{name}: {len(near)} roads near, nothing to bend")
        continue
    on_rim = lambda p: abs(math.hypot(*p) - REACH) < 0.01

    def arrival(run, back):
        a, b = (run[-1], run[-2]) if back else (run[0], run[1])
        l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        return a, ((b[0] - a[0]) / l, (b[1] - a[1]) / l)

    kept, entries = [], []
    for line in lines:
        if line not in near:
            kept.append(line)
            continue
        for inside, run in split(pairs(line, cx, cy)):
            if not inside:
                kept.append(flat(run, cx, cy))
            else:
                entries += [arrival(run, back) for back in (False, True) if on_rim(run[-1 if back else 0])]
    found = ways(entries, cx, cy)
    arcs, made, stuck = {}, [], 0
    for (entry, _), one in zip(entries, found):
        if one is None:
            stuck += 1
            made.append([entry, (0, 0)])
            continue
        made.append(one[0])
        arcs[one[1], one[2]] = max(arcs.get((one[1], one[2]), 0), one[3])
    made += [around(side, way, join) for (side, way), join in arcs.items() if join]
    lines = kept + [flat(m, cx, cy) for m in made]
    fresh += [(cx, cy, m) for m in made]

    def path(run, back):
        """The same way for the carts."""
        a, _ = arrival(run, back)
        for (entry, _), one in zip(entries, found):
            if one and math.hypot(entry[0] - a[0], entry[1] - a[1]) < 0.3:
                return one[0] + (one[4] if len(one) > 4 else []) + around(*one[1:4])
        return []

    bent = 0
    for route in routes:
        points = pairs(route["points"], cx, cy)
        if not any(math.hypot(x, y) < REACH for x, y in points):
            continue
        out = []
        for inside, run in split(points):
            if not inside:
                out += run
                continue
            there = [path(run, back) if on_rim(run[-1 if back else 0]) else None for back in (False, True)]
            if there[0] == [] or there[1] == []:
                out += run  # this one was left as it was
                continue
            out += (there[0] or []) + (there[1] or [])[::-1]
            bent += 1
        dots = [p for i, p in enumerate(out) if not i or math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.08]
        if len(dots) > 1:
            route["points"] = flat(dots, cx, cy)
    report.append(f"{name}: {len(entries)} roads led to {len({s for s, _ in arcs})} gate(s), {stuck} left as they were, {bent} routes")

# ---------- nothing may stand on the new stretches ----------
new = []
for cx, cy, m in fresh:
    for (ax, ay), (bx, by) in zip(m, m[1:]):
        n = max(1, math.ceil(math.hypot(bx - ax, by - ay) / 0.4))
        new += [(cx + ax + (bx - ax) * i / n, cy + ay + (by - ay) * i / n) for i in range(n + 1)]
new = np.array(new) if new else np.zeros((0, 2))
gap = lambda x, y: float(np.hypot(new[:, 0] - x, new[:, 1] - y).min()) if len(new) else 99.0
print("\n".join(report))
print("trees and mountains of the scene on the new stretches:", sum(gap(*d) < 1.6 for d in decor))
fields = read("FIELDS", "countryside")
crossed = [f for f in fields if min(gap(f[i] + (f[j] - f[i]) * t, f[i + 1] + (f[j + 1] - f[i + 1]) * t) for i, j in ((0, 2), (2, 4), (4, 6), (6, 0)) for t in (0, 0.25, 0.5, 0.75)) < 1.4]
print("fields in the way:", len(crossed), "of", len(fields))
if __name__ == "__main__" and "--look" not in sys.argv and len(new):
    write("ROAD_LINES", "countryside", lines)
    write("FIELDS", "countryside", [f for f in fields if f not in crossed])
    write("ROADS", "routes", routes)
    for thing in ("FIRS", "LEAFY", "PALMS", "SHRUBS", "GRASS", "BOULDERS", "CRAGS"):
        packed = np.frombuffer(base64.b64decode(read(thing, "landscape")), dtype=[("x", "<u2"), ("y", "<u2"), ("turn", "u1"), ("size", "u1")])
        stays = np.array([gap(p["x"] / 20, p["y"] / 20) > (1.3 if thing == "GRASS" else 1.7) for p in packed], bool)
        print(f"{thing}: {int((~stays).sum())} of {len(packed)} taken off the new stretches")
        write(thing, "landscape", base64.b64encode(packed[stays].tobytes()).decode())
    for k, text in files.items():
        open(f"src/data/{k}-data.ts", "w").write(text)
    meadow = Image.open("public/map/meadow.webp").convert("RGB")
    pen = ImageDraw.Draw(meadow)
    for cx, cy, m in fresh:
        pen.line([(cx + x, cy + y) for x, y in m], fill=(0, 0, 0), width=3)
    meadow.save("public/map/meadow.webp", quality=95, method=6)
shots = [a for a in sys.argv[1:] if a.endswith(".png")]
if shots:
    K, R = 9, 24
    sheet = Image.new("RGB", (6 * 2 * R * K, 4 * 2 * R * K))
    for i, (name, cx, cy) in enumerate(forts):
        tile = Image.fromarray(np.where(shore[..., None] < 0, [150, 165, 100], [70, 130, 170]).astype(np.uint8)).crop((round(cx) - R, round(cy) - R, round(cx) + R, round(cy) + R)).resize((2 * R * K, 2 * R * K))
        pen = ImageDraw.Draw(tile)
        to = lambda x, y: ((x - cx + R) * K, (y - cy + R) * K)
        for f in fields:
            pen.polygon([to(*f[j:j + 2]) for j in range(0, 8, 2)], fill=(205, 60, 60) if f in crossed else (200, 185, 90))
        for l in lines:
            pen.line([to(*l[j:j + 2]) for j in range(0, len(l), 2)], fill=(105, 75, 50), width=16, joint="curve")
        for r in routes:
            pen.line([to(*r["points"][j:j + 2]) for j in range(0, len(r["points"]), 2)], fill=(250, 240, 200), width=2)
        pen.rectangle([*to(cx - 5.6, cy - 5.6), *to(cx + 5.6, cy + 5.6)], fill=(120, 115, 110))
        for u, v in ((-5.6, -5.6), (5.6, -5.6), (5.6, 5.6), (-5.6, 5.6)):
            pen.ellipse([*to(cx + u - 1.5, cy + v - 1.5), *to(cx + u + 1.5, cy + v + 1.5)], fill=(90, 85, 80))
        for d in decor:
            pen.ellipse([*to(d[0] - 0.6, d[1] - 0.6), *to(d[0] + 0.6, d[1] + 0.6)], fill=(30, 80, 40))
        pen.text((6, 6), name, fill=(0, 0, 0))
        sheet.paste(tile, (i % 6 * 2 * R * K, i // 6 * 2 * R * K))
    sheet.resize((sheet.width // 2, sheet.height // 2), Image.LANCZOS).save(shots[0])
