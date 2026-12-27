"""Vật rời trong Hải Âu. Toạ độ dựng là toạ độ tàu; heroes.mjs dời gốc từng món về chỗ của nó (xem AT). Năm món buồng lái nằm ở ../cockpit."""
import math, random, sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[2] / 'dungeon' / 'models')]
from haiau_lib import *


def podIn():
    z = 17.4
    o = []
    # vỏ tròn hở phía -Z
    n, m = 20, 5
    prof = [(1.3, 0.12), (1.62, 0.55), (1.68, 1.5), (1.45, 2.35), (0.9, 2.85)]
    v = [(math.sin(a) * r, y, z + math.cos(a) * r) for r, y in prof for a in (math.radians(-125 + 250 * i / n) for i in range(n + 1))]
    f = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m - 1) for i in range(n)]
    o.append(M(v, f, CREAM, angle=50, shade=(0.9, 1.08)))
    o.append(M([(x * 0.93, y, z + (zz - z) * 0.93) for x, y, zz in v], [q[::-1] for q in f], NAVY, angle=50))
    for s in (-1, 1):
        a = math.radians(s * 125)
        o.append(T([(math.sin(a) * r, y, z + math.cos(a) * r) for r, y in prof], 0.11, ORANGE, 6))
    o += [cyl(0, 0.04, z, 1.32, 0.12, 20, METAL), L(0, 2.83, z, [(0.95, 0), (0.55, 0.2)], 16, ORANGE),
          T([(math.sin(math.radians(a)) * 1.66, 1.1, z + math.cos(math.radians(a)) * 1.66) for a in range(-124, 125, 31)], 0.07, ORANGE, 5),
          B(0, 0.55, z + 0.9, 1.3, 0.3, 0.6, NAVY_L, 0.08), B(0, 1.15, z + 1.2, 1.3, 0.9, 0.2, NAVY_L, 0.08), B(0, 2.2, z + 1.1, 0.7, 0.3, 0.1, 0x6fe3d0)]
    return o


def crateIn():
    o = [B(0, 0.26, 0, 0.55, 0.5, 0.55, ORANGE, 0.05), B(0, 0.535, 0, 0.56, 0.06, 0.56, CREAM, 0.02)]
    for s in (-1, 1):
        o += [B(s * 0.277, 0.36, 0, 0.012, 0.08, 0.24, DARK), B(0, 0.26, s * 0.277, 0.2, 0.2, 0.012, NAVY)]
    return o


def douser():
    return [L(0, 0, 0, [(0.13, 0), (0.14, 0.05), (0.14, 0.42), (0.06, 0.52)], 10, RED), cyl(0, 0.52, 0, 0.045, 0.09, 8, DARK),
            T([(0, 0.6, 0), (0.12, 0.62, 0)], 0.022, DARK, 4), T([(0, 0.58, 0), (-0.16, 0.5, 0), (-0.18, 0.25, 0.08)], 0.018, DARK, 4)]


def patch():
    o = [disc(0, 0, 0.02, 0.36, 0.04, STEEL, 5)]
    for i in range(2):
        a = math.pi * i + 0.785
        o.append(B(math.cos(a) * 0.27, math.sin(a) * 0.27, 0.045, 0.05, 0.05, 0.02, DARK))
    return o


def hole():
    rnd, n = random.Random(9), 11
    pts = [(math.cos(2 * math.pi * i / n) * r, math.sin(2 * math.pi * i / n) * r) for i, r in enumerate(0.24 + rnd.random() * 0.14 for _ in range(11))]
    o = [M([(x, y, 0.015) for x, y in pts], [tuple(range(n))], 0x05060c, shade=(1, 1))]
    for i in range(n):
        (ax, ay), (bx, by) = pts[i], pts[(i + 1) % n]
        o.append(M([(ax, ay, 0.015), (bx, by, 0.015), ((ax + bx) * 0.72, (ay + by) * 0.72, 0.09)], [(0, 1, 2)], STEEL if i % 2 else METAL, shade=(1, 1)))
    return o


def build():
    return {f.__name__: f() for f in (podIn, crateIn, douser, patch, hole)}
