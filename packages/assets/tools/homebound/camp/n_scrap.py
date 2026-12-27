"""Đống xác tàu Hải Âu. Mẫu thật: mảnh thân máy bay rơi.

Gốc ở tâm đáy, mặt trước -Y. Mét. Người đứng đào, camera cách 3,5..5 m.
| Khối lớn   | rộng × cao × sâu   | chạm vào          | màu                        |
| mảnh vỏ    | 1,35 × 1,65 × 0,4  | gò đất            | kem, dải cam, chân xanh đậm |
| ống động cơ| Ø 0,56, dài 0,66   | vỏ, gò đất        | xanh thép, vành cam        |
| bánh răng  | Ø 0,66             | vỏ, gò đất        | vàng                       |
| cuộn dây   | Ø 0,4              | gò đất, vỏ        | đỏ                         |
| gò đất     | 1,5 × 0,16 × 1,2   | đất               | nâu                        |
Vỏ cong cắm nghiêng, mép rách răng cưa cháy sém, ô cửa tròn còn vành, hai gân khung ở mặt sau.
"""
from _kit import *

ORANGE, CREAM, NAVY, RED, YELLOW = 0xe8833a, 0xefe2c4, 0x2b457a, 0xd9402f, 0xf2c14e
METAL, INNER, SCORCH, SOIL, GLASS, HOLE = 0x8e98ad, 0x5b86b8, 0x5a3428, 0x94654a, 0x5fd0d8, 0x252c46
R, SPAN, THICK = 0.92, 48, 0.06
# mép rách: (góc, cao, bề rộng vệt cháy), khoảng cách và độ sâu không đều cho ra chỗ toạc chứ không ra răng vương miện
TOPS = [(-48, 1.3, .08), (-42, 1.22, .14), (-30, 1.68, .2), (-25, 1.57, .07), (-21, 1.3, .12), (-6, 1.42, .06),
        (5, 1.73, .17), (10, 1.46, .08), (27, 1.4, .22), (30, 1.06, .09), (40, 1.14, .14), (48, 0.76, .08)]
HULL = Matrix.Translation((-0.04, 0.16, -0.04)) @ Matrix.Rotation(math.radians(-7), 4, 'Y') @ Matrix.Rotation(math.radians(-11), 4, 'X')


def at_arc(deg, z, r=R):
    a = math.radians(deg)
    return Vector((r * math.sin(a), R - r * math.cos(a), z))


def place(parts, m):
    parts = flat(parts)
    for o in parts:
        o.matrix_basis = m @ o.matrix_basis
    return parts


def hull(tops, bands, burnt=True):
    """Vỏ cong có bề dày: bands = [(cao, màu dải bên dưới)], trên cùng là dải cháy sém theo mép rách."""
    n, v, f, cols = len(tops), [], [], []
    rows = len(bands) + 2 + burnt
    for r in (R, R - THICK):
        for d, top, burn in tops:
            for z in [0.0] + [b[0] for b in bands] + ([top - burn] if burnt else []) + [top]:
                v.append(at_arc(d, z, r))
    half = n * rows
    for s in (0, 1):
        for i in range(n - 1):
            for j in range(rows - 1):
                a = s * half + i * rows + j
                q = (a, a + rows, a + rows + 1, a + 1)
                f.append(q if s == 0 else q[::-1])
                scorch = burnt and j == rows - 2
                cols.append(SCORCH if scorch else (bands[j][1] if j < len(bands) else CREAM) if s == 0 else INNER)
    for i in range(n - 1):
        for j, c in ((0, NAVY), (rows - 1, SCORCH)):
            a = i * rows + j
            q = (a, a + half, a + half + rows, a + rows)
            f.append(q if j else q[::-1])
            cols.append(c)
    for i, flip in ((0, False), (n - 1, True)):
        for j in range(rows - 1):
            a = i * rows + j
            q = (a, a + 1, a + half + 1, a + half)
            f.append(q[::-1] if flip else q)
            cols.append(CREAM)
    return mesh(v, f, lambda i, c: cols[i], angle=30, shade=(0.92, 1.08))


BANDS = [(0.44, NAVY), (0.5, CREAM), (0.68, ORANGE)]


def window(deg=-9, z=0.99, r=0.21):
    m = Matrix.Translation(at_arc(deg, z, R - 0.005)) @ Matrix.Rotation(math.radians(deg), 4, 'Z')
    ring = turned([(r, -0.02), (r, 0.06), (r * 0.82, 0.075), (r * 0.72, 0.02)], NAVY, 24, top=False, angle=40)
    glass = turned([(r * 0.75, 0.0), (r * 0.75, 0.03)], GLASS, 16, shade=(0.75, 1.2))
    shine = dash(-r * 0.42, r * 0.02, -r * 0.05, r * 0.4, 0.035, 0xe8fbff, -0.03, 0.004)
    return place([ring, glass, shine], m)


def ribs():
    return [sweep([at_arc(-SPAN + 6 + (2 * SPAN - 12) * i / 5, z, R - THICK - 0.038) for i in range(6)], 0.04, YELLOW, 5) for z in (0.3, 0.76)]


def engine():
    """Ống động cơ ngắn, miệng loe chĩa ra trước bên phải."""
    body = [turned([(0.2, 0.02), (0.2, 0.38), (0.17, 0.42), (0.29, 0.62), (0.245, 0.63), (0.15, 0.46)], METAL, 24, top=False, bottom=True),
            turned([(0.162, 0.43), (0.162, 0.47)], HOLE, 16),
            turned([(0.214, 0.11), (0.214, 0.27)], ORANGE, 24, top=False),
            turned([(0.055, 0.45), (0.001, 0.61)], YELLOW, 6)]
    return place(body, Matrix.Translation((0.27, 0.12, 0.29)) @ Matrix.Rotation(math.radians(34), 4, 'Z') @ Matrix.Rotation(math.radians(-22), 4, 'X'))


def gear(r=0.27, teeth=9, d=0.11):
    out = [turned([(r, 0), (r, d - 0.02), (r - 0.02, d)], YELLOW, 18),
           turned([(r * 0.54, d - 0.005), (r * 0.5, d + 0.035)], ORANGE, 14),
           turned([(r * 0.22, d + 0.02), (r * 0.22, d + 0.047)], HOLE, 8)]
    for i in range(teeth):
        a = math.tau * i / teeth
        p = lambda k, w: (k * r * math.cos(a + w), k * r * math.sin(a + w))
        out.append(extrude([p(0.93, -0.2), p(1.24, -0.11), p(1.24, 0.11), p(0.93, 0.2)], d * 0.9, YELLOW, -0.005, back=False))
    return place(out, Matrix.Translation((-0.47, -0.2, 0.33)) @ Matrix.Rotation(math.radians(-22), 4, 'Z') @ Matrix.Rotation(math.radians(-14), 4, 'X'))


def cable():
    """Cuộn dây xổ ra: ba vòng lệch nhau, đầu dây chạy ngược vào vỏ, đầu kia trần đồng."""
    c = Vector((-0.04, -0.4, 0.14))
    path = []
    for i in range(17):
        a = math.tau * i / 8
        k = 0.18 + 0.025 * math.sin(i * 1.7)
        path.append(c + Vector((k * math.cos(a) + 0.035 * (i // 8 - 1), k * 0.72 * math.sin(a), 0.03 * (i // 8) + 0.025 * math.sin(a + i // 8 * 2))))
    out = [sweep(path, 0.038, RED, 4),
           pipe([path[0], (0.08, -0.18, 0.25), (0.0, 0.08, 0.46)], 0.038, RED, 4, 2),
           pipe([path[-1], (0.24, -0.52, 0.13), (0.34, -0.55, 0.08)], 0.038, RED, 4, 2),
           sweep([(0.33, -0.548, 0.084), (0.44, -0.59, 0.065)], 0.024, YELLOW, 4)]
    return out


def mound(n=14, rx=0.76, ry=0.6, h=0.15, at=(0, -0.02, 0)):
    rnd = random.Random(7)
    k = [0.86 + 0.24 * rnd.random() for _ in range(n)]
    o = lathe([(1.0, -0.02), (0.78, h * 0.65), (0.35, h)], n, SOIL, bumps=lambda i, j: k[i], angle=40)
    o.matrix_basis = Matrix.Translation(at) @ Matrix.Diagonal((rx, ry, 1, 1))
    return o


def squeeze(parts):
    """Thu bề ngang về đúng khung 1,6 m."""
    return place(parts, Matrix.Diagonal((0.94, 1, 1, 1)))


def near():
    o = [mound()]
    o += place([hull(TOPS, BANDS), window(), ribs()], HULL)
    o += engine() + gear() + cable()
    # bu lông rơi
    for p, a in (((0.55, -0.3, 0.07), 20), ((-0.57, 0.14, 0.09), 70)):
        b = lathe([(0.075, 0), (0.075, 0.05), (0.04, 0.052), (0.04, 0.15)], 6, METAL, bottom=True, angle=30)
        b.matrix_basis = Matrix.Translation(p) @ Euler((math.radians(75), 0, math.radians(a))).to_matrix().to_4x4()
        o.append(b)
    squeeze(o)
    return finish(o, reach=0.2, dark=0.55, ground=True)


def far():
    o = [mound(5)]
    o += place([hull([TOPS[i] for i in (0, 6, 9, 11)], [(0.44, NAVY), (0.68, ORANGE)], False)], HULL)
    o += place([turned([(0.23, -0.05), (0.23, 0.06)], NAVY, 6)], HULL @ Matrix.Translation(at_arc(-9, 0.99)) @ Matrix.Rotation(math.radians(-9), 4, 'Z'))
    o += place([turned([(0.2, 0), (0.2, 0.4), (0.28, 0.62)], METAL, 6)], Matrix.Translation((0.27, 0.12, 0.29)) @ Matrix.Rotation(math.radians(34), 4, 'Z') @ Matrix.Rotation(math.radians(-22), 4, 'X'))
    o += place([turned([(0.32, 0), (0.32, 0.1)], YELLOW, 7)], Matrix.Translation((-0.47, -0.2, 0.33)) @ Matrix.Rotation(math.radians(-22), 4, 'Z'))
    return squeeze(o)


def dry():
    o = [mound(8, 0.74, 0.58, 0.13)]
    for i, (p, w, h, c, rz) in enumerate((((-0.3, 0.1, 0.16), 0.46, 0.34, CREAM, 25), ((0.3, -0.1, 0.15), 0.38, 0.3, ORANGE, -35), ((0.08, 0.3, 0.12), 0.34, 0.24, NAVY, 60))):
        s = extrude([(-w / 2, -h / 2), (w / 2, -h * 0.35), (w * 0.2, 0), (w * 0.42, h / 2), (-w * 0.3, h * 0.3)], 0.05, c, 0.025)
        s.matrix_basis = Matrix.Translation(p) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(-78 + 7 * i), 4, 'X')
        o.append(s)
    for p, a in (((-0.12, -0.3, 0.17), 30), ((0.43, 0.18, 0.11), 110), ((-0.45, -0.12, 0.12), -50)):
        b = lathe([(0.085, 0), (0.085, 0.06), (0.045, 0.062), (0.045, 0.18)], 6, METAL, bottom=True, angle=30)
        b.matrix_basis = Matrix.Translation(p) @ Euler((math.radians(82), 0, math.radians(a))).to_matrix().to_4x4()
        o.append(b)
    return finish(o, reach=0.14, ground=True)


def build():
    return {'n_scrap': near(), 'n_scrap~far': far(), 'n_scrap~dry': dry()}
