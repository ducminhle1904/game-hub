"""Đồ nghề chung cho model tự dựng: khối bo mép, khối tiện, ống, tô màu theo độ cao. Z lên, mặt trước -Y."""
import bpy
import math
from mathutils import Euler, Vector


def lin(hex_):
    """Mã sRGB -> tuyến tính (thuộc tính `Col` cần giá trị tuyến tính)."""
    c = [((hex_ >> s) & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def mesh(verts, faces, color, bevel=0.0, seg=1, angle=45, shade=(0.8, 1.12)):
    """Dựng một object. color: mã sRGB, bộ 3 tuyến tính, hoặc hàm(chỉ số mặt, tâm mặt) trả một trong hai.
    shade: độ sáng ở đáy và ở đỉnh object (đáy sẫm hơn cho có khối)."""
    me = bpy.data.meshes.new('m')
    me.from_pydata([tuple(v) for v in verts], [], faces)
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    zs = [v[2] for v in verts]
    low, span = min(zs), max(max(zs) - min(zs), 1e-6)
    for p in me.polygons:
        c = color(p.index, p.center) if callable(color) else color
        if isinstance(c, int):
            c = lin(c)
        for l in p.loop_indices:
            t = (me.vertices[me.loops[l].vertex_index].co.z - low) / span
            k = shade[0] + (shade[1] - shade[0]) * t
            col.data[l].color = (*[min(1.0, x * k) for x in c], 1)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(180 if bevel else angle))
    o = bpy.data.objects.new('o', me)
    bpy.context.collection.objects.link(o)
    if bevel:
        m = o.modifiers.new('b', 'BEVEL')
        m.width, m.segments, m.limit_method, m.angle_limit, m.use_clamp_overlap = bevel, seg, 'ANGLE', math.radians(35), True
        # mặt lớn giữ phẳng, chỉ mép bo đổi sáng
        w = o.modifiers.new('w', 'WEIGHTED_NORMAL')
        w.keep_sharp, w.weight = True, 80
    return o


def move(pts, at, rot=(0, 0, 0)):
    r = Euler(rot, 'XYZ').to_matrix()
    return [r @ Vector(p) + Vector(at) for p in pts]


BOX = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]


def box(size, at, color, rot=(0, 0, 0), bevel=0.0, **kw):
    x, y, z = [s / 2 for s in size]
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    return mesh(move(v, at, rot), BOX, color, bevel=bevel, **kw)


def lathe(rings, n, color, at=(0, 0, 0), top=True, bottom=False, phase=0.0, bumps=None, **kw):
    """Khối tiện quanh trục Z: rings = [(bán kính, z)] từ dưới lên. bumps(i, j) nhân vào bán kính."""
    v = []
    for j, (r, z) in enumerate(rings):
        for i in range(n):
            a = 2 * math.pi * (i + phase) / n
            k = bumps(i, j) if bumps else 1
            v.append((at[0] + r * k * math.cos(a), at[1] + r * k * math.sin(a), at[2] + z))
    f = []
    for j in range(len(rings) - 1):
        a, b = j * n, (j + 1) * n
        f += [(a + i, a + (i + 1) % n, b + (i + 1) % n, b + i) for i in range(n)]
    if top:
        f.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    if bottom:
        f.append(tuple(reversed(range(n))))
    return mesh(v, f, color, **kw)


def tube(path, radius, n, color, closed=False, cap=True, angle=80, **kw):
    """Ống đi theo đường gấp khúc (dây thừng, lan can, quai)."""
    P = [Vector(p) for p in path]
    v = []
    for j, p in enumerate(P):
        prev = P[j - 1] if j or closed else p
        nxt = P[(j + 1) % len(P)] if closed or j + 1 < len(P) else p
        d = (nxt - prev).normalized()
        side = d.orthogonal().normalized() if abs(d.z) > 0.95 else d.cross(Vector((0, 0, 1))).normalized()
        up = side.cross(d)
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            v.append(p + (side * math.cos(a) + up * math.sin(a)) * radius)
    f = []
    for j in range(len(P) if closed else len(P) - 1):
        a, b = j * n, ((j + 1) % len(P)) * n
        f += [(a + i, b + i, b + (i + 1) % n, a + (i + 1) % n) for i in range(n)]
    if cap and not closed:
        f += [tuple(range(n)), tuple(reversed(range((len(P) - 1) * n, len(P) * n)))]
    return mesh(v, f, color, angle=angle, **kw)


def circle(r, z, n, at=(0, 0)):
    return [(at[0] + r * math.cos(2 * math.pi * i / n), at[1] + r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
