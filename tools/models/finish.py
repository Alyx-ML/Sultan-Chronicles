"""python3 tools/models/finish.py RAW kit|folk
Turns the raw bake into the files of the game: public/models/TITLE.webp, TITLE-normal.webp and public/data/building-kit.json or TITLE-models.json."""
import json, os, sys
import numpy as np
from PIL import Image

raw, title = sys.argv[1:3]
models = {"kit": "building-kit"}.get(title, f"{title}-models")
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
Image.MAX_IMAGE_PIXELS = None
load = lambda n: np.asarray(Image.open(f"{raw}/{n}.png").convert("RGB")).astype(np.float32) / 255
color, ao, normal = load("color"), load("ao")[..., :1], load("normal")
size = color.shape[0]
# where a ray missed the detail there is pure black: fill it from around
good = (color.max(axis=2, keepdims=True) > 0.02).astype(np.float32)


def fill(img, ok):
    levels = [(img * ok, ok)]
    while levels[-1][1].shape[0] > 8:
        c, w = levels[-1]
        half = lambda a: (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
        levels.append((half(c), half(w)))
    c, w = levels[-1]
    out = c / np.maximum(w, 1e-5)
    for c, w in reversed(levels[:-1]):
        up = out.repeat(2, axis=0).repeat(2, axis=1)
        k = np.minimum(w, 1)
        out = np.where(k > 0.001, c / np.maximum(w, 1e-5), up)
    return out


print("missing share of the picture", round(1 - float(good.mean()), 3))
color, ao = fill(color, good), fill(ao, good)
normal = np.where(good > 0, normal, np.array([0.5, 0.5, 1], dtype=np.float32))
look = np.clip(color * (0.42 + 0.58 * np.sqrt(ao)) * (1.34 if title == "kit" else 1.2), 0, 1)
corner = int(size * 0.011)
look[-corner:, :corner] = 1
normal[-corner:, :corner] = (0.5, 0.5, 1)
os.makedirs(f"{root}/public/models", exist_ok=True)
Image.fromarray((look * 255).astype(np.uint8)).save(f"{root}/public/models/{title}.webp", quality=88, method=4)
Image.fromarray((np.clip(normal, 0, 1) * 255).astype(np.uint8)).resize((size // 2, size // 2), Image.LANCZOS).save(f"{root}/public/models/{title}-normal.webp", quality=90, method=4)

kit = json.load(open(f"{raw}/kit.json"))
parts, patches = {}, {}
for name, k in kit.items():
    if name.startswith("patch-"):
        # uv at the corners: low left, low right, high right, high left
        p, t = k["positions"], k["uvs"]
        at = {(p[i * 3] > 0, p[i * 3 + 1] > 0): t[i * 2:i * 2 + 2] for i in range(len(p) // 3)}
        uv = [at[c] for c in ((False, False), (True, False), (True, True), (False, True))]
        mid = np.mean(uv, axis=0)
        uv = [[round(float(v + (m - v) * 0.02), 5) for v, m in zip(c, mid)] for c in uv]
        xs, ys = [c[0] for c in uv], [c[1] for c in uv]
        area = look[int((1 - max(ys)) * size):int((1 - min(ys)) * size), int(min(xs) * size):int(max(xs) * size)]
        patches[name[6:]] = dict(uv=uv, mean=[round(float(v), 3) for v in area.reshape(-1, 3).mean(axis=0)])
    else:
        parts[name] = dict(positions=[round(v * 100) for v in k["positions"]], normals=[round(v * 100) for v in k["normals"]], uvs=[round(v * 20000) for v in k["uvs"]], indices=k["indices"], lamps=k["lamps"], **({"cloth": k["cloth"]} if "cloth" in k else {}))
json.dump(dict(parts=parts, patches=patches), open(f"{root}/public/data/{models}.json", "w"), separators=(",", ":"))
for f in (f"public/models/{title}.webp", f"public/models/{title}-normal.webp", f"public/data/{models}.json"): print(f, os.path.getsize(f"{root}/{f}") // 1024, "KB")
print({k: len(v["indices"]) // 3 for k, v in parts.items()})
print({k: v["mean"] for k, v in patches.items()})
