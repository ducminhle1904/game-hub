"""Cổng mê lộ: vòm đá khắc, đá đỉnh vòm hình đầu lâu. Lòng cổng giữ đúng như màn phủ (rộng 2,4)."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


ON = {'footl': ['ground'], 'footr': ['ground'], **{f'block{t}{j}': [f'block{t}{j - 1}' if j else f'foot{t}'] for t in 'lr' for j in range(3)},
      'capl': ['blockl2'], 'capr': ['blockr2'], 'pinl': ['capl'], 'pinr': ['capr'], 'arch0': ['capr'], 'arch8': ['capl'], **{f'arch{i}': [f'arch{i - 1}'] for i in range(1, 8)}, 'key': ['arch4']}


def build():
    out = []
    for s in (-1, 1):
        t = 'l' if s < 0 else 'r'
        x = s * 1.38
        out.append(named(f'foot{t}', box((0.56, 0.82, 0.38), (x, 0, 0.19), STONE_D, bevel=0.08)))
        for j in range(3):
            out.append(named(f'block{t}{j}', box((0.46 - 0.04 * (j % 2), 0.64 - 0.04 * (j % 2), 0.78), (x, 0, 0.75 + j * 0.76), STONE if j % 2 == 0 else STONE_L, bevel=0.07)))
        out += [named(f'cap{t}', box((0.6, 0.8, 0.24), (x, 0, 2.7), STONE_D, bevel=0.06)),
                named(f'pin{t}', square([(0.15, 0), (0.02, 0.26)], BRONZE, at=(s * 1.62, 0, 2.82)))]
        for y in (-0.31, 0.31):
            out.append(named(f'rune{t}{y}', prism([(0, 1.3), (0.11, 1.52), (0, 1.74), (-0.11, 1.52)], 0.05, GOLD, at=(x, y, 0))))
    for i in range(9):
        a0, a1 = math.pi * i / 9, math.pi * (i + 1) / 9
        out_r = 1.66 if i % 2 else 1.74
        pts = [(1.14 * math.cos(a0), 2.75 + 1.0 * math.sin(a0)), (out_r * math.cos(a0), 2.75 + (out_r - 0.14) * math.sin(a0)),
               (out_r * math.cos(a1), 2.75 + (out_r - 0.14) * math.sin(a1)), (1.14 * math.cos(a1), 2.75 + 1.0 * math.sin(a1))]
        out.append(named(f'arch{i}', prism(pts, 0.62 if i % 2 else 0.7, STONE if i % 2 else STONE_L, bevel=0.05)))
    # đá đỉnh vòm đầu lâu, hai mặt như nhau
    out.append(named('key', box((0.5, 0.74, 0.6), (0, 0, 4.05), STONE_D, bevel=0.08)))
    for s in (-1, 1):
        for i, o in enumerate(skull((0, 0, 0), 0.31)):
            o.data.transform(o.matrix_basis)
            o.matrix_basis.identity()
            o.location, o.rotation_euler = (0, s * 0.36, 4.08), (0, 0, 0 if s < 0 else math.pi)
            out.append(named(f'skull{s}_{i}', o))
        out += [named(f'horn{s}{k}', cone([(k * 0.24, s * 0.36, 4.22), (k * 0.55, s * 0.36, 4.3), (k * 0.66, s * 0.36, 4.62)], [0.11, 0.075, 0.01], 6, BRONZE)) for k in (-1, 1)]
    return {'gate': out}
