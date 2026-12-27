"""Mạch quặng cam. Mẫu thật: khối bornit và vàng tự nhiên trong khe đá phiến.

Gốc ở tâm đáy, mặt trước -Y. Mét. Người đứng đào, camera cách 3,5..5 m.
| Khối lớn   | rộng × cao × sâu   | chạm vào        | màu                        |
| phiến cao  | 0,70 × 1,25 × 0,75 | đất, khe        | xanh xám, mặt trên sáng    |
| phiến trái | 0,62 × 0,88 × 0,80 | đất, khe        | xanh xám                   |
| phiến con  | 0,50 × 0,58 × 0,55 | phiến cao       | xanh xám sẫm               |
| lòng khe   | chéo giữa hai phiến lớn | hai phiến  | nâu cam sẫm                |
| ba khối quặng | dài 0,66 / 0,52 / 0,38 | gốc cắm trong khe | cam, mặt hứng sáng vàng |
Đá mặt phẳng cạnh gắt, đáy loe, cùng nghiêng sang phải. Hai mảnh quặng vỡ dưới chân.
"""
from _kit import *

ROCK, ROCK_HI, ROCK_D = 0x8c9cad, 0xcbd8df, 0x718093
ORE, GOLD, SEAM, DIM = 0xf08a2e, 0xffc04a, 0x9a4f22, 0xb8743f


def facet(v, f, side, top, up=0.5, shade=(0.86, 1.08)):
    """Khối mặt phẳng cạnh gắt: mặt ngửa hơn `up` tô màu sáng."""
    cols = []
    for q in f:
        p = [Vector(v[i]) for i in q]
        n = sum((p[i].cross(p[(i + 1) % len(p)]) for i in range(len(p))), Vector()).normalized()
        cols.append(top if n.z > up else side)
    return mesh(v, f, lambda i, c: cols[i], angle=1, shade=shade)


def stack(rings, side, top, up=0.5, **kw):
    """Nối các vòng điểm cùng số cạnh từ dưới lên, đóng hai đầu."""
    n, m = len(rings[0]), len(rings)
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(m - 1) for i in range(n)]
    f += [tuple(range((m - 1) * n, m * n)), tuple(reversed(range(n)))]
    return facet([p for r in rings for p in r], f, side, top, up, **kw)


def slab(at, w, d, h, lean, seed, color=ROCK, top=ROCK_HI, n=6, mid=True, slope=0.22):
    """Phiến đá: đáy loe, đỉnh hẹp vát nghiêng, ngả sang phải `lean` mét."""
    rnd = random.Random(seed)
    k = [0.78 + 0.42 * rnd.random() for _ in range(n)]
    ang = [math.tau * (i + 0.5) / n + 0.3 * (rnd.random() - 0.5) for i in range(n)]
    rings = []
    for t, s in ((0, 1.0), (0.34, 0.9), (0.72, 0.8), (1, 0.6)) if mid else ((0, 1.0), (1, 0.62)):
        ring = []
        for i, a in enumerate(ang):
            j = 0.82 + 0.36 * rnd.random() if 0 < t < 1 else 1.0  # vòng giữa gồ ghề cho mặt đá gãy
            x, y = s * j * k[i] * w / 2 * math.cos(a), s * j * k[i] * d / 2 * math.sin(a)
            z = h * t - slope * x * t + (0.22 * (rnd.random() - 0.5) if 0 < t < 1 else 0)
            ring.append((at[0] + x + lean * t, at[1] + y, max(at[2] + z, 0.0)))
        rings.append(ring)
    return stack(rings, color, top, 0.45)


def ore_block(base, aim, length, r, n=6, turn=0.0, color=ORE, top=GOLD, simple=False):
    """Khối quặng đa diện vát: thân lăng trụ, đầu cắt chéo."""
    m = Matrix.Translation(base) @ Vector((0, 0, 1)).rotation_difference(Vector(aim).normalized()).to_matrix().to_4x4()
    spec = ((0.8, 0), (0.72, 1)) if simple else ((0.82, 0), (1.0, 0.68), (0.6, 1))
    rings = []
    for k, t in spec:
        ring = []
        for i in range(n):
            a = turn + math.tau * i / n
            ring.append(m @ Vector((r * k * math.cos(a), r * k * math.sin(a) * 0.82, length * t + 0.22 * r * math.cos(a) * t)))
        rings.append(ring)
    return stack(rings, color, top, 0.02, shade=(1.05, 1.25))


AIM = (-0.34, -0.5, 0.8)  # ba khối quặng cùng một hướng
BIG = ((-0.08, -0.17, 0.42), 0.66, 0.2)
MID = ((0.03, -0.14, 0.76), 0.5, 0.145)
SMALL = ((-0.18, -0.29, 0.17), 0.38, 0.11)


def near():
    o = [slab((0.2, 0.08, 0), 0.74, 0.78, 1.2, 0.24, 4),
         slab((-0.52, 0.02, 0), 0.68, 0.84, 0.86, 0.22, 9, slope=0.34),
         slab((0.6, -0.2, 0), 0.52, 0.56, 0.58, 0.14, 12, ROCK_D, ROCK),
         slab((-0.14, 0.08, 0), 0.4, 0.56, 0.88, 0.25, 2, SEAM, SEAM, mid=False)]
    o += [ore_block(p, AIM, h, r, turn=0.4 + i) for i, (p, h, r) in enumerate((BIG, MID, SMALL))]
    # bốn mảnh nhỏ bám theo khe
    o += [ore_block(p, a, h, r, 5, i, simple=False) for i, (p, a, h, r) in enumerate((
        ((-0.25, -0.26, 0.09), (-0.6, -0.4, 0.55), 0.19, 0.075), ((-0.06, -0.27, 0.36), (0.3, -0.7, 0.6), 0.17, 0.065),
        ((0.05, -0.17, 0.64), (0.3, -0.7, 0.55), 0.18, 0.07), ((0.1, -0.02, 0.9), (-0.1, -0.2, 1), 0.2, 0.075)))]
    # hai mảnh quặng vỡ dưới chân
    o += [ore_block((-0.56, -0.36, 0.06), (0.9, -0.2, 0.25), 0.26, 0.1, 5, 1), ore_block((0.06, -0.28, 0.06), (0.7, 0.3, 0.2), 0.2, 0.08, 5, 2)]
    return finish(o, reach=0.2, dark=0.5, edge=1.0, ground=True)


def far():
    o = [slab((0.2, 0.08, 0), 0.76, 0.78, 1.2, 0.24, 4, n=4), slab((-0.52, 0.02, 0), 0.72, 0.84, 0.86, 0.22, 9, n=4, slope=0.34),
         slab((0.6, -0.2, 0), 0.54, 0.56, 0.58, 0.14, 12, ROCK_D, ROCK, n=4), slab((-0.14, 0.08, 0), 0.42, 0.56, 0.88, 0.25, 2, SEAM, SEAM, n=4, mid=False)]
    o += [ore_block((p[0], p[1] + 0.06, p[2]), AIM, h, r * 1.1, 5, i, simple=True) for i, (p, h, r) in enumerate((BIG, MID, SMALL))]
    return o


def dry():
    o = [slab((0.24, 0.1, 0), 0.72, 0.7, 0.36, 0.08, 4, slope=0.2), slab((-0.48, 0.02, 0), 0.62, 0.74, 0.27, 0.07, 9, slope=0.25),
         slab((0.54, -0.28, 0), 0.4, 0.42, 0.18, 0.04, 12, ROCK_D, ROCK, mid=False), slab((-0.1, 0.04, 0), 0.38, 0.6, 0.13, 0.03, 2, SEAM, SEAM, mid=False)]
    o += [ore_block(p, a, h, r, 5, i, DIM, DIM, True) for i, (p, a, h, r) in enumerate((
        ((-0.1, -0.16, 0.06), AIM, 0.18, 0.11), ((-0.04, 0.06, 0.06), (0.2, -0.2, 1), 0.14, 0.08), ((-0.24, -0.24, 0.05), (0.8, -0.2, 0.2), 0.16, 0.07)))]
    return finish(o, reach=0.16, edge=1.0, ground=True)


def build():
    return {'n_ore': near(), 'n_ore~far': far(), 'n_ore~dry': dry()}
