"""Chọn góc máy cho ảnh trộn thời: bắn lưới tia vào khối nhà, chấm phần khung của từng thời và của mặt đường."""
import math, json, sys, numpy as np
H = lambda b: b['h'] + (3.0 if b['era'] == 'medieval' else 1.0)
def rays(eye, at, lens, n=(40, 22)):
    f = np.subtract(at, eye).astype(float); f /= np.linalg.norm(f); r = np.cross(f, (0, 0, 1)); r /= np.linalg.norm(r); u = np.cross(r, f); k = 18 / lens; X, Y = np.meshgrid(np.linspace(-k, k, n[0]), np.linspace(-k * 9 / 16, k * 9 / 16, n[1])); D = f + X[..., None] * r + Y[..., None] * u; return D.reshape(-1, 3)
def hits(eye, D, B):
    best = np.full(len(D), 1e9); who = np.full(len(D), -1); tg = np.where(D[:, 2] < -1e-6, -eye[2] / np.minimum(D[:, 2], -1e-6), 1e9)
    for i, b in enumerate(B):  # hộp xoay: đưa tia về hệ của nhà; mặt tiền ở `at`, sâu về phía sau
        c, s = math.cos(b['yaw']), math.sin(b['yaw']); o = np.array([eye[0] - b['at'][0], eye[1] - b['at'][1]]); ox, oy = o @ (c, s), o @ (-s, c); dx, dy = D[:, 0] * c + D[:, 1] * s, -D[:, 0] * s + D[:, 1] * c
        lo, hi = np.full(len(D), 0.0), np.full(len(D), 1e9)
        for q, d, a, z in ((ox, dx, -b['w'] / 2, b['w'] / 2), (oy, dy, 0, b['d']), (eye[2], D[:, 2], 0, H(b))):
            d = np.where(np.abs(d) < 1e-9, 1e-9, d); t1, t2 = (a - q) / d, (z - q) / d; lo, hi = np.maximum(lo, np.minimum(t1, t2)), np.minimum(hi, np.maximum(t1, t2))
        ok = (hi > lo) & (lo < best); best[ok] = lo[ok]; who[ok] = i
    who[tg < best] = -2; return who, np.minimum(best, tg)
def score(m, p, az, dist, pitch, lens=38, up=2.5):
    at = (*p, up); eye = np.array([p[0] + math.cos(az) * dist * math.cos(pitch), p[1] + math.sin(az) * dist * math.cos(pitch), up + dist * math.sin(pitch)]); B = [b for b in m['buildings'] if math.dist(b['at'], p) < dist + 45]
    who, t = hits(eye, rays(eye, at, lens), B); n = len(who); sh = {e: 0 for e in ('medieval', 'modern', 'future')}; one = 0; kinds = set()
    if t.min() < 13: return None
    for i in set(who.tolist()):
        if i < 0: continue
        k = (who == i).sum() / n; sh[B[i]['era']] += k * (t[who == i].min() < dist * 1.7); one = max(one, k)
        if k > .012: kinds.add((B[i]['era'], B[i]['kind']))
    road = 0; G = eye + rays(eye, at, lens)[who == -2] * t[who == -2][:, None]
    for g in G[::3]: road += min((abs((e2[0] - e1[0]) * (e1[1] - g[1]) - (e1[0] - g[0]) * (e2[1] - e1[1])) / (math.dist(e1, e2) + 1e-6) + 9 * (not -2 < ((g[0] - e1[0]) * (e2[0] - e1[0]) + (g[1] - e1[1]) * (e2[1] - e1[1])) / (math.dist(e1, e2) + 1e-6) < math.dist(e1, e2) + 2) for e1, e2 in SEG), default=99) < 5
    road = road * 3 / n
    return min(.2, sh['medieval']) * 5 + min(.2, sh['modern']) * 4 + min(.16, sh['future']) * 6 + min(.3, road) * 5 + .06 * len(kinds) - max(0, one - .22) * 8, sh, one, road, kinds, eye, at
SEG = []
def best(m, step=20):
    global SEG; out = []
    for n in m['nodes']:
        near = {b['era'] for b in m['buildings'] if math.dist(b['at'], n['at']) < 42}
        if len(n['edges']) < 3 or len(near) < 3: continue
        SEG = [(a, b) for e in m['edges'] for a, b in zip(e['path'], e['path'][1:]) if math.dist(a, n['at']) < 80]
        for a in range(0, 360, step):
            for d, q in ((40, 34), (48, 32), (56, 36)):
                s = score(m, n['at'], math.radians(a), d, math.radians(q))
                if s: out.append((s[0], n['id'], a, d, q, *s[1:]))
    return sorted(out, key=lambda x: -x[0])
if __name__ == '__main__':
    for f in sys.argv[1:]:
        for x in best(json.load(open(f)))[:3]: print(f.split('/')[-1], round(x[0], 2), 'nút', x[1], 'hướng', x[2], 'xa', x[3], x[4], {k: round(v, 2) for k, v in x[5].items()}, 'to nhất', round(x[6], 2), 'đường', round(x[7], 2), len(x[8]))
