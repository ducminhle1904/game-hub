"""Hải Âu nhìn từ ngoài (cho phim): cả con tàu dài 40 m, năm mảnh vỡ, khoang rơi. Mũi về -Z."""
import math, random, sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[2] / 'dungeon' / 'models')]
from haiau_lib import *

# (z, nửa rộng, nửa cao)
HULL = [(-20, 0.6, 0.5), (-18.5, 2.6, 2.0), (-15, 4.6, 3.2), (-10, 4.4, 3.4), (-5, 6.0, 3.9), (3, 6.2, 4.0), (10, 5.4, 3.6), (15, 5.8, 3.4), (19, 4.0, 2.6)]
CY = 1.7


def at(z):
    for (a, w0, h0), (b, w1, h1) in zip(HULL, HULL[1:]):
        if z <= b:
            t = (z - a) / (b - a)
            return w0 + (w1 - w0) * t, h0 + (h1 - h0) * t
    return HULL[-1][1:]


def loft(zs, n=16, jag=None):
    rnd = random.Random(int(zs[0] * 7) + 400)
    v = []
    for j, z in enumerate(zs):
        w, h = at(z)
        for i in range(n):
            a = 2 * math.pi * i / n
            dz = rnd.uniform(-1.1, 1.1) if jag and j in (0, len(zs) - 1) and abs(z) < 19 else 0
            # mặt cắt bo vuông
            c, s = math.cos(a), math.sin(a)
            v.append((w * math.copysign(abs(c) ** 0.75, c), CY + h * math.copysign(abs(s) ** 0.75, s), z + dz))
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(zs) - 1) for i in range(n)]
    col = lambda k, p: NAVY if 9 <= k % n <= 14 else ORANGE if k % n in (0, 7) else CREAM
    o = [M(v, f, col, angle=40, shade=(0.85, 1.08))]
    if not jag or abs(zs[0]) >= 19:
        o.append(M(v[:n], [tuple(reversed(range(n)))], METAL))
    if not jag:
        o.append(M(v[-n:], [tuple(range(n))], METAL))
    else:
        # ruột tàu lộ ở miệng vỡ
        for end in (0, len(zs) - 1):
            z = zs[end]
            if -19 < z < 18:
                w, h = at(z)
                for k in range(4):
                    y = CY - h * 0.6 + k * h * 0.4
                    o.append(B(rnd.uniform(-0.1, 0.1), y, z, w * 1.8, 0.25, 0.5, DARK if k % 2 else METAL))
    return o


def extras(z0, z1):
    o = []
    inside = lambda z: z0 <= z < z1
    if inside(-15):
        o += [B(0, CY + 2.55, -16.2, 4.4, 0.9, 2.6, 0x2b5d8a, 0.35), B(0, CY + 3.05, -16.0, 4.6, 0.18, 2.2, ORANGE, 0.06)]
    for z in range(-9, 13, 3):
        if inside(z):
            w, _ = at(z)
            o += [disc(s * w * 0.99, CY + 0.9, z, 0.55, 0.16, 0x9fd8ff, 8, 'x') for s in (-1, 1)]
    if inside(12):
        for s in (-1, 1):
            o += [L(s * 7.6, 0, 0, [(0, 0)], 3, DARK)] if False else []
            o += [T([(s * 7.6, CY, 8), (s * 7.6, CY, 17)], 1.6, CREAM, 10), T([(s * 7.6, CY, 6.4), (s * 7.6, CY, 8)], 1.15, ORANGE, 10),
                  T([(s * 7.6, CY, 17), (s * 7.6, CY, 19.2)], 1.25, METAL, 10), disc(s * 7.6, CY, 19.25, 0.9, 0.2, 0xffa040, 10), B(s * 5.9, CY, 12, 2.4, 0.7, 4.5, NAVY, 0.2)]
    if inside(15):
        o.append(M([(0, CY + 3.2, 11), (0, CY + 3.0, 18), (0, CY + 8, 19), (0, CY + 8, 17)], [(0, 1, 2, 3)], ORANGE))
        o.append(M([(0.01, CY + 3.2, 11), (0.01, CY + 8, 17), (0.01, CY + 8, 19), (0.01, CY + 3.0, 18)], [(0, 1, 2, 3)], ORANGE))
    if inside(0):
        o += [B(0, CY + 3.9, 0, 2.6, 0.5, 5, METAL, 0.18), T([(0, CY + 4, 1), (0, CY + 6.2, 2)], 0.12, STEEL), ball(0, CY + 6.3, 2.05, 0.35, RED)]
    return o


def build():
    zs = [z for z, _, _ in HULL]
    out = {'out': loft(zs) + extras(-21, 21)}
    for i, part in enumerate(([-20, -18.5, -15, -12], [-12, -10, -5], [-5, -1, 3], [3, 7, 10, 12], [12, 15, 19])):
        out[f'break{i + 1}'] = loft(part, 14, jag=True) + extras(part[0], part[-1] if i < 4 else 21)
    out['podOut'] = [L(0, 0, 0, [(0.8, 0), (1.6, 0.5), (1.75, 1.5), (1.45, 2.5), (0.7, 3.1)], 14, lambda k, c: ORANGE if k // 14 == 1 else CREAM, angle=50),
                     cyl(0, -0.25, 0, 0.9, 0.3, 14, DARK), disc(0, 1.7, 1.62, 0.55, 0.3, 0x9fd8ff, 14), ring(0, 1.7, 1.77, 0.6, 0.09, METAL, 14, 5, 'z'),
                     ring(0, 0.6, 0, 1.67, 0.1, METAL, 14, 5), L(0, 3.08, 0, [(0.72, 0), (0.3, 0.3)], 14, ORANGE)] + [B(s * 1.75, 0.7, 0, 0.25, 1.4, 0.7, NAVY, 0.08) for s in (-1, 1)]
    return out
