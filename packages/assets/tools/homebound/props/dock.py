"""Ổ cắm lõi giữa trại: bệ tròn thấp, ba càng kẹp, cáp chạy ra mép, vòng sáng."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[2] / 'dungeon' / 'models'))
from _lib import box, lathe, tube
from _kit import named

WHITE, ORANGE, STEEL, DARK = 0xd9d6d0, 0xf08a2e, 0x70757f, 0x383b44
ON = {'base': ['ground'], 'socket': ['base'], 'claw0': ['base'], 'claw1': ['base'], 'claw2': ['base']}


def at(r, deg, z):
    a = math.radians(deg)
    return (r * math.cos(a), r * math.sin(a), z)


def build():
    parts = [
        named('base', lathe([(0.9, 0.0), (0.9, 0.04), (0.84, 0.13), (0.8, 0.15)], 20, STEEL, angle=40)),
        named('socket', lathe([(0.66, 0.14), (0.64, 0.19), (0.59, 0.2)], 20, WHITE, angle=40)),
        lathe([(0.36, 0.19), (0.33, 0.215), (0.2, 0.22)], 12, DARK),
    ]
    for i, deg in enumerate((90, 210, 330)):
        a = math.radians(deg)
        parts += [
            named(f'claw{i}', box((0.13, 0.24, 0.2), at(0.68, deg, 0.23), WHITE, rot=(0, 0, a), bevel=0.025)),
            box((0.12, 0.19, 0.06), at(0.63, deg, 0.32), ORANGE, rot=(0, 0, a), bevel=0.018),
            box((0.1, 0.14, 0.08), at(0.76, deg, 0.17), DARK, rot=(0, 0, a)),
        ]
    for deg, color in ((30, DARK), (150, DARK), (270, ORANGE)):
        for side in (-5, 5):
            parts.append(tube([at(0.55, deg + side, 0.2), at(0.68, deg + side, 0.215), at(0.82, deg + side, 0.17), at(0.875, deg + side, 0.04)], 0.028, 5, color))
        parts.append(box((0.1, 0.2, 0.07), at(0.83, deg, 0.15), STEEL, rot=(0, 0, math.radians(deg))))
    # vòng sáng chia ba cung giữa các càng
    glow = []
    for k in range(3):
        deg = 90 + 120 * k
        glow.append(tube([at(0.74, deg + 14 + 92 * j / 7, 0.163) for j in range(8)], 0.028, 4, 0xffffff, shade=(1, 1)))
    return {'dock': parts, 'dockGlow': glow}
