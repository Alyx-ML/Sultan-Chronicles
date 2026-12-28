"""Boulders, ledges and sea stacks, in units of the game. See folk.py for what each function returns."""
from studio import *
from mathutils import noise as N
import bmesh


def rock(seed, size, faces, cuts=11, rough=0.10, flat=None):
    r = random.Random(seed); off = V((seed * 7.3, seed * 3.1, 0))
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1)
    planes = [(V((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0.1, .8))).normalized(), r.uniform(.56, .86)) for _ in range(cuts)]
    if flat: planes.append((V((r.uniform(-.15, .15), r.uniform(-.15, .15), 1)).normalized(), flat))
    pts = []
    for v in bm.verts:
        p = v.co.copy(); p *= 1 + .30 * N.noise(p * 1.2 + off)
        for n, d in planes:
            over = p.dot(n) - d
            if over > 0: p -= n * over * .93
        q = V((p.x * size[0], p.y * size[1], p.z * size[2])); m = max(size)
        d = v.co.normalized()
        # beds of stone that weather back by turns, cracks and grit
        bed = abs(((q.z / 3.1 + N.noise(q / 14 + off) * 1.1) % 1) - .5) * 2
        crack = max(0, .16 - abs(N.noise(q / 6.5 + off))) / .16
        q += d * m * (rough * (N.fractal(q / 5.5 + off, .9, 2.1, 6) * .55) - .035 * (1 - bed) ** 3 - .055 * crack)
        pts.append(q)
    s, body = Shape(1), Shape(1)
    fs = [tuple(v.index for v in f.verts) for f in bm.faces]
    for t in (s, body): t.mesh("rock", pts, fs)
    bm.free()
    return s, Shape(1), dict(faces=faces, voxel=max(size) / 17, body=body, cage=max(size) * .10)


ROCKS = {"boulder0": lambda: rock(1, (9, 8, 6.5), 190), "boulder1": lambda: rock(2, (10, 7, 7.5), 190), "boulder2": lambda: rock(3, (7.5, 8, 5), 170), "ledge0": lambda: rock(4, (27, 13, 15), 420, 13, .06, .55), "ledge1": lambda: rock(5, (24, 15, 13), 420, 15, .06, .6), "ledge2": lambda: rock(6, (30, 12, 17), 420, 14, .06, .5)}
