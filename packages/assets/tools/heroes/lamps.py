"""Cột đèn và đèn bão. Phần kính là prop riêng (…Glow) cùng gốc toạ độ."""
import math
from _lib import box, circle, lathe, tube

WOOD, WOOD_D, IRON, STONE, GLASS = 0x9a6038, 0x6e4330, 0x54404f, 0xab9a8d, 0xffc25a


def build():
    post = [
        lathe([(0.2, 0), (0.19, 0.1), (0.13, 0.17)], 14, STONE, angle=50),
        lathe([(0.095, 0.12), (0.07, 2.26), (0.04, 2.32)], 12, WOOD, angle=55),
        lathe([(0.105, 0.34), (0.103, 0.42)], 12, IRON),
        tube([(-0.05, 0, 2.2), (0.18, 0, 2.245), (0.36, 0, 2.25), (0.45, 0, 2.22)], 0.042, 6, WOOD_D),
        tube([(0.04, 0, 1.86), (0.19, 0, 2.02), (0.29, 0, 2.22)], 0.028, 5, WOOD_D),
        # lồng đèn treo ở đầu tay đòn
        tube([(0.42, 0, 2.23), (0.42, 0, 2.11)], 0.012, 5, IRON),
        lathe([(0.15, 2.05), (0.11, 2.09), (0.03, 2.14)], 10, IRON, at=(0.42, 0, 0), bottom=True),
        lathe([(0.095, 1.78), (0.135, 1.81), (0.135, 1.84)], 10, IRON, at=(0.42, 0, 0), bottom=True),
    ]
    post += [box((0.018, 0.018, 0.22), (0.42 + x, y, 1.945), IRON) for x in (-0.082, 0.082) for y in (-0.082, 0.082)]
    post_glow = [lathe([(0.08, 1.84), (0.105, 1.92), (0.085, 2.05)], 12, GLASS, at=(0.42, 0, 0), angle=60)]

    # đèn bão cỡ 0,3 m, gốc ở tâm
    hang = [
        lathe([(0.085, -0.15), (0.105, -0.125), (0.1, -0.09), (0.06, -0.072)], 16, IRON, bottom=True),
        lathe([(0.1, 0.07), (0.075, 0.092), (0.035, 0.108), (0.032, 0.128)], 16, IRON, bottom=True),
        tube([(-0.05 * math.cos(math.pi * i / 8), 0, 0.095 + 0.09 * math.sin(math.pi * i / 8)) for i in range(9)], 0.008, 5, IRON),
        tube(circle(0.082, 0, 16), 0.007, 5, IRON, closed=True, angle=80),
    ]
    hang += [tube([(x * 0.072, y * 0.072, -0.078), (x * 0.09, y * 0.09, 0), (x * 0.072, y * 0.072, 0.078)], 0.008, 5, IRON)
             for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1))]
    hang_glow = [lathe([(0.05, -0.078), (0.072, -0.02), (0.065, 0.04), (0.045, 0.072)], 16, GLASS, angle=60)]
    return {'lampPost': post, 'lampPostGlow': post_glow, 'lampHang': hang, 'lampHangGlow': hang_glow}
