"""Đo nhà lặp: mỗi nhà so với 4 nhà gần nhất cùng loại. Trùng = cùng ba màu lớn nhất theo diện tích và số tam giác lệch dưới 3%.
twins.py <thời kỳ> [số bản đồ]"""
import json, sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
import numpy as np, geom, bld
A = Path(__file__).parent.parent; era = sys.argv[1]; geom.LITE = True
def sig(b):
    m = bld.house(b, era, False, 0); a = np.linalg.norm(np.cross(m.v[m.t[:, 1]] - m.v[m.t[:, 0]], m.v[m.t[:, 2]] - m.v[m.t[:, 0]]), axis=1); c = m.c.mean(1); h = c / np.maximum(c.max(1, keepdims=True), 1e-6); k = [tuple(q) for q in np.round(h * 6).astype(int)]; S = {}
    for q, w in zip(k, a): S[q] = S.get(q, 0) + w
    return tuple(sorted(sorted(S, key=S.get)[-3:])), len(m.t)
for s in range(1, int(sys.argv[2] if len(sys.argv) > 2 else 1) + 1):
    L = json.load(open(A / f'citygen/maps/{era}-{s}.json'))['buildings']; S = [sig(b) for b in L]; n = t = 0
    for i, b in enumerate(L):
        near = sorted((j for j in range(len(L)) if j != i and L[j]['kind'] == b['kind']), key=lambda j: np.hypot(L[j]['at'][0] - b['at'][0], L[j]['at'][1] - b['at'][1]))[:4]
        if len(near) < 4: continue
        n += 1; t += any(S[j][0] == S[i][0] and abs(S[j][1] - S[i][1]) < .03 * S[i][1] for j in near)
    print(f'{era}-{s}: {t}/{n} nhà ({100 * t / n:.0f}%) có một nhà trùng dáng, trùng màu trong 4 nhà cùng loại gần nhất')
