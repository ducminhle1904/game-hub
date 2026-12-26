"""Giun mồi và túi xu."""
import math
from mathutils import Vector
from _lib import circle, lathe, mesh, tube

SACK, SACK_D, ROPE, GOLD, GOLD_L = 0xc89a62, 0x9a6c42, 0x6e3f2a, 0xf0b032, 0xffd25a


def worm():
    """Giun uốn chữ S, cao 10 cm (móc vào lưỡi câu ở đỉnh), thon dần về đuôi."""
    seg, n = 32, 7
    path = [Vector((0.043 * math.sin(3 * math.pi * t), 0.035 * math.cos(2.2 * math.pi * t), 0.008 + 0.084 * t)) for t in (i / seg for i in range(seg + 1))]
    v = []
    for j, p in enumerate(path):
        d = (path[min(j + 1, seg)] - path[max(j - 1, 0)]).normalized()
        side = d.orthogonal().normalized() if abs(d.z) > 0.95 else d.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(d)
        t = j / seg
        r = (0.006 + 0.005 * t) * (0.6 if j in (0, seg) else 1) * (1.14 if 22 <= j <= 25 else 1)  # đai sinh sản
        v += [p + (side * math.cos(a) + up * math.sin(a)) * r for a in (2 * math.pi * i / n for i in range(n))]
    f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(seg) for i in range(n)]
    f += [tuple(range(n)), tuple(reversed(range(seg * n, (seg + 1) * n)))]
    color = lambda i, c: 0xe8949a if 22 * n <= i < 25 * n else 0xc4646e
    return [mesh(v, f, color, angle=80, shade=(0.85, 1.1))]


def coin(x, y, z, k):
    r, h = 0.085, 0.028
    return lathe([(r * 0.9, 0), (r, 0.006), (r, h - 0.006), (r * 0.9, h)], 10, (GOLD, GOLD_L)[k % 2], at=(x, y, z), bottom=True, angle=40, shade=(1, 1))


def coin_bag():
    """Túi vải buộc miệng đứng bên trái, xu rơi thành chồng trên đất bên phải. Bao 1,54 x 0,78 x 0,4 m."""
    cx, n = -0.45, 24
    rings = [(0.2, 0), (0.285, 0.025), (0.32, 0.08), (0.31, 0.14), (0.25, 0.2), (0.16, 0.255), (0.085, 0.29), (0.075, 0.31)]
    wrinkle = lambda i, j: 1 + (0.035 * math.sin(i * 2 * math.pi * 5 / n + j * 0.7) if 0 < j < 6 else 0)
    o = [lathe(rings, n, SACK, at=(cx, 0, 0), top=False, bottom=True, bumps=wrinkle, angle=70, shade=(0.75, 1.12))]
    # miệng loe trên chỗ buộc
    flare = lambda i, j: 1 + (0.14 * math.sin(i * 2 * math.pi * 6 / n) if j else 0)
    o.append(lathe([(0.075, 0.31), (0.15, 0.4)], n, SACK, at=(cx, 0, 0), top=False, bumps=flare, angle=70, shade=(1, 1.1)))
    o.append(lathe([(0.15, 0.4), (0.06, 0.34)], n, SACK_D, at=(cx, 0, 0), bumps=lambda i, j: flare(i, 1 - j), angle=70, shade=(1, 1)))
    o.append(tube(circle(0.088, 0.305, 20, at=(cx, 0)), 0.022, 5, ROPE, closed=True))
    o.append(tube([(cx + 0.08, -0.06, 0.305), (cx + 0.19, -0.13, 0.27), (cx + 0.23, -0.17, 0.19)], 0.016, 6, ROPE))
    k = 0
    # (x, y, số xu trong chồng); xu ngoài cùng định mép bao x = 0,77 và y = ±0,39
    for x, y, count in ((-0.04, -0.12, 4), (0.11, -0.02, 2), (0.0, 0.13, 3), (0.22, -0.22, 1), (0.27, 0.11, 2), (0.42, -0.08, 1), (0.685, 0.04, 1), (0.3, 0.305, 1), (0.46, -0.305, 1)):
        for i in range(count):
            o.append(coin(x + 0.008 * math.sin(k * 2.4), y + 0.008 * math.cos(k * 2.4), i * 0.028, k))
            k += 1
    return o


def build():
    return {'worm': worm(), 'coinBag': coin_bag()}
