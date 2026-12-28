"""Every building as a detailed model and a light one. Each function returns (detailed Shape, light Shape, options)."""
from studio import *


def gable(m, w, d, h, rise, *, seed=1, wall="plaster", roof="tile", frame=True, floors=2, chimney=True, base=0.7, jetty=0.0, dormers=0, over=0.55, back_door=False, hip=0.0, texels=1.0):
    """A house with its ridge along x, w wide and d deep."""
    s, l = Shape(seed), Shape(seed)
    X, Y = w / 2, d / 2
    split = h / floors
    J = jetty
    # walls, the upper floor standing out over the lower
    s.box("rubble", (0, 0, base / 2 - 1), (w + 0.25, d + 0.25, base + 2))
    s.box(wall, (0, 0, split / 2), (w, d, split))
    if floors > 1:
        s.box(wall, (0, 0, split + (h - split) / 2), (w + J, d + 2 * J, h - split))
        if J: 
            for i in range(int(w / 0.9) + 1): s.box("timber", (-X + 0.2 + i * (w - 0.4) / int(w / 0.9), 0, split - 0.12), (0.2, d + 2 * J + 0.3, 0.24))
    Yu, Xu = Y + J, X + J / 2
    for sx in (-1, 1): s.mesh(wall, [(sx * Xu, -Yu, h), (sx * Xu, Yu, h), (sx * Xu, 0, h + rise)], [(0, 1, 2)[::sx]])
    # frame, windows and doors on every side
    for side in range(4):
        turn = side * math.pi / 2
        wide = w if side % 2 == 0 else d
        out = (Y if side % 2 == 0 else X)
        for f in range(floors):
            z0, z1 = f * split, (f + 1) * split
            grow = (J if f and side % 2 == 0 else J / 2 if f else 0)
            ww = wide + (J if f and side % 2 == 0 else 2 * J if f else 0)
            s.at = Matrix.Rotation(turn, 4, "Z") @ Matrix.Translation((0, -(out + grow), 0))
            n = max(1, round(ww / 2.3))
            cell = ww / n
            for i in range(n):
                x = -ww / 2 + (i + 0.5) * cell
                if f == 0 and ((side == 0 and i == n // 2) or (side == 2 and back_door and i == 0)): door(s, x)
                elif s.r.random() < 0.88: window(s, x, z0 + split * 0.56, 0.75 + s.r.random() * 0.15, min(1.2, split * 0.42), s.r.random() < 0.55)
            if frame and (f or wall != "stone"):
                for i in range(n + 1): s.box("timber", (-ww / 2 + i * cell, -0.05, (z0 + z1) / 2), (0.21, 0.18, split))
                for z in (z0 + 0.12 + (base if f == 0 else 0), z1 - 0.1, z0 + split * 0.27 + (0.2 if f == 0 else 0)): s.box("timber", (0, -0.05, z), (ww, 0.17, 0.18))
                for i in range(n):
                    if s.r.random() < 0.6:
                        x0 = -ww / 2 + i * cell; k = s.r.choice((0, 1))
                        s.beam("timber", (x0 + cell * k, -0.05, z0 + 0.2), (x0 + cell * (1 - k), -0.05, z0 + split * 0.27), 0.14, 0.17, (0, 1, 0))
        if side % 2 == 1:
            s.at = Matrix.Rotation(turn, 4, "Z") @ Matrix.Translation((0, -Xu, 0))
            if frame:
                for k in (-0.55, 0, 0.55): s.box("timber", (k * Yu, -0.04, h + rise * (1 - abs(k)) / 2), (0.18, 0.15, rise * (1 - abs(k))))
                s.box("timber", (0, -0.04, h + rise * 0.36), (Yu * 1.25, 0.15, 0.17))
            if rise > 2: window(s, 0.45 if frame else 0, h + rise * 0.3, 0.6, 0.8, False)
    s.at = Matrix.Identity(4)
    # roof
    e = over; pitch = rise / Yu
    ex, ey, ez = Xu + 0.35, Yu + e, h - e * pitch
    hp = hip * d
    for sy in (-1, 1):
        q = [(-ex * sy * -1, sy * ey, ez), (ex * sy * -1, sy * ey, ez), ((ex - hp) * sy * -1, 0, h + rise), (-(ex - hp) * sy * -1, 0, h + rise)]
        if sy == 1: q = [(ex, ey, ez), (-ex, ey, ez), (-(ex - hp), 0, h + rise), (ex - hp, 0, h + rise)]
        else: q = [(-ex, -ey, ez), (ex, -ey, ez), (ex - hp, 0, h + rise), (-(ex - hp), 0, h + rise)]
        s.face("plank", *q); thatch(s, *q) if roof == "thatch" else tiles(s, roof, *q)
    if hp:
        for sx in (-1, 1):
            q = [(sx * ex, -ey * 1, ez), (sx * ex, ey, ez), (sx * (ex - hp), 0.02, h + rise), (sx * (ex - hp), -0.02, h + rise)]
            if sx < 0: q = [q[1], q[0], q[3], q[2]]
            s.face("plank", *q); thatch(s, *q) if roof == "thatch" else tiles(s, roof, *q)
    if roof == "thatch": s.beam("thatch", (-ex + hp, 0, h + rise + 0.4), (ex - hp, 0, h + rise + 0.4), 0.8, 0.5)
    else:
        n = int((2 * ex - 2 * hp) / 0.55)
        for i in range(n): s.box(roof, (-ex + hp + (i + 0.5) * (2 * ex - 2 * hp) / n, 0, h + rise + 0.2 + s.r.uniform(-0.03, 0.03)), (0.5, 0.5, 0.26), Matrix.Rotation(math.pi / 4, 3, "X"))
        if not hp:
            for sx in (-1, 1):
                for sy in (-1, 1): s.beam("timber", (sx * ex, sy * ey, ez - 0.05), (sx * ex, 0, h + rise - 0.02), 0.13, 0.34)
    # the light model
    l.box("x", (0, 0, split / 2 - 1), (w, d, split + 2))
    if floors > 1: l.box("x", (0, 0, split + (h - split) / 2), (w + J, d + 2 * J, h - split))
    thick = 0.55 if roof == "thatch" else 0.2
    if not hp:
        for sx in (-1, 1): l.face("x", *([(sx * Xu, -Yu, h), (sx * Xu, Yu, h), (sx * Xu, 0, h + rise)][::sx]))
    top = h + rise + thick
    eave = [(-ex, -ey, ez + thick * 0.4), (ex, -ey, ez + thick * 0.4), (ex, ey, ez + thick * 0.4), (-ex, ey, ez + thick * 0.4)]
    r0, r1 = (-(ex - hp), 0, top), (ex - hp, 0, top)
    l.mesh("x", eave + [r0, r1], [(0, 1, 5, 4), (2, 3, 4, 5)] + ([(1, 2, 5), (3, 0, 4)] if hp else []))
    l.face("x", *eave[::-1])
    # dormers and chimney
    for i in range(dormers):
        x = (i - (dormers - 1) / 2) * w / (dormers + 0.4)
        z = h + rise * 0.28; y = -(Yu * 0.62)
        s.box(wall, (x, y + 0.6, z + 0.5), (1.3, 1.9, 1.5)); s.at = Matrix.Translation((0, y - 0.35, 0)); window(s, x, z + 0.55, 0.7, 0.85, False); s.at = Matrix.Identity(4)
        for sx in (-1, 1):
            q = [(x + sx * 0.95, y - 0.6 * sx * -1 * -1, z + 1.05), (x + sx * 0.95, y + 1.8, z + 1.05), (x, y + 1.8, z + 2), (x, y - 0.6, z + 2)]
            q = [(x + 0.95, y - 0.6, z + 1.05), (x + 0.95, y + 1.9, z + 1.05), (x, y + 1.9, z + 2), (x, y - 0.6, z + 2)] if sx > 0 else [(x - 0.95, y + 1.9, z + 1.05), (x - 0.95, y - 0.6, z + 1.05), (x, y - 0.6, z + 2), (x, y + 1.9, z + 2)]
            tiles(s, roof if roof != "thatch" else "shingle", *q, w=0.45, h=0.5)
        s.mesh(wall, [(x - 0.65, y - 0.35, z + 1.25), (x + 0.65, y - 0.35, z + 1.25), (x, y - 0.35, z + 1.95)], [(0, 1, 2)])
        l.mesh("x", [(x - 0.65, y - 0.38, z - 0.2), (x + 0.65, y - 0.38, z - 0.2), (x + 0.65, y - 0.38, z + 1.25), (x, y - 0.38, z + 2.05), (x - 0.65, y - 0.38, z + 1.25), (x + 0.65, y + 1.9, z + 1.25), (x - 0.65, y + 1.9, z + 1.25)], [(0, 1, 2, 3, 4), (1, 5, 2), (0, 4, 6)])
        l.mesh("x", [(x - 0.95, y - 0.6, z + 1.1), (x, y - 0.6, z + 2.15), (x + 0.95, y - 0.6, z + 1.1), (x + 0.95, y + 1.9, z + 1.1), (x, y + 1.9, z + 2.15), (x - 0.95, y + 1.9, z + 1.1)], [(0, 1, 4, 5), (1, 2, 3, 4)])
    if chimney:
        x, y = w * 0.27, d * 0.1
        z = h + rise * 0.55
        s.box("rubble", (x, y, z + rise * 0.45), (1.0, 0.85, rise * 0.9 + 1.2)); zt = z + rise * 0.9 + 0.6
        s.box("stone", (x, y, zt), (1.25, 1.1, 0.22)); s.box("dark", (x, y, zt + 0.12), (0.6, 0.5, 0.05))
        for dx in (-0.25, 0.25): s.lathe("tile", (x + dx, y, zt + 0.1), [(0.17, 0), (0.14, 0.55)], 8)
        l.box("x", (x, y, z + rise * 0.45 + 0.1), (1.1, 0.95, rise * 0.9 + 1.4))
    return s, l, dict(texels=texels, cage=0.6)


def lamp_gable(w, d, h, floors, jetty=0.0):
    """Windows that light up at night, as [x, y, z, turn, width, height] with the front at -y."""
    out = []
    split = h / floors
    for f in range(floors):
        g = jetty if f else 0
        z = f * split + split * 0.56
        for sy, turn in ((-1, 0), (1, math.pi)):
            for x in ((-w * 0.28, w * 0.28) if w > 5 else (0,)): out.append([x, sy * (d / 2 + g + 0.22), z, turn, 0.8, min(1.2, split * 0.42)])
    return out


def church(m=None):
    s, l = Shape(7), Shape(7)
    # nave with buttresses, towards +y
    L, W, H, R = 17.0, 7.4, 6.4, 6.0
    cy = 5.0
    s.box("ashlar", (0, cy, H / 2 - 1), (W, L, H + 2)); s.box("stone", (0, cy, 0), (W + 0.5, L + 0.5, 1.2))
    for e in (-1, 1): s.mesh("ashlar", [(-W / 2, cy + e * L / 2, H), (W / 2, cy + e * L / 2, H), (0, cy + e * L / 2, H + R)], [(0, 1, 2) if e < 0 else (2, 1, 0)])
    k = 0.5 * R / (W / 2)
    for sx in (-1, 1):
        q = [(W / 2 + 0.5, cy - L / 2 - 0.3, H - k), (W / 2 + 0.5, cy + L / 2 + 0.3, H - k), (0, cy + L / 2 + 0.3, H + R), (0, cy - L / 2 - 0.3, H + R)]
        if sx < 0: q = [(-W / 2 - 0.5, cy + L / 2 + 0.3, H - k), (-W / 2 - 0.5, cy - L / 2 - 0.3, H - k), (0, cy - L / 2 - 0.3, H + R), (0, cy + L / 2 + 0.3, H + R)]
        s.face("plank", *q); tiles(s, "slate", *q)
        # aisles
        ax = sx * (W / 2 + 1.3)
        s.box("stone", (ax, cy + 0.6, 1.4), (2.6, L - 3, 4.8))
        q = [(sx * (W / 2 + 2.9), cy - L / 2 + 1.8, 3.7), (sx * (W / 2 + 2.9), cy + L / 2 - 0.6, 3.7), (sx * W / 2, cy + L / 2 - 0.6, 5.1), (sx * W / 2, cy - L / 2 + 1.8, 5.1)]
        if sx < 0: q = [q[1], q[0], q[3], q[2]]
        tiles(s, "slate", *q)
        for i in range(5):
            y = cy - L / 2 + 2.2 + i * 3.35
            s.box("ashlar", (sx * (W / 2 + 2.8), y, 1.6), (0.9, 0.8, 5)); s.box("slate", (sx * (W / 2 + 2.8), y, 4.2), (1.1, 1, 0.3))
            if i < 4:
                s.at = Matrix.Translation((sx * (W / 2 + 2.6), y + 1.7, 0)) @ Matrix.Rotation(sx * math.pi / 2, 4, "Z")
                window(s, 0, 2.1, 0.9, 2, False, frame="ashlar"); s.at = Matrix.Identity(4)
        l.box("x", (ax, cy + 0.6, 1.2), (2.6, L - 3, 5)); 
        l.face("x", *[(p[0], p[1], p[2] + 0.2) for p in q])
    l.box("x", (0, cy, H / 2 - 1), (W, L, H + 2))
    for e in (-1, 1): l.face("x", *([(-W / 2, cy + e * L / 2, H), (W / 2, cy + e * L / 2, H), (0, cy + e * L / 2, H + R)][::-e]))
    l.mesh("x", [(-W / 2 - 0.5, cy - L / 2 - 0.3, H - k + 0.15), (-W / 2 - 0.5, cy + L / 2 + 0.3, H - k + 0.15), (W / 2 + 0.5, cy + L / 2 + 0.3, H - k + 0.15), (W / 2 + 0.5, cy - L / 2 - 0.3, H - k + 0.15), (0, cy - L / 2 - 0.3, H + R + 0.2), (0, cy + L / 2 + 0.3, H + R + 0.2)], [(1, 0, 4, 5), (3, 2, 5, 4)])
    # tower in stages
    T, ty = 5.6, -5.6
    for z0, z1, w in ((-1, 7, T), (7, 13, T - 0.35), (13, 19, T - 0.7)):
        s.box("ashlar", (0, ty, (z0 + z1) / 2), (w, w, z1 - z0)); s.box("stone", (0, ty, z1), (w + 0.5, w + 0.5, 0.35))
        l.box("x", (0, ty, (z0 + z1) / 2), (w, w, z1 - z0))
        for sx in (-1, 1):
            for sy in (-1, 1): s.box("stone", (sx * w / 2, ty + sy * w / 2, (z0 + z1) / 2), (0.8, 0.8, z1 - z0))
    for a in range(4):
        s.at = Matrix.Translation((0, ty, 0)) @ Matrix.Rotation(a * math.pi / 2, 4, "Z") @ Matrix.Translation((0, -(T - 0.7) / 2, 0))
        for x in (-0.95, 0.95): s.box("dark", (x, -0.02, 16), (0.95, 0.2, 2.9)); [s.box("plank", (x, -0.1, 14.9 + i * 0.45), (0.9, 0.2, 0.1)) for i in range(6)]
        s.at = Matrix.Translation((0, ty, 0)) @ Matrix.Rotation(a * math.pi / 2, 4, "Z") @ Matrix.Translation((0, -(T - 0.35) / 2, 0)); window(s, 0, 10, 0.8, 1.9, False, frame="ashlar")
    s.at = Matrix.Translation((0, ty - T / 2, 0)); s.box("dark", (0, 0, 1.6), (1.9, 0.2, 3.2)); s.box("plank", (0, -0.08, 1.5), (1.7, 0.15, 3)); window(s, 0, 5, 1.6, 1.6, False, frame="ashlar"); s.at = Matrix.Identity(4)
    # spire
    n = 8; r = 3.1; top = 34.0
    ring = [(math.cos((i + 0.5) * math.tau / n) * r, ty + math.sin((i + 0.5) * math.tau / n) * r, 19.1) for i in range(n)]
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        tiles(s, "slate", a, b, (0.02, ty, top), (-0.02, ty, top), w=0.5, h=0.6); l.face("x", (a[0] * 1.05, ty + (a[1] - ty) * 1.05, a[2]), (b[0] * 1.05, ty + (b[1] - ty) * 1.05, b[2]), (0, ty, top + 0.4))
    s.box("gold", (0, ty, top + 1), (0.16, 0.16, 2)); s.box("gold", (0, ty, top + 1.3), (1, 0.16, 0.16)); l.box("x", (0, ty, top + 1.1), (0.3, 0.3, 2)); l.box("x", (0, ty, top + 1.3), (1, 0.25, 0.25))
    lamps = [[sx * (W / 2 + 2.9), cy - L / 2 + 3.9 + i * 3.35, 2.1, sx * math.pi / 2, 0.9, 2] for sx in (-1, 1) for i in range(4)]
    return s, l, dict(texels=0.8, cage=0.8, lamps=lamps)


def domed(m=None):
    """The great mosque: a lead dome over half domes, a porch and four minarets."""
    s, l = Shape(11), Shape(11)
    B = 17.0
    s.box("ashlar", (0, 0, 2.5), (B, B, 9)); s.box("stone", (0, 0, 7), (B + 0.8, B + 0.8, 0.5)); l.box("x", (0, 0, 2.6), (B, B, 9.2)); l.box("x", (0, 0, 7.1), (B + 0.6, B + 0.6, 0.6))
    s.box("ashlar", (0, 0, 9), (12.4, 12.4, 4)); s.box("stone", (0, 0, 11), (12.9, 12.9, 0.4)); l.box("x", (0, 0, 9.1), (12.4, 12.4, 4.1))
    hemi = lambda r, k=1.0, n=10: [(r * math.cos(i / n * math.pi / 2), r * k * math.sin(i / n * math.pi / 2)) for i in range(n + 1)]
    def dome(x, y, z, r, k=0.95, seg=24, low=12, a0=0.0, a1=math.tau):
        s.lathe("lead", (x, y, z), hemi(r, k), seg, a0, a1); l.lathe("x", (x, y, z), [(p + 0.05, q) for p, q in hemi(r, k, 5)], low, a0, a1)
        for i in range(seg): # seams of the lead sheets
            a = a0 + (a1 - a0) * i / seg
            pr = hemi(r + 0.05, k, 8)
            for (r0, h0), (r1, h1) in zip(pr[:-1], pr[1:]): s.beam("lead", (x + math.cos(a) * r0, y + math.sin(a) * r0, z + h0), (x + math.cos(a) * r1, y + math.sin(a) * r1, z + h1), 0.09, 0.12, (math.cos(a), math.sin(a), 0.3))
    for r, z0, z1 in ((5.7, 10.8, 13.4),): 
        s.lathe("ashlar", (0, 0, 0), [(r, z0), (r, z1), (r + 0.25, z1), (r + 0.25, z1 + 0.25), (r, z1 + 0.25)], 32); l.lathe("x", (0, 0, 0), [(r, z0), (r, z1 + 0.2)], 14)
        for i in range(20):
            s.at = Matrix.Rotation(i * math.tau / 20, 4, "Z") @ Matrix.Translation((0, -r, 0)); s.box("glass", (0, 0, 12.1), (0.7, 0.16, 1.5)); s.box("ashlar", (0.88, -0.1, 12.1), (0.4, 0.5, 2.5))
        s.at = Matrix.Identity(4)
    dome(0, 0, 13.5, 5.7, 0.92, 32, 16)
    for a in range(4):
        x, y = math.sin(a * math.pi / 2) * 6.1, -math.cos(a * math.pi / 2) * 6.1
        dome(x, y, 7.2, 3.7, 1.0, 20, 10)
    for sx in (-1, 1):
        for sy in (-1, 1): dome(sx * 6.8, sy * 6.8, 7.2, 1.55, 1.0, 14, 7)
    for z, r in ((18.75, 0.32), (19.35, 0.2)): s.lathe("gold", (0, 0, z), [(0.05, -r), (r, 0), (0.05, r)], 10)
    s.box("gold", (0, 0, 19.6), (0.12, 0.12, 1.4)); l.box("x", (0, 0, 19.4), (0.35, 0.35, 1.8))
    for a in range(4):
        s.at = Matrix.Rotation(a * math.pi / 2, 4, "Z") @ Matrix.Translation((0, -B / 2, 0))
        for x in (-6, -3, 0, 3, 6):
            if a or x: window(s, x, 2.0, 1.1, 2.1, False, frame="ashlar")
            window(s, x, 5.2, 0.9, 1.3, False, frame="ashlar")
    s.at = Matrix.Identity(4)
    # porch with small domes on columns
    for i in range(5):
        x = (i - 2) * 3.2; y = -B / 2 - 1.7
        dome(x, y, 5.0, 1.45, 0.85, 12, 6)
    s.box("ashlar", (0, -B / 2 - 1.7, 4.6), (16.4, 3.4, 0.9)); l.box("x", (0, -B / 2 - 1.7, 4.6), (16.4, 3.4, 0.9)); s.box("dark", (0, -B / 2, 1.6), (2.2, 0.3, 3.4))
    for i in range(6): s.lathe("ashlar", ((i - 2.5) * 3.2, -B / 2 - 3.1, -1), [(0.33, 0), (0.28, 4.8), (0.5, 5.3)], 10); l.lathe("x", ((i - 2.5) * 3.2, -B / 2 - 3.1, -1), [(0.32, 0), (0.32, 5.3)], 5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (B / 2 + 1.4), sy * (B / 2 + 1.4)
            prof = [(1.3, -1), (1.3, 5), (0.95, 6.5), (0.9, 17), (1.5, 17.8), (1.5, 18.9), (0.85, 18.9), (0.8, 24), (1.15, 24.6), (1.15, 25.4), (0.7, 25.4), (0.7, 27.5)]
            s.lathe("ashlar", (x, y, 0), prof, 16); s.lathe("lead", (x, y, 0), [(0.95, 27.5), (0.55, 30), (0.04, 34)], 14); s.lathe("gold", (x, y, 34.3), [(0.04, -0.5), (0.18, 0), (0.03, 0.9)], 8)
            l.lathe("x", (x, y, 0), [(1.3, -1), (1.3, 5), (0.95, 6.5), (0.9, 17), (1.5, 17.9), (1.5, 18.9), (0.85, 18.95), (0.8, 24), (1.15, 25), (0.95, 27.5), (0.04, 34.6)], 7)
    lamps = [[(i - 2) * 3, -B / 2 - 0.25, 5.2, 0, 0.9, 1.3] for i in range(5)] + [[sx * (B / 2 + 0.25), (i - 2) * 3, z, sx * math.pi / 2, 0.9, 1.4] for sx in (-1, 1) for i in range(5) for z in (2, 5.2)]
    return s, l, dict(texels=0.7, cage=0.7, lamps=lamps)


def merlons(s, x0, x1, y, z, m="stone", t=0.7):
    n = max(1, round((x1 - x0) / 1.7))
    for i in range(n): s.box(m, (x0 + (i + 0.5) * (x1 - x0) / n, y, z + 0.55), ((x1 - x0) / n * 0.56, t, 1.1))


def wall(long=12.0):
    """A stretch of town wall along x; the outside is -y."""
    s, l = Shape(13), Shape(13)
    s.box("stone", (0, 0, 0), (long + 0.2, 2.6, 13)); s.box("rubble", (0, 0, -3), (long + 0.2, 3.1, 7.4)); s.box("ashlar", (0, -0.1, 6.5), (long + 0.2, 3.1, 0.35))
    s.box("stone", (0, -1.2, 7.1), (long + 0.2, 0.7, 1.0)); merlons(s, -long / 2, long / 2, -1.2, 7.6)
    for i in range(int(long / 1.2)): s.box("stone", (-long / 2 + 0.6 + i * 1.2, -1.45, 6.1), (0.4, 0.5, 0.6))
    for x in (-long / 3, 0, long / 3): s.box("dark", (x, -1.3, 4), (0.22, 0.12, 1.4))
    l.box("x", (0, 0, 0), (long + 0.2, 2.7, 13.2)); l.box("x", (0, -1.2, 7.1), (long + 0.2, 0.75, 1.1))
    n = max(1, round(long / 1.7))
    for i in range(n): l.box("x", (-long / 2 + (i + 0.5) * long / n, -1.2, 8.15), (long / n * 0.56, 0.7, 1.1))
    return s, l, dict(texels=0.8, cage=0.5)


def tower(round_=True, roof=True):
    s, l = Shape(17), Shape(17)
    r = 3.0
    if round_:
        s.lathe("stone", (0, 0, 0), [(r + 0.5, -7), (r + 0.15, 0.5), (r, 9.5), (r + 0.5, 10.2), (r + 0.5, 11.3)], 28); l.lathe("x", (0, 0, 0), [(r + 0.5, -7), (r + 0.1, 0.5), (r, 9.5), (r + 0.5, 10.2), (r + 0.5, 11.3)], 10)
        for i in range(12):
            a = i * math.tau / 12
            s.at = Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((0, -r - 0.15, 0)); s.box("stone", (0, 0, 11.9), (0.95, 0.7, 1.2))
            if i % 3 == 0: s.box("dark", (0, 0, 5), (0.25, 0.4, 1.7)); s.box("dark", (0, 0, 8.4), (0.25, 0.4, 1.2))
        s.at = Matrix.Identity(4)
        if roof:
            n = 12; q = [(math.cos(i * math.tau / n) * (r + 0.9), math.sin(i * math.tau / n) * (r + 0.9), 11.6) for i in range(n)]
            for i in range(n): tiles(s, "tile", q[i], q[(i + 1) % n], (0.02, 0, 17.6), (-0.02, 0, 17.6), w=0.5, h=0.6)
            l.lathe("x", (0, 0, 0), [(r + 0.95, 11.55), (0.02, 17.9)], 10)
    return s, l, dict(texels=0.8, cage=0.7)


def gate():
    s, l = Shape(19), Shape(19)
    for sx in (-1, 1):
        x = sx * 4.4
        s.box("ashlar", (x, 0, 2.5), (4, 5, 19)); s.box("stone", (x, 0, 12), (4.7, 5.7, 0.5)); l.box("x", (x, 0, 2.5), (4.05, 5.05, 19)); l.box("x", (x, 0, 12.1), (4.7, 5.7, 0.7))
        for a in range(4):
            s.at = Matrix.Translation((x, 0, 0)) @ Matrix.Rotation(a * math.pi / 2, 4, "Z"); w = 4.7 if a % 2 == 0 else 5.7; o = 2.6 if a % 2 == 0 else 2.1; merlons(s, -w / 2, w / 2, -o, 12.2)
            s.box("dark", (0, -(2.5 if a % 2 == 0 else 2.02), 8.6), (0.3, 0.12, 1.7)); s.box("dark", (0, -(2.5 if a % 2 == 0 else 2.02), 4), (0.3, 0.12, 1.7))
        s.at = Matrix.Identity(4)
        q = [(x - 2, -2.5, 12.6), (x + 2, -2.5, 12.6), (x + 2, 2.5, 12.6), (x - 2, 2.5, 12.6)]
        for i in range(4): tiles(s, "slate", q[i], q[(i + 1) % 4], (x + 0.02, 0, 17), (x - 0.02, 0, 17)); l.face("x", tuple(V(q[i]) + V((0, 0, 0.15))), tuple(V(q[(i + 1) % 4]) + V((0, 0, 0.15))), (x, 0, 17.3))
    s.box("ashlar", (0, 0, 7.8), (5, 4, 4)); l.box("x", (0, 0, 7.8), (5, 4.05, 4)); s.box("dark", (0, 0, 3), (4.8, 3, 6))
    for sy in (-1, 1):
        s.box("dark", (0, sy * 1.4, 2.6), (3.6, 0.3, 6.5)); merlons(s, -2.4, 2.4, sy * 1.8, 9.8)
        for i in range(6): s.box("iron", (-1.7 + i * 0.68, sy * 1.65, 4.6), (0.12, 0.12, 2.6))
        for i in range(9): a = i / 8 * math.pi; s.box("ashlar", (math.cos(a) * 2, sy * 2, 3.6 + math.sin(a) * 2.1), (0.8, 0.3, 0.6), Matrix.Rotation(-(a - math.pi / 2), 3, "Y"))
    l.box("x", (0, 0, 3), (4.9, 3.1, 6.2))
    return s, l, dict(texels=0.8, cage=0.6, lamps=[[sx * 4.4, sy * 2.6, 8.6, 0 if sy < 0 else math.pi, 0.4, 1.7] for sx in (-1, 1) for sy in (-1, 1)])


def keep():
    s, l = Shape(23), Shape(23)
    s.box("stone", (0, 0, 7), (13, 11, 20)); s.box("rubble", (0, 0, -0.5), (13.7, 11.7, 4)); s.box("ashlar", (0, 0, 17), (14, 12, 0.6)); l.box("x", (0, 0, 7), (13.05, 11.05, 20)); l.box("x", (0, 0, 17), (14, 12, 0.7))
    for a in range(4):
        w, o = ((14, 6) if a % 2 == 0 else (12, 7)); s.at = l.at = Matrix.Rotation(a * math.pi / 2, 4, "Z"); merlons(s, -w / 2, w / 2, -o + 0.4, 17.3); merlons(l, -w / 2, w / 2, -o + 0.4, 17.3, "x")
        s.at = s.at @ Matrix.Translation((0, -(5.5 if a % 2 == 0 else 6.5), 0))
        for x in (-3.4, 0, 3.4):
            for z in (6.5, 11.5): window(s, x, z, 0.8, 1.7, False, frame="ashlar")
    s.at = l.at = Matrix.Identity(4)
    q = [(-5.6, -4.6, 17.4), (5.6, -4.6, 17.4), (5.6, 4.6, 17.4), (-5.6, 4.6, 17.4)]; r0, r1 = (-2, 0, 22), (2, 0, 22)
    tiles(s, "slate", q[0], q[1], r1, r0); tiles(s, "slate", q[2], q[3], r0, r1); tiles(s, "slate", q[1], q[2], r1, r1); tiles(s, "slate", q[3], q[0], r0, r0)
    up = lambda p: (p[0], p[1], p[2] + 0.2); Q = list(map(up, q)); R0, R1 = up(r0), up(r1); l.face("x", Q[0], Q[1], R1, R0); l.face("x", Q[2], Q[3], R0, R1); l.face("x", Q[1], Q[2], R1); l.face("x", Q[3], Q[0], R0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = (sx * 6.6, sy * 5.6, 0); s.lathe("stone", c, [(2.3, -4), (2, 0), (1.95, 19), (2.4, 19.6), (2.4, 21)], 20); l.lathe("x", c, [(2.3, -4), (2, 0), (1.95, 19), (2.4, 19.7), (2.4, 21)], 8)
            n = 10; p = [(c[0] + math.cos(i * math.tau / n) * 2.8, c[1] + math.sin(i * math.tau / n) * 2.8, 21) for i in range(n)]
            for i in range(n): tiles(s, "slate", p[i], p[(i + 1) % n], (c[0] + 0.02, c[1], 27), (c[0] - 0.02, c[1], 27), w=0.5, h=0.6)
            l.lathe("x", c, [(2.85, 21), (0.02, 27.4)], 8)
    return s, l, dict(texels=0.75, cage=0.6, lamps=[[x, sy * 5.75, z, 0 if sy < 0 else math.pi, 0.8, 1.7] for x in (-3.4, 0, 3.4) for z in (6.5, 11.5) for sy in (-1, 1)])


def stall(cloth):
    s, l = Shape(29), Shape(29)
    for x in (-1.5, 1.5):
        for y in (-1, 1): s.box("timber", (x, y, 1.1), (0.14, 0.14, 2.6)); 
    s.box("plank", (0, -0.6, 0.9), (3.2, 1, 0.12)); s.box("plank", (0, -1.05, 0.4), (3.2, 0.06, 1))
    for i in range(9): s.lathe(s.r.choice(("ochre", "red", "hay", "cloth")), (-1.35 + i * 0.34, -0.6 + s.r.uniform(-0.25, 0.25), 0.95), [(0.16, 0), (0.2, 0.12), (0.03, 0.27)], 7)
    k = 10
    for i in range(k):
        x0, x1 = -1.9 + i * 3.8 / k, -1.9 + (i + 1) * 3.8 / k; c = cloth if i % 2 else "cloth"
        for sy in (-1, 1): s.face(c, *([(x0, sy * 1.5, 1.95), (x1, sy * 1.5, 1.95), (x1, 0, 2.75), (x0, 0, 2.75)][::-sy]))
    l.mesh("x", [(-1.9, -1.5, 1.95), (1.9, -1.5, 1.95), (1.9, 0, 2.8), (-1.9, 0, 2.8), (1.9, 1.5, 1.95), (-1.9, 1.5, 1.95)], [(0, 1, 2, 3), (3, 2, 4, 5)]); l.box("x", (0, -0.6, 0.45), (3.2, 1.05, 1.1))
    return s, l, dict(cage=0.4)


def well():
    s, l = Shape(31), Shape(31)
    s.lathe("ashlar", (0, 0, 0), [(1.5, -0.5), (1.5, 0.3), (1.2, 0.3), (1.1, 1.1), (0.8, 1.1), (0.8, 0.4), (0.01, 0.4)], 16); l.lathe("x", (0, 0, 0), [(1.5, -0.5), (1.5, 0.3), (1.15, 1.1), (0.02, 1.1)], 8)
    for x in (-1, 1): s.box("timber", (x, 0, 1.6), (0.16, 0.16, 2.6))
    for sy in (-1, 1): q = [(-1.4, -1, 2.6), (1.4, -1, 2.6), (1.4, 0, 3.4), (-1.4, 0, 3.4)] if sy < 0 else [(1.4, 1, 2.6), (-1.4, 1, 2.6), (-1.4, 0, 3.4), (1.4, 0, 3.4)]; tiles(s, "shingle", *q, w=0.4, h=0.4); l.face("x", *[(a, b, c + 0.15) for a, b, c in q])
    return s, l, dict(cage=0.4)


def hall():
    """The town hall: arcades below, a clock turret above."""
    s, l, o = gable(None, 13, 7.5, 7.5, 5.2, seed=37, wall="plaster3", roof="slate", floors=2, dormers=3, jetty=0.35, chimney=True)
    s.at = Matrix.Identity(4)
    s.box("plaster3", (0, 0, 13.4), (2.6, 2.6, 4)); l.box("x", (0, 0, 13.4), (2.65, 2.65, 4.2))
    for a in range(4): s.at = Matrix.Rotation(a * math.pi / 2, 4, "Z") @ Matrix.Translation((0, -1.3, 0)); s.box("ochre", (0, -0.02, 14.3), (1.3, 0.1, 1.3)); s.box("dark", (0, -0.1, 14.5), (0.1, 0.1, 0.6)); [s.box("timber", (x, -0.03, 13.4), (0.2, 0.16, 4)) for x in (-1.25, 1.25)]
    s.at = Matrix.Identity(4)
    n = 8; q = [(math.cos((i + 0.5) * math.tau / n) * 2.05, math.sin((i + 0.5) * math.tau / n) * 2.05, 15.4) for i in range(n)]
    s.lathe("copper", (0, 0, 0), [(2.1, 15.3), (1.8, 16.6), (0.7, 17.8), (0.6, 19), (0.05, 21.5)], 16); l.lathe("x", (0, 0, 0), [(2.15, 15.3), (1.85, 16.6), (0.75, 17.8), (0.65, 19), (0.05, 21.8)], 8)
    o["lamps"] = lamp_gable(13, 7.5, 7.5, 2, 0.35)
    return s, l, o


def mill():
    s, l = Shape(41), Shape(41)
    s.lathe("rubble", (0, 0, 0), [(4.2, -4), (3.9, 1)], 24); s.lathe("plaster5", (0, 0, 0), [(3.85, 1), (2.75, 10.5)], 24); l.lathe("x", (0, 0, 0), [(4.2, -4), (3.9, 1), (2.78, 10.5)], 12)
    s.lathe("plank", (0, 0, 4), [(3.6, 0), (4.9, 0), (4.9, 0.15), (3.5, 0.15)], 24); l.lathe("x", (0, 0, 4.1), [(4.9, 0), (3.4, 0.1)], 12)
    for i in range(16): a = i * math.tau / 16; s.box("timber", (math.cos(a) * 4.8, math.sin(a) * 4.8, 4.5), (0.12, 0.12, 0.9)); s.beam("timber", (math.cos(a) * 3.7, math.sin(a) * 3.7, 2.4), (math.cos(a) * 4.7, math.sin(a) * 4.7, 4), 0.14)
    s.lathe("shingle", (0, 0, 0), [(3.2, 10.4), (3.1, 11.4), (2.6, 13), (1.5, 14.2), (0.05, 14.7)], 20); l.lathe("x", (0, 0, 0), [(3.2, 10.4), (3.1, 11.4), (2.6, 13), (1.5, 14.2), (0.05, 14.8)], 10)
    s.beam("timber", (0, 1, 12), (0, -4.3, 12), 0.6); l.beam("x", (0, 1, 12), (0, -4.3, 12), 0.62)
    for a in range(3): s.at = Matrix.Rotation(a * 2.1, 4, "Z") @ Matrix.Translation((0, -3.35, 0)); window(s, 0, 7, 0.7, 1, False)
    s.at = Matrix.Translation((0, -3.95, 0)); door(s, 0, 1.2, 2.2); s.at = Matrix.Identity(4)
    return s, l, dict(cage=0.7, lamps=[[0, -3.6, 7, 0, 0.7, 1]])


def sails():
    s, l = Shape(43), Shape(43)
    for i in range(4):
        s.at = l.at = Matrix.Rotation(i * math.pi / 2, 4, "Y")
        s.box("timber", (0, 0, 5.5), (0.26, 0.26, 11)); s.box("timber", (1.75, -0.1, 6.4), (0.09, 0.09, 8.4))
        for k in range(14): s.box("timber", (0.9, -0.1, 2.4 + k * 0.62), (1.8, 0.08, 0.08))
        s.box("sail", (0.95, -0.02, 6.6), (1.5, 0.04, 7.8)); l.box("x", (0.9, -0.05, 6.5), (1.95, 0.12, 8.7)); l.box("x", (0, 0, 5.4), (0.3, 0.3, 11))
    s.at = l.at = Matrix.Identity(4)
    s.box("iron", (0, -0.1, 0), (0.8, 0.7, 0.8)); l.box("x", (0, -0.1, 0), (0.85, 0.75, 0.85))
    return s, l, dict(cage=0.35)


def waterwheel():
    s, l = Shape(47), Shape(47); n = 16; r = 3.1
    for i in range(n):
        a, b = i * math.tau / n, (i + 1) * math.tau / n
        for y in (-0.7, 0.7): s.beam("timber", (math.cos(a) * r, y, math.sin(a) * r), (math.cos(b) * r, y, math.sin(b) * r), 0.2, 0.36, (0, 1, 0)); i % 2 or s.beam("timber", (0, y, 0), (math.cos(a) * r, y, math.sin(a) * r), 0.16)
        s.beam("plank", (math.cos(a) * 2.5, 0, math.sin(a) * 2.5), (math.cos(a) * 3.5, 0, math.sin(a) * 3.5), 1.4, 0.1, (-math.sin(a), 0, math.cos(a)))
        l.beam("x", (math.cos(a) * 2.4, 0, math.sin(a) * 2.4), (math.cos(a) * 3.5, 0, math.sin(a) * 3.5), 1.5, 0.3, (-math.sin(a), 0, math.cos(a)))
        if i % 4 == 0: l.beam("x", (0, 0, 0), (math.cos(a) * 3, 0, math.sin(a) * 3), 1.5, 0.2, (-math.sin(a), 0, math.cos(a)))
    s.beam("timber", (0, -1.4, 0), (0, 1.4, 0), 0.4)
    return s, l, dict(cage=0.4)


def stack():
    s, l = Shape(53), Shape(53)
    s.lathe("hay", (0, 0, 0), [(1.6, -0.5), (1.8, 1.2), (1.5, 2.3), (0.8, 3.2), (0.04, 3.8)], 18); l.lathe("x", (0, 0, 0), [(1.65, -0.5), (1.85, 1.2), (1.55, 2.3), (0.85, 3.2), (0.04, 3.9)], 8)
    return s, l, dict(cage=0.4)


SIDE = 12.0


def patch(m):
    """A square of bare surface in the plane of x and z, to clothe models built by the game itself."""
    def make():
        s, l = Shape(61), Shape(61); a = SIDE / 2
        q = [(-a, 0, -a), (a, 0, -a), (a, 0, a), (-a, 0, a)]
        l.face("x", *q)
        if m in ("tile", "slate", "shingle"): s.face("dark", *q); tiles(s, m, *q)
        elif m == "plank":
            s.face("dark", *[(x, 0.05, z) for x, _, z in q])
            for i in range(16):
                x = -a + (i + 0.5) * SIDE / 16; cut = s.r.uniform(-a * 0.7, a * 0.7)
                for z0, z1 in ((-a, cut), (cut, a)): s.box("plank", (x, s.r.uniform(-0.03, 0.03), (z0 + z1) / 2), (SIDE / 16 - 0.05, 0.12, z1 - z0 - 0.05))
        elif m == "cobble":
            s.face("earth", *q); n = 20
            for i in range(n):
                for k in range(n):
                    x, z = (-a + (i + 0.5 + 0.5 * (k % 2) - 0.25) * SIDE / n + s.r.uniform(-0.06, 0.06), -a + (k + 0.5) * SIDE / n + s.r.uniform(-0.05, 0.05))
                    w, h = s.r.uniform(0.44, 0.57), s.r.uniform(0.42, 0.54)
                    out = [(x + math.cos(t * math.tau / 8) * w / 2, 0, z + math.sin(t * math.tau / 8) * h / 2) for t in range(8)]
                    top = [(x + (p - x) * 0.6, -0.13, z + (r - z) * 0.6) for p, _, r in out]
                    s.mesh(s.r.choice(("stone", "cobble", "cobble")), out + top, [(t, (t + 1) % 8, 8 + (t + 1) % 8, 8 + t) for t in range(8)] + [tuple(range(8, 16))])
        else: s.face(m, *q)
        return s, l, dict(cage=0.35, patch=True)
    return make


def _g(w, d, h, r, **k):
    f, j = k.get("floors", 2), k.get("jetty", 0.0)
    def make():
        s, l, o = gable(None, w, d, h, r, **k); o["lamps"] = lamp_gable(w, d, h, f, j); return s, l, o
    return make


KIT = {
    # town houses
    "house0": _g(7, 5.6, 5.8, 3.9, seed=1, wall="plaster", jetty=0.35, dormers=1),
    "house1": _g(5.4, 6.6, 6.4, 4.4, seed=2, wall="plaster2", jetty=0.4),
    "house2": _g(9, 5.8, 5.6, 3.8, seed=3, wall="plaster3", dormers=2, jetty=0.25),
    "house3": _g(6.4, 5.4, 7.8, 3.6, seed=4, wall="plaster4", floors=3, jetty=0.3),
    "house4": _g(8, 6, 5.6, 3.7, seed=5, wall="stone", roof="slate", frame=False),
    "house5": _g(7.4, 5.8, 5.4, 3.5, seed=6, wall="plaster5", roof="tile", frame=False, hip=0.32),
    "house6": _g(5, 5.4, 5.6, 4.2, seed=8, wall="plaster", roof="slate", jetty=0.35),
    "house7": _g(11, 6, 5.8, 4, seed=9, wall="plaster2", dormers=3, jetty=0.3),
    "house8": _g(6.6, 5.2, 3.1, 3.3, seed=10, wall="plaster3", floors=1, roof="tile"),
    "house9": _g(8.4, 6.2, 8, 3.8, seed=12, wall="plaster5", floors=3, frame=False, roof="tile", dormers=2),
    # country
    "cottage0": _g(7.6, 5.4, 2.9, 3.9, seed=21, wall="plaster3", floors=1, roof="thatch", over=0.8, hip=0.2),
    "cottage1": _g(6, 5, 2.8, 3.6, seed=22, wall="plaster", floors=1, roof="thatch", over=0.75),
    "cottage2": _g(9, 5.6, 3, 4, seed=23, wall="rubble", frame=False, floors=1, roof="thatch", over=0.8),
    "barn": _g(11, 7, 3.9, 4.8, seed=24, wall="plank", floors=1, roof="shingle", chimney=False),
    "inn": _g(11.5, 6.6, 6, 4.3, seed=25, wall="plaster5", dormers=3, jetty=0.45),
    "store": _g(15, 7.6, 7.2, 4.8, seed=26, wall="stone", frame=False, dormers=3, roof="tile", chimney=False),
    "church": church, "domed": domed, "hall": hall, "keep": keep, "gate": gate, "wall": wall, "tower": tower, "well": well, "stack": stack,
    "stall0": lambda: stall("red"), "stall1": lambda: stall("blue"), "stall2": lambda: stall("ochre"),
    "mill": mill, "sails": sails, "wheel": waterwheel,
    **{f"patch-{m}": patch(m) for m in ("stone", "ashlar", "rubble", "plank", "timber", "plaster3", "earth", "cobble", "turf", "sail", "cloth", "tile", "slate", "thatch", "hay", "iron", "hide")},
}
