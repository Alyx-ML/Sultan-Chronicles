"""Blender -b --factory-startup -P tools/models/foliage.py -- OUT
Models twigs, leaves, needles, fronds and grass and pictures them from above: OUT/leaves.png (with alpha) and OUT/leaves-normal.png.
wild.py turns them into the files of the game. The sheet is 4 by 4 cells; colours are neutral, the game tints them."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio import *

out = sys.argv[sys.argv.index("--") + 1]
os.makedirs(out, exist_ok=True)
reset()
R = random.Random(7)
verts, faces, tones = [], [], []


def poly(pts, tone):
    b = len(verts); verts.extend(pts); faces.append(tuple(range(b, b + len(pts)))); tones.append(tone)


def leaf(p, d, size, wide, tone, lobes=0, z=0.0):
    """A leaf folded along its rib and curled down at the tip."""
    d = V(d).normalized(); up = V((R.uniform(-.55, .55), R.uniform(-.55, .55), 1)).normalized()
    side = d.cross(up).normalized(); up = side.cross(d).normalized(); p = V(p) + V((0, 0, z))
    n = 9 if lobes else 5
    for s in (-1, 1):
        last = None
        for i in range(n + 1):
            t = i / n
            w = math.sin(math.pi * min(1, t * .92 + .06) ** .8) * wide * (1 + (0.28 * (1 if i % 2 else -1) if lobes and 0 < i < n else 0))
            rib = p + d * size * t - up * size * .28 * t * t
            rim = rib + side * s * w * size + up * w * size * .35
            if last: poly([last[0], rib, rim, last[1]], tone * (1.0 if s > 0 else .86))
            last = (rib, rim)


def stem(a, b, r, tone):
    a, b = V(a), V(b); s = (b - a).cross(V((0, 0, 1))).normalized() * r
    poly([a - s, a + s, b + s * .5, b - s * .5], tone)
    poly([a - s, a + V((0, 0, r)), b + V((0, 0, r * .5)), b - s * .5], tone * 1.2)


def bough(cx, cy, seed):
    """A flat fir bough growing upwards in its cell."""
    R.seed(seed)
    def twig(a, d, long, r):
        a, d = V(a), V(d).normalized(); b = a + d * long
        stem(a, b, r, .30)
        k = int(long / .0062)
        for i in range(k):
            t = i / k
            for s in (-1, 1):
                q = a + d * long * t; side = V((-d.y, d.x, 0)) * s
                nd = (d * R.uniform(.55, .95) + side * R.uniform(.6, 1) + V((0, 0, R.uniform(-.1, .5)))).normalized()
                l = R.uniform(.030, .046) * (1 - .45 * t); w = side.cross(V((0, 0, 1))).normalized() * .0034
                tip = q + nd * l
                poly([q - w, q + w, tip], R.uniform(.55, .9) + .28 * t)
    root = V((cx + .5, cy + .015, 0)); twig(root, (0, 1, 0), .93, .009)
    for i in range(15):
        t = .05 + i / 15 * .86
        for s in (-1, 1):
            l = .47 * (1 - t) ** .75 * R.uniform(.82, 1.06) + .03
            q = root + V((0, .93 * t + R.uniform(-.012, .012), R.uniform(-.02, .0)))
            d = V((s * R.uniform(.78, .95), .62, R.uniform(-.12, .05)))
            twig(q, d, min(l, .44), .005)
            if l > .2:
                m = q + d.normalized() * l * .45
                twig(m, (s * .35, 1, 0), l * .42, .004)


def cluster(cx, cy, seed, many, size, wide, lobes):
    """Twigs with leaves that fill the cell, lighter towards the viewer."""
    R.seed(seed); c = V((cx + .5, cy + .5, 0))
    for i in range(9):
        a = i / 9 * math.tau + R.uniform(-.3, .3); stem(c, c + V((math.cos(a), math.sin(a), 0)) * .36, .007, .35)
    for i in range(many):
        a = i * 2.39996; far = .395 * math.sqrt((i + .5) / many) * R.uniform(.88, 1.06); far *= .86 + .14 * math.sin(a * 5 + seed)
        z = (1 - far / .42) * .10 + R.uniform(-.05, .05)
        q = c + V((math.cos(a) * far, math.sin(a) * far, 0)); turn = a + R.uniform(-.9, .9)
        s = size * R.uniform(.75, 1.15); q -= V((math.cos(turn), math.sin(turn), 0)) * s * .35
        leaf(q, (math.cos(turn), math.sin(turn), R.uniform(-.15, .35)), s, wide, R.uniform(.55, .95) + z * 1.4, lobes, z)


def frond(cx, cy):
    """A palm frond along x, two cells wide."""
    R.seed(3); at = lambda t: V((cx + .02 + t * 1.93, cy + .5, .03))
    for i in range(24): stem(at(i / 24), at((i + 1) / 24), .012 * (1 - i / 30), .85)
    for i in range(92):
        t = .05 + i / 92 * .95; l = .53 * math.sin(math.pi * (.13 + t * .80)) ** .7
        for s in (-1, 1):
            q = at(min(1, t)); d = V((.62 + .75 * t + R.uniform(-.06, .06), s, 0)).normalized(); l2 = min(l * R.uniform(.88, 1.05), .47 / abs(d.y)); side = V((-d.y, d.x, 0)) * .0115
            tone = R.uniform(.6, .95); mid = q + d * l2 * .45 + V((0, 0, .02)); tip = q + d * l2 - V((0, 0, .06))
            poly([q - side * .6, q + V((0, 0, .008)), mid + V((0, 0, .008)), mid - side], tone); poly([q + V((0, 0, .008)), q + side * .6, mid + side, mid + V((0, 0, .008))], tone * .8)
            poly([mid - side, mid + side, tip], tone * .95)


def grass(cx, cy, seed, blades, ears=0, spread=.30):
    R.seed(seed)
    for i in range(blades):
        x = R.uniform(-1, 1); q = V((cx + .5 + x * .27, cy + .004, R.uniform(-.1, .1))); lean = x * spread + R.uniform(-.13, .13); high = R.uniform(.45, .95) * (1 - .3 * abs(x)); w = R.uniform(.006, .0115); tone = R.uniform(.5, 1.0)
        pts = [q + V((lean * (t ** 1.8), high * (t - .10 * t * t), 0)) for t in [k / 6 for k in range(7)]]
        for k in range(6):
            a, b = w * (1 - (k / 6) ** 2), w * (1 - ((k + 1) / 6) ** 2); shade_ = tone * (.5 + .5 * (k + 1) / 6)
            poly([pts[k] - V((a, 0, 0)), pts[k] + V((a, 0, a)), pts[k + 1] + V((b, 0, b)), pts[k + 1] - V((b, 0, 0))], shade_)
        if i < ears:
            d = (pts[-1] - pts[-2]).normalized(); s = V((-d.y, d.x, 0))
            for k in range(9):
                for sd in (-1, 1):
                    e = pts[-1] - d * (.13 - k * .015); poly([e, e + d * .013 + s * sd * .017, e + d * .036 + s * sd * .007], R.uniform(.85, 1.1))
                    if ears > 15: poly([e + d * .03, e + d * .031 + s * sd * .002, e + d * .085 + s * sd * .03], .8)


# columns from the left, rows from the bottom; wild.py paints the bark into the first three cells
grass(3, 0, 11, 95); grass(0, 1, 12, 70, 12, .36); grass(1, 1, 13, 46, 34, .16)
cluster(2, 1, 14, 230, .115, .34, 0); cluster(3, 1, 15, 150, .135, .27, 0)
frond(0, 2); cluster(2, 2, 16, 120, .165, .30, 0); cluster(3, 2, 17, 190, .125, .36, 0)
bough(0, 3, 18); bough(1, 3, 19); cluster(2, 3, 20, 135, .165, .30, 1); cluster(3, 3, 21, 150, .155, .32, 1)

me = bpy.data.meshes.new("leaves"); me.from_pydata([tuple(v) for v in verts], [], faces)
at = me.attributes.new("tone", "FLOAT", "FACE"); at.data.foreach_set("value", tones)
o = bpy.data.objects.new("leaves", me); s = bpy.context.scene; s.collection.objects.link(o)


def surface(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links
    N.remove(N["Principled BSDF"]); e = N.new("ShaderNodeEmission" if kind == "normal" else "ShaderNodeBsdfDiffuse")
    if kind == "normal":
        g = N.new("ShaderNodeNewGeometry"); x = N.new("ShaderNodeVectorMath"); x.operation = "MULTIPLY_ADD"; x.inputs[1].default_value = x.inputs[2].default_value = (.5, .5, .5)
        L.new(g.outputs["Normal"], x.inputs[0]); L.new(x.outputs[0], e.inputs[0])
    else:
        a = N.new("ShaderNodeAttribute"); a.attribute_name = "tone"
        r = N.new("ShaderNodeValToRGB"); q = r.color_ramp.elements; q[0].position, q[0].color = .3, (.22, .20, .20, 1); q[1].position, q[1].color = 1.0, (.92, .86, .74, 1); k = q.new(.65); k.color = (.52, .53, .50, 1)
        L.new(a.outputs["Fac"], r.inputs[0]); L.new(r.outputs[0], e.inputs[0])
    L.new(e.outputs[0], N["Material Output"].inputs[0]); return m


w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 1.15
c = bpy.data.cameras.new("c"); c.type = "ORTHO"; c.ortho_scale = 4; co = bpy.data.objects.new("c", c); co.location = (2, 2, 5); s.collection.objects.link(co); s.camera = co
s.render.resolution_x = s.render.resolution_y = 2048; s.render.film_transparent = True; s.render.image_settings.color_mode = "RGBA"; s.cycles.max_bounces = 3
for kind, samples, view in (("color", 64, "Standard"), ("normal", 16, "Raw")):
    me.materials.clear(); me.materials.append(surface(kind)); s.cycles.samples = samples; s.view_settings.view_transform = view
    s.render.filepath = f"{out}/leaves{'' if kind == 'color' else '-normal'}.png"; bpy.ops.render.render(write_still=True)
print("done", len(faces))
