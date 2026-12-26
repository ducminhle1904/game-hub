"""Chậu than: chậu sắt ba chân hình vuốt, vành đồng, than cục."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


ON = {'disc': ['ground'], 'stem': ['disc', 'bowl'], 'knot': ['stem'], 'bowl': ['stem'], 'rim': ['bowl'], 'belt': ['bowl'],
      **{f'ash{i}': ['bowl'] for i in range(7)}, **{f'leg{i}': ['bowl'] for i in range(3)}, **{f'toe{i}{j}': [f'leg{i}'] for i in range(3) for j in range(3)}}


def build():
    bowl = lathe([(0.2, 0.86), (0.44, 0.95), (0.72, 1.38), (0.62, 1.38), (0.46, 1.22)], 12, IRON, bottom=True, angle=40)
    out = [named('bowl', bowl),
           named('rim', ring(0.69, 0.08, BRONZE, z=1.39, n=18, k=6)),
           named('belt', ring(0.56, 0.045, BRONZE_D, z=1.11, n=12)),
           named('stem', cyl(0.14, 0.2, 0.2, 0.9, 8, 0x3b3552)),
           named('knot', ball(0.19, (0, 0, 0.62), BRONZE)),
           named('disc', cyl(0.46, 0.34, 0, 0.2, 10, STONE_D))]
    for i in range(3):
        a = -math.pi / 2 + math.pi * 2 * i / 3
        p = lambda r, z: (r * math.cos(a), r * math.sin(a), z)
        out.append(named(f'leg{i}', cone([p(0.42, 1.04), p(0.68, 0.7), p(0.46, 0.34), p(0.66, 0.1)], [0.12, 0.13, 0.095, 0.13], 6, IRON)))
        for j, d in enumerate((-0.2, 0, 0.2)):
            q = lambda r, z, k: (r * math.cos(a + d * k), r * math.sin(a + d * k), z)
            out.append(named(f'toe{i}{j}', cone([q(0.62, 0.11, 0.3), q(0.82, 0.09, 1), q(0.92, 0.01, 1)], [0.065, 0.045, 0.008], 4, GOLD)))
    rand, coals = random.Random(5), []
    # than nguội tối xen giữa để cục than sáng có hình khối
    for i in range(7):
        a, r = i * 0.9 + 0.5, 0.0 if i == 6 else 0.46
        out.append(named(f'ash{i}', ball(0.15, (r * math.cos(a), r * math.sin(a), 1.31), 0x241a28, s=(1, 1, 0.75), n=5, m=3)))
    for i in range(10):
        a, r = i * 2.4, 0.0 if i == 0 else 0.22 if i < 4 else 0.4
        s = 0.1 + rand.random() * 0.07
        o = ball(s, (r * math.cos(a), r * math.sin(a), 1.32 + rand.random() * 0.06 + (0.08 if i < 4 else 0)), WHITE, s=(1, 1, 0.75), n=5, m=3)
        o.rotation_euler = (rand.random(), rand.random(), rand.random() * 3)
        coals.append(glow(f'coal{i}', o))
    return {'brazier': out, 'coals': coals}
