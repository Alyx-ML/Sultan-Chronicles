"""Soldiers, country people and beasts of the 1600s, in metres; they look towards -y. Each function returns (detailed, thin light parts, options)."""
from studio import *
from buildings import patch


def figure(faces, voxel=0.028, **more):
    s, body, thin = Shape(3), Shape(3), Shape(3)
    return s, body, thin, dict(faces=faces, voxel=voxel, body=body, cage=more.get("cage", 0.05), texels=more.get("texels", 1.0))


class Pair:
    """Draws every rounded part twice: into the detailed figure and into the lump its light skin is made from."""
    def __init__(self, *shapes): self.shapes = shapes
    def __getattr__(self, name): return lambda *a, **k: [getattr(s, name)(*a, **k) for s in self.shapes]
    def lathe(self, m, c, prof, n=16):
        """Always closed and turned outwards, whichever way the profile was written."""
        if prof[0][1] > prof[-1][1]: prof = prof[::-1]
        for s in self.shapes: s.lathe(m, c, [(0.002, prof[0][1])] + list(prof) + [(0.002, prof[-1][1])], n)


def legs(b, hose, boots, stride=0.13, breeches=None):
    for sx in (-1, 1):
        foot = V((sx * 0.12, -sx * stride, 0.06)); knee = V((sx * 0.12, -sx * stride * 0.45 - 0.03, 0.47)); hip = V((sx * 0.095, 0, 0.88))
        b.limb(hose, knee, foot + V((0, 0.01, 0.08)), 0.062, 0.045)
        b.limb(hose, hip, knee, 0.09, 0.066)
        if breeches:  # full to the knee, tied with a ribbon
            b.ball(breeches, hip.lerp(knee, 0.45), (0.125, 0.13, 0.25)); b.limb("linen", knee + V((0, 0, 0.03)), knee + V((0, 0, 0.0)), 0.078, 0.075)
        b.limb(boots, foot + V((0, 0.03, 0.26)), foot + V((0, 0.02, 0.02)), 0.066, 0.055)
        b.limb(boots, foot + V((0, 0.03, -0.01)), foot + V((0, -0.14, -0.02)), 0.05, 0.04)


def arm(b, sx, sleeve, elbow, hand, cuff="linen", glove="skin"):
    sh = V((sx * 0.215, 0, 1.42)); elbow, hand = V(elbow), V(hand)
    b.ball(sleeve, sh, (0.085, 0.09, 0.09)); b.limb(sleeve, sh, elbow, 0.074, 0.062); b.limb(sleeve, elbow, hand.lerp(elbow, 0.18), 0.062, 0.05)
    b.limb(cuff, hand.lerp(elbow, 0.2), hand.lerp(elbow, 0.1), 0.058, 0.054); b.ball(glove, hand, 0.05)


def head(b, beard=True):
    b.limb("skin", (0, 0, 1.48), (0, -0.01, 1.58), 0.058, 0.055); b.ball("skin", (0, -0.015, 1.68), (0.082, 0.098, 0.115))
    b.ball("skin", (0, -0.115, 1.665), (0.018, 0.025, 0.028)); b.ball("hair", (0, 0.035, 1.69), (0.094, 0.09, 0.115)); b.ball("hair", (0, 0.05, 1.59), (0.09, 0.06, 0.08))
    if beard: b.ball("hair", (0, -0.085, 1.595), (0.045, 0.035, 0.05)); b.ball("hair", (0, -0.11, 1.635), (0.05, 0.015, 0.012))


def torso(b, coat, belt="leather"):
    b.ball(coat, (0, 0, 1.24), (0.205, 0.14, 0.27)); b.ball(coat, (0, 0, 1.40), (0.225, 0.12, 0.12)); b.lathe(coat, (0, 0, 0), [(0.17, 1.08), (0.20, 0.98), (0.245, 0.80), (0.235, 0.79), (0.15, 0.95)], 14)
    b.lathe(belt, (0, 0, 0), [(0.178, 1.06), (0.192, 1.05), (0.192, 1.0), (0.18, 0.99)], 14); b.lathe("linen", (0, 0, 0), [(0.06, 1.55), (0.155, 1.505), (0.165, 1.485), (0.06, 1.49)], 14)


def hat(b, felt, plume=None, tilt=0.12, thin=None):
    s = b.shapes[0]; r = Matrix.Rotation(tilt, 3, "Y"); c = V((0, 0, 1.765))
    s.ball(felt, c, (0.225, 0.225, 0.018), 18, r); s.limb(felt, c, c + r @ V((0, 0, 0.12)), 0.112, 0.088); s.limb("leather", c + V((0, 0, 0.015)), c + r @ V((0, 0, 0.03)), 0.117, 0.115)
    was, thin.at = thin.at, s.at
    brim(thin, c, r, 0.225, 0.225, [(0.118, 0.012), (0.1, 0.17), (0.07, 0.205), (0.002, 0.21)])
    thin.at = was
    if plume:
        for i in range(6): b.ball(plume, c + r @ V((0.1 + 0.018 * i, 0.03 + 0.045 * i, 0.085 + 0.035 * math.sin(i * 0.8))), (0.042, 0.055, 0.04))


def brim(thin, c, r, rx, ry, crown):
    n = 9
    prof = [(0.002, -0.02), (1.0, -0.012), (1.0, 0.012)]
    pts = [V(c) + r @ V((math.cos(i * math.tau / n) * q * rx, math.sin(i * math.tau / n) * q * ry, h)) for q, h in prof for i in range(n)]
    pts += [V(c) + r @ V((math.cos(i * math.tau / n) * q, math.sin(i * math.tau / n) * q * ry / rx, h)) for q, h in crown for i in range(n)]
    k = len(prof) + len(crown)
    thin.mesh("x", pts, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k - 1) for i in range(n)])


def pikeman():
    s, body, thin, o = figure(330); b = Pair(s, body)
    legs(b, "linen", "leather", breeches="livery"); torso(b, "livery"); arm(b, 1, "livery", (0.32, -0.03, 1.2), (0.27, -0.2, 1.06), glove="leather"); arm(b, -1, "livery", (-0.33, -0.05, 1.22), (-0.27, -0.27, 1.36), glove="leather"); head(b)
    b.ball("steel", (0, -0.005, 1.27), (0.222, 0.165, 0.235)); b.lathe("steel", (0, 0, 0), [(0.2, 1.08), (0.255, 0.93), (0.262, 0.86), (0.24, 0.86), (0.18, 1.02)], 14)
    s.ball("steel", (0, 0, 1.755), (0.118, 0.135, 0.105)); s.ball("steel", (0, -0.01, 1.745), (0.165, 0.235, 0.02)); s.ball("steel", (0, 0, 1.845), (0.016, 0.13, 0.055))
    brim(thin, (0, -0.01, 1.745), Matrix.Identity(3), 0.165, 0.235, [(0.12, 0.012), (0.1, 0.08), (0.04, 0.12), (0.012, 0.155)])
    for sx in (-1, 1): b.limb("leather", (sx * 0.12, -0.13, 1.44), (sx * 0.13, 0.1, 1.45), 0.022, 0.022)
    p, q = (-0.27, -0.3, 0.02), (-0.27, -0.24, 4.4)
    for t in (s, thin): t.beam("plank" if t is s else "x", p, q, 0.042); t.beam("steel" if t is s else "x", q, (-0.27, -0.235, 4.75), 0.06, 0.03)
    return s, thin, o


def musketeer():
    s, body, thin, o = figure(340); b = Pair(s, body)
    legs(b, "linen", "leather", breeches="livery", stride=0.09); torso(b, "livery"); arm(b, 1, "livery", (0.35, 0.03, 1.2), (0.25, -0.17, 1.08)); arm(b, -1, "livery", (-0.33, 0.0, 1.18), (-0.24, -0.27, 1.2)); head(b); hat(b, "felt", "plume", thin=thin)
    b.limb("leather", (0.17, -0.09, 1.46), (-0.15, -0.14, 1.04), 0.024, 0.024); b.limb("leather", (0.17, 0.09, 1.46), (-0.15, 0.13, 1.04), 0.024, 0.024)
    for i in range(6): b.limb("plank", (0.12 - i * 0.05, -0.155 - 0.012 * (i % 2), 1.36 - i * 0.055), (0.12 - i * 0.05, -0.16, 1.29 - i * 0.055), 0.017, 0.015, 6)
    b.ball("leather", (0.2, 0.09, 0.98), (0.07, 0.045, 0.08))
    a, m, e = (-0.22, -0.33, 1.13), (-0.19, 0.02, 1.47), (-0.13, 0.72, 2.12)
    for t in (s, thin): x = t is not s; t.beam("x" if x else "plank", a, m, 0.05, 0.1); t.beam("x" if x else "plank", m, V(m).lerp(V(e), 0.75), 0.04, 0.045); t.beam("x" if x else "iron", V(m) + V((0, 0, 0.03)), e, 0.028)
    for t in (s, thin): t.beam("x" if t is thin else "iron", (0.24, -0.02, 1.02), (0.27, 0.62, 0.62), 0.03, 0.02)
    return s, thin, o


def officer():
    s, body, thin, o = figure(340); b = Pair(s, body)
    legs(b, "linen", "leather", breeches="livery"); torso(b, "livery"); arm(b, 1, "livery", (0.36, 0.0, 1.2), (0.2, -0.24, 1.18), glove="leather"); arm(b, -1, "livery", (-0.34, -0.04, 1.2), (-0.2, -0.26, 1.28), glove="leather"); head(b); hat(b, "felt", "plume", -0.15, thin=thin)
    b.limb("plume", (0.18, -0.1, 1.45), (-0.17, -0.13, 1.02), 0.045, 0.05); b.limb("plume", (0.18, 0.1, 1.45), (-0.17, 0.12, 1.02), 0.045, 0.05)
    return s, thin, o


def horse(b, x=0.0):
    """Stands about 1.6 m at the withers."""
    b.ball("coat", (0, 0.05, 1.18), (0.29, 0.62, 0.32)); b.ball("coat", (0, 0.52, 1.24), (0.29, 0.34, 0.33)); b.ball("coat", (0, -0.42, 1.2), (0.26, 0.34, 0.35))
    b.limb("coat", (0, -0.55, 1.33), (0, -1.0, 1.78), 0.2, 0.12); b.limb("coat", (0, -0.98, 1.84), (0, -1.36, 1.55), 0.12, 0.072); b.ball("coat", (0, -1.05, 1.8), (0.1, 0.14, 0.13)); b.ball("black", (0, -1.4, 1.52), (0.066, 0.06, 0.06))
    for sx in (-1, 1): b.limb("coat", (sx * 0.06, -0.95, 1.93), (sx * 0.075, -0.95, 2.05), 0.035, 0.012, 6)
    for i in range(9): t = i / 8; b.ball("mane", (0, -0.5 - 0.47 * t + 0.09, 1.5 + 0.46 * t), (0.035, 0.09, 0.12))
    b.limb("mane", (0, 0.86, 1.35), (0, 1.0, 1.05), 0.07, 0.1); b.limb("mane", (0, 1.0, 1.05), (0, 0.98, 0.55), 0.1, 0.035)
    for sx in (-1, 1):
        for y, k in ((-0.48, 1), (0.6, -1)):
            go = 0.14 * sx * k; top = V((sx * 0.15, y, 1.05)); knee = V((sx * 0.15, y - go * 0.5 + (0.09 if k < 0 else -0.03), 0.58)); foot = V((sx * 0.15, y - go, 0.09))
            b.limb("coat", top, knee, 0.135 if k > 0 else 0.17, 0.068); b.limb("coat", knee, foot + V((0, 0, 0.08)), 0.062, 0.045); b.limb("hoof", foot + V((0, 0, 0.05)), foot + V((0, -0.02, -0.04)), 0.058, 0.07)
    # bridle
    b.limb("leather", (0.08, -1.12, 1.72), (-0.08, -1.12, 1.72), 0.095, 0.095, 8)


def saddled(b, blanket):
    b.ball(blanket, (0, 0.1, 1.26), (0.325, 0.36, 0.29)); b.ball("leather", (0, 0.06, 1.5), (0.19, 0.27, 0.075)); b.ball("leather", (0, 0.3, 1.58), (0.17, 0.05, 0.1)); b.ball("leather", (0, -0.17, 1.57), (0.08, 0.045, 0.09))


def seated(b, coat, breeches, boots="leather"):
    for sx in (-1, 1):
        b.limb(breeches, (sx * 0.12, 0.04, 1.6), (sx * 0.34, -0.22, 1.32), 0.115, 0.09); b.limb(boots, (sx * 0.34, -0.22, 1.34), (sx * 0.36, -0.12, 0.92), 0.088, 0.058); b.limb(boots, (sx * 0.36, -0.1, 0.88), (sx * 0.36, -0.28, 0.87), 0.05, 0.04)


def cavalier():
    s, body, thin, o = figure(760, 0.032, texels=0.9); b = Pair(s, body)
    horse(b); saddled(b, "livery"); seated(b, "livery", "livery")
    b.place(0, 0.05, 0.70); torso(b, "livery"); b.ball("steel", (0, -0.005, 1.27), (0.222, 0.165, 0.235)); arm(b, 1, "livery", (0.34, -0.04, 1.2), (0.12, -0.32, 1.1), glove="leather"); arm(b, -1, "livery", (-0.36, 0.0, 1.2), (-0.3, -0.22, 1.12), glove="leather"); head(b)
    b.ball("steel", (0, 0.005, 1.74), (0.115, 0.13, 0.11)); b.ball("steel", (0, 0.1, 1.64), (0.1, 0.07, 0.07)); b.ball("steel", (0, -0.12, 1.735), (0.085, 0.06, 0.014))
    b.limb("plume", (0.17, -0.12, 1.45), (-0.16, -0.15, 1.05), 0.04, 0.045); b.place()
    for t in (s, thin): t.beam("x" if t is thin else "steel", (0.0 - 0.3, -0.18, 1.82), (-0.42, -0.1, 2.75), 0.035, 0.02)
    return s, thin, o


def rider():
    s, body, thin, o = figure(740, 0.032, texels=0.9); b = Pair(s, body)
    horse(b); saddled(b, "homespun"); seated(b, "robe", "homespun")
    b.place(0, 0.05, 0.70); torso(b, "robe"); arm(b, 1, "robe", (0.33, -0.04, 1.2), (0.1, -0.32, 1.1)); arm(b, -1, "robe", (-0.33, -0.04, 1.2), (-0.1, -0.32, 1.1)); head(b); hat(b, "felt", "plume", thin=thin)
    b.ball("red", (0, 0.13, 1.2), (0.25, 0.09, 0.34)); b.ball("red", (0, 0.3, 0.92), (0.3, 0.17, 0.12)); b.place()
    b.ball("leather", (0.33, 0.42, 1.2), (0.09, 0.16, 0.14)); b.ball("leather", (-0.33, 0.42, 1.2), (0.09, 0.16, 0.14))
    return s, thin, o


def bare_horse():
    s, body, thin, o = figure(480, 0.032, texels=0.8); b = Pair(s, body); horse(b)
    b.ball("leather", (0, -0.5, 1.28), (0.27, 0.12, 0.3)); b.limb("leather", (0.29, -0.4, 1.15), (0.31, 0.8, 1.05), 0.022, 0.022); b.limb("leather", (-0.29, -0.4, 1.15), (-0.31, 0.8, 1.05), 0.022, 0.022)
    return s, thin, o


def peasant():
    s, body, thin, o = figure(300); b = Pair(s, body)
    legs(b, "homespun", "leather", 0.2); torso(b, "linen", "homespun"); b.ball("homespun", (0, -0.01, 1.2), (0.212, 0.148, 0.2)); arm(b, 1, "linen", (0.33, -0.12, 1.2), (0.16, -0.38, 1.02)); arm(b, -1, "linen", (-0.33, -0.1, 1.2), (-0.2, -0.4, 1.12)); head(b); hat(b, "straw", None, 0.05, thin=thin)
    for t in (s, thin): x = t is thin; t.beam("x" if x else "plank", (-0.3, -0.36, 1.3), (0.42, -0.55, 0.12), 0.036); t.beam("x" if x else "steel", (0.42, -0.55, 0.1), (-0.32, -0.9, 0.06), 0.09, 0.02)
    return s, thin, o


def pilgrim():
    s, body, thin, o = figure(270); b = Pair(s, body)
    b.lathe("robe", (0, 0, 0), [(0.02, 0.05), (0.27, 0.04), (0.25, 0.3), (0.21, 0.8), (0.18, 1.02)], 14); torso(b, "robe", "linen"); arm(b, 1, "robe", (0.32, -0.08, 1.18), (0.12, -0.26, 1.14)); arm(b, -1, "robe", (-0.34, -0.1, 1.24), (-0.28, -0.34, 1.26)); head(b); b.ball("robe", (0, 0.05, 1.56), (0.17, 0.14, 0.1)); hat(b, "homespun", None, 0.0, thin=thin); b.ball("homespun", (0.14, 0.13, 1.1), (0.1, 0.08, 0.12))
    for t in (s, thin): t.beam("x" if t is thin else "plank", (-0.29, -0.42, 0), (-0.28, -0.34, 1.75), 0.036)
    return s, thin, o


def sheep():
    s, body, thin, o = figure(240, 0.03, cage=0.11); b = Pair(s, body); r = random.Random(5)
    b.ball("wool", (0, 0, 0.55), (0.23, 0.42, 0.24)); b.ball("wool", (0, -0.36, 0.7), (0.14, 0.17, 0.16))
    for _ in range(90):
        a, z = r.uniform(0, math.tau), r.uniform(-0.8, 1); q = math.sqrt(1 - z * z); y = math.sin(a) * q; x = math.cos(a) * q
        s.ball("wool", (x * 0.22, y * 0.41, 0.55 + z * 0.23), r.uniform(0.05, 0.075), 8)
    b.limb("black", (0, -0.45, 0.8), (0, -0.64, 0.68), 0.075, 0.045)
    for sx in (-1, 1):
        b.limb("black", (sx * 0.06, -0.45, 0.83), (sx * 0.17, -0.45, 0.79), 0.025, 0.018, 6)
        for y in (-0.27, 0.28): b.limb("black", (sx * 0.12, y, 0.4), (sx * 0.12, y, 0.03), 0.045, 0.03, 8)
    return s, thin, o


def cow():
    s, body, thin, o = figure(400, 0.036, texels=0.85); b = Pair(s, body); m = "cowhide"
    b.ball(m, (0, 0.05, 0.98), (0.34, 0.75, 0.36)); b.ball(m, (0, 0.6, 1.08), (0.31, 0.3, 0.3)); b.ball(m, (0, -0.5, 1.05), (0.28, 0.33, 0.36)); b.limb(m, (0, -0.65, 1.12), (0, -0.98, 1.22), 0.22, 0.14)
    b.limb(m, (0, -1.0, 1.3), (0, -1.32, 1.02), 0.135, 0.085); b.ball("skin", (0, -1.36, 0.99), (0.085, 0.06, 0.065)); b.ball("skin", (0, 0.42, 0.66), (0.15, 0.17, 0.1))
    for sx in (-1, 1):
        b.limb("horn", (sx * 0.1, -0.98, 1.42), (sx * 0.27, -1.02, 1.5), 0.034, 0.026, 7); b.limb("horn", (sx * 0.27, -1.02, 1.5), (sx * 0.31, -1.1, 1.66), 0.026, 0.01, 7); b.limb(m, (sx * 0.12, -0.96, 1.33), (sx * 0.29, -0.94, 1.29), 0.05, 0.03, 7)
        for y in (-0.48, 0.62): b.limb(m, (sx * 0.19, y, 0.9), (sx * 0.19, y - 0.02, 0.46), 0.13, 0.07); b.limb(m, (sx * 0.19, y - 0.02, 0.46), (sx * 0.19, y, 0.12), 0.062, 0.05); b.limb("hoof", (sx * 0.19, y, 0.1), (sx * 0.19, y - 0.02, 0.04), 0.06, 0.065)
    b.limb(m, (0, 0.88, 1.2), (0, 0.95, 0.65), 0.04, 0.025, 7); b.ball("mane", (0, 0.95, 0.55), (0.05, 0.05, 0.11))
    return s, thin, o


def deer():
    s, body, thin, o = figure(340, 0.026, texels=1.0); b = Pair(s, body); m = "fawn"
    b.ball(m, (0, 0, 0.95), (0.19, 0.48, 0.21)); b.ball(m, (0, 0.34, 0.99), (0.185, 0.22, 0.2)); b.ball(m, (0, -0.32, 0.97), (0.17, 0.2, 0.23)); b.ball("linen", (0, 0.52, 1.0), (0.09, 0.05, 0.1)); b.limb(m, (0, -0.42, 1.05), (0, -0.62, 1.45), 0.12, 0.075); b.limb(m, (0, -0.63, 1.52), (0, -0.87, 1.42), 0.075, 0.04)
    for sx in (-1, 1):
        b.limb(m, (sx * 0.06, -0.58, 1.58), (sx * 0.17, -0.54, 1.66), 0.032, 0.012, 6)
        for y in (-0.32, 0.36): b.limb(m, (sx * 0.1, y, 0.9), (sx * 0.1, y + 0.02, 0.48), 0.09, 0.04); b.limb(m, (sx * 0.1, y + 0.02, 0.48), (sx * 0.1, y, 0.04), 0.036, 0.026, 8)
        pts = [V((sx * 0.05, -0.6, 1.6)), V((sx * 0.2, -0.5, 1.82)), V((sx * 0.3, -0.56, 2.08)), V((sx * 0.24, -0.66, 2.3))]
        for t in (s, thin):
            k = "x" if t is thin else "horn"
            for p, q in zip(pts[:-1], pts[1:]): t.beam(k, p, q, 0.035)
            t.beam(k, pts[1], pts[1] + V((sx * 0.02, -0.22, 0.1)), 0.026); t.beam(k, pts[2], pts[2] + V((sx * 0.14, 0.02, 0.16)), 0.026)
    return s, thin, o


FOLK = {"pikeman": pikeman, "musketeer": musketeer, "officer": officer, "cavalier": cavalier, "rider": rider, "horse": bare_horse, "peasant": peasant, "pilgrim": pilgrim, "sheep": sheep, "cow": cow, "deer": deer,
        **{f"patch-{m}": patch(m) for m in ("plank", "timber", "sail", "cloth", "iron")}}
