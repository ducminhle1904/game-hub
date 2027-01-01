"""Bảng ảnh thẻ của engine/house.ts: engsheet.py <ra.png> <stages|kinds|near>"""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
import sheet, web
F = dict(kind='flats', style='modern', w=13.5, d=12, floors=5, seed=4)
def W(op, st, fl=0): return dict(op=op, stage=st, floors=fl)
if sys.argv[2] == 'stages':
    S = {'0 moi xong': {}, '1 xay: mong': dict(work=W('build', 0)), '2 xay: khung': dict(work=W('build', 1)), '3 xay: boc tuong': dict(work=W('build', 2)), '4 nang tang: tap ket': dict(floors=6, work=W('raise', 0, 4)), '5 nang tang: khung': dict(floors=6, work=W('raise', 1, 4)), '6 nang tang: tuong': dict(floors=6, work=W('raise', 2, 4)),
         '7 cu 0,5': dict(wear=.5), '8 nat 1': dict(wear=1), '9 bo hoang': dict(wear=.9, shut=True), '10 pha: gian giao': dict(wear=.8, work=W('raze', 0)), '11 pha: nua': dict(wear=.8, work=W('raze', 1)), '12 pha: gach vun': dict(wear=.8, work=W('raze', 2)), '13 lap: den khi, day dien': dict(style='brick', addons=['gaslamp', 'wires', 'antenna']), '14 lap: mat troi, chao, sac xe': dict(addons=['solar', 'dish', 'charger', 'sign', 'laundry'])}
else:
    H = dict(kind='hospital', style='modern', w=27, d=17, floors=4, seed=5)
    S = {'benh vien': H, 'benh vien gach': dict(H, style='brick', floors=3), 'benh vien dang xay': dict(H, work=W('build', 1)), 'benh vien nang tang': dict(H, floors=5, work=W('raise', 1, 4)), **{f'can ho {i}': dict(seed=100 + i * 37, w=12 + i % 3 * 1.5, floors=3 + i % 6, style='brick' if i % 3 == 2 else 'modern') for i in range(11)}}
M_ = web.houses([dict(name=k, spec={**F, **v}, lod=0) for k, v in S.items()]); sheet.sheet(sys.argv[1], list(S), 5, 32, 24, 384, 12, get=lambda q: M_[q])
