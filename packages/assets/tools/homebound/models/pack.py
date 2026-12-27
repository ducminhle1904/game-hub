"""Ba lô phi hành gia: ba ống thuỷ tinh ở mặt sau (+Y ở đây, -Z trong game). Gốc ở giữa mặt áp lưng (y = 0).

Ống xếp theo x giảm: máu (tim), oxy (bong bóng), pin (tia sét), nhìn từ sau lưng là từ trái sang phải."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[2] / 'dungeon' / 'models'))
from _lib import box, lathe, tube
from _kit import named, prism

SHELL, ORANGE, STEEL, DARK, CREAM = 0xece8e1, 0xf08a2e, 0x70757f, 0x383b44, 0xfff6e4
XS = (0.145, 0.0, -0.145)
Y = 0.188                        # trục ống
LO, HI = -0.19, 0.17             # đáy và đỉnh cột chất lỏng
MARK = Y + 0.06 * math.cos(math.pi / 10) + 0.004
ON = {'body': [], 'bar_lo': ['body'], 'bar_hi': ['body']}


def mark(pts, x):
    """Dấu nổi trên mặt trước của nắp trên: đa giác nhìn từ +Y."""
    return prism(pts, 0.012, CREAM, at=(x, MARK, 0.212), rot=(0, 0, math.pi), shade=(1, 1))


def build():
    parts = [
        named('body', box((0.46, 0.115, 0.57), (0, 0.0575, 0), SHELL, bevel=0.035)),
        named('bar_lo', box((0.48, 0.2, 0.075), (0, 0.1, -0.2725), ORANGE, bevel=0.022)),
        named('bar_hi', box((0.48, 0.2, 0.065), (0, 0.1, 0.2775), ORANGE, bevel=0.022)),
    ]
    for s in (-1, 1):
        # nẹp hông và đai
        parts.append(box((0.04, 0.15, 0.48), (s * 0.24, 0.085, 0), DARK, bevel=0.012))
        for z in (-0.13, 0.11):
            parts.append(box((0.045, 0.17, 0.045), (s * 0.2375, 0.085, z), STEEL, bevel=0.008))
        for x, z in ((0.205, -0.2725), (0.073, -0.2725), (0.205, 0.2775), (0.073, 0.2775)):
            parts.append(lathe([(0.017, 0), (0.011, 0.011)], 6, STEEL, shade=(1, 1)))
            parts[-1].rotation_euler = (-math.pi / 2, 0, 0)
            parts[-1].location = (s * x, 0.198, z)
    for x in XS:
        for z0, z1 in ((-0.235, LO), (HI, 0.25)):
            parts.append(lathe([(0.05, z0), (0.06, z0 + 0.008), (0.06, z1 - 0.008), (0.05, z1)], 10, DARK, at=(x, Y, 0), bottom=True, shade=(1, 1.1)))
        parts.append(box((0.05, 0.08, 0.035), (x, 0.14, -0.213), STEEL))
        parts.append(box((0.05, 0.08, 0.04), (x, 0.14, 0.21), STEEL))
        # vạch nền sau ống cho cột chất lỏng nổi lên
        parts.append(box((0.11, 0.012, 0.36), (x, 0.119, -0.01), DARK))

    heart = [(0, -0.033), (0.019, -0.016), (0.033, 0.003), (0.032, 0.018), (0.022, 0.027), (0.01, 0.025), (0, 0.013),
             (-0.01, 0.025), (-0.022, 0.027), (-0.032, 0.018), (-0.033, 0.003), (-0.019, -0.016)]
    bolt = [(0.004, -0.004), (-0.008, -0.034), (0.024, 0.008), (0.004, 0.008), (0.012, 0.035), (-0.023, -0.004)]
    parts.append(mark(heart, XS[0]))
    for cx, cz, r, n in ((0.006, -0.006, 0.022, 10), (-0.018, 0.022, 0.009, 6)):
        parts.append(tube([(XS[1] - cx + r * math.cos(2 * math.pi * i / n), MARK, 0.212 + cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)], 0.006, 5, CREAM, closed=True, shade=(1, 1)))
    parts.append(mark(bolt, XS[2]))

    glass = [lathe([(0.055, LO), (0.055, HI)], 14, 0xcfe8ff, at=(x, Y, 0), top=False, shade=(1, 1)) for x in XS]
    liquid = {name: [lathe([(0.043, LO), (0.043, HI)], 14, 0xffffff, at=(x, Y, 0), bottom=True, shade=(1, 1))]
              for name, x in zip(('packHp', 'packO2', 'packEn'), XS)}
    return {'pack': parts, 'packGlass': glass, **liquid}
