"""Đồ nghề cho công trình lớn: thanh giữa hai điểm, tường có cửa vòm, dải thuôn cong. Z lên, mặt trước -Y."""
import math
import os
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../packages/assets/tools/heroes'))
from _lib import box, circle, lathe, mesh, tube  # noqa: F401
from mathutils import Vector

FLAT = (1.0, 1.0)


def beam(p, q, w, color, h=None, cap=False):
    """Thanh vuông từ p tới q, rộng w, cao h. Không nắp thì 8 tam giác."""
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    s = (d.cross(Vector((0, 0, 1))) if abs(d.z) < 0.98 else Vector((1, 0, 0))).normalized()
    u = s.cross(d)
    a, b = s * w / 2, u * (h or w) / 2
    v = [p - a - b, p + a - b, p + a + b, p - a + b, q - a - b, q + a - b, q + a + b, q - a + b]
    f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    if cap:
        f += [(3, 2, 1, 0), (4, 5, 6, 7)]
    return mesh(v, f, color, angle=30, shade=FLAT)


def beams(list_, w, color, h=None):
    """Nhiều thanh gộp một object."""
    v, f = [], []
    for p, q in list_:
        p, q = Vector(p), Vector(q)
        d = (q - p).normalized()
        s = (d.cross(Vector((0, 0, 1))) if abs(d.z) < 0.98 else Vector((1, 0, 0))).normalized()
        a, b, k = s * w / 2, s.cross(d) * (h or w) / 2, len(v)
        v += [p - a - b, p + a - b, p + a + b, p - a + b, q - a - b, q + a - b, q + a + b, q - a + b]
        f += [(k, k + 1, k + 5, k + 4), (k + 1, k + 2, k + 6, k + 5), (k + 2, k + 3, k + 7, k + 6), (k + 3, k, k + 4, k + 7)]
    return mesh(v, f, color, angle=30, shade=FLAT)


def spandrel(x0, x1, spring, top, y0, y1, color, n=6, point=1.0, **kw):
    """Phần tường trên một cửa vòm: từ đường vòm lên `top`. point > 1: vòm nhọn hơn nửa vòng tròn."""
    r, m = (x1 - x0) / 2, (x0 + x1) / 2
    arc = [(m - r * math.cos(math.pi * i / (2 * n)), spring + r * point * math.sin(math.pi * i / (2 * n))) for i in range(2 * n + 1)]
    v = [(x, y0, z) for x, z in arc] + [(x, y0, top) for x, _ in arc] + [(x, y1, z) for x, z in arc] + [(x, y1, top) for x, _ in arc]
    k, f = 2 * n + 1, []
    for i in range(2 * n):
        f += [(i, i + 1, k + i + 1, k + i), (3 * k + i, 3 * k + i + 1, 2 * k + i + 1, 2 * k + i), (2 * k + i, 2 * k + i + 1, i + 1, i)]
    return mesh(v, f, color, angle=40, **kw)


def arched(w, h, x, y, z, color, n=5, d=0.12):
    """Tấm cửa sổ đỉnh vòm, mặt -Y, dày d."""
    r = w / 2
    o = [(-r, 0), (r, 0)] + [(r * math.cos(math.pi * i / n), h - r + r * math.sin(math.pi * i / n)) for i in range(n + 1)]
    k = len(o)
    v = [(x + a, y, z + b) for a, b in o] + [(x + a, y + d, z + b) for a, b in o]
    return mesh(v, [tuple(range(k))] + [(i + k, (i + 1) % k + k, (i + 1) % k, i) for i in range(k)], color, angle=30, shade=FLAT)


def fin(path, color, **kw):
    """Dải thuôn đi theo path = [(bán kính, z, rộng tiếp tuyến, dày hướng tâm)] ở góc 0, dùng cho chân cong."""
    v, f = [], []
    for r, z, w, t in path:
        v += [(r - t / 2, -w / 2, z), (r + t / 2, -w / 2, z), (r + t / 2, w / 2, z), (r - t / 2, w / 2, z)]
    for j in range(len(path) - 1):
        a, b = j * 4, j * 4 + 4
        f += [(a + i, a + (i + 1) % 4, b + (i + 1) % 4, b + i) for i in range(4)]
    f += [(3, 2, 1, 0), tuple(len(v) - 4 + i for i in range(4))]
    return mesh(v, f, color, angle=35, **kw)


def spin(o, a, at=(0, 0, 0)):
    o.rotation_euler, o.location = (0, 0, a), at
    return o


def name(o, n):
    o.name = n
    return o
