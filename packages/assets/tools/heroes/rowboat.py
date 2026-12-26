"""Thuyền chèo của người chơi, kiểu Pirate Kit: ván xếp lớp cong, mép mạn dày, sống mũi, sườn trong, ghế, cọc chèo.

Viết theo toạ độ game (x ngang, y lên, z về mũi); P() đổi sang Blender. Kích thước và các mốc (sàn 0,4, mạn ~0,74,
ghế, cọc chèo) khớp với boatview.ts: tầm nhìn người lái đã cân theo chúng, đừng đổi một mình ở đây.
"""
import bpy
from math import cos, sin, pi
from mathutils import Vector

FLOOR, THICK = 0.4, 0.085
# z, nửa rộng mạn, cao mạn, cao đáy
STATIONS = [(-2.04, 0.80, 0.80, 0.30), (-1.75, 0.91, 0.775, 0.17), (-1.3, 1.00, 0.755, 0.04), (-0.75, 1.04, 0.74, 0.0),
            (-0.15, 1.045, 0.735, 0.0), (0.45, 1.00, 0.74, 0.0), (0.95, 0.85, 0.755, 0.02), (1.4, 0.63, 0.78, 0.08),
            (1.75, 0.39, 0.815, 0.19), (2.02, 0.09, 0.855, 0.34), (2.07, 0.0, 0.866, 0.42)]


def lin(h, k=1.0):
    return tuple(min(1, ((v / 255 / 12.92) if v / 255 <= 0.04045 else (((v / 255 + 0.055) / 1.055) ** 2.4)) * k) for v in ((h >> 16) & 255, (h >> 8) & 255, h & 255))


def P(x, y, z):
    return Vector((x, -z, y))


def mesh(name, verts, faces, color, out=None, sharp=45):
    """verts theo Blender. out(tâm mặt) -> hướng mặt ngoài, để khỏi phải canh chiều quấn bằng tay."""
    if out:
        fixed = []
        for f in faces:
            a, b, c = (verts[i] for i in f[:3])
            n = (b - a).cross(c - a)
            if len(f) > 3:
                n += (verts[f[2]] - a).cross(verts[f[3]] - a)
            mid = sum((verts[i] for i in f), Vector()) / len(f)
            fixed.append(f if n.dot(out(mid)) >= 0 else f[::-1])
        faces = fixed
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=sharp * pi / 180)
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for poly in me.polygons:
        for l in poly.loop_indices:
            v = me.vertices[me.loops[l].vertex_index].co
            col.data[l].color = (*color(v, poly), 1)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def grid(rows, close=False):
    """rows: danh sách hàng điểm bằng nhau -> (verts, faces); close = nối vòng trong mỗi hàng."""
    n, verts, faces = len(rows[0]), [p for r in rows for p in r], []
    for i in range(len(rows) - 1):
        for j in range(n if close else n - 1):
            a, b = i * n + j, i * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    return verts, faces


def section(s, t):
    """điểm mặt ngoài vỏ: t = 0 sống đáy, 1 mép mạn"""
    z, w, h, k = s
    return (w * (1 - (1 - t) ** 2.3), k + (h - k) * t ** 1.9, z)


def inner_x(s, y):
    """nửa rộng lòng thuyền ở độ cao y"""
    z, w, h, k = s
    t = min(1, max(0, (y - k) / (h - k))) ** (1 / 1.9)
    return max(0.0, section(s, t)[0] - THICK * min(1, w / 0.5))


def sweep(name, path, rw, rh, color, seg=8):
    """ống tiết diện bầu dục đi theo path (điểm game), bịt hai đầu"""
    pts, rows = [P(*p) for p in path], []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = t.cross(Vector((0, 0, 1)))
        side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
        up = side.cross(t)
        rows.append([p + side * cos(a) * rw + up * sin(a) * rh for a in (2 * pi * (j + 0.5) / seg for j in range(seg))])
    verts, faces = grid(rows, True)
    faces += [tuple(range(seg))[::-1], tuple(range((len(rows) - 1) * seg, len(rows) * seg))]
    centers = pts
    return mesh(name, verts, faces, color, lambda m: m - min(centers, key=lambda c: (c - m).length) if len(centers) > 1 else m, sharp=55)


def knob(name, x, y, z, rx, ry, rz, hexa):
    """khối đầu bo tròn che chỗ nối của mép mạn"""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=1, location=P(x, y, z))
    o = bpy.context.object
    o.name = name
    o.scale = (rx, rz, ry)
    col = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for l in col.data:
        l.color = (*lin(hexa), 1)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    return o


def box(name, x, y, z, w, h, d, hexa, r=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=P(x, y, z))
    o = bpy.context.object
    o.name = name
    o.scale = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    me = o.data
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for l in col.data:
        l.color = (*lin(hexa), 1)
    m = o.modifiers.new('bo', 'BEVEL')
    m.width, m.segments, m.harden_normals = r or min(w, h, d) * 0.42, 2, True
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o


def build():
    out = []
    strakes = [0, 0.34, 0.57, 0.79, 1.0]
    for sx in (-1, 1):
        # ván xếp lớp: mép dưới mỗi tấm chìa ra, đè lên tấm dưới
        for k in range(4):
            a, b = strakes[k], strakes[k + 1]
            tone = lin(0x512a1e if k == 0 else (0x75402a if k % 2 else 0x663522))
            rows = []
            for s in STATIONS:
                lip = 0.032 * min(1, s[1] / 0.4) if k else 0
                row = []
                for t, push in ((a, 0), (a, lip), ((a + b) / 2, lip * 0.6), (b, 0)):
                    x, y, z = section(s, t)
                    row.append(P(sx * (x + push), y - (0.012 if push else 0), z))
                rows.append(row)
            verts, faces = grid(rows)
            hint = lambda m, sx=sx: Vector((sx, 0, -0.7))
            out.append(mesh('van', verts, faces, lambda v, f, c=tone: tuple(q * (0.78 + 0.4 * max(0, v.z)) for q in c), hint, sharp=40))
        # mặt trong
        rows = []
        for s in STATIONS:
            rows.append([P(sx * inner_x(s, y), y, s[0]) for y in (FLOOR - 0.02, (FLOOR + s[2]) / 2, s[2])])
        verts, faces = grid(rows)
        out.append(mesh('trong', verts, faces, lambda v, f: lin(0x5a3224, 0.6 + 0.8 * max(0, v.z - 0.3)), lambda m, sx=sx: Vector((-sx, 0, 0.2))))
        # mép mạn dày bo tròn
        path = [(sx * (s[1] - 0.045), s[2], s[0]) for s in STATIONS[:-2]] + [(sx * 0.045, 0.856, 2.01)]
        out.append(sweep('man', path, 0.085, 0.052, lambda v, f: lin(0xa8744a)))
        # sườn trong
        for z in (-1.45, -0.42, 0.42, 1.28):
            i = next(i for i in range(len(STATIONS) - 1) if STATIONS[i + 1][0] >= z)
            u = (z - STATIONS[i][0]) / (STATIONS[i + 1][0] - STATIONS[i][0])
            s = tuple(STATIONS[i][j] * (1 - u) + STATIONS[i + 1][j] * u for j in range(4))
            path = [(sx * (inner_x(s, y) - 0.012), y, z) for y in (FLOOR - 0.02, (FLOOR + s[2]) / 2, s[2] - 0.02)]
            out.append(sweep('suon', path, 0.03, 0.045, lambda v, f: lin(0x84512f), seg=6))
        # cọc chèo: đế gỗ và hai chạc sắt
        out.append(box('deCheo', sx * 0.985, 0.775, -0.15, 0.13, 0.05, 0.22, 0x80502f))
        for dz in (-0.055, 0.055):
            out.append(sweep('coc', [(sx * 0.98, 0.77, -0.15 + dz), (sx * 0.98, 0.855, -0.15 + dz * 1.15)], 0.019, 0.019, lambda v, f: lin(0x454a55), seg=6))
    # sàn kín: năm tấm ván dọc
    for j in range(5):
        a, b = -1 + j * 0.4, -0.6 + j * 0.4
        rows = [[P((inner_x(s, FLOOR) + 0.012) * u, FLOOR, s[0]) for u in (a, b)] for s in STATIONS]
        verts, faces = grid(rows)
        tone = lin(0x80573a if j % 2 else 0x6e4930)
        out.append(mesh('san', verts, faces, lambda v, f, c=tone: c, lambda m: Vector((0, 0, 1))))
    for j in range(1, 5):  # khe ván
        u = -1 + j * 0.4
        rows = [[P((inner_x(s, FLOOR)) * u + d, FLOOR + 0.002, s[0]) for d in (-0.008, 0.008)] for s in STATIONS[:-1]]
        verts, faces = grid(rows)
        out.append(mesh('khe', verts, faces, lambda v, f: lin(0x4a2a17), lambda m: Vector((0, 0, 1))))
    # vách lái: ngoài, trong, nẹp trên
    s = STATIONS[0]
    ts = [0, 0.34, 0.57, 0.79, 1.0]
    for z, face, tone in ((s[0], -1, 0x5e3020), (s[0] + 0.07, 1, 0x68402b)):
        rows = [[P(q * section(s, t)[0], section(s, t)[1], z) for q in (-1, 0, 1)] for t in ts]
        verts, faces = grid(rows)
        out.append(mesh('lai', verts, faces, lambda v, f, c=tone: lin(c, 0.8 + 0.35 * v.z), lambda m, d=face: Vector((0, -d, 0))))
    out.append(sweep('nepLai', [(x * 0.76, 0.805 + 0.025 * (1 - x * x), s[0] + 0.035) for x in (-1, -0.5, 0, 0.5, 1)], 0.075, 0.05, lambda v, f: lin(0xa8744a)))
    # sống mũi cong vươn lên và sống đáy
    stem = [(0, 0.02, 1.0), (0, 0.11, 1.45), (0, 0.24, 1.82), (0, 0.42, 2.03), (0, 0.66, 2.07), (0, 0.87, 2.055)]
    out.append(sweep('songMui', stem, 0.05, 0.05, lambda v, f: lin(0x996840)))
    out.append(sweep('songDay', [(0, 0.3, -2.04), (0, 0.04, -1.3), (0, 0.015, -0.4), (0, 0.02, 1.0)], 0.045, 0.035, lambda v, f: lin(0x5c2f1a), seg=6))
    # ghế: hai ván ngang đúng chỗ cũ, sàn mũi nhỏ
    for z, w, d in ((-0.75, 1.93, 0.34), (0.85, 1.6, 0.3)):
        out.append(box('ghe', 0, 0.6, z, w, 0.075, d, 0xb08155))
    rows = [[P(u * inner_x(s, 0.73), 0.73, s[0]) for u in (-1, 0, 1)] for s in STATIONS[-4:]]
    verts, faces = grid(rows)
    out.append(mesh('boong', verts, faces, lambda v, f: lin(0x8e603c), lambda m: Vector((0, 0, 1))))
    out.append(box('thanhBoong', 0, 0.715, 1.4, 1.08, 0.055, 0.09, 0xa8744a))
    # chóp mũi và hai góc vách lái
    out.append(knob('dauMui', 0, 0.866, 2.015, 0.14, 0.075, 0.095, 0xa8744a))
    for sx in (-1, 1):
        out.append(knob('gocLai', sx * 0.755, 0.805, -2.015, 0.095, 0.062, 0.085, 0xa8744a))
    return {'rowboat': out}
