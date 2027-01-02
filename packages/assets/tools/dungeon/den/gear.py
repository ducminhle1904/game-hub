"""Đồ của Bóng Áo Trắng, tầng 3. Đo theo thân `foe_bones`; gốc và trục là của xương ghi ở cột hai.

| Node | Xương | Ghi chú |
|---|---|---|
| singer_top | `chest` | thân áo dài trắng cổ đứng, hoa đỏ trên ngực |
| singer_dress | `hips` | hai tà áo dài trước sau, quần lụa bên trong |
| singer_scarf | `head` | tóc đen vấn, khăn trắng dài trùm đầu thả sau lưng |
| singer_sleeve | `lowerarm.*` | tay áo bay: ống loe và dải lụa dài 0,9 m, dùng cho cả hai bên |
| singer_hood | `head` | đầu tấm da cọp trùm lên đầu, chỉ hiện ở cảnh cuối tầng 1 nhánh đã giết cọp |
| singer_cape | `chest` | thân tấm da khoác sau lưng, hai tay vắt qua vai; xoay quanh gáy (0; 0,68; -0,6 theo trục game) lúc phủ xuống |
"""
import sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).parents[1]), str(Path(__file__).parents[1] / 'beasts')]
from _c4 import *
from _pelt import worn

SILK, SILK_D, SILK_L, HAIR, BLUSH = 0xe6edf8, 0xa9b8d8, 0xffffff, 0x1f1a2c, 0xd84a5a
ON = {'collar': ['body'], 'petal0': ['body']}


def build():
    top = [named('body', wrap([(-0.56, 0.26, 0.22, 0), (-0.42, 0.28, 0.24, 0), (-0.16, 0.35, 0.3, -0.01), (0.06, 0.36, 0.29, -0.01), (0.18, 0.28, 0.21, 0), (0.24, 0.15, 0.14, 0)], 12, lambda i, p: SILK_D if i < 12 else SILK, angle=70)), named('collar', lathe([(0.15, 0.2), (0.14, 0.3)], 8, SILK_L, top=False, angle=40))]
    for s in (-1, 1):
        top.append(ball(0.14, (s * 0.29, 0.0, 0.09), SILK, n=6, m=4))
    for i in range(5):
        a = 2 * math.pi * i / 5
        top.append(named(f'petal{i}', ball(0.055, (0.15 + 0.065 * math.cos(a), -0.275, 0.0 + 0.065 * math.sin(a)), BLUSH, s=(1, 0.6, 1), n=5, m=3)))
    top.append(limb([(0.02, -0.235, 0.19), (0.24, -0.255, 0.1), (0.33, -0.14, -0.1)], [0.016] * 3, 3, BLUSH))
    dress = [named('trouser', wrap([(-0.36, 0.33, 0.27, 0), (-0.1, 0.28, 0.22, 0), (0.1, 0.27, 0.22, 0), (0.22, 0.295, 0.25, 0)], 10, SILK_D, angle=60))]
    for a0, a1, far in ((-1.05, 1.05, 1.0), (math.pi - 1.15, math.pi + 1.15, 1.35)):  # tà trước, tà sau dài và bay ra
        rows = [(-0.38, 0.5 * far, 0.52 * far, 0), (-0.2, 0.42, 0.4, 0), (0.0, 0.34, 0.3, 0), (0.22, 0.285, 0.24, 0)]
        dress.append(wrap(rows, 6, lambda i, p: BLUSH if i < 6 and i % 6 in (2, 3) else SILK_L if i < 6 else SILK, a0, a1, fold=0.05, folds=6, back=SILK_D, angle=60))
    scarf = [named('hair', grid(10, 5, lambda u, v: on_skull(-math.pi + 2 * math.pi * u, -0.5 + (math.pi / 2 + 0.5) * v + 0.8 * max(0, math.cos(2 * math.pi * (u - 0.5))) * (1 - v), 0.03), HAIR, wrap=True, angle=70))]
    def veil(u, v):
        a = math.pi + (u - 0.5) * 2 * 2.05
        el = -0.7 + (math.pi / 2 + 0.55) * v
        return on_skull(a, min(el, math.pi / 2 - 0.02), 0.075 + 0.02 * math.cos(a * 9) * (1 - v))
    scarf.append(named('veil', grid(12, 4, veil, lambda i, p: SILK_L if i >= 24 else SILK, back=SILK_D, angle=60)))
    # khăn thả sau lưng, uốn sóng
    def trail(u, v):
        t = 1 - v
        return ((u - 0.5) * (0.62 - 0.22 * t) + 0.1 * math.sin(t * 5), 0.4 + 0.42 * t + 0.1 * math.sin(t * 7 + u * 2), 0.3 - 1.05 * t + 0.16 * t * t)
    scarf.append(named('trail', grid(4, 7, trail, lambda i, p: BLUSH if i < 4 else SILK_L if i % 4 in (1, 2) else SILK, back=SILK_D, angle=60)))
    for i in range(3):
        scarf.append(ball(0.075, (0.34 + 0.05 * i, -0.3 + 0.1 * i, 0.78 - 0.08 * i), (BLUSH, 0xf09ab0, BLUSH)[i], n=5, m=3))
    sleeve = [limb([(0, 0, -0.06), (0, 0, 0.1), (0, 0, 0.3)], [0.1, 0.13, 0.23], 8, lambda i, p: SILK, cap=(True, False), angle=60), lathe([(0.23, 0.3), (0.14, 0.24)], 8, SILK_D, angle=30)]
    def ribbon(u, v):
        t = 1 - v
        return (0.0 + 0.06 * math.sin(t * 6), 0.1 + (u - 0.5) * (0.3 - 0.16 * t) + 0.3 * t, 0.26 + 0.82 * t + 0.07 * math.sin(t * 8))
    sleeve.append(named('ribbon', grid(2, 6, ribbon, lambda i, p: SILK_L if i % 2 else SILK, back=SILK, angle=60)))
    hood, cape = worn()
    return {'singer_hood': hood, 'singer_cape': cape, 'singer_top': top, 'singer_dress': dress, 'singer_scarf': scarf, 'singer_sleeve': sleeve}
