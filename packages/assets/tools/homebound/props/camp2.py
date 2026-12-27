"""Đồ trại đợt 1: bàn chế tạo, kho, cột khiên, trạm oxy, luống đất, cột anten đổ; và gai, sừng, mắt của Mẹ Gai."""
import math
from _p import *


def block(size, at, color, bevel=0.03, rot=(0, 0, 0)):
    return put(box(size, (0, 0, 0), color, bevel=bevel), at, rot)


def bench():
    out = [block((1.9, 0.85, 0.1), (0, 0, 0.9), CREAM), block((1.92, 0.87, 0.04), (0, 0, 0.855), ORANGE, 0.01)]
    out += [block((0.12, 0.12, 0.85), (x, y, 0.42), STEEL) for x in (-0.82, 0.82) for y in (-0.32, 0.32)]
    out.append(block((1.6, 0.6, 0.06), (0, 0, 0.3), BLUE))
    out.append(block((0.55, 0.45, 0.3), (-0.45, 0, 0.48), ORANGE, 0.05))
    out.append(block((0.4, 0.4, 0.2), (0.4, 0.02, 0.43), STEEL, 0.05))
    out += [block((0.09, 0.09, 0.95), (x, 0.38, 1.42), DARK) for x in (-0.85, 0.85)]
    out.append(block((1.8, 0.08, 0.6), (0, 0.4, 1.55), BLUE))
    # đồ nghề treo: búa, cờ lê, cưa
    out += [block((0.07, 0.06, 0.36), (-0.55, 0.33, 1.48), 0xa56a3c), block((0.24, 0.1, 0.11), (-0.55, 0.32, 1.7), STEEL)]
    out += [block((0.07, 0.05, 0.4), (-0.15, 0.33, 1.5), CREAM), put(lathe([(0.1, -0.03), (0.1, 0.03)], 8, CREAM, bottom=True, angle=30), (-0.15, 0.33, 1.73), (90, 0, 0))]
    out += [block((0.42, 0.03, 0.18), (0.4, 0.34, 1.55), STEEL, 0.008, (0, 18, 0)), block((0.14, 0.08, 0.14), (0.66, 0.33, 1.46), ORANGE, 0.02, (0, 18, 0))]
    # ê tô, đèn bàn
    out += [block((0.26, 0.22, 0.12), (0.68, -0.18, 1.01), DARK), block((0.06, 0.2, 0.16), (0.6, -0.18, 1.13), STEEL, 0.01), block((0.06, 0.2, 0.16), (0.76, -0.18, 1.13), STEEL, 0.01)]
    out += [tube([(-0.75, 0.2, 0.95), (-0.75, 0.2, 1.3), (-0.55, 0.05, 1.4)], 0.028, 5, DARK), spike((-0.45, -0.02, 1.3), (-0.2, 0.15, 1), 0.14, 0.16, ORANGE, n=8)]
    out.append(block((0.4, 0.28, 0.06), (0.05, -0.15, 0.98), STEEL, 0.015, (0, 0, 12)))
    return out


def store():
    def crate(at, w, color, rz=0, lid=None):
        x, y, z = at
        parts = [block((w, w * 0.8, w * 0.68), (x, y, z + w * 0.34), color, 0.05, (0, 0, rz))]
        parts.append(block((w * 1.03, w * 0.83, w * 0.1), (x, y, z + w * 0.45), DARK, 0.01, (0, 0, rz)))
        parts.append(block((w * 0.22, 0.05, w * 0.18), (x, y - w * 0.43, z + w * 0.45), CREAM, 0.012, (0, 0, rz)))
        return parts
    out = crate((-0.52, 0, 0), 0.95, ORANGE, -4) + crate((0.55, 0.02, 0), 0.9, BLUE, 6)
    out += crate((-0.3, 0.05, 0.66), 0.82, CREAM, 8)
    # thùng trên mở: ruột sẫm, đồ ló ra, nắp dựng nghiêng
    out.append(block((0.68, 0.52, 0.05), (-0.3, 0.05, 1.22), 0x241a2a, 0.0, (0, 0, 8)))
    out.append(block((0.82, 0.09, 0.62), (-0.34, 0.5, 1.4), CREAM, 0.03, (-24, 0, 8)))
    out += [shard((-0.45, 0, 1.2), (-0.2, 0, 1), 0.09, 0.3, 0x58d8e8, n=5), ball(0.14, (-0.15, -0.05, 1.3), ORANGE, n=6, m=3, angle=20), tube([(-0.3, 0.1, 1.2), (0.0, 0.15, 1.52)], 0.05, 5, STEEL)]
    out.append(cyl(0.2, 0.5, STEEL, (0.72, 0.0, 0.62), n=10, bevel=0.05))
    out.append(cyl(0.21, 0.08, ORANGE, (0.72, 0.0, 0.82), n=10))
    return out


def shield():
    out = [cyl(0.55, 0.18, STEEL, n=8, r2=0.45, bevel=0.04), cyl(0.3, 0.3, CREAM, (0, 0, 0.16), n=8, r2=0.2, bevel=0.03), cyl(0.11, 1.75, DARK, (0, 0, 0.4), n=8)]
    out += [cyl(0.17, 0.14, ORANGE, (0, 0, z), n=10, bevel=0.025) for z in (0.75, 1.3, 1.85)]
    for d in around(3, 90):
        out.append(tube([polar(0.45, d, 0.1), polar(0.34, d, 0.65), polar(0.12, d, 1.05)], 0.055, 5, CREAM))
        out.append(tube([polar(0.1, d, 1.95), polar(0.42, d, 2.15), polar(0.44, d, 2.4)], 0.04, 5, STEEL))
    out.append(tube([polar(0.45, d, 2.25) for d in around(14)], 0.065, 5, ORANGE, closed=True))
    out.append(cyl(0.2, 0.1, CREAM, (0, 0, 2.1), n=10, bevel=0.02))
    glow = [ball(0.19, (0, 0, 2.41), WHITE, n=10, m=6, shade=(1, 1)), tube([polar(0.52, d, 2.25) for d in around(14)], 0.022, 4, WHITE, closed=True, shade=(1, 1))]
    return out, glow


def pump():
    out = [block((1.25, 0.85, 0.16), (0, 0, 0.08), STEEL, 0.05)]
    for x in (-0.3, 0.3):
        out.append(put(lathe([(0.2, 0.15), (0.26, 0.28), (0.26, 1.6), (0.18, 1.82), (0.07, 1.88)], 10, CREAM, bottom=True, angle=50), (x, 0.08, 0)))
        out += [cyl(0.275, 0.09, ORANGE, (x, 0.08, z), n=10) for z in (0.45, 1.4)]
        out.append(cyl(0.06, 0.14, DARK, (x, 0.08, 1.86), n=6))
    out.append(tube([(-0.3, 0.08, 1.98), (-0.3, 0.08, 2.12), (0, 0.08, 2.2), (0.3, 0.08, 2.12), (0.3, 0.08, 1.98)], 0.05, 6, DARK))
    out.append(block((0.5, 0.26, 0.62), (0, -0.24, 0.75), BLUE, 0.05))
    out.append(put(lathe([(0.15, -0.04), (0.15, 0.04)], 12, ORANGE, bottom=True, bevel=0.012), (0, -0.39, 0.88), (90, 0, 0)))
    out.append(put(lathe([(0.11, -0.01), (0.11, 0.01)], 12, CREAM, bottom=True, angle=30), (0, -0.44, 0.88), (90, 0, 0)))
    out.append(block((0.025, 0.015, 0.1), (0.025, -0.457, 0.915), DARK, 0.0, (0, 30, 0)))
    out.append(tube([(0.2, -0.28, 0.55), (0.55, -0.4, 0.45), (0.62, -0.25, 0.2), (0.4, -0.3, 0.17)], 0.05, 6, DARK))
    return out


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
    body, glow = shield()
    return {'bench': bench(), 'store': store(), 'shield': body, 'shieldGlow': glow, 'pump': pump(), 'plot': plot(), 'ruinMast': ruinMast(), 'bossback': bossback()}
