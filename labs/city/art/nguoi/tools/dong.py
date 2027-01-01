"""Bảy động tác cho từng thân người, từ dữ liệu quay thật của Rocketbox (MIT) cộng IK đặt tay chân. dong.py -> tmp/dong.npz + tmp/dong.json
Góc xoay từng khúc chép thẳng (cùng quy ước Biped); vị trí khớp tính lại theo xương của thân đích nên tay chân không giãn. 20 khung một giây."""
import json, os, numpy as np
from nguoi import BONES, PAR, SRC, TMP
FPS = 20; ix = {b: i for i, b in enumerate(BONES)}; P = [ix[PAR[b]] if b in PAR else -1 for b in BONES]; UP, FWD = np.array([0, 0, 1.]), np.array([0, -1., 0])
nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def rot(a, t): a = nrm(np.asarray(a, float)); c, s = np.cos(t), np.sin(t); x, y, z = a; return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s], [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s], [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])
def between(a, b): a, b = nrm(a), nrm(b); v = np.cross(a, b); s = np.linalg.norm(v); return np.eye(3) if s < 1e-9 else rot(v / s, np.arctan2(s, a @ b))
D = np.pi / 180; X, Y, Z = np.eye(3)
FOLK = {}  # thân lấy từ bộ mức C: tên thân -> file
class Body:
    def __init__(s, fam):
        src = FOLK.get(fam, f'cao/{fam}'); s.fam, s.B = fam, np.load(f'{TMP}/{src}-xuong.npz')['B']; s.R0 = s.B[:, :3, :3] / np.linalg.norm(s.B[:, :3, 0], axis=1)[:, None, None]; s.p0 = s.B[:, :3, 3]
        s.off = np.array([s.R0[P[i]].T @ (s.p0[i] - s.p0[P[i]]) if P[i] >= 0 else s.p0[i] for i in range(23)]); s.leg = s.p0[ix['pelvis'], 2]
        m = json.load(open(f'{TMP}/{src}.json')); raw = np.fromfile(f'{TMP}/{src}.bin', 'u1'); g = lambda k, d: np.frombuffer(raw[m['parts'][k][0]:m['parts'][k][0] + m['parts'][k][1] * 4].tobytes(), d); v = g('v', '<f4').reshape(-1, 3); s.v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).astype(float); s.b, s.w = np.array([*range(23)] + [ix[f'{k}-{q}'] for k in ('thigh', 'calf', 'calf') for q in 'lr'])[g('b', '<u4').reshape(-1, 2)], g('w', '<f4').astype(float); s.used = np.unique(g('t', '<u4')); z = np.zeros(len(s.v), int); z[g('t', '<u4')] = np.repeat(g('z', '<u4'), 3); s.zone = z; s.shoe = np.array([i for i in s.used if z[i] == 5]); s.solid = np.array([i for i in s.used if z[i] != 2])[::3]
        f = m['face']['MUpperLip']; s.lip = s.R0[ix['head']].T @ (np.array([f[0], -f[2], f[1]]) - s.p0[ix['head']])  # môi trong hệ xương đầu
        s.hand = {}  # hệ bàn tay: hướng ngón, lòng bàn tay, trong hệ xương
        for q, sg in (('l', 1), ('r', -1)): h = ix['hand-' + q]; f = nrm(s.p0[ix['fing-' + q]] - s.p0[h]); n = nrm(np.cross(f, FWD) * sg); s.hand[q] = s.R0[h].T @ np.stack([f, n, np.cross(f, n)], 1)
    def fk(s, R, root):
        """R (23,3,3) hướng khúc xương trong không gian, root: chỗ của xương chậu"""
        p = np.zeros((23, 3)); p[0] = root
        for i in range(1, 23): p[i] = p[P[i]] + R[P[i]] @ s.off[i]
        return p
    def skin(s, R, p, sel): i, w = s.b[sel], s.w[sel, None]; q = lambda k: np.einsum('nij,nj->ni', R[i[:, k]] @ s.R0[i[:, k]].transpose(0, 2, 1), s.v[sel] - s.p0[i[:, k]]) + p[i[:, k]]; return q(0) * w + q(1) * (1 - w)
def under(j, i):
    while j >= 0 and j != i: j = P[j]
    return j == i
TREE = [[j for j in range(23) if under(j, i)] for i in range(23)]
def turn(R, b, Q): R = R.copy(); j = TREE[ix[b]]; R[j] = Q @ R[j]; return R
def limb(B, R, p, chain, target, pole, hold=True):
    """hai khúc: gốc, giữa, ngọn; `pole` là hướng gối hoặc khuỷu nhô ra. Khúc ngọn giữ nguyên hướng nếu `hold`"""
    a, b, c = [ix[k] for k in chain]; l1, l2 = np.linalg.norm(B.off[b]), np.linalg.norm(B.off[c]); d = target - p[a]; L = np.clip(np.linalg.norm(d), abs(l1 - l2) + 1e-3, (l1 + l2) * .999); u = nrm(d); x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = np.sqrt(max(l1 * l1 - x * x, 0)); q = nrm(pole - (pole @ u) * u); mid = p[a] + u * x + q * h; tip = p[a] + u * L; keep = R[TREE[c]].copy()
    R = turn(R, chain[0], between(p[b] - p[a], mid - p[a])); p = B.fk(R, p[0]); R = turn(R, chain[1], between(p[c] - p[b], tip - p[b]))
    if hold: R[TREE[c]] = keep
    return R, B.fk(R, p[0])
def palm(B, R, p, q, fing, normal, curl=.35):
    """đặt bàn tay: ngón chỉ hướng `fing`, lòng úp về `normal`, ngón cong `curl` rad"""
    f = nrm(np.asarray(fing, float)); n = np.asarray(normal, float); n = nrm(n - (n @ f) * f); H = np.stack([f, n, np.cross(f, n)], 1) @ B.hand[q].T; R = R.copy(); h, k = ix['hand-' + q], ix['fing-' + q]; R[h] = H; R[k] = rot(np.cross(f, n), curl) @ H @ B.R0[h].T @ B.R0[k]; return R, B.fk(R, p[0])
def source(name):
    d = np.load(f'{TMP}/dong/{name}.npz'); b = [str(x) for x in d['bones']]; W = d['W'][:, [b.index('Bip01 ' + SRC[k]) for k in BONES]]; R = W[..., :3, :3]; return R / np.linalg.norm(R[..., :1], axis=-2, keepdims=True), W[:, 0, :3, 3], float(np.load(f'{TMP}/luoi/{"Male_Adult_12" if name[0] == "m" else "Female_Adult_01"}.npz')['B'][0, 2, 3])
def slerp(A, C, k):
    """trộn hai hướng (cùng cỡ mảng) bằng cách chiếu trung bình về ma trận xoay"""
    M = A * (1 - k) + C * k; u, _, v = np.linalg.svd(M); d = np.sign(np.linalg.det(u @ v)); u[..., :, 2] *= d[..., None]; return u @ v
def at(R, r, t): i = np.clip(int(t), 0, len(R) - 2); k = t - i; return slerp(R[i], R[i + 1], k), r[i] * (1 - k) + r[i + 1] * k
def window(R, r, lo, hi, live=0., span=None):
    """đoạn lặp khớp nhất: đầu và cuối giống nhau cả dáng lẫn đà, chân không bước; `live` > 0 thì thích đoạn tay cử động nhiều"""
    f = np.concatenate([(R[:, [ix[k] for k in ('chest', 'head', 'farm-l', 'farm-r', 'hand-l', 'hand-r', 'thigh-l', 'thigh-r', 'calf-l', 'calf-r')]][..., 0]).reshape(len(R), -1), r * 4], 1); v = np.gradient(f, axis=0) * 6; best = None
    s0, s1 = span or (12, len(R) - 2)
    for a in range(s0, s1 - lo, 3):
        for b in range(a + lo, min(a + hi, s1), 3):
            c = np.abs(f[a] - f[b]).sum() + np.abs(v[a] - v[b]).sum(); s = f[a:b, -3:].std(0).sum() * 3 + f[a:b, 18:30].std(0).sum() * 2; c += s - live * f[a:b, 6:18].std(0).sum()
            if best is None or c < best[0]: best = (c, a, b)
    return best[1:]
def loop(name, lo, hi, live=0., cut=None, fade=9):
    R, r, h = source(name); a, b = cut or window(R, r, lo, hi, live); n = round((b - a) / 30 * FPS); out = []
    for i in range(n):
        t = a + (b - a) * i / n; Q, q = at(R, r, t); k = (t - (b - fade)) / fade
        if k > 0: k = k * k * (3 - 2 * k); Q2, q2 = at(R, r, t - (b - a)); Q, q = slerp(Q, Q2, k), q * (1 - k) + q2 * k
        out.append((Q, q))
    return [Q for Q, _ in out], np.array([q for _, q in out]), h, (a, b)
def settle(B, R, p, zero=0., sel=None): y = B.skin(R, p, B.shoe if sel is None else sel)[:, 2].min() - zero; return p - [0, 0, y]
def chan(B, fr, lo=.02, hi=.045):
    """bàn chân nào đang ở sát đất thì hạ hoặc nâng cho đúng đế chạm đất; bàn đang nhấc cao hơn `hi` giữ nguyên, ở giữa thì chuyển dần"""
    sel = {q: np.flatnonzero(np.isin(B.b[:, 0], [ix['foot-' + q], ix['toe-' + q]])) for q in 'lr'}; out = []
    for R, p in fr:
        for _ in range(2):
            for q in 'lr': m = B.skin(R, p, sel[q])[:, 2].min(); e = np.clip((hi - m) / (hi - lo), 0, 1); R, p = limb(B, R, p, [f'thigh-{q}', f'calf-{q}', f'foot-{q}'], p[ix['foot-' + q]] - [0, 0, m * e * e * (3 - 2 * e)], R[ix['calf-' + q]] @ B.R0[ix['calf-' + q]].T @ FWD)
        out.append((R, p))
    return out
def lock(B, fr, tread, lift=0.):
    """chân đang chạm đất phải đứng yên trên mặt đất trôi đều `tread` (m mỗi khung, về phía sau): nắn cổ chân bằng IK, vào ra êm"""
    n = len(fr); ank = {q: np.array([p[ix['foot-' + q]] for _, p in fr]) for q in 'lr'}; toe = {q: np.array([p[ix['toe-' + q]] for _, p in fr]) for q in 'lr'}; low = {q: np.minimum(ank[q][:, 2] - ank[q][:, 2].min(), 9) + (toe[q][:, 2] - toe[q][:, 2].min()) for q in 'lr'}; fix = {q: np.zeros((n, 3)) for q in 'lr'}; slip = []
    for q in 'lr':
        v = np.roll(toe[q], -1, 0) - toe[q]; on = (toe[q][:, 2] - toe[q][:, 2].min() < .022) & (np.abs(v[:, 1] - tread) < .035)
        if not tread: on[:] = True
        g = toe[q] - np.outer(np.arange(n), [0, tread, 0]); start = next((i for i in range(n) if on[i] and not on[i - 1]), 0); run = []
        for j in range(start, start + n + 1):
            i = j % n
            if on[i] and j < start + n: run.append((j, toe[q][i] - np.array([0, tread * (j - start), 0]))); continue
            if run: m = np.mean([x[1] for x in run], 0); slip.append(max(np.linalg.norm((x[1] - m)[:2]) for x in run) * 2); [fix[q].__setitem__(k % n, (m - x) * [1, 1, 0]) for k, x in run]
            run = []
        w = on.astype(float)
        for _ in range(2): w = np.maximum(w, .5 * (np.roll(w, 1) + np.roll(w, -1)) * .8)
        f = fix[q].copy()
        for _ in range(3): f = np.where(on[:, None], f, (np.roll(f, 1, 0) + np.roll(f, -1, 0)) / 2)
        fix[q] = f; free = [i for i in range(n) if not on[i]]
        if lift and free:
            s = next(i for i in free if on[i - 1]); m = 0
            while not on[(s + m) % n]: m += 1
            for j in range(m): fix[q][(s + j) % n, 2] += lift * np.sin(np.pi * (j + 1) / (m + 1))
    out = []
    for i, (R, p) in enumerate(fr):
        for q in 'lr': R, p = limb(B, R, p, [f'thigh-{q}', f'calf-{q}', f'foot-{q}'], p[ix['foot-' + q]] + fix[q][i], R[ix['calf-' + q]] @ B.R0[ix['calf-' + q]].T @ FWD)
        out.append((R, p))
    return out, max(slip or [0])
def lan(B, fr, tread):
    """khoá chân lúc chạy: bàn chân lăn từ gót lên mũi, nên ghim theo đúng những điểm đế đang chạm đất chứ không theo khớp; chân đưa tới thì nhấc khỏi đất. Trả thêm đoạn trượt còn lại (m)"""
    sel = {q: np.flatnonzero(np.isin(B.b[:, 0], [ix['foot-' + q], ix['toe-' + q]])) for q in 'lr'}; n = len(fr); k = B.leg / .87; seg = {}; left = 0
    def soi(q): V = np.array([B.skin(R, p, sel[q]) for R, p in fr]); z = V[:, :, 2].min(1); w = np.exp(-(V[:, :, 2] - z[:, None]) / .006)[..., None]; d = np.roll(V, -1, 0) - V; return z, (d * w).sum(1) / w.sum(1)
    for q in 'lr':  # lúc chạm đất: sát đất và trôi cùng chiều với đất; lấy đoạn dài nhất
        z, d = soi(q); on = (z < .035 * k) & (d[:, 1] / tread > .6); best = (0, 0)
        for a in range(n):
            if on[a] and not on[a - 1]:
                m = 0
                while on[(a + m) % n] and m < n: m += 1
                best = max(best, (m, a))
        seg[q] = best
    for _ in range(4):
        fix = {}; left = 0
        for q in 'lr':
            z, d = soi(q); m, a = seg[q]; c = np.zeros((n, 3)); I = (a + np.arange(m)) % n; J = (a + m + np.arange(n - m)) % n; acc = np.concatenate([np.zeros((1, 3)), np.cumsum(([0, tread, 0] - d[I[:-1]]) * [1, 1, 0], 0)]); acc -= acc.mean(0); left = max(left, np.ptp(acc[:, :2], axis=0).max()); acc[:, 2] = -z[I]; c[I] = acc
            t = (np.arange(n - m) + 1) / (n - m + 1); e = (t * t * (3 - 2 * t))[:, None]; c[J] = acc[-1] * (1 - e) + acc[0] * e; c[J, 2] += np.maximum(0, .055 * k * np.sin(np.pi * t) ** .7 - (z[J] + c[J, 2])); fix[q] = c
        out = []
        for i, (R, p) in enumerate(fr):
            for q in 'lr': R, p = limb(B, R, p, [f'thigh-{q}', f'calf-{q}', f'foot-{q}'], p[ix['foot-' + q]] + fix[q][i], R[ix['calf-' + q]] @ B.R0[ix['calf-' + q]].T @ FWD)
            out.append((R, p))
        fr = out
    return fr, left
def stoop(B, R, p, k=1.):
    """dáng người già: lưng còng, cổ vươn, gối hơi chùng"""
    R = turn(R, 'spine', rot(X, 9 * D * k)); [R.__setitem__(TREE[ix[f'thigh-{q}']], rot(X, -9 * D * k) @ R[TREE[ix[f'thigh-{q}']]]) for q in 'lr']; R = turn(R, 'chest', rot(X, 13 * D * k)); R = turn(R, 'neck', rot(X, 4 * D * k)); R = turn(R, 'head', rot(X, -19 * D * k))
    for q in 'lr': R = turn(R, f'thigh-{q}', rot(X, -8 * D * k)); R = turn(R, f'calf-{q}', rot(X, 14 * D * k)); R = turn(R, f'foot-{q}', rot(X, -6 * D * k)); R = turn(R, f'uarm-{q}', rot(X, -18 * D * k)); R = turn(R, f'farm-{q}', rot(X, -10 * D * k))
    return R, B.fk(R, p[0])
SEAT = .48  # mặt ghế đang dùng
HEEL = dict(m=11, elder=17, ong=17, ba=14)  # độ nhấc gót khi ngồi: ghế 0,48 cao hơn khoeo chân nên người ta kiễng nhẹ, đùi mới nằm ngang
CANE = .80  # gậy dài, tính từ lòng bàn tay
def cane(B, R, p, tip, hand):
    R, p = limb(B, R, p, ['uarm-r', 'farm-r', 'hand-r'], hand, np.array([-.75, .8, -.2]), False); d = nrm(tip - p[ix['hand-r']]); return palm(B, R, p, 'r', nrm(FWD * .8 + d * .55), d, .95)
def clips(fam, more=False):
    B = Body(fam); old, kid, she = fam in ('elder', 'ong', 'ba'), fam in ('child', 'boy', 'girl'), fam in ('f', 'girl'); out = {}; T = np.pi * 2; ref = B.leg; arm = np.linalg.norm(B.off[ix['farm-l']]) + np.linalg.norm(B.off[ix['hand-l']]); note = {}
    def frames(Rs, rs, h): k = B.leg / h; return [(R, B.fk(R, r * [k, k, k])) for R, r in zip(Rs, rs)]
    ground = lambda fr: [(R, settle(B, R, p)) for R, p in fr]
    # đứng
    Rs, r, h, cut = loop('f_idle_neutral_02' if she else 'm_idle_neutral_02', 84, 126); r = r - [r[:, 0].mean(), r[:, 1].mean(), 0]; fr = frames(Rs, r, h); fr = [stoop(B, *x) for x in fr] if old else fr; fr, note['đứng trượt'] = lock(B, fr, 0); idle = ground(fr); idle = chan(B, idle) if old else idle; note['đoạn đứng'] = cut
    if old: idle = [cane(B, R, p, np.array([-.25, -.30, 0]), np.array([-.23, -.27, CANE + .02])) for R, p in idle]
    out['idle'] = (idle, 0)
    # đi
    n0 = 'm_walk_slow_01' if old else 'f_walk_neutral_01' if she else 'm_walk_neutral_01'; Rs, r, h = source(n0); m = len(Rs) - 1; sec = m / 30 * (1.12 if old else 1); n = round(sec * FPS); adv = (r[-1, 1] - r[0, 1]) * (.62 if old else 1); L = []
    if old:  # bước ngắn: thu góc đùi quanh dáng trung bình
        mean = slerp(Rs.mean(0), Rs.mean(0), 0); Rs = np.array([np.where(np.isin(np.arange(23), [ix[f'{a}-{q}'] for a in ('thigh', 'calf', 'foot', 'toe') for q in 'lr'])[:, None, None], slerp(mean, R, .64), R) for R in Rs])
    for i in range(n): t = m * i / n; Q, q = at(Rs, r, t); q = q - [0, r[0, 1] + (r[-1, 1] - r[0, 1]) * i / n, 0]; L.append((Q, q))
    r = np.array([q for _, q in L]); r[:, 0] -= r[:, 0].mean(); r[:, 1] = (r[:, 1] - r[:, 1].mean()) * (.6 if old else 1); fr = frames([Q for Q, _ in L], r, h); fr = [stoop(B, *x) for x in fr] if old else fr; tread = -adv * B.leg / h / n; fr = ground(fr)
    v = [np.roll([p[ix[f'toe-{q}']] for _, p in fr], -1, 0) - np.array([p[ix[f'toe-{q}']] for _, p in fr]) for q in 'lr']; z = [np.array([p[ix[f'toe-{q}'], 2] for _, p in fr]) for q in 'lr']; real = float(np.median(np.concatenate([a[(b - b.min() < .012), 1] for a, b in zip(v, z)]))); note['đất trôi'] = (round(tread * FPS, 3), round(real * FPS, 3)); tread = real if old else tread
    fr, note['đi trượt trước khi khoá'] = lock(B, fr, tread, .022 if old else 0.); walk = ground(fr); note['đi trượt'] = lock(B, walk, tread)[1]
    if old:
        w = []
        for i, (R, p) in enumerate(walk):
            u = (i / n + note.get('pha', .12)) % 1; half = tread * n / 2; y = -.40 + (u / .5) * half if u < .5 else -.40 + half * (1 - (lambda a: a * a * (3 - 2 * a))((u - .5) / .5)); zt = 0 if u < .5 else .07 * np.sin((u - .5) * T); w.append(cane(B, R, p, np.array([-.27, y, zt]), np.array([-.25, -.27 + (y + .30) * .35, CANE + .01 + zt * .6])))
        walk = w
    out['walk'] = (walk, tread * FPS)
    # nói chuyện
    Rs, r, h, cut = loop('f_gestic_talk_neutral_01' if she else 'm_gestic_talk_neutral_01', 90, 138, 1.1); r = r - [r[:, 0].mean(), r[:, 1].mean(), 0]; fr = frames(Rs, r, h); fr = [stoop(B, *x) for x in fr] if old else fr; fr, _ = lock(B, fr, 0); fr = ground(fr); fr = chan(B, fr) if old else fr; note['đoạn nói'] = cut
    if old: fr = [cane(B, R, p, np.array([-.25, -.30, 0]), np.array([-.23, -.27, CANE + .02])) for R, p in fr]
    out['talk'] = (fr, 0)
    # ngồi: mông ở y = 0, bàn chân ở đất, tức -0,48 với ghế hiện có
    seat = SEAT; bum = np.array([i for i in B.used if B.zone[i] == 4 and B.b[i, 0] in (ix['pelvis'], ix['spine'], ix['thigh-l'], ix['thigh-r'])])
    knee = lambda q, p: (lambda l1, dz: p[ix['thigh-' + q]][1] - np.sqrt(max(l1 * l1 - dz * dz, .01)))(np.linalg.norm(B.off[ix['calf-' + q]]), p[ix['thigh-' + q]][2] - (np.linalg.norm(B.off[ix['foot-' + q]]) + B.p0[ix['foot-' + q], 2] - seat))
    def seated(fr):
        """đặt người lên ghế 0,48 m: mông chạm nệm, bàn chân chạm đất, gối gập"""
        S, F = [], []
        for R, p in fr:
            if old: R = turn(R, 'chest', rot(X, 12 * D)); R = turn(R, 'head', rot(X, -10 * D)); p = B.fk(R, p[0])
            q = B.skin(R, p, bum); q = q[q[:, 1] > p[0][1] - .12]; p = p - [0, p[0][1] - .02, q[:, 2].min() + .012]; S.append((R, p))  # nệm lún 12 mm
        foot = {q: np.mean([p[ix[f'foot-{q}']] for _, p in S], 0) for q in 'lr'}
        for R, p in S:
            for go in (0, 1):  # đặt chân, nhấc người khỏi nệm, rồi đặt chân lại
                for q, sg in (('l', 1), ('r', -1)):
                    low = min(seat, B.leg * .985 / 2 + .1) if kid else seat; ft = ix['foot-' + q]; tgt = np.array([sg * max(.09, abs(foot[q][0])), p[ix['calf-' + q]][1] + .02 if kid else np.clip(foot[q][1], *(knee(q, p) + np.array([-.015, .07]))), B.p0[ft, 2] - low + .004]); tgt = tgt if not kid else np.array([sg * .085, p[ix['thigh-' + q]][1] - np.linalg.norm(B.off[ix['calf-' + q]]) * .97, p[ix['thigh-' + q]][2] - np.linalg.norm(B.off[ft]) * .97]); R = R.copy(); yaw = rot(Z, sg * 8 * D); [R.__setitem__(ix[f'{a}-{q}'], yaw @ B.R0[ix[f'{a}-{q}']]) for a in ('foot', 'toe')]; ball = B.R0[ft] @ B.off[ix['toe-' + q]]; tip = rot(X, HEEL.get(fam, 0) * D); R[ft] = yaw @ tip @ B.R0[ft]; tgt = tgt + yaw @ (ball - tip @ ball) + Y * .0035 * HEEL.get(fam, 0); R, p = limb(B, R, p, [f'thigh-{q}', f'calf-{q}', f'foot-{q}'], tgt, FWD + UP * .35 + X * sg * .1)
                k = B.skin(R, p, bum); k = k[(k[:, 1] > -.21) & (k[:, 1] < .21)]
                if not go: p = p - [0, 0, min(0., k[:, 2].min() + .02)]
            F.append((R, p))
        return F
    Rs, r, h, cut = loop('f_sit_chair_breathe_01' if she else 'm_sit_chair_breathe_01', 78, 114); r = r - r.mean(0) + [0, 0, 0]; F = seated(frames(Rs, r, h))
    out['sit'] = (F, 0); note['đoạn ngồi'] = cut
    # nằm ngửa, đầu về -Z của lưới (tức +Y ở đây), giữa người ở gốc
    n = 80; R0, p0 = idle[0] if not old else (ground(frames(*loop('m_idle_neutral_02', 84, 126)[:3])[:1])[0]); G = rot(X, -90 * D); fr = []; Rl = R0.copy()
    for q, sg in (('l', 1), ('r', -1)): Rl = turn(Rl, f'thigh-{q}', B.R0[ix[f'thigh-{q}']] @ Rl[ix[f'thigh-{q}']].T); [Rl.__setitem__(ix[f'{a}-{q}'], B.R0[ix[f'{a}-{q}']]) for a in ('thigh', 'calf', 'foot', 'toe')]; Rl = turn(Rl, f'thigh-{q}', rot(Y, sg * -3 * D)); Rl = turn(Rl, f'foot-{q}', rot(Z, sg * 16 * D) @ rot(X, 24 * D))
    for k in ('spine', 'chest', 'neck', 'head'): Rl = turn(Rl, k, B.R0[ix[k]] @ Rl[ix[k]].T)
    Rl = turn(turn(Rl, 'neck', rot(X, 8 * D)), 'head', rot(X, 7 * D) @ rot(Z, 9 * D))
    for i in range(n):
        s = np.sin(i / n * T); R = turn(Rl, 'chest', rot(X, .8 * D * s)); R = turn(R, 'neck', rot(X, -.8 * D * s)); p = B.fk(R, np.zeros(3)); c = p[ix['chest']]; k = arm / .55
        R, p = limb(B, R, p, ['uarm-l', 'farm-l', 'hand-l'], p[ix['uarm-l']] + np.array([.20, -.02, -.50]) * k, np.array([.9, .5, 0]), False); R, p = palm(B, R, p, 'l', [.12, -.1, -1], [-.25, 1, 0], .4)
        R, p = limb(B, R, p, ['uarm-r', 'farm-r', 'hand-r'], np.array([-.075, -.155 * k - .006 * s, p[ix['spine'], 2] + .06]), np.array([-1, .75, -.1]), False); R, p = palm(B, R, p, 'r', [.96, -.08, -.12], [.05, 1, -.1], .25)
        R = np.einsum('ij,njk->nik', G, R); p = B.fk(R, np.zeros(3)); fr.append((R, p))
    mid = np.concatenate([B.skin(*fr[0], B.solid)]); c = (mid.max(0) + mid.min(0)) / 2; fr = [(R, p - [c[0], c[1], B.skin(R, p, B.solid)[:, 2].min() + .015]) for R, p in fr]; out['lie'] = (fr, 0)
    # ôm: hai người cùng động tác, đứng đối mặt cách HUG; tay phải vòng qua vai trái người kia, tay trái luồn dưới
    gap = .33 * B.leg / .87; fr = []; base = idle if not old else chan(B, ground([stoop(B, *x) for x in ground(frames(*loop('m_idle_neutral_02', 84, 126)[:3]))])); n = 64; sh = p0[ix['uarm-r'], 2]
    for i in range(n):
        s = np.sin(i / n * T); R, p = base[i % len(base)] if i < len(base) else base[-1]; R, p = base[0]; R = turn(R, 'pelvis', rot(Y, 1.1 * D * s)); [R.__setitem__(TREE[ix[f'thigh-{q}']], base[0][0][TREE[ix[f'thigh-{q}']]]) for q in 'lr']; R = turn(R, 'spine', rot(X, 4 * D)); [R.__setitem__(TREE[ix[f'thigh-{q}']], base[0][0][TREE[ix[f'thigh-{q}']]]) for q in 'lr']; R = turn(R, 'chest', rot(X, (5 + .7 * s) * D)); R = turn(R, 'neck', rot(Y, -9 * D) @ rot(X, 2 * D)); R = turn(R, 'head', rot(Y, -10 * D) @ rot(Z, -16 * D) @ rot(X, 4 * D)); R = turn(R, 'clav-r', rot(Y, 12 * D)); p = B.fk(R, p[0]); hz = B.leg / .87
        R, p = limb(B, R, p, ['uarm-r', 'farm-r', 'hand-r'], np.array([-.03, -gap - .172, sh - .10 + .004 * s]), np.array([-.8, .1, .9]), False); R, p = palm(B, R, p, 'r', [.75, .12, -.65], [.1, 1, .1], .3)
        R, p = limb(B, R, p, ['uarm-l', 'farm-l', 'hand-l'], np.array([.02, -gap - .166, sh - .33 - .004 * s]), np.array([1, .2, -.5]), False); R, p = palm(B, R, p, 'l', [-.98, .1, .12], [.1, 1, 0], .3); fr.append((R, p))
    fr, _ = lock(B, fr, 0); fr = ground(fr); out['hug'] = (chan(B, fr) if old else fr, 0); note['ôm cách'] = round(gap, 3)
    # bế con và đi: bé nằm ngang trước ngực, đầu gối lên khuỷu trái; cẳng tay trái đỡ dưới lưng, tay phải đặt nhẹ trên chăn; chỗ tay tính theo ngực nên đi theo nhịp người
    fr = []; ch = ix['chest']
    for i, (R, p) in enumerate(walk if not old else out['walk'][0]):
        R = turn(R, 'chest', rot(X, -5 * D)); [R.__setitem__(TREE[ix[f'thigh-{q}']], walk[i][0][TREE[ix[f'thigh-{q}']]]) for q in 'lr']; R = turn(R, 'head', rot(X, 12 * D) @ rot(Z, 14 * D)); p = B.fk(R, p[0]); Q = R[ch] @ B.R0[ch].T; k = arm / .55; g = lambda x, y, z: p[ch] + Q @ (np.array([x, y, z]) * k)
        R, p = limb(B, R, p, ['uarm-l', 'farm-l', 'hand-l'], g(.015, -.235, -.178), np.array([.8, .55, -.6]), False); R, p = palm(B, R, p, 'l', Q @ np.array([-.97, -.16, .02]), Q @ np.array([0, .25, 1]), .30)
        R, p = limb(B, R, p, ['uarm-r', 'farm-r', 'hand-r'], g(-.088, -.292, .052), np.array([-.9, .35, -.55]), False); R, p = palm(B, R, p, 'r', Q @ np.array([.95, .05, .10]), Q @ np.array([.10, .42, -.9]), .30); fr.append((R, p))
    out['carry'] = (fr, tread * FPS)
    if more: from dong_them import them; them(dict(B=B, fam=fam, old=old, kid=kid, she=she, out=out, note=note, frames=frames, ground=ground, seated=seated, arm=arm, base=base, lying=(Rl, G, mid)))
    return B, out, note
VAYX = [f'sk-{a}-{q}' for a in 'tkh' for q in 'lr']  # xương ảo của váy, vạt áo dài: mức giữa đùi, gối, gấu
THEO = {'xua': (.8, .75, .62)}.get(os.environ.get('THOI'), (.97, .95, .82))  # vòng váy theo chân bao nhiêu phần: váy rộng thời xưa trễ lại, đồ bó thời nay và thời sau đi sát chân
XUA_ = os.environ.get('THOI') == 'xua'
def cham_san(M, o, rx, ry, d0, d1, k, san):
    """vòng váy rộng không chìm qua sàn hay mặt ghế: ép theo chiều đứng, mép dưới nằm trên `san`, mép trên hạ theo tới khi phủ sát chân, như vải rũ xuống. d0, d1: phần vải trên dưới vòng này cũng theo nó"""
    c = [o[2] + M[2, 2] * d * k for d in (d0, d1)]; h = np.hypot(M[2, 0] * rx, M[2, 1] * ry) * k; a, b = min(c) - h, max(c) + h; lo = san + .005; hut = lo - a
    if hut <= 0: return M, o
    g = (max(b - hut, min(b, o[2] + .085 * k), lo + .05 * k) - lo) / (b - a); return np.diag([1, 1, g]) @ M, np.array([o[0], o[1], lo + g * (o[2] - a)])
def truoc_ghe(M, o, rx, ry, d0, d1, k, mep=-.215):
    """ngồi: vải từ gối trở xuống rủ trước mép ghế, không chui qua mặt ghế"""
    c = [o[1] + M[1, 2] * d * k for d in (d0, d1)]; h = np.hypot(M[1, 0] * rx, M[1, 1] * ry) * k; a, b = min(c) - h, max(c) + h
    if b <= mep: return M, o
    g = max((mep - a) / (b - a), .25); return np.diag([1, g, 1]) @ M, np.array([o[0], a + g * (o[1] - a), o[2]])
def vay_ao(B, A, p):
    """váy không dính cứng vào chân: vòng vải ở ba mức dời theo chân một phần, giữ gần thẳng theo hông; ngồi thì theo hẳn chân và xẹp lại quanh ống chân. Trả (6,3,3), (6,3), gốc (6,3)"""
    G = A[0]; b = lambda o: p[0] + G @ (o - B.p0[0]); up = G @ Z; M, O, K = [], [], []
    for a in 'tkh':
        for q in 'lr':
            t, c, f = [ix[f'{n}-{q}'] for n in ('thigh', 'calf', 'foot')]; goc = lambda r: np.degrees(np.arccos(np.clip(nrm(p[ix['calf-' + r]] - p[ix['thigh-' + r]]) @ -up, -1, 1))); g = min(goc('l'), goc('r')) if XUA_ else goc(q); s = np.clip((g - 32) / 40, 0, 1); s = s * s * (3 - 2 * s); mid = lambda P_: P_[t] * .5 + P_[c] * .5; o0, o = {'t': (mid(B.p0), mid(p)), 'k': (B.p0[c], p[c]), 'h': (B.p0[f], p[f])}[a]; fo, qr, sc = {'t': (THEO[0], (G, A[t], .5), .55), 'k': (THEO[1], (G, A[c], .3), .42), 'h': (THEO[2], (G, A[c], .25), .55)}[a]; e = o - b(o0); v = (e @ up) * up; e = (e - v) * (fo + (1 - fo) * s) + v * (.3 + .7 * s); Q = slerp(qr[0][None], qr[1][None], qr[2] + (1 - qr[2]) * s)[0]; y = (1 + (sc - 1) * s) * (1 - .42 * np.clip(1.2 * (1 - abs(up[2])) - .2, 0, 1) * (1 - s)); e = e + Q @ [0, -{'t': .042, 'k': .03, 'h': .0}[a] * s * min(1., (B.leg / .80) ** 5), 0]; M.append(Q @ np.diag([1 + ({'t': .95, 'k': .85, 'h': .76}[a] - 1) * s, y, 1.])); O.append(b(o0) + e); K.append(o0)
            V_ = dict(t=(.22, .25, -.08, .08), k=(.29, .34, -.20, .08), h=(.36, .42, -.03, .10)) if B.fam in ('f', 'girl', 'ba') else dict(t=(.19, .18, -.08, .08), k=(.20, .19, -.10, .08), h=(.20, .20, -.03, .10)); ngoi = p[f][2] < -.05
            if XUA_ and ngoi and a != 't' and B.fam in ('f', 'girl', 'ba'): M[-1], O[-1] = truoc_ghe(M[-1], O[-1], *V_[a], B.leg / .80)
            if XUA_: M[-1], O[-1] = cham_san(M[-1], O[-1], *V_[a], B.leg / .80, -.48 if a != 't' and ngoi else 0.)
    M, O, K = np.array(M), np.array(O), np.array(K)
    if XUA_ and B.fam in ('f', 'girl', 'ba'):  # váy rộng là một ống vải: hai nửa trái phải không tách nhau quá nửa bước chân, không thì gấp thành bậc ngay giữa
        D = O - np.array([b(o) for o in K]); m = .55 * (1 - s)
        for i in (0, 2, 4): j = [i, i + 1]; D[j] = D[j] * (1 - m) + D[j].mean(0) * m; M[j] = M[j] * (1 - m) + M[j].mean(0) * m
        O = D + np.array([b(o) for o in K])
    return M, O, K
def matrices(B, fr):
    """ma trận da, đổi sang Y lên, mặt trước +Z"""
    C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]]); o = np.zeros((len(fr), 29, 3, 4))
    for i, (R, p) in enumerate(fr): A = R @ B.R0.transpose(0, 2, 1); A2, p2, k2 = vay_ao(B, A, p); A, p, k = np.concatenate([A, A2]), np.concatenate([p, p2]), np.concatenate([B.p0, k2]); o[i, :, :, :3] = C @ A @ C.T; o[i, :, :, 3] = (p - np.einsum('nij,nj->ni', A, k)) @ C.T
    return o
def one(job):
    from dong_them import MOT_LAN as ONCE; fam, more = job; B, C, note = clips(fam, more); L = []
    if XUA_: C.pop('hook', None)  # móc xe kéo: thời 1700 chưa có xe
    for k, (fr, v, *s) in C.items(): M = matrices(B, fr); once = k in ONCE; L.append((k, len(M) - once, v, once, s[0] if s else (len(M) - once) / FPS, M if once else np.concatenate([M, M[:1]])))  # chạy một lần: hàng cuối là khung cuối chứ không quay về khung đầu
    return fam, L, note
if __name__ == '__main__':
    import sys; from dong_them import KHUNG; BAKE = dict(idle=16, talk=32, sit=16, lie=10, hug=12, **KHUNG); rows, meta, fams = [], {}, {}; C_ = sys.argv[1:] ; FOLK.update(dict(m='c/nam1', f='c/nu1', boy='c/trai1', girl='c/gai1', ong='c/ong1', ba='c/ba1') if C_ else {})
    from concurrent.futures import ProcessPoolExecutor; import multiprocessing as mp
    with ProcessPoolExecutor(3, mp_context=mp.get_context('fork')) as ex: done = list(ex.map(one, [(f, bool(C_)) for f in C_ or ('m', 'f', 'child', 'elder')]))  # ba luồng, ghép theo đúng thứ tự nên ra trùng từng byte
    for fam, L, note in done:
        fams[fam] = dict(row=len(rows), clips={})
        for k, n, v, once, sec, M in L: fams[fam]['clips'][k] = dict(row=len(rows), frames=n, sec=round(sec, 3), stride=round(abs(v), 3), **(dict(bake=BAKE[k]) if C_ and k in BAKE else {}), **(dict(once=True) if once else {})); rows += list(M)
        print(fam, {q[0]: q[1] for q in L}, 'bước %.2f m/s' % abs(L[1][2]), {k: (tuple(np.round(v, 3).tolist()) if isinstance(v, tuple) else round(float(v), 4)) for k, v in note.items()})
    tail = '-c' + '-xua' * (os.environ.get('THOI') == 'xua') if C_ else ''; np.save(f'{TMP}/dong{tail}.npy', np.array(rows, '<f4')); json.dump(dict(bones=BONES + VAYX, fams=fams), open(f'{TMP}/dong{tail}.json', 'w')); print('hàng', len(rows))
