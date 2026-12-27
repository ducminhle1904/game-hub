"""Món đồ trong ba lô: hiện rất to ở giao diện, nhỏ 40 px vẫn phải nhận ra bằng hình. Cỡ do bộ dựng ép về 0,34 m."""
from _p import *


def scrap():
    plate = [(-1.0, -0.55), (0.25, -0.8), (1.0, -0.25), (0.55, 0.1), (0.95, 0.65), (-0.2, 0.75), (-0.45, 0.35), (-0.95, 0.55)]
    n = len(plate)
    v = [(x, y, 0.3 * x * x) for x, y in plate] + [(x, y, 0.3 * x * x + 0.2) for x, y in plate]
    f = [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    out = [put(mesh(v, f, lambda i, c: CREAM if i == 1 else STEEL, bevel=0.05), (0, 0, 0.35), (24, 0, 12))]
    out.append(put(box((0.3, 1.3, 0.07), (0, 0, 0), ORANGE, bevel=0.02), (-0.2, 0.0, 0.68), (24, -6, 12)))
    for x, y in ((-0.7, -0.3), (0.45, -0.45), (0.45, 0.45)):
        out.append(put(cyl(0.11, 0.1, DARK, n=6), (x, y * 0.9, 0.3 * x * x + 0.53 + y * 0.4), (24, 0, 12)))
    return out


def ore():
    out = [ball(0.75, (0, 0, 0.55), ROCK_D, n=7, m=4, s=(1.1, 0.95, 0.8), jitter=0.22, seed=3, angle=20)]
    for at, d, r in (((0.35, -0.45, 0.8), (0.5, -0.6, 0.6), 0.3), ((-0.5, -0.35, 0.6), (-0.8, -0.6, 0.2), 0.24), ((-0.1, 0.0, 1.0), (-0.1, -0.2, 1), 0.33), ((0.6, 0.2, 0.45), (1, 0.1, 0.1), 0.22)):
        out.append(ball(r, at, ORANGE, n=5, m=3, jitter=0.2, seed=int(r * 100), angle=15, shade=(0.9, 1.3)))
    return out


def fiber():
    out = []
    for i, deg in enumerate(around(9)):
        x, y, _ = polar(0.2, deg)
        out.append(tube([(x * 2.6, y * 2.6, 0.0), (x, y, 0.55), (x * 0.9, y * 0.9, 0.85), (x * 2.9, y * 2.9, 1.5 + 0.12 * (i % 3))], 0.085, 4, (0xd9c36a, 0xb7d46a, 0xefdc8e)[i % 3]))
    out.append(cyl(0.36, 0.26, ORANGE, (0, 0, 0.55), n=9, bevel=0.05))
    return out


def crystal():
    body = [ball(0.5, (0, 0, 0.16), ROCK_D, n=7, m=3, s=(1.25, 1.1, 0.5), jitter=0.15, seed=5, angle=20)]
    glow = [shard((0, 0, 0.15), (0, 0, 1), 0.3, 1.45, WHITE), shard((0.28, -0.1, 0.15), (0.6, -0.2, 0.7), 0.19, 1.0, WHITE), shard((-0.3, 0.05, 0.15), (-0.55, 0, 0.75), 0.17, 0.85, WHITE), shard((-0.02, -0.28, 0.15), (-0.15, -0.6, 0.6), 0.13, 0.62, WHITE)]
    return body, glow


def gel():
    jelly = 0xC58BFF
    out = [put(lathe([(0.3, 0), (0.62, 0.12), (0.68, 0.4), (0.52, 0.72), (0.26, 0.98), (0.09, 1.22), (0.002, 1.4)], 12, jelly, top=False, bottom=True, angle=60, shade=(0.75, 1.2)))]
    out.append(ball(0.15, (-0.25, -0.53, 0.62), 0xf5e8ff, n=7, m=4, s=(1, 0.6, 1.3), shade=(1, 1.1)))
    out.append(ball(0.07, (-0.05, -0.62, 0.34), 0xf5e8ff, n=6, m=3, shade=(1, 1.1)))
    out.append(ball(0.22, (0.72, -0.15, 0.17), jelly, n=8, m=4))
    return out


def hop():
    out = [put(lathe([(0.34, 0), (0.22, 0.22), (0.2, 0.55), (0.28, 0.72)], 10, 0xf3e6d8, bottom=True, angle=60))]
    out.append(put(lathe([(0.5, 0.62), (0.82, 0.72), (0.84, 0.9), (0.68, 1.16), (0.4, 1.34), (0.002, 1.4)], 12, 0xff6fa5, top=False, bottom=True, angle=60, shade=(0.85, 1.15))))
    for at, r in (((0.0, -0.1, 1.38), 0.24), ((-0.5, -0.48, 1.04), 0.19), ((0.55, -0.4, 1.06), 0.16), ((0.1, 0.62, 1.1), 0.17)):
        out.append(ball(r, at, 0xfff0f5, n=7, m=3, s=(1, 1, 0.6)))
    return out


def lamp():
    """Củ phát sáng: thân tròn thuôn như củ hành, lá mọc trên đỉnh, rễ ngắn."""
    body = [leaf((0, 0, 1.22), d, 0.78, 0.34, LEAF, up=u, droop=0.3) for d, u in ((5, 58), (175, 52), (80, 68), (262, 62))]
    body += [cyl(0.13, 0.14, LEAF_D, (0, 0, 1.14), n=8, r2=0.07)]
    body += [tube([(x * 0.5, y * 0.5, 0.3), (x, y, 0.12), (x * 1.5, y * 1.5, 0.0)], 0.035, 4, 0xe8d2a0) for x, y in ((0.18, -0.08), (-0.18, -0.05), (0.02, 0.16), (-0.03, -0.18))]
    glow = [put(lathe([(0.16, 0.2), (0.45, 0.32), (0.56, 0.52), (0.52, 0.74), (0.34, 0.94), (0.17, 1.08), (0.08, 1.2)], 12, WHITE, bottom=True, angle=60, shade=(1, 1)))]
    return body, glow


def boom():
    body = [ball(0.62, (0, 0, 0.66), 0xe8622c, n=10, m=6)]
    for d in ((1, 0, 0.1), (-1, 0, 0.1), (0.5, -0.8, 0.1), (-0.5, -0.8, 0.1), (0.5, 0.8, 0.1), (-0.5, 0.8, 0.1), (0.7, -0.25, 0.75), (-0.7, -0.25, 0.75), (0, 0.6, 0.75), (0, -1, -0.3)):
        d = Vector(d).normalized()
        body.append(spike(Vector((0, 0, 0.66)) + d * 0.54, d, 0.19, 0.38, 0xffb23c))
    body.append(cyl(0.2, 0.17, DARK, (0, 0, 1.2), n=8, bevel=0.03))
    body.append(tube([(0, 0, 1.3), (0.02, 0, 1.55), (0.2, 0, 1.7), (0.4, 0, 1.7)], 0.055, 5, 0xc9a36a))
    glow = [spike((0.42, 0, 1.7), d, 0.09, 0.27, WHITE, n=4) for d in ((1, 0, 0), (0, 0, 1), (0.4, 0, -1), (-0.3, -0.6, 0.7), (0.4, 0.8, 0.3))]
    return body, glow


def berry():
    out = []
    for at, r in (((-0.36, -0.1, 0.42), 0.42), ((0.38, -0.05, 0.4), 0.4), ((0.02, 0.28, 0.6), 0.38), ((0.02, -0.38, 0.86), 0.34)):
        out.append(ball(r, at, 0xe23860, n=9, m=5))
        out.append(ball(r * 0.2, (at[0] - r * 0.35, at[1] - r * 0.75, at[2] + r * 0.4), 0xffc4d2, n=6, m=3, s=(1, 0.5, 1)))
    out.append(tube([(0, 0, 0.8), (0.05, 0.05, 1.2), (0.25, 0.05, 1.38)], 0.06, 5, LEAF_D))
    out += [leaf((0.03, 0.03, 1.12), d, 0.62, 0.4, LEAF, up=18, droop=0.2) for d in (10, 160)]
    return out


def build():
    out = {}
    for f in (scrap, ore, fiber, crystal, gel, hop, lamp, boom, berry):
        r = f()
        if isinstance(r, tuple):
            out[f.__name__], out[f.__name__ + 'Glow'] = r
        else:
            out[f.__name__] = r
    return out
