"""Mạch ngoài trời, đá chắn, kho giấu, mầm. Đơn vị mét."""
import random
from _p import *


def rocks(spec, color, seed=1, n=7, m=4):
    return [ball(r, at, color, n=n, m=m, s=s, jitter=0.18, seed=seed + i, angle=20) for i, (r, at, s) in enumerate(spec)]


def base_ring(color, r=0.55, n=5):
    return [ball(0.14 + 0.04 * (i % 3), polar(r, d, 0.05), color, n=5, m=3, s=(1.2, 1, 0.6), jitter=0.2, seed=i, angle=20) for i, d in enumerate(around(n, 20))]


def scrap(dry):
    out = base_ring(SOIL, 0.6, 7)
    if not dry:
        out.append(put(box((1.0, 0.14, 1.35), (0, 0, 0), CREAM, bevel=0.05), (-0.05, 0.1, 0.62), (-14, 12, 8)))
        out.append(put(box((1.02, 0.17, 0.2), (0, 0, 0), ORANGE, bevel=0.03), (0.04, 0.05, 0.86), (-14, 12, 8)))
        out.append(put(box((0.45, 0.13, 0.5), (0, 0, 0), STEEL, bevel=0.04), (0.42, 0.0, 1.25), (-20, 38, 8)))
        out.append(tube([(-0.4, -0.05, 1.0), (-0.75, -0.2, 0.9), (-0.8, -0.3, 0.45), (-0.6, -0.45, 0.04)], 0.04, 5, DARK))
        out.append(tube([(0.3, 0.0, 0.8), (0.6, -0.3, 0.55), (0.75, -0.35, 0.04)], 0.035, 5, ORANGE))
    out.append(put(box((0.5, 0.4, 0.08), (0, 0, 0), STEEL, bevel=0.02), (0.35, -0.35, 0.07), (8, -10, 30)))
    out.append(put(box((0.2, 0.16, 0.42), (0, 0, 0), DARK, bevel=0.03), (-0.3, 0.05, 0.14), (-20, 18, 0)))
    return out


def ore(dry):
    if dry:
        return rocks([(0.4, (-0.2, 0, 0.18), (1.2, 1, 0.6)), (0.28, (0.35, -0.15, 0.12), (1.1, 1, 0.6)), (0.2, (0.15, 0.35, 0.1), (1, 1, 0.7))], ROCK_D, 7)
    out = rocks([(0.62, (0, 0.05, 0.45), (1.1, 0.95, 0.95)), (0.38, (0.52, -0.1, 0.25), (1, 1, 0.9)), (0.3, (-0.55, -0.15, 0.2), (1, 1, 0.8))], ROCK_D, 2)
    for i, (at, r) in enumerate((((0.2, -0.45, 0.72), 0.24), ((-0.3, -0.4, 0.4), 0.2), ((-0.1, -0.1, 1.0), 0.23), ((0.66, -0.35, 0.35), 0.16), ((-0.55, 0.1, 0.62), 0.17))):
        out.append(ball(r, at, ORANGE, n=5, m=3, jitter=0.25, seed=i, angle=15, shade=(0.9, 1.3)))
    return out


def fiber(dry):
    out = base_ring(SOIL, 0.35, 5)
    rnd = random.Random(4)
    for i in range(9 if dry else 14):
        deg, r = i * 137.5, 0.08 + 0.022 * i
        x, y, _ = polar(r, deg)
        col = (0xd9c36a, 0xb7d46a, 0xefdc8e)[i % 3]
        if dry:
            out.append(spike((x, y, 0), (x * 0.3, y * 0.3, 1), 0.045, 0.14 + 0.08 * rnd.random(), col, n=3))
        else:
            h = 0.7 + 0.35 * rnd.random()
            out.append(tube([(x * 0.6, y * 0.6, 0), (x, y, h * 0.6), (x * 1.9, y * 1.9, h)], 0.028, 3, col))
            out.append(spike((x * 1.9, y * 1.9, h - 0.02), (x, y, 0.3), 0.07, 0.22, 0xfff2b0, n=4))
    return out


def fiber_far():
    out = []
    for i in range(8):
        x, y, _ = polar(0.1 + 0.035 * i, i * 137.5)
        h = 0.75 + 0.04 * i
        out.append(spike((x * 0.6, y * 0.6, 0), (x * 1.3, y * 1.3, h), 0.05, h * 1.15, (0xd9c36a, 0xb7d46a, 0xefdc8e)[i % 3], n=3))
    return out


def crystal(dry):
    body = rocks([(0.45, (0, 0, 0.1), (1.3, 1.15, 0.5)), (0.22, (0.5, -0.2, 0.08), (1, 1, 0.7))], ROCK_D, 11)
    glow = []
    if dry:
        body += [shard(p, d, 0.11, 0.2, 0x5b8fb0, n=5) for p, d in (((0, 0, 0.2), (0.1, 0, 1)), ((0.25, -0.15, 0.15), (0.5, -0.3, 1)), ((-0.3, 0.05, 0.15), (-0.4, 0, 1)))]
    else:
        glow = [shard((0, 0, 0.15), (0.04, 0, 1), 0.23, 1.28, WHITE), shard((0.24, -0.08, 0.15), (0.5, -0.2, 0.8), 0.15, 0.85, WHITE), shard((-0.27, 0.02, 0.15), (-0.45, 0.05, 0.85), 0.16, 0.95, WHITE), shard((-0.02, -0.25, 0.12), (-0.1, -0.55, 0.65), 0.1, 0.55, WHITE), shard((0.1, 0.25, 0.12), (0.2, 0.55, 0.75), 0.11, 0.65, WHITE)]
    return body, glow


def hop(dry):
    out = base_ring(MOSS, 0.5, 6)
    out.append(put(lathe([(0.24, 0), (0.16, 0.15), (0.17, 0.4), (0.25, 0.48)], 9, 0xf3e6d8, angle=60)))
    out.append(put(lathe([(0.3, 0.38), (0.56, 0.42), (0.58, 0.52), (0.45, 0.64), (0.002, 0.7)], 12, 0xff6fa5, top=False, bottom=True, angle=60, shade=(0.85, 1.15))))
    for d, r in ((250, 0.3), (330, 0.34), (50, 0.28), (150, 0.32)):
        out.append(ball(0.07, polar(r, d, 0.665), 0xfff0f5, n=6, m=3, s=(1, 1, 0.45)))
    out.append(ball(0.14, (0.38, -0.3, 0.14), 0xff8fbb, n=8, m=4, s=(1, 1, 0.8)))
    return out


def lamp(dry):
    """Củ phát sáng cắm đất: củ tròn thuôn, lá trên đỉnh, rễ bò ra."""
    body = base_ring(SOIL, 0.34, 5)
    body += [tube([polar(0.12, d, 0.14), polar(0.27, d, 0.07), polar(0.42, d, 0.01)], 0.022, 3, 0xe8d2a0) for d in around(5, 40)]
    body += [leaf((0, 0, 0.68), d, 0.46, 0.2, LEAF, up=u, droop=0.3) for d, u in ((5, 58), (175, 52), (80, 68), (262, 62))]
    body.append(cyl(0.075, 0.09, LEAF_D, (0, 0, 0.63), n=7, r2=0.04))
    glow = [put(lathe([(0.1, 0.08), (0.27, 0.15), (0.33, 0.27), (0.3, 0.4), (0.19, 0.52), (0.09, 0.61), (0.045, 0.68)], 10, WHITE, bottom=True, angle=60, shade=(1, 1)))]
    return body, glow


def boom(dry):
    body = base_ring(SOIL, 0.45, 5) + [leaf((0, 0, 0.06), d, 0.7, 0.34, LEAF_D, up=26, droop=0.3) for d in around(5)]
    body.append(ball(0.36, (0, 0, 0.42), 0xe8622c, n=9, m=5))
    for d in ((1, 0, 0.2), (-1, 0, 0.2), (0.5, -0.85, 0.25), (-0.5, -0.85, 0.25), (0, 1, 0.3), (0.65, 0, 0.75), (-0.5, 0.3, 0.8), (0, -0.5, 0.9)):
        d = Vector(d).normalized()
        body.append(spike(Vector((0, 0, 0.42)) + d * 0.31, d, 0.1, 0.22, 0xffb23c, n=4))
    body.append(tube([(0, 0, 0.75), (0.02, 0, 0.9), (0.14, 0, 0.99)], 0.03, 4, 0xc9a36a))
    glow = [spike((0.15, 0, 0.99), d, 0.05, 0.13, WHITE, n=4) for d in ((1, 0, 0), (0, 0, 1), (0, -1, 0.3), (0.3, 0.7, -0.3))]
    return body, glow


def berry(dry):
    out = [ball(r, at, col, n=8, m=4, jitter=0.14, seed=i, angle=35) for i, (r, at, col) in enumerate(((0.45, (0, 0.05, 0.42), LEAF_D), (0.34, (0.42, -0.05, 0.28), LEAF), (0.33, (-0.42, 0, 0.3), LEAF), (0.28, (0.08, -0.1, 0.72), LEAF)))]
    if not dry:
        for p in ((0.1, -0.43, 0.55), (-0.3, -0.33, 0.42), (0.52, -0.33, 0.35), (0.15, -0.34, 0.85), (-0.55, -0.22, 0.45), (0.4, -0.15, 0.62), (-0.2, -0.2, 0.75), (-0.05, -0.52, 0.28), (0.3, 0.45, 0.6), (-0.4, 0.3, 0.55)):
            out.append(ball(0.11, p, 0xe23860, n=6, m=4))
    return out


def boulder():
    big = rocks([(1.55, (-0.55, 0, 1.35), (0.75, 0.9, 1.15)), (1.45, (0.65, 0.1, 1.2), (0.78, 0.95, 1.05)), (0.95, (0.1, 0.15, 2.6), (1.15, 0.95, 0.8))], ROCK, 21, n=8, m=5)
    big += rocks([(0.55, (-1.35, -0.6, 0.35), (1, 1, 0.8)), (0.45, (1.4, -0.55, 0.3), (1, 1, 0.8))], ROCK_D, 31, n=6, m=3)
    # vết nứt sẫm dích dắc ở mặt trước, gợi ý phá được
    big.append(tube([(-0.1, -1.0, 3.0), (0.12, -1.38, 2.3), (-0.12, -1.48, 1.75), (0.18, -1.45, 1.15), (0.0, -1.32, 0.45)], 0.075, 4, 0x1d1a2c))
    big.append(tube([(-0.12, -1.48, 1.75), (-0.55, -1.4, 1.55), (-0.8, -1.3, 1.1)], 0.055, 4, 0x1d1a2c))
    big.append(tube([(0.18, -1.45, 1.15), (0.6, -1.38, 0.95)], 0.05, 4, 0x1d1a2c))
    big.append(ball(0.5, (0.1, 0.15, 3.25), MOSS, n=8, m=3, s=(1.5, 1.2, 0.3), jitter=0.2, seed=8))
    return big


def chest():
    """Kho giấu của Nấm Con: gốc cây rỗng đội mũ nấm, ló đồ ăn cắp."""
    out = [put(lathe([(0.52, 0), (0.42, 0.14), (0.4, 0.5), (0.46, 0.56)], 10, 0x8a5c4a, top=False, angle=50))]
    out.append(cyl(0.38, 0.03, 0x241a2a, (0, 0, 0.46), n=10))
    out.append(put(lathe([(0.55, 0), (0.58, 0.08), (0.44, 0.27), (0.2, 0.38), (0.002, 0.4)], 11, 0xb060d8, top=False, bottom=True, angle=60), (0.06, 0.34, 0.78), (-48, 0, 0)))
    for p in ((-0.14, 0.04, 1.06), (0.26, 0.1, 0.98), (0.06, 0.3, 1.2)):
        out.append(ball(0.07, p, 0xf6e8ff, n=6, m=3, s=(1, 1, 0.5)))
    out.append(shard((-0.15, -0.05, 0.42), (-0.35, -0.2, 1), 0.09, 0.42, 0x58d8e8, n=5))
    out.append(put(box((0.3, 0.06, 0.34), (0, 0, 0), CREAM, bevel=0.015), (0.12, -0.02, 0.62), (-10, 22, 0)))
    out.append(ball(0.12, (0.24, -0.2, 0.54), 0xe23860, n=7, m=4))
    out += [leaf(polar(0.44, d, 0.06), d, 0.34, 0.2, LEAF, up=15) for d in (200, 250, 330)]
    return out


def sprout():
    return [ball(0.14, (0, 0, 0.01), SOIL, n=7, m=3, s=(1, 1, 0.45)), tube([(0, 0, 0), (0.0, 0, 0.14)], 0.022, 4, 0x7fd06a), leaf((0, 0, 0.13), 0, 0.17, 0.11, 0x8fe070, up=35, droop=0.15), leaf((0, 0, 0.13), 180, 0.17, 0.11, 0x8fe070, up=35, droop=0.15)]


def build():
    out = {}
    for f in (scrap, ore, fiber, crystal, hop, lamp, boom, berry):
        for dry in (False, True):
            if dry and f.__name__ in ('hop', 'lamp', 'boom'):
                continue
            name = f'n_{f.__name__}' + ('~dry' if dry else '')
            r = f(dry)
            if isinstance(r, tuple):
                out[name] = r[0]
                if r[1]:
                    out[f'n_{f.__name__}Glow'] = r[1]
            else:
                out[name] = r
    out['n_fiber~far'] = fiber_far()
    out['boulder'], out['chest'], out['sprout'] = boulder(), chest(), sprout()
    return out
