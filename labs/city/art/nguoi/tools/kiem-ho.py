"""Kiểm mặt trước đầu không có khe nhìn xuyên: kiem-ho.py <tên...>. Bắn tia từ trước vào mặt, từ cằm tới đỉnh, trong bề ngang của mặt; tia nào chui vào giữa hai chỗ đặc mà không gặp mặt trước là hở."""
import json, sys, numpy as np
bad = 0
for n in sys.argv[1:]:
    d = json.load(open(f'tmp/c/{n}.json')); raw = open(f'tmp/c/{n}.bin', 'rb').read(); A = {k: np.frombuffer(raw, dtype='<' + t, count=c, offset=o) for k, (o, c, t) in d['parts'].items()}; v = A['v'].reshape(-1, 3); T = v[A['t'].reshape(-1, 3)]; e = np.array(d['face']['LEye']); sg = 1 if e[2] > 0 else -1; T = T[T[:, :, 1].max(1) > e[1] - .1]; N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])[:, 2] * sg; cr = lambda u, w: u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0]; w = abs(e[0]) * 1.9; ys = np.arange(e[1] - .07, v[:, 1].max(), .0025); xs = np.linspace(-w, w, 21) + 1e-4; hole = np.zeros((len(ys), 21), bool)
    for i, y in enumerate(ys):
        S = T[(T[:, :, 1].min(1) <= y) & (T[:, :, 1].max(1) >= y)]; M = N[(T[:, :, 1].min(1) <= y) & (T[:, :, 1].max(1) >= y)]
        for j, x in enumerate(xs): a, b, c = [S[:, k, :2] - [x, y] for k in range(3)]; s = np.stack([cr(b, c), cr(c, a), cr(a, b)], 1); h = (s >= 0).all(1) | (s <= 0).all(1); hole[i, j] = h.any() and not (h & (M > 0)).any()
    hole = hole & (np.roll(hole, 1, 0) | np.roll(hole, -1, 0)); k = hole.sum(); bad += k > 2; print(f'  {n:7} khe {k:3d}/{hole.size}' + ('  << HỎNG ở +%s mm trên mắt' % sorted({int((ys[i] - e[1]) * 1000) for i in np.flatnonzero(hole.any(1))})[:8] if k > 2 else ''))
sys.exit(bad > 0)
