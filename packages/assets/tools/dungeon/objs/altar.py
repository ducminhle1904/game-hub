"""Bàn thờ: bàn đá phủ khăn tím, nến, sách mở, giá đỡ quả cầu."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


ON = {'plinth': ['ground'], 'pillar': ['plinth'], 'top': ['pillar'], 'cloth': ['top'], 'drape': ['cloth'], 'trim': ['drape'], 'stand': ['cloth'],
      **{f'prong{i}': ['stand'] for i in range(3)}, **{f'holder{i}': ['top'] for i in range(4)}, **{f'wax{i}': [f'holder{i}'] for i in range(4)},
      **{f'flame{i}': [f'wax{i}'] for i in range(4)}, 'cover': ['top'], 'page-1': ['cover'], 'page1': ['cover'], 'orb': ['prong0', 'prong1', 'prong2']}


def build():
    out = [named('plinth', box((1.9, 1.3, 0.25), (0, 0, 0.125), STONE_D, bevel=0.06)),
           named('pillar', box((1.2, 0.75, 0.56), (0, 0, 0.5), STONE, bevel=0.06)),
           named('top', box((1.65, 1.1, 0.22), (0, 0, 0.88), STONE_L, bevel=0.05)),
           named('cloth', box((0.66, 1.14, 0.025), (0, 0, 1.0), PURPLE)),
           named('drape', prism([(-0.33, 1.0), (-0.33, 0.62), (0, 0.45), (0.33, 0.62), (0.33, 1.0)], 0.03, PURPLE, at=(0, -0.565, 0))),
           named('trim', prism([(-0.33, 0.66), (-0.33, 0.6), (0, 0.43), (0.33, 0.6), (0.33, 0.66), (0, 0.49)], 0.045, GOLD, at=(0, -0.568, 0))),
           named('stand', cyl(0.2, 0.09, 1.01, 1.12, 8, BRONZE))]
    for i in range(3):
        a = math.pi * 2 * i / 3 - math.pi / 2
        p = lambda r, z: (r * math.cos(a), r * math.sin(a), z)
        out.append(named(f'prong{i}', cone([p(0.12, 1.08), p(0.26, 1.17), p(0.215, 1.28)], [0.05, 0.04, 0.01], 5, GOLD)))
    for i, (x, y, h) in enumerate([(-0.66, -0.3, 0.3), (0.66, -0.3, 0.3), (0.62, 0.28, 0.42), (0.42, 0.36, 0.22)]):
        out += [named(f'holder{i}', cyl(0.11, 0.08, 0.98, 1.06, 8, BRONZE, (x, y))),
                named(f'wax{i}', cyl(0.07, 0.065, 1.05, 1.05 + h, 8, WAX, (x, y))),
                named(f'flame{i}', cone([(x, y, 1.04 + h), (x, y, 1.1 + h), (x, y, 1.21 + h)], [0.02, 0.055, 0.004], 5, 0xffb52e))]
    # sách mở ở góc sau bên trái
    out.append(named('cover', box((0.54, 0.4, 0.04), (-0.55, 0.2, 1.01), 0x7a2f3a, rot=(0, 0, 0.2))))
    for s in (-1, 1):
        c = (-0.55 + s * 0.12 * math.cos(0.2), 0.2 + s * 0.12 * math.sin(0.2), 1.05)
        out.append(named(f'page{s}', box((0.23, 0.34, 0.035), c, 0xf6ecd2, rot=(0, -s * 0.14, 0.2))))
    orb = ball(0.23, (0, 0, 0), WHITE, n=12, m=8)
    rune = [glow('inner', ring(1.25, 0.028, WHITE, z=0.03, n=32, k=3)), glow('outer', ring(1.5, 0.022, WHITE, z=0.03, n=36, k=3))]
    for i in range(8):
        a = math.pi * i / 4
        rune.append(glow(f'mark{i}', square([(0.09, 0.01), (0.09, 0.045)], WHITE, at=(1.375 * math.cos(a), 1.375 * math.sin(a), 0))))
    return {'altar': out, 'altar_orb': [glow('orb', orb)], 'altar_rune': rune}
