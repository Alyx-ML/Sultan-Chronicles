# Interface artwork

The brass, icons and flags of the interface are 3D models written in Python (`kit.py`, `icons.py`, `pieces.py`). To change one, edit its function and run, from the project folder:

    OUT=$(mktemp -d)
    bun tools/interface-art/arms.tsx $OUT
    blender -b --factory-startup -P tools/interface-art/render.py -- $OUT
    python3 tools/interface-art/finish.py $OUT

`finish.py` needs every raw image, so render everything once per folder; after that, names behind `$OUT` render single pieces (`-- $OUT book flag-3`).
Needs Blender 5 and Python with numpy and Pillow. The game itself only uses the finished files in `src/interface/art` and `public/ui`.
