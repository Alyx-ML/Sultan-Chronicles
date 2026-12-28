"""Frames, medallions and fittings, in CSS pixels."""
from kit import *


def leaf(x, y, turn, s=1, m="gold", z=0):
    plate(f"M0 {-9 * s}C{4 * s} {-4 * s} {4.5 * s} {1 * s} 0 {4 * s}C{-4.5 * s} {1 * s} {-4 * s} {-4 * s} 0 {-9 * s}Z", m, z, 2.4 * s, .9 * s, (x, y), turn)


def medal(size, ornate):
    c, r = size / 2, size / 2 - (9 if ornate else 3.2)
    if ornate:
        for i in range(24): leaf(c + (r + 1) * math.sin(i * math.pi / 12), c - (r + 1) * math.cos(i * math.pi / 12), i * 15, 1.02 if i % 2 == 0 else .8, "gold" if i % 2 == 0 else "gold2", 0)
    ring(c, c, r, 3 if ornate else 2.3, "gold", 4); ring(c, c, r - (5 if ornate else 3.9), 1.5 if ornate else 1.1, "gold2", 3)
    n = 40 if ornate else 28
    if ornate:
        for i in range(n): ball(c + (r - 3) * math.cos(i * 2 * math.pi / n), c + (r - 3) * math.sin(i * 2 * math.pi / n), 1.05, "gold", 5)


def frame():
    """Nine-slice: 96 square, 30 at the corners."""
    tube("M3 3H93V93H3Z", 2.4, "gold", 2); tube("M7.500 7.500H88.500V88.500H7.500Z", 1, "gold2", 2)
    for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        X = lambda v: 48 + sx * (v - 48)
        Y = lambda v: 48 + sy * (v - 48)
        plate(f"M{X(1)} {Y(1)}H{X(19)}C{X(19)} {Y(6)} {X(21)} {Y(8)} {X(26)} {Y(9)}C{X(20)} {Y(12)} {X(15)} {Y(11)} {X(13)} {Y(13)}C{X(11)} {Y(15)} {X(12)} {Y(20)} {X(9)} {Y(26)}C{X(8)} {Y(21)} {X(6)} {Y(19)} {X(1)} {Y(19)}Z", "gold", 2.5, 3.4, 1.3)
        ball(X(7.6), Y(7.6), 3.4, "red", 6, sz=.7); ring(X(7.6), Y(7.6), 3.7, .9, "gold", 6)


EDGE = "C{a} 4 {b} 20 {c} 30C{d} 41 {e} 52 {f} 53"


def plaque(flip):
    """Corner plate, 140 x 60: stretches over the first 60, then sweeps up to the screen edge."""
    X = lambda v: 140 - v if flip else v
    d = f"M{X(0)} -6H{X(134)}C{X(126)} 2 {X(124)} 14 {X(116)} 28C{X(108)} 42 {X(96)} 51 {X(78)} 52H{X(0)}Z"
    plate(d, "lacquer", -4, 4, .6)
    tube(f"M{X(0)} 52H{X(78)}C{X(96)} 51 {X(108)} 42 {X(116)} 28C{X(124)} 14 {X(126)} 2 {X(134)} -6", 2.6, "gold", 2)
    tube(f"M{X(0)} 46.500H{X(77)}C{X(92)} 46 {X(103)} 38 {X(111)} 25C{X(118)} 12 {X(120)} 3 {X(127)} -6", .9, "gold2", 1)
    # scroll where the edge turns up
    tube(f"M{X(74)} 52C{X(88)} 60 {X(106)} 55 {X(108)} 44C{X(109)} 36 {X(99)} 34 {X(97)} 40C{X(96)} 44 {X(101)} 46 {X(103)} 43", 2, "gold", 4)
    leaf(X(112), 45, 130 if not flip else -130, .95, "gold", 4); ball(X(101.5), 41.5, 1.9, "red", 6)


def desk_end():
    """Right end of the command panel, 132 x 150: the bar's curl turned over, then straight down to the screen edge."""
    d = "M0 10H78C96 11 105 19 111 32C117 45 118 58 118 78V160H0Z"
    plate(d, "lacquer", -4, 4, .6)
    tube("M-6 10H78C96 11 105 19 111 32C117 45 118 58 118 78V160", 2.6, "gold", 2)
    tube("M-6 15.500H77C92 16 101 24 106 36C111 47 112.500 60 112.500 78V160", .9, "gold2", 1)
    tube("M74 10C88 2 106 7 108 18C109 26 99 28 97 22C96 18 101 16 103 19", 2, "gold", 4)
    leaf(112, 17, 50, .95, "gold", 4); ball(101.5, 20.5, 1.9, "red", 6)


def dock():
    """Cradle around the four map buttons: 440 x 72."""
    plate("M22 80C14 60 28 40 58 40C74 40 78 20 100 20H340C362 20 366 40 382 40C412 40 426 60 418 80Z", "lacquer", -4, 4, .6)
    tube("M20 74C12 56 30 40 58 40C74 40 78 20 100 20H340C362 20 366 40 382 40C410 40 428 56 420 74", 2.6, "gold", 2)
    tube("M28 74C22 60 36 46 60 46C78 46 82 26 102 26H338C358 26 362 46 380 46C404 46 418 60 412 74", .9, "gold2", 1)
    for s in (1, -1):
        X = lambda v: 220 + s * (v - 220)
        tube(f"M{X(20)} 74C{X(4)} 72 {X(2)} 56 {X(13)} 53C{X(22)} 51 {X(25)} 62 {X(17)} 64C{X(13)} 65 {X(11)} 61 {X(14)} 59", 2.1, "gold", 4)
        ball(X(16.5), 59.5, 2, "red", 6); leaf(X(6), 49, -35 * s, .9, "gold", 3)


def arch():
    """Frame of a build order: 84 x 100."""
    d = "M5 96V34C5 24 18 21 42 4C66 21 79 24 79 34V96Z"
    plate(d, "lacquer", -4, 4, .6); tube(d, 2, "gold", 2); tube("M10 91.500V37C10 29 22 26 42 11C62 26 74 29 74 37V91.500Z", .8, "gold2", 1)
    ball(42, 4.5, 3.4, "gold", 5); ball(42, 4.5, 1.6, "red", 8)
    for x in (6, 78): ball(x, 95, 3.4, "gold", 5)


def flag(path):
    """A realm's banner in the wind: 120 x 84."""
    n, m = 120, 40
    wave = lambda u, v: (3.2 * math.sin(u * 8.2 + v * 1.1) * (0.35 + .65 * u), 1.6 * math.sin(u * 8.2 + .5) * (0.3 + .7 * u))
    verts, faces, uvs = [], [], []
    for j in range(m + 1):
        for i in range(n + 1):
            u, v = i / n, j / m; dz, dy = wave(u, v)
            verts.append((4 + 112 * u, -(6 + 72 * v + dy), dz)); uvs.append((u, 1 - v))
    for j in range(m):
        for i in range(n):
            a = j * (n + 1) + i; faces.append((a, a + n + 1, a + n + 2, a + 1))
    me = bpy.data.meshes.new("flag"); me.from_pydata(verts, [], faces); layer = me.uv_layers.new()
    for p in me.polygons:
        p.use_smooth = True
        for k, v in zip(p.loop_indices, p.vertices): layer.data[k].uv = uvs[v]
    cloth = bpy.data.materials.new("cloth"); cloth.use_nodes = True
    nodes, links = cloth.node_tree.nodes, cloth.node_tree.links; b = nodes["Principled BSDF"]; image = nodes.new("ShaderNodeTexImage"); image.image = bpy.data.images.load(path)
    links.new(image.outputs["Color"], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .75; b.inputs["Specular IOR Level"].default_value = .25
    me.materials.append(cloth); bpy.context.collection.objects.link(bpy.data.objects.new("flag", me))


def dial():
    """Half a clock face, 150 x 84, centre at 75,76. The segments show through from behind."""
    arc = lambda r: f"M{75 - r} 76C{75 - r} {76 - r * .5523} {75 - r * .5523} {76 - r} 75 {76 - r}C{75 + r * .5523} {76 - r} {75 + r} {76 - r * .5523} {75 + r} 76"
    tube(arc(69), 3.2, "gold", 3); tube(arc(63.5), 1, "gold2", 2); tube(arc(27), 1.5, "gold", 2)
    for i in range(6):
        a = math.radians(180 - i * 36)
        tube(f"M{75 + 27 * math.cos(a):.2f} {76 - 27 * math.sin(a):.2f}L{75 + 66 * math.cos(a):.2f} {76 - 66 * math.sin(a):.2f}", 1.2, "gold", 2)
        ball(75 + 69 * math.cos(a), 76 - 69 * math.sin(a), 4, "gold", 5, sz=.8)
    tube("M2 78.500H148", 3, "gold", 4)
    for x in (4, 146): ball(x, 78.5, 4.6, "gold", 5)


def needle():
    """Points up; turns about 12,60. 24 x 72."""
    plate("M12 2L16 40H8Z", "steel", 2, 3, 1); plate("M12 2L14 22H10Z", "red", 4.6, 1.4, .4)
    ball(12, 60, 11, "gold2", 0, sz=.4); ring(12, 60, 10, 1.7, "gold", 3); plate(star(12, 60, 7, .6, 8), "gold", 4, 2.6, .8); plate("M10 56L11 36H13L14 56Z", "steel", 3, 2, .6)


def primary():
    """Gold button, 120 x 40, ends 26."""
    d = "M4 20C10 17 12 5 24 4H96C108 5 110 17 116 20C110 23 108 35 96 36H24C12 35 10 23 4 20Z"
    plate(d, "gold", 0, 7, 2.6)
    tube("M13 20C17 17 19 9.500 26 9H94C101 9.500 103 17 107 20C103 23 101 30.500 94 31H26C19 30.500 17 23 13 20Z", .55, "gold2", 7)


def nameplate():
    """Small brass label, 80 x 24, ends 14."""
    d = "M2 12C6 11 7 3 13 2.500H67C73 3 74 11 78 12C74 13 73 21 67 21.500H13C7 21 6 13 2 12Z"
    plate(d, "lacquer", 0, 3, .6); tube(d, 1.2, "gold", 2.6)


PIECES = {
    "medal": (48, 48, 4, lambda: medal(48, False)), "medal-large": (92, 92, 4, lambda: medal(92, True)),
    "frame": (96, 96, 3, frame), "plaque-left": (140, 62, 3, lambda: plaque(False)), "plaque-right": (140, 62, 3, lambda: plaque(True)),
    "dock": (440, 72, 3, dock), "desk-end": (132, 150, 3, desk_end), "arch": (84, 100, 3, arch), "dial": (150, 84, 4, dial), "needle": (24, 72, 4, needle), "primary": (120, 40, 3, primary), "nameplate": (80, 24, 3, nameplate),
}
