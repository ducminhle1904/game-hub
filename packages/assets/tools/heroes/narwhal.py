"""Kỳ Lân Biển (Đảo Băng Tâm): thân, đuôi tim, vây tròn, sừng xoắn, mắt, lưỡi. view-narwhal.ts ghép và cử động.

Mặt nhìn -Y, thân dài khoảng 9 m, gốc thân ở giữa thân ngang mặt nước. Toạ độ các khớp ở đây phải khớp với view-narwhal.ts.
Đuôi: gốc ở khớp (0, 2.6, 0.1). Vây: gốc ở vai, chìa về +X (bên kia game lật lại). Sừng: gốc ở chân sừng, chĩa -Y.
"""
import bpy
from math import cos, sin, pi, exp, hypot
from mathutils import Vector


def lin(h):
    return Vector((v / 255 / 12.92) if v / 255 <= 0.04045 else (((v / 255 + 0.055) / 1.055) ** 2.4) for v in ((h >> 16) & 255, (h >> 8) & 255, h & 255))


SKIN, DEEP, LIGHT, CREAM = lin(0x5b93c4), lin(0x35649a), lin(0x86bbdd), lin(0xfff0d8)
SNOW, PINK, INK = lin(0xf2fbff), lin(0xff8f9c), lin(0x1b2a4a)

# y, nửa bề ngang, đỉnh, đáy
PROFILE = [(-4.3, 0.05, 0.3, 0.2), (-4.18, 0.85, 1.0, -0.45), (-3.85, 1.36, 1.55, -0.9), (-3.3, 1.72, 1.98, -1.2), (-2.45, 1.86, 2.02, -1.4),
           (-1.5, 1.84, 1.72, -1.5), (-0.3, 1.7, 1.55, -1.45), (0.8, 1.4, 1.3, -1.2), (1.8, 0.94, 0.95, -0.8), (2.6, 0.55, 0.64, -0.42), (3.0, 0.36, 0.45, -0.2)]


def spline(t, i):
    """Catmull-Rom trên cột i của PROFILE tại y = t: thân trơn, không gãy khúc ở mỗi tiết diện"""
    for j in range(len(PROFILE) - 1):
        a, b = PROFILE[j], PROFILE[j + 1]
        if t <= b[0] or j == len(PROFILE) - 2:
            u = min(1, max(0, (t - a[0]) / (b[0] - a[0])))
            p, q = PROFILE[max(j - 1, 0)], PROFILE[min(j + 2, len(PROFILE) - 1)]
            m0 = (b[i] - p[i]) / (b[0] - p[0]) * (b[0] - a[0])
            m1 = (q[i] - a[i]) / (q[0] - a[0]) * (b[0] - a[0])
            u2, u3 = u * u, u * u * u
            return (2 * u3 - 3 * u2 + 1) * a[i] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[i] + (u3 - u2) * m1


def section(y):
    w, top, bot = spline(y, 1), spline(y, 2), spline(y, 3)
    return max(w, 0.02), (top + bot) / 2, max((top - bot) / 2, 0.02)


def surf(y, th, push=0.0):
    """điểm trên da; th = 0 là đỉnh lưng, dương sang +X"""
    w, c, h = section(y)
    s, k = sin(th), cos(th)
    return Vector(((w + push) * abs(s) ** 0.9 * (1 if s >= 0 else -1), y, c + (h + push) * abs(k) ** 0.9 * (1 if k >= 0 else -1)))


def front(x, z, push=0.0):
    """điểm trên mặt trước ứng với (x, z) nhìn thẳng vào: để đặt mắt, miệng, má"""
    lo, hi = -4.3, -1.6
    for _ in range(24):
        y = (lo + hi) / 2
        w, c, h = section(y)
        if (abs(x) / w) ** 2.22 + (abs(z - c) / h) ** 2.22 <= 1:
            hi = y
        else:
            lo = y
    return Vector((x, hi - push, z))


def normal(x, z):
    a = front(x + 0.06, z) - front(x - 0.06, z)
    b = front(x, z + 0.06) - front(x, z - 0.06)
    n = a.cross(b).normalized()
    return n if n.y < 0 else -n


def mesh(name, verts, faces, color, out=None, sharp=75):
    if out:
        fixed = []
        for f in faces:
            a = verts[f[0]]
            n = Vector()
            for i in range(1, len(f) - 1):
                n += (verts[f[i]] - a).cross(verts[f[i + 1]] - a)
            mid = sum((verts[i] for i in f), Vector()) / len(f)
            fixed.append(f if n.dot(out(mid)) >= 0 else f[::-1])
        faces = fixed
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=sharp * pi / 180)
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices):
        col.data[i].color = (*[min(1, max(0, x)) for x in color(v.co)], 1)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def grid(rows, close=True):
    n, verts, faces = len(rows[0]), [p for r in rows for p in r], []
    for i in range(len(rows) - 1):
        for j in range(n if close else n - 1):
            a, b = i * n + j, i * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    return verts, faces


def smooth01(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# đốm mềm trên lưng: (y, th, bán kính, đậm)
SPOTS = [(-2.6, 0.55, 0.42, 1), (-2.0, -0.75, 0.5, 1), (-1.1, 0.95, 0.38, 1), (-0.6, -0.25, 0.3, 1), (0.1, -1.15, 0.45, 1), (0.4, 0.5, 0.48, 1),
         (1.3, -0.45, 0.32, 1), (1.6, 0.95, 0.26, 1), (-3.15, -0.9, 0.24, 1), (-3.0, 1.0, 0.2, 1), (-1.6, 1.4, 0.22, 1), (-1.3, -1.45, 0.26, 1)]
SPOT_AT = [(surf(y, th), r) for y, th, r, _ in SPOTS]


def skin(v):
    w, c, h = section(v.y)
    up = (v.z - c) / h
    col = SKIN.lerp(DEEP, max(0, 1 - abs(up - 0.1) * 1.6) * 0.25).lerp(LIGHT, smooth01(0.6, 1.0, up))
    for p, r in SPOT_AT:
        col = col.lerp(DEEP, 0.85 * (1 - smoothstep_d((v - p).length, r)))
    # bụng trắng kem: phía trước ăn cao lên tới miệng, ra sau hạ dần
    line = 0.12 - smooth01(-3.6, 1.5, v.y) * 0.75 + 0.1 * sin(v.y * 2.1)
    return col.lerp(CREAM, 1 - smooth01(line - 0.16, line + 0.16, v.z))


def smoothstep_d(d, r):
    return smooth01(r * 0.55, r * 1.05, d)


def body_loft():
    n = 56
    ys = [-4.3, -4.27, -4.22, -4.14, -4.02, -3.88, -3.72, -3.55] + [-3.35 + i * (6.35 / 34) for i in range(35)]
    rows = [[surf(y, 2 * pi * j / n) for j in range(n)] for y in ys]
    verts, faces = grid(rows)
    faces += [tuple(range(n)), tuple(range((len(rows) - 1) * n, len(rows) * n))]
    return mesh('than', verts, faces, skin, lambda m: m - Vector((0, m.y * 0.95 if abs(m.y) < 2 else m.y * 0.7, section(m.y)[1])))


def tube(name, path, radii, color, seg=8):
    rows = []
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        side = t.cross(Vector((0, 0, 1)))
        side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
        up = side.cross(t)
        rows.append([p + (side * cos(a) + up * sin(a)) * radii[i] for a in (2 * pi * j / seg for j in range(seg))])
    verts, faces = grid(rows)
    faces += [tuple(range(seg)), tuple(range((len(rows) - 1) * seg, len(rows) * seg))]
    return mesh(name, verts, faces, color, lambda m: m - min(path, key=lambda c: (c - m).length))


def dome(name, c, n, rx, rz, depth, color, seg=20, rings=5, wob=0.0):
    """chỏm dẹt bo tròn áp lên da: rx ngang, rz dọc, depth độ phồng theo pháp tuyến n"""
    u = Vector((0, 0, 1)).cross(n)
    u = u.normalized() if u.length > 1e-4 else Vector((1, 0, 0))
    w = n.cross(u)
    rows = []
    for i in range(rings):
        t = (pi / 2) * i / rings
        rows.append([c + (u * cos(a) * rx + w * sin(a) * rz) * cos(t) * (1 + wob * sin(a * 5 + c.y * 3)) + n * (sin(t) * depth - 0.04) for a in (2 * pi * j / seg for j in range(seg))])
    verts, faces = grid(rows)
    verts.append(c + n * (depth - 0.04))
    top = len(verts) - 1
    faces += [((rings - 1) * seg + j, (rings - 1) * seg + (j + 1) % seg, top) for j in range(seg)]
    return mesh(name, verts, faces, color, lambda m: n)


def draped(y, th, ry, rth, depth):
    """mảng tuyết uốn theo lưng"""
    seg, rings = 20, 5
    rows = []
    for i in range(rings):
        k = 1 - i / rings
        lift = depth * (1 - k ** 4) ** 0.5
        row = []
        for j in range(seg):
            a = 2 * pi * j / seg
            r = k * (1 + 0.07 * sin(a * 5 + y * 3))
            row.append(surf(y + cos(a) * ry * r, th + sin(a) * rth * r, lift - 0.03))
        rows.append(row)
    verts, faces = grid(rows)
    verts.append(surf(y, th, depth))
    faces += [((rings - 1) * seg + j, (rings - 1) * seg + (j + 1) % seg, len(verts) - 1) for j in range(seg)]
    return mesh('tuyet', verts, faces, lambda v: SNOW.lerp(lin(0xc4e6fb), smooth01(0.0, 0.9, abs(v.x))), lambda m: m - Vector((0, m.y, section(m.y)[1])))


def face():
    out = []
    # miệng cười ngang tàng: khoé bên +X nhếch cao hơn
    mouth = []
    for i in range(17):
        t = i / 16 * 2 - 1
        x = t * 1.02
        z = -0.42 + 0.42 * t * t + 0.14 * max(0, t) ** 2
        mouth.append(front(x, z, 0.03))
    out.append(tube('mieng', mouth, [0.035] + [0.085] * 15 + [0.035], lambda v: INK, seg=8))
    # lúm khoé miệng bên nhếch
    out.append(tube('lum', [front(0.96, 0.2, 0.03), front(1.07, 0.11, 0.04), front(1.12, -0.03, 0.03)], [0.03, 0.065, 0.03], lambda v: INK, seg=6))
    for s in (-1, 1):
        out.append(dome('ma', front(s * 1.34, 0.02), normal(s * 1.34, 0.02), 0.34, 0.22, 0.07, lambda v: PINK))
        # mày xếch: trong thấp ngoài cao cho ra vẻ ngổ
        brow = [front(s * (0.62 + 0.9 * t), 1.16 + 0.34 * t - 0.12 * t * t + (0.07 if s > 0 else 0), 0.07) for t in (i / 6 for i in range(7))]
        out.append(tube('may', brow, [0.05, 0.1, 0.13, 0.135, 0.12, 0.09, 0.04], lambda v: DEEP))
    return out


def snow():
    out = [draped(-1.75, 0.12, 0.72, 0.52, 0.24), draped(-0.45, -0.72, 0.5, 0.34, 0.18), draped(0.5, 0.2, 0.6, 0.42, 0.2), draped(1.55, -0.2, 0.34, 0.45, 0.14)]
    # vài cục băng tuyết tròn trên mảng lớn
    for y, th, r in ((-1.95, 0.0, 0.3), (-1.55, 0.28, 0.2), (0.45, 0.14, 0.22)):
        n = (surf(y, th, 1) - surf(y, th)).normalized()
        out.append(dome('cuc', surf(y, th, 0.14), n, r, r, r * 0.85, lambda v: lin(0xd8f0ff), seg=14, rings=4))
    return out


def eyes():
    out = []
    for s in (-1, 1):
        x, z = s * 1.1, 0.62
        n = normal(x, z)
        c = front(x, z) + n * 0.01
        side = Vector((0, 0, 1)).cross(n).normalized()
        if side.x < 0:
            side = -side
        up = Vector((0, 0, 1))
        out.append(dome('vien', c, n, 0.43, 0.47, 0.13, lambda v: lin(0x233a63), seg=20, rings=4))
        out.append(dome('long', c + n * 0.06, n, 0.36, 0.4, 0.13, lambda v: lin(0xffffff), seg=20, rings=4))
        p = c + n * 0.15 - side * s * 0.05 - up * 0.03
        out.append(dome('dongTu', p, n, 0.25, 0.3, 0.11, lambda v: lin(0x101a35), seg=16, rings=4))
        out.append(dome('sang', p + n * 0.11 + up * 0.11 + side * 0.08, n, 0.085, 0.095, 0.05, lambda v: lin(0xffffff), seg=10, rings=3))
        out.append(dome('sang2', p + n * 0.11 - up * 0.13 - side * 0.08, n, 0.04, 0.045, 0.03, lambda v: lin(0xbfeaff), seg=8, rings=2))
    return out


def horn():
    n, m, length = 18, 64, 4.1
    rows = []
    for i in range(m + 1):
        u = i / m
        r = 0.36 * (1 - u) ** 0.85 + 0.035 * (1 - u ** 8) + 0.004
        rows.append([Vector((0, -u * length, 0)) + Vector((cos(a), 0, sin(a))) * r * (1 + 0.17 * cos(3 * (a - u * 17))) for a in (2 * pi * j / n for j in range(n))])
    verts, faces = grid(rows)
    faces += [tuple(range(n)), tuple(range(m * n, (m + 1) * n))]
    ivory, white, ice = lin(0xfff0e4), lin(0xfffaff), lin(0x72d2ff)

    def col(v):
        u = -v.y / length
        a = 0 if hypot(v.x, v.z) < 1e-4 else __import__('math').atan2(v.z, v.x)
        groove = smooth01(-1.0, 0.2, cos(3 * (a - u * 17)))
        tone = ivory.lerp(white, smooth01(0.15, 0.55, u)).lerp(ice, smooth01(0.55, 1.0, u))
        return tone.lerp(tone * Vector((0.62, 0.66, 0.85)), 1 - groove)

    body = mesh('sung', verts, faces, col, lambda m_: Vector((m_.x, 0, m_.z)), sharp=85)
    ring = [Vector((cos(2 * pi * i / 18) * 0.42, -0.04, sin(2 * pi * i / 18) * 0.42)) for i in range(19)]
    return [body, tube('co', ring, [0.13] * 19, lambda v: LIGHT)]


def tail():
    """cuống đuôi và vây tim, gốc ở khớp; dựng quanh gốc, mũi tim nối vào cuống, khe tim ở phía sau"""
    out = []
    path = [Vector((0, y, z)) for y, z in ((-0.35, 0.0), (0.2, 0.0), (0.7, 0.0), (1.2, 0.0), (1.6, 0.0))]
    out.append(tube('cuong', path, [0.56, 0.45, 0.32, 0.24, 0.16], lambda v: SKIN.lerp(CREAM, smooth01(0.0, 0.35, -v.z) * 0.7), seg=20))
    n = 48
    edge = []
    for i in range(n):
        t = 2 * pi * i / n + pi  # bắt đầu ở mũi tim
        x = 16 * sin(t) ** 3
        y = 13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)
        edge.append((x / 16 * 1.6, 0.85 + (y + 17) / 29 * 2.1))
    mid = (0.0, 2.05)
    rows = []
    levels = [(k, -1) for k in (0.5, 0.78, 0.93)] + [(1.0, 0)] + [(k, 1) for k in (0.93, 0.78, 0.5)]
    for k, s in levels:
        rows.append([Vector((mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k, s * 0.2 * (1 - k ** 4) ** 0.5)) for x, y in edge])
    verts, faces = grid(rows)
    verts += [Vector((mid[0], mid[1], -0.22)), Vector((mid[0], mid[1], 0.22))]
    faces += [(j, (j + 1) % n, len(verts) - 2) for j in range(n)]
    faces += [((len(rows) - 1) * n + j, (len(rows) - 1) * n + (j + 1) % n, len(verts) - 1) for j in range(n)]
    out.append(mesh('duoi', verts, faces, lambda v: SKIN.lerp(DEEP, smooth01(0.7, 1.7, abs(v.x))).lerp(LIGHT, smooth01(0.0, 0.2, v.z) * 0.4),
                    lambda m: m - Vector((m.x * 0.7, mid[1] + (m.y - mid[1]) * 0.7, 0))))
    return out


def fin():
    """vây ngực tròn như mái chèo, gốc ở vai, chìa về +X"""
    nu, nv = 18, 12
    rows = []
    for i in range(nu + 1):
        u = i / nu
        x = u * 1.75
        half = 0.3 + 0.42 * sin(pi * u * 0.62) if u < 0.7 else (0.3 + 0.42 * sin(pi * 0.434)) * max(0, 1 - ((u - 0.7) / 0.3) ** 2) ** 0.5
        thick = 0.2 * (1 - u * 0.55) * (max(0, 1 - u ** 6) ** 0.5)
        rows.append([Vector((x, 0.45 * u * u + cos(a) * max(half, 0.01), sin(a) * max(thick, 0.008) - 0.25 * u * u)) for a in (2 * pi * j / nv for j in range(nv))])
    verts, faces = grid(rows)
    faces += [tuple(range(nv)), tuple(range(nu * nv, (nu + 1) * nv))]
    return [mesh('vay', verts, faces, lambda v: SKIN.lerp(DEEP, smooth01(0.6, 1.7, v.x)).lerp(CREAM, smooth01(0.0, 0.14, -v.z - 0.25 * (v.x / 1.75) ** 2) * 0.8),
                 lambda m: m - Vector((m.x * 0.9, 0.45 * (m.x / 1.75) ** 2, -0.25 * (m.x / 1.75) ** 2)))]


def tongue():
    """lưỡi thè lúc mệt, gốc ở miệng"""
    path = [Vector((0, 0.15, 0.04)), Vector((0, -0.2, -0.02)), Vector((0, -0.42, -0.22)), Vector((0.03, -0.5, -0.52)), Vector((0.06, -0.5, -0.78)), Vector((0.07, -0.49, -0.92))]
    o = tube('luoi', path, [0.14, 0.24, 0.3, 0.3, 0.23, 0.07], lambda v: PINK.lerp(lin(0xe8637c), smooth01(-0.2, -0.9, v.z) if False else 0.15), seg=14)
    for v in o.data.vertices:  # dẹt lại
        c = min(path, key=lambda p: (p - v.co).length)
        d = v.co - c
        v.co = c + Vector((d.x * 1.25, d.y * 0.6, d.z * 0.6))
    return [o]


def build():
    return {'narwhalBody': [body_loft(), *face(), *snow()], 'narwhalEyes': eyes(), 'narwhalHorn': horn(),
            'narwhalTail': tail(), 'narwhalFin': fin(), 'narwhalTongue': tongue()}
