"""Hình dùng chung cho model chương 3 (river, village, treant). Toạ độ Blender: Z lên, mặt trước -Y; trong game (x, y, z) = (x, z, -y)."""
import math, random, sys
from pathlib import Path
for d in (Path(__file__).parent, Path(__file__).parents[1] / 'heroes'):
    sys.path.insert(0, str(d))
from mathutils import Vector
from _lib import box, lathe, lin, mesh, move
from models._kit import named, prism

WHITE = 0xffffff


def vary(hex_, rand, k=0.1):
    """Màu lệch sáng theo từng mặt, ba nấc: mảng lớn không phẳng lì mà file vẫn nén được."""
    c = lin(hex_)
    return lambda i, p: [x * g for g in (1 + k * rand.choice((-1, 0, 1)),) for x in c]


def cyl(r0, r1, z0, z1, n, color, at=(0, 0), **kw):
    kw.setdefault('angle', 35)
    kw.setdefault('bottom', True)
    return lathe([(r0, z0), (r1, z1)], n, color, at=(at[0], at[1], 0), **kw)


def ball(r, at, color, s=(1, 1, 1), n=8, m=5, rot=(0, 0, 0), jag=0.0, rand=None, **kw):
    """Cầu ít mặt; jag: độ lồi lõm (đá, tán lá)."""
    v = [(0, 0, -r)] + [(r * math.sin(math.pi * j / m) * math.cos(2 * math.pi * (i + j * 0.5) / n), r * math.sin(math.pi * j / m) * math.sin(2 * math.pi * (i + j * 0.5) / n), -r * math.cos(math.pi * j / m)) for j in range(1, m) for i in range(n)] + [(0, 0, r)]
    if jag:
        v = [tuple(c * (1 + jag * (rand.random() * 2 - 1)) for c in p) for p in v]
    v = [tuple(c * k for c, k in zip(p, s)) for p in v]
    f, top = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)], len(v) - 1
    for j in range(m - 2):
        a, b = 1 + j * n, 1 + (j + 1) * n
        for i in range(n):
            f += [(a + i, a + (i + 1) % n, b + i), (a + (i + 1) % n, b + (i + 1) % n, b + i)]
    a = 1 + (m - 2) * n
    f += [(a + i, a + (i + 1) % n, top) for i in range(n)]
    kw.setdefault('angle', 20 if jag else 60)
    return mesh(move(v, at, rot), f, color, **kw)


def limb(path, radii, n, color, cap=(True, True), flat=1.0, angle=40, **kw):
    """Ống thuôn đi theo đường gấp khúc, không xoắn ở chỗ gập (cành, rễ, thân tre, chân). Bán kính 0 ở đầu là mũi nhọn."""
    P = [Vector(p) for p in path]
    last, v, f, rows = len(P) - 1, [], [], []
    d = (P[1] - P[0]).normalized()
    side = (d.cross(Vector((0, 0, 1))) if abs(d.z) < 0.9 else d.cross(Vector((0, 1, 0)))).normalized()
    for j, p in enumerate(P):
        nd = (P[min(j + 1, last)] - P[max(j - 1, 0)]).normalized()
        side = (side - nd * side.dot(nd)).normalized()
        up = nd.cross(side)
        if radii[j] <= 0:
            rows.append([len(v)] * n)
            v.append(p)
            continue
        rows.append(list(range(len(v), len(v) + n)))
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            v.append(p + (side * math.cos(a) + up * math.sin(a) * flat) * radii[j])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            k = (i + 1) % n
            q = (a[i], a[k], b[k], b[i])
            f.append(tuple(dict.fromkeys(q)))
    if cap[0] and radii[0] > 0:
        f.append(tuple(reversed(rows[0])))
    if cap[1] and radii[-1] > 0:
        f.append(tuple(rows[-1]))
    return mesh(v, f, color, angle=angle, **kw)


def sheet(pts, color, t=0.0, **kw):
    """Tấm mỏng hai mặt từ một đa giác 3D (lá, màng chân, vạt khăn). t > 0: hai mặt tách nhau t mét."""
    P = [Vector(p) for p in pts]
    nrm = Vector((0, 0, 0))
    for a, b in zip(P, P[1:] + P[:1]):
        nrm += a.cross(b)
    off, n = nrm.normalized() * max(t, 0.002) / 2, len(P)
    f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    if t:
        f += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    return mesh([p + off for p in P] + [p - off for p in P], f, color, angle=20, **kw)


def leaf(at, yaw, pitch, l, w, color, **kw):
    """Lá nhọn hai mặt mọc từ `at`, pitch âm là rủ xuống."""
    c, s, cp, sp = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch)
    a = Vector(at)
    d, side = Vector((c * cp, s * cp, sp)), Vector((-s, c, 0))
    return sheet([a, a + d * l * 0.4 + side * w / 2, a + d * l, a + d * l * 0.4 - side * w / 2], color, **kw)


def rock(rand, at, size, color, n=8, m=4, jag=0.16, top=None):
    """Tảng đá chân rộng; top: màu mặt trên (rêu, đá khô)."""
    o = ball(0.5, (0, 0, 0), color, s=(1, 1, 1), n=n, m=m, jag=jag, rand=rand, shade=(0.72, 1.15))
    for v in o.data.vertices:
        k = 1.12 - 0.3 * (v.co.z + 0.5)
        v.co = Vector((v.co.x * k * size[0] + at[0], v.co.y * k * size[1] + at[1], v.co.z * size[2] + at[2] + size[2] / 2))
    if top is not None:
        paint(o, lambda p: lin(top) if p.normal.z > 0.62 else None)
    return o


def paint(o, pick):
    """Tô lại từng mặt: pick(mặt) trả màu tuyến tính hoặc None để giữ nguyên."""
    o.data.update()
    col = o.data.color_attributes['Col']
    for p in o.data.polygons:
        c = pick(p)
        if c is not None:
            for l in p.loop_indices:
                col.data[l].color = (*[min(1.0, x) for x in c], 1)
    return o
