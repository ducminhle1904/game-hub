"""Đồ nghề chung cho đồ vật trong tầng. Z lên, mặt trước -Y (trong game là +Z)."""
import math, sys
from pathlib import Path

HERE = Path(__file__).parent
# models đứng trước heroes trong sys.path: cả hai đều có _kit.py, ở đây cần bản của models
sys.path.insert(0, str(HERE.parent.parent / 'heroes'))
sys.path.insert(0, str(HERE.parent / 'models'))
from _lib import box, circle, lathe, mesh, move, tube
from _kit import named, prism

STONE, STONE_L, STONE_D, DARK = 0x8d86a8, 0xb4adc8, 0x625b7c, 0x35314a
WOOD, WOOD_L, WOOD_D = 0xa8673a, 0xc4854c, 0x6e4028
BRONZE, GOLD, IRON, BONE, RED, WHITE = 0xd0944a, 0xf2bc45, 0x565872, 0xf0e3c4, 0xd9432f, 0xffffff
FLAT = (1, 1)  # phần tự phát sáng: trắng đều


def ball(r, at, color, s=(1, 1, 1), n=10, m=6, **kw):
    rings = [(r * s[0] * math.sin(math.pi * j / m), r * s[2] * -math.cos(math.pi * j / m)) for j in range(1, m)]
    v = [(at[0], at[1], at[2] - r * s[2])]
    for rr, z in rings:
        v += [(at[0] + rr * math.cos(2 * math.pi * i / n), at[1] + rr * s[1] / s[0] * math.sin(2 * math.pi * i / n), at[2] + z) for i in range(n)]
    top = len(v)
    v.append((at[0], at[1], at[2] + r * s[2]))
    f = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    for j in range(len(rings) - 1):
        a, b = 1 + j * n, 1 + (j + 1) * n
        f += [(a + i, a + (i + 1) % n, b + (i + 1) % n, b + i) for i in range(n)]
    a = 1 + (len(rings) - 1) * n
    f += [(a + i, a + (i + 1) % n, top) for i in range(n)]
    kw.setdefault('angle', 70)
    return mesh(v, f, color, **kw)


def torus(r, t, at, color, axis='z', n=16, k=5, **kw):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        c, s = r * math.cos(a), r * math.sin(a)
        d = (c, s, 0) if axis == 'z' else (c, 0, s) if axis == 'y' else (0, c, s)
        pts.append(tuple(at[j] + d[j] for j in range(3)))
    return tube(pts, t, k, color, closed=True, **kw)


def rivet(at, color=BRONZE, r=0.045, axis='y', sign=-1):
    """Đinh tán chỏm tròn nhô theo trục y (mặt trước) hoặc x."""
    def p(a, d, rr):
        u, w = rr * math.cos(a), rr * math.sin(a)
        return (at[0] + u, at[1] + sign * d, at[2] + w) if axis == 'y' else (at[0] + sign * d, at[1] + u, at[2] + w)
    v = [p(2 * math.pi * i / 6, 0, r) for i in range(6)] + [p(0, r * 0.75, 0)]
    f = [(i, (i + 1) % 6, 6) if sign * (1 if axis == 'y' else -1) < 0 else ((i + 1) % 6, i, 6) for i in range(6)]
    return mesh(v, f, color, angle=60)


def skull(at, k=1.0, face=-1, color=BONE):
    """Đầu lâu nhỏ nhìn về -Y (face = -1) hoặc +Y."""
    x, y, z = at
    out = [ball(0.17 * k, (x, y, z + 0.03 * k), color, s=(1, 0.75, 0.95), n=8, m=5),
           box((0.19 * k, 0.15 * k, 0.11 * k), (x, y + face * 0.01 * k, z - 0.13 * k), color, bevel=0.025 * k)]
    for side in (-1, 1):
        out.append(ball(0.052 * k, (x + side * 0.07 * k, y + face * 0.115 * k, z + 0.01 * k), 0x241c30, s=(1, 0.6, 1.1), n=6, m=3))
    out.append(ball(0.028 * k, (x, y + face * 0.13 * k, z - 0.065 * k), 0x241c30, n=6, m=4))
    return out
