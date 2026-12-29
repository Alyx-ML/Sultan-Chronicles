"""python3 tools/models/winterplants.py [PREVIEW.jpg]
Draws what stands on the land in winter: bare bushes and the dead stalks of last summer, for public/models/winter.webp.
4 by 2 cells, counted from the bottom left: stalks with flat seed heads, thistles, dock and broken grass below; two bushes, a
bramble and a young bush above. As on foliage.webp the pictures are grey and half as bright as what they stand for. The upper
sides of the twigs are the brightest: that is where the seasons lay snow."""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
C, K = 512, 4
S = C * K


class Cell:
    def __init__(self, seed, fit=1.):
        self.fit = fit  # how much what grows is drawn together to stay inside the cell
        self.r = np.random.default_rng(seed)
        self.pic = Image.new("LA", (S, S), (0, 0)); self.pen = ImageDraw.Draw(self.pic)

    def dot(self, x, y, rad, tone):
        a, b, q = x * S, (1 - y) * S, rad * S
        v = lambda t: (int(max(0, min(255, t * 255))), 255)
        self.pen.ellipse((a - q, b - q, a + q, b + q), fill=v(tone))
        self.pen.ellipse((a - q * .75, b - q * .95, a + q * .75, b - q * .05), fill=v(tone * 1.75))

    def line(self, pts, w0, w1, tone):
        """A twig through points, thinner towards its end, with light on its upper side."""
        n = len(pts) - 1
        for part, k in ((0, 1.0), (1, 1.75)):
            for i in range(n):
                (x0, y0), (x1, y1) = pts[i], pts[i + 1]
                l = math.hypot(x1 - x0, y1 - y0) or 1; nx, ny = -(y1 - y0) / l, (x1 - x0) / l
                if ny < 0 or (ny < .15 and nx > 0): nx, ny = -nx, -ny
                a, b = w0 + (w1 - w0) * i / n, w0 + (w1 - w0) * (i + 1) / n
                lo, hi = (-.5, .5) if not part else (.08, .5)
                fx = lambda q: ((q[0] - .5) * self.fit + .5, q[1] * self.fit)
                quad = [(x0 + nx * a * lo, y0 + ny * a * lo), (x1 + nx * b * lo, y1 + ny * b * lo), (x1 + nx * b * hi, y1 + ny * b * hi), (x0 + nx * a * hi, y0 + ny * a * hi)]
                v = int(max(0, min(255, tone * k * 255)))
                self.pen.polygon([(x * S, (1 - y) * S) for x, y in map(fx, quad)], fill=(v, 255))
                if not part: q = b * .5 * S * self.fit; ex, ey = fx((x1, y1)); self.pen.ellipse((ex * S - q, (1 - ey) * S - q, ex * S + q, (1 - ey) * S + q), fill=(v, 255))

    def stem(self, x, y, a, long, bend=0., wild=.06, steps=8):
        """Points of a stem that sets out at an angle from upright."""
        pts = [(x, y)]
        for _ in range(steps):
            a += bend / steps + self.r.normal(0, wild)
            x += math.sin(a) * long / steps; y += math.cos(a) * long / steps
            pts.append((x, y))
        return pts, a

    def twig(self, x, y, a, long, w, depth, tone, up=.25):
        pts, end = self.stem(x, y, a, long, -a * up, .10, 6)
        self.line(pts, w, w * .62, tone)
        if depth <= 0: return
        for i in range(2, 7):
            if self.r.random() < .25: continue
            side = 1 if (i + depth) % 2 else -1
            self.twig(*pts[i], a + side * self.r.uniform(.35, .85), long * self.r.uniform(.42, .66), max(.0076, w * .55), depth - 1, tone * self.r.uniform(.9, 1.15), up)

    def done(self):
        im = np.asarray(self.pic.convert("LA").resize((C, C), Image.LANCZOS)).astype(np.float32) / 255
        v, a = im[..., 0].copy(), im[..., 1].copy()
        a[:4] = 0; a[:, :4] = a[:, -4:] = 0; a[-3:] = 0
        near = nd.distance_transform_edt(a < .6, return_distances=False, return_indices=True)
        return np.dstack([v[tuple(near)]] * 3 + [a])  # colours run on into the empty parts


def heads(seed):  # hogweed and wild carrot: ribs of an umbrella with seeds at their ends
    c = Cell(seed)
    for x, tall in ((.22, .60), (.80, .52), (.38, .92), (.60, .76), (.50, .45)):
        pts, a = c.stem(x, 0, (x - .5) * .35, tall * .82, .05, .03); c.line(pts, .017, .010, .30)
        ends = [(pts[-1], a, tall * .24)]
        if tall > .55: p = pts[5]; s = c.r.choice([-1, 1]); q, b = c.stem(*p, s * .7, tall * .24, -s * .5, .03, 4); c.line(q, .010, .007, .30); ends.append((q[-1], b, tall * .14))
        for (px, py), a, size in ends:
            for k in range(9):
                b = a + (k - 4) * .27; q, _ = c.stem(px, py, b, size * (1 - abs(k - 4) * .045), -(k - 4) * .07, .01, 3); c.line(q, .0066, .0052, .34)
                for _ in range(3): c.dot(q[-1][0] + c.r.normal(0, .010), q[-1][1] + c.r.normal(0, .005), c.r.uniform(.007, .012), .27)
    return c.done()


def thistles(seed):
    c = Cell(seed)
    for x, tall in ((.30, .84), (.55, .95), (.76, .66), (.16, .50)):
        pts, a = c.stem(x, 0, (x - .5) * .3, tall * .92, 0, .035); c.line(pts, .018, .010, .29); tips = [pts[-1]]
        for i in (3, 4, 5, 6):
            s = 1 if i % 2 else -1; q, _ = c.stem(*pts[i], s * .8, tall * c.r.uniform(.16, .27), -s * .55, .03, 4); c.line(q, .010, .007, .30); tips.append(q[-1])
        for i in (1, 2, 3):  # withered leaves that hang down
            s = c.r.choice([-1, 1]); q, _ = c.stem(*pts[i], s * 1.1, .12, s * 1.5, .1, 4); c.line(q, .022, .006, .33)
        for tx, ty in tips:
            c.dot(tx, ty, .021, .24)
            for k in range(7): q, _ = c.stem(tx, ty + .008, (k - 3) * .30, .040, 0, .02, 2); c.line(q, .0075, .005, .40)
    return c.done()


def dock(seed):  # rust-brown spikes thick with seed
    c = Cell(seed)
    for x, tall in ((.20, .62), (.36, .90), (.52, .72), (.66, .96), (.84, .58)):
        pts, a = c.stem(x, 0, (x - .5) * .4, tall * .95, (x - .5) * .3, .03, 14); c.line(pts, .015, .008, .30)
        for i in range(6, 15):
            for _ in range(7): c.dot(pts[i][0] + c.r.normal(0, .015), pts[i][1] + c.r.uniform(-.03, .03), c.r.uniform(.006, .012), c.r.uniform(.22, .32))
        for i in (4, 6): s = c.r.choice([-1, 1]); q, _ = c.stem(*pts[i], s * .5, tall * .3, -s * .2, .03, 5); c.line(q, .010, .012, .27)
    return c.done()


def broken(seed):  # last year's grass, bleached, half of it snapped
    c = Cell(seed)
    for i in range(34):
        x = c.r.uniform(.22, .78); tall = c.r.uniform(.30, .92); a = (x - .5) * 1.1 + c.r.normal(0, .12)
        if i % 3 == 0:
            q, b = c.stem(x, 0, a, tall * .5, 0, .02, 3); s = 1 if a > 0 else -1; p, _ = c.stem(*q[-1], s * c.r.uniform(1.5, 2.2), tall * .38, .2, .03, 3); c.line(q, .011, .009, .34); c.line(p, .009, .005, .38)
        else:
            q, _ = c.stem(x, 0, a, tall, a * .8, .02, 9); c.line(q, .011, .0052, c.r.uniform(.28, .40))
            if i % 3 == 1:
                for k in range(16): t = 6 + k / 16 * 3; a0, b0 = q[int(t)], q[min(9, int(t) + 1)]; f = t % 1; c.dot(a0[0] + (b0[0] - a0[0]) * f + c.r.normal(0, .005), a0[1] + (b0[1] - a0[1]) * f, .0062, .36)
    return c.done()


def bush(seed, stems, spread, long, depth=2, up=.3):
    c = Cell(seed, .69)
    for i in range(stems):
        t = (i + c.r.uniform(.2, .8)) / stems * 2 - 1
        c.twig(.5 + t * .07, 0, t * spread, long * (1 - .22 * abs(t)) * c.r.uniform(.85, 1.1), .022, depth, c.r.uniform(.24, .32), up)
    return c.done()


def bramble(seed):
    c = Cell(seed, .74)
    for i in range(11):
        s = 1 if i % 2 else -1; q, _ = c.stem(.5 + s * c.r.uniform(0, .10), 0, s * c.r.uniform(.1, .6), c.r.uniform(.65, 1.02), s * c.r.uniform(1.1, 2.1), .05, 12); c.line(q, .013, .007, c.r.uniform(.24, .33))
        for k in range(3, 12): t = c.r.choice([-1, 1]); p, _ = c.stem(*q[k], s * .8 + t * c.r.uniform(.5, 1), c.r.uniform(.05, .13), 0, .05, 3); c.line(p, .0075, .005, .32)
    return c.done()


if __name__ == "__main__":
    low = [heads(3), thistles(8), dock(5), broken(4)]
    high = [bush(11, 9, .85, .74), bush(23, 7, 1.0, .72), bramble(6), bush(31, 5, .55, .80)]
    sheet = np.vstack([np.hstack(high), np.hstack(low)])
    im = Image.fromarray((np.clip(sheet, 0, 1) * 255).round().astype(np.uint8))
    out = f"{root}/public/models/winter.webp"; im.save(out, quality=86, alpha_quality=92, method=4, exact=True)
    print("cover", [round(float((c[..., 3] > .5).mean()), 3) for c in low + high], os.path.getsize(out) // 1024, "KB")
    if len(sys.argv) > 1: back = Image.new("RGBA", im.size, (165, 180, 205, 255)); back.alpha_composite(im); back.convert("RGB").save(sys.argv[1])
