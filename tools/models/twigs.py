"""python3 tools/models/twigs.py [PREVIEW.png]
Draws the bare bough of leafless trees and hedges into the free corner of public/models/foliage.webp: right of the corn and above
the tuft of grass, 512 by 256, with its root on the left. To be run again whenever plants.py has made a new sheet."""
import os, sys
import numpy as np
from PIL import Image
from winterplants import Cell, root

c = Cell(47); r = c.r
pts, _ = c.stem(.5, 0, 0, .95, 0, .018, 16); c.line(pts, .026, .008, .27)
for i in range(2, 16):
    for side in ((1, -1) if i % 2 else (-1,) if i % 4 else (1,)):
        c.twig(*pts[i], side * r.uniform(.5, .95), (.27 - .010 * i) * r.uniform(.8, 1.05), .015 - .0004 * i, 2 if i < 9 else 1, r.uniform(.25, .32), .3)
bough = np.rot90(c.done(), -1)[128:384].copy()
bough[:4, :, 3] = bough[-4:, :, 3] = 0

models = f"{root}/public/models"
sheet = np.asarray(Image.open(f"{models}/foliage.webp").convert("RGBA")).copy()
bump = np.asarray(Image.open(f"{models}/foliage-normal.webp").convert("RGB")).copy()
sheet[1536:1792, 1536:2048] = (np.clip(bough, 0, 1) * 255).round()
bump[768:896, 768:1024] = (128, 128, 255)
Image.fromarray(sheet).save(f"{models}/foliage.webp", quality=92, alpha_quality=95, method=4, exact=True)
Image.fromarray(bump).save(f"{models}/foliage-normal.webp", quality=92, method=4)
print("cover", round(float((bough[..., 3] > .5).mean()), 3), os.path.getsize(f"{models}/foliage.webp") // 1024, "KB")
if len(sys.argv) > 1:
    im = Image.fromarray(sheet[1536:2048, 1024:2048]); back = Image.new("RGBA", im.size, (190, 200, 215, 255)); back.alpha_composite(im); back.save(sys.argv[1])
