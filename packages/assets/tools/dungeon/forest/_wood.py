"""Khối dùng chung của rừng: thân và rễ thon, tán khía cạnh, tảng đá, mái tranh. Z lên, mặt trước -Y."""
import math, random, sys
from pathlib import Path
import bmesh, bpy
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).parents[1] / 'models'))
from _lib import box, lathe, lin, mesh, move, tube
from _kit import named, prism

BARK, BARK_D, BARK_L, CUT, CUT_D = 0x6c5e54, 0x4e4542, 0x8a796a, 0xf2c766, 0xc98f3f
LEAF, LEAF_D, LEAF_L, MOSS = 0x7c9686, 0x58736a, 0x9db09c, 0x83966f
STONE, STONE_D, STONE_L = 0x848a94, 0x626874, 0xa6adb4
STRAW, STRAW_D, BONE, IRON, DARK, CLOTH, GOLD = 0xb9a47e, 0x8e7b5c, 0xf3e6c6, 0x565366, 0x1b1720, 0x9a4038, 0xf0b840
V = Vector


def mix(a, b, k):
    return [x + (y - x) * k for x, y in zip(lin(a), lin(b))]


def bend(path, radii, k=2):
    """Chia đường gấp khúc cho cong mềm (Catmull-Rom), bán kính nối theo đường thẳng."""
    P, out, rr = [V(p) for p in path], [], []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(k):
            u = j / k
            out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
            rr.append(radii[i] + (radii[i + 1] - radii[i]) * u)
    return out + [P[-1]], rr + [radii[-1]]


def taper(name, path, radii, n, color, cap=True, angle=40, **kw):
    """Ống có bán kính đổi dần (thân, cành, rễ). Bán kính 0 ở mút cuối là mũi nhọn. Đầu đặt đúng z = 0 thì đáy cắt phẳng theo đất."""
    P, v, side = [V(p) for p in path], [], None
    for j, p in enumerate(P):
        d = (P[min(j + 1, len(P) - 1)] - P[max(j - 1, 0)]).normalized()
        # mang hướng của vòng trước sang vòng sau nên ống không bị vặn
        side = side or (V((0, 1, 0)) if abs(d.y) < 0.9 else V((1, 0, 0)))
        side = (side - d * side.dot(d)).normalized()
        up = d.cross(side)  # vòng đi ngược chiều kim đồng hồ quanh hướng ống, mặt mới quay ra ngoài
        if radii[j] > 1e-6:
            ring = [p + (side * math.cos(2 * math.pi * i / n) + up * math.sin(2 * math.pi * i / n)) * radii[j] for i in range(n)]
            if j == 0 and p.z == 0 and abs(d.z) > 0.5:
                for q in ring:
                    q.z = 0
            v += ring
        else:
            v.append(p)
    f, rows = [], len(P) - (1 if radii[-1] <= 1e-6 else 0)
    for j in range(rows - 1):
        a, b = j * n, (j + 1) * n
        f += [(a + i, a + (i + 1) % n, b + (i + 1) % n, b + i) for i in range(n)]
    if rows < len(P):
        a = (rows - 1) * n
        f += [(a + i, a + (i + 1) % n, len(v) - 1) for i in range(n)]
    if cap:
        f.append(tuple(reversed(range(n))))
        if rows == len(P):
            f.append(tuple(range((rows - 1) * n, rows * n)))
    return named(name, mesh(v, f, color, angle=angle, **kw))


def lump(name, at, size, colors, seed, sub=1, rough=0.16, flat=0.0, angle=12):
    """Khối khía cạnh: cầu nhiều mặt xê dịch ngẫu nhiên. colors: (dưới, giữa, trên) theo hướng mặt. flat > 0: cắt phẳng đáy ở mức đó so với nửa cao."""
    r, bm = random.Random(seed), bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub + 1 if sub else 1, radius=1)
    bm.verts.ensure_lookup_table()
    v = []
    for p in bm.verts:
        k = 1 + r.uniform(-rough, rough)
        z = p.co.z * k
        v.append((at[0] + p.co.x * k * size[0], at[1] + p.co.y * k * size[1], at[2] + max(z, -flat if flat else -9) * size[2]))
    f = [tuple(q.index for q in p.verts) for p in bm.faces]
    bm.free()

    def color(i, c):
        a, b, d = (V(v[k]) for k in f[i])
        up = (b - a).cross(d - a).normalized().z
        k = r.uniform(-0.08, 0.08) + up
        return mix(colors[1], colors[2], min(1, max(0, k))) if k > 0 else mix(colors[1], colors[0], min(1, -k * 1.2))
    return named(name, mesh(v, f, color, angle=angle, shade=(1, 1)))


def rock(name, at, size, seed, sub=0, colors=(STONE_D, STONE, STONE_L), rough=0.2, flat=0.55):
    """Đá tảng nằm trên đất: `at` là tâm đáy."""
    return lump(name, (at[0], at[1], at[2] + size[2] * flat), size, colors, seed, sub, rough, flat)


def log(name, a, b, r, n=8, bark=BARK, cut=CUT):
    """Khúc gỗ tròn, hai đầu cắt thấy vân vàng."""
    o = taper(name, [a, b], [r, r * 0.94], n, lambda i, c: cut if i >= n else bark)
    return o


def thatch(name, w, rows, color=STRAW, seed=1, n=9, thick=0.14):
    """Mái tranh: rows = [(y trên, z trên, y dưới, z dưới)] từ dưới lên, mỗi lớp mép dưới so le."""
    r, out = random.Random(seed), []
    for k, (y0, z0, y1, z1) in enumerate(rows):
        v, f = [], []
        d = V((0, y1 - y0, z1 - z0)).normalized()
        nrm = V((0, -d.z, d.y))
        if nrm.z < 0:
            nrm.negate()
        for i in range(n + 1):
            x = -w / 2 + w * i / n
            drop = (0.20 if i % 2 else 0.0) + r.uniform(0, 0.10)
            a, b = V((x, y0, z0)), V((x, y1, z1)) + d * drop
            v += [a + nrm * thick * 0.5, b + nrm * thick * 0.35, b - nrm * thick * 0.35, a - nrm * thick * 0.5]
        # mặt quay ra ngoài: chiều phụ thuộc mái dốc về phía nào
        flip = (V((1, 0, 0)).cross(d)).dot(nrm) < 0
        for i in range(n):
            a, b = i * 4, i * 4 + 4
            q = [(a + j, b + j, b + (j + 1) % 4, a + (j + 1) % 4) for j in range(4)]
            f += q if flip else [tuple(reversed(x)) for x in q]
        ends = [(0, 1, 2, 3), (n * 4 + 3, n * 4 + 2, n * 4 + 1, n * 4)]
        f += ends if flip else [tuple(reversed(x)) for x in ends]
        tone = [mix(color, STRAW_D, 0.15 + 0.5 * (k % 2) + r.uniform(-0.12, 0.12)) for _ in range(n + 1)]
        out.append(named(f'{name}{k}', mesh(v, f, lambda i, c: tone[min(i // 4, n)], angle=30, shade=(0.85, 1.1))))
    return out
