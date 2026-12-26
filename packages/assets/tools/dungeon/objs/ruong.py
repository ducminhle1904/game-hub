"""Rương: chest_box gốc ở tâm đáy; chest_lid gốc ở bản lề sau (nắp chìa ra -Y); chest_gold cùng gốc với thân."""
import random
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _dovat import *

ON = {'floor': ['ground'], 'front': ['floor'], 'back': ['floor'], 'end0': ['floor'], 'end1': ['floor']}
R = 0.52


def half(r, x0, x1, color, n=10, y0=-R, **kw):
    """Nửa trụ nằm dọc X, mặt phẳng ở z = 0."""
    pts = [(y0 + r * math.cos(math.pi * i / n), r * math.sin(math.pi * i / n)) for i in range(n + 1)]
    m = len(pts)
    v = [(x0, y, z) for y, z in pts] + [(x1, y, z) for y, z in pts]
    f = [tuple(reversed(range(m))), tuple(range(m, 2 * m))]
    f += [(i, (i + 1) % m, (i + 1) % m + m, i + m) for i in range(m)]
    return mesh(v, f, color, **kw)


def build():
    body = [named('floor', box((1.56, 1.0, 0.46), (0, 0, 0.23), WOOD, bevel=0.06)),
            named('front', box((1.56, 0.16, 0.34), (0, -0.43, 0.57), WOOD_L, bevel=0.04)),
            named('back', box((1.56, 0.16, 0.34), (0, 0.43, 0.57), WOOD, bevel=0.04)),
            named('end0', box((0.16, 1.02, 0.34), (-0.71, 0, 0.57), WOOD, bevel=0.04)),
            named('end1', box((0.16, 1.02, 0.34), (0.71, 0, 0.57), WOOD, bevel=0.04))]
    for s in (-1, 1):
        body += [box((1.66, 0.11, 0.11), (0, s * 0.49, 0.685), BRONZE, bevel=0.03), box((0.11, 1.0, 0.11), (s * 0.775, 0, 0.685), BRONZE, bevel=0.03),
                 box((0.17, 0.08, 0.72), (s * 0.55, -0.52, 0.37), BRONZE, bevel=0.025), box((0.17, 0.08, 0.72), (s * 0.55, 0.52, 0.37), BRONZE, bevel=0.025)]
        body += [rivet((s * 0.55, -0.56, z), GOLD) for z in (0.16, 0.5)]
        body += [box((0.19, 0.19, 0.14), (s * 0.74, t * 0.47, 0.07), GOLD, bevel=0.035) for t in (-1, 1)]
    body.append(box((1.58, 1.02, 0.07), (0, 0, 0.3), WOOD_D, bevel=0.015))

    lid = [half(R, -0.79, 0.79, WOOD_L, angle=25), box((1.62, 0.1, 0.09), (0, -1.03, 0.045), BRONZE, bevel=0.025)]
    lid += [half(R + 0.035, x - 0.085, x + 0.085, BRONZE, angle=25) for x in (-0.55, 0.55)]
    lid += [half(R + 0.025, x - 0.035, x + 0.035, GOLD, angle=25) for x in (-0.74, 0.74)]
    # khoá đầu lâu
    lid.append(prism([(-0.2, -0.1), (0, -0.2), (0.2, -0.1), (0.2, 0.3), (-0.2, 0.3)], 0.1, GOLD, at=(0, -1.05, 0.03), bevel=0.03))
    lid += skull((0, -1.1, 0.14), 0.85)

    rnd = random.Random(7)
    gold = [ball(0.6, (0, 0, 0.5), WHITE, s=(1, 0.58, 0.33), n=10, m=6, shade=FLAT)]
    for _ in range(10):
        x, y = rnd.uniform(-0.52, 0.52), rnd.uniform(-0.27, 0.27)
        z = 0.5 + 0.2 * math.sqrt(max(0, 1 - (x / 0.62) ** 2 - (y / 0.37) ** 2))
        gold.append(lathe([(0.115, -0.02), (0.115, 0.02)], 6, WHITE, at=(x, y, z), bottom=True, shade=FLAT))
    for x, y, z, r in ((-0.3, -0.12, 0.76, 0.13), (0.25, 0.08, 0.8, 0.16), (0.48, -0.16, 0.66, 0.1)):
        gold.append(lathe([(0.002, -r), (r, 0), (r * 0.55, r * 0.6)], 6, WHITE, at=(x, y, z), angle=20, shade=FLAT))
    return {'chest_box': body, 'chest_lid': lid, 'chest_gold': gold}
