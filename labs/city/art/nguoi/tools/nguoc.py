"""Chỗ thủng: engine bỏ mặt sau, nên nơi tia từ ngoài trúng mặt sau trước mà ngay phía sau (3 mm) không có mặt nào quay ra ngoài thì mắt nhìn xuyên vào trong.
Mặt có lót sát sau hay tấm hai mặt trùng nhau không tính. nguoc.py <mức> <tên...>. Biến DIR: soi bản nướng ở thư mục khác"""
import sys
from canh import *
from mathutils.bvhtree import BVHTree
TRAN = {'c': 1., '0': 1., '1': 1.6, '2': 4.}  # %, bậc xa là các khối ghép nên hở khớp nhiều hơn
lv, *names = sys.argv[1:]; bad = 0; D = os.environ.get('DIR') or f'{N}/muc-{lv.lower()}'; P = json.load(open(f'{D}/people.json'))
for n in names:
    r = np.random.default_rng(5); jobs = [dict(who(n, lv, l, c, u, props=GEAR.get(n, []) if l in 'c0' and lv != 'C' else []), dir=D) for l in 'c012' if f'{n}~{l}' in P['tris'] for c, u in (('idle', 0), ('walk', .3), ('sit', 0))]; row = {}
    for j, o in zip(jobs, dump(jobs)):
        v = np.array(o['p']).reshape(-1, 3); t = np.array(o['i']).reshape(-1, 3); F = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); T = BVHTree.FromPolygons(v.tolist(), t.tolist()); hit = 0; where = []
        key = [tuple(sorted(tuple(q) for q in np.round(v[x] * 2000).astype(int).tolist())) for x in t]; cnt = {}
        for k in key: cnt[k] = cnt.get(k, 0) + 1
        for _ in range(9000):
            q = v[t[r.integers(len(t))]].mean(0) + r.normal(0, .004, 3); d = r.normal(size=3); d[1] = -abs(d[1]) * .5; d /= np.linalg.norm(d); h = T.ray_cast(q - d * 4, d)
            if h[0] is None: continue
            hit += 1
            if F[h[2]] @ d <= 0 or cnt[key[h[2]]] > 1: continue
            p = np.array(h[0]); s = p; lot = False
            for _ in range(6):
                g = T.ray_cast(s + d * 1e-5, d)
                if g[0] is None or np.linalg.norm(np.array(g[0]) - p) > .003: break
                if F[g[2]] @ d < 0: lot = True; break
                s = np.array(g[0])
            if not lot: where.append(p)
        k = 100 * len(where) / hit; row.setdefault(j['lod'], []).append(round(k, 1))
        if k > TRAN[j['lod']]: print('   ', n, j['lod'], j['clip'], '%.1f%%' % k, 'quanh', np.round(np.median(where, 0), 2)); bad += 1
    # chân chọc qua váy, áo dài: phần chân vốn nằm khuất trên gấu mà tia từ ngoài, từ trên trúng trước vải
    m = json.load(open(f'{N}/tmp/c/{n}.json')) if lv == 'C' else {}; A = P['bones']; leg = [A.index(f'{a}-{q}') for a in ('thigh', 'calf') for q in 'lr']; lo = []
    if m.get('vay') and m.get('xv'):
        L_ = [l for l in 'c01' if f'{n}~{l}' in P['tris']]; C_ = [q for q in (('idle', 0), ('walk', .05), ('walk', .3), ('walk', .55), ('walk', .8), ('sit', 0), ('eat', 0), ('run', .05), ('run', .3), ('run', .55), ('run', .8), ('dance', .5), ('nap', 0)) if q[0] in P['clips'] and q[0] in P['looks'][n].get('clips', P['clips']) and not (q[0] == 'run' and m.get('xe_ta'))]; J = [dict(who(n, lv, l, c, u), dir=D) for l in L_ for c, u in C_]
        for j, o in zip(J, dump(J)):
            v = np.array(o['p']).reshape(-1, 3); t = np.array(o['i']).reshape(-1, 3); b = np.array(o['b']).reshape(len(v), -1)[:, 0].astype(int)
            if j['clip'] == 'idle': k = np.flatnonzero(np.isin(b[t], leg).all(1) & (v[t][..., 1].min(1) > m['vay'] * m['cao'] + .06))
            if not len(k): continue
            T = BVHTree.FromPolygons(v.tolist(), t.tolist()); K = set(k.tolist()); see = hit = 0
            if j['clip'] == 'idle':  # đứng yên đã nhìn thấy thì là váy bó hay chỗ xẻ tà, không phải chân khuất
                for x in np.repeat(k, 24): d = r.normal(size=3); d[1] = -abs(d[1]) * .8; d /= np.linalg.norm(d); h = T.ray_cast(r.dirichlet([1, 1, 1]) @ v[t[x]] - d * 4, d); K.discard(h[2])
                k = np.array(sorted(K)); continue
            for _ in range(700):
                w = r.dirichlet([1, 1, 1]); q = w @ v[t[k[r.integers(len(k))]]]; d = r.normal(size=3); d[1] = -abs(d[1]) * .8; d /= np.linalg.norm(d); h = T.ray_cast(q - d * 4, d); hit += 1
                if h[2] not in K: continue
                p = np.array(h[0]); x = p  # ngay sau chân còn mặt vải quay ra ngoài: chân đã xuyên ra trước vải. Lộ dưới gấu hay qua chỗ xẻ tà thì sau chân không có vải
                for _ in range(6):
                    g = T.ray_cast(x + d * 1e-5, d)
                    if g[0] is None or np.linalg.norm(np.array(g[0]) - p) > .05: break
                    x = np.array(g[0])
                    if g[2] not in K and not np.isin(b[t[g[2]]], leg).all() and np.cross(v[t[g[2]][1]] - v[t[g[2]][0]], v[t[g[2]][2]] - v[t[g[2]][0]]) @ d < 0: see += 1; break
            if 100 * see / hit > 2: print('   ', n, j['lod'], j['clip'], 'chân lộ qua váy %.1f%%' % (100 * see / hit)); bad += 1
            lo.append(100 * see / hit)
    print(n, row, 'chân lộ qua váy, nhiều nhất %.1f%%' % max(lo) if lo else '')
print('HỎNG' if bad else 'đạt', bad)
