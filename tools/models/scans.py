"""Blender -b --factory-startup --disable-autoexec -P tools/models/scans.py -- MODELS OUT
Pictures twigs, leaves and grass of the scanned plants of Poly Haven (CC0) from above or from the side: OUT/NAME.png and NAME-normal.png.
MODELS holds a folder with the .blend and its 1k pictures for each of them, see CREDITS.md."""
import os, sys, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio import *
import numpy as np

src, out = sys.argv[sys.argv.index("--") + 1:][:2]
os.makedirs(out, exist_ok=True)
reset()
s = bpy.context.scene
w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 1.2
c = bpy.data.cameras.new("c"); c.type = "ORTHO"; co = bpy.data.objects.new("c", c); co.location = (0, 0, 40); c.clip_end = 100; s.collection.objects.link(co); s.camera = co
s.render.resolution_x = s.render.resolution_y = 512; s.render.film_transparent = True; s.render.image_settings.color_mode = "RGBA"; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 48
_loaded = {}


def scan(asset, name):
    if (asset, name) not in _loaded:
        with bpy.data.libraries.load(f"{src}/{asset}/{asset}.blend", link=False) as (a, b): b.objects = [name]
        _loaded[asset, name] = b.objects[0]
    return _loaded[asset, name]


def skin(asset, name, normal):
    key = f"{name}|{normal}"
    if key in bpy.data.materials: return bpy.data.materials[key]
    m = bpy.data.materials.new(key); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.remove(N["Principled BSDF"])
    find = lambda k: next(iter(glob.glob(f"{src}/{asset}/textures/{name}_{k}_1k.*") + (glob.glob(f"{src}/{asset}/textures/{asset}_{k}_1k.*"))), None)
    def tex(f, raw):
        t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(f, check_existing=True)
        if raw: t.image.colorspace_settings.name = "Non-Color"
        return t.outputs[0]
    e = N.new("ShaderNodeEmission" if normal else "ShaderNodeBsdfDiffuse")
    if normal:
        g = N.new("ShaderNodeNewGeometry"); x = N.new("ShaderNodeVectorMath"); x.operation = "MULTIPLY_ADD"; x.inputs[1].default_value = x.inputs[2].default_value = (.5, .5, .5)
        n = find("nor_gl"); v = g.outputs["Normal"]
        if n:
            nm = N.new("ShaderNodeNormalMap"); L.new(tex(n, True), nm.inputs["Color"]); v = nm.outputs[0]
        L.new(v, x.inputs[0]); L.new(x.outputs[0], e.inputs[0])
    else:
        d = find("diff"); print("  ", name, "->", d and os.path.basename(d))
        if d: L.new(tex(d, False), e.inputs[0])
        else: e.inputs[0].default_value = (.12, .08, .05, 1)
    last = e.outputs[0]; a = find("alpha") if any(k in name for k in ("twig", "leaves", "shrub", "grass", "fern")) else None
    if a:
        t, mx = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeMixShader"); L.new(tex(a, True), mx.inputs[0]); L.new(t.outputs[0], mx.inputs[1]); L.new(last, mx.inputs[2]); last = mx.outputs[0]
    L.new(last, N["Material Output"].inputs[0]); return m


def picture(title, parts, turn=None, near=None, fill=.97, foot=False):
    """parts: [(asset, object, place)]; near: (point, radius) keeps only what lies in that ball. turn: brings the side to be seen to the top."""
    turn = turn or Matrix.Identity(3); objs, lo, hi = [], V((1e9,) * 3), V((-1e9,) * 3)
    for asset, name, place in parts:
        o = scan(asset, name); me = o.data.copy()
        mats = [m.name.split(".")[0] if m else asset for m in o.data.materials]
        co_ = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co_); co_ = co_.reshape(-1, 3)
        if near:
            import bmesh
            bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
            far = np.linalg.norm(co_ - np.array(near[0]), axis=1) > near[1]
            bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(far)[0]], context="VERTS"); bm.to_mesh(me); bm.free()
            co_ = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co_); co_ = co_.reshape(-1, 3)
        q = bpy.data.objects.new("part", me); s.collection.objects.link(q); at = place if isinstance(place, Matrix) else Matrix.Translation(place); q.matrix_world = turn.to_4x4() @ at; objs.append((q, asset, mats))
        w4 = np.array(turn.to_4x4() @ at); p = co_ @ w4[:3, :3].T + w4[:3, 3]
        lo = V(map(min, lo, p.min(0))); hi = V(map(max, hi, p.max(0)))
    size = max(hi.x - lo.x, hi.y - lo.y) / fill; mid = (lo + hi) / 2
    co.location = (mid.x, lo.y + size / 2 - size * .004 if foot else mid.y, hi.z + 5); c.ortho_scale = size
    for normal in (False, True):
        for q, asset, mats in objs:
            for i, m in enumerate(mats): q.data.materials[i] = skin(asset, m, normal)  # clear() would forget which face wears which
        s.cycles.samples = 16 if normal else 96; s.view_settings.view_transform = "Raw" if normal else "Standard"
        s.render.filepath = f"{out}/{title}{'-normal' if normal else ''}.png"; bpy.ops.render.render(write_still=True)
    for q, *_ in objs: me = q.data; bpy.data.objects.remove(q); bpy.data.meshes.remove(me)
    print("picture", title, round(size, 2), flush=True)


up = Matrix.Rotation(-math.pi / 2, 3, "X")  # seen from the front, its top at the top of the picture
O = (0, 0, 0)
def bough(seed):
    """A whole branch: twigs in pairs along a stem, shorter towards its tip."""
    r = random.Random(seed); f = "fir_tree_01"; names = [f"{f}_twig_main_{k}_LOD1" for k in "ac"]; parts = [(f, names[0], Matrix.Translation((0, 3.1, .1)) @ Matrix.Scale(.8, 4))]
    for i in range(7):
        y = i * .5; size = (1.0 - i * .075) * r.uniform(.9, 1.08) * (.72 if i == 0 else 1)
        for side in (-1, 1): parts.append((f, r.choice(names), Matrix.Translation((0, y + r.uniform(0, .2), -.02 * i)) @ Matrix.Rotation(-side * (1.02 - i * .05 + r.uniform(-.08, .08)), 4, "Z") @ Matrix.Rotation(r.uniform(-.25, .25), 4, "Y") @ Matrix.Scale(size, 4)))
        parts.append((f, names[1], Matrix.Translation((0, y, .05)) @ Matrix.Rotation(r.uniform(-.2, .2), 4, "Z") @ Matrix.Scale(.7, 4)))
    return parts


picture("fir0", bough(1)); picture("fir1", bough(2))


def cluster(seed, names, asset, count, wide, size):
    """Twigs that spread from the middle of a ball to all sides, the way the end of a branch looks from outside."""
    r = random.Random(seed); parts = []
    for i in range(count):
        a = i * 2.39996 + r.uniform(-.3, .3); d = math.sqrt((i + .5) / count)
        lie = r.uniform(.15, .5) + (1 - d) * .7
        go = wide * (d * .95 - .42)  # the inner twigs start behind the middle and cover it
        m = Matrix.Translation((math.cos(a) * go, math.sin(a) * go, (1 - d * d) * wide * .6)) @ Matrix.Rotation(a - math.pi / 2, 4, "Z") @ Matrix.Rotation(lie, 4, "X") @ Matrix.Rotation(r.uniform(-.5, .5), 4, "Y") @ Matrix.Scale(size * r.uniform(.8, 1.15), 4)
        parts.append((asset, r.choice(names), m))
    return parts


t = "tree_small_02"; names = [f"{t}_leaves_{k}_LOD0" for k in "abc"]
picture("broad0", cluster(1, names, t, 46, .42, 1)); picture("broad1", cluster(2, names, t, 34, .36, 1))
t = "island_tree_02"; names = [f"island_tree_leaves_{k}_LOD0" for k in "abc"]
picture("thick0", cluster(3, names, t, 60, .32, 1)); picture("thick1", cluster(4, names, t, 44, .27, 1))
half = Matrix.Rotation(-.75, 3, "X")
for k in "abcd": picture(f"shrub{k}", [("shrub_02", f"shrub_02_{k}_LOD0", O)], half)
r = random.Random(5); g = "grass_medium_01"; h = "grass_medium_02"
some = lambda names, a, n, wide: [(a, r.choice(names), (r.uniform(-1, 1) * wide, r.uniform(-.08, .08), 0)) for _ in range(n)]
picture("grass0", some([f"{g}_tall_{k}_LOD0" for k in "abc"] + [f"{g}_mid_a_LOD0"], g, 13, .13), up, foot=True)
picture("grass1", some([f"{h}_{k}" for k in "cde"], h, 5, .15), up, foot=True)
picture("grass2", some([f"{g}_large_{k}_LOD0" for k in "abc"] + [f"{g}_mid_{k}_LOD0" for k in "ab"], g, 7, .14), up, foot=True)
picture("fern", [("fern_02", "fern_02_b", O)], half)
