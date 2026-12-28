"""Blender -b --factory-startup -P tools/models/preview.py -- KIT_DIR PICTURE [name ...]
Shows the light models with their baked pictures, as the game's camera sees them."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from studio import *

args = sys.argv[sys.argv.index("--") + 1:]
folder, picture, only = args[0], args[1], args[2:]
reset()
kit = json.load(open(f"{folder}/kit.json"))
m = bpy.data.materials.new("kit"); m.use_nodes = True
N, L = m.node_tree.nodes, m.node_tree.links
def tex(f, raw):
    t = N.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(os.path.abspath(f"{folder}/{f}.png"))
    if raw: t.image.colorspace_settings.name = "Non-Color"
    return t.outputs["Color"]
b = N["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.9
x = N.new("ShaderNodeMix"); x.data_type = "RGBA"; x.blend_type = "MULTIPLY"; x.inputs[0].default_value = 1
L.new(tex("color", False), x.inputs[6]); L.new(tex("ao", True), x.inputs[7]); L.new(x.outputs[2], b.inputs["Base Color"])
nm = N.new("ShaderNodeNormalMap"); L.new(tex("normal", True), nm.inputs["Color"]); L.new(nm.outputs["Normal"], b.inputs["Normal"])
names = [n for n in kit if not only or n in only]
cols = math.ceil(math.sqrt(len(names) * 1.5)); size_ = max(max(kit[n]["positions"]) for n in names); step = 21 if len(names) < 9 else 24
if size_ < 7: step = 2.6
for i, n in enumerate(names):
    k = kit[n]; p = k["positions"]
    me = bpy.data.meshes.new(n)
    me.from_pydata([(p[j], p[j + 2], p[j + 1]) for j in range(0, len(p), 3)], [], [tuple(k["indices"][j:j + 3]) for j in range(0, len(k["indices"]), 3)])
    uv = me.uv_layers.new(name="uv")
    for l in me.loops: uv.data[l.index].uv = k["uvs"][l.vertex_index * 2: l.vertex_index * 2 + 2]
    me.materials.append(m)
    o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o)
    o.location = ((i % cols - (cols - 1) / 2) * step, -(i // cols) * step, 0); o.rotation_euler.z = 0.35
rows = math.ceil(len(names) / cols)
g = bpy.data.meshes.new("g"); g.from_pydata([(-300, -300, 0), (300, -300, 0), (300, 300, 0), (-300, 300, 0)], [], [(0, 1, 2, 3)])
gm = bpy.data.materials.new("g"); gm.use_nodes = True; gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.13, 0.15, 0.07, 1); g.materials.append(gm)
bpy.context.scene.collection.objects.link(bpy.data.objects.new("g", g))
sun = bpy.data.lights.new("s", "SUN"); sun.energy = 4; sun.angle = 0.02; sun.color = (1, 0.93, 0.82); so = bpy.data.objects.new("s", sun); so.rotation_euler = (0.75, 0.0, 0.7); bpy.context.scene.collection.objects.link(so)
w = bpy.data.worlds.new("w"); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.62, 0.8, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.7
c = bpy.data.cameras.new("c"); c.type = "ORTHO"; co = bpy.data.objects.new("c", c); bpy.context.scene.collection.objects.link(co); bpy.context.scene.camera = co
mid = V((0, -(rows - 1) * step / 2, step * 0.24)); d = V((0, -1, 1.15)).normalized(); co.location = mid + d * 200; co.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
s = bpy.context.scene; wide, tall = cols * step + 2, rows * step * 0.9 + step * 0.6; s.render.resolution_x = 1500; s.render.resolution_y = int(1500 * tall / wide); c.ortho_scale = max(wide, tall); s.cycles.samples = 48; s.render.filepath = picture
bpy.ops.render.render(write_still=True)
