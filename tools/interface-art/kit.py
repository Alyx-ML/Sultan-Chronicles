"""Small modelling kit for the interface artwork: SVG-like paths become bevelled plates and tubes, lit like a jeweller's tray.
Units are icon units (64 across) or CSS pixels, y pointing down, z towards the viewer."""
import bpy, math, re

MATS = {}
SPEC = {  # base colour, metallic, roughness, clear coat
    "gold": ((0.95, 0.60, 0.20), 1, 0.27, 0), "gold2": ((0.60, 0.33, 0.10), 1, 0.38, 0), "bronze": ((0.42, 0.23, 0.10), 1, 0.42, 0),
    "steel": ((0.72, 0.76, 0.82), 1, 0.25, 0), "iron": ((0.22, 0.23, 0.26), 1, 0.45, 0),
    "red": ((0.55, 0.025, 0.025), 0, 0.3, 1), "crimson": ((0.30, 0.012, 0.03), 0, 0.35, 1), "blue": ((0.03, 0.13, 0.45), 0, 0.3, 1),
    "teal": ((0.01, 0.24, 0.27), 0, 0.3, 1), "green": ((0.05, 0.22, 0.05), 0, 0.5, 0.3), "leaf": ((0.13, 0.36, 0.06), 0, 0.6, 0),
    "ivory": ((0.86, 0.74, 0.52), 0, 0.55, 0), "white": ((0.92, 0.88, 0.80), 0, 0.5, 0), "ink": ((0.10, 0.045, 0.03), 0, 0.6, 0),
    "leather": ((0.30, 0.09, 0.04), 0, 0.5, 0.3), "wood": ((0.33, 0.15, 0.055), 0, 0.5, 0.3), "stone": ((0.50, 0.46, 0.40), 0, 0.85, 0),
    "rock": ((0.26, 0.24, 0.24), 0, 0.9, 0), "earth": ((0.42, 0.28, 0.12), 0, 0.9, 0), "skin": ((0.60, 0.33, 0.19), 0, 0.5, 0),
    "water": ((0.05, 0.22, 0.34), 0, 0.15, 1), "sand": ((0.90, 0.62, 0.25), 0, 0.8, 0), "lacquer": ((0.012, 0.004, 0.005), 0, 1, 0),
    "fire": ((0.95, 0.30, 0.03), 0, 0.5, 0),
    "blossom": ((0.95, 0.55, 0.64), 0, 0.5, 0), "sun": ((1.0, 0.62, 0.10), 0, 0.35, 0.6), "rust": ((0.72, 0.20, 0.03), 0, 0.5, 0.3), "ice": ((0.72, 0.88, 1.0), 0, 0.2, 0.8),
}


def mat(name):
    if name in MATS:
        return MATS[name]
    base, metal, rough, coat = SPEC[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    p = n["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*base, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    p.inputs["Coat Weight"].default_value = coat
    if name == "lacquer": p.inputs["Specular IOR Level"].default_value = 0
    p.inputs["Coat Roughness"].default_value = 0.2
    # worn, hand-made surfaces: fine dents and uneven polish
    co, tex, bump = n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeTexNoise"), n.new("ShaderNodeBump")
    tex.inputs["Scale"].default_value = 0.5
    tex.inputs["Detail"].default_value = 5
    bump.inputs["Strength"].default_value = 0.28 if metal else 0.2
    bump.inputs["Distance"].default_value = 0.6
    l.new(co.outputs["Position"], tex.inputs["Vector"])
    l.new(tex.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], p.inputs["Normal"])
    MATS[name] = m
    return m


def sample(d, steps=14):
    """Flattens an SVG path (M L H V C Q Z, either case) into closed or open point lists."""
    tok = re.findall(r"[a-zA-Z]|-?\d*\.?\d+", d)
    out, i, cmd, x, y = [], 0, "", 0.0, 0.0
    num = lambda: float(tok[i])
    while i < len(tok):
        if tok[i].isalpha():
            cmd = tok[i]; i += 1
            if cmd in "zZ":
                out[-1][1] = True; x, y = out[-1][0][0]; continue
        rel, c = cmd.islower(), cmd.upper()
        if c in "ML":
            nx, ny = float(tok[i]) + (x if rel else 0), float(tok[i + 1]) + (y if rel else 0); i += 2
            if c == "M": out.append([[(nx, ny)], False]); cmd = "l" if rel else "L"
            else: out[-1][0].append((nx, ny))
            x, y = nx, ny
        elif c == "H": x = float(tok[i]) + (x if rel else 0); i += 1; out[-1][0].append((x, y))
        elif c == "V": y = float(tok[i]) + (y if rel else 0); i += 1; out[-1][0].append((x, y))
        else:
            k = 3 if c == "C" else 2
            p = [(x, y)] + [(float(tok[i + 2 * j]) + (x if rel else 0), float(tok[i + 2 * j + 1]) + (y if rel else 0)) for j in range(k)]; i += 2 * k
            for s in range(1, steps + 1):
                t = s / steps; q = p
                while len(q) > 1: q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(q, q[1:])]
                out[-1][0].append(q[0])
            x, y = p[-1]
    return out


def _add(data, material, z=0, at=(0, 0), turn=0, smooth=True):
    o = bpy.data.objects.new("o", data)
    data.materials.append(mat(material))
    bpy.context.collection.objects.link(o)
    o.location = (at[0], -at[1], z)
    o.rotation_euler = (0, 0, -math.radians(turn))
    return o


def _curve(paths, flat):
    c = bpy.data.curves.new("c", "CURVE")
    c.dimensions = "2D" if flat else "3D"
    for pts, closed in paths:
        if len(pts) > 2 and math.dist(pts[0], pts[-1]) < 1e-4: pts, closed = pts[:-1], True
        s = c.splines.new("POLY")
        s.points.add(len(pts) - 1)
        for a, b in zip(s.points, pts): a.co = (b[0], -b[1], 0, 1)
        s.use_cyclic_u = closed or flat
    return c


def plate(d, material, z=0, h=2.0, bevel=0.9, at=(0, 0), turn=0):
    """A closed shape cut from sheet, `h` thick, with a rounded edge."""
    c = _curve(sample(d), True)
    c.fill_mode = "BOTH"
    c.extrude = max(0.01, h / 2 - bevel); c.bevel_depth = bevel; c.offset = -bevel; c.bevel_resolution = 4
    return _add(c, material, z + h / 2, at, turn)


def tube(d, r, material, z=0, at=(0, 0), turn=0, squash=1):
    """A wire along a path."""
    c = _curve(sample(d, 20), False)
    c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True
    o = _add(c, material, z, at, turn); o.scale[2] = squash
    return o


def ball(x, y, r, material, z=0, sx=1, sy=1, sz=1, turn=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(x, -y, z))
    o = bpy.context.object; o.scale = (sx, sy, sz); o.rotation_euler = (0, 0, -math.radians(turn))
    bpy.ops.object.shade_smooth(); o.data.materials.append(mat(material))
    return o


def ring(x, y, r, w, material, z=0, squash=1):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=w, major_segments=128, minor_segments=20, location=(x, -y, z))
    o = bpy.context.object; o.scale[2] = squash
    bpy.ops.object.shade_smooth(); o.data.materials.append(mat(material))
    return o


def circle(x, y, r):
    k = r * 0.5523
    return f"M{x + r} {y}C{x + r} {y + k} {x + k} {y + r} {x} {y + r}C{x - k} {y + r} {x - r} {y + k} {x - r} {y}C{x - r} {y - k} {x - k} {y - r} {x} {y - r}C{x + k} {y - r} {x + r} {y - k} {x + r} {y}Z"


def star(x, y, r, inner=0.5, points=5, turn=0):
    v = [(x + (r if i % 2 == 0 else r * inner) * math.sin(math.radians(turn) + i * math.pi / points), y - (r if i % 2 == 0 else r * inner) * math.cos(math.radians(turn) + i * math.pi / points)) for i in range(points * 2)]
    return "M" + "L".join(f"{a:.3f} {b:.3f}" for a, b in v) + "Z"


def clear():
    for o in list(bpy.data.objects):
        if o.type not in ("CAMERA", "LIGHT"): bpy.data.objects.remove(o)


def studio():
    s = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    s.render.engine = "CYCLES"
    # the processor, not the graphics chip: a running game on the same chip can make a render fail half way
    s.cycles.device = "CPU"; s.cycles.samples = 40; s.cycles.use_denoising = True
    s.render.film_transparent = True
    s.render.image_settings.file_format = "PNG"; s.render.image_settings.color_mode = "RGBA"
    s.view_settings.view_transform = "Standard"
    s.view_settings.look = "None"
    cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"; cam.clip_end = 2000
    o = bpy.data.objects.new("cam", cam); s.collection.objects.link(o); s.camera = o
    # one warm key from the top left, a dim cool rim, and a room with bright and dark sides for the metal to mirror
    def sun(power, angle, direction, colour):
        l = bpy.data.lights.new("sun", "SUN"); l.energy = power; l.angle = angle; l.color = colour
        k = bpy.data.objects.new("sun", l); s.collection.objects.link(k)
        k.rotation_euler = __import__("mathutils").Vector(direction).to_track_quat("-Z", "Y").to_euler()
    sun(3.0, 0.35, (0.55, -0.75, -0.9), (1, 0.93, 0.82))
    sun(0.6, 0.8, (-0.8, 0.6, -0.5), (0.65, 0.75, 1))
    w = s.world or bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links; n.clear()
    geo, dot, ramp, bg, out = (n.new(t) for t in ("ShaderNodeTexCoord", "ShaderNodeVectorMath", "ShaderNodeValToRGB", "ShaderNodeBackground", "ShaderNodeOutputWorld"))
    dot.operation = "DOT_PRODUCT"; dot.inputs[1].default_value = (-0.45, 0.68, 0.58)
    ramp.color_ramp.elements[0].position = 0.0; ramp.color_ramp.elements[0].color = (0.02, 0.015, 0.012, 1)
    ramp.color_ramp.elements[1].position = 1.0; ramp.color_ramp.elements[1].color = (1.0, 0.95, 0.86, 1)
    for p, c in ((0.35, (0.10, 0.08, 0.07, 1)), (0.62, (0.32, 0.27, 0.22, 1)), (0.8, (0.62, 0.54, 0.44, 1))):
        ramp.color_ramp.elements.new(p).color = c
    half = n.new("ShaderNodeMath"); half.operation = "MULTIPLY_ADD"; half.inputs[1].default_value = 0.5; half.inputs[2].default_value = 0.5
    l.new(geo.outputs["Generated"], dot.inputs[0]); l.new(dot.outputs["Value"], half.inputs[0]); l.new(half.outputs[0], ramp.inputs[0])
    l.new(ramp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.25; l.new(bg.outputs[0], out.inputs[0])


def shoot(path, w, h, px):
    """Renders the rectangle 0,0..w,h at `px` pixels a unit."""
    s = bpy.context.scene
    s.camera.location = (w / 2, -h / 2, 400); s.camera.data.ortho_scale = max(w, h)
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = round(w * px), round(h * px), 100
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    clear()
