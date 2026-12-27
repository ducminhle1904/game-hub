"""Tàu Nhảy: bệ, khung tên lửa mập ba chân, ba phần lắp vào cùng gốc, và ba món nặng để khiêng (gốc ở tâm khối)."""
import math, sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[2] / 'dungeon' / 'models')]
from haiau_lib import *

# dáng thân: (cao, bán kính)
BODY = [(0.95, 1.05), (1.5, 1.55), (2.3, 1.85), (3.2, 1.9), (4.1, 1.7), (4.8, 1.35), (5.4, 0.85), (5.85, 0.35), (6.0, 0.06)]


def rad(y):
    for (a, r0), (b, r1) in zip(BODY, BODY[1:]):
        if y <= b:
            return r0 + (r1 - r0) * (y - a) / (b - a)
    return BODY[-1][1]


def skin(ys, n, color, k=0.96):
    return L(0, 0, 0, [(rad(y) * k, y) for y in ys], n, color, angle=50, bottom=False, top=False, shade=(0.9, 1.08))


def pad():
    o = [cyl(0, 0, 0, 4.2, 0.08, 24, METAL), ring(0, 0.08, 0, 4.0, 0.04, YELLOW, 24, 3), ring(0, 0.08, 0, 2.7, 0.03, ORANGE, 16, 3), cyl(0, 0.07, 0, 1.5, 0.04, 12, DARK)]
    for i in range(8):
        a = math.pi / 4 * i
        o.append(B(math.cos(a) * 3.5, 0.095, math.sin(a) * 3.5, 0.55, 0.03, 0.2, YELLOW if i % 2 else DARK, yaw=-a))
    return o


def jsFrame():
    o = []
    for i in range(6):
        a = math.radians(60 * i)
        o.append(T([(math.cos(a) * rad(y), y, math.sin(a) * rad(y)) for y in [b[0] for b in BODY[:-1]]], 0.07, ORANGE, 6))
    for y in (0.95, 2.3, 4.1):
        o.append(ring(0, y, 0, rad(y), 0.08, STEEL, 24, 6))
    o += [cyl(0, 5.82, 0, 0.3, 0.1, 10, METAL), ball(0, 6.0, 0, 0.12, RED)]
    for i in range(3):
        a = math.radians(120 * i + 90)
        c, s = math.cos(a), math.sin(a)
        p = lambda r, y, t=0: (c * r - s * t, y, s * r + c * t)
        # cánh đuôi kiêm chân
        for t, fs in ((-0.09, [(0, 1, 2, 3, 4)]), (0.09, [(4, 3, 2, 1, 0)])):
            o.append(M([p(1.45, 1.3, t), p(1.85, 2.5, t), p(2.3, 1.2, t), p(2.4, 0.25, t), p(1.75, 0.55, t)], fs, CREAM))
        o += [T([p(1.45, 1.3), p(1.85, 2.5), p(2.3, 1.2), p(2.4, 0.25), p(1.75, 0.55), p(1.45, 1.3)], 0.11, ORANGE, 6),
              cyl(c * 2.3, 0.1, s * 2.3, 0.34, 0.16, 10, DARK), T([p(2.35, 0.25), p(2.3, 0.2)], 0.14, STEEL, 6),
              T([p(1.1, 1.0), p(2.0, 0.7)], 0.09, STEEL, 6)]
    return o


def jsEngine():
    o = [L(0, 0.3, 0, [(1.1, 0), (0.75, 0.4), (0.55, 0.7)], 20, METAL, bottom=False), L(0, 0.3, 0, [(0.98, 0), (0.45, 0.6)], 20, 0xff8a3a, top=False, bottom=False),
         L(0, 0.95, 0, [(0.7, 0), (1.01, 0.02)], 20, DARK), skin((0.97, 1.5, 2.25), 24, lambda k, c: CREAM), ring(0, 1.0, 0, rad(1.0), 0.09, DARK, 24, 6), ring(0, 1.75, 0, rad(1.75) * 0.97, 0.06, NAVY, 24, 4)]
    for i in range(6):
        a = math.radians(60 * i)
        o.append(T([(math.cos(a) * 0.95, 0.95, math.sin(a) * 0.95), (math.cos(a) * 1.15, 0.55, math.sin(a) * 1.15)], 0.08, STEEL, 6))
    return o


def jsCell():
    o = [skin((2.3, 3.2, 4.1), 24, CREAM), ring(0, 2.45, 0, rad(2.45) * 0.97, 0.09, NAVY, 24, 6), ring(0, 3.95, 0, rad(3.95) * 0.97, 0.07, ORANGE, 24, 6)]
    for a in (90, 210, 330):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        # cửa sổ tròn nhìn ra theo hướng a
        out = lambda d: (c * d, 3.2, s * d)
        o += [T([out(1.6), out(1.9)], 0.5, STEEL, 14, angle=40), T([out(1.75), out(1.93)], 0.38, 0x6ad8ff, 14, angle=40, shade=(1, 1))]
    return o


def jsNose():
    o = [skin((4.15, 4.8, 5.4, 5.85, 6.02), 24, lambda k, c: ORANGE if k // 24 >= 2 else CREAM, 1.0), ring(0, 4.18, 0, rad(4.18), 0.09, NAVY, 24, 6)]
    z = rad(4.75) * 1.02
    o += [disc(0, 4.75, z, 0.5, 0.2, 0x2b5d8a, 18), ring(0, 4.75, z + 0.1, 0.52, 0.09, STEEL, 18, 6, 'z'), ball(-0.16, 4.9, z + 0.1, 0.09, 0xdff6ff),
          T([(0, 5.95, 0), (0, 6.45, 0)], 0.035, STEEL, 6), ball(0, 6.5, 0, 0.11, RED)]
    return o


def jsFuelGlow():
    o = []
    for i in range(6):
        y = 2.65 + i * 0.22
        for a in (42, 138):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            o.append(B(c * rad(y) * 0.99, y, s * rad(y) * 0.99, 0.34, 0.12, 0.06, 0x7dffb0, yaw=math.radians(90 - a)))
    return o


def handles():
    o = []
    for s in (-1, 1):
        o.append(T([(s * 0.37, 0.25, 0.17), (s * 0.515, 0.25, 0.14), (s * 0.515, 0.25, -0.14), (s * 0.37, 0.25, -0.17)], 0.036, DARK, 6))
        o += [B(s * 0.38, 0.25, z, 0.1, 0.11, 0.09, STEEL, 0.015) for z in (-0.17, 0.17)]
    return o


def nose():
    return handles() + [L(0, -0.5, 0, [(0.42, 0), (0.45, 0.25), (0.4, 0.6), (0.24, 0.9), (0.04, 1.0)], 16, lambda k, c: ORANGE if k // 16 >= 2 else CREAM, angle=50),
                        ring(0, -0.44, 0, 0.44, 0.05, NAVY, 16, 5), disc(0, -0.08, 0.39, 0.2, 0.12, 0x6ad8ff, 14), ring(0, -0.08, 0.45, 0.21, 0.04, STEEL, 14, 5, 'z'), ball(0, 0.5, 0, 0.05, RED)]


def engine():
    o = handles() + [L(0, -0.5, 0, [(0.45, 0), (0.3, 0.2), (0.22, 0.34)], 14, METAL, bottom=False), L(0, -0.49, 0, [(0.4, 0), (0.18, 0.28)], 14, 0xff8a3a),
                     L(0, -0.18, 0, [(0.38, 0), (0.42, 0.1), (0.42, 0.48), (0.3, 0.66)], 16, CREAM), ring(0, -0.08, 0, 0.43, 0.05, ORANGE, 16, 5), ring(0, 0.3, 0, 0.43, 0.05, NAVY, 16, 5)]
    for i in range(4):
        a = math.radians(90 * i + 45)
        o.append(T([(math.cos(a) * 0.44, 0.28, math.sin(a) * 0.44), (math.cos(a) * 0.44, -0.16, math.sin(a) * 0.44)], 0.055, STEEL, 6))
    return o


def cell():
    o = handles() + [cyl(0, -0.5, 0, 0.42, 0.18, 12, NAVY), cyl(0, 0.32, 0, 0.42, 0.18, 12, NAVY), ring(0, -0.34, 0, 0.38, 0.045, ORANGE, 12, 5), ring(0, 0.34, 0, 0.38, 0.045, ORANGE, 12, 5)]
    for i in range(4):
        a = math.radians(90 * i + 45)
        o.append(T([(math.cos(a) * 0.36, -0.35, math.sin(a) * 0.36), (math.cos(a) * 0.36, 0.35, math.sin(a) * 0.36)], 0.045, STEEL, 6))
    return o


def cellGlow():
    o = []
    for x, z, r, h in ((0, 0, 0.19, 0.64), (0.15, 0.1, 0.09, 0.4), (-0.14, 0.08, 0.08, 0.46), (0.02, -0.17, 0.08, 0.36)):
        o.append(L(x, -0.33, z, [(r * 0.6, 0), (r, h * 0.3), (r * 0.8, h * 0.75), (0.01, h)], 6, 0x8ae6ff, angle=20, shade=(1, 1)))
    return o


def build():
    return {f.__name__: f() for f in (pad, jsFrame, jsEngine, jsCell, jsNose, jsFuelGlow, nose, engine, cell, cellGlow)}
