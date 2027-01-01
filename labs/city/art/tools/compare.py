"""Nhà cũ và nhà của engine, cùng góc, cùng ánh sáng. compare.py <ra.png> <flats|hospital> [mẫu tia]"""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from stage import *; from geom import B; import bld, web
out, k = sys.argv[1], sys.argv[2]; n = int(sys.argv[3]) if len(sys.argv) > 3 else 24
b = dict(kind='flats', w=13.5, d=12, floors=5, seed=31) if k == 'flats' else dict(kind='hospital', w=27, d=17, floors=4, seed=5)
s = dict(kind=k, style='modern', w=b['w'], d=b['d'], floors=b['floors'], seed=int(sys.argv[4]) if len(sys.argv) > 4 else 4); W = web.houses([dict(name=str(i), spec=s, lod=i) for i in (0, 1, 3)])
old = bld.house(b, 'modern', True, 0); L = [old, W['0'], W['1'], W['3']]; g = B(); step = b['w'] + 6; X = [(i - 1.5) * step for i in range(4)]
g.box(-300, 300, -200, 300, -.3, 0, 0x9fb58a, 0); g.box(-300, 300, -9, -2.2, -.02, .02, 0x565d6b, 0); g.box(-300, 300, -2.2, 0, 0, .12, 0xc9c5bb, 0)
reset(); light(MOODS['day']); to_bpy(g.mesh())
for m, x in zip(L, X): to_bpy(m.at(x, 0, .12)); print(len(m.t), 'tam giác')
D = step * 2.35; camera((step * .9, -D, D * .62), (0, 3, b['floors'] * 1.35), 38); shoot(out, MOODS['day'], 1920, 760, n)
