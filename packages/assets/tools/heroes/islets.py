"""Đảo đá xa cỡ 12 m. Màu là ba kênh thuần nhân độ sáng để game trộn bảng màu từng đảo:
đỏ = đá, lục = cỏ, lam = cát."""
import math
import random
from _lib import lathe

ROCK, GRASS, SAND = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def column(rng, x, y, r, h, n, grass):
    """Khối vách đá tròn: chân xoè, hai tầng phình, vai bo, chỏm cỏ trùm mép."""
    lump = [[rng.uniform(0.86, 1.14) for _ in range(n)] for _ in range(5)]
    lean = (rng.uniform(-0.12, 0.12) * r, rng.uniform(-0.12, 0.12) * r)
    phase = rng.random()
    rings = [(1.18, 0), (0.93, 0.3), (1.05, 0.58), (0.86, 0.85), (0.5, 1.0)]
    o = [lathe([(r * k, h * z) for k, z in rings], n, ROCK, at=(x, y, 0), phase=phase,
               bumps=lambda i, j: lump[j][i], angle=52, shade=(0.5, 1.05))]
    if grass:
        edge = [[rng.uniform(0.84, 1.16) for _ in range(n)] for _ in range(3)]
        o.append(lathe([(r * 0.82, h * (0.88)), (r * 0.9, h * 0.98), (r * 0.46, h * 1.09)], n, GRASS,
                       at=(x + lean[0], y + lean[1], 0), phase=phase, bumps=lambda i, j: edge[j][i], angle=65, shade=(0.65, 1.0)))
    return o


def islet(seed, columns):
    rng = random.Random(seed)
    wave = [rng.uniform(0.9, 1.1) for _ in range(20)]
    o = [lathe([(6.1, 0), (5.4, 0.45), (3.8, 0.75)], 20, SAND, bumps=lambda i, j: wave[i], angle=60, shade=(0.75, 1.0))]
    for x, y, r, h, n, grass in columns:
        o += column(rng, x, y, r, h, n, grass)
    return o


def build():
    return {
        'isletA': islet(11, [(-0.6, 0.4, 2.7, 6.2, 10, True), (2.0, -0.6, 2.0, 4.0, 9, True), (-3.0, -0.8, 1.6, 2.8, 9, True),
                             (1.2, 2.2, 1.7, 3.1, 8, False), (3.8, 1.2, 1.0, 1.5, 7, False), (-1.4, -2.8, 0.9, 1.2, 7, False)]),
        'isletB': islet(23, [(-2.2, 0.2, 2.2, 4.8, 10, True), (2.3, 0.6, 2.4, 3.4, 10, True), (0.2, 1.4, 1.7, 2.6, 9, True),
                             (4.2, -1.2, 1.1, 2.0, 8, False), (-3.9, -1.6, 1.0, 1.4, 7, False), (0.2, -2.6, 0.9, 1.1, 7, False)]),
        'isletC': islet(31, [(0.4, 0.2, 2.3, 7.6, 10, True), (-2.2, -0.4, 2.0, 4.6, 9, True), (2.8, 0.9, 1.7, 3.0, 9, True),
                             (-0.8, 2.4, 1.5, 2.4, 8, False), (2.2, -2.2, 1.1, 1.6, 7, False), (-4.0, 1.2, 0.9, 1.3, 7, False)]),
    }
