"""Đo nhà trùng dáng trên bản đồ mới. twins2.py <bld.py> <nhãn> <map.json...>: cùng phép đo với twins.py (4 nhà cùng loại gần nhất, ba màu lớn nhất giống nhau, tam giác lệch dưới 3%)."""
import importlib.util, json, sys; from pathlib import Path; T = Path(__file__).parent; sys.path.insert(0, str(T))
import numpy as np, geom; geom.LITE = True; sp = importlib.util.spec_from_file_location('bldx', sys.argv[1]); bld = importlib.util.module_from_spec(sp); sp.loader.exec_module(bld)
def sig(b, era):
    m = bld.house(b, era, False, 0); a = np.linalg.norm(np.cross(m.v[m.t[:, 1]] - m.v[m.t[:, 0]], m.v[m.t[:, 2]] - m.v[m.t[:, 0]]), axis=1); c = m.c.mean(1); h = c / np.maximum(c.max(1, keepdims=True), 1e-6); S = {}
    for q, w in zip([tuple(q) for q in np.round(h * 6).astype(int)], a): S[q] = S.get(q, 0) + w
    return tuple(sorted(sorted(S, key=S.get)[-3:])), len(m.t)
R, K = [], {}
for f in sys.argv[3:]:
    m = json.load(open(f)); L = [b for b in m['buildings'] if not b.get('gone')]; S = [sig(b, m['era']) for b in L]; n = t = 0
    for i, b in enumerate(L):
        near = sorted((j for j in range(len(L)) if j != i and L[j]['kind'] == b['kind']), key=lambda j: np.hypot(L[j]['at'][0] - b['at'][0], L[j]['at'][1] - b['at'][1]))[:4]
        if len(near) < 4: continue
        n += 1; h = any(S[j][0] == S[i][0] and abs(S[j][1] - S[i][1]) < .03 * S[i][1] for j in near); t += h; k = K.setdefault(b['kind'], [0, 0]); k[0] += h; k[1] += 1
    R.append(100 * t / n)
print(f'{sys.argv[2]}: {" ".join(f"{x:.1f}%" for x in R)} trên {len(R)} bản đồ |', ', '.join(f'{k} {a}/{n}' for k, (a, n) in K.items()))
