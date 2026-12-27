"""Rùa Núi: mai ba tầng khớp SHELL (shared/map.ts), mặt tầng phẳng để đứng; rêu và nấm chỉ mọc sát mép."""
import math, random, sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[2] / 'dungeon' / 'models')]
from haiau_lib import *

SHELL = ((6.4, 2.6), (5.0, 3.8), (3.4, 4.7))
SKIN, SKIN_D, ROCK, ROCK_D, PLATE, PLATE_L, MOSS, MOSS_L, BELLY = 0x7fa98c, 0x5d8470, 0x77806f, 0x59635a, 0x86986a, 0x9aab74, 0x5f9e48, 0x86bd55, 0xe2cf94


def tier(r, top, low, out, n):
    """Một tầng mai: thành phồng, mép bo, mặt trên phẳng ở đúng độ cao top."""
    w = lambda i, j: 1 + (0.025 if i % 3 else -0.02) if j < 3 else 1
    col = lambda k, c: (ROCK_D if (k % n) % 4 else ROCK) if k // n == 0 else (ROCK if (k % n + 2) % 4 else 0x8a9282) if k // n == 1 else (MOSS if (k % n) % 3 else 0x6f8f55) if k // n == 2 else PLATE_L
    o = [L(0, 0, 0, [(r + out * 0.4, low), (r + out, low + (top - low) * 0.45), (r + 0.12, top - 0.16), (r, top)], n, col, bumps=w, angle=35, top=True)]
    # tấm mai lát phẳng trên mặt tầng
    m = n // 3
    for i in range(m):
        a, b = 2 * math.pi * (i + 0.08) / m, 2 * math.pi * (i + 0.92) / m
        pts = [(math.cos(t) * k, top + 0.004, math.sin(t) * k) for t, k in ((a, r * 0.66), (a, r * 0.95), ((a + b) / 2, r * 0.98), (b, r * 0.95), (b, r * 0.66))]
        o.append(M(pts, [(4, 3, 2, 1, 0)], PLATE if i % 2 else 0x7a8c60, shade=(1, 1)))
    return o


def mushroom(x, y, z, k, cap):
    return [L(x, y, z, [(0.11 * k, 0), (0.08 * k, 0.42 * k)], 5, 0xeadfc0), L(x, y + 0.36 * k, z, [(0.34 * k, 0), (0.28 * k, 0.16 * k), (0.06 * k, 0.28 * k)], 6, cap, angle=60)]


def turtle():
    o = []
    for (r, top), low, out, n in zip(SHELL, (1.25, 2.55, 3.75), (0.35, 0.22, 0.2), (24, 20, 18)):
        o += tier(r, top, low, out, n)
    o.append(L(0, 0, 0, [(4.6, 0.55), (6.1, 1.0), (6.5, 1.3)], 24, BELLY))
    o.append(ring(0, 1.32, 0, 6.55, 0.2, PLATE, 24, 4))
    # bốn chân cột và móng
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * 4.7, sz * 4.1
            o.append(L(x, 0, z, [(1.35, 0), (1.45, 0.35), (1.15, 1.0), (1.25, 1.4), (0.7, 1.75)], 10, SKIN, angle=55))
            for i in (-1, 0, 1):
                a = math.atan2(sz, sx) + i * 0.5
                o.append(ball(x + math.cos(a) * 1.35, 0.25, z + math.sin(a) * 1.35, 0.33, 0xeadfc0, 6, 3, 0.8))
    o.append(T([(0, 1.3, -6.0), (0, 0.9, -7.2), (0, 0.7, -8.0)], 0.5, SKIN_D, 8))
    o.append(T([(0, 1.45, 5.2), (0, 1.4, 6.4)], 1.0, SKIN_D, 10))
    # rêu và nấm trên mép từng tầng
    rnd = random.Random(12)
    for (r, top), count in zip(SHELL, (14, 11, 7)):
        for i in range(count):
            a = 2 * math.pi * (i + rnd.random() * 0.6) / count
            x, z, s = math.cos(a) * r * 0.97, math.sin(a) * r * 0.97, 0.3 + rnd.random() * 0.32
            o.append(ball(x, top - 0.08, z, s, MOSS if i % 3 else MOSS_L, 6, 3, 0.5))
            if i % 2:
                o.append(T([(x * 1.025, top - 0.05, z * 1.025), (x * 1.055, top - 0.5 - rnd.random() * 0.4, z * 1.055)], 0.09, MOSS, 3))
            if i % 4 == 1:
                k = 0.8 + rnd.random() * 0.5
                o += mushroom(x * 0.985, top, z * 0.985, k, (0xe8705a, 0xf2c14e, 0xb98cff)[i % 3])
    return o


def turtleHead():
    o = [ball(0, 1.45, 7.55, 1.3, SKIN, 18, 9, 0.9), B(0, 1.0, 8.35, 1.7, 0.75, 1.1, SKIN, 0.34), B(0, 0.7, 8.3, 1.55, 0.35, 1.0, BELLY, 0.15),
         T([(x, 0.9 + 0.2 * (x / 0.75) ** 2, 8.93 - 0.3 * (x / 0.75) ** 2) for x in (-0.75, -0.4, 0, 0.4, 0.75)], 0.05, SKIN_D, 4)]
    for s in (-1, 1):
        o += [ball(s * 0.2, 1.3, 8.9, 0.07, SKIN_D, 6, 3),
              # mí nhắm và lông mày đá rêu
              T([(s * 0.42, 1.68, 8.66), (s * 0.66, 1.56, 8.6), (s * 0.92, 1.66, 8.38)], 0.06, SKIN_D, 5),
              B(s * 0.68, 2.08, 8.33, 0.6, 0.22, 0.5, ROCK, 0.1, yaw=s * 0.5), ball(s * 0.55, 2.22, 8.2, 0.24, MOSS, 7, 4, 0.5)]
    o += [ball(0, 2.55, 7.5, 0.5, MOSS, 10, 4, 0.35)] + mushroom(0.3, 2.55, 7.25, 0.7, 0xf2c14e)
    return o


def turtleEye():
    o = []
    for s in (-1, 1):
        x, z = s * 0.66, 8.73
        o += [disc(x, 1.66, z, 0.23, 0.05, 0xfff2b0, 5), disc(x - s * 0.02, 1.64, z + 0.035, 0.11, 0.03, 0x14303a, 4)]
    return o


def build():
    return {f.__name__: f() for f in (turtle, turtleHead, turtleEye)}
