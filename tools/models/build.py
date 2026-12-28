"""Blender -b --factory-startup -P tools/models/build.py -- OUT SIZE buildings|folk|rock [name ...]
Builds the detailed buildings, bakes them onto light ones and writes kit.json with the raw pictures; finish.py makes the files of the game."""
import os, sys, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio import *
from buildings import KIT as BUILDINGS
from folk import FOLK
from rocks import ROCKS

args = sys.argv[sys.argv.index("--") + 1:]
out, size, KIT, only = args[0], int(args[1]), {"buildings": BUILDINGS, "folk": FOLK, "rock": ROCKS}[args[2]], args[3:]
os.makedirs(out, exist_ok=True)
reset()
pairs, extra = [], {}
for name, make in KIT.items():
    if only and name not in only: continue
    t = time.time()
    high, low, o = make()
    H = high.object(name + "_high")
    if o.get("faces"):
        body = o["body"].object(name + "_body")
        L = lighten(body, name, o["faces"], o["voxel"], low.object(name + "_thin") if low.f else None)
        bpy.data.objects.remove(body)
    else: L = low.object(name)
    L["texels"], L["cage"] = o.get("texels", 1.0) * (0.3 if KIT is FOLK and o.get("patch") else 1), o.get("cage", 0.5)
    extra[name] = o.get("lamps", [])
    pairs.append((name, H, L))
    print(name, len(high.f), "->", len(low.f), f"{time.time() - t:.1f}s", flush=True)
# which faces wear the colour of the realm
from mathutils.bvhtree import BVHTree
worn = {}
for name, H, L in pairs:
    names = [m.name for m in H.data.materials]
    if "livery" not in names: continue
    tree = BVHTree.FromPolygons([v.co for v in H.data.vertices], [tuple(p.vertices) for p in H.data.polygons])
    worn[name] = [names[H.data.polygons[tree.find_nearest(p.center)[2]].material_index] == "livery" for p in L.data.polygons]
for name, H, L in pairs:
    if KIT is not BUILDINGS and not name.startswith("patch"):  # baked and drawn with soft normals
        for o_ in (H, L): o_.data.polygons.foreach_set("use_smooth", [True] * len(o_.data.polygons))
bake(pairs, out, size)
kit = {}
for name, _, low in pairs:
    me = low.data; me.calc_loop_triangles(); uv = me.uv_layers[0].data
    known, p, n, t, idx, cloth = {}, [], [], [], [], []
    round_ = KIT is not BUILDINGS and not name.startswith("patch")
    own = worn.get(name)
    for tri in me.loop_triangles:
        for li, vi in zip(tri.loops, tri.vertices):
            co, no, w = me.vertices[vi].co, (tri.normal if not name.startswith(("tower", "mill", "domed", "keep", "stack")) else me.polygons[tri.polygon_index].normal), uv[li].uv
            if round_: no = me.vertices[vi].normal
            dyed = bool(own and own[tri.polygon_index])
            key = (vi, tuple(round(k, 3) for k in no), round(w.x, 5), round(w.y, 5), dyed)
            if key not in known:
                known[key] = len(p) // 3
                cloth.append(int(dyed))
                p += [round(co.x, 3), round(co.z, 3), round(co.y, 3)]; n += [round(no.x, 3), round(no.z, 3), round(no.y, 3)]; t += [round(w.x, 5), round(w.y, 5)]
            idx.append(known[key])
    kit[name] = dict(positions=p, normals=n, uvs=t, indices=idx, lamps=[[round(v, 2) for v in q] for q in extra[name]], **(dict(cloth=cloth) if own else {}))
json.dump(kit, open(f"{out}/kit.json", "w"), separators=(",", ":"))
bpy.ops.wm.save_as_mainfile(filepath=f"{out}/kit.blend")
print("done", len(kit))
