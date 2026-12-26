"""Phiến đá: khung đá khắc, mặt đá lõm (lún 0,14 khi giẫm) và rune vòng tròn."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import STONE, STONE_D, STONE_L, WHITE, box, circle, glow, named, square, tube


ON = {'rim': ['ground'], 'dish': ['top'], 'top': ['ground'], **{f'knob{i}': ['rim'] for i in range(4)},
      'dot': [], 'outer': [], 'inner': []}


def build():
    rim = [named('rim', square([(1.17, 0), (1.17, 0.08), (1.12, 0.13), (0.96, 0.13), (0.9, 0.08), (0.9, 0.0)], STONE_D, top=False))]
    rim += [named(f'knob{i}', square([(0.15, 0.1), (0.15, 0.16), (0.07, 0.2)], STONE_L, at=(x, y, 0))) for i, (x, y) in enumerate([(-1.04, -1.04), (1.04, -1.04), (1.04, 1.04), (-1.04, 1.04)])]
    rim += [box((0.34, 0.06, 0.012) if i % 2 == 0 else (0.06, 0.34, 0.012), (x, y, 0.134), 0x3a3450)
            for i, (x, y) in enumerate([(-0.4, -1.04), (1.04, -0.4), (-0.4, 1.04), (-1.04, -0.4), (0.4, -1.04), (1.04, 0.4), (0.4, 1.04), (-1.04, 0.4)])]
    top = [named('top', square([(0.87, 0.0), (0.87, 0.2), (0.81, 0.27), (0.69, 0.27), (0.65, 0.235)], STONE_L)),
           named('dish', square([(0.63, 0.232), (0.63, 0.236)], STONE))]
    # rune đặt theo gốc riêng: game đặt ở cao 0,26
    rune = [glow('outer', tube(circle(0.5, 0, 24), 0.045, 4, WHITE, closed=True)),
            glow('inner', tube(circle(0.22, 0, 4), 0.035, 4, WHITE, closed=True))]
    for i in range(8):
        a = math.pi * i / 4 + math.pi / 8
        rune.append(box((0.24, 0.05, 0.03), (math.cos(a) * 0.355, math.sin(a) * 0.355, 0), WHITE, rot=(0, 0, a)))
    rune.append(glow('dot', square([(0.06, -0.015), (0.06, 0.025)], WHITE)))
    return {'plate_rim': rim, 'plate_top': top, 'plate_rune': rune}
