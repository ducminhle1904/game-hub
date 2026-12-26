"""Cua Dung Nham (trùm Đảo Hỏa Sơn): mai là gò núi lửa màu than ấm, thân đỏ cam, hai càng to lệch nhau.

Mét, Z lên, mặt nhìn -Y. crab: thân + mai, gốc ở đáy bụng. crabLava: khe nứt và miệng núi lửa (game vẽ tự sáng), cùng gốc.
crabClaw: bàn càng + ngón dưới, gốc ở cổ tay; crabPincer: ngón trên, gốc ở khớp mở (HINGE, khớp với view-crab.ts).
crabLimb: một đốt chân/tay dài 1 theo -Y, game co giãn. crabEye: một con mắt, gốc ở tâm.
"""
import bpy
import bmesh
from math import cos, sin, pi
from mathutils import Vector


def lin(h):
    return Vector((v / 255 / 12.92) if v / 255 <= 0.04045 else (((v / 255 + 0.055) / 1.055) ** 2.4) for v in ((h >> 16) & 255, (h >> 8) & 255, h & 255))


RED, DEEP, ORANGE, BELLY = lin(0xe4532a), lin(0x9c2a1c), lin(0xf77a34), lin(0xffc083)
COAL, ASH = lin(0x4b3130), lin(0x7d5148)
RX, RY = 3.5, 2.35


def clamp(x):
    return max(0.0, min(1.0, x))


def mesh(name, verts, faces, color, closed=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if closed:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=80 * pi / 180)
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(me.vertices):
        col.data[i].color = (*color(v.co), 1)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def smooth(pts, radii, sub):
    """đường cong Catmull-Rom qua các điểm mốc, mỗi đoạn chia `sub`; bán kính nội suy theo"""
    if sub < 2:
        return pts, radii
    P, R = [], []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        for k in range(sub):
            t = k / sub
            P.append((b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - c * 3 + d - a) * t * t * t) * 0.5)
            R.append(radii[i] + (radii[i + 1] - radii[i]) * t)
    return P + [pts[-1]], R + [radii[-1]]


def tube(path, radii, color, seg=8, sub=3, cap=1.0, domes=2):
    """ống đặc, hai đầu là chỏm tròn cao cap * bán kính"""
    path, radii = smooth([Vector(p) for p in path], radii, sub)
    n = len(path)
    rings = []  # (tâm, hướng, bán kính)
    for i, p in enumerate(path):
        rings.append((p, (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized(), radii[i]))
    for end, at in ((-1, 0), (1, n - 1)):
        p, t, r = rings[0 if end < 0 else -1]
        for k in range(1, domes + 1):
            a = k / (domes + 1) * pi / 2
            ring = (path[at] + t * end * sin(a) * r * cap, t, r * cos(a))
            rings.insert(0, ring) if end < 0 else rings.append(ring)
    rows = []
    for p, t, r in rings:
        side = t.cross(Vector((0, 0, 1)))
        side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
        up = side.cross(t)
        rows.append([p + (side * cos(a) + up * sin(a)) * r for a in (2 * pi * j / seg for j in range(seg))])
    m = len(rows)
    tips = [path[0] - rings[domes][1] * radii[0] * cap, path[-1] + rings[-domes - 1][1] * radii[-1] * cap]
    verts = [v for r in rows for v in r] + tips
    faces = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(m - 1) for j in range(seg)]
    faces += [((j + 1) % seg, j, m * seg) for j in range(seg)] + [((m - 1) * seg + j, (m - 1) * seg + (j + 1) % seg, m * seg + 1) for j in range(seg)]
    return mesh('ong', verts, faces, color)


def ball(c, r, color, seg=16, rings=10):
    c = Vector(c)
    rows = [[c + Vector((r[0] * sin(pi * i / rings) * cos(2 * pi * j / seg), r[1] * sin(pi * i / rings) * sin(2 * pi * j / seg), -r[2] * cos(pi * i / rings))) for j in range(seg)] for i in range(1, rings)]
    verts = [v for row in rows for v in row] + [c - Vector((0, 0, r[2])), c + Vector((0, 0, r[2]))]
    m = len(rows)
    faces = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(m - 1) for j in range(seg)]
    faces += [((j + 1) % seg, j, m * seg) for j in range(seg)] + [((m - 1) * seg + j, (m - 1) * seg + (j + 1) % seg, m * seg + 1) for j in range(seg)]
    return mesh('cau', verts, faces, color)


def solid(h):
    return lambda v: h


# mai: (bán kính chuẩn hoá, cao) từ đáy bụng lên miệng núi lửa rồi lõm vào lòng
PROFILE = [(0.36, -0.12), (0.7, 0.04), (0.9, 0.36), (1.0, 0.8), (0.985, 1.12), (0.92, 1.42), (0.8, 1.75), (0.66, 2.05), (0.52, 2.32), (0.42, 2.62),
           (0.355, 2.95), (0.33, 3.22), (0.28, 3.34), (0.215, 3.22), (0.18, 2.98), (0.09, 2.88)]


def curve():
    """PROFILE làm mượt: (bán kính, cao, chỉ số mốc) — chia đôi mọi đoạn, miệng núi chia bốn"""
    pts = [Vector((r, z, 0)) for r, z in PROFILE]
    out = []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        n = 2 if 3 <= i <= 13 and i not in (4, 6) else 1
        for k in range(n):
            t = k / n
            v = (b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - c * 3 + d - a) * t * t * t) * 0.5
            out.append((v.x, v.y, i + t))
    return out + [(*PROFILE[-1], len(PROFILE) - 1)]


CURVE = curve()
OUTER = [(r, z) for r, z, k in CURVE if k <= 12]


def surf(a, z, push=0.0):
    """điểm trên mai; a = 0 là chính diện"""
    r = OUTER[-1][0]
    for (r0, z0), (r1, z1) in zip(OUTER, OUTER[1:]):
        if z0 <= z <= z1:
            r = r0 + (r1 - r0) * (z - z0) / (z1 - z0)
            break
    return Vector(((RX * r + push) * sin(a), -(RY * r + push) * cos(a), z + push * 0.5))


def shellColor(v):
    a = v.x / RX, v.y / RY
    rad = (a[0] ** 2 + a[1] ** 2) ** 0.5
    ang = sin(v.x * 2.3 + v.y * 1.1) * 0.5 + sin(v.y * 3.1 - v.x * 1.7) * 0.5
    edge = 1.34 + 0.14 * ang + 0.3 * max(0, -v.y / RY) * (1 - min(1, abs(v.x) / 2.2))  # mặt: mảng đỏ cao lên
    body = DEEP.lerp(RED, clamp(v.z / 0.7)).lerp(ORANGE, clamp((v.z - 0.8) / 0.7))
    body = body.lerp(BELLY, clamp(-v.y / RY * 2 - 0.6) * clamp((1.15 - v.z) / 0.4))
    dark = COAL.lerp(ASH, clamp((v.z - 1.5) / 1.6))
    if v.z > 3.0 and rad < 0.34:
        dark = ASH.lerp(COAL, clamp((0.28 - rad) / 0.08))
    return body.lerp(dark, clamp((v.z - edge) / 0.14 + 0.5))


def shell():
    seg = 48
    rows = []
    for r, z, k in CURVE:
        row = []
        for j in range(seg):
            a = 2 * pi * j / seg
            lump = 1 + (0.025 * sin(a * 9 + k) + 0.02 * sin(a * 5 - k * 2)) * max(0, min(1, k - 3, 10 - k))
            zz = z + (0.09 * sin(a * 5 + 1) + 0.05 * sin(a * 9)) * max(0, min(1, k - 9, 13 - k))  # miệng núi nhấp nhô
            row.append(Vector((RX * r * lump * sin(a), -RY * r * lump * cos(a), zz)))
        rows.append(row)
    n = len(rows)
    verts = [v for row in rows for v in row] + [Vector((0, 0, -0.16)), Vector((0, 0, 2.86))]
    faces = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(n - 1) for j in range(seg)]
    faces += [((j + 1) % seg, j, n * seg) for j in range(seg)] + [((n - 1) * seg + j, (n - 1) * seg + (j + 1) % seg, n * seg + 1) for j in range(seg)]
    return mesh('mai', verts, faces, shellColor)


EYE = (0.95, -2.55, 2.3)


def build():
    body = [shell()]
    # gờ đá tròn quanh mép mai, thay cho gai
    for a, z, s in ((1.15, 1.45, 0.42), (-1.15, 1.45, 0.42), (1.75, 1.5, 0.5), (-1.75, 1.5, 0.5), (2.45, 1.55, 0.46), (-2.45, 1.55, 0.46), (3.14, 1.6, 0.4), (0.85, 2.05, 0.26), (-0.95, 2.2, 0.3)):
        body.append(ball(surf(a, z, -0.08), (s, s, s * 0.72), lambda v: COAL.lerp(ASH, clamp((v.z - 1.2) / 1.0)), *((12, 8) if abs(a) < 2 else (8, 6))))
    for s in (-1, 1):
        e = Vector((s * EYE[0], EYE[1], EYE[2]))
        root = surf(s * 0.36, 1.3, -0.15)
        body.append(tube([root, root.lerp(e, 0.5) + Vector((0, -0.1, 0.02)), e + Vector((0, 0.28, -0.18))], [0.36, 0.25, 0.32], lambda v: RED.lerp(ORANGE, clamp(v.z - 1.4)), 10, sub=2, domes=1))
        # lông mày cau: xếch xuống phía giữa
        brow = [e + Vector((s * x, y, z)) for x, y, z in ((-0.5, -0.34, 0.26), (-0.18, -0.48, 0.42), (0.2, -0.42, 0.6), (0.55, -0.16, 0.66))]
        body.append(tube(brow, [0.12, 0.18, 0.2, 0.13], solid(lin(0x3a1c1c)), 12, sub=3))
    # miệng cười nhếch và hai răng tròn
    mouth = [surf(t * 0.42, 0.78 - 0.24 * (1 - t * t) + 0.06 * t, 0.02) for t in (i / 4 - 1 for i in range(9))]
    body.append(tube(mouth, [0.06, 0.09, 0.12, 0.14, 0.15, 0.14, 0.12, 0.09, 0.06], solid(lin(0x4a1012)), 8, sub=2, domes=1))
    for a in (-0.17, 0.17):
        body.append(ball(surf(a, 0.55, 0.11), (0.14, 0.1, 0.17), solid(lin(0xfff0d4)), 10, 7))

    lava = []
    core, rim = lin(0xffe04a), lin(0xff5a0c)

    def crack(pts, w):
        """khe nứt: dải ba hàng đỉnh áp lên mai, giữa vàng mép cam"""
        fine = []
        for (a0, z0), (a1, z1) in zip(pts, pts[1:]):
            fine += [(a0 + (a1 - a0) * t / 3, z0 + (z1 - z0) * t / 3) for t in range(3)]
        fine.append(pts[-1])
        verts, tone = [], {}
        for i, (a, z) in enumerate(fine):
            p, q = fine[max(i - 1, 0)], fine[min(i + 1, len(fine) - 1)]
            da, dz = (q[0] - p[0]) * 2.6, q[1] - p[1]
            ln = (da * da + dz * dz) ** 0.5 or 1
            k = w * (1 - 0.8 * i / (len(fine) - 1))
            na, nz = -dz / ln * k / 2.6, da / ln * k
            for side, lift, c in ((-1, 0.035, rim), (0, 0.12, core), (1, 0.035, rim)):
                v = surf(a + side * na, z + side * nz, lift)
                tone[tuple(round(x, 4) for x in v)] = c
                verts.append(v)
        faces = []
        for i in range(len(fine) - 1):
            for j in range(2):
                a = i * 3 + j
                f = (a, a + 1, a + 4, a + 3)
                n = (verts[f[1]] - verts[f[0]]).cross(verts[f[3]] - verts[f[0]])
                m = verts[f[0]]
                faces.append(f if n.dot(Vector((m.x, m.y, 0.6))) > 0 else f[::-1])
        lava.append(mesh('khe', verts, faces, lambda v: tone.get(tuple(round(x, 4) for x in v), rim), False))

    top = 3.25
    # từ miệng núi chảy xuống; mặt trước dày hơn vì người chơi nhìn từ đó
    crack([(0.05, top), (-0.04, 2.85), (0.09, 2.5), (-0.03, 2.15), (0.04, 1.8)], 0.2)
    crack([(-0.6, top), (-0.5, 2.8), (-0.72, 2.45), (-0.58, 2.1), (-0.82, 1.75), (-0.74, 1.45)], 0.19)
    crack([(0.72, top), (0.58, 2.75), (0.76, 2.4), (0.62, 2.0), (0.84, 1.65), (0.8, 1.4)], 0.18)
    crack([(-1.45, top), (-1.3, 2.7), (-1.52, 2.3), (-1.36, 1.9), (-1.5, 1.55)], 0.17)
    crack([(1.5, top), (1.66, 2.7), (1.44, 2.35), (1.6, 1.95), (1.42, 1.55)], 0.17)
    for a in (2.4, -2.5, 3.14):
        crack([(a, top), (a + 0.14, 2.6), (a - 0.05, 2.0), (a + 0.1, 1.6)], 0.16)
    crack([(-0.58, 2.1), (-0.34, 1.95), (-0.26, 1.7)], 0.11)
    crack([(0.62, 2.0), (0.4, 1.82), (0.36, 1.6)], 0.11)
    crack([(-0.72, 2.45), (-1.02, 2.2), (-1.12, 1.9)], 0.11)
    crack([(0.76, 2.4), (1.08, 2.2), (1.15, 1.95)], 0.11)
    # viền miệng và hồ dung nham
    seg = 32
    lip = [Vector((RX * 0.27 * sin(a), -RY * 0.27 * cos(a), 3.36 + 0.09 * sin(a * 5 + 1) + 0.05 * sin(a * 9))) for a in (2 * pi * i / seg for i in range(seg))]
    lava.append(tube(lip + [lip[0]], [0.09] * (seg + 1), solid(lin(0xff7a12)), 6, sub=1, domes=0))
    pool = [Vector((RX * 0.225 * sin(a), -RY * 0.225 * cos(a), 3.2)) for a in (2 * pi * i / seg for i in range(seg))]
    lava.append(mesh('ho', pool + [Vector((0, 0, 3.34))], [(i, (i + 1) % seg, seg) for i in range(seg)], lambda v: core if v.z > 3.3 else rim, False))

    # càng: cổ tay ở gốc, vươn theo -Y, hai ngón mở theo phương đứng
    shade = lambda v: DEEP.lerp(RED, clamp((v.z + 0.7) / 0.6)).lerp(ORANGE, clamp(v.z / 0.8))
    tip = lin(0xffe2b8)
    claw = [ball((0, -0.75, 0), (0.56, 0.95, 0.74), shade, 22, 14), ball((0, -0.05, -0.02), (0.36, 0.34, 0.38), solid(DEEP), 12, 8)]
    claw.append(tube([(0, -1.0, -0.34), (0, -1.6, -0.46), (0, -2.1, -0.36), (0, -2.4, -0.12)], [0.4, 0.34, 0.24, 0.13],
                     lambda v: shade(v).lerp(tip, clamp((-v.y - 2.05) / 0.3)), 14, sub=3, domes=2))
    for y, z, s in ((-1.55, -0.16, 0.13), (-1.9, -0.16, 0.1)):
        claw.append(ball((0, y, z), (s, s, s), solid(tip), 8, 6))
    for x, y, z, s in ((0.18, -0.45, 0.62, 0.2), (-0.2, -0.85, 0.66, 0.24), (0.14, -1.25, 0.56, 0.17)):
        claw.append(ball((x, y, z), (s, s * 1.15, s * 0.7), solid(COAL.lerp(ASH, 0.6)), 10, 7))
    # ngón trên: gốc ở khớp
    pincer = [tube([(0, 0.05, 0), (0, -0.55, 0.19), (0, -1.05, 0.08), (0, -1.34, -0.2)], [0.33, 0.28, 0.2, 0.12],
                   lambda v: RED.lerp(ORANGE, clamp(v.z * 2 + 0.4)).lerp(tip, clamp((-v.y - 1.05) / 0.3)), 14, sub=3, domes=2)]
    for y, z, s in ((-0.45, -0.1, 0.12), (-0.8, -0.14, 0.095)):
        pincer.append(ball((0, y, z), (s, s, s), solid(tip), 8, 6))

    # một đốt: gốc to, ngọn thon, phình giữa; chỏm thấp vì game kéo dài đốt, chỏm cao sẽ thành gai
    limb = [tube([(0, 0, 0), (0, -0.3, 0), (0, -0.65, 0), (0, -1, 0)], [0.88, 1.0, 0.94, 0.84],
                 lambda v: DEEP.lerp(RED, clamp((v.z + 0.6) / 0.8)).lerp(ORANGE, clamp(v.z)), 10, sub=1, cap=0.2, domes=1)]

    eye = [ball((0, 0, 0), (0.48, 0.48, 0.48), solid(lin(0xffd42a)), 18, 12),
           ball((0, -0.43, -0.02), (0.17, 0.1, 0.27), solid(lin(0x1c0806)), 14, 8),
           ball((0.09, -0.52, 0.1), (0.065, 0.03, 0.08), solid(lin(0xffffff)), 8, 6)]
    return {'crab': body, 'crabLava': lava, 'crabClaw': claw, 'crabPincer': pincer, 'crabLimb': limb, 'crabEye': eye}
