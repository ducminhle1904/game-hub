"""Đường đèo tầng 2: cọc tiêu, mâm đá xoay, tảng lăn, vách, mép đèo, thông. Mặt trước quay ra +Z của game.

| Node | Gốc | Ghi chú |
|---|---|---|
| marker, marker_glow | chân cọc | cọc tiêu đá cao 2 m, chỏm mái đá đen, quấn dây thiêng treo giấy trắng, mũi tên đá chỉ +X; glow là nét khắc và viên ngọc, sáng lên khi kiệu đã qua mốc |
| turn_base | tâm mâm | vành đá cố định bán kính 2,35 m, cao 0,14 m, có bốn khấc ngang cửa đường |
| turn_straight, turn_straight_glow | tâm mâm | mâm xoay bán kính 1,95 m, rãnh đi thẳng theo trục X; glow là lòng rãnh |
| turn_curve, turn_curve_glow | tâm mâm | cùng mâm, rãnh cong nối -X với +Z của game; xoay mâm quanh Y từng nấc 90 độ |
| boulder | tâm tảng | tảng đá lăn bán kính 1 m, mảng rêu, mảng bạc và mảng sẫm lệch nhau nên lăn là thấy |
| cliff_a, cliff_b | giữa chân vách | vách đá rộng 6 m, cao 4,6 và 5,6 m, lưng phẳng ở z = -1; xếp so le cho hết lặp |
| ledge | giữa mép | mép đèo rộng 6 m: mặt trên ngang y = 0, đá tụt xuống 3,2 m về phía +Z |
| pine, pine_top | gốc cây | thông núi cao 7 m, tán bốn tầng. Tô trắng xám như cây rìa ở forest.glb: nhân màu vỏ, màu lá của tầng |
Mâm dày 0,1 m trên mặt sàn: người đi ngang như đi trên sàn, không cần hộp chắn.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c4 import *
from forest._wood import lump

ROCK, ROCK_D, ROCK_L, SNOWY, MOSS = 0x7d8798, 0x6a7386, 0x929cad, 0xd4dde6, 0x66806e
PALE, PALE_D, GREENS = 0xe6e6e6, 0xb4b4b4, (0x8e8e8e, 0xc8c8c8, 0xffffff)
ON = {'foot': ['ground'], 'shaft': ['foot'], 'arrow': ['shaft'], 'ring': ['ground']}


def marker():
    out = [named('foot', rock(random.Random(3), (0, 0, -0.007), (0.95, 0.8, 0.36), STONE_D, n=7, top=MOSS)), named('shaft', lathe([(0.34, 0.2), (0.3, 1.1), (0.26, 1.16)], 4, STONE, phase=0.5, top=True, angle=25)), lathe([(0.34, 1.1), (0.42, 1.16), (0.38, 1.24), (0.05, 1.5)], 4, lambda i, p: LACQ if i < 4 else LACQ_L, phase=0.5, bottom=True, top=False, angle=25),
           lathe([(0.3, 0.5), (0.38, 0.55), (0.3, 0.6)], 4, lambda i, p: STRAW if i % 2 else STRAW_D, phase=0.5, top=False, angle=25), shide((-0.13, -0.26, 0.55), 0.42), shide((0.15, -0.26, 0.55), 0.42)]
    out.append(named('arrow', prism([(-0.5, 0.72), (0.4, 0.72), (0.4, 0.62), (0.78, 0.83), (0.4, 1.04), (0.4, 0.94), (-0.5, 0.94), (-0.38, 0.83)], 0.12, STONE_L, at=(0, -0.26, 0), rot=(-0.06, 0, 0))))
    for s, r in ((-1, 0.2), (1, 0.15)):
        out.append(lump(f'pebble{s}', (s * 0.42, -0.3 * s, r * 0.5), (r * 1.3, r, r), (STONE_D, STONE, STONE_L), 20 + s, sub=0))
    glow = [stroke([(-0.3, 0.83), (0.5, 0.83)], 0.07, WHITE, at=(0, -0.33, 0), depth=0.04, rot=(-0.06, 0, 0), shade=FLAT), ball(0.1, (0, 0, 1.53), WHITE, s=(1, 1, 1.3), n=6, m=4, shade=FLAT)]
    return put(out, s=1.25), put(glow, s=1.25)


def slab(r, groove, n=32):
    """Mâm đá tròn có rãnh. groove: các điểm giữa rãnh (x, y); mặt đá lát rẻ quạt bao quanh, rãnh là nét tối nằm trên."""
    out = [lathe([(r, 0), (r, 0.07), (r - 0.06, 0.1), (r - 0.42, 0.1), (0.001, 0.1)], n, lambda i, p: STONE_D if i < n else STONE_L if i // n == 1 else (STONE, 0x7e8495)[i % n // (2 if i // n == 2 else 4) % 2], top=False, angle=25, shade=FLAT)]
    flat = lambda pts, w, z, c, d: stroke([(x, y) for x, y in pts], w, c, at=(0, 0, z), depth=d, rot=(-math.pi / 2, 0, 0), shade=FLAT)
    out += [flat(groove, 1.02, 0.105, STONE_D, 0.02), flat(groove, 0.8, 0.112, 0x2c3040, 0.02)]
    return out, [flat(groove, 0.3, 0.122, WHITE, 0.016)]


def turn():
    n = 32
    rand = random.Random(8)
    gate = lambda i: i % 8 in (3, 4)
    tone = [rand.choice((ROCK, ROCK_D, ROCK)) for _ in range(n)]
    base = [named('ring', lathe([(2.35, 0), (2.3, 0.1), (2.2, 0.14), (2.06, 0.14), (2.0, 0.1), (2.0, 0.0)], n, lambda i, p: (ROCK_D if i < n else 0xc9a860 if gate((i + 4) % n) else tone[i % n // 2 * 2]), top=False, angle=25, shade=FLAT))]
    for q in range(4):  # bốn cọc thấp hai bên khấc, chỉ chỗ đường nối vào
        for d in (-0.34, 0.34):
            a = q * math.pi / 2 + d
            base.append(lathe([(0.13, 0.1), (0.12, 0.34), (0.04, 0.44)], 5, lambda i, p: SON if p.z > 0.34 else STONE_L, at=(2.18 * math.cos(a), 2.18 * math.sin(a), 0), angle=25))
    # stroke nằm ngửa: trục z của nét thành -y của Blender, tức +z của game
    straight = slab(1.95, [(-1.9, 0), (1.9, 0)])
    arc = [(-1.9, 0.0), (-1.45, 0.05), (-0.9, 0.3), (-0.3, 0.9), (-0.05, 1.45), (0.0, 1.9)]
    curve = slab(1.95, arc)
    return base, straight, curve


def boulder():
    rand = random.Random(44)
    o = ball(0.98, (0, 0, 0), ROCK, n=10, m=7, jag=0.07, rand=rand, shade=(0.96, 1.04), angle=16)
    tone = lambda p: lin(MOSS) if (p.center - Vector((0.5, -0.5, 0.72))).length < 0.62 or (p.center - Vector((-0.75, 0.4, -0.5))).length < 0.5 else lin(SNOWY) if (p.center - Vector((-0.6, -0.72, 0.1))).length < 0.5 else lin(0x414a5c) if (p.center - Vector((0.55, 0.75, 0.1))).length < 0.55 or (p.center - Vector((0.1, -0.5, -0.85))).length < 0.45 else [c * rand.uniform(0.82, 1.16) for c in lin(ROCK)]
    paint(o, tone)
    return [o]


def cliff(seed, H, w=6.0):
    """Vách đá: lưới nửa cột nửa khối, bậc nhô ra dần xuống chân, đỉnh gồ ghề phủ rêu sương."""
    r = random.Random(seed)
    nu, nv = 7, 5
    off = [[r.uniform(-0.3, 0.3) for _ in range(nu + 1)] for _ in range(nv + 1)]
    top = [r.uniform(-0.6, 0.5) for _ in range(nu + 1)]
    for row in off:
        row[0], row[-1] = 0.0, 0.0
    top[0] = top[-1] = 0.0
    def f(u, v):
        i, j = round(u * nu), round(v * nv)
        x = -w / 2 + w * u + (r_x[j][i] if 0 < i < nu else 0)
        return (x, 0.95 * (v ** 0.8) - 0.75 + off[j][i] * (1 if j else 0.6), (H + top[i]) * v)
    r_x = [[r.uniform(-0.2, 0.2) for _ in range(nu + 1)] for _ in range(nv + 1)]
    tone = [r.choice((ROCK, ROCK_D, ROCK, ROCK_L)) for _ in range(nu * nv)]
    out = [named('wall', grid(nu, nv, f, lambda i, p: [c * k for c, k in zip(lin(tone[i]), (1, 1, 1))], angle=10, shade=(0.6, 1.15)))]
    edge = [f(i / nu, 1) for i in range(nu + 1)]
    back = [(x, 1.0, z - 0.15) for x, y, z in edge]
    v = edge + back + [(edge[0][0], 1.0, 0), (edge[-1][0], 1.0, 0)]
    out.append(mesh(v, [(i, i + 1, i + nu + 2, i + nu + 1) for i in range(nu)], lambda i, p: (MOSS, 0x718a78)[i % 2], angle=10))
    for s, col in ((0, 0), (1, nu)):  # hai má hông
        ring = [f(col / nu, j / nv) for j in range(nv + 1)]
        q = ring + [(ring[-1][0], 1.0, ring[-1][2] - 0.15), (ring[0][0], 1.0, 0)]
        out.append(mesh(q, [tuple(range(len(q))) if s else tuple(reversed(range(len(q))))], ROCK_D, angle=10))
    for i in range(3):
        x = -w / 2 + 1.0 + i * 2.0 + r.uniform(-0.4, 0.4)
        out.append(rock(r, (x, -0.82, -0.05), (r.uniform(0.9, 1.5), r.uniform(0.8, 1.1), r.uniform(0.5, 1.1)), ROCK, n=6, m=4, jag=0.2, top=MOSS if i % 2 else ROCK_L))
    return out


def ledge():
    r = random.Random(53)
    nu, rows = 8, ((0.6, 0.0), (0.0, 0.02), (-0.3, -0.35), (-0.5, -1.4), (-0.9, -2.3), (-0.8, -3.2))
    jit = [[(r.uniform(-0.16, 0.16), r.uniform(-0.22, 0.22)) for _ in range(nu + 1)] for _ in rows]
    def f(u, v):
        i, j = round(u * nu), len(rows) - 1 - round(v * (len(rows) - 1))
        y, z = rows[j]
        dx, dy = jit[j][i] if 0 < i < nu else (0, 0)
        return (-3 + 6 * u + dx, y + (dy if j else 0), z + (dx if j > 1 else 0))
    tone = [r.choice((ROCK, ROCK_D, ROCK_L, ROCK)) for _ in range(nu * 5)]
    out = [named('lip', grid(nu, 5, f, lambda i, p: (MOSS, 0x718a78)[i % 2] if i >= nu * 4 else tone[i], angle=12, shade=(0.45, 1.1)))]
    for i, x in enumerate((-2.3, -0.6, 1.5, 2.6)):  # đá cạp mép cho thấy ranh giới
        out.append(rock(r, (x, 0.02, -0.12), (r.uniform(0.5, 0.9), 0.5, r.uniform(0.3, 0.5)), ROCK_L, n=6, m=3, jag=0.18))
    for x in (-1.5, 0.7):
        for k in range(3):
            out.append(leaf((x + 0.08 * k, 0.02, -0.01), -math.pi / 2 + (k - 1) * 0.5, -0.5, 0.6, 0.13, 0x8fae7a))
    return out


def pine():
    bole = [named('bole', limb([(0, 0, 0), (0.06, 0, 0.4), (0.14, 0.02, 2.6), (0.02, 0, 5.2), (0, 0, 6.4)], [0.44, 0.28, 0.22, 0.13, 0.05], 7, PALE, angle=40))]
    for i in range(4):
        a = i * math.pi / 2 + 0.4
        bole.append(limb([(0.15 * math.cos(a), 0.15 * math.sin(a), 0.34), (0.75 * math.cos(a), 0.75 * math.sin(a), -0.03)], [0.14, 0], 4, PALE_D))
    bole.append(limb([(0.1, 0, 1.7), (0.75, -0.2, 2.1)], [0.08, 0.03], 4, PALE_D))
    r, top = random.Random(61), []
    for k, (z, R, h) in enumerate(((1.8, 1.85, 1.5), (3.0, 1.5, 1.4), (4.2, 1.14, 1.4), (5.25, 0.76, 1.55))):
        n = 10
        drop = [r.uniform(0.0, 0.28) + (0.2 if i % 2 else 0) for i in range(n)]
        v = [(R * (1.0 if i % 2 else 0.72) * math.cos(2 * math.pi * i / n + k), R * (1.0 if i % 2 else 0.72) * math.sin(2 * math.pi * i / n + k), z - drop[i]) for i in range(n)] + [(0.1 * (k < 2), 0, z + h), (0.1 * (k < 2), 0, z + 0.25)]
        tone = [r.uniform(0.86, 1.1) for _ in range(n)]
        top.append(named(f'tier{k}', mesh(v, [(i, (i + 1) % n, n) for i in range(n)] + [((i + 1) % n, i, n + 1) for i in range(n)], lambda i, p, tone=tone: [min(1, c * tone[i % n]) for c in lin(GREENS[1] if i < n else GREENS[0])], angle=12, shade=(0.5, 1.3))))
    return bole, top


def build():
    m, mg = marker()
    base, (s, sg), (c, cg) = turn()
    p, pt = pine()
    return {'marker': m, 'marker_glow': mg, 'turn_base': base, 'turn_straight': s, 'turn_straight_glow': sg, 'turn_curve': c, 'turn_curve_glow': cg, 'boulder': boulder(), 'cliff_a': cliff(51, 4.6), 'cliff_b': cliff(52, 5.6), 'ledge': ledge(), 'pine': p, 'pine_top': pt}
