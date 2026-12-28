"""Materials, detailed parts and baking for the buildings of the map. Units are those of the game; z is up and the front is -y."""
import bpy, math, random
from mathutils import Matrix, Vector

V = Vector


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    p = bpy.context.preferences.addons["cycles"].preferences
    p.compute_device_type = "METAL"
    p.get_devices()
    for d in p.devices: d.use = d.type == "METAL"
    s.cycles.device = "GPU"
    s.view_settings.view_transform = "Standard"


# ---------- materials ----------
SMALL = {"livery", "skin", "linen", "felt", "hair", "steel", "wool", "homespun", "leather", "straw", "coat", "mane", "hoof", "fawn", "cowhide", "robe", "plume", "horn", "black"}
_mats = {}


def mat(name):
    """Surfaces with grain, wear and dirt of their own; every tile, stone and board gets its own shade."""
    if name in _mats: return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    if name == "x":  # the light models get the baked picture instead
        _mats[name] = m
        return m
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    bsdf = N["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.9
    geo = N.new("ShaderNodeNewGeometry")
    pos = geo.outputs["Position"]

    def noise(scale, detail=6, stretch=None, rough=0.6):
        n = N.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value = scale, detail, rough
        if stretch:
            mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = stretch
            L.new(pos, mp.inputs["Vector"]); L.new(mp.outputs["Vector"], n.inputs["Vector"])
        else: L.new(pos, n.inputs["Vector"])
        return n.outputs["Fac"]

    def ramp(fac, *stops):
        r = N.new("ShaderNodeValToRGB")
        e = r.color_ramp.elements
        while len(e) < len(stops): e.new(0.5)
        for k, (at, c) in zip(e, stops): k.position, k.color = at, (*c, 1)
        L.new(fac, r.inputs["Fac"])
        return r.outputs["Color"]

    def blend(fac, a, b, how="MIX"):
        x = N.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = how
        for v, i in ((fac, 0), (a, 6), (b, 7)):
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            elif isinstance(v, tuple): x.inputs[i].default_value = (*v, 1)
            else: L.new(v, x.inputs[i])
        return x.outputs[2]

    def bump(h, strength, distance=0.05):
        b = N.new("ShaderNodeBump")
        b.inputs["Strength"].default_value, b.inputs["Distance"].default_value = strength, distance
        L.new(h, b.inputs["Height"]); L.new(b.outputs["Normal"], bsdf.inputs["Normal"])

    each = geo.outputs["Random Per Island"]
    grey = lambda v: (v, v, v)
    dirt = ramp(noise(0.5, 8), (0.35, grey(0.62)), (0.65, grey(1)))
    grain = noise(5, 8)
    if name == "tile":
        c = ramp(each, (0, (0.19, 0.07, 0.04)), (0.35, (0.31, 0.12, 0.065)), (0.7, (0.40, 0.18, 0.10)), (1, (0.47, 0.27, 0.17)))
        c = blend(ramp(noise(0.7, 9), (0.56, grey(0)), (0.70, grey(0.7))), c, (0.16, 0.16, 0.09))
        bump(grain, 0.3)
    elif name == "slate":
        c = ramp(each, (0, (0.055, 0.065, 0.08)), (0.5, (0.11, 0.125, 0.145)), (1, (0.19, 0.20, 0.21)))
        c = blend(ramp(noise(0.8, 9), (0.58, grey(0)), (0.72, grey(0.6))), c, (0.17, 0.17, 0.10))
        bump(grain, 0.3)
    elif name == "shingle":
        c = ramp(each, (0, (0.10, 0.07, 0.045)), (0.5, (0.19, 0.14, 0.095)), (1, (0.30, 0.25, 0.19)))
        bump(noise(4, 6, (1, 6, 1)), 0.4)
    elif name == "thatch":
        c = ramp(noise(3, 8, (5, 0.6, 0.6)), (0.3, (0.12, 0.085, 0.045)), (0.5, (0.29, 0.215, 0.115)), (0.7, (0.44, 0.35, 0.21)))
        c = blend(ramp(noise(0.5, 8), (0.5, grey(0)), (0.7, grey(0.6))), c, (0.13, 0.14, 0.06))
        bump(noise(4, 8, (6, 0.6, 0.6)), 0.8, 0.12)
    elif name.startswith("plaster"):
        base = {"plaster": (0.60, 0.51, 0.37), "plaster2": (0.52, 0.37, 0.23), "plaster3": (0.66, 0.60, 0.49), "plaster4": (0.44, 0.30, 0.21), "plaster5": (0.72, 0.68, 0.60)}[name]
        c = blend(ramp(noise(1.4, 10), (0.4, grey(0)), (0.62, grey(1))), tuple(v * 0.68 for v in base), base)
        c = blend(ramp(noise(0.9, 10, None, 0.7), (0.62, grey(0)), (0.66, grey(1))), c, (0.27, 0.16, 0.10))  # bare brick where it has come off
        # rain streaks and mud
        c = blend(0.55, c, ramp(noise(1.6, 6, (3, 3, 0.25)), (0.38, grey(0.45)), (0.6, grey(1))), "MULTIPLY")
        sep = N.new("ShaderNodeSeparateXYZ"); L.new(pos, sep.inputs[0])
        c = blend(0.8, c, ramp(sep.outputs["Z"], (0.0, (0.42, 0.33, 0.25)), (1.0, grey(1))), "MULTIPLY")
        bump(noise(2.5, 9), 0.35)
    elif name in ("stone", "ashlar", "rubble"):
        size = {"stone": (0.9, 0.42), "ashlar": (1.5, 0.75), "rubble": (0.6, 0.34)}[name]
        b = N.new("ShaderNodeTexBrick")
        # bricks lie in the plane of each wall
        sep, nsep = N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeSeparateXYZ")
        L.new(pos, sep.inputs[0]); L.new(geo.outputs["True Normal"], nsep.inputs[0])
        def math_(op, x, y=None):
            q = N.new("ShaderNodeMath"); q.operation = op
            for k, v in enumerate((x, y)):
                if v is None: continue
                if isinstance(v, (int, float)): q.inputs[k].default_value = v
                else: L.new(v, q.inputs[k])
            return q.outputs[0]
        along = math_("SUBTRACT", math_("MULTIPLY", sep.outputs[0], nsep.outputs[1]), math_("MULTIPLY", sep.outputs[1], nsep.outputs[0]))
        wob = math_("MULTIPLY", noise(0.8, 3), 0.25 if name != "ashlar" else 0.05)
        com = N.new("ShaderNodeCombineXYZ"); L.new(math_("ADD", along, wob), com.inputs[0]); L.new(math_("ADD", sep.outputs[2], wob), com.inputs[1])
        L.new(com.outputs[0], b.inputs["Vector"])
        for k, v in (("Scale", 1), ("Brick Width", size[0]), ("Row Height", size[1]), ("Mortar Size", 0.03), ("Mortar Smooth", 0.4)): b.inputs[k].default_value = v
        tone = {"stone": 1.0, "ashlar": 1.2, "rubble": 0.85}[name]
        b.inputs["Color1"].default_value = (0.40 * tone, 0.345 * tone, 0.265 * tone, 1)
        b.inputs["Color2"].default_value = (0.24 * tone, 0.215 * tone, 0.18 * tone, 1)
        b.inputs["Mortar"].default_value = (0.13, 0.115, 0.095, 1)
        c = blend(0.75, b.outputs["Color"], ramp(noise(0.35, 9), (0.32, (0.45, 0.45, 0.42)), (0.62, (1.12, 1.08, 1.0))), "MULTIPLY")
        c = blend(ramp(noise(0.6, 9), (0.60, grey(0)), (0.74, grey(0.5))), c, (0.12, 0.13, 0.065))
        sub = math_("SUBTRACT", math_("MULTIPLY", grain, 0.3), b.outputs["Fac"])
        bump(sub, 0.7, 0.08)
    elif name == "timber":
        c = ramp(noise(3, 7, (1, 1, 1)), (0.3, (0.035, 0.022, 0.014)), (0.7, (0.11, 0.07, 0.045)))
        bump(grain, 0.5)
    elif name == "plank":
        c = blend(0.5, ramp(each, (0, (0.10, 0.07, 0.045)), (1, (0.27, 0.20, 0.135))), ramp(noise(2, 8, (4, 4, 0.5)), (0.3, (0.08, 0.055, 0.035)), (0.7, (0.29, 0.215, 0.15))))
        bump(noise(4, 8, (4, 4, 0.5)), 0.5)
    elif name == "rock":
        c = ramp(noise(0.16, 10, (0.5, 0.5, 3.2)), (0.32, (0.13, 0.115, 0.10)), (0.48, (0.25, 0.22, 0.185)), (0.60, (0.33, 0.295, 0.245)), (0.74, (0.42, 0.38, 0.32)))
        c = blend(0.75, c, ramp(noise(0.9, 10, None, 0.75), (0.34, grey(0.5)), (0.66, grey(1.25))), "MULTIPLY")
        c = blend(ramp(noise(0.55, 8, None, 0.7), (0.60, grey(0)), (0.66, grey(0.55))), c, (0.42, 0.41, 0.33))  # lichen
        up = N.new("ShaderNodeSeparateXYZ"); L.new(geo.outputs["Normal"], up.inputs[0])
        moss = blend(1.0, ramp(up.outputs[2], (0.62, grey(0)), (0.92, grey(1))), ramp(noise(0.28, 8), (0.40, grey(0)), (0.56, grey(0.9))), "MULTIPLY")
        c = blend(moss, c, ramp(noise(2.5, 8), (0.3, (0.07, 0.085, 0.025)), (0.7, (0.19, 0.20, 0.07))))
        bump(noise(1.1, 12, None, 0.72), 0.9, 0.5)
    else:
        flat = {"glass": (0.02, 0.026, 0.034), "iron": (0.035, 0.034, 0.036), "copper": (0.13, 0.27, 0.225), "lead": (0.17, 0.185, 0.20), "gold": (0.62, 0.40, 0.12), "cloth": (0.56, 0.49, 0.37), "red": (0.33, 0.05, 0.035), "blue": (0.05, 0.10, 0.20), "ochre": (0.46, 0.28, 0.08), "hay": (0.42, 0.31, 0.12), "dark": (0.018, 0.014, 0.011), "earth": (0.19, 0.135, 0.085), "cobble": (0.25, 0.22, 0.18), "sail": (0.62, 0.55, 0.42), "turf": (0.13, 0.15, 0.055), "hide": (0.30, 0.19, 0.11),
                "livery": (0.72, 0.72, 0.72), "skin": (0.52, 0.30, 0.20), "linen": (0.62, 0.56, 0.45), "felt": (0.045, 0.034, 0.028), "hair": (0.09, 0.05, 0.028), "steel": (0.36, 0.37, 0.39), "wool": (0.62, 0.57, 0.46), "homespun": (0.20, 0.14, 0.085), "leather": (0.13, 0.07, 0.035), "straw": (0.52, 0.38, 0.16), "coat": (0.24, 0.125, 0.065), "mane": (0.045, 0.03, 0.022), "hoof": (0.05, 0.04, 0.032), "fawn": (0.33, 0.19, 0.095), "cowhide": (0.24, 0.10, 0.045), "robe": (0.24, 0.17, 0.11), "plume": (0.72, 0.66, 0.55), "horn": (0.50, 0.42, 0.30), "black": (0.03, 0.026, 0.024)}[name]
        c = blend(ramp(noise(1.3, 9), (0.35, grey(0)), (0.68, grey(1))), tuple(v * 0.55 for v in flat), tuple(min(1, v * 1.15) for v in flat))
        if name == "copper": c = blend(0.6, c, ramp(noise(1.2, 6, (3, 3, 0.3)), (0.4, (0.45, 0.42, 0.34)), (0.62, grey(1))), "MULTIPLY")
        if name in SMALL:  # things of the size of a hand are looked at from much closer
            c = blend(ramp(noise(14, 8), (0.36, grey(0)), (0.64, grey(1))), tuple(v * 0.66 for v in flat), tuple(min(1, v * 1.12) for v in flat))
        if name == "cowhide": c = blend(ramp(noise(1.5, 2), (0.53, grey(0)), (0.56, grey(1))), c, (0.62, 0.55, 0.44))
        if name == "coat": c = blend(0.6, c, ramp(noise(3.0, 3), (0.35, grey(0.55)), (0.65, grey(1.1))), "MULTIPLY")
        if name == "wool": bump(noise(16, 4), 1.0, 0.04)
        if name in ("cloth", "sail"):  # the weave, with folds
            c = blend(0.35, c, ramp(noise(3, 5, (9, 9, 0.7)), (0.35, grey(0.6)), (0.65, grey(1))), "MULTIPLY")
        if name in ("turf", "earth", "hide"):
            c = blend(0.7, c, ramp(noise(5, 9, None, 0.75), (0.36, grey(0.45)), (0.64, grey(1.35))), "MULTIPLY")
        bump(noise(3, 8), 0.7 if name in ("turf", "earth", "hide") else 0.3)
    c = blend(0.7, c, dirt, "MULTIPLY")
    L.new(c, bsdf.inputs["Base Color"])
    _mats[name] = m
    return m


# ---------- shapes ----------
class Shape:
    """Collects faces with a material each."""
    def __init__(self, seed=1):
        self.v, self.f, self.m, self.names = [], [], [], []
        self.at = Matrix.Identity(4)
        self.r = random.Random(seed)

    def _mat(self, n):
        if n not in self.names: self.names.append(n)
        return self.names.index(n)

    def face(self, m, *pts):
        b = len(self.v)
        self.v += [self.at @ V(p) for p in pts]
        self.f.append(tuple(range(b, b + len(pts)))); self.m.append(self._mat(m))

    def mesh(self, m, pts, faces):
        b = len(self.v)
        self.v += [self.at @ V(p) for p in pts]
        self.f += [tuple(i + b for i in f) for f in faces]; self.m += [self._mat(m)] * len(faces)

    def box(self, m, c, s, rot=None):
        x, y, z = (k / 2 for k in s)
        pts = [V((a * x, b * y, d * z)) for d in (-1, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        if rot: pts = [rot @ p for p in pts]
        self.mesh(m, [p + V(c) for p in pts], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])

    def beam(self, m, a, b, w, d=None, up=(0, 0, 1)):
        """A squared timber from a to b."""
        a, b = V(a), V(b); t = (b - a).normalized()
        u = t.cross(V(up)); u = u.normalized() if u.length > 1e-3 else V((1, 0, 0)); n = u.cross(t)
        rot = Matrix((u, t, n)).transposed()
        self.box(m, (a + b) / 2, (w, (b - a).length, d or w), rot)

    def lathe(self, m, c, prof, n=16, a0=0.0, a1=math.tau, ribs=0):
        """Profile of (radius, height) turned around z."""
        full = abs(a1 - a0 - math.tau) < 1e-6
        k = n if full else n + 1
        pts = [V(c) + V((math.cos(a0 + (a1 - a0) * i / n) * r, math.sin(a0 + (a1 - a0) * i / n) * r, h)) for r, h in prof for i in range(k)]
        fs = [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(len(prof) - 1) for i in range(n)]
        self.mesh(m, pts, fs)

    def limb(self, m, a, b, r0, r1, n=10):
        """A rounded limb from a to b."""
        a, b = V(a), V(b); t = (b - a).normalized()
        u = t.cross(V((0, 0, 1)) if abs(t.z) < 0.9 else V((1, 0, 0))).normalized(); v = t.cross(u)
        rings = [(a - t * r0 * math.sin(k), r0 * math.cos(k)) for k in (1.45, 0.9, 0.4)] + [(a.lerp(b, k / 3), r0 + (r1 - r0) * k / 3) for k in range(4)] + [(b + t * r1 * math.sin(k), r1 * math.cos(k)) for k in (0.4, 0.9, 1.45)]
        pts = [c + (u * math.cos(i * math.tau / n) + v * math.sin(i * math.tau / n)) * r for c, r in rings for i in range(n)]
        self.mesh(m, pts, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rings) - 1) for i in range(n)])

    def ball(self, m, c, r, n=14, rot=None):
        r = V(r) if hasattr(r, "__len__") else V((r, r, r))
        k = n // 2
        pts = []
        for j in range(k + 1):
            for i in range(n):
                p = V((math.cos(i * math.tau / n) * math.sin(max(0.02, min(math.pi - 0.02, j * math.pi / k))) * r.x, math.sin(i * math.tau / n) * math.sin(max(0.02, min(math.pi - 0.02, j * math.pi / k))) * r.y, -math.cos(j * math.pi / k) * r.z))
                pts.append(V(c) + (rot @ p if rot else p))
        self.mesh(m, pts, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k) for i in range(n)])

    def place(self, x=0, y=0, z=0, turn=0.0, size=1.0):
        self.at = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Scale(size, 4)
        return self

    def object(self, name, bevel=0.0):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for n in self.names: me.materials.append(mat(n))
        me.polygons.foreach_set("material_index", self.m)
        me.update()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        if bevel:
            b = o.modifiers.new("b", "BEVEL"); b.width, b.segments, b.limit_method = bevel, 2, "ANGLE"
        return o


def tiles(s, m, a, b, c, d, w=0.55, h=0.62, wild=0.05):
    """Covers a roof slope: a-b is the eave, d-c the ridge. Every tile lies a little askew."""
    a, b, c, d = map(V, (a, b, c, d))
    n = (b - a).cross(d - a).normalized()
    rows = max(2, round(((d - a).length + (c - b).length) / 2 / h))
    for r in range(rows):
        t0, t1 = r / rows, min(1, (r + 1.35) / rows)
        l0, l1, r0, r1 = a.lerp(d, t0), a.lerp(d, t1), b.lerp(c, t0), b.lerp(c, t1)
        k = max(1, round((r0 - l0).length / w))
        for i in range(k + (r % 2)):
            u0 = max(0, (i - 0.5 * (r % 2)) / k); u1 = min(1, (i + 1 - 0.5 * (r % 2)) / k)
            if u1 - u0 < 0.02: continue
            gap = 0.03 * (u1 - u0)
            sag = s.r.uniform(-wild, wild)
            p = [l0.lerp(r0, u0 + gap), l0.lerp(r0, u1 - gap), l1.lerp(r1, u1 - gap), l1.lerp(r1, u0 + gap)]
            low, high = 0.17 + sag * 0.5, 0.04
            top = [p[0] + n * low, p[0].lerp(p[1], 0.5) + n * (low + 0.09), p[1] + n * low, p[2] + n * high, p[3].lerp(p[2], 0.5) + n * (high + 0.07), p[3] + n * high]
            under = [q - n * 0.12 for q in (top[0], top[1], top[2])]
            s.mesh(m, top + under, [(0, 1, 4, 5), (1, 2, 3, 4), (6, 7, 1, 0), (7, 8, 2, 1), (0, 5, 6), (2, 8, 3)])


def thatch(s, a, b, c, d):
    """Thick straw with a ragged eave."""
    a, b, c, d = map(V, (a, b, c, d)); n = (b - a).cross(d - a).normalized()
    k, rows = 26, 7
    pts = []
    for r in range(rows + 1):
        t = r / rows
        for i in range(k + 1):
            p = a.lerp(b, i / k).lerp(d.lerp(c, i / k), t)
            pts.append(p + n * (0.42 + s.r.uniform(-0.07, 0.07) - (0.0 if r else 0.1)) + (a - d).normalized() * (s.r.uniform(0, 0.28) if r == 0 else 0))
    s.mesh("thatch", pts, [(r * (k + 1) + i, r * (k + 1) + i + 1, (r + 1) * (k + 1) + i + 1, (r + 1) * (k + 1) + i) for r in range(rows) for i in range(k)])
    low = [p - n * 0.45 for p in pts[:k + 1]]
    s.mesh("thatch", pts[:k + 1] + low, [(i + 1, i, k + 1 + i, k + 2 + i) for i in range(k)])


def window(s, x, z, w=0.8, h=1.15, shut=True, arch=False, frame="timber"):
    """In a wall whose outside is y = 0 facing -y, in the frame set by s.at."""
    s.box("glass", (x, -0.03, z), (w, 0.1, h))
    for dx in (-w / 2, w / 2): s.box(frame, (x + dx, -0.12, z), (0.13, 0.24, h + 0.2))
    for dz in (-h / 2, h / 2): s.box(frame, (x, -0.14 if dz < 0 else -0.12, z + dz), (w + 0.32, 0.34 if dz < 0 else 0.24, 0.13))
    s.box(frame, (x, -0.09, z), (0.06, 0.12, h)); s.box(frame, (x, -0.09, z), (w, 0.12, 0.06))
    if shut:
        for side in (-1, 1): s.box("plank", (x + side * (w * 0.5 + 0.33), -0.1, z), (0.42, 0.1, h * 1.02))


def door(s, x, w=1.1, h=2.1):
    s.box("dark", (x, -0.02, h / 2), (w, 0.06, h))
    for i in range(5): s.box("plank", (x - w / 2 + (i + 0.5) * w / 5, -0.07, h / 2), (w / 5 - 0.03, 0.08, h - 0.05))
    for dx in (-w / 2 - 0.08, w / 2 + 0.08): s.box("timber", (x + dx, -0.12, h / 2), (0.17, 0.26, h + 0.1))
    s.box("timber", (x, -0.12, h + 0.06), (w + 0.4, 0.28, 0.19)); s.box("stone", (x, -0.35, 0.08), (w + 0.5, 0.7, 0.18))


# ---------- baking ----------
def lighten(high, name, faces, voxel, extra=None):
    """A light skin around a detailed figure, with a hand-made light part for anything too thin for it."""
    o = high.copy(); o.data = high.data.copy(); o.name = name; o.data.name = name
    bpy.context.scene.collection.objects.link(o)
    for kind, args in (("REMESH", dict(mode="VOXEL", voxel_size=voxel)), ("SMOOTH", dict(factor=0.5, iterations=3)), ("DECIMATE", dict(ratio=1.0))):
        m = o.modifiers.new(kind, kind)
        for k, v in args.items(): setattr(m, k, v)
    dg = bpy.context.evaluated_depsgraph_get()
    n = len(o.evaluated_get(dg).data.loop_triangles) or sum(len(p.vertices) - 2 for p in o.evaluated_get(dg).data.polygons)
    o.modifiers["DECIMATE"].ratio = min(1, faces / max(1, n)); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; me.name = name
    me.materials.clear()
    if extra:
        bpy.ops.object.select_all(action="DESELECT"); extra.select_set(True); o.select_set(True)
        bpy.context.view_layer.objects.active = o; bpy.ops.object.join()
    return o


def bake(pairs, out, size):
    """pairs: [(name, detailed, light)]. Unwraps the light models into one picture and bakes the detail onto them."""
    s = bpy.context.scene
    lows = [l for _, _, l in pairs]
    bpy.ops.object.select_all(action="DESELECT")
    for l in lows:
        l.select_set(True)
        l.data.uv_layers.new(name="uv")
    bpy.context.view_layer.objects.active = lows[0]
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0.0, scale_to_bounds=False, correct_aspect=True)
    bpy.ops.uv.average_islands_scale()
    # large buildings are seen from as far away as small ones: give them fewer pixels for their size
    bpy.ops.object.mode_set(mode="OBJECT")
    for l in lows:
        k = l.get("texels", 1.0)
        for d in l.data.uv_layers[0].data: d.uv = d.uv * k
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(margin=0.0012, margin_method="FRACTION", rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    # the lower left corner stays free: finish.py paints it white, for models that only have colours
    for l in lows:
        for d in l.data.uv_layers[0].data: d.uv = d.uv * 0.984 + V((0.015, 0.015))
    images = {k: bpy.data.images.new(k, size, size, alpha=False, float_buffer=False, is_data=k != "color") for k in ("color", "ao", "normal")}
    target = bpy.data.materials.new("target"); target.use_nodes = True
    node = target.node_tree.nodes.new("ShaderNodeTexImage"); target.node_tree.nodes.active = node
    for l in lows:
        l.data.materials.clear(); l.data.materials.append(target)
    for o in s.objects: o.hide_render = True
    s.render.bake.use_selected_to_active, s.render.bake.margin = True, 6
    for kind, what, samples in (("color", "DIFFUSE", 6), ("ao", "AO", 48), ("normal", "NORMAL", 4)):
        node.image = images[kind]; s.cycles.samples = samples
        for i, (name, high, low) in enumerate(pairs):
            bpy.ops.object.select_all(action="DESELECT")
            for o in (high, low): o.hide_render = False; o.select_set(True)
            bpy.context.view_layer.objects.active = low
            reach = low.get("cage", 0.55)
            bpy.ops.object.bake(type=what, pass_filter={"COLOR"} if what == "DIFFUSE" else set(), use_selected_to_active=True, cage_extrusion=reach, max_ray_distance=reach * 2.4, margin=6, use_clear=i == 0)
            high.hide_render = low.hide_render = True
        images[kind].filepath_raw = f"{out}/{kind}.png"; images[kind].file_format = "PNG"; images[kind].save()
        print("baked", kind, flush=True)
