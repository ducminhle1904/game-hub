"""Đồ nghề cho thú bốn chân có xương: ống lượn theo đường sống, sọc là dải mặt riêng nên mép luôn sắc, gắn trọng số vào xương.

Toạ độ viết theo game: x trái, y lên, z tới trước. `solid()` đổi sang Blender (Z lên, mặt trước -Y).
Bộ xương ở <tên>.json: xương -> [cha, x, y, z]; mọi xương nghỉ ở góc 0 nên chỉ cần vị trí.
"""
import json, math, sys
from pathlib import Path
import bpy
from mathutils import Matrix, Vector
sys.path.insert(0, str(Path(__file__).parents[2] / 'heroes'))
from _lib import lin

V = Vector


def skeleton(name):
    return {k: V(v[1:]) for k, v in json.loads((Path(__file__).parent / f'{name}.json').read_text()).items()}


def solid(name, verts, faces, color, bones, glow=0, angle=50, shade=None):
    """Một object. color: mã màu hoặc hàm(chỉ số mặt). bones: hàm(đỉnh) -> {xương: trọng số}, hoặc tên một xương.
    shade: hàm(đỉnh) -> độ sáng nhân vào màu, hoặc bộ ba số nhân từng kênh."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([(v[0], -v[2], v[1]) for v in verts], [], faces)
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        c = lin(color(p.index) if callable(color) else color)
        for l in p.loop_indices:
            k = shade(verts[me.loops[l].vertex_index]) if shade else 1
            col.data[l].color = (*[min(1.0, x * m) for x, m in zip(c, k if isinstance(k, tuple) else (k, k, k))], 1)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(angle))
    o = bpy.data.objects.new(name, me)
    o.name = name
    o['glow'] = glow
    bpy.context.collection.objects.link(o)
    for i, v in enumerate(verts):
        for b, w in ({bones: 1} if isinstance(bones, str) else bones(V(v))).items():
            if w > 1e-3:
                (o.vertex_groups.get(b) or o.vertex_groups.new(name=b)).add([i], w, 'REPLACE')
    return o


def smooth(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def chain(joints, key):
    """Trọng số dọc một chuỗi xương. joints: [(tên, mốc bắt đầu, nửa bề rộng vùng hoà)], key: hàm(đỉnh) -> mốc (tăng dần theo chuỗi)."""
    def f(v):
        x, out, left = key(v), {}, 1.0
        for name, at, soft in reversed(joints[1:]):
            k = smooth(at - soft, at + soft, x) * left
            out[name] = k
            left -= k
        out[joints[0][0]] = left
        return out
    return f


def spline(points, t):
    """Catmull-Rom qua các điểm (bộ số cùng độ dài), t từ 0 tới len - 1."""
    i = min(int(t), len(points) - 2)
    p = [points[max(0, min(len(points) - 1, i + k))] for k in (-1, 0, 1, 2)]
    u = t - i
    return [0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3) for a, b, c, d in zip(*p)]


class Tube:
    """Mặt ống: rings = [(x, y, z, nửa ngang, nửa cao, [nửa cao phía dưới])] từ đuôi tới đầu. ref: hướng của góc 0."""
    def __init__(self, rings, ref=(0, 1, 0)):
        self.rings = [tuple(r) if len(r) == 6 else (*r, r[4]) for r in rings]
        self.ref = V(ref)
        fine = [V(spline(self.rings, i / 16)[:3]) for i in range(16 * (len(rings) - 1) + 1)]
        self.len = [0.0]
        for a, b in zip(fine, fine[1:]):
            self.len.append(self.len[-1] + (b - a).length)

    @property
    def length(self):
        return self.len[-1]

    def t(self, s):
        """độ dài cung -> tham số spline"""
        s = min(self.length, max(0, s))
        i = next((k for k in range(len(self.len) - 1) if self.len[k + 1] >= s), len(self.len) - 2)
        d = self.len[i + 1] - self.len[i]
        return (i + (s - self.len[i]) / d if d else i) / 16

    def at(self, s, a, grow=0.0):
        t = self.t(s)
        x, y, z, w, h, low = spline(self.rings, t)
        e = 0.02
        d = (V(spline(self.rings, min(len(self.rings) - 1, t + e))[:3]) - V(spline(self.rings, max(0, t - e))[:3])).normalized()
        up = (self.ref - d * self.ref.dot(d)).normalized()
        c = math.cos(a)
        return V((x, y, z)) + up.cross(d) * (math.sin(a) * (w + grow)) + up * (c * ((h if c > 0 else low) + grow))


    def stuck(self, s, a, roll=0.0):
        """Chỗ trên mặt ống và ma trận dán một món lên đó: trục z của món hướng ra ngoài, trục y hướng về góc 0 rồi xoay `roll` độ."""
        p, e = self.at(s, a), 0.02
        out = (self.at(s, a + e) - self.at(s, a - e)).cross(self.at(s + e, a) - self.at(s - e, a)).normalized()
        if out.dot(p - V(spline(self.rings, self.t(s))[:3])) < 0:
            out.negate()
        up = (V((0, 1, 0)) - out * out.y).normalized()
        return p, Matrix((up.cross(out), up, out)).transposed() @ Matrix.Rotation(math.radians(roll), 3, 'Z')


def stripe(s, width, at=0.0, span=1.9, lean=0.0, power=0.6, both=True):
    """Một sọc ở độ dài cung `s`: rộng nhất ở góc `at`, thon dần tới hết `span` radian. lean: lệch về trước khi xuống bụng.
    both: đối xứng hai bên (góc lấy trị tuyệt đối)."""
    def half(a):
        a = (a + math.pi) % (2 * math.pi) - math.pi
        q = abs(a) if both else a
        d = (q - at) if both else (q - at + math.pi) % (2 * math.pi) - math.pi
        k = max(0.0, 1 - abs(d) / span) ** power
        return s + lean * abs(a), width / 2 * k
    return half


def striped(name, tube, n, base, stripes, dark, bones, belly=None, extra=(), ends=(True, True), phase=0.0, keep=None, **kw):
    """Ống có sọc. belly: hàm(góc, độ dài cung) -> màu hoặc None. extra: thêm vòng ở các độ dài cung này cho thân cong mềm.
    keep: hàm(góc) -> có dựng dải mặt ở góc đó không."""
    A = [2 * math.pi * (i + phase) / n for i in range(n)]
    L = tube.length
    lines = []  # (mốc, hàm góc -> độ dài cung, dải phía sau vạch này là sọc?)
    for h in stripes:
        lines.append((h(0)[0] - 1e-4, lambda a, h=h: h(a)[0] - h(a)[1], True))
        lines.append((h(0)[0] + 1e-4, lambda a, h=h: h(a)[0] + h(a)[1], False))
    for s in extra:
        lines.append((s, lambda a, s=s: s, None))
    lines.sort(key=lambda q: q[0])
    rows, dark_after = [[0.0] * n], [False]
    for _, f, d in lines:
        row = [min(L, max(p, f(a))) for a, p in zip(A, rows[-1])]
        rows.append(row)
        dark_after.append(dark_after[-1] if d is None else d)
    rows.append([L] * n)
    verts, ids, look = [], [], {}
    for row in rows:
        r = []
        for i, s in enumerate(row):
            p = tube.at(s, A[i])
            k = tuple(round(x, 5) for x in p)
            if k not in look:
                look[k] = len(verts)
                verts.append(p)
            r.append(look[k])
        ids.append(r)
    faces, cols = [], []
    for j in range(len(rows) - 1):
        for i in range(n):
            if keep and not keep(A[i] + math.pi / n):
                continue
            q = [ids[j][i], ids[j + 1][i], ids[j + 1][(i + 1) % n], ids[j][(i + 1) % n]]
            q = [v for k, v in enumerate(q) if v != q[k - 1]]
            if len(set(q)) < 3 or len(set(q)) != len(q):
                continue
            a = (A[i] + math.pi / n + math.pi) % (2 * math.pi) - math.pi
            s = (rows[j][i] + rows[j + 1][i]) / 2
            faces.append(q)
            cols.append(dark if dark_after[j] else (belly and belly(a, s)) or base)
    caps = (cols[0], cols[-1])
    for end, row, flip in ((ends[0], ids[0], False), (ends[1], ids[-1], True)):
        if end and len(set(row)) > 2:
            faces.append(tuple(reversed(row)) if flip else tuple(row))
            cols.append(caps[flip])
    return solid(name, verts, faces, lambda i: cols[i], bones, **kw)


def mirror(o, name):
    """Bản bên phải của một bộ phận bên trái: lật x, đổi xương ...L thành ...R."""
    me = o.data
    verts = [(-v.co.x, v.co.z, -v.co.y) for v in me.vertices]
    faces = [tuple(reversed(p.vertices)) for p in me.polygons]
    groups = [{o.vertex_groups[g.group].name: g.weight for g in v.groups} for v in me.vertices]
    m = solid(name, verts, faces, 0, 'x', glow=o['glow'])
    m.vertex_groups.clear()
    for i, g in enumerate(groups):
        for b, w in g.items():
            b = b[:-1] + 'R' if b.endswith('L') else b
            (m.vertex_groups.get(b) or m.vertex_groups.new(name=b)).add([i], w, 'REPLACE')
    a, b = me.color_attributes['Col'], m.data.color_attributes['Col']
    for p, q in zip(me.polygons, m.data.polygons):
        for k, l in enumerate(q.loop_indices):
            b.data[l].color = a.data[p.loop_indices[len(p.loop_indices) - 1 - k]].color
    sharp = {tuple(sorted(e.vertices)) for e in me.edges if e.use_edge_sharp}
    for e in m.data.edges:
        e.use_edge_sharp = tuple(sorted(e.vertices)) in sharp
    return m


def grow(parts, k, at):
    """Phóng cả nhóm quanh một điểm."""
    c = V((at[0], -at[2], at[1]))
    for o in parts:
        for v in o.data.vertices:
            v.co = c + (v.co - c) * k
    return parts


def blob(name, at, size, color, bones, n=8, rings=5, rot=None, **kw):
    """Cầu dẹt theo ba trục (nửa cỡ), xoay bằng ma trận `rot`."""
    r = rot or Matrix.Identity(3)
    v = [V((0, -1, 0))]
    for j in range(1, rings):
        p = math.pi * j / rings
        v += [V((math.sin(p) * math.sin(2 * math.pi * i / n), -math.cos(p), math.sin(p) * math.cos(2 * math.pi * i / n))) for i in range(n)]
    v.append(V((0, 1, 0)))
    f = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    for j in range(rings - 2):
        a, b = 1 + j * n, 1 + (j + 1) * n
        f += [(a + i, a + (i + 1) % n, b + (i + 1) % n, b + i) for i in range(n)]
    last, a = len(v) - 1, 1 + (rings - 2) * n
    f += [(last, a + i, a + (i + 1) % n) for i in range(n)]
    pts = [V(at) + r @ V((p.x * size[0], p.y * size[1], p.z * size[2])) for p in v]
    return solid(name, pts, f, color, bones, **kw)


def spike(name, path, radii, color, bones, n=5, **kw):
    """Gai, nanh, chỏm lông: ống thon theo đường gấp khúc, mút nhọn."""
    t = Tube([(*p, *(r if isinstance(r, tuple) else (r, r))) for p, r in zip(path, radii)], ref=kw.pop('ref', (0, 1, 0.001)))
    rows = [t.len[16 * i] for i in range(len(path))]
    v = [t.at(s, 2 * math.pi * i / n) for s in rows[:-1] for i in range(n)] + [V(path[-1])]
    f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(len(rows) - 2) for i in range(n)]
    f += [((len(rows) - 2) * n + i, len(v) - 1, (len(rows) - 2) * n + (i + 1) % n) for i in range(n)]
    f.append(tuple(range(n)))
    return solid(name, v, f, color, bones, **kw)
