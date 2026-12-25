"""Thân Mực Khổng Lồ theo xúc tu trong bìa Pirate Kit: áo mực phồng có đốm, hai vây lượn, mí dày giận dữ, miệng.

Gốc ở đáy, cao 6 m, mặt nhìn -Y. Mắt tách prop vì game vẽ bằng vật liệu tự sáng. Xúc tu do view-squid.ts uốn mỗi khung,
màu da ở đó (SKIN, BELLY) phải khớp với ở đây.
"""
import bpy
from math import cos, sin, pi, atan2, hypot
from mathutils import Vector

# cao z, bán kính: đầu phình ở mắt, cổ thắt, rồi mép áo chìa ra
HEAD = [(0.0, 0.5), (0.18, 0.95), (0.55, 1.14), (1.0, 1.04), (1.35, 0.94), (1.8, 1.04), (2.35, 1.15), (2.8, 1.08), (3.15, 0.9)]
MANTLE = [(3.12, 0.82), (2.96, 1.2), (3.1, 1.43), (3.5, 1.56), (4.05, 1.57), (4.6, 1.38), (5.1, 1.08), (5.55, 0.7), (5.86, 0.36), (6.0, 0.0)]


def lin(h):
    return Vector((v / 255 / 12.92) if v / 255 <= 0.04045 else (((v / 255 + 0.055) / 1.055) ** 2.4) for v in ((h >> 16) & 255, (h >> 8) & 255, h & 255))


SKIN, DARK, BELLY, LIGHT = lin(0xc2477f), lin(0x80235c), lin(0xf3a2b6), lin(0xdb6398)


def skin(v):
    """đáy sẫm, đỉnh sáng; mặt trước phần dưới ngả bụng hồng nhạt"""
    r = hypot(v.x, v.y) or 1
    h = min(1, max(0, v.z / 6))
    c = DARK.lerp(SKIN, min(1, h * 3.2)).lerp(LIGHT, max(0, (h - 0.55) * 2))
    front = max(0, -v.y / r)
    return c.lerp(BELLY, min(1, front ** 3 * max(0, min(1, (2.3 - v.z) / 0.8))))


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
        col.data[i].color = (*color(v.co), 1)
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


def lathe(name, profile, seg, color, out):
    rows = [[Vector((r * cos(2 * pi * j / seg), r * sin(2 * pi * j / seg), z)) for j in range(seg)] for z, r in profile]
    verts, faces = grid(rows)
    return mesh(name, verts, faces, color, out)


def radius(profile, z):
    for (z0, r0), (z1, r1) in zip(profile, profile[1:]):
        if z0 <= z <= z1 and z1 > z0:
            return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return profile[-1][1]


def on(profile, z, a, push=0.0):
    """điểm trên mặt tròn xoay; a = 0 là chính diện (-Y), dương sang +X"""
    r = radius(profile, z) + push
    return Vector((r * sin(a), -r * cos(a), z))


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


def spot(z, a, size, tone):
    """đốm: chỏm dẹt áp lên áo mực"""
    c = on(MANTLE[1:], z, a)
    n = (on(MANTLE[1:], z, a, 1) - c).normalized()
    slope = (radius(MANTLE[1:], z + 0.1) - radius(MANTLE[1:], z - 0.1)) / 0.2
    n = Vector((n.x, n.y, -slope)).normalized()
    u = n.orthogonal().normalized()
    w = n.cross(u)
    seg = 8
    verts = [c + (u * cos(2 * pi * j / seg) + w * sin(2 * pi * j / seg)) * size * k + n * lift for k, lift in ((1.0, -0.012), (0.66, 0.045)) for j in range(seg)] + [c + n * 0.062]
    faces = [(j, (j + 1) % seg, (j + 1) % seg + seg, j + seg) for j in range(seg)] + [(j + seg, (j + 1) % seg + seg, 2 * seg) for j in range(seg)]
    return mesh('dom', verts, faces, lambda v: tone, lambda m: n)


def fin(sx):
    """vây lá lượn sóng ở đỉnh áo: hai mặt chung mép, dày ở gốc"""
    out = []
    nu, nv = 12, 6
    for face in (-1, 1):
        rows = []
        for i in range(nu + 1):
            u = i / nu
            z = 3.85 + u * 2.05
            root = radius(MANTLE[1:], min(z, 5.9)) - 0.12
            width = 1.3 * sin(pi * u ** 0.85) ** 0.8 if 0 < u < 1 else 0.0
            row = []
            for j in range(nv + 1):
                v = j / nv
                wave = sin(u * 9.5) * 0.16 * v * v
                row.append(Vector((sx * (root + width * v), wave + face * 0.13 * (1 - v ** 1.6) * sin(pi * min(0.96, max(0.04, u))), z + 0.12 * v)))
            rows.append(row)
        verts, faces = grid(rows, False)
        out.append(mesh('vay', verts, faces, lambda v: skin(v).lerp(BELLY, min(0.75, max(0, (abs(v.x) - 1.3) * 0.7))), lambda m, f=face: Vector((0, f, 0))))
    return out


def eyes():
    out = []
    z = 2.27
    for s in (-1, 1):
        a = s * 0.5
        c = on(HEAD, z, a, -0.12)
        n = Vector((sin(a), -cos(a), 0))
        side = Vector((cos(a), sin(a), 0))
        up = Vector((0, 0, 1))

        def blob(name, center, rx, ry, rz, hexa, seg=20, rings=10):
            rows = []
            for i in range(rings + 1):
                t = pi * i / rings  # từ đỉnh ngoài cùng (theo n) ra sau
                rows.append([center + n * cos(t) * ry + (side * cos(2 * pi * j / seg) * rx + up * sin(2 * pi * j / seg) * rz) * max(sin(t), 0.002) for j in range(seg)])
            verts, faces = grid(rows[: rings // 2 + 3])
            col = lin(hexa)
            return mesh(name, verts, faces, lambda v: col, lambda m: m - center)

        out.append(blob('long', c, 0.53, 0.3, 0.48, 0xffcf1f))
        pupil = c + n * 0.2 - side * s * 0.05 - up * 0.04
        out.append(blob('dongTu', pupil, 0.135, 0.13, 0.33, 0x1c0712, 12, 8))
        out.append(blob('dom', pupil + n * 0.11 + up * 0.11 + side * 0.07, 0.065, 0.03, 0.075, 0xffffff, 8, 6))
    return out


def build():
    body = [
        lathe('dau', HEAD, 32, skin, lambda m: Vector((m.x, m.y, 0))),
        lathe('ao', MANTLE, 32, skin, lambda m: Vector((m.x, m.y, -3 if m.z < 3.05 else 0.5))),
        *fin(-1), *fin(1),
    ]
    # đốm: rải tay, lệch nhau cho tự nhiên
    for z, a, size in ((4.2, 0.35, 0.27), (4.75, -0.2, 0.2), (3.55, -0.6, 0.2), (5.25, 0.55, 0.15), (3.75, 0.85, 0.13), (4.45, -0.95, 0.24), (3.55, 0.05, 0.12),
                       (4.9, 1.45, 0.22), (3.65, 1.75, 0.2), (4.35, 2.35, 0.3), (5.2, -2.2, 0.2), (3.75, -2.6, 0.25), (4.6, -1.75, 0.15), (5.35, 2.9, 0.16), (3.55, 2.9, 0.18), (5.3, -0.75, 0.11)):
        body.append(spot(z, a, size, DARK.lerp(SKIN, 0.15)))
    for s in (-1, 1):
        # mí trên dày xếch xuống phía giữa, mí dưới mỏng
        brow = [on(HEAD, 2.82 + 0.38 * t - 0.14 * t * t, s * (0.06 + 0.92 * t), 0.14 + 0.1 * sin(pi * t)) for t in (i / 8 for i in range(9))]
        body.append(tube('mi', brow, [0.1, 0.17, 0.22, 0.23, 0.22, 0.2, 0.17, 0.13, 0.07], lambda v: DARK))
        low = [on(HEAD, 1.9 - 0.11 * sin(pi * t), s * (0.1 + 0.82 * t), 0.09) for t in (i / 6 for i in range(7))]
        body.append(tube('miDuoi', low, [0.04, 0.09, 0.11, 0.12, 0.11, 0.09, 0.04], lambda v: SKIN.lerp(DARK, 0.45), seg=6))
    # miệng: môi vòng quanh lòng tối, hai mỏ sừng
    mid = on(HEAD, 1.34, 0, 0.04)
    ring = [mid + Vector((cos(2 * pi * i / 16) * 0.4, sin(pi * 0 + 2 * pi * i / 16) ** 2 * 0.05, sin(2 * pi * i / 16) * 0.27)) for i in range(17)]
    body.append(tube('moi', ring, [0.11] * 17, lambda v: LIGHT.lerp(BELLY, 0.5), seg=8))
    hole = [mid + Vector((cos(2 * pi * i / 16) * 0.38, 0.0, sin(2 * pi * i / 16) * 0.25)) for i in range(16)]
    body.append(mesh('long', hole + [mid + Vector((0, 0.04, 0))], [(i, (i + 1) % 16, 16) for i in range(16)], lambda v: lin(0x2a0618), lambda m: Vector((0, -1, 0))))
    for s in (1, -1):
        beak = [mid + Vector((0, 0.02, s * 0.22)), mid + Vector((0, -0.08, s * 0.13)), mid + Vector((0, -0.1, s * 0.02))]
        body.append(tube('mo', beak, [0.14, 0.08, 0.006], lambda v: lin(0xf2d9a0), seg=6))
    return {'giantSquid': body, 'giantSquidEyes': eyes()}
