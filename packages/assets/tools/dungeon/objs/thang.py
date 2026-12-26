"""Miệng hầm xuống tầng. Gốc ở mặt sàn, lỗ 3,1 × 3,1. stairs_lid: song sắt nắp, cùng gốc."""
import random
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _dovat import *


def wedge(a0, a1, r0, r1, z, t, color):
    """Bậc quạt, mép ngoài cắt theo ô vuông 2r1."""
    def at(a, r):
        c, s = math.cos(a), math.sin(a)
        k = r / max(abs(c), abs(s)) if r > 0.6 else r
        return (k * c, k * s)
    pts = [at(a0, r0), at(a0, r1), at((a0 + a1) / 2, r1), at(a1, r1), at(a1, r0)]
    v = [(x, y, z - t) for x, y in pts] + [(x, y, z) for x, y in pts]
    f = [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9)] + [(i, (i + 1) % 5, (i + 1) % 5 + 5, i + 5) for i in range(5)]
    return mesh(v, f, color, bevel=0.025, shade=(1, 1))


def build():
    rnd = random.Random(3)
    out = []
    # viền đá ghép khối quanh miệng hầm
    for s in (-1, 1):
        for i in range(3):
            c = (STONE_L, STONE, STONE_L)[i]
            h = 0.5 + rnd.uniform(-0.04, 0.03)
            out.append(box((1.0, 0.48, h), ((i - 1) * 1.02, s * 1.78, h / 2 - 0.25), c, bevel=0.07))
            out.append(box((0.48, 1.0, h), (s * 1.78, (i - 1) * 1.02, h / 2 - 0.25), c, bevel=0.07))
        out += [box((0.15, 3.2, 3.0), (s * 1.6, 0, -1.6), DARK), box((3.2, 0.15, 3.0), (0, s * 1.6, -1.6), DARK)]
    # bậc xoáy quanh trụ giữa, sáng dần lên miệng
    n = 14
    for i in range(n):
        a = math.radians(-90 + i * 26)
        k = i / (n - 1)
        c = tuple(x * (1 - 0.82 * k) * (1 if i % 2 else 0.55) for x in (0.26, 0.23, 0.38))
        out.append(wedge(a, a + math.radians(27), 0.3, 1.53, -0.1 - i * 0.19, 0.22, c))
    out.append(lathe([(0.34, -3.05), (0.34, -0.1), (0.42, -0.06), (0.42, 0.04), (0.28, 0.12)], 10, STONE, angle=40))
    out.append(box((3.2, 3.2, 0.1), (0, 0, -3.05), 0x100e1c))
    # bốn trụ đèn đá
    for x in (-1.78, 1.78):
        for y in (-1.78, 1.78):
            out += [box((0.62, 0.62, 0.78), (x, y, 0.15), STONE, bevel=0.1), box((0.7, 0.7, 0.14), (x, y, 0.6), STONE_L, bevel=0.04),
                    box((0.3, 0.3, 0.34), (x, y, 0.82), 0xffe27a, shade=FLAT)]
            out += [box((0.09, 0.09, 0.36), (x + u * 0.17, y + w * 0.17, 0.84), STONE_D) for u in (-1, 1) for w in (-1, 1)]
            out.append(lathe([(0.36, 0), (0.06, 0.24)], 4, STONE_L, at=(x, y, 1.0), phase=0.5, bottom=True, angle=20))

    lid = [box((0.17, 3.1, 0.14), (i * 0.62, 0, 0.12), IRON, bevel=0.03) for i in range(-2, 3)]
    for y in (-0.9, 0.9):
        lid.append(box((3.15, 0.19, 0.11), (0, y, 0.2), DARK, bevel=0.03))
    lid.append(torus(0.24, 0.05, (0, 0, 0.23), BRONZE, n=14, k=4))
    return {'stairs': out, 'stairs_lid': lid}
