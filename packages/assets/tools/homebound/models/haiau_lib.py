"""Đồ nghề chung cho Hải Âu, Tàu Nhảy, rùa, giao diện. Toạ độ đưa vào là của game: x phải, y lên, +Z mặt trước."""
import math
from mathutils import Vector
from _lib import box, lathe, mesh, tube

CREAM, CREAM_D, ORANGE, NAVY, NAVY_L = 0xefe2c4, 0xd9c8a4, 0xe8833a, 0x243a66, 0x34548c
METAL, DARK, STEEL, WHITE = 0x4a5061, 0x2a2e3a, 0x8b93a3, 0xf4eee0
LEAF, LEAF_D, SOIL, RED, YELLOW, TEAL, WOOD = 0x6fbd58, 0x3f8a48, 0x6a4a36, 0xd9503f, 0xf2c14e, 0x4fc3c0, 0xa8703f
WARM, COOL, ALARM = 0xffd9a0, 0x9fe8ff, 0xff3a2a


def V(x, y, z):
    return (x, -z, y)


def B(x, y, z, w, h, d, c, r=0.0, yaw=0.0, **kw):
    """Hộp tâm (x, y, z), rộng w, cao h, sâu d; r: bo mép."""
    return box((w, d, h), V(x, y, z), c, rot=(0, 0, yaw), bevel=r, **kw)


def L(x, y, z, rings, n, c, **kw):
    """Khối tiện đứng: rings = [(bán kính, cao so với y)]."""
    kw.setdefault('bottom', True)
    kw.setdefault('angle', 40)
    return lathe(rings, n, c, at=V(x, y, z), **kw)


def cyl(x, y, z, r, h, n, c, **kw):
    return L(x, y, z, [(r, 0), (r, h)], n, c, **kw)


def T(pts, r, c, n=5, **kw):
    return tube([V(*p) for p in pts], r, n, c, **kw)


def M(verts, faces, c, **kw):
    return mesh([V(*p) for p in verts], faces, c, **kw)


def ring(x, y, z, r, tr, c, n=16, m=4, axis='y', **kw):
    """Vòng xuyến quanh trục axis của game (dựng lưới thẳng: ống đi theo đường tròn đứng bị xoắn)."""
    v = []
    for i in range(n):
        a = 2 * math.pi * i / n
        for j in range(m):
            b = 2 * math.pi * (j + 0.5) / m
            u, w, h = (r + tr * math.cos(b)) * math.cos(a), (r + tr * math.cos(b)) * math.sin(a), tr * math.sin(b)
            v.append((x + u, y + h, z + w) if axis == 'y' else (x + u, y + w, z + h) if axis == 'z' else (x + h, y + w, z + u))
    f = [(i * m + j, i * m + (j + 1) % m, (i + 1) % n * m + (j + 1) % m, (i + 1) % n * m + j) for i in range(n) for j in range(m)]
    if axis != 'z':
        f = [q[::-1] for q in f]
    return M(v, f, c, angle=80, **kw)


def disc(x, y, z, r, d, c, n=16, axis='z', **kw):
    """Đĩa dày d, mặt quay theo axis."""
    a, b = [x, y, z], [x, y, z]
    i = 'xyz'.index(axis)
    a[i] -= d / 2
    b[i] += d / 2
    return T([a, b], r, c, n, angle=40, **kw)


def ball(x, y, z, r, c, n=8, m=4, sq=1.0, **kw):
    rings = [(r * math.sin(math.pi * (j + 0.35) / (m - 0.3)), -r * sq * math.cos(math.pi * (j + 0.35) / (m - 0.3))) for j in range(m)]
    return L(x, y, z, rings, n, c, angle=80, **kw)


def turn(objs, x, z, yaw):
    """Đặt nhóm vật dựng quanh gốc vào (x, z), quay yaw độ (0: mặt nhìn +Z)."""
    for o in objs:
        o.location, o.rotation_euler = V(x, 0, z), (0, 0, math.radians(yaw))
    return objs


def build():
    return {}
