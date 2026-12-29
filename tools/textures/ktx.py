"""Packs the large pictures of the game for the graphics card (KTX2), next to the .webp files they are made from.

    python3 tools/textures/ktx.py /path/to/ktx [name ...]

ktx is the command of KTX-Software (https://github.com/KhronosGroup/KTX-Software, made with 4.4.2). To be run again
whenever one of the pictures below has changed: the game shows the .ktx2 files.
"""
import subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

PUBLIC = Path(__file__).resolve().parents[2] / "public"
SMALL = ["--encode", "basis-lz", "--qlevel", "255", "--clevel", "2"]  # colours
EXACT = ["--encode", "uastc", "--uastc-quality", "2", "--uastc-rdo", "--uastc-rdo-l", "1", "--zstd", "19"]  # slopes and cut-out leaves
PICTURES = {
    "models/kit": SMALL, "models/folk": SMALL, "models/rock": SMALL, "map/rock": SMALL, "map/tiles": SMALL,
    "models/kit-normal": EXACT, "models/folk-normal": EXACT, "models/rock-normal": EXACT, "models/foliage-normal": EXACT,
    "models/foliage": EXACT, "models/winter": EXACT,
}
REPEATED = {"map/rock", "map/tiles"}
SIDE = 1024  # of a photograph in map/tiles.webp


def layers(name, picture):
    if name != "map/tiles":
        # the graphics card counts rows from below, and packed pictures cannot be turned over while loading
        return [picture.transpose(Image.FLIP_TOP_BOTTOM)]
    out = []
    for k in range(picture.height // SIDE):
        photo = picture.crop((0, k * SIDE, SIDE, (k + 1) * SIDE)).convert("RGB")
        photo.putalpha(picture.crop((SIDE, k * SIDE, SIDE * 2, (k + 1) * SIDE)).getchannel(0))  # the height beside it
        out.append(photo)
    return out


def pack(ktx, name, folder):
    picture = Image.open(PUBLIC / f"{name}.webp")
    files = []
    for i, layer in enumerate(layers(name, picture)):
        files.append(str(Path(folder) / f"{name.replace('/', '-')}-{i}.png"))
        layer.save(files[-1], compress_level=1)
        alpha = layer.mode == "RGBA"
    target = PUBLIC / f"{name}.ktx2"
    subprocess.run([ktx, "create", "--format", "R8G8B8A8_UNORM" if alpha else "R8G8B8_UNORM", "--assign-tf", "linear", "--generate-mipmap",
                    "--mipmap-wrap", "wrap" if name in REPEATED else "clamp", "--threads", "4", *(["--layers", str(len(files))] if len(files) > 1 else []),
                    *PICTURES[name], *files, str(target)], check=True)
    return f"{name}: {(PUBLIC / f'{name}.webp').stat().st_size // 1024} KB -> {target.stat().st_size // 1024} KB"


if __name__ == "__main__":
    ktx, *names = sys.argv[1:]
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(2) as pool:
        for line in pool.map(lambda name: pack(ktx, name, folder), names or PICTURES):
            print(line, flush=True)
