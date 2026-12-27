"""Khối dựng nhanh cho đồ đợt 1: đặt bằng phép biến đổi object, dựng trên đồ nghề của Hầm Ngục và heroes/_lib."""
import math, random, sys
from pathlib import Path
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).parents[2] / 'heroes'))
from _lib import box, lathe, tube, mesh

CREAM, ORANGE, BLUE, STEEL, DARK, WHITE = 0xe2dccd, 0xf08a2e, 0x35508c, 0x767c8a, 0x3a3d4a, 0xffffff
MOSS, LEAF, LEAF_D, SOIL, ROCK, ROCK_D = 0x6fae5c, 0x4fc08a, 0x2f8a78, 0x6a4a48, 0x7c8a94, 0x596478


def put(o, at=(0, 0, 0), rot=(0, 0, 0), s=(1, 1, 1)):
    o.location, o.rotation_euler, o.scale = at, [math.radians(a) for a in rot], s
    return o


def aim(o, at, d):
    """Xoay trục Z của khối theo hướng d."""
    o.location = at
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(d).normalized())
    return o


def ball(r, at, color, n=8, m=5, s=(1, 1, 1), rot=(0, 0, 0), jitter=0.0, seed=0, angle=50, **kw):
    """Cầu ít mặt; jitter > 0 thành cục đá."""
    rnd = random.Random(seed)
    k = [[1 + jitter * (rnd.random() * 2 - 1) for _ in range(n)] for _ in range(m + 1)]
    rings = [(r * math.sin(math.pi * (j + 0.35) / (m + 0.7)), -r * math.cos(math.pi * (j + 0.35) / (m + 0.7))) for j in range(m)]
    return put(lathe(rings, n, color, bottom=True, bumps=lambda i, j: k[j][i], angle=angle, **kw), at, rot, s)


def cyl(r, h, color, at=(0, 0, 0), n=10, r2=None, bevel=0.0, rot=(0, 0, 0), **kw):
    return put(lathe([(r, 0), (r if r2 is None else r2, h)], n, color, bottom=True, bevel=bevel, **kw), at, rot)


def spike(at, d, r, h, color, n=5, **kw):
    return aim(lathe([(r, 0), (0.001, h)], n, color, top=False, bottom=True, angle=30, **kw), at, d)


def shard(at, d, r, h, color, n=6):
    """Tinh thể: thân lăng trụ, đầu nhọn."""
    return aim(lathe([(r * 0.7, 0), (r, h * 0.2), (r * 0.9, h * 0.72), (0.001, h)], n, color, top=False, bottom=True, angle=25, shade=(0.85, 1.15)), at, d)


def leaf(at, yaw, length, width, color, up=40, droop=0.45):
    """Lá dày gập giữa, chóp rũ xuống."""
    a, u = math.radians(yaw), math.radians(up)
    f = Vector((math.cos(a) * math.cos(u), math.sin(a) * math.cos(u), math.sin(u)))
    side = Vector((-math.sin(a), math.cos(a), 0))
    p = Vector(at)
    mid, tip = p + f * length * 0.55, p + f * length - Vector((0, 0, length * droop))
    t = Vector((0, 0, width * 0.22))
    v = [p, mid + side * width / 2, mid + t, mid - side * width / 2, tip, mid - t]
    f = [(0, 1, 2), (0, 2, 3), (1, 4, 2), (2, 4, 3), (0, 5, 1), (0, 3, 5), (1, 5, 4), (5, 3, 4)]
    return mesh(v, f, color, angle=60)


def around(n, off=0.0):
    return [off + 360 * i / n for i in range(n)]


def polar(r, deg, z=0):
    return (r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)), z)
