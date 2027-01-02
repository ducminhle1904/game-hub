"""Điện cưới trong hang cáo, tầng 3. Mặt trước quay ra +Z của game.

| Node | Gốc | Ghi chú |
|---|---|---|
| candle, candle_glow | chân đế | nến cưới đỏ loe đầu, quấn vàng, trên đế sơn đen viền vàng, cao 2,1 m; glow là ngọn lửa |
| couplet | giữa thanh treo trên | tranh cuộn kakejiku 0,8 x 2,9 m: trăng đỏ, mặt cáo, sóng seigaiha trên giấy ngà, không có chữ; treo ở y từ 3,4 |
| lamp_hy, lamp_hy_glow | đỉnh dây treo | đèn treo sáu mặt khung sơn đen, mỗi mặt một huy hiệu cáo, tua đỏ; cao 1,5 m |
| stalac_a, stalac_b | chân cột | cột thạch nhũ nối nền với trần, cao 4,6 và 4,2 m, mặt cắt trên tô tối; a đứng riêng, b là cụm ba |
| crystal_a, crystal_b (+ _glow) | giữa chân cụm | cụm ngọc lam cao 1,8 và 1,1 m; glow là lõi sáng thò ra ở đầu và khe |
| feast, feast_glow | giữa chân bàn | bàn tiệc cưới 3,4 x 1,5 m: cá tráp đỏ, bánh dày kagami mochi, bánh hoa, bình và chén rượu cưới, nến |
| plinth, plinth_glow | giữa bệ | bệ đặt kiệu vuông 4,4 m, hai bậc, mặt trên y = 0,3; bốn trụ góc có cáo con đeo yếm đỏ; glow là viền khắc và mặt cáo |
| throne, throne_glow | giữa chân ngai | ngai của Hồ Tinh: ngai sơn đen viền vàng, lưng là chín đuôi đá xoè quạt, rộng 5,6, cao 5 m; glow là chóp chín đuôi và hai viên ngọc |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c4 import *
from forest._wood import lump

CAVE, CAVE_D, CAVE_L, JADE, JADE_L, JADE_D, SILK, SILK_D = 0x5a7080, 0x3f5262, 0x86a0aa, 0x2fa8b8, 0x8ff0f0, 0x1c6a84, 0xc8323a, 0x8a1f30
BRONZE, BRONZE_L, GOLD = 0xcc7040, 0xf29a58, 0xffb048  # ngả đỏ cho hợp đèn lam lục của hang, xem censer.py
FUR, FUR_D = 0xfff0f0, 0xc8a8c0
ON = {'base': ['ground'], 'wax': ['base'], 'table': ['trestle0', 'trestle1'], 'trestle0': ['ground'], 'trestle1': ['ground'], 'step0': ['ground'], 'step1': ['step0'], 'dais': ['ground'], 'seat': ['dais'], 'back': ['seat'], **{f'tail{i}': ['back'] for i in range(9)},
      'silk': ['bar_hi', 'bar_lo'], 'colA': ['ground'], 'rootA': ['ground'], 'rootB': ['ground']}


def candle():
    out = [named('base', lathe([(0.42, 0), (0.44, 0.1), (0.26, 0.18), (0.16, 0.36), (0.4, 0.5), (0.42, 0.56), (0.2, 0.56)], 8, lambda i, p: GOLD if i // 8 in (1, 4) else LACQ_L if i // 8 in (0, 3) else LACQ, bottom=True, angle=30)), named('wax', lathe([(0.16, 0.54), (0.19, 1.3), (0.24, 1.62), (0.17, 1.68)], 8, lambda i, p: SILK, angle=60))]
    path = [(0.215 * math.cos(a), 0.215 * math.sin(a), 0.66 + 0.9 * i / 14) for i, a in enumerate([-1.6 + 0.62 * i for i in range(15)])]  # dải vàng quấn
    out.append(limb(path, [0.02] + [0.05] * 13 + [0.02], 4, GOLD, flat=0.5))
    for i, a in enumerate((0.4, 2.3, 4.1)):
        out.append(limb([(0.17 * math.cos(a), 0.17 * math.sin(a), 1.66), (0.21 * math.cos(a), 0.21 * math.sin(a), 1.5), (0.21 * math.cos(a), 0.21 * math.sin(a), 1.36 - 0.07 * i)], [0.05, 0.045, 0.03], 4, 0xe86a60))
    out.append(limb([(0, 0, 1.66), (0, 0, 1.78)], [0.02, 0.02], 3, INK))
    return out, [limb([(0, 0, 1.72), (0.0, 0, 1.84), (0.03, 0, 1.98), (-0.02, 0, 2.18)], [0.03, 0.1, 0.075, 0], 6, WHITE, shade=FLAT)]


def couplet():
    """Tranh cuộn treo: lụa tía, nẹp vàng, giấy ngà vẽ trăng đỏ, mặt cáo và sóng."""
    out = [named('silk', box((0.8, 0.03, 2.8), (0, 0, -1.45), 0x8a3a62)), box((0.66, 0.045, 2.3), (0, 0, -1.47), GOLD), box((0.6, 0.055, 2.2), (0, 0, -1.47), PAPER), named('bar_hi', limb([(-0.45, 0, -0.03), (0.45, 0, -0.03)], [0.05, 0.05], 6, LACQ)), named('bar_lo', limb([(-0.45, 0, -2.87), (0.45, 0, -2.87)], [0.06, 0.06], 6, LACQ)), limb([(-0.3, 0, -0.02), (0, 0, 0.24), (0.3, 0, -0.02)], [0.015] * 3, 3, INK)]
    y = -0.03
    out += [disc(0.23, (0, y, -0.78), SON, 0.02, 12, shade=FLAT), crest((0, y, -1.42), 0.46, LACQ, GOLD)] + waves(-0.29, 0.29, y, -2.55, 0.145, 3)
    for s in (-1, 1):
        out += [ball(0.065, (s * 0.45, 0, -2.87), GOLD, n=6, m=3), lathe([(0.05, -3.2), (0.025, -2.88)], 4, SON, at=(s * 0.28, 0, 0), bottom=True, angle=30), box((0.05, 0.05, 0.3), (s * 0.18, -0.01, -0.2), GOLD)]
    return out


def lamp_hy():
    n, r, out = 6, 0.44, []
    P = lambda k, z, a: (k * math.cos(a), k * math.sin(a), z)
    out += [lathe([(r, -1.1), (r, -1.03)], n, GOLD, bottom=True, angle=20), lathe([(r, -0.42), (r * 1.12, -0.36), (r * 0.5, -0.2), (0.1, -0.14)], n, lambda i, p: LACQ if i // n else GOLD, bottom=True, angle=20), limb([(0, 0, -0.16), (0, 0, 0.0)], [0.025, 0.025], 4, INK)]
    for i in range(n):
        a = 2 * math.pi * i / n
        out.append(limb([P(r, -1.06, a), P(r, -0.4, a)], [0.035, 0.035], 4, LACQ))
        out.append(limb([P(r * 1.1, -0.37, a), P(r * 1.34, -0.28, a)], [0.03, 0], 3, GOLD))
        m = a + math.pi / n
        q = r * math.cos(math.pi / n)
        out += put([crest((0, -q, -0.725), 0.36, SON, 0xfff0d8)], rot=(0, 0, m + math.pi / 2))
    out.append(lathe([(0.1, -1.56), (0.05, -1.24), (0.15, -1.1)], 5, SILK, bottom=True, top=False, angle=30))
    glow = [lathe([(r * 0.95, -1.04), (r * 0.95, -0.41)], n, WHITE, top=False, angle=20, shade=FLAT)]
    return out, glow


def column(name, x, y, H, r, seed, waist=0.5, n=8):
    """Cột thạch nhũ: loe ở chân và trần, thắt giữa, ngấn chảy."""
    rr = random.Random(seed)
    rings = []
    for j in range(10):
        t = j / 9
        k = waist + (1 - waist) * abs(2 * t - 1) ** 2.2
        rings.append((r * k * (1 + (0.12 if j % 2 else -0.05)) + rr.uniform(-0.02, 0.02), H * t))
    tone = [rr.choice((CAVE, CAVE, CAVE_D, CAVE_L)) for _ in range(n)]
    return named(name, lathe(rings, n, lambda i, p: 0x26343e if i >= 9 * n else tone[i % n] if (i // n) % 3 else CAVE_L, at=(x, y, 0), bottom=True, angle=25, bumps=lambda i, j: 1 + 0.1 * math.sin(i * 2.4 + j * 0.9), shade=(0.8, 1.1)))


def stalac_a():
    out = [column('colA', 0, 0, 4.6, 0.95, 5)]
    for i, (a, k, h) in enumerate(((0.6, 1.0, 1.5), (2.4, 0.95, 1.0), (4.0, 1.05, 1.9), (5.3, 1.0, 0.8))):
        x, y = k * math.cos(a), k * math.sin(a)
        out.append(limb([(x, y, 0), (x * 0.97, y * 0.97, h * 0.5), (x * 0.96, y * 0.96, h)], [0.3, 0.2, 0], 6, CAVE_L if i % 2 else CAVE))
    for i, (a, h) in enumerate(((1.4, 1.3), (3.3, 1.0), (5.0, 1.5))):
        x, y = 0.72 * math.cos(a), 0.72 * math.sin(a)
        out.append(limb([(x, y, 4.6 - h), (x, y, 4.6 - h * 0.4), (x, y, 4.58)], [0, 0.16, 0.28], 5, CAVE_D if i % 2 else CAVE))
    return out


def stalac_b():
    return [column('rootA', -0.3, 0.1, 4.2, 0.66, 9, 0.48, 7), column('rootB', 0.55, -0.1, 4.2, 0.5, 10, 0.5, 7), limb([(0.1, -0.62, 0), (0.1, -0.6, 0.7), (0.12, -0.58, 1.35)], [0.36, 0.24, 0], 6, CAVE_L), limb([(-0.9, -0.3, 0), (-0.88, -0.3, 0.8)], [0.28, 0], 6, CAVE), lump('flow', (0.05, 0.1, 0.1), (1.15, 0.8, 0.4), (CAVE_D, CAVE, CAVE_L), 12, sub=0, flat=0.25)]


def shard(at, lean, h, r, glow, seed, lit=True):
    """Tinh thể sáu cạnh vát đầu: thân màu ngọc nhiều sắc, chóp sáng."""
    rr = random.Random(seed)
    yaw = rr.uniform(0, 1)
    tone = [rr.choice((JADE, JADE_L, JADE_D, JADE)) for _ in range(6)]
    o = lathe([(r * 0.8, -0.1), (r, h * 0.3), (r * 0.9, h * 0.74), (r * 0.2, h)], 6, lambda i, p: tone[i % 6] if i < 12 else JADE_L if i % 2 else 0xd6ffff, top=True, angle=8, phase=yaw, shade=(0.7, 1.2))
    put([o], at, (lean[1], lean[0], 0))
    if lit:
        g = lathe([(r * 0.84, h * 0.7), (r * 0.95, h * 0.75), (r * 0.25, h * 1.03)], 6, WHITE, top=True, phase=yaw, shade=FLAT)
        put([g], at, (lean[1], lean[0], 0))
        glow.append(g)
    return o


def crystal(seed, k, pieces):
    out, glow = [lump('bed', (0, 0, 0.1 * k), (0.95 * k, 0.75 * k, 0.34 * k), (CAVE_D, CAVE, CAVE_L), seed, sub=0, flat=0.3)], []
    for i, (x, y, lx, ly, h, r, lit) in enumerate(pieces):
        out.append(shard((x * k, y * k, 0.12 * k), (lx, ly), h * k, r * k, glow, seed + i, lit))
    return out, glow


def feast():
    out = [named('table', box((3.4, 1.5, 0.12), (0, 0, 0.88), LACQ)), box((3.5, 1.16, 0.03), (0, 0, 0.95), SILK)]
    for k, s in enumerate((-1, 1)):
        out += [named(f'trestle{k}', box((0.16, 1.2, 0.84), (s * 1.3, 0, 0.42), LACQ_L)), sheet([(s * 1.751, -0.58, 0.97), (s * 1.751, 0.58, 0.97), (s * 1.77, 0.4, 0.44), (s * 1.76, 0, 0.3), (s * 1.77, -0.4, 0.44)][::s], SILK, 0.02)]
    for i in range(5):  # khăn trải rủ trước, xen vàng
        x = -1.4 + i * 0.7
        out.append(sheet([(x - 0.35, -0.755, 0.94), (x - 0.35, -0.76, 0.62), (x, -0.76, 0.42), (x + 0.35, -0.76, 0.62), (x + 0.35, -0.755, 0.94)], GOLD if i % 2 else SILK, 0.02))
    plate = lambda x, y, r, c: lathe([(r * 0.7, 0.96), (r, 1.02)], 9, c, at=(x, y, 0), bottom=True, angle=30)
    # cá tráp đỏ trên mâm vàng
    TAI, TAI_L = 0xe8604a, 0xffb8a0
    out += [plate(0, -0.1, 0.46, GOLD), ball(0.2, (-0.04, -0.1, 1.13), TAI, s=(1.75, 0.75, 1.0), n=8, m=5), ball(0.16, (-0.06, -0.12, 1.06), TAI_L, s=(1.7, 0.8, 0.7), n=7, m=4), ball(0.035, (-0.28, -0.205, 1.17), INK, n=4, m=3)]
    out += [prism([(0.24, 1.13), (0.56, 0.98), (0.46, 1.16), (0.58, 1.38)], 0.05, TAI, at=(0, -0.1, 0)), prism([(-0.18, 1.28), (0.16, 1.26), (0.1, 1.42), (-0.06, 1.46)], 0.04, 0xc84838, at=(0, -0.1, 0))]
    # kagami mochi trên kệ gỗ, quýt trên đỉnh
    out += [box((0.46, 0.46, 0.1), (-0.95, 0, 1.0), WOOD_L), box((0.6, 0.6, 0.04), (-0.95, 0, 1.06), WOOD_L), ball(0.24, (-0.95, 0, 1.17), 0xfffaf0, s=(1, 1, 0.5), n=9, m=5), ball(0.17, (-0.95, 0, 1.33), 0xfffaf0, s=(1, 1, 0.5), n=8, m=5), ball(0.09, (-0.95, 0, 1.46), 0xf59a3c, s=(1, 1, 0.85), n=7, m=4), leaf((-0.95, 0, 1.52), 0.4, 0.2, 0.16, 0.09, 0x6fae5a)]
    for s in (-1, 1):
        out.append(shide((-0.95 + s * 0.2, -0.31, 1.06), 0.3))
    # bánh hoa ba màu
    out.append(plate(0.95, 0.1, 0.32, CREAM))
    for x, y, z, c in ((0.85, 0.0, 1.08, SAKURA), (1.06, 0.02, 1.08, 0xfff6ea), (0.95, 0.2, 1.08, 0xa8d08a), (0.95, 0.07, 1.22, SAKURA)):
        out.append(ball(0.12, (x, y, z), c, s=(1, 1, 0.8), n=6, m=4))
    # bình rượu và hai chén cưới buộc chỉ đỏ
    out += [lathe([(0.1, 0.965), (0.15, 1.08), (0.06, 1.26), (0.08, 1.32)], 7, 0x6f93d0, at=(0.5, 0.36, 0), bottom=True, angle=40), ball(0.05, (0.5, 0.36, 1.35), GOLD, n=5, m=3)]
    for s in (-1, 1):
        out.append(lathe([(0.045, 0.965), (0.085, 1.06)], 6, SON, at=(0.55 + s * 0.14, -0.4, 0), bottom=True, angle=30))
    out.append(limb([(0.45, -0.4, 1.02), (0.55, -0.44, 0.985), (0.65, -0.4, 1.02)], [0.015] * 3, 3, RED))
    glow = []
    for s in (-1, 1):
        out.append(lathe([(0.1, 0.965), (0.06, 1.0), (0.055, 1.34)], 6, SILK, at=(s * 1.45, -0.3, 0), bottom=True, angle=30))
        glow.append(limb([(s * 1.45, -0.3, 1.33), (s * 1.45, -0.3, 1.42), (s * 1.45, -0.3, 1.58)], [0.025, 0.055, 0], 5, WHITE, shade=FLAT))
    return out, glow


def plinth():
    sq = lambda a, z0, z1, c, name=None: named(name or 'b', box((a * 2, a * 2, z1 - z0), (0, 0, (z0 + z1) / 2), c, bevel=0.03))
    out = [sq(2.2, 0, 0.16, CAVE, 'step0'), sq(1.85, 0.14, 0.3, CAVE_L, 'step1'), box((2.9, 2.9, 0.02), (0, 0, 0.305), 0x7a2c3c), box((2.5, 2.5, 0.02), (0, 0, 0.318), CAVE_L)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 1.98, sy * 1.98
            out += [lathe([(0.22, 0.14), (0.19, 0.62), (0.26, 0.7)], 4, CAVE_D, at=(x, y, 0), phase=0.5, bottom=True, angle=25), lathe([(0.19, 0.69), (0.2, 0.84), (0.1, 1.06)], 6, FUR, at=(x, y, 0), bottom=True, angle=50), lathe([(0.19, 0.86), (0.13, 1.04)], 6, SON, at=(x, y, 0), top=False, angle=40), ball(0.14, (x, y - 0.05, 1.14), FUR, s=(1, 1.15, 0.9), n=6, m=4)]
            for s in (-1, 1):
                out.append(limb([(x + s * 0.07, y - 0.02, 1.2), (x + s * 0.11, y, 1.4)], [0.06, 0], 4, FUR))
    flat = lambda pts, w, closed=True: stroke(pts, w, WHITE, at=(0, 0, 0.333), depth=0.02, rot=(-math.pi / 2, 0, 0), closed=closed, shade=FLAT)
    glow = [flat([(-1.25, -1.25), (1.25, -1.25), (1.25, 1.25), (-1.25, 1.25)], 0.09), flat([(x * 1.7, z * 1.7) for x, z in FOXFACE], 0.09)]
    glow += [flat([(s * 0.16, -0.1), (s * 0.58, 0.2)], 0.1, False) for s in (-1, 1)]
    return out, glow


def throne():
    """Chín đuôi đá xoè quạt làm lưng ngai: nhìn từ xa biết ngay chủ hang là ai."""
    out, glow = [], []
    out += [named('dais', lathe([(2.3, 0), (2.25, 0.2), (1.9, 0.22), (1.85, 0.42)], 12, lambda i, p: CAVE_L if i // 12 == 1 else CAVE, bottom=True, angle=25)), lathe([(1.5, 0.42), (1.5, 0.44)], 12, SILK_D, angle=25)]
    out += [named('seat', box((1.9, 1.15, 0.5), (0, 0.05, 0.66), LACQ_L, bevel=0.06)), box((1.6, 1.05, 0.16), (0, -0.02, 0.97), SILK, bevel=0.06), named('back', prism([(-0.9, 0.4), (0.9, 0.4), (0.82, 1.9), (0.4, 2.35), (-0.4, 2.35), (-0.82, 1.9)], 0.34, LACQ_L, at=(0, 0.66, 0), bevel=0.05)), prism([(-0.62, 1.05), (0.62, 1.05), (0.56, 1.75), (0.26, 2.05), (-0.26, 2.05), (-0.56, 1.75)], 0.06, SILK, at=(0, 0.48, 0))]
    out += [crest((0, 0.45, 1.56), 0.72, GOLD, SILK_D), stroke([(-0.84, 0.95), (-0.76, 1.86), (-0.38, 2.28), (0.38, 2.28), (0.76, 1.86), (0.84, 0.95)], 0.07, GOLD, at=(0, 0.48, 0), depth=0.05), box((1.92, 0.05, 0.07), (0, -0.535, 0.84), GOLD)]
    for s in (-1, 1):  # tay ngai: hai đầu cáo ngậm ngọc
        x = s * 1.05
        out += [box((0.26, 1.1, 0.5), (x, -0.02, 1.0), LACQ, bevel=0.04), ball(0.24, (x, -0.66, 1.26), FUR, s=(0.95, 1.05, 0.85), n=7, m=5), limb([(x, -0.8, 1.22), (x, -1.06, 1.14)], [0.13, 0.05], 5, FUR), ball(0.05, (x, -1.06, 1.17), INK, n=4, m=3)]
        for e in (-1, 1):
            out.append(limb([(x + e * 0.13, -0.6, 1.4), (x + e * 0.2, -0.56, 1.72)], [0.09, 0], 4, FUR))
        glow.append(ball(0.11, (x, -1.0, 0.99), WHITE, n=6, m=4, shade=FLAT))
        out.append(limb([(x, -0.56, 1.0), (x, -0.98, 0.97)], [0.1, 0.06], 4, FUR_D))
    for i in range(9):
        k = i - 4
        a = k * 0.31
        c, s = math.cos(a), math.sin(a)
        L = 2.9 - 0.06 * abs(k)
        P = lambda t, bend: (s * L * t + bend * c, 0.86 + 0.07 * (i % 2) + 0.12 * t, 1.35 + c * L * t - bend * s)
        b = 0.28 * (1 if k > 0 else -1 if k < 0 else 0)
        pts = [P(0.0, 0), P(0.3, -b * 0.5), P(0.58, -b * 0.3), P(0.8, b * 0.2), P(0.92, b * 0.6), P(1.08, b * 1.3)]
        out.append(named(f'tail{i}', limb(pts[:5], [0.13, 0.27, 0.4, 0.37, 0.25], 7, lambda j, p: FUR_D if j < 7 else FUR, flat=0.75, angle=60, shade=(0.72, 1.1))))
        glow.append(limb([Vector(pts[4]) * 0.72 + Vector(pts[3]) * 0.28, pts[4], pts[5]], [0.33, 0.255, 0], 7, WHITE, flat=0.75, shade=FLAT))
    return out, glow


def build():
    c, cg = candle()
    l, lg = lamp_hy()
    a, ag = crystal(41, 1.0, ((0, 0.05, 0.02, -0.05, 1.75, 0.25, True), (-0.36, -0.05, -0.42, 0.08, 1.2, 0.19, True), (0.38, 0.0, 0.45, 0.02, 1.32, 0.2, False), (0.12, -0.32, 0.12, 0.5, 0.85, 0.16, True), (-0.18, 0.3, -0.2, -0.42, 1.0, 0.17, False), (0.55, -0.25, 0.75, 0.35, 0.6, 0.12, False)))
    b, bg = crystal(47, 0.72, ((0.1, 0, 0.1, 0.0, 1.45, 0.25, True), (-0.35, -0.1, -0.5, 0.15, 1.0, 0.2, False), (0.42, -0.1, 0.6, 0.2, 0.9, 0.18, True)))
    f, fg = feast()
    p, pg = plinth()
    t, tg = throne()
    return {'candle': c, 'candle_glow': cg, 'couplet': couplet(), 'lamp_hy': l, 'lamp_hy_glow': lg, 'stalac_a': stalac_a(), 'stalac_b': stalac_b(), 'crystal_a': a, 'crystal_a_glow': ag, 'crystal_b': b, 'crystal_b_glow': bg,
            'feast': f, 'feast_glow': fg, 'plinth': p, 'plinth_glow': pg, 'throne': t, 'throne_glow': tg}
