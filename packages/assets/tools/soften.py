"""Làm mềm prop: đọc tam giác rời (vị trí + màu từng góc), ghi lại vị trí, pháp tuyến mượt theo góc và màu.

Trao đổi bằng mảng float32 thô thay vì glTF để màu không bị đổi hệ và kết quả lặp lại y hệt.
Chỉ build-polypizza.mjs gọi: soften.py <thư mục tạm>  (đọc job.json + <tên>.in, ghi <tên>.out: 9 float mỗi góc).
"""
import bpy  # phải nạp trước bmesh
import bmesh, json, math, sys
import numpy as np

QUANT = 2e-4  # ngưỡng hàn đỉnh theo tỉ lệ kích thước model


def weld(P):
    """Chỉ số đỉnh chung cho từng góc (hàn theo vị trí)."""
    step = max(np.ptp(P, axis=0).max() * QUANT, 1e-9)
    _, first, inv = np.unique(np.round(P / step).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    return P[first], inv.reshape(-1, 3)


def curve(P, C, crease, tol, budget):
    """Một nấc chia đường cong, nội suy (đỉnh cũ đứng yên nên model không co).

    Cạnh trơn: kéo điểm giữa về mặt phẳng tiếp tuyến hai đầu (Phong). Cạnh sắc: nội suy 4 điểm dọc chuỗi cạnh sắc
    (mép thuyền cong mà vẫn sắc). Chỉ chia cạnh thật sự cong nên ván phẳng không tốn thêm tam giác.
    """
    V, F = weld(P.reshape(-1, 3))
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    unit = fn / np.maximum(np.linalg.norm(fn, axis=1), 1e-12)[:, None]
    edges, vf = {}, {}
    for f, tri in enumerate(F.tolist()):
        for k in range(3):
            a, b = tri[k], tri[(k + 1) % 3]
            if a != b:
                edges.setdefault((min(a, b), max(a, b)), []).append(f)
            vf.setdefault(a, []).append(f)
    cos_crease = math.cos(math.radians(crease))
    sharp = {e for e, fs in edges.items() if len(fs) != 2 or unit[fs[0]] @ unit[fs[1]] < cos_crease}
    chain = {}
    for a, b in sorted(sharp):
        chain.setdefault(a, []).append(b)
        chain.setdefault(b, []).append(a)

    def normal(v, start):
        """Pháp tuyến của quạt mặt trơn quanh v chứa mặt start."""
        fan, todo = {start}, [start]
        while todo:
            tri = F[todo.pop()].tolist()
            for u in tri:
                e = (min(u, v), max(u, v))
                if u == v or e in sharp:
                    continue
                for g in edges[e]:
                    if g not in fan:
                        fan.add(g)
                        todo.append(g)
        n = fn[sorted(fan)].sum(axis=0)
        return n / max(np.linalg.norm(n), 1e-12)

    def along(v, other):
        """Đỉnh đứng trước v trên đường cạnh sắc đi tới other; không có thì ngoại suy thẳng."""
        d = V[v] - V[other]
        d /= np.linalg.norm(d)
        best, score = None, math.cos(math.radians(60))
        for u in chain.get(v, []):
            if u == other:
                continue
            w = V[u] - V[v]
            c = w @ d / max(np.linalg.norm(w), 1e-12)
            if c > score:
                best, score = u, c
        return V[best] if best is not None else 2 * V[v] - V[other]

    mids = {}
    for (a, b), fs in edges.items():
        A, B = V[a], V[b]
        mid = (A + B) / 2
        if (a, b) in sharp:
            m = mid + (A + B - along(a, b) - along(b, a)) / 16
        else:
            na, nb = normal(a, fs[0]), normal(b, fs[0])
            m = mid - 0.4 * (((mid - A) @ na) * na + ((mid - B) @ nb) * nb)
        d = np.linalg.norm(m - mid)
        if d > tol:
            mids[(a, b)] = (m, d)
    # quá ngân sách thì giữ những cạnh cong nhất (mỗi cạnh chia thêm khoảng 2 tam giác)
    keep = max(0, (budget - len(F)) // 2)
    mids = dict(sorted(mids.items(), key=lambda kv: (-kv[1][1], kv[0]))[:keep])

    outP, outC = [], []
    for f, tri in enumerate(F.tolist()):
        p = [V[i] for i in tri]
        c = list(C[f])
        m = []
        for k in range(3):
            a, b = tri[k], tri[(k + 1) % 3]
            hit = mids.get((min(a, b), max(a, b)))
            m.append(None if hit is None else (hit[0], (c[k] + c[(k + 1) % 3]) / 2))
        n = sum(x is not None for x in m)
        v = list(zip(p, c))
        if n == 0:
            tris = [v]
        elif n == 3:
            tris = [[v[0], m[0], m[2]], [m[0], v[1], m[1]], [m[2], m[1], v[2]], [m[0], m[1], m[2]]]
        else:
            # xoay để cạnh chia đầu tiên là 0-1 (và cạnh thứ hai, nếu có, là 1-2)
            r = next(k for k in range(3) if m[k] is not None and (n == 1 or m[(k + 1) % 3] is not None))
            v, m = v[r:] + v[:r], m[r:] + m[:r]
            tris = [[v[0], m[0], v[2]], [m[0], v[1], v[2]]] if n == 1 else [[m[0], v[1], m[1]], [v[0], m[0], m[1]], [v[0], m[1], v[2]]]
        for t in tris:
            outP.append([x[0] for x in t])
            outC.append([x[1] for x in t])
    return np.array(outP), np.array(outC)


def shell(P, C, angle):
    """Vỏ mỏng hai mặt (xác tàu): Blender hàn đỉnh sẽ xoá mặt trùng, nên tự tính pháp tuyến theo góc ở đây."""
    V, F = weld(P.reshape(-1, 3))
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    unit = fn / np.maximum(np.linalg.norm(fn, axis=1), 1e-12)[:, None]
    around = [[] for _ in V]
    for f, tri in enumerate(F.tolist()):
        for v in set(tri):
            around[v].append(f)
    N = np.empty_like(P)
    for f, tri in enumerate(F.tolist()):
        for k, v in enumerate(tri):
            near = [g for g in around[v] if unit[f] @ unit[g] > math.cos(math.radians(angle))]
            n = fn[near].sum(axis=0) if near else unit[f]
            N[f, k] = n / max(np.linalg.norm(n), 1e-12)
    return np.concatenate([P, N, C], axis=2).astype(np.float32)


def make_object(P, C):
    """Dựng mesh Blender: hàn đỉnh, màu giữ ở góc mặt nên ranh giới màu vẫn sắc."""
    me = bpy.data.meshes.new('m')
    n = len(P) * 3
    me.from_pydata(P.reshape(-1, 3).tolist(), [], np.arange(n).reshape(-1, 3).tolist())
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    col.data.foreach_set('color', np.c_[C.reshape(-1, 3), np.ones(n)].astype(np.float32).ravel())
    o = bpy.data.objects.new('o', me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    size = np.ptp(P.reshape(-1, 3), axis=0).max()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=size * QUANT)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=size * 1e-4)
    # gộp tam giác đồng phẳng thành tứ giác để bo và chia đều, không nhảy qua ranh giới màu
    bmesh.ops.join_triangles(bm, faces=bm.faces, angle_face_threshold=math.radians(12), angle_shape_threshold=math.radians(60), cmp_vcols=True)
    bm.to_mesh(me)
    bm.free()
    return o, size


def evaluate(o):
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.calc_loop_triangles()
    return me


def organic(o, t0):
    me = o.data
    # giữ nếp ở mép hở, góc rất gắt và mặt đáy (đá không tròn đáy thành lơ lửng)
    bm = bmesh.new()
    bm.from_mesh(me)
    layer = bm.edges.layers.float.new('crease_edge')
    low = min(v.co.y for v in bm.verts)
    height = max(v.co.y for v in bm.verts) - low
    for e in bm.edges:
        if all(v.co.y - low < height * 0.02 for v in e.verts):
            e[layer] = 0.8
        elif not e.is_manifold or e.calc_face_angle(0) > math.radians(100):
            e[layer] = 0.6
    bm.to_mesh(me)
    bm.free()
    if t0 < 2500:
        m = o.modifiers.new('s', 'SUBSURF')
        m.levels = m.render_levels = 1


def bevel(o, size, t0, budget, opt):
    """Bo một nấc những cạnh đủ dài; vượt ngân sách thì bỏ dần cạnh ngắn."""
    width = min(0.06, size * 0.02) * opt.get('bevel', 1)
    if width <= 0:
        return
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.edges.ensure_lookup_table()
    hard = [(e.calc_length(), e.index) for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > math.radians(32)]
    bm.free()
    # cạnh ngắn hơn 2 lần độ bo nhìn không ra mà dễ tự cắt
    hard = sorted([x for x in hard if x[0] > width * 2], key=lambda x: (-x[0], x[1]))
    count = min(len(hard), max(0, (budget - t0) // 4))
    while count > 0:
        weight = o.data.attributes.get('bevel_weight_edge') or o.data.attributes.new('bevel_weight_edge', 'FLOAT', 'EDGE')
        values = np.zeros(len(o.data.edges), np.float32)
        values[[i for _, i in hard[:count]]] = 1
        weight.data.foreach_set('value', values)
        o.modifiers.clear()
        m = o.modifiers.new('b', 'BEVEL')
        m.width, m.segments, m.limit_method, m.use_clamp_overlap = width, 1, 'WEIGHT', True
        me = evaluate(o)
        over = len(me.loop_triangles) - budget
        bpy.data.meshes.remove(me)
        if over <= 0:
            return
        count = int(count * 0.8)
    o.modifiers.clear()


def soften(P, C, job):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kind, budget = job['kieu'], job['tris']
    if kind == 'cong':
        size = np.ptp(P.reshape(-1, 3), axis=0).max()
        for _ in range(2):
            P, C = curve(P, C, job.get('crease', 55), size * 0.0025, budget)
    if job.get('mong'):
        return shell(P, C, job.get('angle', 55))
    o, size = make_object(P, C)
    o.data.calc_loop_triangles()
    t0 = len(o.data.loop_triangles)
    if kind == 'mem':
        organic(o, t0)
    elif kind == 'bo':
        bevel(o, size, t0, budget, job)
    me = evaluate(o)
    o.modifiers.clear()
    o.data = me
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(job.get('angle', {'mem': 75, 'bo': 60, 'cong': 55}[kind])))
    if kind == 'bo':  # mặt lớn giữ phẳng, chỉ mép bo đổi sáng
        w = o.modifiers.new('w', 'WEIGHTED_NORMAL')
        w.keep_sharp, w.weight = True, 80
        me = evaluate(o)
    me.calc_loop_triangles()
    col = me.color_attributes['Col'].data
    out = np.empty((len(me.loop_triangles) * 3, 9), np.float32)
    i = 0
    for t in me.loop_triangles:
        for v, l in zip(t.vertices, t.loops):
            out[i] = (*me.vertices[v].co, *me.corner_normals[l].vector, *col[l].color[:3])
            i += 1
    return out


def main(folder):
    with open(f'{folder}/job.json') as f:
        jobs = json.load(f)
    for name, job in jobs.items():
        a = np.fromfile(f'{folder}/{name}.in', np.float32).astype(np.float64).reshape(-1, 3, 6)
        soften(a[:, :, :3], a[:, :, 3:], job).tofile(f'{folder}/{name}.out')


main(sys.argv[-1])
