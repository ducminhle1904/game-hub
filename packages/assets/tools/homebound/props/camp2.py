"""Đồ trại đợt 1: luống đất, cột anten đổ; và gai, sừng, mắt của Mẹ Gai."""
import math
from _p import *


def block(size, at, color, bevel=0.03, rot=(0, 0, 0)):
    return put(box(size, (0, 0, 0), color, bevel=bevel), at, rot)


def plot():
    out = [block((1.7, 0.12, 0.25), (0, s * 0.79, 0.125), 0xa56a3c) for s in (-1, 1)]
    out += [block((0.12, 1.46, 0.23), (s * 0.79, 0, 0.115), 0x946038) for s in (-1, 1)]
    out.append(block((1.48, 1.48, 0.12), (0, 0, 0.08), SOIL, 0.0))
    out += [put(box((1.36, 0.22, 0.1), (0, 0, 0), 0x7d584e, bevel=0.04), (0, y, 0.15)) for y in (-0.45, 0, 0.45)]
    return out


def ruinMast():
    out = [cyl(0.55, 0.25, ROCK, n=7, r2=0.4, bevel=0.04)]
    # thân giàn gãy gập: đoạn đứng, đoạn đổ chạm đất
    legs = [polar(0.24, d) for d in (90, 210, 330)]
    for x, y, _ in legs:
        out.append(tube([(x, y, 0.2), (x * 0.6, y * 0.6, 1.7)], 0.045, 5, STEEL))
        out.append(tube([(x * 0.6 + 0.05, y * 0.6, 1.72), (1.1 + x * 0.3, y * 0.5, 0.9), (2.1 + x * 0.2, y * 0.4, 0.14)], 0.038, 4, 0x8a6a58))
    for z in (0.6, 1.15, 1.65):
        k = 1 - 0.4 * (z - 0.2) / 1.5
        out.append(tube([(x * k, y * k, z) for x, y, _ in legs], 0.025, 4, DARK, closed=True))
    out.append(put(lathe([(0.08, 0), (0.35, 0.08), (0.52, 0.24)], 10, lambda i, c: CREAM if c.z < 0.16 else ROCK_D, top=True, bottom=True, angle=50), (2.15, -0.1, 0.18), (62, 25, 0)))
    out.append(tube([(2.15, -0.1, 0.3), (2.5, -0.55, 0.55)], 0.03, 4, DARK))
    out.append(ball(0.07, (2.5, -0.55, 0.55), ORANGE, n=6, m=3))
    out.append(tube([(0, 0, 1.7), (0.3, -0.25, 1.1), (0.5, -0.3, 0.2), (0.9, -0.45, 0.04)], 0.022, 4, DARK))
    out += [ball(r, at, MOSS, n=7, m=3, s=(1.3, 1.1, 0.4), jitter=0.25, seed=i) for i, (r, at) in enumerate(((0.3, (-0.15, -0.3, 0.22)), (0.18, (0.05, 0.05, 1.72)), (0.2, (1.25, 0, 0.84))))]
    out += [leaf((x, y, 0.2), d, 0.4, 0.22, LEAF, up=30) for x, y, d in ((0.3, -0.35, 320), (-0.45, -0.1, 190), (2.0, 0.2, 80))]
    return out


def bossback():
    """Gai lưng và sừng của Mẹ Gai, dựng quanh một thân bán kính 1 đặt tâm ở gốc; bộ dựng phóng cho khớp."""
    out = []
    for d, h in (((0, 0.55, 0.85), 0.95), ((0.45, 0.65, 0.6), 0.75), ((-0.45, 0.65, 0.6), 0.75), ((0, 0.92, 0.4), 0.8), ((0.75, 0.55, 0.3), 0.55), ((-0.75, 0.55, 0.3), 0.55), ((0, 0.15, 1), 0.7), ((0.35, 0.9, 0.05), 0.5), ((-0.35, 0.9, 0.05), 0.5)):
        d = Vector(d).normalized()
        out.append(spike(d * 0.82, d, 0.24, h, 0xf2d24a, n=6))
        out.append(spike(d * 0.86, d, 0.29, h * 0.38, 0x7a3f8c, n=6))
    for s in (-1, 1):
        out.append(put(mesh(*horn(s)), (0, 0, 0)) if False else horn(s))
    return out


def horn(s):
    pts = [(s * 0.55, -0.2, 0.74), (s * 0.98, -0.28, 1.08), (s * 1.08, -0.45, 1.46), (s * 0.82, -0.6, 1.74)]
    radii = [0.2, 0.15, 0.09, 0.005]
    v = []
    for p, r in zip(pts, radii):
        v += [(p[0] + r * math.cos(a), p[1] + r * math.sin(a), p[2]) for a in (math.tau * i / 6 for i in range(6))]
    f = [(j * 6 + i, j * 6 + (i + 1) % 6, (j + 1) * 6 + (i + 1) % 6, (j + 1) * 6 + i) for j in range(3) for i in range(6)]
    return mesh(v, f, 0xefe2c4, angle=60)


def build():
    return {'plot': plot(), 'ruinMast': ruinMast(), 'bossback': bossback()}
