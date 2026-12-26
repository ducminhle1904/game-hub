"""Rạn san hô và sinh vật đáy, rùa, sứa (world/reef.ts, world/wildlife.ts). Gốc ở tâm đáy, mặt trước -Y.
Mỗi món đáy có bản `…Lo` ít tam giác cho khi nhìn xa hay sa bàn.
Người chơi nhìn sát từ bờ: mọi đầu, mép đều bo tròn, pháp tuyến mượt, màu chuyển theo đỉnh chứ không theo mặt."""
import bpy
import math
from mathutils import Vector
from _lib import lin

TAU = math.tau


def mix(a, b, t):
    """Trộn hai màu sRGB, trả màu tuyến tính."""
    t = max(0.0, min(1.0, t))
    t = t * t * (3 - 2 * t)
    return [x + (y - x) * t for x, y in zip(lin(a), lin(b))]


def soft(v, f, color, shade=(0.85, 1.1)):
    """Một khối mượt. color: mã sRGB, hoặc hàm(chỉ số đỉnh, toạ độ) trả mã sRGB hay bộ 3 tuyến tính."""
    me = bpy.data.meshes.new('m')
    me.from_pydata([tuple(p) for p in v], [], f)
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    zs = [p[2] for p in v]
    low, span = min(zs), max(max(zs) - min(zs), 1e-6)
    cs = []
    for i, p in enumerate(v):
        c = color(i, Vector(p)) if callable(color) else color
        c = lin(c) if isinstance(c, int) else c
        k = shade[0] + (shade[1] - shade[0]) * (p[2] - low) / span
        cs.append((*[min(1.0, x * k) for x in c], 1))
    for p in me.polygons:
        for l in p.loop_indices:
            col.data[l].color = cs[me.loops[l].vertex_index]
    me.shade_smooth()
    o = bpy.data.objects.new('o', me)
    bpy.context.collection.objects.link(o)
    return o


def skin(rows, color, start=None, end=None, **kw):
    """Nối các vòng đỉnh cùng số cạnh; start/end là đỉnh chóp bịt hai đầu. color như `soft`."""
    n = len(rows[0])
    v = [p for r in rows for p in r]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rows) - 1) for i in range(n)]
    if start is not None:
        f += [(len(v), (i + 1) % n, i) for i in range(n)]
        v.append(start)
    if end is not None:
        base = (len(rows) - 1) * n
        f += [(len(v), base + i, base + (i + 1) % n) for i in range(n)]
        v.append(end)
    return soft(v, f, color, **kw)


def lathe(rings, n, color, at=(0, 0, 0), wave=None, top=None, bottom=None, **kw):
    """Khối tiện mượt: rings = [(bán kính, z)]. wave(góc, j) nhân bán kính. top/bottom: z của đỉnh chóp."""
    at = Vector(at)
    rows = [[at + Vector((r * math.cos(a) * (wave(a, j) if wave else 1), r * math.sin(a) * (wave(a, j) if wave else 1), z))
             for a in (TAU * i / n for i in range(n))] for j, (r, z) in enumerate(rings)]
    return skin(rows, color, start=None if bottom is None else at + Vector((0, 0, bottom)), end=None if top is None else at + Vector((0, 0, top)), **kw)


def spline(pts, k):
    """Catmull-Rom qua các điểm: đường cong mềm thay cho đường gấp khúc."""
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for s in range(1, len(P) - 2):
        a, b, c, d = P[s - 1:s + 3]
        for i in range(k):
            t = i / k
            out.append((b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t ** 3) * 0.5)
    return out + [P[-2]]


def sweep(path, radius, n, color, flat=1.0, cap=2, head=False, **kw):
    """Ống theo đường cong, đầu bo tròn. radius(t) theo 0..1; flat < 1 thì dẹt theo chiều đứng.
    color: mã sRGB, hoặc hàm(t dọc ống, góc quanh ống). head: bo cả đầu gốc."""
    P = [Vector(p) for p in path]
    frames = []
    for j, p in enumerate(P):
        d = (P[min(j + 1, len(P) - 1)] - P[max(j - 1, 0)]).normalized()
        side = d.orthogonal().normalized() if abs(d.z) > 0.95 else d.cross(Vector((0, 0, 1))).normalized()
        frames.append((p, d, side, side.cross(d), radius(j / (len(P) - 1)), j / (len(P) - 1)))

    def dome(fr, sign):
        p, d, side, up, r, t = fr
        return [(p + d * sign * r * math.sin(a), d, side, up, r * math.cos(a), t) for a in (math.pi / 2 * (k + 1) / (cap + 1) for k in range(cap))], p + d * sign * r

    tail, tip = dome(frames[-1], 1)
    frames += tail
    nose = None
    if head:
        front, nose = dome(frames[0], -1)
        frames = front[::-1] + frames
    rows, tags = [], []
    for p, d, side, up, r, t in frames:
        rows.append([p + (side * math.cos(a) + up * math.sin(a) * flat) * r for a in (TAU * i / n for i in range(n))])
        tags += [(t, TAU * i / n) for i in range(n)]
    tags += [(0.0, 0.0)] * (nose is not None) + [(1.0, 0.0)]
    paint = (lambda i, c: color(*tags[i])) if callable(color) else color
    return skin(rows, paint, start=nose if head else None, end=tip, **kw)


def ball(r, at, color, n=10, m=4, sz=None, bottom=False, **kw):
    """Nửa trên hình cầu (bẹt theo sz), thêm đáy bầu nếu `bottom`."""
    sz = r if sz is None else sz
    lo = -m + 1 if bottom else 0
    rings = [(r * math.cos(a), sz * math.sin(a)) for a in (j / m * math.pi / 2 for j in range(lo, m))]
    return lathe(rings, n, color, at=at, top=sz, bottom=-sz if bottom else None, **kw)


def stag(lo):
    n, out = 4 if lo else 6, []
    fade = lambda t, a: mix(0xff5f55, 0xffdfa8, (t - 0.35) / 0.65)
    out.append(ball(0.13, (0, 0, 0.02), 0xe8564e, n=6 if lo else 12, m=2 if lo else 3, sz=0.1))
    for k in range(4 if lo else 6):
        a = k * 2.4
        d = Vector((math.cos(a), math.sin(a), 0))
        h = 0.5 + 0.25 * (k % 3) / 2
        mid = d * 0.15 + Vector((0, 0, h * 0.55))
        path = spline([d * 0.05, mid, d * 0.3 + Vector((0, 0, h))], 1 if lo else 3)
        out.append(sweep(path, lambda t: 0.078 - 0.033 * t, n, fade, cap=1 if lo else 2))
        if not lo:
            twig = spline([mid, mid + Vector((-d.y * 0.11, d.x * 0.11, 0.07)), mid + Vector((-d.y * 0.15, d.x * 0.15, 0.2))], 2)
            out.append(sweep(twig, lambda t: 0.05 - 0.016 * t, 5, lambda t, a: mix(0xff6a58, 0xffdfa8, t), cap=2))
    return out


def brain(lo):
    """Não: rãnh uốn lượn là hình khối thật, màu chuyển theo độ sâu rãnh."""
    n, m = (14, 4) if lo else (48, 13)

    def groove(a, z):
        return math.sin(a * 4 + 1.5 * math.sin(z * 6.5))

    v = []
    for j in range(m):
        e = -0.12 + (math.pi / 2 + 0.06) * j / m
        for i in range(n):
            a = TAU * i / n
            k = 1 + (0 if lo else 0.06) * math.tanh(1.6 * groove(a, math.sin(e))) * math.cos(e) ** 0.3
            v.append(Vector((0.43 * math.cos(e) * k * math.cos(a), 0.43 * math.cos(e) * k * math.sin(a), 0.05 + 0.3 * math.sin(e) * k)))
    rows = [v[j * n:(j + 1) * n] for j in range(m)]
    tone = lambda i, c: mix(0xc98a22, 0xffdf6a, 0.5 + 1.2 * groove(math.atan2(c.y, c.x), (c.z - 0.05) / 0.3))
    return [skin(rows, tone, end=Vector((0, 0, 0.355)))]


def fan(lo):
    R = lambda a: 0.6 + 0.045 * math.sin(a * 13)
    out = [sweep([(0, 0, 0), (0, 0, 0.18)], lambda t: 0.07 - 0.02 * t, 5 if lo else 8, 0xa0469c, cap=1)]
    N = 5 if lo else 9
    for k in range(N):
        a = math.radians(-62 + 124 * k / (N - 1))
        tip = Vector((math.sin(a) * 0.56, 0, 0.16 + math.cos(a) * 0.56))
        path = spline([(0, 0, 0.14), tip * 0.55 + Vector((math.sin(a * 3) * 0.02, 0, 0.09)), tip], 1 if lo else 3)
        out.append(sweep(path, lambda t: 0.034 - 0.014 * t, 4 if lo else 5, lambda t, a: mix(0xc04cb4, 0xffb4ee, t), cap=1))
    # màng quạt: lưới cong, mép lượn
    na, nr = (8, 2) if lo else (32, 4)
    v = []
    for j in range(nr + 1):
        for i in range(na + 1):
            a = math.radians(-70 + 140 * i / na)
            r = 0.05 + (R(a) - 0.05) * j / nr
            v.append(Vector((math.sin(a) * r, 0.012 * math.sin(a * 5) * j / nr, 0.14 + math.cos(a) * r)))
    f = [(j * (na + 1) + i, j * (na + 1) + i + 1, (j + 1) * (na + 1) + i + 1, (j + 1) * (na + 1) + i) for j in range(nr) for i in range(na)]
    out.append(soft(v, f, lambda i, c: mix(0x8c3490, 0xd866c6, math.hypot(c.x, c.z - 0.14) / 0.6)))
    return out


def table(lo):
    n = 12 if lo else 36
    wavy = lambda a, j: 1 + (0.07 * math.sin(3 * a + 1) + 0.045 * math.sin(5 * a)) * (1 if j > 0 else 0)
    rings = [(0.12, 0.25), (0.4, 0.27), (0.53, 0.305), (0.575, 0.35), (0.555, 0.395), (0.49, 0.42), (0.3, 0.45), (0.13, 0.465)]
    if lo:
        rings = [rings[0], rings[2], rings[4], rings[6]]
    out = [sweep(spline([(0, 0, 0), (0.02, 0, 0.14), (0.03, 0, 0.29)], 2), lambda t: 0.14 - 0.05 * t, 6 if lo else 10, 0xc4563f, cap=1),
           lathe(rings, n, lambda i, c: mix(0xf0725a, 0xffb48a, (math.hypot(c.x, c.y) - 0.1) / 0.45) if c.z > 0.33 else 0xc4563f, wave=wavy, top=0.47, bottom=0.25)]
    if not lo:
        for k in range(11):
            a, r = k * 2.4, 0.08 + 0.035 * k
            x, y = math.cos(a) * r, math.sin(a) * r
            out.append(sweep([(x, y, 0.43), (x * 1.04, y * 1.04, 0.5)], lambda t: 0.038 - 0.008 * t, 6, lambda t, a: mix(0xff9a74, 0xffeed0, t)))
    return out


def pipes(lo):
    n, out = 8 if lo else 14, []
    for x, y, h, r in [(0, 0, 0.62, 0.1), (0.19, 0.06, 0.44, 0.085), (-0.15, 0.13, 0.36, 0.08), (-0.08, -0.17, 0.5, 0.075), (0.14, -0.15, 0.26, 0.07)][:3 if lo else 5]:
        # vách ngoài -> môi dày cuộn tròn -> lòng ống
        lip = [(r * (1.0 + 0.27 * math.cos(a)), h + r * 0.27 * math.sin(a)) for a in ([0, math.pi / 2, math.pi] if lo else [math.pi * k / 6 for k in (-1, 0, 1.5, 3, 4.5, 6)])]
        rings = [(r * 0.78, 0), (r * 0.9, h * 0.45), (r, h * 0.82)] + lip + [(r * 0.66, h * 0.78), (r * 0.5, h * 0.55)]

        def tone(i, c, x=x, y=y, h=h, r=r):
            d = math.hypot(c.x - x, c.y - y)
            if d < r * 0.74 and c.z < h + 0.001:
                return mix(0x8a6cff, 0x2c1a5c, (h - c.z) / (h * 0.25))
            return mix(0x7a5cf0, 0xd4c2ff, (c.z - h * 0.7) / (h * 0.32))

        out.append(lathe(rings, n, tone, at=(x, y, 0), top=h * 0.5))
    return out


def anemone(lo):
    out = [ball(0.24, (0, 0, 0.05), lambda i, c: mix(0x8c2a5c, 0xd04a86, c.z / 0.2), n=8 if lo else 18, m=2 if lo else 4, sz=0.17)]
    rings = [(9, 0.19, 0.19, 0.17)] + ([(5, 0.07, 0.27, 0.04)] if lo else [(11, 0.2, 0.17, 0.17), (8, 0.12, 0.25, 0.09), (4, 0.045, 0.29, 0.03)])
    if not lo:
        rings = rings[1:]
    for q, (count, r, h, lean) in enumerate(rings):
        for k in range(count):
            a = TAU * k / count + q * 0.4
            d = Vector((math.cos(a), math.sin(a), 0))
            base = d * r + Vector((0, 0, 0.15 if q == 0 else 0.19))
            end = base + d * lean + Vector((0, 0, h - 0.035 * (k % 3)))
            path = [base, end] if lo else spline([base, base + d * lean * 0.35 + Vector((0, 0, h * 0.65)), end], 2)
            out.append(sweep(path, lambda t: 0.042 - 0.012 * t, 4 if lo else 5, lambda t, a: mix(0xff6fa8, 0xfff2c4, t), cap=1))
    return out


def star(lo):
    n, m = (20, 2) if lo else (50, 5)
    rows = []
    for j in range(m):
        k = 1 - j / m
        row = []
        for i in range(n):
            a = TAU * i / n
            r = (0.12 + 0.145 * ((1 + math.cos(5 * a)) / 2) ** 1.3) * k
            row.append(Vector((r * math.cos(a), r * math.sin(a), 0.01 + 0.1 * (1 - k ** 2.2) + 0.018 * math.sin(math.pi * min(1, k * 1.15)))))
        rows.append(row)
    return [skin(rows, lambda i, c: mix(0xffc45a, 0xff5f28, math.hypot(c.x, c.y) / 0.17), end=Vector((0, 0, 0.12)))]


def urchin(lo):
    out = [ball(0.135, (0, 0, 0.02), 0x3b2a63, n=8 if lo else 14, m=2 if lo else 4)]
    N = 9 if lo else 26
    for k in range(N):
        z = 0.12 + 0.88 * (k + 0.5) / N
        a = k * 2.39996
        d = Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z))
        out.append(sweep([d * 0.1, d * 0.225], lambda t: 0.024 - 0.008 * t, 3 if lo else 5, lambda t, a: mix(0x4c3286, 0xcfa8ff, t), cap=1))
    return out


def clam(lo):
    na, nr = (14, 3) if lo else (32, 6)
    out = []
    for top in (False, True):
        rows = []
        # mặt ngoài từ bản lề ra mép rồi quay lại mặt trong: một khối dày khép kín
        profile = [(j / nr, 0) for j in range(1, nr + 1)] + [(1.02, 0.5)] + [(j / nr, 1) for j in range(nr, 0, -max(1, nr // 3))]
        for k, side in profile:
            row = []
            for i in range(na):
                b = TAU * i / na
                # hình quạt: bản lề ở +y, mép gợn sóng ở -y
                x, y = 0.36 * math.sin(b), -0.3 * math.cos(b)
                front = max(0, math.cos(b))
                kk = min(1, k) * (1 + 0.035 * math.sin(b * 14) * front * (k > 0.8))
                p = Vector((x * kk, 0.2 + (y - 0.22) * kk * (0.5 + 0.5 * front ** 0.3), 0))
                dome = 0.14 * (1 - min(1, k) ** 2) + 0.012 * math.cos(b * 14) * k
                z = dome if side == 0 else dome - 0.045 if side == 1 else dome - 0.022
                p.z = 0.155 - z if not top else 0.155 + z
                if side == 0.5:
                    p.y -= 0.012
                if top:  # mảnh trên khép hờ quanh bản lề
                    dy, dz = p.y - 0.2, p.z - 0.155
                    c, s = math.cos(-0.45), math.sin(-0.45)
                    p = Vector((p.x, 0.2 + dy * c - dz * s, 0.165 + dy * s + dz * c))
                row.append(p)
            rows.append(row)
        ribs = lambda i, c: mix(0xf2a0c6, 0x9ee0ee, 0.5 + 0.8 * math.sin(math.atan2(c.x, 0.22 - c.y) * 14))
        out.append(skin(rows, ribs, start=Vector((0, 0.2, 0.155)), end=Vector((0, 0.2, 0.155))))
    out.append(ball(0.075, (0, 0.0, 0.11), 0xfff6ee, n=8 if lo else 14, m=2 if lo else 4, bottom=True))
    return out


def cucumber(lo):
    path = spline([(-0.22, 0, 0.085), (-0.08, 0.045, 0.095), (0.09, 0.02, 0.095), (0.22, -0.05, 0.08)], 1 if lo else 4)
    out = [sweep(path, lambda t: 0.068 + 0.024 * math.sin(math.pi * t), 6 if lo else 14, lambda t, a: mix(0xb8482f, 0xf29c6c, t), cap=1 if lo else 3, head=True)]
    if not lo:
        out += [ball(0.026, (x, y, z), 0xffc49a, n=8, m=3) for x, y, z in [(-0.15, 0.02, 0.165), (-0.04, 0.03, 0.18), (0.08, 0.01, 0.18), (-0.1, -0.03, 0.14), (0.02, 0.08, 0.14)]]
    return out


def kelp(lo):
    """Rong bẹ cao 2 m: thân lượn và lá dài thuôn uốn mềm."""
    m = 5 if lo else 10
    stem = spline([(0.12 * math.sin(j * 1.3), 0.08 * math.cos(j * 1.7), 2.0 * j / m) for j in range(m + 1)], 1 if lo else 2)
    out = [sweep(stem, lambda t: 0.033 - 0.015 * t, 4 if lo else 6, 0x6d7a2a, cap=1)]
    seg = 3 if lo else 7
    for j in range(1, m + 1):
        a = j * 2.4
        d, s = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        p = stem[j * (1 if lo else 2)] - Vector((0, 0, 0.08))
        mid = spline([p, p + d * 0.16 + Vector((0, 0, 0.1)), p + d * 0.27 + Vector((0, 0, 0.27)), p + d * 0.36 + Vector((0, 0, 0.47))], 4)
        mid = [mid[round(k * (len(mid) - 1) / seg)] for k in range(seg + 1)]
        v = []
        for k, c in enumerate(mid):
            t = k / seg
            w = 0.1 * math.sin(math.pi * t ** 0.8) ** 0.7 if 0 < k < seg else 0.004
            ripple = Vector((0, 0, 0.012 * math.sin(k * 2.1)))
            v += [c - s * w + ripple, c + Vector((0, 0, -0.018 if w > 0.01 else 0)), c + s * w - ripple]
        f = [(k * 3 + i, k * 3 + i + 1, k * 3 + 3 + i + 1, k * 3 + 3 + i) for k in range(seg) for i in range(2)]
        out.append(soft(v, f, lambda i, c, j=j: mix(0x72902c, 0xc4d458 if j % 2 else 0xa8c044, (i // 3) / seg)))
    return out


def vent(lo):
    n = 10 if lo else 22
    rock = lambda a, j: 1 + (0.1 * math.sin(3 * a + j * 1.7) + 0.06 * math.sin(5 * a - j)) * (j < 6)
    rings = [(0.5, 0), (0.52, 0.07), (0.41, 0.22), (0.3, 0.42), (0.24, 0.56), (0.21, 0.66), (0.245, 0.73), (0.235, 0.775), (0.19, 0.785), (0.15, 0.755), (0.11, 0.66)]
    if lo:
        rings = [rings[0], rings[2], rings[4], rings[6], rings[8], rings[10]]

    def tone(i, c):
        if i // n >= (4 if lo else 8):  # vành trong và lòng miệng
            return mix(0xff6a1a, 0xffc04a, (0.79 - c.z) / 0.13)
        return mix(0x342a32, 0x5a464c, c.z / 0.7)

    return [lathe(rings, n, tone, wave=rock, top=0.64)]


def jar(lo):
    n = 10 if lo else 24
    jag = lambda a, j: 1 + 0.05 * math.sin(3 * a) * (j >= 6)
    rings = [(0.13, 0), (0.2, 0.03), (0.3, 0.16), (0.325, 0.3), (0.27, 0.42), (0.185, 0.49), (0.19, 0.525), (0.17, 0.545), (0.13, 0.53), (0.12, 0.45), (0.1, 0.38)]
    if lo:
        rings = [rings[0], rings[2], rings[4], rings[6], rings[8], rings[10]]

    def tone(i, c):
        if c.z > 0.36 and math.hypot(c.x, c.y) < 0.14:
            return 0x5c301c
        return mix(0xc9773f, 0x3f8f9a, 1 - abs(c.z - 0.3) / 0.06)

    out = [lathe(rings, n, tone, wave=jag, top=0.36, bottom=0)]
    if not lo:
        out += [sweep(spline([(0.25, 0.1, 0.28), (0.37, 0.14, 0.42), (0.38, 0.12, 0.55)], 3), lambda t: 0.043 - 0.018 * t, 7, lambda t, a: mix(0xff7a8e, 0xffe6c8, t)),
                ball(0.13, (-0.22, -0.16, 0.08), 0x62c48a, n=12, m=4, sz=0.1)]
    return out


def column(lo):
    n = 12 if lo else 48
    flute = lambda a, j: 1 - (0 if lo else 0.045 * (1 - math.cos(10 * a)))
    stone = lambda i, c: mix(0x9a9884, 0xd2cfb8, c.z / 1.1)
    out = [lathe([(0.34, 0), (0.37, 0.03), (0.37, 0.12), (0.34, 0.15), (0.3, 0.16), (0.28, 0.19)], 12 if lo else 24, stone, top=0.19),
           lathe([(0.262, 0.17), (0.25, 0.6), (0.24, 1.02)], n, stone, wave=flute)]
    # đầu gãy: mép nghiêng bo tròn
    rows = []
    for r, dz in [(0.24, -0.02), (0.232, 0.012), (0.205, 0.028), (0.12, 0.022)]:
        rows.append([Vector((r * math.cos(a) * (flute(a, 0) if dz < 0 else 0.97), r * math.sin(a) * (flute(a, 0) if dz < 0 else 0.97), 1.04 + 0.11 * math.sin(a + 0.7) * r / 0.24 + dz)) for a in (TAU * i / n for i in range(n))])
    out.append(skin(rows, 0xd6d3bc, end=Vector((0, 0, 1.07))))
    if not lo:
        out += [ball(0.13, (0.2, -0.14, 0.5), 0xff8a5c, n=14, m=5, sz=0.1, bottom=True),
                sweep(spline([(-0.22, 0, 0.3), (-0.36, 0, 0.45), (-0.38, 0, 0.63)], 3), lambda t: 0.048 - 0.02 * t, 7, lambda t, a: mix(0xc04cb4, 0xffb4ee, t)),
                ball(0.2, (0.1, 0.25, 0.14), 0x5aa86a, n=14, m=4, sz=0.09, bottom=True)]
    return out


def turtle():
    skin_c, spot = 0x74c87e, 0x3f9a5c

    def plate(i, c):
        if c.z < 0.135:
            return 0xe8cc80
        k = math.sin(c.x * 17) * math.sin(c.y * 15 + 0.6)
        return mix(0x4f7a30, 0xb48a3a, 0.5 + 1.6 * (k - 0.15))

    wave = lambda a, j: 1
    shell = lathe([(0.2, 0.04), (0.31, 0.075), (0.355, 0.11), (0.365, 0.135), (0.345, 0.16), (0.31, 0.205), (0.24, 0.255), (0.14, 0.29)], 30, plate, wave=wave, top=0.3, bottom=0.035)
    shell.scale = (0.92, 1.15, 1)
    out = [shell, sweep(spline([(0, -0.32, 0.13), (0, -0.46, 0.145), (0, -0.55, 0.165)], 3), lambda t: 0.075 + 0.045 * math.sin(math.pi / 2 * t), 14, lambda t, a: mix(skin_c, spot, math.sin(a) * t), cap=3)]
    for s in (-1, 1):
        out.append(ball(0.03, (s * 0.098, -0.585, 0.195), 0x16202c, n=10, m=3, bottom=True))
        out.append(ball(0.009, (s * 0.118, -0.605, 0.212), 0xffffff, n=6, m=2, bottom=True))
        for pts, w, th in [([(0.22, -0.16, 0.11), (0.44, -0.28, 0.12), (0.62, -0.23, 0.09), (0.74, -0.08, 0.075)], 0.095, 0.4),
                           ([(0.2, 0.24, 0.1), (0.31, 0.36, 0.09), (0.37, 0.48, 0.075)], 0.085, 0.4)]:
            path = spline([(s * x, y, z) for x, y, z in pts], 4)
            out.append(sweep(path, lambda t, w=w: w * (0.55 + 0.55 * math.sin(math.pi * min(1, t * 0.85 + 0.08))), 12, lambda t, a: mix(skin_c, spot, math.sin(a)), flat=th, cap=2, head=True))
    out.append(sweep([(0, 0.36, 0.11), (0, 0.46, 0.095)], lambda t: 0.045 - 0.025 * t, 8, skin_c))
    return out


def jelly():
    n = 18  # mười mấy con cùng lúc: giữ nhẹ
    frill = lambda a, j: 1 + (0.07 * math.cos(6 * a)) * (j < 2)
    bell = lathe([(0.205, 0.295), (0.234, 0.35), (0.22, 0.43), (0.168, 0.503), (0.09, 0.542)], n, lambda i, c: mix(0xff9ce0, 0xffe2f8, (c.z - 0.3) / 0.22), wave=frill, top=0.556)
    under = lathe([(0.11, 0.37), (0.205, 0.295)], n, 0xe88fd8, wave=lambda a, j: 1 + 0.07 * math.cos(6 * a) * j, bottom=0.39)
    out = [bell, under]
    for k in range(5):
        a = TAU * k / 5
        d, s = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        path = spline([d * 0.14 + Vector((0, 0, 0.33)), d * 0.185 + s * 0.02 + Vector((0, 0, 0.21)), d * 0.13 - s * 0.03 + Vector((0, 0, 0.11)), d * 0.17 + s * 0.025 + Vector((0, 0, 0.005))], 2)
        out.append(sweep(path, lambda t: 0.019 - 0.009 * t, 4, lambda t, a: mix(0xff9ce0, 0xffd6f4, t), cap=1))
    return out


def build():
    out = {}
    for name, fn in [('seaStag', stag), ('seaBrain', brain), ('seaFan', fan), ('seaTable', table), ('seaPipes', pipes), ('seaAnemone', anemone),
                     ('seaStar', star), ('seaUrchin', urchin), ('seaClam', clam), ('seaCucumber', cucumber), ('seaKelp', kelp), ('seaVent', vent), ('seaJar', jar), ('seaColumn', column)]:
        out[name] = fn(False)
        out[name + 'Lo'] = fn(True)
    out['seaTurtle'] = turtle()
    out['seaJelly'] = jelly()
    return out
