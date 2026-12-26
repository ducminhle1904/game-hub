"""Quan tài đứng. coffin_box gốc ở tâm đáy; coffin_lid gốc ở mặt sau của nắp (game đặt tại z 0.14)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _dovat import *

ON = {'base': ['ground'], 'shell': ['base']}
DEEP, BOXW, LIDW = 0x140d18, 0x5a3626, 0x7a4a30
HEX = [(-0.45, 0), (0.45, 0), (0.72, 1.85), (0.4, 2.5), (-0.4, 2.5), (-0.72, 1.85)]


def shape(k, z0):
    return [(x * k, z0 + h * k) for x, h in HEX]


def frame(k0, z0, k1, z1, y0, y1, color, **kw):
    """Vành giữa hai lục giác, từ y0 (sau) tới y1 (trước)."""
    a, b = shape(k0, z0), shape(k1, z1)
    v = [(x, y, z) for y in (y0, y1) for ring in (a, b) for x, z in ring]
    f = []
    for i in range(6):
        j = (i + 1) % 6
        f += [(12 + i, 12 + j, 18 + j, 18 + i), (i, 6 + i, 6 + j, j), (i, j, 12 + j, 12 + i), (6 + i, 18 + i, 18 + j, 6 + j)]
    return mesh(v, f, color, **kw)


def build():
    body = [named('base', box((1.3, 0.9, 0.14), (0, 0.12, 0.07), DARK, bevel=0.03)),
            named('shell', prism(shape(1, 0.12), 0.4, BOXW, at=(0, 0.2, 0), bevel=0.04)),
            prism(shape(0.86, 0.3), 0.02, DEEP, at=(0, -0.005, 0), shade=FLAT),
            frame(1.0, 0.12, 0.86, 0.3, 0.01, -0.135, BOXW, angle=30),
            frame(1.02, 0.095, 0.95, 0.158, -0.08, -0.138, BRONZE, angle=30)]

    lid = [prism(shape(1.02, 0.12), 0.14, LIDW, at=(0, -0.07, 0), bevel=0.04),
           frame(0.94, 0.22, 0.83, 0.32, -0.13, -0.175, BRONZE, angle=30)]
    # hình người chạm nổi: đầu trùm khăn, thân, hai tay bắt chéo
    wood = 0xa56a42
    lid += [prism([(-0.27, 1.82), (0.27, 1.82), (0.22, 2.28), (0, 2.4), (-0.22, 2.28)], 0.07, BRONZE, at=(0, -0.165, 0), bevel=0.025),
            ball(0.17, (0, -0.19, 2.04), GOLD, s=(0.9, 0.55, 1.1)),
            prism([(-0.15, 0.55), (0.15, 0.55), (0.34, 1.62), (0.18, 1.8), (-0.18, 1.8), (-0.34, 1.62)], 0.09, wood, at=(0, -0.165, 0), bevel=0.035)]
    for s in (-1, 1):
        lid += [ball(0.035, (s * 0.062, -0.285, 2.07), DEEP, n=6, m=4),
                box((0.5, 0.07, 0.13), (s * 0.02, -0.215 - 0.012 * s, 1.45), GOLD, rot=(0, s * math.radians(32), 0), bevel=0.03)]
    lid += [box((0.42, 0.06, 0.1), (0, -0.16, z), IRON, bevel=0.02) for z in (0.45, 0.8)]
    for x, z in shape(0.89, 0.27):
        lid.append(rivet((x, -0.172, z), GOLD, r=0.05))
    return {'coffin_box': body, 'coffin_lid': lid}
