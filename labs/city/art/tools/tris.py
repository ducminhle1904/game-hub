"""Đếm tam giác mỗi loại nhà: bản gần có bo mép, không bo mép, bản không ngói rời."""
import json, sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
import numpy as np, geom, bld
A = Path('/private/tmp/city/art'); out = {}
for era in ('medieval', 'modern', 'future'):
    m = json.load(open(A / f'citygen/maps/{era}-1.json')); S = {}
    for h in m['buildings']: S.setdefault(h['kind'], []).append(h)
    for k, L in S.items():
        r = []
        for near, lite in ((True, False), (True, True), (False, True)):
            geom.LITE = lite; r.append(int(np.median([len(bld.house(h, era, near, 0).t) for h in L[:4]])))
        out.setdefault(k, {})[era] = r
json.dump(out, open(A / 'tris.json', 'w'))
for k, v in out.items(): print(k.ljust(9), ' | '.join(f'{e[:3]} ' + '/'.join(f'{x}' for x in v.get(e, ['-'])) for e in ('medieval', 'modern', 'future')))
