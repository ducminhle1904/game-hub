"""Song sắt thụt: song nhọn dày, đinh tán. Thụt 2,62 nên đỉnh không quá 2,6."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


ON = {**{f'bar{i}': ['ground'] for i in range(-5, 6)}, **{f'spike{i}': [f'bar{i}'] for i in range(-5, 6)},
      **{f'rivet{j}_{i}': [f'rail{j}'] for j in range(3) for i in range(-5, 6)}, 'lip': ['ground'], 'cap-1': ['ground'], 'cap1': ['ground']}


def build():
    bars = []
    for i in range(-5, 6):
        x = i * 0.385
        bars += [named(f'bar{i}', cyl(0.085, 0.085, 0, 2.3, 6, IRON, (x, 0))),
                 named(f'spike{i}', lathe([(0.07, 2.26), (0.16, 2.36), (0.01, 2.6)], 4, 0xcfd0e6, at=(x, 0, 0), angle=30))]
    for j, z in enumerate((0.35, 1.25, 2.1)):
        bars.append(named(f'rail{j}', box((4.0, 0.2, 0.15), (0, 0, z), 0x3b3552, bevel=0.035)))
        for i in range(-5, 6):
            r = square([(0.055, 0), (0.02, 0.045)], BRONZE)
            r.rotation_euler, r.location = (math.pi / 2, 0, 0), (i * 0.385, -0.095, z)
            bars.append(named(f'rivet{j}_{i}', r))
    slot = [named('lip', box((4.2, 0.34, 0.06), (0, 0, 0.03), 0x3b3552))]
    slot += [named(f'cap{s}', square([(0.19, 0), (0.19, 0.08), (0.12, 0.13)], STONE_L, at=(s * 2.14, 0, 0))) for s in (-1, 1)]
    return {'grate': bars, 'grate_slot': slot}
