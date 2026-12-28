"""Replace the stair-stepped province grid with smoothed outlines (fills and borders share the same points)."""
import json, sys, collections, math
import numpy as np
gd, npy = sys.argv[1], sys.argv[2]
d = json.load(open(gd)); prov = np.load(npy); G = 2
H, W = prov.shape
adj = collections.defaultdict(dict)  # corner -> {corner: pair}
def edge(a, b, p, q):
    k = (int(min(p, q)), int(max(p, q))); adj[a][b] = k; adj[b][a] = k
for y in range(H):
    for x in np.nonzero(prov[y, 1:] != prov[y, :-1])[0] + 1:
        edge((x, y), (x, y + 1), prov[y, x - 1], prov[y, x])
for y in range(1, H):
    for x in np.nonzero(prov[y] != prov[y - 1])[0]:
        edge((x, y), (x + 1, y), prov[y - 1, x], prov[y, x])
adj = {(int(a[0]), int(a[1])): {(int(b[0]), int(b[1])): k for b, k in n.items()} for a, n in adj.items()}
pos = {c: (float(c[0]), float(c[1])) for c in adj}
fixed = {c for c, n in adj.items() if len(n) != 2 or c[0] in (0, W) or c[1] in (0, H)}
for _ in range(6):
    new = {}
    for c, n in adj.items():
        if c in fixed: continue
        a, b = n; p = pos[c]
        nx = p[0] * .5 + (pos[a][0] + pos[b][0]) * .25; ny = p[1] * .5 + (pos[a][1] + pos[b][1]) * .25
        dx, dy = nx - c[0], ny - c[1]; L = math.hypot(dx, dy)
        if L > .8: nx, ny = c[0] + dx * .8 / L, c[1] + dy * .8 / L
        new[c] = (nx, ny)
    pos.update(new)
# borders as polylines between junctions
lines = collections.defaultdict(list); used = set()
def walk(a, b):
    k = adj[a][b]; chain = [a, b]; used.add(frozenset((a, b)))
    while chain[-1] not in fixed:
        nxt = [n for n in adj[chain[-1]] if frozenset((chain[-1], n)) not in used]
        if not nxt: break
        used.add(frozenset((chain[-1], nxt[0]))); chain.append(nxt[0])
    lines[k].append(chain)
for only_fixed in (True, False):
    for a in adj:
        if only_fixed and a not in fixed: continue
        for b in adj[a]:
            if frozenset((a, b)) not in used: walk(a, b)
d["borders"] = []
for (a, b), chains in sorted(lines.items()):
    out = []
    for ch in chains:
        keep = ch[::2] if len(ch) > 3 else ch
        if keep[-1] != ch[-1]: keep = keep + [ch[-1]]
        out.append([[round(pos[c][0] * G, 2), round(pos[c][1] * G, 2)] for c in keep])
    d["borders"].append(dict(a=a, b=b, lines=out))
# fills: merged rectangles inside, individually warped cells along the edges
onb = np.zeros((H + 1, W + 1), bool)
for c in adj: onb[c[1], c[0]] = True
warp = (onb[:-1, :-1] | onb[1:, :-1] | onb[:-1, 1:] | onb[1:, 1:]) & (prov >= 0)
P = len(d["provinces"]); meshes = [dict(v=[], q=[]) for _ in range(P)]; idx = [dict() for _ in range(P)]
def vert(p, c):
    if c not in idx[p]:
        idx[p][c] = len(meshes[p]["v"]) // 2
        q = pos.get(c, c); meshes[p]["v"] += [round(q[0] * G, 2), round(q[1] * G, 2)]
    return idx[p][c]
done = warp | (prov < 0)
for y in range(H):
    for x in range(W):
        p = int(prov[y, x])
        if warp[y, x]: x2, y2 = x + 1, y + 1
        elif done[y, x]: continue
        else:
            x2 = x + 1
            while x2 < W and prov[y, x2] == p and not done[y, x2]: x2 += 1
            y2 = y + 1
            while y2 < H and (prov[y2, x:x2] == p).all() and not done[y2, x:x2].any(): y2 += 1
            done[y:y2, x:x2] = True
        meshes[p]["q"].append([vert(p, (x, y)), vert(p, (x2, y)), vert(p, (x2, y2)), vert(p, (x, y2))])
d["meshes"] = meshes; d.pop("rects", None)
json.dump(d, open(sys.argv[3], "w"), ensure_ascii=False)
print("quads", sum(len(m["q"]) for m in meshes), "border segments", sum(len(l) - 1 for b in d["borders"] for l in b["lines"]))
