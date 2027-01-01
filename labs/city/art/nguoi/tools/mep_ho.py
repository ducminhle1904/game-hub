"""Tìm cạnh hở trong lưới một người sau khi hàn theo vị trí: mep_ho.py <tên> . In số cạnh hở theo món (ảnh vải)."""
import json, sys, numpy as np
from pathlib import Path
n = sys.argv[1]; D = Path(__file__).parent.parent / 'tmp/c'; I = json.load(open(D / f'{n}.json')); B = open(D / f'{n}.bin', 'rb').read(); g = lambda k: np.frombuffer(B, I['parts'][k][2], I['parts'][k][1], I['parts'][k][0]); v, t, m, z = g('v').reshape(-1, 3), g('t').reshape(-1, 3), g('m'), g('z')
q = np.unique(np.round(v * 1e5).astype(int), axis=0, return_inverse=True)[1].ravel()[t]
for j in np.unique(m):
    s = q[m == j]; e = np.sort(np.concatenate([s[:, [0, 1]], s[:, [1, 2]], s[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); print(j, len(s), 'vùng', np.unique(z[m == j]), 'hở', (c == 1).sum(), 'chung 3+', (c > 2).sum())
if len(sys.argv) > 2:  # vị trí cạnh hở trong hộp x0,x1,z0,z1 (Y lên trong file)
    x0, x1, y0, y1 = map(float, sys.argv[2].split(',')); s = q; e = np.sort(np.concatenate([s[:, [0, 1]], s[:, [1, 2]], s[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); p = np.zeros((q.max() + 1, 3)); p[q.ravel()] = v[t.ravel()]; E = p[u[c == 1]]; k = (E[:, :, 0] > x0).all(1) & (E[:, :, 0] < x1).all(1) & (E[:, :, 1] > y0).all(1) & (E[:, :, 1] < y1).all(1); print(np.round(E[k], 4).tolist())
