"""Gương ma: gương đứng khung đồng chạm, đỉnh có đầu lâu cánh."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


Y = 0.14  # mặt kính lùi sau tâm để hình người nằm trước


ON = {'plinth': ['ground'], 'arch': ['rail'], 'rail': ['arch'], 'backing': ['arch', 'rail'], 'face': ['backing'], 'shine0': ['face'], 'shine1': ['face'],
      **{k + t: ['arch'] for k in ('knob', 'gem', 'wing') for t in 'lr'}, 'footl': ['plinth', 'arch'], 'footr': ['plinth', 'arch'],
      'spirel': ['knobl'], 'spirer': ['knobr'], 'skull0': ['arch']}


def arch(r, z, n=12):
    return [(r * math.cos(math.pi * i / n), z + r * math.sin(math.pi * i / n)) for i in range(n + 1)]


def build():
    out = [named('plinth', box((2.0, 0.8, 0.22), (0, 0, 0.11), STONE_D, bevel=0.06)),
           named('arch', tube([(x, Y, z) for x, z in [(0.84, 0.3)] + arch(0.84, 2.48) + [(-0.84, 0.3)]], 0.12, 6, BRONZE, angle=50)),
           named('rail', box((1.8, 0.28, 0.18), (0, Y, 0.3), BRONZE, bevel=0.04)),
           named('backing', prism([(-0.8, 0.35), (0.8, 0.35)] + arch(0.8, 2.48), 0.05, 0x3b2c4a, at=(0, Y + 0.036, 0)))]
    for s in (-1, 1):
        t = 'l' if s < 0 else 'r'
        out += [named(f'foot{t}', box((0.34, 0.56, 0.3), (s * 0.85, 0.02, 0.35), BRONZE_D, bevel=0.08)),
                named(f'knob{t}', ball(0.17, (s * 0.85, Y, 2.48), GOLD)),
                named(f'spire{t}', cone([(s * 0.85, Y, 2.55), (s * 0.9, Y, 2.95)], [0.09, 0.008], 6, GOLD)),
                named(f'gem{t}', ball(0.13, (s * 0.84, Y - 0.06, 1.4), GOLD, s=(1, 1, 1.4)))]
        wing = [(0.14, 3.34), (0.34, 3.66), (0.92, 3.74), (0.76, 3.52), (0.84, 3.34), (0.58, 3.36), (0.56, 3.14), (0.34, 3.28), (0.16, 3.16)]
        out.append(named(f'wing{t}', prism([(s * x, z) for x, z in (wing[::-1] if s > 0 else wing)], 0.09, GOLD, at=(0, Y, 0), bevel=0.025)))
    out += [named(f'skull{i}', o) for i, o in enumerate(skull((0, Y - 0.04, 3.45), 0.22))]
    face = prism([(-0.76, 0.36), (0.76, 0.36)] + arch(0.76, 2.48, 16), 0.012, WHITE, at=(0, Y + 0.006, 0))
    shine = [glow(f'shine{i}', box((w_, 0.008, h), (x, Y - 0.003, z), WHITE, rot=(0, 0.45, 0)))
             for i, (x, z, w_, h) in enumerate([(-0.3, 2.1, 0.09, 1.1), (-0.06, 1.85, 0.045, 0.62)])]
    return {'glass_frame': out, 'glass_face': [glow('face', face)], 'glass_shine': shine}
