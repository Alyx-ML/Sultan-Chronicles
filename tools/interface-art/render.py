"""blender -b --factory-startup -P tools/interface-art/render.py -- OUT [name ...]
Renders the raw artwork of the interface; finish.py adds outlines and shadows and writes the files the game uses."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from icons import ICONS
from pieces import PIECES, flag

args = sys.argv[sys.argv.index("--") + 1:]
out, only = args[0], args[1:]
studio()
for name, draw in ICONS.items():
    if only and name not in only: continue
    draw(); shoot(f"{out}/icon-{name}.png", 64, 64, 3)
# the fittings are older and darker than the things on them
for m, c in (("gold", (0.66, 0.37, 0.11)), ("gold2", (0.34, 0.17, 0.05))):
    p = mat(m).node_tree.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value = (*c, 1); p.inputs["Roughness"].default_value = 0.34
for name, (w, h, px, draw) in PIECES.items():
    if only and name not in only: continue
    draw(); shoot(f"{out}/{name}.png", w, h, px)
for i in [*range(8), "cloth"]:
    if only and f"flag-{i}" not in only: continue
    flag(f"{out}/arms-{i}.png"); shoot(f"{out}/flag-{i}.png", 120, 88, 3)
