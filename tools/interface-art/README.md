# Interface artwork

The brass, icons and flags of the interface are 3D models written in Python (`kit.py`, `icons.py`, `pieces.py`). To change one, edit its function and run, from the project folder:

    OUT=$(mktemp -d)
    blender -b --factory-startup -P tools/interface-art/render.py -- $OUT
    python3 tools/interface-art/finish.py $OUT

`finish.py` needs every raw image, so render everything once per folder; after that, names behind `$OUT` render single pieces (`-- $OUT book flag-3`).
Needs Blender 5 and Python with numpy and Pillow. The game itself only uses the finished files in `public/ui`.

`render.py` hangs flat pictures of the arms (`arms-ID.png`, `arms-cloth.png` in `$OUT`) in the wind. The script that drew them went with the TypeScript version; the finished flags are in `public/ui`.
