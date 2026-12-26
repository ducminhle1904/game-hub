"""Mảnh vỡ: dài 0,3 tới 0,7, gốc ở tâm, dưới 60 tam giác."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _dovat import *


def shard(pts, depth, color, bevel=0.022, **kw):
    """Đa giác (x, y) nằm phẳng, dày depth, tâm ở gốc."""
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    n = len(pts)
    v = [(x - cx, y - cy, -depth / 2) for x, y in pts] + [(x - cx, y - cy, depth / 2) for x, y in pts]
    f = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    f += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    return mesh(v, f, color, bevel=bevel, **kw)


def pot(a0, a1, z0, z1, color):
    """Miếng gốm cong: cắt từ vỏ bình."""
    v = []
    for t in (0.0, -0.06):
        for j in range(3):
            z = z0 + (z1 - z0) * j / 2
            r = 0.42 - 0.9 * z * z + t
            for i in range(3):
                a = a0 + (a1 - a0) * i / 2 + (0.12 if (i, j) == (1, 2) else 0)
                v.append((r * math.sin(a), 0.36 - r * math.cos(a), z + (0.07 if (i, j) == (1, 2) else 0)))
    f = []
    for j in range(2):
        for i in range(2):
            q = j * 3 + i
            f += [(q, q + 1, q + 4, q + 3), (q + 9, q + 12, q + 13, q + 10)]
    rim = [0, 1, 2, 5, 8, 7, 6, 3]
    f += [(b, a, a + 9, b + 9) for a, b in zip(rim, rim[1:] + rim[:1])]
    return mesh(v, f, color, angle=40)


def hoop():
    """Đoạn đai sắt cong, gãy hai đầu."""
    pts = [(0.34 * math.sin(a), 0.27 - 0.34 * math.cos(a), 0) for a in (-1.0 + 0.4 * i for i in range(6))]
    return tube(pts, 0.042, 4, IRON)


def build():
    return {
        'shard_plank_A': [shard([(-0.34, -0.08), (0.34, -0.06), (0.24, 0.01), (0.3, 0.09), (-0.3, 0.08)], 0.08, WOOD)],
        'shard_plank_B': [shard([(-0.22, -0.07), (0.2, -0.06), (0.24, 0.06), (-0.08, 0.07), (-0.14, 0.01)], 0.08, WOOD_L)],
        'shard_hoop': [hoop()],
        'shard_pot_A': [pot(-0.65, 0.65, -0.2, 0.2, 0xb0663e)],
        'shard_pot_B': [pot(-0.5, 0.4, -0.15, 0.14, 0x8a4a30)],
        'shard_stone_A': [ball(0.25, (0, 0, 0), STONE_L, s=(1.15, 0.9, 0.75), n=6, m=4, angle=25)],
        'shard_stone_B': [shard([(-0.16, -0.12), (0.13, -0.15), (0.19, 0.04), (0.02, 0.16), (-0.18, 0.07)], 0.2, STONE, bevel=0.035)],
        'shard_glass': [shard([(-0.12, -0.2), (0.17, -0.09), (-0.04, 0.3)], 0.035, 0xa8e8ff, bevel=0.008, shade=(1.1, 1.2))],
    }
