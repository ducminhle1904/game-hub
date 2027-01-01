"""Đồ nghề cho đồ trong nhà: khối ít tam giác, đệm phồng, hàng sách, bát đĩa; mỗi object mang mã chất liệu `m`, chiều vân `g` (0 ngang, 1 đứng, 2 sâu), nhuộm được `t`.
Z lên, mặt trước -Y, mét, gốc giữa chân. Mặt ghế 0,48; giường 0,50 và 1,45; quầy 0,93."""
import bpy  # noqa: F401  phải nạp trước mathutils
import bmesh
import math
import os
import random
import sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../../../../packages/assets/tools/heroes'))
from _lib import lin, mesh  # noqa: E402
import _kit  # noqa: E402
from _kit import flat, pipe, sweep  # noqa: E402,F401
from mathutils import Euler, Vector  # noqa: E402

PLAIN, WOOD, CLOTH, METAL, GLOSS, GLOW, SCREEN, BRICK, STONE, LEAF, PAPER, LEATHER, STRAW, FIRE, GLASS, HANG = range(16)
# màu: thuộc địa và hơi nước | vải | hiện đại | tương lai
OAK, PINE, WAL, MAH, CHER = 0x8a6845, 0xab8a5e, 0x5d4230, 0x6a3d2c, 0x7d4f35
IRON, PEW, BRASS, COP, TIN = 0x3c3d42, 0xa3a5a2, 0xb0904f, 0xa8694a, 0xb9bcbb
LINEN, WOOL, MADDER, INDIGO, SAGE, BUTTER, CREAM = 0xddd2b8, 0xc9bda2, 0x8f4b3f, 0x4d5f78, 0x74806a, 0xbd9f64, 0xe6dcc4
LOAK, MWAL, WHITE, OFFW, GREY, DGREY, INK, STEEL = 0xbf9c72, 0x76543b, 0xe8e6e0, 0xd8d5cc, 0x8b8f93, 0x55595f, 0x2b2d32, 0xb7bbbd
NAVY, OLIVE, TERRA, TEAL, WINE, FOREST = 0x3c4f66, 0x777a5d, 0xad6c4c, 0x5c8585, 0x71333a, 0x3a5748
PEARL, ASH, GREEN, AQUA = 0xe9e6de, 0xcdb48c, 0x6f8c58, 0xa9ded8
CLAY, BRK, SOOT = 0xa9745a, 0x96604c, 0x3a3532
BOOKS = [0x7a3f38, 0x3f5168, 0x55664f, 0x8a6f45, 0x5b4038, 0xc9bd9f, 0x7d5b6a, 0x4c6a6c, 0x9a5d42, 0x35404a]
S = (0.94, 1.04)
Q = {'d': (0, 3, 2, 1), 'u': (4, 5, 6, 7), 'f': (0, 1, 5, 4), 'r': (1, 2, 6, 5), 'b': (2, 3, 7, 6), 'l': (3, 0, 4, 7)}


def tag(o, m, g=None, t=0):
    o['m'], o['t'] = m, t
    if g is not None:
        o['g'] = g
    return o


def shade(c, k):
    return _kit.tint(c, k)


def _turn(v, c, rot):
    r = Euler([math.radians(a) for a in rot]).to_matrix()
    return [r @ (Vector(p) - Vector(c)) + Vector(c) for p in v]


def bx(x0, x1, y0, y1, z0, z1, c, m=WOOD, bev=0.006, no='d', g=None, t=0, rot=None, seg=1, top=1.0):
    """Hộp theo toạ độ hai góc. `no`: mặt bỏ (d đáy u trên f trước b sau l trái r phải). `bev` 0 là không bo. `top`: mặt trên thu lại mấy phần."""
    a, b = (x0 + x1) / 2, (y0 + y1) / 2
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0)] + [(a + (x - a) * top, b + (y - b) * top, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    if rot:
        v = _turn(v, (a, b, (z0 + z1) / 2), rot)
    return tag(mesh(v, [Q[k] for k in 'dufrbl' if k not in no], c, bevel=bev, seg=seg, angle=30, shade=S), m, g, t)


def many(boxes, c, m=WOOD, g=None, t=0, no='d'):
    """Nhiều hộp không bo gộp một object. Mỗi hộp: (x0, x1, y0, y1, z0, z1[, màu])."""
    v, f, col = [], [], []
    for q in boxes:
        x0, x1, y0, y1, z0, z1 = q[:6]
        k = len(v)
        v += [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        for s in 'dufrbl':
            if s not in no:
                f.append(tuple(k + i for i in Q[s]))
                col.append(q[6] if len(q) > 6 else c)
    return tag(mesh(v, f, lambda i, _: col[i], angle=30, shade=S), m, g, t)


def posts(list_, c, m=WOOD, n=4, g=None, t=0, cap=False):
    """Chân, thanh, nan: (p, q, rộng ở p, rộng ở q). n cạnh, không nắp thì 2n tam giác."""
    v, f = [], []
    for p, q, w0, w1 in list_:
        p, q, k = Vector(p), Vector(q), len(v)
        d = (q - p).normalized()
        s = Vector((1, 0, 0)) if abs(d.z) > 0.8 else d.cross(Vector((0, 0, 1))).normalized()
        s = (s - d * s.dot(d)).normalized()
        u = s.cross(d)
        for e, w in ((p, w0), (q, w1)):
            for i in range(n):
                a = 2 * math.pi * (i + 0.5) / n
                v.append(e + (s * math.cos(a) + u * math.sin(a)) * (w / 2) * (1.414 if n == 4 else 1))
        f += [(k + i, k + n + i, k + n + (i + 1) % n, k + (i + 1) % n) for i in range(n)]
        if cap:
            f += [tuple(k + i for i in range(n)), tuple(k + n + i for i in reversed(range(n)))]
    return tag(mesh(v, f, c, angle=50 if n > 4 else 30, shade=S), m, g, t)


def spin(x, y, prof, c, n=8, m=WOOD, top=True, bot=False, g=1, t=0, ang=40):
    """Khối tiện đứng: prof = [(bán kính, z)]."""
    v = [(x + r * math.cos(2 * math.pi * (i + 0.5) / n), y + r * math.sin(2 * math.pi * (i + 0.5) / n), z) for r, z in prof for i in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)]
    if top:
        f.append(tuple(range((len(prof) - 1) * n, len(prof) * n)))
    if bot:
        f.append(tuple(reversed(range(n))))
    return tag(mesh(v, f, c, angle=ang, shade=S), m, g, t)


def wheel(x, y, z, r, w, c, m=WOOD, n=12, spokes=6, hub=0.05, axis='x', rim=0.03):
    """Bánh có nan đứng trên trục `axis`."""
    P = (lambda a, q, o: (x + o, y + q * math.cos(a), z + q * math.sin(a))) if axis == 'x' else (lambda a, q, o: (x + q * math.cos(a), y + o, z + q * math.sin(a)))
    v, f = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        v += [P(a, r, -w / 2), P(a, r, w / 2), P(a, r - rim, w / 2), P(a, r - rim, -w / 2)]
        k, j = i * 4, ((i + 1) % n) * 4
        f += [(k, k + 1, j + 1, j), (k + 1, k + 2, j + 2, j + 1), (k + 2, k + 3, j + 3, j + 2), (k + 3, k, j, j + 3)]
    o = mesh(v, f, c, angle=50, shade=S)
    if axis == 'x':
        o.data.flip_normals()
    out = [tag(o, m)]
    if spokes:
        out.append(posts([(P(2 * math.pi * i / spokes, 0, 0), P(2 * math.pi * i / spokes, r - rim / 2, 0), w * 0.7, w * 0.6) for i in range(spokes)], c, m))
        out.append(posts([(P(0, 0, -w), P(0, 0, w), hub * 2, hub * 2)], shade(c, 0.8), m, n=8, cap=True))
    return out


def cush(x0, x1, y0, y1, z0, z1, c, m=CLOTH, t=1, r=0.05, puff=0.02, nx=4, ny=3, fold=0.0, seed=1, g=None, both=False):
    """Đệm, gối, chăn: mép bo tròn, giữa phồng. `fold`: nếp nhăn (m). `both`: có mặt dưới."""
    k = random.Random(seed)
    us = [0, min(0.3, r / (x1 - x0))] + [(i + 1) / (nx - 1) for i in range(nx - 2)] + [1 - min(0.3, r / (x1 - x0)), 1]
    vs = [0, min(0.3, r / (y1 - y0))] + [(i + 1) / (ny - 1) for i in range(ny - 2)] + [1 - min(0.3, r / (y1 - y0)), 1]
    U, V = len(us), len(vs)
    v, f = [], []
    for b in vs:
        for a in us:
            e = (a in (0, 1)) + (b in (0, 1))
            s = math.sin(math.pi * a) * math.sin(math.pi * b)
            i, j = r * 0.3 * (a == 0) - r * 0.3 * (a == 1), r * 0.3 * (b == 0) - r * 0.3 * (b == 1)
            z = z1 - (r * 0.75 if e == 1 else r * 0.95 if e == 2 else 0) + puff * math.sqrt(max(0, s)) + (k.random() - 0.5) * 2 * fold * (e == 0)
            v.append((x0 + (x1 - x0) * a + (i if e == 2 else 0), y0 + (y1 - y0) * b + (j if e == 2 else 0), z))
    f += [(j * U + i, j * U + i + 1, (j + 1) * U + i + 1, (j + 1) * U + i) for j in range(V - 1) for i in range(U - 1)]
    rim = [i for i in range(U)] + [(j + 1) * U - 1 for j in range(1, V)] + [(V - 1) * U + i for i in reversed(range(U - 1))] + [j * U for j in reversed(range(1, V - 1))]
    b0 = len(v)
    for i in rim:
        v.append((v[i][0], v[i][1], z0))
    n = len(rim)
    f += [(b0 + i, b0 + (i + 1) % n, rim[(i + 1) % n], rim[i]) for i in range(n)]
    if both:
        f.append(tuple(b0 + i for i in reversed(range(n))))
    return tag(mesh(v, f, c, angle=75, shade=(0.9, 1.05)), m, g, t)


def books(x0, x1, y0, y1, z, h, seed=1, lean=True, pal=BOOKS, gap=0.1):
    """Hàng sách đứng, quay gáy ra -Y; có chỗ trống và quyển nằm ngang."""
    k, q, x = random.Random(seed), [], x0
    while x < x1 - 0.03:
        if k.random() < gap:
            w = min(x1 - x, 0.16 + k.random() * 0.08)
            zz = z
            for _ in range(k.randint(1, 3)):
                t = 0.025 + k.random() * 0.02
                q.append((x + 0.01, x + w, y0 + 0.02, y1, zz, zz + t, k.choice(pal)))
                zz += t
            x += w + 0.03
            continue
        w = 0.024 + k.random() * 0.026
        d = k.random() * 0.03
        q.append((x, min(x1, x + w - 0.002), y0 + d, y1, z, z + h * (0.68 + k.random() * 0.3), k.choice(pal)))
        x += w
    return many(q, 0, PAPER, g=1, no='db')


def plate_(x, y, z, r=0.12, c=WHITE, m=GLOSS, food=None):
    z -= 0.003  # lún vào mặt bàn cho kín
    o = [spin(x, y, [(r * 0.6, z), (r, z + 0.016), (r * 0.72, z + 0.012)], c, 10, m, ang=80)]
    if food is not None:
        o.append(spin(x, y, [(r * 0.55, z + 0.012), (r * 0.45, z + 0.035), (r * 0.15, z + 0.045)], food, 7, PLAIN, ang=80))
    return o


def mug(x, y, z, r=0.038, h=0.09, c=WHITE, m=GLOSS, n=8, drink=0x3f2a1e):
    z -= 0.003
    return [spin(x, y, [(r * 0.9, z), (r, z + h)], c, n, m, top=False), spin(x, y, [(r * 0.99, z + h - 0.001), (r * 0.7, z + h - 0.012)], drink, n, PLAIN)]


def bottle(x, y, z, r=0.035, h=0.26, c=0x3c5a44, m=GLASS, n=7):
    z -= 0.003
    return spin(x, y, [(r, z), (r, z + h * 0.58), (r * 0.36, z + h * 0.76), (r * 0.36, z + h)], c, n, m)


def ball(x, y, z, r, c, m=PLAIN, n=7, sq=1.0, t=0):
    return spin(x, y, [(r * 0.5, z - r * 0.86 * sq), (r * 0.94, z - r * 0.35 * sq), (r * 0.94, z + r * 0.35 * sq), (r * 0.5, z + r * 0.86 * sq)], c, n, m, bot=True, ang=80, t=t)


def heap(x0, x1, y0, y1, z, r, pal, seed=1, n=10, m=PLAIN, side=6):
    """Đống quả tròn xếp so le."""
    k, o = random.Random(seed), []
    nx = max(1, round((x1 - x0) / (r * 1.95)))
    ny = max(1, round((y1 - y0) / (r * 1.95)))
    for j in range(ny):
        for i in range(nx):
            o.append(ball(x0 + (x1 - x0) * (i + 0.5) / nx + (k.random() - 0.5) * r * 0.3, y0 + (y1 - y0) * (j + 0.5) / ny, z + r * 0.72 + k.random() * r * 0.14, r, shade(k.choice(pal), 0.9 + k.random() * 0.2), m, side))
    return o


def plant(x, y, z, h, r, c=GREEN, seed=1, n=9, pot=None, ph=0.28, pr=0.14):
    """Chậu cây: lá dài uốn ra ngoài, mỗi lá hai khúc gập."""
    k, v, f, o = random.Random(seed), [], [], []
    if pot is not None:
        o += [spin(x, y, [(pr * 0.78, z), (pr, z + ph), (pr * 0.88, z + ph), (pr * 0.86, z + ph - 0.03)], pot, 9, GLOSS, ang=50)]
        z += ph - 0.03
    for i in range(n):
        a = 2 * math.pi * i / n + k.random() * 0.5
        q, hh, w = r * (0.65 + k.random() * 0.4), h * (0.6 + k.random() * 0.45), r * (0.2 + k.random() * 0.1)
        d, s, b = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)), len(v)
        P = [Vector((x, y, z)) + d * q * u + Vector((0, 0, hh * e)) for u, e in ((0.05, 0), (0.42, 0.72), (0.8, 1.0), (1.12, 0.84))]
        v += [P[0], P[1] - s * w, P[1] + s * w, P[2] - s * w * 0.8, P[2] + s * w * 0.8, P[3]]
        f += [(b, b + 1, b + 2), (b + 1, b + 3, b + 4, b + 2), (b + 3, b + 5, b + 4)]
    o.append(tag(mesh(v, f, lambda i, _: shade(c, 0.85 + 0.3 * ((i * 7) % 5) / 5), angle=60, shade=(0.7, 1.1)), LEAF, 1))
    return o


def nga(k, *parts, z0=0.5):
    """Ngả phần lưng ghế (y > 0,09) ra sau k mét mỗi mét cao kể từ z0: người ngồi lưng lùi dần ra sau (đo bằng soi-ngoi.ts), lưng ghế đứng thẳng thì bị đâm qua.
    Trên cao lưng ghế lố ra ngoài chân đế vài cm, chỗ người ngồi vốn đã chiếm, nên lối đi không đổi."""
    bpy.context.view_layer.update()
    for o in flat(*parts):
        M, me = o.matrix_world.copy(), o.data
        P = [M @ v.co for v in me.vertices]
        if max(p.z for p in P) <= z0 + .01 or max(p.y for p in P) <= .09:
            continue
        b = bmesh.new()
        b.from_mesh(me)
        N = M.inverted()
        if min(p.z for p in P) < z0 - .02:
            bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], dist=1e-5, plane_co=N @ Vector((0, 0, z0)), plane_no=(M.to_3x3().transposed() @ Vector((0, 0, 1))).normalized())
        for v in b.verts:
            p = M @ v.co
            if p.z > z0 and p.y > .09:
                p.y += k * (p.z - z0)
                v.co = N @ p
        b.to_mesh(me)
        b.free()
    return parts


def done(*parts, reach=0.12, dark=0.55, edge=1.16, rays=40):
    """Nướng bóng khe và mép sáng; bóng ngả nâu cho hợp trong nhà. NHANH=1 (kiem-do.sh): bỏ nướng, chỉ báo pháp tuyến bằng 0 (bo mép rộng hơn bề dày)."""
    if os.environ.get('NHANH'):
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        for o in flat(*parts):
            me = o.evaluated_get(dg).to_mesh()
            if any(Vector(n.vector).length < 0.5 for n in me.corner_normals):
                print('  PHÁP TUYẾN HỎNG ở', o.name, [round(sum(v.co[k] for v in me.vertices) / len(me.vertices), 2) for k in range(3)])
        return flat(*parts)
    return _kit.finish(flat(*parts), reach=reach, dark=dark, edge=edge, rays=rays, shadow=(0.34, 0.28, 0.27), ground=True)
