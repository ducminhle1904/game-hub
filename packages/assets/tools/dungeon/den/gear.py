"""Đồ của Bóng Áo Trắng, tầng 3. Đo theo thân `foe_bones`; gốc và trục là của xương ghi ở cột hai.

| Node | Xương | Ghi chú |
|---|---|---|
| singer_top | `chest` | thân kimono trắng, cổ chéo viền đỏ, cánh anh đào trên vai |
| singer_dress | `hips` | vạt kimono ôm, gấu rắc cánh anh đào, đai obi đỏ son bản rộng thắt nơ sau lưng |
| singer_scarf | `head` | mặt nạ cáo trắng, mũ trùm cô dâu, khăn dài thả sau lưng, tóc đen |
| singer_sleeve | `lowerarm.*` | tay áo dài furisode: ống rộng và túi tay rủ 0,65 m, treo sẵn theo dáng tay buông, dùng cho cả hai bên |
| singer_hood | `head` | đầu tấm da cọp trùm lên đầu, chỉ hiện ở cảnh cuối tầng 1 nhánh đã giết cọp |
| singer_cape | `chest` | thân tấm da khoác sau lưng, hai tay vắt qua vai; xoay quanh gáy (0; 0,68; -0,6 theo trục game) lúc phủ xuống |
"""
import sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).parents[1]), str(Path(__file__).parents[1] / 'beasts')]
from _c4 import *
from _pelt import worn
from fair._masks import fox

SILK, SILK_D, SILK_L, HAIR, BLUSH = 0xe6edf8, 0xa9b8d8, 0xffffff, 0x1f1a2c, 0xd84a5a
ON = {'collar': ['body'], 'obi': ['skirt'], 'bow': ['obi']}


def blossom(at, r, rot=(0, 0, 0), color=SAKURA):
    """Bông anh đào dẹt dán trên vải, nhìn từ trước."""
    pts = [(r * k * math.sin(a), -0.006, r * k * math.cos(a)) for i in range(5) for k, a in ((1, -2 * math.pi * i / 5 + 0.34), (1, -2 * math.pi * i / 5 - 0.34), (0.42, -2 * math.pi * (i + 0.5) / 5))]
    return named('crest', mesh(move(pts, at, rot), [tuple(range(15))], color, shade=FLAT))


def build():
    top = [named('body', wrap([(-0.56, 0.26, 0.22, 0), (-0.42, 0.28, 0.24, 0), (-0.16, 0.35, 0.3, -0.01), (0.06, 0.36, 0.29, -0.01), (0.18, 0.28, 0.21, 0), (0.24, 0.15, 0.14, 0)], 12, lambda i, p: SILK_D if i < 12 else SILK, angle=70)), named('collar', lathe([(0.15, 0.2), (0.14, 0.3)], 8, SILK_L, top=False, angle=40))]
    for s in (-1, 1):
        top.append(ball(0.14, (s * 0.29, 0.0, 0.09), SILK, n=6, m=4))
    for s, far in ((1, -0.34), (-1, -0.16)):  # cổ chéo: vạt trái đè vạt phải, lót đỏ
        top += [limb([(s * 0.17, -0.12, 0.25), (s * 0.06, -0.285, 0.02), (-s * 0.12, -0.285, far)], [0.05, 0.055, 0.05], 4, SILK_L if s > 0 else BLUSH, flat=0.7)]
    top.append(limb([(0.12, -0.16, 0.25), (0.02, -0.28, 0.06), (-0.1, -0.285, -0.14)], [0.035, 0.04, 0.03], 4, BLUSH, flat=0.7))
    top += [blossom((0.24, -0.245, -0.02), 0.085, (0, 0, 0.55)), blossom((-0.24, -0.25, 0.04), 0.07, (0, 0, -0.55), BLUSH), blossom((-0.1, 0.285, -0.05), 0.1, (0, 0, math.pi)), blossom((0.1, 0.275, -0.22), 0.08, (0, 0, math.pi), BLUSH)]
    rows = [(-0.4, 0.5, 0.46, 0), (-0.22, 0.42, 0.37, 0), (0.0, 0.35, 0.3, 0), (0.22, 0.3, 0.25, 0)]
    dress = [named('skirt', wrap(rows, 12, lambda i, p: BLUSH if i < 12 and i % 12 in (5, 6) else SAKURA_L if i < 12 else SILK_L if i % 2 else SILK, fold=0.03, folds=6, angle=60))]
    dress.append(grid(1, 3, lambda u, v: (-0.02 - 0.1 * (1 - v) + (0.14 + 0.16 * (1 - v)) * u, -0.27 - 0.245 * (1 - v) - 0.01 * u, -0.41 + 0.52 * v), lambda i, p: SAKURA if i == 0 else SILK_L, back=SILK_D))  # vạt đè phía trước
    dress += [blossom((s * 0.3, -0.29, -0.24), 0.1, (-0.3, 0, s * 0.7), c) for s, c in ((1, BLUSH), (-1, SAKURA))]
    dress += [named('obi', wrap([(0.02, 0.34, 0.29, 0), (0.05, 0.365, 0.315, 0), (0.24, 0.345, 0.295, 0), (0.27, 0.3, 0.25, 0)], 12, lambda i, p: SON if i // 12 == 1 else SON_D, angle=40)), wrap([(0.125, 0.37, 0.32, 0), (0.165, 0.366, 0.316, 0)], 12, GOLD, angle=40)]
    dress += [named('bow', box((0.34, 0.13, 0.26), (0, 0.35, 0.17), SON, bevel=0.03)), box((0.1, 0.16, 0.28), (0, 0.355, 0.17), GOLD)]
    for s in (-1, 1):
        dress.append(sheet([(s * 0.02, 0.38, 0.1), (s * 0.2, 0.46, -0.3), (s * 0.06, 0.48, -0.34)], SON_L))
    scarf = [named('hair', grid(10, 5, lambda u, v: on_skull(-math.pi + 2 * math.pi * u, -0.5 + (math.pi / 2 + 0.5) * v + 0.8 * max(0, math.cos(2 * math.pi * (u - 0.5))) * (1 - v), 0.03), HAIR, wrap=True, angle=70))]
    scarf += put(fox(ear=0.55), (0, -0.34, 0.54), (-0.3, 0, 0), 0.94)
    def veil(u, v):
        a = math.pi + (u - 0.5) * 2 * 2.05
        el = -0.7 + (math.pi / 2 + 0.55) * v
        return on_skull(a, min(el, math.pi / 2 - 0.02), 0.09 + 0.05 * math.sin(math.pi * v) + 0.03 * (abs(2 * u - 1) > 0.9))
    scarf.append(named('veil', grid(12, 4, veil, lambda i, p: SILK_L if i >= 24 else SILK, back=SILK_D, angle=60)))
    # khăn thả sau lưng, uốn sóng
    def trail(u, v):
        t = 1 - v
        return ((u - 0.5) * (0.62 - 0.22 * t) + 0.1 * math.sin(t * 5), 0.4 + 0.42 * t + 0.1 * math.sin(t * 7 + u * 2), 0.3 - 1.05 * t + 0.16 * t * t)
    scarf.append(named('trail', grid(4, 7, trail, lambda i, p: BLUSH if i < 4 else SILK_L if i % 4 in (1, 2) else SILK, back=SILK_D, angle=60)))
    scarf.append(blossom((0.42, -0.2, 0.86), 0.12, (-0.5, 0, 1.0), BLUSH))
    sleeve = [limb([(0, 0, -0.06), (0, 0, 0.1), (0, 0, 0.32)], [0.1, 0.14, 0.2], 8, SILK, cap=(True, False), angle=60), lathe([(0.2, 0.32), (0.13, 0.26)], 8, BLUSH, angle=30)]
    # tay buông chéo 45 độ: rủ thẳng xuống đất là vừa theo +Y vừa xuôi cánh tay
    hang = lambda z, d: (0, 0.06 + 0.62 * d, z + 0.58 * d)
    bag = [hang(-0.02, 0), hang(0.0, 1), hang(0.34, 1), hang(0.33, 0)]
    sleeve += [named('bag', sheet(bag, SILK_L, 0.09)), sheet([hang(-0.008, 0.8), hang(-0.002, 1.03), hang(0.345, 1.03), hang(0.342, 0.8)], SAKURA, 0.1)] + [blossom((s * 0.045, *hang(0.17, 0.5)[1:]), 0.1, (0, 0, s * math.pi / 2), BLUSH) for s in (-1, 1)]
    hood, cape = worn()
    return {'singer_hood': hood, 'singer_cape': cape, 'singer_top': top, 'singer_dress': dress, 'singer_scarf': scarf, 'singer_sleeve': sleeve}
