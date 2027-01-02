"""Đồ đền cáo dùng chung cho cả ba tầng của chương 4. Mặt trước quay ra +Z của game.

| Node | Gốc | Ghi chú |
|---|---|---|
| torii | giữa hai chân cột | cổng đền đỏ son: lọt lòng 4,6 m, đáy xà dưới cao 3,5 m, cả cổng cao 5,3, rộng 7,1 m, cột bán kính 0,2 m |
| torii_small | giữa hai chân cột | cổng nhỏ xếp thành hàng dọc đường: lọt lòng 2,4 m, đáy xà dưới 2 m, cao 3,1, rộng 3,8 m |
| toro, toro_glow | chân đèn | đèn đá sáu cạnh cao 2,1 m, chân rộng 0,9 m; glow là giấy sáng trong hộp đèn |
| fox_statue | chân bệ | cáo đá ngồi trên bệ, yếm đỏ, cao 2 m, bệ vuông 1 m. Đặt thành cặp thì một con lật scale.x = -1: đuôi lệch một bên |
| maple, maple_top | gốc cây | phong lá đỏ cao 5,2 m, tán từng tầng rộng 4,8 m từ độ cao 2,2 m. Đã tô màu thật, nhân trắng; khác `*_top` của forest.glb |
| shimenawa | giữa hai đầu móc, ngang tầm móc | dây thiêng bện rơm dài 4,6 m theo trục X, võng 0,35 m, treo giấy shide và ba chùm rơm, rủ tới y = -1,1 |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c4 import *
from forest._wood import lump, taper

GRANITE, GRANITE_D, GRANITE_L = 0xa8afbd, 0x7c8496, 0xd2d8e2
ON = {'torii_l': ['ground', 'torii_nuki', 'torii_shimaki'], 'torii_r': ['ground', 'torii_nuki', 'torii_shimaki'], 'torii_kasagi': ['torii_shimaki'], 'torii_plaque': ['torii_nuki', 'torii_shimaki'],
      'small_l': ['ground', 'small_nuki', 'small_shimaki'], 'small_r': ['ground', 'small_nuki', 'small_shimaki'], 'small_kasagi': ['small_shimaki'], 'lampfoot': ['ground', 'lampbox'], 'lamproof': [f'lamppost{i}' for i in range(6)], **{f'lamppost{i}': ['lampbox'] for i in range(6)},
      'base': ['ground', 'seat'], 'rump': ['seat'], 'head': ['chest'], 'mbole': ['ground']}


def toro():
    n = 6
    out = [named('lampfoot', lathe([(0.46, 0), (0.44, 0.14), (0.24, 0.24), (0.17, 0.34), (0.15, 0.6), (0.2, 0.66), (0.15, 0.72), (0.16, 0.98)], n, lambda i, p: GRANITE_D if i < n else GRANITE_L if i // n == 4 else GRANITE, bottom=True, angle=25)),
           named('lampbox', lathe([(0.17, 0.96), (0.4, 1.1), (0.4, 1.18)], n, lambda i, p: GRANITE if i < n else GRANITE_L, bottom=True, angle=25))]
    for i in range(n):
        a = 2 * math.pi * i / n
        out.append(named(f'lamppost{i}', box((0.07, 0.07, 0.36), (0.29 * math.cos(a), 0.29 * math.sin(a), 1.35), GRANITE, rot=(0, 0, a))))
    out.append(named('lamproof', lathe([(0.3, 1.5), (0.62, 1.52), (0.58, 1.6), (0.3, 1.74), (0.13, 1.84), (0.1, 1.88), (0.14, 1.97), (0.0001, 2.12)], n, lambda i, p: GRANITE_D if i < n else MOSS if i // n in (2, 3) and i % 6 in (1, 2) else GRANITE_L if i // n == 2 else GRANITE, bottom=True, top=False, angle=25)))
    for i in range(n):  # sáu góc mái cuộn lên
        a = 2 * math.pi * i / n
        out.append(limb([(0.52 * math.cos(a), 0.52 * math.sin(a), 1.58), (0.66 * math.cos(a), 0.66 * math.sin(a), 1.72)], [0.06, 0], 4, GRANITE_L))
    return out, [lathe([(0.235, 1.18), (0.235, 1.51)], n, WHITE, top=False, angle=20, shade=FLAT)]


def fox_statue():
    """Cáo đá ngồi canh đền: ngực ưỡn, tai dựng, đuôi vểnh sau lưng, yếm đỏ."""
    out = [named('base', box((1.0, 1.0, 0.26), (0, 0, 0.13), GRANITE_D, bevel=0.03)), named('seat', box((0.82, 0.86, 0.2), (0, 0, 0.35), GRANITE, bevel=0.03))]
    out += [named('rump', ball(0.3, (0, 0.14, 0.66), GRANITE_L, s=(0.95, 1.05, 0.9), n=8, m=5)), named('chest', limb([(0, 0.08, 0.6), (0, -0.06, 0.95), (0, -0.1, 1.28), (0, -0.12, 1.45)], [0.24, 0.25, 0.17, 0.14], 7, GRANITE_L, angle=60)),
            named('head', ball(0.21, (0, -0.16, 1.56), GRANITE_L, s=(1, 1.05, 0.88), n=8, m=5)), limb([(0, -0.3, 1.54), (0, -0.52, 1.47)], [0.12, 0.035], 5, GRANITE_L), ball(0.04, (0, -0.53, 1.48), INK, n=4, m=3)]
    for s in (-1, 1):
        out += [limb([(s * 0.1, -0.12, 1.68), (s * 0.16, -0.08, 1.98)], [0.085, 0], 4, GRANITE_L), limb([(s * 0.105, -0.19, 1.71), (s * 0.15, -0.14, 1.88)], [0.045, 0], 3, SON),
                limb([(s * 0.12, -0.18, 1.0), (s * 0.12, -0.24, 0.7), (s * 0.12, -0.25, 0.48), (s * 0.12, -0.34, 0.46)], [0.09, 0.07, 0.065, 0.06], 5, GRANITE_L), ball(0.19, (s * 0.2, 0.08, 0.58), GRANITE_L, s=(0.7, 1.15, 0.8), n=6, m=4),
                prism([(s * a, b) for a, b in ([(0.03, 0.0), (0.13, 0.05), (0.06, 0.05)][::s])], 0.03, INK, at=(0, -0.355, 1.57), rot=(-0.1, 0, 0))]
    out.append(limb([(0.06, 0.36, 0.55), (0.2, 0.5, 0.8), (0.16, 0.46, 1.15), (0.02, 0.36, 1.42), (0.06, 0.4, 1.7)], [0.1, 0.17, 0.19, 0.14, 0], 6, lambda i, p: 0xf4f6fa if i >= 18 else GRANITE_L, angle=60))
    # yếm đỏ quanh cổ, mép ngà
    def bib(u, v):
        a = (u - 0.5) * 2.6
        r = 0.185 + 0.13 * (1 - v)
        return (r * math.sin(a), -0.11 - r * 1.05 * math.cos(a) - 0.02 * (1 - v), 1.0 + 0.1 * abs(2 * u - 1) + (0.4 - 0.1 * abs(2 * u - 1)) * v)
    out += [named('bib', grid(6, 2, bib, SON, back=SON_D, angle=50)), lathe([(0.17, 1.36), (0.2, 1.4), (0.17, 1.44)], 7, GOLD, at=(0, -0.11, 0), top=False, angle=40)]
    return out


def maple():
    """Phong lá đỏ: thân mảnh chẻ đôi, tán dẹt xếp tầng so le."""
    BARK, BARK_L = 0x5c4b4a, 0x7d6a64
    bole = [taper('mbole', [(0, 0, 0), (0.04, 0, 0.35), (-0.18, 0.04, 1.4), (-0.1, 0, 2.4), (0.1, 0.05, 3.9)], [0.38, 0.24, 0.18, 0.15, 0.06], 7, lambda i, p: BARK_L if i % 3 == 0 else BARK)]
    for a, b, c in (((-0.16, 0.03, 1.5), (0.7, -0.15, 2.3), (1.4, -0.2, 2.8)), ((-0.12, 0.0, 2.1), (-0.9, 0.1, 2.7), (-1.4, 0.1, 3.1)), ((-0.06, 0.0, 2.6), (0.1, 0.7, 3.1), (0.2, 1.1, 3.4))):
        bole.append(limb([a, b, c], [0.12, 0.08, 0.04], 5, BARK))
    for a in (0.3, 2.4, 4.3):
        bole.append(limb([(0.12 * math.cos(a), 0.12 * math.sin(a), 0.26), (0.55 * math.cos(a), 0.55 * math.sin(a), -0.03)], [0.11, 0], 4, BARK))
    A, B = (0x8a2430, 0xc8302c, 0xe85a3c), (0x9a2c2c, 0xd8442e, 0xf0803c)
    top = []
    for i, (x, y, z, r, k, sub, g) in enumerate(((0.1, 0.05, 4.45, 1.2, 0.58, 1, A), (1.35, -0.25, 3.2, 1.05, 0.5, 1, B), (-1.35, 0.1, 3.5, 1.12, 0.52, 1, A), (0.2, 1.15, 3.7, 0.98, 0.52, 1, B), (0.1, -1.05, 3.25, 0.95, 0.5, 1, A), (2.0, 0.45, 2.75, 0.5, 0.55, 0, A), (-1.95, -0.6, 2.95, 0.52, 0.55, 0, B), (0.5, -0.1, 5.0, 0.58, 0.55, 0, B), (-0.66, -0.9, 2.95, 0.46, 0.6, 0, B))):
        top.append(lump(f'tier{i}', (x, y, z), (r, r * 0.95, r * k), g, 120 + i, sub=sub, rough=0.16, angle=14))
    return bole, top


def shimenawa():
    L, n = 2.3, 10
    sag = lambda x: -0.35 * (1 - (x / L) ** 2)
    xs = [-L + 2 * L * i / n for i in range(n + 1)]
    thick = lambda x: 0.05 + 0.13 * max(0, math.cos(math.pi / 2 * x / L)) ** 0.8
    out = [rope([(x, 0, sag(x)) for x in xs], [thick(x) for x in xs], 'cord', 6)]
    for x in (-1.3, 0.0, 1.3):  # chùm rơm
        out.append(lathe([(0.15, -0.58), (0.1, -0.3), (0.05, 0.02)], 6, lambda i, p: STRAW if i % 2 else STRAW_D, at=(x, 0, sag(x)), bottom=True, angle=30))
        out.append(lathe([(0.1, -0.2), (0.1, -0.14)], 6, SON, at=(x, 0, sag(x)), top=False, angle=30))
    for x in (-1.85, -0.66, 0.66, 1.85):
        out.append(shide((x, -0.8 * thick(x), sag(x)), 0.95))
    return out


def build():
    t, tg = toro()
    m, mt = maple()
    return {'torii': torii(2.55, 5.3, 0.2), 'torii_small': torii(1.35, 3.1, 0.12, 'small', 6, False), 'toro': t, 'toro_glow': tg, 'fox_statue': fox_statue(), 'maple': m, 'maple_top': mt, 'shimenawa': shimenawa()}
