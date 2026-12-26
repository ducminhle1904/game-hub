"""Rùa Cổ Thành: rùa biển khổng lồ cõng một góc đền. Mai rộng 7,5 m, mặt nhìn -Y.

Gốc mai ở mép mai (mực nước), bụng kem phía dưới. Cổ, đầu, mắt, vây tách prop để game cử động:
cổ dài đúng 1 m dọc -Y (game kéo dãn), đầu gốc ở giữa sọ, mắt một con gốc ở tâm, vây trước gốc ở vai, chìa sang +X.
Hoa văn khắc dùng màu tím RUNE: view-turtle.ts nhận ra màu đó mà cho phát sáng, đừng dùng tím ấy cho thứ khác.
"""
from math import cos, sin, pi, sqrt
from mathutils import Vector
from _lib import mesh, box, lathe, tube, move

A, B, H = 3.75, 3.4, 1.75          # nửa rộng, nửa dài, độ cao vòm
RUNE = 0xb98cff
GROOVE, PLATE, PLATE2, EDGE = 0x33554a, 0x5d9b5c, 0x74b062, 0x8fae72
BELLY, BELLY2 = 0xf6dc93, 0xe4bd70
SKIN, SKIN2, SPOT, CHIN = 0x6fae8c, 0x4f8c74, 0x9ccda6, 0xefdca0
STONE, STONE2, STONE3, MOSS = 0xd6d0b2, 0xb9b69c, 0x9da08c, 0x6fb257


def dome(x, y):
    q = (x / A) ** 2 + (y / B) ** 2
    return H * max(0.0, 1 - q) ** 0.62


def shell_base():
    n = 28
    rings = [(0.0, -0.95), (0.45, -0.9), (0.75, -0.72), (0.93, -0.42), (1.0, -0.12), (1.0, 0.02)]
    rings += [(r, None) for r in (0.95, 0.85, 0.7, 0.52, 0.33, 0.15, 0.0)]
    v, f = [], []
    for r, z in rings:
        for i in range(n):
            a = 2 * pi * i / n
            x, y = A * r * cos(a), B * r * sin(a)
            v.append(Vector((x, y, dome(x, y) - 0.02 if z is None else z)))
    for j in range(len(rings) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            f.append((a, b, b + n, a + n))
    cols = [BELLY, BELLY, BELLY, BELLY, BELLY2, EDGE] + [GROOVE] * 8
    return mesh(v, f, lambda k, c: cols[k // n], angle=60, shade=(0.92, 1.08))


def pad(cx, cy, rx, ry, color, lift=0.17, sides=6, turn=0.0, under=False, low=False, flat=False):
    """tấm mai bo tròn áp lên vòm (under: tấm yếm dưới bụng)"""
    div = 2 if low else 3
    n = sides * div
    out = []
    for i in range(n):
        a = 2 * pi * i / n + turn
        step = 2 * pi / sides
        k = cos(step / 2) / cos((i * step / div) % step - step / 2)
        k = 0.5 * k + 0.5 * (1 if i % div else 0.95)  # bo góc
        out.append((cos(a) * rx * k, sin(a) * ry * k))

    def surf(x, y):
        if under:
            q = sqrt((x / A) ** 2 + (y / B) ** 2)
            pts = [(0, -0.95), (0.45, -0.9), (0.75, -0.72), (0.93, -0.42), (1.0, -0.12)]
            for (r0, z0), (r1, z1) in zip(pts, pts[1:]):
                if q <= r1:
                    return z0 + (z1 - z0) * (q - r0) / (r1 - r0)
            return -0.12
        return dome(x, y)

    v, rings = [], ((1.0, -0.05), (0.86, 0.75), (0.45, 1.08))
    for s, l in rings:
        for dx, dy in out:
            x, y = cx + dx * s, cy + dy * s
            v.append(Vector((x, y, surf(x, y) + (-l if under else l) * lift)))
    if flat:
        rings = rings[:2]
        v = v[:2 * n]
    v.append(Vector((cx, cy, surf(cx, cy) + (-1.15 if under else 1.15) * lift)))
    f = []
    for j in range(len(rings) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            f.append((a, b, b + n, a + n))
    last = (len(rings) - 1) * n
    f += [(last + i, last + (i + 1) % n, len(v) - 1) for i in range(n)]
    if under:
        f = [t[::-1] for t in f]
    return mesh(v, f, color, angle=70, shade=(0.95, 1.08))


def rune(cx, cy, r, lift):
    """vòng khắc hở và chấm giữa, áp lên tấm mai"""
    def p(x, y):
        return (x, y, dome(x, y) + lift)
    path = []
    for i in range(21):
        t = i / 20
        a, k = 0.3 + t * 2 * pi * 1.75, r * (1.05 - 0.9 * t)
        path.append(p(cx + cos(a) * k, cy + sin(a) * k))
    return [tube(path, 0.06, 4, RUNE, angle=100, shade=(1, 1))]


def column(x, y, z, h, broken=False):
    o = [box((0.52, 0.52, 0.16), (x, y, z + 0.08), STONE2, bevel=0.05)]
    o.append(lathe([(0.21, 0.14), (0.185, h * 0.5), (0.17, h)], 9, STONE, at=(x, y, z), angle=50))
    if broken:
        o.append(lathe([(0.17, 0), (0.15, 0.1), (0.06, 0.22)], 7, STONE2, at=(x + 0.02, y, z + h)))
    else:
        o.append(box((0.48, 0.48, 0.17), (x, y, z + h + 0.07), STONE, bevel=0.06))
    return o


def leaf(at, r):
    return lathe([(r * 0.3, -r * 0.45), (r, 0), (r * 0.3, r * 0.45)], 5, 0x5fae4a, at=at, angle=100)


def blob(at, r, color, n=10, squash=1.0, **kw):
    rings = [(r * a, r * b * squash) for a, b in ((0.3, -0.95), (0.92, -0.45), (0.92, 0.45), (0.45, 0.9))]
    return lathe(rings, n - 2, color, at=at, angle=80, **kw)


def temple():
    cy, z = 0.55, 1.62
    o = [box((3.1, 2.5, 0.5), (0, cy, z - 0.06), STONE3, bevel=0.12),
         box((2.75, 2.15, 0.22), (0, cy, z + 0.27), STONE, bevel=0.08),
         box((1.2, 0.4, 0.16), (0, cy - 1.3, z + 0.08), STONE2, bevel=0.05)]
    top = z + 0.36
    for x in (-0.92, 0.92):
        for y in (cy - 0.55, cy + 0.68):
            o += column(x, y, top, 1.5)
    r = top + 1.68
    o.append(box((2.45, 1.85, 0.3), (0, cy + 0.06, r + 0.1), STONE2, bevel=0.09))
    o.append(box((2.15, 1.55, 0.18), (0, cy + 0.06, r + 0.33), STONE, bevel=0.06))
    o.append(lathe([(0.95, 0), (0.93, 0.25), (0.8, 0.52), (0.55, 0.75), (0.28, 0.88), (0.1, 0.92)], 14,
                   lambda i, c: 0x7fb59c if i % 14 % 2 else 0x93c6ab, at=(0, cy + 0.06, r + 0.4), angle=60))
    o.append(lathe([(1.02, 0), (1.02, 0.1), (0.94, 0.14)], 14, STONE, at=(0, cy + 0.06, r + 0.38), angle=50))
    o.append(lathe([(0.08, 0), (0.2, 0.22), (0.02, 0.62)], 6, RUNE, at=(0, cy + 0.06, r + 1.3), angle=20, shade=(1, 1)))
    # viên đá khắc giữa trán đền
    o.append(lathe([(0.02, -0.17), (0.15, 0), (0.02, 0.17)], 6, RUNE, at=(0, cy - 0.88, r + 0.1), angle=20, shade=(1, 1)))
    # cột gãy, khúc cột đổ và cổng đổ một bên
    o += column(1.95, -0.35, 1.2, 0.95, broken=True)
    o.append(tube([(1.55, -1.15, 1.5), (2.25, -1.0, 1.28)], 0.18, 10, STONE2, angle=50))
    o += column(-2.0, 0.0, 1.15, 1.35)
    o += column(-2.0, 0.95, 1.1, 0.7, broken=True)
    for x, y, zz, s in ((-0.75, cy - 0.3, r + 0.62, 0.3), (0.55, cy + 0.4, r + 0.95, 0.24), (1.3, cy - 0.9, z + 0.33, 0.34),
                        (-1.35, cy - 0.85, z + 0.25, 0.28), (-1.2, cy + 0.9, z + 0.3, 0.4), (0.92, cy - 0.55, top + 0.05, 0.22)):
        o.append(blob((x, y, zz), s, MOSS, 9, 0.45))
    # dây leo quấn cột và rủ từ mái
    o.append(tube([(-0.92 + cos(t * 1.9) * 0.24, cy - 0.55 + sin(t * 1.9) * 0.24, top + t * 0.28) for t in range(7)], 0.05, 4, 0x3f8a45))
    for x, l in ((0.7, 0.8), (1.02, 0.5), (-0.45, 0.45)):
        path = [(x + sin(i * 1.7) * 0.05, cy - 0.9, r - i * l / 2) for i in range(3)]
        o.append(tube(path, 0.04, 4, 0x3f8a45))
        for i in (1, 2):
            o.append(leaf(path[i], 0.11))
    return o


def tree(x, y, s):
    z = dome(x, y)
    o = [tube([(x, y, z - 0.1), (x + 0.05 * s, y, z + 0.5 * s), (x, y, z + 0.85 * s)], 0.11 * s, 7, 0x8a6648)]
    for dx, dy, dz, r, c in ((0, 0, 1.15, 0.56, 0x4f9e4c), (0.34, -0.14, 0.92, 0.36, 0x6cba55), (-0.34, 0.06, 0.98, 0.38, 0x5aad62), (0.04, 0.1, 1.55, 0.34, 0x7cc75c)):
        o.append(blob((x + dx * s, y + dy * s, z + dz * s), r * s, c, 9, 0.88))
    return o


def shell():
    o = [shell_base()]
    # sống giữa, hai hàng sườn, viền mép
    for y, ry in ((-2.15, 0.72), (-0.55, 0.85), (1.15, 0.85), (2.55, 0.6)):
        o.append(pad(0, y, 0.98, ry, PLATE2))
    for s in (-1, 1):
        for x, y, rx, ry in ((1.85, -1.65, 0.85, 0.75), (2.25, -0.05, 0.92, 0.85), (2.1, 1.55, 0.85, 0.75), (1.0, 2.2, 0.55, 0.55)):
            o.append(pad(s * x, y, rx, ry, PLATE, turn=pi / 6))
    m = 22
    for i in range(m):
        a = 2 * pi * (i + 0.5) / m
        if sin(a) > 0.55:  # mép sau không ai thấy
            continue
        o.append(pad(A * 0.9 * cos(a), B * 0.9 * sin(a), 0.36, 0.36, EDGE if i % 2 else PLATE2, lift=0.11, sides=4, turn=a, low=True))
    # yếm: hai hàng tấm kem dưới bụng, lộ ra khi bị lật
    for y in (-1.9, -0.65, 0.65, 1.9):
        for s in (-1, 1):
            o.append(pad(s * 0.82, y, 0.8, 0.62, BELLY if (y > 0) == (s > 0) else 0xfbe7ab, lift=0.1, sides=4, turn=pi / 4, under=True, low=True, flat=True))
    for x, y in ((1.85, -1.65), (-1.85, -1.65), (2.25, -0.05), (-2.25, -0.05), (0, -2.15)):
        o += rune(x, y, 0.45, 0.22)
    for x, y, r in ((-1.0, -1.35, 0.5), (1.15, -1.3, 0.32), (2.7, 0.8, 0.42), (-2.8, -0.9, 0.36), (0.6, 2.2, 0.5), (-1.5, 2.0, 0.45)):
        o.append(blob((x, y, dome(x, y) + 0.05), r, MOSS, 10, 0.4))
    o += temple()
    o += tree(-2.25, 1.6, 0.95) + tree(2.35, 1.25, 1.1)
    for x, y in ((2.6, -1.2), (-2.55, 0.6), (-1.6, -2.2)):
        k = sqrt((x / A) ** 2 + (y / B) ** 2)
        path = [(x * (1 + (1.04 / k - 1) * t), y * (1 + (1.04 / k - 1) * t), dome(x * (1 + (0.98 / k - 1) * t), y * (1 + (0.98 / k - 1) * t)) + 0.17 - 0.3 * t ** 3) for t in (i / 4 for i in range(5))]
        o.append(tube(path, 0.055, 4, 0x3f8a45))
        for i in (1, 2, 3, 4):
            o.append(leaf(path[i], 0.16))
    # hai vây sau nhỏ và đuôi: dính liền mai
    for s in (-1, 1):
        o += flipper(0.5, (s * 2.45, 2.35, -0.3), s, 0.9, n=10, m=6, spots=False)
    o.append(tube([(0, 3.1, -0.3), (0, 3.7, -0.35), (0, 4.05, -0.3)], 0.2, 8, SKIN2))
    return o


def loft(rows, color, **kw):
    n = len(rows[0])
    v = [p for r in rows for p in r]
    f = []
    for j in range(len(rows) - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            f.append((a, b, b + n, a + n))
    f += [tuple(reversed(range(n))), tuple(range((len(rows) - 1) * n, len(rows) * n))]
    return mesh(v, f, color, angle=75, **kw)


def flipper(scale=1.0, at=(0, 0, 0), side=1, swing=0.0, n=18, m=12, spots=True):
    """vây mái chèo từ vai chìa sang +X (side), xuôi ra sau; mặt trên xanh, bụng kem"""
    rows = []
    L = 3.3
    c, s = cos(swing), sin(swing)

    def place(x, y, z):
        x, y = x * c - y * s, x * s + y * c
        return Vector((at[0] + side * x * scale, at[1] + y * scale, at[2] + z * scale))

    for j in range(m):
        u = j / (m - 1)
        w = 0.42 + 0.72 * sin(pi * min(1.0, u * 0.86)) ** 1.4 if u < 1 else 0.1
        th = 0.26 * (1 - 0.75 * u) if u < 1 else 0.02
        sweep = 1.45 * u * u - 0.15 * u
        row = [place(L * u, sweep + cos(a) * w * 0.62, sin(a) * th) for a in (2 * pi * i / n for i in range(n))]
        rows.append(row[::side])
    out = [loft(rows, lambda k, p: BELLY if p.z < at[2] - 0.02 * scale else (SKIN2 if min(k % n, (n // 2 - 1 - k % n) % n) < 2 else SKIN), shade=(0.95, 1.08))]
    for u, dy, r in ((0.28, -0.1, 0.2), (0.45, 0.2, 0.16), (0.6, -0.12, 0.17), (0.74, 0.1, 0.12), (0.4, -0.32, 0.11)) if spots else ():
        th = 0.26 * (1 - 0.75 * u)
        p = place(L * u, 1.45 * u * u - 0.15 * u + dy, th * sqrt(max(0, 1 - (dy / 0.6) ** 2)))
        out.append(blob(p, r * scale, SPOT, 8, 0.25, shade=(1, 1)))
    return out


def ellipsoid(c, rx, ry, rz, color, n=14, m=8, **kw):
    rows = []
    for j in range(m + 1):
        t = -pi / 2 + pi * j / m
        k = max(cos(t), 0.03)
        rows.append([Vector((c[0] + rx * k * cos(a), c[1] + ry * k * sin(a), c[2] + rz * sin(t))) for a in (2 * pi * i / n for i in range(n))])
    return loft(rows, color, **kw)


def stone(at, half, color, rot):
    """viên đá cuội bo tròn: siêu elip, không mặt phẳng"""
    def f(v, e):
        return abs(v) ** e * (1 if v >= 0 else -1)
    n, m, rows = 12, 6, []
    for j in range(m + 1):
        t = -pi / 2 + pi * j / m
        k = max(f(cos(t), 0.75), 0.04)
        rows.append(move([(half[0] * k * f(cos(a), 0.8), half[1] * k * f(sin(a), 0.8), half[2] * f(sin(t), 0.75)) for a in (2 * pi * i / n for i in range(n))], at, rot))
    return loft(rows, color)


def head():
    def skin(k, p):
        if p.z < -0.42:
            return CHIN
        return SKIN2 if p.z > 0.75 and abs(p.x) < 0.55 else SKIN
    o = [ellipsoid((0, 0.05, 0.05), 1.18, 1.15, 1.02, skin, n=24, m=13)]
    # mõm và mỏ cong hiền
    o.append(ellipsoid((0, -0.82, -0.22), 0.82, 0.66, 0.5, SKIN, n=24, m=8, shade=(0.95, 1.08)))
    o.append(ellipsoid((0, -0.78, -0.52), 0.74, 0.68, 0.3, CHIN, n=24, m=6, shade=(0.9, 1.05)))
    smile = [(x, -1.43 + 0.55 * (x / 0.75) ** 2, -0.44 + 0.2 * (x / 0.75) ** 2) for x in (i * 0.075 for i in range(-10, 11))]
    o.append(tube(smile, 0.05, 5, 0x2f5446))
    for s in (-1, 1):
        o.append(ellipsoid((s * 0.19, -1.4, 0.03), 0.06, 0.05, 0.045, 0x2f5446, n=6, m=4))
        # hốc mắt và lông mày đá
        o.append(ellipsoid((s * 0.62, -0.82, 0.27), 0.47, 0.22, 0.45, SKIN2, n=20, m=6))
        brow = [(0.14, -1.14, 0.66), (0.45, -1.19, 0.83), (0.8, -1.05, 0.86), (1.08, -0.72, 0.7)]
        for (x, y, z), size, tilt, c in zip(brow, (0.34, 0.42, 0.4, 0.3), (-0.45, -0.18, 0.15, 0.45), (STONE2, STONE, STONE, STONE2)):
            o.append(stone((s * x, y, z), (size * 0.54, 0.2, size * 0.37), c, (0, s * tilt, s * 0.3 * (x > 0.6))))
        o.append(blob((s * 0.95, -0.35, -0.3), 0.16, SPOT, 8, 0.6))
    for x, y, r in ((0, -0.3, 0.3), (-0.55, 0.1, 0.2), (0.6, 0.25, 0.17)):
        z = 0.05 + 1.02 * sqrt(max(0, 1 - (x / 1.18) ** 2 - ((y - 0.05) / 1.15) ** 2))
        o.append(ellipsoid((x, y, z - 0.02), r, r, r * 0.3, SPOT if x else MOSS, n=14, m=5))
    o.append(lathe([(0.02, -0.2), (0.16, 0), (0.02, 0.2)], 6, RUNE, at=(0, -0.99, 0.66), angle=20, shade=(1, 1)))
    return o


def neck():
    rows, n = [], 14
    for j in range(9):
        u = j / 8
        r = 0.8 - 0.1 * u + (0.045 if j % 2 else -0.025)
        rows.append([Vector((r * cos(a), -u, r * 0.92 * sin(a))) for a in (2 * pi * i / n for i in range(n))])
    return [loft(rows, lambda k, p: CHIN if p.z < -0.35 else (SKIN if (k // n) % 2 else SKIN2), shade=(0.92, 1.08))]


EX, EY, EZ = 0.37, 0.17, 0.38


def bulge(x, z):
    return -EY * sqrt(max(0.0, 1 - (x / EX) ** 2 - (z / EZ) ** 2))


def cap(cx, cz, rx, rz, lift, color, n, rings):
    v = [Vector((cx, bulge(cx, cz) - lift, cz))]
    for j in range(1, rings + 1):
        k = j / rings
        for i in range(n):
            x, z = cx + rx * k * cos(2 * pi * i / n), cz + rz * k * sin(2 * pi * i / n)
            v.append(Vector((x, bulge(x, z) - lift, z)))
    f = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for j in range(rings - 1):
        a, b = 1 + j * n, 1 + (j + 1) * n
        f += [(a + i, b + i, b + (i + 1) % n, a + (i + 1) % n) for i in range(n)]
    return mesh(v, f, color, angle=80, shade=(1, 1))


def eye():
    return [cap(0, 0, EX, EZ, 0, 0xfff2b0, 40, 3),
            cap(0, -0.05, 0.22, 0.25, 0.014, 0x14303a, 32, 2),
            cap(0.075, 0.055, 0.085, 0.095, 0.028, 0xffffff, 20, 2),
            cap(-0.075, -0.17, 0.038, 0.038, 0.028, 0xffffff, 10, 1)]


def lids():
    """hai mí sụp lúc mệt: gốc ở ngang đỉnh mắt để game kéo mí xuống bằng scale"""
    o, nu, nv = [], 12, 3
    for s in (-1, 1):
        rows = []
        for j in range(nv + 1):
            row = []
            for i in range(nu + 1):
                u = -cos(pi * i / nu) * 0.995
                top = EZ * 1.08 * sqrt(1 - u * u)
                low = min(top, 0.05 - 0.09 * s * u)
                x, z = EX * 1.08 * u, low + (top - low) * j / nv
                y = -(EY + 0.06) * sqrt(max(0.0, 1 - (x / (EX * 1.1)) ** 2 - (z / (EZ * 1.1)) ** 2))
                row.append(Vector((s * 0.62 + x, y, z - 0.37)))
            rows.append(row)
        v = [p for r_ in rows for p in r_]
        f = []
        for j in range(nv):
            for i in range(nu):
                a = j * (nu + 1) + i
                f.append((a, a + 1, a + nu + 2, a + nu + 1))
        o.append(mesh(v, f, SKIN2, angle=80, shade=(1, 1.1)))
        o.append(tube(rows[0], 0.035, 5, 0x2f5446, angle=80))
    return o


def build():
    return {'giantTurtle': shell(), 'giantTurtleNeck': neck(), 'giantTurtleHead': head(),
            'giantTurtleEye': eye(), 'giantTurtleLid': lids(), 'giantTurtleFin': flipper()}
