"""Đọc lưới do engine/dump.ts ghi ra thành M của stage.py (z lên, gốc ở giữa mặt tiền như nhà bản cũ)."""
import json, subprocess, tempfile
import numpy as np
from stage import A, M
def houses(jobs, lit=0.0):
    a, b = tempfile.mktemp('.json'), tempfile.mktemp('.json'); json.dump(jobs, open(a, 'w')); subprocess.run(['node', str(A / 'engine/dump.ts'), a, b], check=True); out = {}
    for j, o in zip(jobs, json.load(open(b))):
        p = np.array(o['p']).reshape(-1, 3); c = np.array(o['c']).reshape(-1, 3); t = np.array(o['i'], int).reshape(-1, 3); k = np.array(o['k']).reshape(-1, 4); d = j['spec'].get('d', 0)
        e = np.where(k[t[:, 0], 3] == 6, .15 + lit * .6, np.where(k[t[:, 0], 0] > 0, lit, 0)); col = c[t]
        if lit: w = (k[t[:, 0], 0] > 0) & (np.modf(k[t[:, 0], 0] * .618)[0] < .55); e = np.where(k[t[:, 0], 0] > 0, np.where(w, lit, 0), e); col[w] = [1.0, .72, .36]
        out[o['name']] = M(np.stack([p[:, 0], -p[:, 2] + d / 2, p[:, 1]], 1), t, col, e)
    return out
