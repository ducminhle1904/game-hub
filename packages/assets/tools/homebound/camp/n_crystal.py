"""Cụm tinh thể. Mẫu thật: cụm thạch anh mọc trong hốc đá.

Gốc ở tâm đáy, mặt trước -Y. Mét. Cỏ cao tới 0,5 m nên phần đẹp nằm trên mức đó.
| Khối lớn       | cỡ                       | chạm vào        | màu                  |
| tảng đá đế     | 1,3 × 0,48 × 1,1         | đất             | tím sẫm, nóc sáng    |
| cây chính      | Ø 0,36, ngọn ở 1,5       | đá              | trắng (game nhuộm)   |
| sáu cây phụ    | Ø 0,13..0,27, dài 0,5..1,05 | đá           | trắng xám            |
| mầm            | Ø 0,08, dài 0,2          | miệng nứt       | trắng                |
Tinh thể là lăng trụ sáu cạnh đầu vát lệch; mỗi mặt một sắc xám rất nhạt để nhuộm xong vẫn tách mặt.
"""
from _kit import *

ROCK, ROCK_HI, ROCK_D, STUB = 0x5a3f80, 0x8a6cb4, 0x3b2a58, 0x8fc4e8
# sắc từng mặt: sáng, tối, vừa xen nhau
FACES = (0xffffff, 0xb4b4b4, 0xe6e6e6, 0xf6f6f6, 0x9c9c9c, 0xd0d0d0)

# (gốc x, y, z), (ngả theo x, theo y) tính bằng độ, bán kính, dài, xoay
CRYSTALS = [((0.0, 0.04, 0.14), (7, -3), 0.19, 1.4, 10),
            ((0.17, -0.02, 0.2), (36, -6), 0.125, 0.92, 35),
            ((-0.18, 0.02, 0.2), (-32, 2), 0.135, 1.04, 0),
            ((-0.06, -0.15, 0.22), (-16, -30), 0.095, 0.72, 22),
            ((0.06, 0.18, 0.22), (10, 30), 0.11, 0.9, 48),
            ((0.17, -0.17, 0.18), (30, -36), 0.075, 0.56, 5),
            ((-0.2, 0.17, 0.2), (-30, 30), 0.08, 0.6, 15)]


def prism(base, lean, r, h, turn=0.0, color=None, bevel=0.0, cap=True, n=6, seed=1):
    """Lăng trụ sáu cạnh, đỉnh lệch tâm và vai cao thấp khác nhau."""
    rnd = random.Random(seed)
    a = [math.radians(turn) + math.tau * i / n for i in range(n)]
    tip = min(r * 1.9, h * 0.4)
    v = [(r * 0.82 * math.cos(t), r * 0.82 * math.sin(t), 0) for t in a]
    v += [(r * math.cos(t), r * math.sin(t), h - tip + r * 0.45 * math.cos(t - 0.7)) for t in a]
    v.append((r * 0.34, r * 0.16, h))
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)]
    if cap:
        f.append(tuple(reversed(range(n))))
    k = rnd.randrange(6)
    if color is None:
        col = lambda i, c: FACES[(i + k) % 6] if i < n else FACES[(i + k + 3) % 6]
    else:
        col = lambda i, c: color if i < n else tint(color, 1.2)
    o = mesh(v, f, col, bevel=bevel, angle=20, shade=(0.9, 1.12))
    o.matrix_basis = Matrix.Translation(base) @ Euler((math.radians(-lean[1]), math.radians(lean[0]), 0)).to_matrix().to_4x4()
    return o


def stone(at, size, color, seed, n=7, m=4, top=None, tilt=0.0):
    """Cục đá mặt phẳng, đáy cắt bằng ở z = 0."""
    rnd = random.Random(seed)
    k = [[0.82 + 0.3 * rnd.random() for _ in range(n)] for _ in range(m)]
    rings = [(math.sin(math.pi * (j + 0.7) / (m + 0.4)), -math.cos(math.pi * (j + 0.7) / (m + 0.4))) for j in range(m)]
    mtx = Matrix.Translation(at) @ Matrix.Rotation(rnd.random() * 6, 4, 'Z') @ Matrix.Diagonal((size[0], size[1], size[2], 1))
    v = []
    for j, (r, z) in enumerate(rings):
        for i in range(n):
            t = math.tau * i / n
            p = mtx @ Vector((r * k[j][i] * math.cos(t), r * k[j][i] * math.sin(t), z))
            p.z += tilt * (p.x - at[0]) * (j / (m - 1))  # nóc vát lệch
            p.z = max(p.z, 0.0)
            v.append(p)
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]
    f += [tuple(range((m - 1) * n, m * n)), tuple(reversed(range(n)))]
    hi = max(p.z for p in v)
    return mesh(v, f, color if top is None else (lambda i, c: top if c.z > hi * 0.82 else color), angle=22, shade=(0.8, 1.15))


def base():
    """Lõi thấp ở giữa và vành đá nứt miệng quanh gốc tinh thể."""
    o = [stone((0, 0.02, 0.16), (0.46, 0.4, 0.3), ROCK_D, 2)]
    for i, (p, sz, c) in enumerate((((-0.4, -0.14, 0.2), (0.27, 0.25, 0.44), ROCK), ((0.02, -0.34, 0.14), (0.33, 0.23, 0.27), ROCK),
                                    ((0.41, -0.1, 0.18), (0.25, 0.28, 0.33), ROCK), ((0.23, 0.31, 0.22), (0.31, 0.24, 0.42), ROCK),
                                    ((-0.27, 0.3, 0.2), (0.3, 0.25, 0.36), ROCK_D))):
        o.append(stone(p, sz, c, 11 + i, n=5 + i % 3, top=ROCK_HI, tilt=(0.3, -0.22, 0.26, -0.18, 0.2)[i]))
    return o


# mầm quanh miệng nứt: (x, y), ngả x, ngả y, dài
BUDS = [((-0.42, -0.14), -28, -12, 0.24), ((-0.3, -0.24), -8, -34, 0.18), ((-0.1, -0.36), -14, -30, 0.2), ((0.09, -0.36), 12, -36, 0.26),
        ((0.34, -0.17), 30, -20, 0.22), ((0.43, -0.03), 38, 4, 0.18), ((0.27, 0.3), 24, 28, 0.2), ((-0.24, 0.3), -20, 30, 0.22)]


def seat(parts, x, y):
    """Mặt đá cao nhất ngay dưới (x, y), để mầm cắm vào đá."""
    best = 0.0
    for o in parts:
        hit = BVHTree.FromPolygons([v.co for v in o.data.vertices], [list(q.vertices) for q in o.data.polygons]).ray_cast(Vector((x, y, 3)), Vector((0, 0, -1)))[0]
        if hit:
            best = max(best, hit.z)
    return best


def near():
    glow = [prism(p, l, r, h, t, bevel=0.012 if r > 0.1 else 0.008, seed=i) for i, (p, l, r, h, t) in enumerate(CRYSTALS)]
    rocks = base()
    glow += [prism((x, y, seat(rocks, x, y) - 0.03), (lx, ly), 0.048, h, 20 * i, cap=False, seed=30 + i) for i, ((x, y), lx, ly, h) in enumerate(BUDS)]
    return finish(rocks, reach=0.18, ground=True), glow


def far():
    body = [stone(p, s, c, 60 + i, 5, 2) for i, (p, s, c) in enumerate((((-0.34, -0.1, 0.18), (0.36, 0.34, 0.42), ROCK), ((0.34, -0.12, 0.17), (0.34, 0.34, 0.4), ROCK),
                                                                          ((0.02, 0.3, 0.2), (0.44, 0.32, 0.46), ROCK_D), ((0.0, -0.3, 0.12), (0.34, 0.26, 0.3), ROCK)))]
    glow = [prism(p, l, r * 1.1, h, t, cap=False, seed=i) for i, (p, l, r, h, t) in enumerate(CRYSTALS[:5]) if i != 3]
    return body, glow


def dry():
    o = [stone((0, 0.02, 0.07), (0.46, 0.4, 0.16), ROCK_D, 2, 6, 3)]
    for i, (x, y, c) in enumerate(((-0.42, -0.14, ROCK), (0.04, -0.36, ROCK), (0.42, -0.06, ROCK), (0.06, 0.34, ROCK_D))):
        o.append(stone((x, y, 0.08), (0.28, 0.25, 0.19), c, 11 + i, 6, 3, ROCK_HI))
    for i, (p, l, r, h, t) in enumerate(CRYSTALS[:4]):
        # gốc gãy: cụt, miệng vỡ chéo
        o.append(prism((p[0] * 1.2, p[1] * 1.2, 0.08), (l[0] * 0.5, l[1] * 0.5), r * 0.75, 0.24 + 0.03 * (i % 2), t, STUB, cap=False, n=5, seed=i))
    return finish(o, reach=0.16, ground=True)


def build():
    body, glow = near()
    far_body, far_glow = far()
    return {'n_crystal': body, 'n_crystalGlow': glow, 'n_crystal~far': far_body, 'n_crystalGlow~far': far_glow, 'n_crystal~dry': dry()}
