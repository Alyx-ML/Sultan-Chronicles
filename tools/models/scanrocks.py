"""Blender -b --factory-startup --disable-autoexec -P tools/models/scanrocks.py -- MODELS OUT
Light versions of the scanned rocks of Poly Haven (CC0). Writes public/models/rock.webp, rock-normal.webp and public/data/rock-models.json; a picture of them goes to OUT."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio import *
import numpy as np

src, out = sys.argv[sys.argv.index("--") + 1:][:2]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
reset()
# name: scan, object, triangles, width on the map, turn, corner of the sheet and its side (in 512ths of 2048)
ROCKS = dict(
    cliff0=("namaqualand_cliff_01", "namaqualand_cliff_01_LOD3", 900, 62, math.pi, (0, 2, 2)), cliff1=("rock_face_01", "rock_face_01", 800, 54, math.pi, (2, 2, 2)), cliff2=("rock_face_02", "rock_face_02", 800, 46, math.pi, (0, 0, 2)),
    boulder0=("namaqualand_boulder_02", "namaqualand_boulder_02_LOD3", 130, 25, 0, (2, 0, 1)), boulder1=("namaqualand_boulder_04", "namaqualand_boulder_04_LOD3", 130, 21, 0, (3, 0, 1)), boulder2=("boulder_01", "boulder_01_LOD0", 130, 20, 0, (2, 1, 1)), boulder3=("rock_07", "rock_07_LOD3", 110, 20, 0, (3, 1, 1)))
N = 2048; sheets = [np.full((N, N, 3), .5, np.float32), np.tile(np.array([.5, .5, 1], np.float32), (N, N, 1))]
parts = {}; x_at = 0
for name, (asset, obj, faces, wide, turn, (cx, cy, k)) in ROCKS.items():
    with bpy.data.libraries.load(f"{src}/{asset}/{asset}.blend", link=False) as (a, b): b.objects = [obj]
    o = b.objects[0]; bpy.context.scene.collection.objects.link(o); o.modifiers.clear(); o.matrix_world = Matrix.Identity(4)
    bpy.context.view_layer.objects.active = o
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    m = o.modifiers.new("d", "DECIMATE"); m.ratio = faces / tris; m.use_collapse_triangulate = True
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    co = np.array([v.co for v in me.vertices]); lo, hi = co.min(0), co.max(0); size = wide / (hi[0] - lo[0])
    me.transform(Matrix.Rotation(turn, 4, "Z") @ Matrix.Scale(size, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.update(); me.calc_loop_triangles(); uv = me.uv_layers[0].data
    known, p, n, t, idx = {}, [], [], [], []
    for tri in me.loop_triangles:
        for li, vi in zip(tri.loops, tri.vertices):
            w = uv[li].uv; key = (vi, round(w.x, 4), round(w.y, 4))
            if key not in known:
                known[key] = len(p) // 3; v, no = me.vertices[vi].co, me.vertices[vi].normal
                p += [round(v.x * 100), round(v.z * 100), round(v.y * 100)]; n += [round(no.x * 100), round(no.z * 100), round(no.y * 100)]
                t += [round((cx + (w.x % 1.00001) * k) / 4 * 20000), round((cy + (w.y % 1.00001) * k) / 4 * 20000)]
            idx.append(known[key])
    parts[name] = dict(positions=p, normals=n, uvs=t, indices=idx, lamps=[])
    print(name, tris, "->", len(idx) // 3, "size", ((hi - lo) * size).round(1), flush=True)
    s = k * 512
    for sheet, kind in zip(sheets, ("diff_1k.jpg", "nor_gl_1k.exr")):
        im = bpy.data.images.load(f"{src}/{asset}/textures/{asset}_{kind}"); 
        if kind.startswith("nor"): im.colorspace_settings.name = "Non-Color"
        im.scale(s, s); px = np.empty(s * s * 4, np.float32); im.pixels.foreach_get(px)
        sheet[cy * 512:cy * 512 + s, cx * 512:cx * 512 + s] = px.reshape(s, s, 4)[..., :3]  # rows run upwards, as in the uvs
    q = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(q); q.location = (x_at + wide / 2, 0, 0); x_at += wide + 6
# one kind of stone: every scan is brought to the same mean colour
want = np.array([.36, .325, .28])
for asset, _, _, _, _, (cx, cy, k) in ROCKS.values():
    area = sheets[0][cy * 512:(cy + k) * 512, cx * 512:(cx + k) * 512]; mean = area.reshape(-1, 3).mean(0); print(asset, mean.round(3)); area *= want / mean * .8 + .2; grey = area.mean(2, keepdims=True); area[:] = grey * want / want.mean() * .45 + area * .55
raw = [np.clip(a[::-1], 0, 1) for a in sheets]
json.dump(dict(parts=parts, patches={}), open(f"{root}/public/data/rock-models.json", "w"), separators=(",", ":"))
for a, f in zip(raw, ("rock", "rock-normal")):
    im = bpy.data.images.new(f, N, N, alpha=False); im.colorspace_settings.name = "Non-Color" if "n" in f else "sRGB"
    im.pixels.foreach_set(np.dstack([a[::-1], np.ones((N, N))]).astype(np.float32).ravel()); im.filepath_raw = f"{out}/{f}.png"; im.file_format = "PNG"; im.save()
mat = bpy.data.materials.new("sheet"); mat.use_nodes = True; T = mat.node_tree; tx = T.nodes.new("ShaderNodeTexImage"); tx.image = bpy.data.images.load(f"{out}/rock.png"); T.links.new(tx.outputs[0], T.nodes["Principled BSDF"].inputs[0]); T.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
for o in bpy.context.scene.objects:
    if o.type != "MESH": continue
    q = parts[o.name]; uv = o.data.uv_layers[0].data
    cx, cy, k = ROCKS[o.name][5]
    for d in uv: d.uv = ((cx + d.uv.x % 1.00001 * k) / 4, (cy + d.uv.y % 1.00001 * k) / 4)
    o.data.materials.clear(); o.data.materials.append(mat)
s = bpy.context.scene; w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[1].default_value = .6
sun = bpy.data.lights.new("s", "SUN"); sun.energy = 3; so = bpy.data.objects.new("s", sun); so.rotation_euler = (.8, .3, 0); s.collection.objects.link(so)
c = bpy.data.cameras.new("c"); c.type = "ORTHO"; c.ortho_scale = x_at; c.clip_end = 2000; co_ = bpy.data.objects.new("c", c); s.collection.objects.link(co_); s.camera = co_
s.render.resolution_x, s.render.resolution_y = 1500, 420; s.cycles.samples = 24
for i, side in enumerate((-1, 1)):
    co_.location = (x_at / 2, side * 300, 200); co_.rotation_euler = (math.radians(58), 0, 0 if side < 0 else math.pi); s.render.filepath = f"{out}/rocks{i}.png"; bpy.ops.render.render(write_still=True)
