from kit import *


def book():
    plate("M14 9H48Q52 9 52 13V51Q52 55 48 55H14Q11 55 11 51V13Q11 9 14 9Z", "leather", 0, 7, 1.6)
    plate("M15 50H51V54H15Z", "white", 1, 4.5, .4)
    plate("M12 8H49Q52 8 52 11V46Q52 49 49 49H12Z", "red", 5, 4, 1.4)
    tube("M17 13H47V44H17Z", .8, "gold", 9)
    for x, y in ((47, 13), (47, 44), (17, 13), (17, 44)): ball(x, y, 2.3, "gold", 9, sz=.6)
    plate(star(32, 28.5, 10, .62, 8), "gold", 8.6, 2.2, .8); ball(32, 28.5, 3.2, "teal", 10.5, sz=.7)
    for y in (14, 28, 42): tube(f"M10 {y}H15", 1.6, "gold", 7)


def ledger():
    for x in (9, 55): tube(f"M{x} 8V56", 3, "wood", 4)
    for y in (10, 54): tube(f"M7 {y}H57", 3, "wood", 5)
    for x, y in ((9, 10), (55, 10), (9, 54), (55, 54)): ball(x, y, 4, "gold", 6, sz=.7)
    for y, k, c in ((20, 2, "red"), (31, 4, "gold"), (42, 1, "blue")):
        tube(f"M11 {y}H53", .9, "steel", 5)
        for i in range(5): ball(15.5 + i * 6.6 + (6 if i >= k else 0), y, 4.6, c, 5.5, sx=.72)


def treaty():
    plate("M14 11H50V52H14Z", "ivory", 0, 2, .6)
    for y in (11, 53):
        tube(f"M11 {y}H53", 4.2, "ivory", 4); tube(f"M6 {y}H12M52 {y}H58", 2.4, "gold", 4)
        ball(6, y, 3.2, "gold", 4); ball(58, y, 3.2, "gold", 4)
    for y, b in ((20, 45), (25, 45), (30, 42), (35, 34)): tube(f"M19 {y}H{b}", .9, "ink", 2.1, squash=.4)
    plate("M37 42L34 60L39.5 56.5L42 61L45 42Z", "crimson", 2, 1.4, .5)
    ball(41, 42, 7.4, "red", 3, sz=.45); plate(star(41, 42, 4.6, .6, 8), "gold", 5.6, 1, .35)


def swords():
    for flip in (1, -1):
        f = lambda d: re.sub(r"(-?\d+\.?\d*) (-?\d+\.?\d*)", lambda m: f"{32 + flip * (float(m[1]) - 32):.2f} {m[2]}", d)
        z = 1 if flip == 1 else 5
        plate(f("M56 5C57 22 45 38 22 47L18.5 41.5C37 34 49 22 56 5Z"), "steel", z, 2.6, 1.2)
        tube(f("M54.5 9C53 23 41 35 20.5 43.5"), .5, "iron", z + 2.7)
        tube(f("M15 37L25.5 51.5"), 2, "gold", z + 2)
        ball(*[(32 + flip * (a - 32)) for a in (15,)], 37, 2.8, "gold", z + 2); ball(32 + flip * (25.5 - 32), 51.5, 2.8, "gold", z + 2)
        tube(f("M19.500 45L10 52"), 2.8, "crimson", z + 1.5); ball(32 + flip * (8.5 - 32), 53, 4, "gold", z + 1.5)


def shield():
    ball(32, 32, 26, "crimson", 0, sz=.28)
    ring(32, 32, 26, 2.6, "gold", 1); ring(32, 32, 17.5, 1.1, "gold", 5.3)
    for i in range(12): ball(32 + 21.8 * math.cos(i * math.pi / 6), 32 + 21.8 * math.sin(i * math.pi / 6), 1.7, "gold", 4.2)
    plate(star(32, 32, 14.5, .55, 8), "gold2", 5.5, 1.8, .6); ball(32, 32, 7.6, "steel", 6, sz=.85); ball(32, 32, 2.2, "gold", 12.6)


def helmet():
    ball(32, 36, 19, "steel", 0, sy=1.12, sz=.75)
    plate("M13 36Q32 44 51 36V60Q48 57 44 57Q38 48 32 48Q26 48 20 57Q16 57 13 60Z", "iron", 4, 6, 2)
    tube("M12.5 38Q32 47 51.5 38", 2.7, "gold", 14)
    for a in (-10, 0, 10): tube(f"M{32 + a * .3} 17Q{32 + a * 1.1} 25 {32 + a * 1.25} 38", .6, "gold", 13.6 - abs(a) * .15)
    plate("M29.500 36H34.500V52L32 55L29.500 52Z", "gold", 14, 3, .9)
    ball(32, 14, 3.4, "gold", 5); tube("M32 13V4", 1.3, "gold", 5); ball(32, 4, 1.7, "gold", 5)
    plate("M33 12C40 1 52 4 55 15C47 11 40 12 34 16Z", "red", 6, 2.4, 1)


def recruit():
    helmet()
    ball(50, 49, 11, "teal", 14, sz=.3); ring(50, 49, 11, 1.7, "gold", 15)
    tube("M50 42.500V55.500M43.500 49H56.500", 2.1, "gold", 18)


def crown():
    """A Sultan's turban with a jewelled plume."""
    ball(32, 24, 11, "crimson", 0, sy=1.2)
    for i, (y, w, r) in enumerate(((45, 21, 7), (38, 23, 7.5), (30.5, 20, 7), (24, 14, 5.6))):
        tube(f"M{32 - w} {y - 4}Q32 {y + 9} {32 + w} {y - 4}", r, "white", 4 + (3 - i) * .5)
    tube("M10 33Q28 26 53 44", 5, "white", 9); tube("M12 45Q34 38 52 26", 5, "white", 10.5)
    plate("M32 31C22 21 24 8 34 3C32 9 38 11 38 18C38 24 35 27 32 31Z", "red", 15, 2, .9)
    tube("M32 31C27 22 28 12 33 6", .7, "gold", 17.2)
    plate(star(32, 34, 8.6, .66, 8), "gold", 15, 3, 1); ball(32, 34, 4, "teal", 18, sz=.8)
    plate("M13 48Q32 60 51 48L48 55Q32 64 16 55Z", "gold", 6, 4, 1.4)


def coin():
    def one(x, y, z):
        plate(circle(x, y, 13.5), "gold", z, 3.4, 1); ring(x, y, 10.6, .7, "gold2", z + 3.4)
        plate(star(x, y, 7.4, .6, 8), "gold", z + 2.6, 1.6, .5)
    for i in range(3): one(20, 45 - i * 3.4, i * 3.4)
    for i in range(2): one(45, 47 - i * 3.4, i * 3.4)
    for i in range(3): one(33, 26 - i * 3.4, 9 + i * 3.4)


def people():
    def man(x, y, s, coat, z):
        plate(f"M{x - 13 * s} {y + 26 * s}C{x - 13 * s} {y + 12 * s} {x - 7 * s} {y + 8 * s} {x} {y + 8 * s}C{x + 7 * s} {y + 8 * s} {x + 13 * s} {y + 12 * s} {x + 13 * s} {y + 26 * s}Z", coat, z, 7 * s, 3 * s)
        tube(f"M{x} {y + 10 * s}V{y + 25 * s}", 1.2 * s, "gold", z + 7 * s)
        ball(x, y, 7.6 * s, "skin", z + 6); ball(x, y - 5.5 * s, 7.4 * s, "red", z + 5, sy=1.15)
        tube(f"M{x - 7 * s} {y - 3.5 * s}Q{x} {y} {x + 7 * s} {y - 3.5 * s}", 3 * s, "white", z + 10 * s)
        plate(f"M{x - 4.6 * s} {y + 3 * s}Q{x} {y + 1.5 * s} {x + 4.6 * s} {y + 3 * s}Q{x + 4 * s} {y + 10 * s} {x} {y + 12 * s}Q{x - 4 * s} {y + 10 * s} {x - 4.6 * s} {y + 3 * s}Z", "ink", z + 12 * s, 2, .8)
    man(17, 22, .92, "teal", 0); man(47, 22, .92, "green", 0); man(32, 30, 1.2, "blue", 9)


def flag():
    tube("M12 60V5", 2, "wood", 2); ball(12, 5, 3.8, "gold", 2); ball(12, 60, 2.8, "gold", 2)
    plate("M14 9C26 3 36 16 58 9L49 22L58 36C38 42 28 29 14 35Z", "red", 1, 3, 1.2)
    plate(star(33, 21.500, 9, .55, 8), "gold", 3.6, 1.8, .6); ball(33, 21.500, 3, "white", 5.5)
    for y in (11, 22, 33): ring(12, y, 2.6, .8, "gold", 3)


def hourglass():
    for y in (8, 56):
        plate(f"M13 {y - 4}H51V{y + 4}H13Z", "gold", 0, 9, 2); tube(f"M12 {y}H52", 1.2, "gold2", 9.2)
    for x in (16, 48): tube(f"M{x} 11V53", 2, "wood", 3); 
    ball(32, 20, 11.5, "white", 2, sz=.7); ball(32, 44, 11.5, "white", 2, sz=.7); ball(32, 32, 4, "white", 3)
    ball(32, 23, 8.6, "sand", 6, sy=.75, sz=.7); ball(32, 48, 9.8, "sand", 6, sy=.72, sz=.7); tube("M32 26V44", 1, "sand", 9.5)
    ring(32, 32, 3.8, 1.3, "gold", 5)


def rings():
    ring(23, 34, 15, 3.8, "gold", 4); ring(41, 34, 15, 3.8, "steel", 6)
    c = bpy.data.objects  # the gold ring passes over the steel one at the lower crossing
    tube("M33.500 43.500C37 39.500 38.300 36 38 32", 3.8, "gold", 9.5)
    plate(star(23, 17.5, 6.5, .62, 8), "gold", 7, 3, .9); ball(23, 17.5, 3, "red", 10)
    plate(star(41, 17.5, 6.5, .62, 8), "steel", 9, 3, .9); ball(41, 17.5, 3, "blue", 12)


def house():
    """A domed city."""
    plate("M4 57V36H60V57Z", "ivory", 0, 5, .8)
    for x in (13, 51):
        ball(x, 35, 8, "teal", 1, sy=.95, sz=.6); tube(f"M{x} 28V21", .9, "gold", 3); ball(x, 24, 1.6, "gold", 3)
    plate("M19 57V32H45V57Z", "white", 4, 4, .8); ball(32, 31, 13.5, "teal", 4, sy=1.05, sz=.62)
    tube("M18.500 32.500H45.500", 1.6, "gold", 9); tube("M32 18V7", 1.1, "gold", 6); ball(32, 14, 2.3, "gold", 6)
    for x, w in ((32, 5), (11, 3), (53, 3)): plate(f"M{x - w} 57V48Q{x - w} 43 {x} 40Q{x + w} 43 {x + w} 48V57Z", "ink", 5 if w == 3 else 8, 1, .2)
    for x in (4, 60): tube(f"M{x} 57V20", 2.2, "white", 5); ball(x, 19, 2.8, "teal", 5, sy=1.6)
    tube("M2 58H62", 1.8, "gold2", 5)


def castle():
    plate("M17 58L20 24H44L47 58Z", "stone", 0, 9, 1.2); plate("M14 26V12H21V17H28.500V12H35.500V17H43V12H50V26L45 30H19Z", "stone", 3, 9, 1)
    for y in (36, 44, 52):
        tube(f"M20 {y}H44", .5, "rock", 9.2); 
        for x in ((25, 38) if y == 44 else (21.5, 43)): tube(f"M{x} {y - 7}V{y}", .5, "rock", 9.2)
    plate("M27 58V48Q27 42 32 39Q37 42 37 48V58Z", "ink", 9, 1, .2)
    tube("M32 14V2", 1, "gold", 6); plate("M32.500 2L50 6L32.500 11Z", "red", 7, 1.6, .5)
    plate("M10 60V54H54V60Z", "earth", 6, 5, 2)


def tent():
    ys = "M32 9C28 22 18 28 7 32L11 56H53L57 32C46 28 36 22 32 9Z"
    plate(ys, "white", 0, 6, 1.6)
    for d in ("M32 9C30 22 24 28 17 32L20 56H27L26 33C29 28 31 20 32 9Z", "M32 9C34 22 40 28 47 32L44 56H37L38 33C35 28 33 20 32 9Z"): plate(d, "red", 4.4, 2, .8)
    plate("M32 34L25 56H39Z", "ink", 6, 1, .2); tube("M6 32Q19 38 32 33Q45 38 58 32", 1.8, "gold", 6.5)
    tube("M32 10V3", 1.1, "gold", 4); ball(32, 9, 2.6, "gold", 4); tube("M7 57H57", 2, "leaf", 4)


def gift():
    plate("M9 28H55V57H9Z", "red", 0, 8, 1.6); plate("M6 19H58V30H6Z", "red", 3, 8, 1.6)
    plate("M27 19H37V57H27Z", "gold", 8, 3.6, 1)
    tube("M32 19C20 20 11 13 17 7C23 2 31 9 32 19C33 9 41 2 47 7C53 13 44 20 32 19Z", 2.6, "gold", 11); ball(32, 18, 4, "gold", 12)


def trade():
    tube("M32 8V52", 2.2, "gold", 2); tube("M9 17Q32 9 55 17", 2, "gold", 4); ball(32, 8, 4, "gold", 4)
    plate("M19 58Q20 51 32 50Q44 51 45 58Z", "gold", 0, 5, 1.8)
    for x, y in ((11, 38), (53, 38)):
        tube(f"M{x} 17L{x - 8} {y}M{x} 17L{x + 8} {y}", .7, "steel", 3)
        plate(f"M{x - 10} {y}H{x + 10}Q{x + 8} {y + 10} {x} {y + 10}Q{x - 8} {y + 10} {x - 10} {y}Z", "gold", 2, 5, 1.8)
    ball(8, 35, 4, "red", 3); ball(14.5, 35, 4.2, "red", 4); ball(11, 32, 3.8, "red", 5)
    ball(50, 35, 4, "sand", 3); ball(56, 35, 4, "sand", 4); ball(53, 32, 3.8, "sand", 5)


def eye():
    """A brass spyglass."""
    for a, b, r, c, z in (((8, 54), (22, 41), 4.2, "gold", 3), ((20, 43), (37, 27), 6.2, "leather", 4), ((35, 29), (54, 11), 8.4, "gold", 5)):
        tube(f"M{a[0]} {a[1]}L{b[0]} {b[1]}", r, c, z)
    for x, y, r in ((21, 42, 6), (36, 28, 8.2), (53, 12, 9.4)):
        dx, dy = .68 * r, .73 * r; tube(f"M{x - dx} {y - dy}L{x + dx} {y + dy}", 1.7, "gold2", 11 if r > 7 else 9)
    ball(55, 10, 5.8, "water", 11, sz=.5)


def compass():
    plate(circle(32, 32, 25), "ivory", 0, 3, 1); ring(32, 32, 25.5, 3.2, "gold", 3); ring(32, 32, 18, .6, "gold2", 3.1)
    plate(star(32, 32, 17, .32, 4, 45), "gold2", 3, 1.4, .3)
    plate("M32 9L37.500 32H26.500Z", "red", 4.5, 2.6, .8); plate("M32 55L37.500 32H26.500Z", "steel", 4.5, 2.6, .8); ball(32, 32, 4, "gold", 7)


def map_():
    plate("M6 14L23 8V50L6 56Z", "ivory", 0, 3, .6); plate("M23 8L41 14V56L23 50Z", "white", 0, 3, .6); plate("M41 14L58 8V50L41 56Z", "ivory", 0, 3, .6)
    plate("M9 20L20 13L27 18L25 31L14 35L9 30Z", "red", 2.8, 1.6, .5); plate("M29 17L46 16L50 24L40 34L27 32Z", "blue", 2.8, 1.6, .5)
    plate("M13 38L25 34L38 37L45 46L30 49L16 50Z", "green", 2.8, 1.6, .5); plate("M52 14L56 13V40L48 45L43 36L52 26Z", "sand", 2.8, 1.6, .5)
    tube("M43 28V10", 1, "steel", 6); ball(43, 9, 4.6, "gold", 8)


def mountains():
    plate("M3 56L17 26L25 38L38 9L61 56Z", "rock", 0, 6, 2.4); plate("M38 9L61 56H43L36 36Z", "iron", 4, 3, 1)
    plate("M38 8L46.500 25L41 22L38 28L34 21L30 26Z", "white", 6.6, 2, .8); plate("M17 25L22 34L17 32L12.500 36Z", "white", 6, 2, .7)
    plate("M1 58Q16 44 32 52Q48 44 63 58Z", "leaf", 6, 4, 1.8)


def hills():
    plate("M22 54Q38 12 62 54Z", "earth", 0, 6, 2.6); plate("M2 56Q20 16 42 56Z", "leaf", 3, 7, 3); plate("M1 58Q32 46 63 58Z", "green", 7, 4, 1.6)


def tree(x, y, s, z):
    tube(f"M{x} {y}V{y - 10 * s}", 2 * s, "wood", z)
    for i, w in enumerate((13, 10.5, 7.5)):
        t = y - (6 + i * 9) * s; plate(f"M{x} {t - 17 * s}L{x + w * s} {t}Q{x} {t + 4 * s} {x - w * s} {t}Z", "green" if i % 2 == 0 else "leaf", z + 2 + i * 2, 4, 1.6)


def forest(): tree(17, 54, .95, 0); tree(48, 54, .95, 0); tree(32, 60, 1.3, 7)


def jungle():
    tube("M30 60Q28 40 36 22", 2.6, "wood", 2)
    for d in ("M36 22C22 10 10 14 5 28C16 22 26 22 36 24Z", "M36 22C34 6 46 2 57 6C48 11 42 15 38 24Z", "M36 22C50 14 60 22 61 36C52 28 46 26 36 25Z", "M36 22C24 24 15 34 17 46C24 36 30 30 37 25Z", "M36 23C46 28 50 38 47 48C43 38 39 32 35 26Z"): plate(d, "leaf", 4, 3, 1.3)
    for x, y in ((33, 26), (38, 27), (36, 22)): ball(x, y, 3.2, "earth", 9)
    plate("M12 60Q30 52 50 60Z", "green", 3, 4, 1.6)


def marsh():
    plate("M3 48Q18 38 32 46Q46 38 61 48Q58 60 32 60Q6 60 3 48Z", "water", 0, 4, 1.8)
    for d, x, y in (("M20 52Q18 34 22 20", 22, 16), ("M32 54Q33 30 31 14", 31, 10), ("M44 52Q46 36 42 24", 42, 20)): tube(d, 1.3, "leaf", 5); ball(x, y, 3, "leather", 6, sy=2.2)
    plate("M25 54Q14 40 8 34Q20 36 28 53Z", "leaf", 5, 2, .8); plate("M38 54Q48 40 56 34Q46 36 35 53Z", "leaf", 5, 2, .8)


def plains():
    plate("M2 50Q32 38 62 50V58H2Z", "earth", 0, 4, 1.8)
    for x, y, a in ((18, 54, -4), (32, 57, 0), (46, 54, 4)):
        tube(f"M{x} {y}Q{x} {y - 22} {x + a} {y - 38}", 1.2, "sand", 4)
        for i in range(4):
            for s in (-1, 1): ball(x + a * .8 + s * 3.4, y - 22 - i * 5.4, 2.9, "sand", 5, sy=1.7, turn=s * 24)
        ball(x + a, y - 44, 2.8, "sand", 5, sy=1.8)


def star_():
    plate(star(32, 32, 28, .5, 5), "gold", 0, 6, 2.6); plate(star(32, 32, 15, .5, 5), "gold2", 5, 2.4, 1); ball(32, 32, 5, "red", 7)


def warning():
    plate("M32 5L61 57H3Z", "gold", 0, 6, 2.6); plate("M32 15L52 52H12Z", "crimson", 4.500, 2.4, 1)
    plate("M29 25H35L34 41H30Z", "white", 6.6, 2, .7); ball(32, 46, 3, "white", 7.4)


def burst():
    plate(star(32, 32, 30, .52, 9), "red", 0, 4, 1.4); plate(star(32, 32, 22, .5, 9, 20), "fire", 3, 3, 1.2); plate(star(32, 32, 13, .5, 8), "sand", 5.5, 2.6, 1)


def anchor():
    ring(32, 11, 5.5, 2.2, "gold", 3); tube("M32 16V56", 2.8, "steel", 3); tube("M19 24H45", 2.4, "wood", 5); ball(19, 24, 3, "gold", 5); ball(45, 24, 3, "gold", 5)
    tube("M10 37Q12 54 32 57Q52 54 54 37", 3, "steel", 3)
    for s in (1, -1): plate(f"M{32 + 22 * s} 29L{32 + 28.500 * s} 42L{32 + 15 * s} 41Z", "steel", 2, 4, 1.4)


def menu():
    teeth = "M" + "L".join(f"{32 + r * math.cos(math.radians(i * 45 + a)):.2f} {32 + r * math.sin(math.radians(i * 45 + a)):.2f}" for i in range(8) for a, r in ((-15, 20), (-10, 28), (10, 28), (15, 20))) + "Z"
    plate(teeth + circle(32, 32, 8), "gold", 0, 7, 1.8); ring(32, 32, 15, 1.2, "gold2", 7)


def spring():
    """A twig in blossom."""
    tube("M6 60Q24 50 34 34Q44 18 56 6", 2.2, "wood", 0); tube("M26 45Q40 46 52 40", 1.5, "wood", 0)
    for x, y, r in ((23, 26, 1.25), (48, 44, 1), (47, 15, .8)):
        for i in range(5):
            a = math.radians(i * 72 - 90)
            ball(x + math.cos(a) * 8.6 * r, y + math.sin(a) * 8.6 * r, 6.4 * r, "blossom", 5, sx=1.05, sy=.86, sz=.42, turn=i * 72 - 90)
        ball(x, y, 3.6 * r, "sand", 8, sz=.7)
    for x, y, t in ((13, 47, -50), (38, 55, 30), (59, 28, 60)): ball(x, y, 6.5, "leaf", 2, sy=.5, sz=.35, turn=t)


def summer():
    """The sun of the old almanacs."""
    plate(star(32, 32, 30, .60, 8), "gold2", 0, 3, 1); plate(star(32, 32, 27, .62, 8, 22.5), "gold", 2, 3, 1.2)
    ball(32, 32, 15.5, "sun", 5, sz=.5); ring(32, 32, 15.5, 1.5, "gold2", 6)


def autumn():
    """An oak leaf and an acorn."""
    plate("M30 60C29 52 27 49 22 49C15 50 12 44 16 40C8 40 6 32 13 29C8 24 13 17 20 20C20 10 27 4 33 3C38 7 42 13 40 21C48 18 53 25 48 30C55 33 53 41 45 41C48 46 44 51 38 49C34 49 33 53 33 60Z", "rust", 0, 3.4, 1.4)
    tube("M31 61Q30 34 32 9", 1.1, "fire", 3.4)
    for a, b in (((31, 45), (20, 43)), ((31, 44), (42, 42)), ((31, 32), (17, 29)), ((31, 31), (45, 28)), ((32, 21), (24, 16))): tube(f"M{a[0]} {a[1]}L{b[0]} {b[1]}", .8, "fire", 3.2)
    ball(49, 51, 7, "sand", 6, sy=1.25); ball(49, 45, 7.6, "wood", 7, sy=.62); tube("M49 41L51 36", 1.3, "wood", 7)


def winter():
    """A snowflake."""
    for i in range(6):
        a = math.radians(i * 60)
        at = lambda r, o=0: f"{32 + math.sin(a) * r + math.cos(a) * o:.2f} {32 - math.cos(a) * r + math.sin(a) * o:.2f}"
        tube(f"M{at(0)}L{at(28)}", 2.1, "ice", 3)
        for r, o in ((13, 7.5), (20, 6.5)): tube(f"M{at(r + 5, o)}L{at(r)}L{at(r + 5, -o)}", 1.7, "ice", 3)
        ball(32 + math.sin(a) * 28, 32 - math.cos(a) * 28, 2.9, "ice", 3)
    ball(32, 32, 5, "ice", 4)


ICONS = {f.__name__.strip("_"): f for f in (book, ledger, treaty, swords, shield, helmet, recruit, crown, coin, people, flag, hourglass, rings, house, castle, tent, gift, trade, eye, compass, map_, mountains, hills, forest, jungle, marsh, plains, star_, warning, burst, anchor, menu, spring, summer, autumn, winter)}
