"""Động tác thêm, chạy trên từng thân người sau bảy động tác gốc. Lấy từ dữ liệu quay của Rocketbox (MIT) khi có, còn lại đặt tay chân bằng IK tới đúng chỗ của bàn, quầy, máy, giường đang dùng.
Thứ tự trong THEM là thứ tự hàng: trẻ em có tới 'nap', người già tới 'teach', người lớn đủ. Mỗi mục: số giây, số khung lúc nướng, lặp hay không."""
import numpy as np
import dong as M
from dong import *
KID, OLD, ADULT = 'eat study pray praySit mourn patient cheer wait run fall hurt cry clap dance nap', 'drink toast serve desk shop argue shake protest cook wash tend teach', 'machine treat litter hose hoe hook support helped'
THEM = {k: i for i, k in enumerate((KID + ' ' + OLD + ' ' + ADULT).split())}
KHUNG = dict(eat=20, study=16, pray=9, praySit=9, mourn=12, patient=12, cheer=24, wait=22, run=16, fall=16, hurt=16, cry=20, clap=16, dance=26, drink=18, toast=18, serve=20, desk=20, shop=24, argue=30, shake=12, protest=14, machine=16, treat=16, litter=24, hose=20, hoe=16, nap=8, cook=18, wash=16, tend=14, teach=22, hook=16, support=22, helped=22)
MOT_LAN = {'fall'}  # chạy một lần rồi giữ khung cuối
DIU, DIU_V = .40, .45  # người dìu cách người được dìu, vận tốc m/s
GAP, HANDLE, LITTER = .74, .76, 2.1  # hai người bắt tay đứng cách nhau, tay cáng cao, hai người khiêng cách nhau
T2 = np.pi * 2; sm = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1)); ax = lambda v, *k: np.asarray(v, float)
def keys(u, K, loop=True):
    """giá trị ở pha u qua các mốc (pha, vectơ), dừng êm ở từng mốc"""
    K = [(t, np.asarray(v, float)) for t, v in K]; K = [(K[-1][0] - 1, K[-1][1])] * loop + K + [(K[0][0] + 1, K[0][1])] * loop
    for (a, x), (b, y) in zip(K, K[1:]):
        if a <= u <= b: return x + (y - x) * sm((u - a) / max(b - a, 1e-9))
    return K[0][1] if u < K[0][0] else K[-1][1]
def bow(R, **k):
    """gập từng khúc quanh trục ngang: dương là cúi tới; chân giữ nguyên"""
    legs = [(TREE[ix[f'thigh-{q}']], R[TREE[ix[f'thigh-{q}']]].copy()) for q in 'lr']
    for b, a in k.items(): R = turn(R, b, rot(X, a * D))
    R = R.copy(); [R.__setitem__(i, v) for i, v in legs]; return R
def twist(R, b, a, axis=Z):
    legs = [(TREE[ix[f'thigh-{q}']], R[TREE[ix[f'thigh-{q}']]].copy()) for q in 'lr']; R = turn(R, b, rot(axis, a * D)); [R.__setitem__(i, v) for i, v in legs]; return R
def hold(B, R, p, q, at, thumb, n, pole, curl=1.05):
    """nắm: tâm lòng bàn tay tới `at`, ngón cái chỉ `thumb`, lòng quay về `n`"""
    g = nrm(np.asarray(thumb, float)); n = np.asarray(n, float); n = nrm(n - (n @ g) * g); f = np.cross(n, g) if q == 'r' else np.cross(g, n); L = np.linalg.norm(B.off[ix['fing-' + q]]); w = np.asarray(at, float) - f * L * .92 - n * .026
    R, p = limb(B, R, p, [f'uarm-{q}', f'farm-{q}', f'hand-{q}'], w, np.asarray(pole, float), False); return palm(B, R, p, q, f, n, curl)
def flat(B, R, p, q, at, fing, n, pole, curl=.2):
    """đặt lòng bàn tay lên một mặt: tâm lòng bàn tay ở `at`"""
    f = nrm(np.asarray(fing, float)); n = np.asarray(n, float); n = nrm(n - (n @ f) * f); w = np.asarray(at, float) - f * np.linalg.norm(B.off[ix['fing-' + q]]) * .92 - n * .022; R, p = limb(B, R, p, [f'uarm-{q}', f'farm-{q}', f'hand-{q}'], w, np.asarray(pole, float), False); return palm(B, R, p, q, f, n, curl)
def stance(B, R, p, feet, drop):
    """hạ hông `drop` rồi đặt hai bàn chân (x, y, xoay độ)"""
    p = p - [0, 0, drop]
    for q in 'lr':
        x, y, a = feet[q]; ft = ix['foot-' + q]; R = R.copy(); yaw = rot(Z, a * D); [R.__setitem__(ix[f'{b}-{q}'], yaw @ B.R0[ix[f'{b}-{q}']]) for b in ('foot', 'toe')]; R, p = limb(B, R, p, [f'thigh-{q}', f'calf-{q}', f'foot-{q}'], np.array([x, y, B.p0[ft, 2] + .002]), yaw @ FWD)
    return R, p
def near(B, R, p, T, most=26):
    """với tới các điểm (tay, chỗ) mà tay ngắn không tới: cúi thêm từ hông tới `most` độ, thiếu nữa thì nhích cả người ra trước tối đa 10 cm"""
    arm = {q: (np.linalg.norm(B.off[ix['farm-' + q]]) + np.linalg.norm(B.off[ix['hand-' + q]])) * .985 for q in 'lr'}; miss = lambda p: max(np.linalg.norm(np.asarray(t, float) - p[ix['uarm-' + q]]) - arm[q] for q, t in T); R0, p0 = R, p
    for a in range(0, most + 1, 2):
        R = bow(R0, spine=a, head=-a * .7); p = B.fk(R, p0[0])
        if miss(p) <= 0: return R, p
    for d in range(1, 11):
        if miss(p - [0, d * .01, 0]) <= 0: break
    return R, p - [0, d * .01, 0]
wrist = lambda B, q, at, f: np.asarray(at, float) - nrm(np.asarray(f, float)) * np.linalg.norm(B.off[ix['fing-' + q]]) * .92  # cổ tay khi lòng bàn tay ở `at`, ngón chỉ `f`
lip = lambda B, R, p: p[ix['head']] + R[ix['head']] @ B.lip
def them(e):
    B, old, kid, she, out, note, frames, ground, seated, arm, base, (Rl, G, mid) = [e[k] for k in 'B old kid she out note frames ground seated arm base lying'.split()]; k = arm / .55; hz = B.leg / .87; sx = 'f' if she else 'm'; st = [(R, p) for R, p in base]; R0, p0 = st[0]; sh = p0[ix['uarm-r'], 2]; fy = min(0., p0[ix['uarm-r'], 1] - p0[0][1] + .01) if old else 0.
    def loop(n, f):  return [f(i / n, i) for i in range(n)]
    def mocap(name, lo, hi, live=0., foot=True, fade=9, span=None, amp=1.):
        cut = window(*source(name)[:2], lo, hi, live, span) if span else None; Rs, r, h, c = M.loop(name, lo, hi, live, cut, fade); r = r - [r[:, 0].mean(), r[:, 1].mean(), 0]
        if amp != 1: Rs = np.array(Rs); mean = slerp(Rs.mean(0), Rs.mean(0), 0); Rs = [slerp(mean, Q, amp) for Q in Rs]; r = r.mean(0) + (r - r.mean(0)) * [amp, amp, 1]
        fr = frames(Rs, r, h); fr = [stoop(B, R, p) for R, p in fr] if old else fr; note[name] = c
        if foot: fr, _ = lock(B, fr, 0)
        return ground(fr)
    def still(R, p, u, a=.7, sway=.0):
        """thở, đung đưa rất nhẹ quanh một dáng đứng"""
        s, c = np.sin(u * T2), np.cos(u * T2); R = bow(R, chest=a * s, head=-a * .8 * s); return (twist(R, 'spine', sway * c, Y), p)
    sitb = seated(frames(*M.loop(f'{sx}_sit_table_breathe_01', 60, 120)[:3])); Rs0, ps0 = sitb[0]
    desk = .27; thick = .004 if she or kid else .013; put = lambda name, fr: out.__setitem__(name, (fr, 0))
    # ── ăn: thìa từ đĩa lên miệng; mặt bàn cao 0,75, mép bàn cách tâm ghế 0,45
    def eat(u, i):
        up = float(keys(u, [(0, 0), (.16, 0), (.42, 1), (.56, 1), (.84, 0)])); R = bow(Rs0, chest=9 + 7 * up - 2 * kid * up, neck=4, head=10 + 6 * (1 - up)); p = B.fk(R, ps0[0]); lh = [.20 * k + .02, -.50, desk + .02 + thick]; R, p = near(B, R, p, [('l', wrist(B, 'l', lh, [-.75, -.62, 0]))]); m = lip(B, R, p); dish = np.array([-.05, -.565 if not kid else -.50, desk + .055]); stir = .022 * np.array([np.cos(u * T2 * 4), np.sin(u * T2 * 4), 0]) * (1 - up) * (u < .16 or u > .84)
        d0, d1 = nrm(np.array([.35, -.45, -.82])), nrm(np.array([.86, .38, .1])); d = nrm(d0 * (1 - up) + d1 * up); tip = dish * (1 - up) + (m + [0, -.012, -.004]) * up + stir + [0, 0, .03 * np.sin(np.pi * up)]; at = tip - d * .125; n = nrm(np.array([.55, .1, -.6]) * (1 - up) + np.array([-.15, .55, -.8]) * up)
        R, p = hold(B, R, p, 'r', at, d, n, [-.75, .25, -.75]); R, p = flat(B, R, p, 'l', lh, [-.75, -.62, 0], [0, 0, -1], [.9, .3, -.5]); return R, p
    put('eat', loop(60, eat))
    # ── học, viết: bàn học 0,68, bàn thường 0,75
    top = .21 if kid else .235
    def study(u, i):
        lift = float(keys(u, [(0, 0), (.62, 0), (.72, 1), (.88, 1), (.97, 0)])); R = bow(Rs0, chest=15, neck=6, head=20 - 17 * lift); R = twist(R, 'head', 7 * lift); p = B.fk(R, ps0[0]); lh = [.15, -.44, top + .012]; R, p = near(B, R, p, [('l', wrist(B, 'l', lh, [-.6, -.8, 0])), ('r', [.02, -.44, top + .06])]); w = (u / .62 * 3) % 1 if u < .62 else 0; x = -.10 + .15 * (w if w < .8 else 4 * (1 - w)); y = -.44 - .022 * np.floor(min(u / .62, .999) * 3) * (u < .62); wig = .006 * np.sin(u * T2 * 15) * (u < .62)
        R, p = hold(B, R, p, 'r', [x, y + wig + .03, top + .038], [.35, .42, .82], [.72, -.1, -.68], [-.8, .4, -.5], .8); R, p = flat(B, R, p, 'l', lh, [-.6, -.8, 0], [0, 0, -1], [.85, .4, -.4]); return R, p
    put('study', loop(60, study))
    # ── ngồi bàn gõ phím
    def deskf(u, i):
        look = float(keys(u, [(0, 0), (.4, 0), (.5, 1), (.62, 1), (.72, 0)])); R = bow(Rs0, chest=7, neck=2, head=5 + 15 * look); p = B.fk(R, ps0[0]); R, p = near(B, R, p, [(q, wrist(B, q, [s * .095, -.48, desk + .045], [-s * .22, -1, -.12])) for q, s in (('l', 1), ('r', -1))])
        for q, s, w in (('l', 1, 0), ('r', -1, 1.7)): a = np.sin(u * T2 * 9 + w); R, p = flat(B, R, p, q, [s * .095 + .012 * np.sin(u * T2 * 3 + w), -.47, desk + .045 + .004 * a], [-s * .22, -1, -.12], [0, -.12, -1], [s * .75, .5, -.5], .38 + .16 * a)
        return R, p
    # ── cầu nguyện: hai lòng bàn tay úp vào nhau trước ngực
    def praying(R, p, u, low=0.):
        R, p = still(R, p, u, .8); R = bow(R, chest=5, neck=7, head=21); p = B.fk(R, p[0]); c = p[ix['chest']] + np.array([0, -.255 * k, -.01 * k - low]); f = nrm(np.array([0, -.42, .9]))
        for q, s in (('l', 1), ('r', -1)): R, p = flat(B, R, p, q, c + [s * .006, 0, 0], f, [-s, 0, 0], [s * .8, .15, -.65], .04)
        return R, p
    put('pray', loop(72, lambda u, i: praying(R0, p0, u))); put('praySit', loop(72, lambda u, i: praying(Rs0, ps0, u, .03)))
    # ── đưa tang: cúi đầu, hai tay đan trước bụng, đung đưa chậm
    def mourn(u, i):
        R, p = still(R0, p0, u, .9, .9); R = bow(R, spine=2, chest=6, neck=8, head=19 + 3 * np.sin(u * T2 * 2)); R = twist(R, 'head', 4 * np.sin(u * T2)); p = B.fk(R, p[0]); c = np.array([0, p[ix['pelvis']][1] - .185 * k - .02 * old, p[ix['pelvis']][2] + .005]); R, p = flat(B, R, p, 'l', c + [.018, .012, -.005], [-.72, -.12, -.62], [.1, .95, -.1], [.95, .25, 0], .45); R, p = flat(B, R, p, 'r', c + [-.018, -.016, .006], [.72, -.12, -.62], [-.1, .95, -.1], [-.95, .25, 0], .5); return R, p
    put('mourn', loop(90, mourn))
    # ── nằm viện: ngửa, hai tay xuôi trên chăn, đầu quay nhìn hai bên
    feet0 = {q: (p0[ix['foot-' + q]].copy(), R0[ix['calf-' + q]] @ B.R0[ix['calf-' + q]].T @ FWD) for q in 'lr'}
    def lock1(R, p):
        """thân đã nhích ra trước: đặt hai bàn chân về chỗ cũ"""
        for _ in range(6):  # người lùn phải nhoài tới thì chùng gối, không nhấc chân khỏi đất
            Q, r = R, p
            for q in 'lr': Q, r = limb(B, Q, r, [f'thigh-{q}', f'calf-{q}', f'foot-{q}'], *feet0[q])
            miss = max(np.linalg.norm(r[ix['foot-' + q]] - feet0[q][0]) for q in 'lr')
            if miss < .002: break
            p = p - [0, 0, miss * 1.2]
        return Q, r
    def bed(R, y=0.):
        R = np.einsum('ij,njk->nik', G, R); return R, B.fk(R, np.zeros(3))
    def lay(fr, sel=None): c0 = np.concatenate([B.skin(*fr[0], B.solid)]); c = (c0.max(0) + c0.min(0)) / 2; return [(R, p - [c[0], c[1], B.skin(R, p, B.solid)[:, 2].min() + .015]) for R, p in fr]
    def patient(u, i):
        s = np.sin(u * T2 * 2); a = float(keys(u, [(0, -1), (.3, -1), (.5, 1), (.82, 1)])); R = turn(Rl, 'chest', rot(X, 1.1 * D * s)); R = turn(R, 'neck', rot(X, -1.1 * D * s)); R = turn(R, 'head', rot(Z, (14 * a - 4) * D)); R = turn(R, 'thigh-r', rot(X, 0) @ rot(Y, 2 * D)); p = B.fk(R, np.zeros(3))
        for q, sg in (('l', 1), ('r', -1)): R, p = limb(B, R, p, [f'uarm-{q}', f'farm-{q}', f'hand-{q}'], p[ix['uarm-' + q]] + np.array([sg * .085, -.05, -.515]) * k, np.array([sg, .35, 0]), False); R, p = palm(B, R, p, q, [-sg * .1, -.06, -1], [-sg * .2, 1, 0], .3)
        return bed(R)
    put('patient', lay(loop(120, patient)))
    # ── nằm bị thương dưới đất: co một gối, ôm sườn, đầu lắc
    def hurt(u, i):
        s = np.sin(u * T2); R = Rl.copy(); R = turn(R, 'pelvis', rot(Z, 13 * D)); R = turn(R, 'chest', rot(Z, 7 * D) @ rot(X, (4 + 1.6 * np.sin(u * T2 * 2)) * D)); R = turn(R, 'head', rot(Z, (-16 + 15 * s) * D) @ rot(X, 7 * D)); kn = 1 + .07 * s; R = turn(R, 'thigh-l', rot(X, -47 * D * kn) @ rot(Y, -9 * D)); R = turn(R, 'calf-l', rot(X, 88 * D * kn)); R = turn(R, 'foot-l', rot(X, -36 * D * kn)); R = turn(R, 'thigh-r', rot(Y, 7 * D) @ rot(X, -5 * D)); R = turn(R, 'calf-r', rot(X, 12 * D)); p = B.fk(R, np.zeros(3)); q = p[ix['spine']]
        R, p = limb(B, R, p, ['uarm-l', 'farm-l', 'hand-l'], q + np.array([.03, -.165, .10 + .008 * s]) * k, np.array([1, -.15, -.2]), False); R, p = palm(B, R, p, 'l', [-.93, .1, -.25], [.1, 1, -.05], .4); R, p = limb(B, R, p, ['uarm-r', 'farm-r', 'hand-r'], p[ix['uarm-r']] + np.array([-.36, .035, -.33]) * k, np.array([-.4, .1, -1]), False); R, p = palm(B, R, p, 'r', [-.75, -.05, -.6], [0, -1, 0], .55 + .1 * s); return bed(R)
    H = lay(loop(80, hurt)); put('hurt', H)
    # ── ngã: khuỵu gối, ngồi phịch, ngửa ra; khung cuối đúng khung đầu của `hurt`
    def pose(tor, th, ca, ha, he):
        """thân ngả ra sau `tor` độ, đùi và ống chân so với phương đứng, tay chống"""
        R = B.R0.copy(); L = [ix[f'{b}-{q}'] for b in ('thigh', 'calf', 'foot', 'toe') for q in 'lr']; body = [i for i in range(23) if i not in L]; R[body] = rot(X, -tor * D) @ R[body]; R = turn(R, 'head', rot(X, he * D))
        for q, s in (('l', 1), ('r', -1)): R[ix['thigh-' + q]] = rot(X, -th * D) @ rot(Y, -s * 6 * D) @ B.R0[ix['thigh-' + q]]; R[ix['calf-' + q]] = rot(X, ca * D) @ B.R0[ix['calf-' + q]]; [R.__setitem__(ix[f'{b}-{q}'], rot(X, min(ca - th, 0) * .4 * D) @ B.R0[ix[f'{b}-{q}']]) for b in ('foot', 'toe')]
        for q, s in (('l', 1), ('r', -1)): R = turn(R, 'uarm-' + q, rot(X, ha * D) @ rot(Y, -s * 22 * D)); R = turn(R, 'farm-' + q, rot(X, -14 * D))
        return R
    P1, P2 = pose(-8, 52, 46, -52, -6), pose(34, 96, 10, 34, 16); Rh, ph = H[0]; Y1 = [(0, p0[0][1]), (.36, .10), (.62, .16), (1, ph[0][1])]; seq = [(0, R0), (.34, P1), (.66, P2), (1, Rh)]; F = []
    for i in range(24):
        u = i / 23
        for (a, A), (b, C) in zip(seq, seq[1:]):
            if a <= u <= b + 1e-9: t = (u - a) / (b - a); t = t * t if b < .5 else 1 - (1 - t) ** 1.6 if b > .9 else t; R = slerp(A, C, t); break
        y = next(ya + (yb - ya) * sm((u - a) / (b - a)) for (a, ya), (b, yb) in zip(Y1, Y1[1:]) if a <= u <= b + 1e-9); p = B.fk(R, np.array([p0[0][0] * (1 - u) + ph[0][0] * u, y, 0])); F.append((R, p - [0, 0, B.skin(R, p, B.solid)[:, 2].min() + .015 * sm((u - .5) / .5)]))
    F[-1] = H[0]; put('fall', F)
    # ── khóc: hai tay che mặt, vai rung
    def cry(u, i):
        s = np.sin(u * T2 * 5) * (.55 + .45 * np.sin(u * T2)); R, p = R0, p0; R = bow(R, spine=3, chest=11 + 1.3 * s, neck=10, head=16 + 1.2 * s); p = B.fk(R, p[0] + [0, 0, 0]); m = lip(B, R, p); Q = R[ix['head']] @ B.R0[ix['head']].T
        for q, sg in (('l', 1), ('r', -1)): R, p = flat(B, R, p, q, m + Q @ np.array([sg * .034, -.016, .035]), Q @ np.array([-sg * .26, .02, 1]), Q @ np.array([-sg * .12, 1, 0]), [sg * .55, -.1, -1], .22)
        return R, p
    put('cry', loop(40, cry))
    # ── từ dữ liệu quay
    put('cheer', mocap(f'{sx}_cheer_01', 50, 84, 1.6, span=(33, 135) if she else (342, 520))); put('wait', mocap(f'{sx}_idle_waiting_01', 150, 200, .8)); put('clap', mocap(f'{sx}_claphands_01', 22, 52, .3, span=(45, 420) if she else (22, 135))); put('dance', mocap(f'{sx}_dancing_neutral', 80, 126, 1.4, foot=she, **(dict(span=(350, 490), amp=1.55) if she else {})))
    # chạy
    n0 = f'{sx}_run_slow_01' if old or kid else f'{sx}_run_neutral_01'; Rs, r, h = source(n0); m = len(Rs) - 1; n = round(m / 30 * FPS * (1.1 if old else .9 if kid else 1)); L = []
    sec = n / FPS; n = KHUNG['run'] * 4  # tính ở bốn lần số khung nướng: bước chạy chạm đất có hai ba khung, khoá ở 24 khung mỗi giây thì trượt
    for i in range(n): t = m * i / n; Q, q = at(Rs, r, t); L.append((Q, q - [0, r[0, 1] + (r[-1, 1] - r[0, 1]) * i / n, 0]))
    r2 = np.array([q for _, q in L]); r2[:, :2] -= r2[:, :2].mean(0); fr = frames([Q for Q, _ in L], r2, h); fr = [stoop(B, R, p, .6) for R, p in fr] if old else fr; low = min(B.skin(R, p, B.shoe)[:, 2].min() for R, p in fr); fr = [(R, p - [0, 0, low]) for R, p in fr]; tread = -(r[-1, 1] - r[0, 1]) * B.leg / h / n; fr, note['chạy còn trượt'] = lan(B, fr, tread); out['run'] = (fr[::4], tread * n / sec, sec); note['chạy m/s'] = round(abs(tread) * n / sec, 2)
    # ── ngủ ngồi trên ghế, sofa: ngả lưng, đầu gục nghiêng, hai tay buông trên đùi, thở chậm
    Sn, pn = out['sit'][0][0]
    def nap(u, i):
        s = np.sin(u * T2); R = bow(Sn, spine=-7 if not old else -3, chest=4 + 1.6 * s, neck=(13 if not old else 7) - .5 * s, head=(23 if not old else 15) - .9 * s); R = twist(R, 'neck', 8, Y); R = twist(R, 'head', 11, Y); p = B.fk(R, pn[0])
        for q, sg in (('l', 1), ('r', -1)): a, b = p[ix['thigh-' + q]], p[ix['calf-' + q]]; R, p = flat(B, R, p, q, a * .42 + b * .58 + np.array([-sg * .035, 0, .088 * k + .012 * she]), [-sg * .42, -1, -.12], [0, 0, -1], [sg, .35, -.35], .34)
        return R, p
    put('nap', loop(96, nap))
    if kid: return order(out)
    # ── uống ở quầy: ngồi ghế đẩu 0,48, mặt quầy cao 0,93, mép quầy cách tâm ghế 0,46
    bar = .45
    def drink(u, i):
        up = float(keys(u, [(0, 0), (.3, 0), (.5, 1), (.68, 1), (.9, 0)])); R = bow(Rs0, chest=9 - 9 * up, neck=2, head=3 - 15 * up); p = B.fk(R, ps0[0]); lh = [.17, -.50, bar + .022 + thick * .5]; R, p = near(B, R, p, [('l', wrist(B, 'l', lh, [-.8, -.6, 0]))]); m = lip(B, R, p); tilt = 38 * sm((up - .7) / .3); rest = np.array([-.10, -.535, bar + .062]); lipc = m + np.array([-.004, -.048, -.052]); at_ = rest * (1 - up) + lipc * up + [0, -.02 * np.sin(np.pi * up), .02 * np.sin(np.pi * up)]; g = rot(X, -tilt * D) @ UP; R, p = hold(B, R, p, 'r', at_ + g * .0 + [-.036, .004, 0], g, [1, .12, 0], [-.8, .1, -.7]); R, p = flat(B, R, p, 'l', lh, [-.8, -.6, 0], [0, 0, -1], [.9, .2, -.6]); return R, p
    put('drink', loop(60, drink))
    # ── dự tiệc: đứng cầm ly, nâng ly chúc, nhấp một ngụm
    tb = mocap(f'{sx}_drink_idle', 60, 90) if True else st
    def toast(u, i):
        R, p = tb[int(u * len(tb)) % len(tb)]; up = keys(u, [(0, [0, 0]), (.2, [0, 0]), (.36, [1, 0]), (.5, [1, 0]), (.66, [0, 1]), (.8, [0, 1]), (.96, [0, 0])]); a, b = up; R = bow(R, chest=-3 * a - 3 * b, head=-6 * a - 12 * b); p = B.fk(R, p[0]); m = lip(B, R, p); lo = np.array([-.16, fy - .30 * k, sh - .27 * k]); hi = np.array([-.13, fy - .50 * k, sh + .10 * k]); g = rot(X, -34 * D * sm((b - .7) / .3)) @ UP; at_ = lo * (1 - a - b) + hi * a + (m + [-.036, -.046, -.05]) * b; return hold(B, R, p, 'r', at_, g, [1, .1, 0], [-.8, .25, -.7])
    put('toast', loop(72, toast))
    # ── đứng quầy: mặt quầy 0,93, mép cách 0,50; tay trái tựa quầy, tay phải lấy hàng, đẩy ra, ngửa tay mời
    def serve(u, i):
        R, p = still(R0, p0, u); w = keys(u, [(0, [-.20, -.50, .985, 0]), (.14, [-.20, -.52, .955, 0]), (.36, [-.04, -.66, .965, 0]), (.5, [-.04, -.66, .965, 0]), (.66, [-.14, -.52, 1.09, 1]), (.84, [-.17, -.50, 1.08, 1])]); R = bow(R, spine=3, chest=9, head=6 - 14 * w[3]); R = twist(R, 'chest', 5 - 7 * w[3]); p = B.fk(R, p[0]); o = w[3]; lh = [.21, -.53, .952 + thick]; R, p = near(B, R, p, [('l', wrist(B, 'l', lh, [-.35, -.93, 0])), ('r', wrist(B, 'r', w[:3], [.25, -.95, .1 * o]))]); R, p = lock1(R, p); R, p = flat(B, R, p, 'l', lh, [-.35, -.93, 0], [0, 0, -1], [.8, .5, -.4]); return flat(B, R, p, 'r', w[:3], [.25, -.95, .1 * o], nrm(np.array([.15, 0, -1]) * (1 - o) + np.array([.75, .1, .75]) * o), [-.85, .35, -.6], .3)
    put('serve', loop(72, serve)); put('desk', loop(60, deskf))
    # ── mua hàng: với tay lên kệ, cầm xem, bỏ vào giỏ ở khuỷu tay trái
    def shop(u, i):
        R, p = still(R0, p0, u); w = keys(u, [(0, [-.17, -.30, sh - .33, 0]), (.22, [-.17, -.56, sh - .02, 1]), (.32, [-.17, -.57, sh - .03, 1]), (.5, [-.05, -.33, sh - .16, .5]), (.66, [-.05, -.32, sh - .17, .5]), (.82, [.10, -.27, sh - .40, 0]), (.9, [.10, -.27, sh - .40, 0])]); R = bow(R, chest=3 + 5 * w[3], head=2 + 17 * sm((u - .36) / .1) * (1 - sm((u - .9) / .1)) - 3 * w[3]); R = twist(R, 'head', 9 * sm((u - .66) / .1) * (1 - sm((u - .9) / .1))); p = B.fk(R, p[0]); R, p = hold(B, R, p, 'l', [.17, fy - .29 * k, sh - .36], [0, -.3, 1], [-1, .1, 0], [.9, .5, -.5]); return hold(B, R, p, 'r', w[:3] * [1, k, 1] + [0, fy, 0], [.1, -.25, 1], [1, -.15, 0], [-.85, .3, -.6], .75)
    put('shop', loop(80, shop))
    put('argue', mocap(f'{sx}_gestic_talk_angry_01', 80, 120, 1.2, span=(540, 660) if she else (590, 745)))
    # ── bắt tay: hai người đối mặt cách GAP, cùng nhịp
    def shake(u, i):
        s = np.sin(u * T2 * 2) * (.6 + .4 * np.cos(u * T2)); R, p = still(R0, p0, u); R = bow(R, chest=3, head=-1 + 2 * s); R = twist(R, 'chest', 9); R = twist(R, 'head', -9); p = B.fk(R, p[0]); return hold(B, R, p, 'r', [-.012, -GAP / 2 + .012, 1.03 + .032 * s], [-.12, -.42, .9], [1, 0, .1], [-.8, .6, -.5], .55)
    put('shake', loop(24, shake))
    # ── biểu tình: hai tay cầm cán biển, giơ lên hạ xuống
    def protest(u, i):
        a = .5 - .5 * np.cos(u * T2 * 1); R, p = still(R0, p0, u, 1.4, 1.2); R = bow(R, chest=-3 * a, head=-9 * a); p = B.fk(R, p[0]); z = sh - .34 + .20 * a; g = nrm(np.array([.03, -.10 - .10 * a, 1])); c = np.array([-.10, fy - .30 * k, z]); R, p = hold(B, R, p, 'r', c + g * .25 * k, g, [.5, .85, 0], [-1, .2, -.6]); return hold(B, R, p, 'l', c, g, [-.6, .8, 0], [.9, .3, -.7])
    put('protest', loop(32, protest))
    # ── nấu ăn: mặt bếp 0,93, mép cách 0,50; tay phải khuấy vá trong nồi, tay trái giữ quai nồi
    def cook(u, i):
        a = u * T2 * 3; R, p = still(R0, p0, u); R = bow(R, spine=4, chest=9 + .8 * np.sin(a), head=15); R = twist(R, 'chest', 2.5 * np.sin(a)); p = B.fk(R, p[0]); rh = [-.085 + .042 * np.cos(a), -.60 + .036 * np.sin(a), 1.175]; lh = [.205, -.575, 1.045]; R, p = near(B, R, p, [('l', lh), ('r', rh)], 18); R, p = lock1(R, p)
        R, p = hold(B, R, p, 'l', lh, [-1, -.15, .1], [0, -.25, -1], [.85, .4, -.6]); return hold(B, R, p, 'r', rh, [-.10 - .10 * np.cos(a), .16 - .08 * np.sin(a), 1], [1, -.2, 0], [-.85, .35, -.6])
    put('cook', loop(66, cook))
    # ── rửa, giặt: chậu cao 0,90; hai tay vò ngược chiều nhau, vai đưa theo
    def wash(u, i):
        s = np.sin(u * T2 * 4); R, p = still(R0, p0, u); R = bow(R, spine=8, chest=12 + 1.6 * s, head=9 - 1.2 * s); p = B.fk(R, p[0]); rh, lh = [-.055, -.55 - .05 * s, .955 + .008 * s], [.06, -.55 + .042 * s, .945]; R, p = near(B, R, p, [('l', lh), ('r', rh)], 22); R, p = lock1(R, p)
        R, p = hold(B, R, p, 'l', lh, [-.9, -.3, .25], [0, -.3, -1], [.85, .45, -.5], .9); return hold(B, R, p, 'r', rh, [.9, -.3, .25], [0, -.3, -1], [-.85, .45, -.5], .9)
    put('wash', loop(48, wash))
    # ── đứng chăm người bệnh: cúi bên giường, tay trái tựa mép nệm, tay phải lau trán người nằm (mặt người nằm cao chừng 0,80)
    def tend(u, i):
        c, s = np.cos(u * T2 * 2), np.sin(u * T2 * 2); R, p = stance(B, R0, p0, dict(l=(.12, -.07, 8), r=(-.13, .08, -12)), .035); R = bow(R, spine=19, chest=14 + .8 * np.sin(u * T2), neck=2, head=6 + 3 * np.sin(u * T2)); p = B.fk(R, p[0]); rh = [-.05 + .038 * c, -.585 + .012 * s, .835 + .010 * s]; lh = [.225, -.47, .665]; R, p = near(B, R, p, [('l', wrist(B, 'l', lh, [-.3, -.95, 0])), ('r', wrist(B, 'r', rh, [.35, -.9, -.2]))], 20); R, p = stance(B, R, p, dict(l=(.12, -.07, 8), r=(-.13, .08, -12)), 0)
        R, p = flat(B, R, p, 'l', lh, [-.3, -.95, 0], [0, 0, -1], [.85, .4, -.3]); return flat(B, R, p, 'r', rh, [.35, -.9, -.2], [.05, -.1, -1], [-.9, .35, -.45], .3)
    put('tend', loop(66, tend))
    # ── giảng bài: nói sôi nổi (dữ liệu quay), tay trái đỡ sách mở, thỉnh thoảng tay phải chỉ lên bảng ở sau lưng bên phải
    tk = mocap(f'{sx}_gestic_talk_excited_01', 84, 126, 1.)
    def teach(u, i):
        R, p = tk[int(u * len(tk)) % len(tk)]; w = float(keys(u, [(0, 0), (.34, 0), (.46, 1), (.68, 1), (.82, 0)])); R = twist(R, 'chest', -16 * w); R = twist(R, 'head', -22 * w * (1 - sm((u - .56) / .05) * .9) + 6 * (1 - w)); p = B.fk(R, p[0]); R, p = flat(B, R, p, 'l', [.135, fy - .285 * k, sh - .33], [-.62, -.78, .06], [0, .22, 1], [.95, .35, -.6], .25)
        Q, r = limb(B, R, p, ['uarm-r', 'farm-r', 'hand-r'], p[ix['uarm-r']] + np.array([-.43, .10, .20 + .012 * np.sin(u * T2 * 6)]) * k, np.array([-.4, .3, -1]), False); Q, r = palm(B, Q, r, 'r', [-.85, .22, .42], [-.1, -.55, -.6], .12); R = slerp(R, Q, w); return R, B.fk(R, p[0])
    put('teach', loop(len(tk), teach))
    if old: return order(out)
    # ── đứng máy, đứng bàn thợ: hai tay nắm một tay cầm ngang tầm 1,0 m đẩy tới kéo lui, cả thân đưa theo
    def machine(u, i):
        a = .5 - .5 * np.cos(u * T2); R, p = stance(B, *still(R0, p0, u), dict(l=(.10, -.16, 12), r=(-.13, .13, -16)), .035 + .02 * a); p = p + [0, -.05 * a + .02, 0]; R, p = stance(B, R, p, dict(l=(.10, -.16, 12), r=(-.13, .13, -16)), 0); R = bow(R, spine=5 + 5 * a, chest=7 + 6 * a, head=4); p = B.fk(R, p[0]); y = -.40 - .20 * a; z = 1.02 - .035 * np.sin(np.pi * a)
        R, p = hold(B, R, p, 'r', [-.07, y, z], [.9, -.05, .3], [0, -.35, -1], [-.8, .5, -.5]); return hold(B, R, p, 'l', [.09, y - .02, z], [-.9, -.05, .3], [0, -.35, -1], [.8, .5, -.5])
    put('machine', loop(32, machine))
    # ── quỳ cấp cứu: hai gối dưới đất, hai tay luân phiên băng bó ở (0; -0,50; 0,24)
    KN = B.R0.copy()
    for q, s in (('l', 1), ('r', -1)): KN[ix['thigh-' + q]] = rot(Z, s * 9 * D) @ rot(X, -14 * D) @ B.R0[ix['thigh-' + q]]; KN[ix['calf-' + q]] = rot(Z, -s * 3 * D) @ rot(X, 84 * D) @ B.R0[ix['calf-' + q]]; KN[ix['foot-' + q]] = rot(X, 66 * D) @ B.R0[ix['foot-' + q]]; KN[ix['toe-' + q]] = rot(X, 12 * D) @ B.R0[ix['toe-' + q]]
    legs = np.array([i for i in B.solid if B.b[i, 0] >= ix['thigh-l']]); knee = np.array([i for i in legs if B.b[i, 0] in (ix['thigh-l'], ix['calf-l'], ix['thigh-r'], ix['calf-r'])])
    def treat(u, i):
        R = bow(KN, spine=17, chest=17 + 2 * np.sin(u * T2), neck=4, head=6 + 3 * np.sin(u * T2)); p = B.fk(R, np.zeros(3)); p = p - [0, B.skin(R, p, knee)[:, 1].min() + .20, B.skin(R, p, legs)[:, 2].min()]
        for q, s, w in (('l', 1, 0), ('r', -1, np.pi)): a, b = np.cos(u * T2 + w), np.sin(u * T2 + w); R, p = flat(B, R, p, q, [s * .075 + .05 * a, -.50 + .02 * b, .265 + .028 * b], [-s * .5, -.75, -.35], [-s * .25, 0, -1], [s * .8, .3, -.1], .5)
        return R, p
    put('treat', loop(40, treat))
    # ── khiêng cáng: hông đi êm, không lắc, để cáng gắn theo hông không đung đưa; tay nắm tay cáng cao HANDLE
    W, v = out['walk']; tr = v / FPS; pz = np.mean([p[0] for _, p in W], 0); fr = []
    for R, p in W:
        foot = {q: (p[ix['foot-' + q]].copy(), R[ix['calf-' + q]].copy()) for q in 'lr'}; R = R.copy(); dz = R[0].copy(); R[0] = B.R0[0]; up_ = [i for i in range(1, 15)]
        for i in up_: R[i] = slerp(R[i], B.R0[i], .75)
        R = bow(R, chest=-3, head=3); p = B.fk(R, np.array([0, pz[1], pz[2] - .022]))
        for q in 'lr': R, p = limb(B, R, p, [f'thigh-{q}', f'calf-{q}', f'foot-{q}'], foot[q][0] + [0, 0, -.0], foot[q][1] @ B.R0[ix['calf-' + q]].T @ FWD)
        for q, s in (('l', 1), ('r', -1)): R, p = hold(B, R, p, q, [s * .27, pz[1] + .0, HANDLE], FWD, [-s, 0, 0], [s * .35, 1, 0], 1.25)
        fr.append((R, p))
    fr, _ = lock(B, fr, tr); fr2 = []
    for R, p in fr: fr2.append((R, p))
    out['litter'] = (fr2, v); note['cáng đất'] = round(float(min(B.skin(R, p, B.shoe)[:, 2].min() for R, p in fr2)) * 1000, 1)
    # ── cầm vòi chữa cháy: chân trước chân sau, ngả người chịu lực, quét ngang; hông đứng yên để đoạn vòi dưới đất nối liền
    st2 = stance(B, B.R0.copy(), B.fk(B.R0, np.array([0, .02, B.p0[0, 2]])), dict(l=(.13, -.26, 6), r=(-.15, .24, -28)), .085)
    def hose(u, i):
        a = 13 * np.sin(u * T2); j = .5 * np.sin(u * T2 * 9); R = bow(st2[0], spine=5, chest=8 + j, head=-7); R = twist(R, 'chest', a); R = twist(R, 'head', a * .3); p = B.fk(R, st2[1][0]); q0 = rot(Z, a * D); g = q0 @ nrm(np.array([.10, -1, .16])); c = p[ix['chest']] + q0 @ np.array([-.13, -.20, -.17]) * k; c = c + [0, 0, .004 * j]; R, p = hold(B, R, p, 'r', c, g, [.55, 0, .8], [-.8, .7, -.6]); return hold(B, R, p, 'l', c + g * .33 * k, g, [-.35, 0, 1], [.8, .1, -1])
    put('hose', loop(60, hose))
    # ── cuốc đất: vung lên, bổ xuống trước mặt 0,95 m; chung cho rẫy, vườn, công trường
    def hoe(u, i):
        d = float(keys(u, [(0, 0), (.12, 0), (.44, 1), (.52, 1), (.68, 0), (.8, 0)])) if False else float(np.interp(u, [0, .10, .50, .58, .70, .82, 1], [0, 0, 1, 1, 0, 0, 0])); d = sm(d) if u < .55 else d ** 1.5
        R, p = stance(B, R0, p0, dict(l=(.12, -.22, 8), r=(-.14, .14, -22)), .06 - .03 * d); R = bow(R, spine=15 - 13 * d, chest=17 - 19 * d, head=6 - 6 * d); p = B.fk(R, p[0]); tip = np.array([.02, -.98, .03]) * (1 - d) + np.array([.02, -.80, sh + .42]) * d; lo = np.array([.05, -.52, .80]) * (1 - d) + np.array([.04, -.44, sh + .06]) * d; g = nrm(lo - tip); up_ = lo + g * .40 * k
        R, p = hold(B, R, p, 'l', lo, g, [-.8, .5, -.2], [.9, .2, -.6]); return hold(B, R, p, 'r', up_, g, [.8, .5, -.2], [-.9, .3, -.5])
    # ── móc xe kéo: quỳ, tay trái giữ móc ở tầm 0,42, tay phải kéo siết dây
    def hook(u, i):
        s, c = np.sin(u * T2 * 2), np.cos(u * T2 * 2); R = bow(KN, spine=12, chest=15 + 2 * s, neck=3, head=5); R = twist(R, 'chest', 5 * c); p = B.fk(R, np.zeros(3)); p = p - [0, B.skin(R, p, knee)[:, 1].min() + .20, B.skin(R, p, legs)[:, 2].min()]
        R, p = hold(B, R, p, 'l', [.055, -.575, .43], [-.35, -.9, .2], [-.4, .1, -1], [.9, .3, -.3]); return hold(B, R, p, 'r', [-.085, -.50 + .055 * c, .445 + .045 * s], [.45, -.8, .35], [.6, .1, -.8], [-.9, .35, -.2])
    put('hook', loop(48, hook))
    # ── dìu nhau: `helped` khoác tay phải qua vai người dìu, đi khập khiễng; `support` đứng bên phải người đó, cách DIU. Hai động tác cùng số khung, cùng vận tốc
    W, v = out['walk']; nn, m2 = len(W), 44; Rw = np.array([R for R, _ in W]); pw = np.array([p[0] for _, p in W]); mean = slerp(Rw.mean(0), Rw.mean(0), 0); amp = DIU_V * m2 / (abs(v) * nn); lg = np.isin(np.arange(23), [ix[f'{a}-{q}'] for a in ('thigh', 'calf', 'foot', 'toe') for q in 'lr'])[:, None, None]; tr = np.sign(v) * DIU_V / FPS
    sole_ = [ix[f'{a}-{q}'] for a in ('foot', 'toe') for q in 'lr']  # lê bước thì bàn chân gần phẳng, giày ai cũng khớp đất
    def slow(limp):
        fr = []
        for i in range(m2):
            t = nn * i / m2; j = int(t); f = t - j; R = slerp(Rw[j], Rw[(j + 1) % nn], f); R = np.where(lg, slerp(mean, R, amp), slerp(mean, R, .4)); R[sole_] = slerp(R[sole_], B.R0[sole_], .5); q = pw[j] + (pw[(j + 1) % nn] - pw[j]) * f; q = pw.mean(0) + (q - pw.mean(0)) * [.6, .5, .5]; s = np.sin(i / m2 * T2 + .6); R = twist(R, 'pelvis', limp * 2.5 * s, Y); fr.append((R, B.fk(R, q - [0, 0, .012 + limp * .012 * (1 + s)])))
        return ground(lock(B, ground(fr), tr, .022 + .012 * limp)[0])
    def plant(x, P1):
        """đùi là con của spine: nghiêng lưng xong thì hai chân xê dịch, đặt cổ chân về chỗ đã khoá. Chân duỗi hết vẫn không tới thì cả đoạn hạ hông cùng một khoảng, không khung nào nhấp nhô"""
        down = 0.
        for _ in range(6):
            o, miss = [], 0.
            for (R, p), p1 in zip(x, P1):
                p = p - [0, 0, down]
                for q in 'lr': R, p = limb(B, R, p, [f'thigh-{q}', f'calf-{q}', f'foot-{q}'], p1[ix['foot-' + q]], R[ix['calf-' + q]] @ B.R0[ix['calf-' + q]].T @ FWD)
                miss = max(miss, *[np.linalg.norm(p[ix['foot-' + q]] - p1[ix['foot-' + q]]) for q in 'lr']); o.append((R, p))
            if miss < .001: break
            down += miss * 1.1
        return o
    fr, S1 = [], slow(1)
    for i, (R, p) in enumerate(S1):
        s = np.sin(i / m2 * T2 + .6); R = bow(R, spine=7, chest=9, neck=6, head=13 + 2 * s); R = twist(R, 'spine', -6 - 1.5 * s, Y); R = twist(R, 'head', -7, Y); R = turn(R, 'clav-r', rot(Y, 14 * D)); p = B.fk(R, p[0]); R, p = limb(B, R, p, ['uarm-r', 'farm-r', 'hand-r'], np.array([-DIU - .135, p[0][1] - .035, sh + .035]), np.array([-.1, 1, .1]), False); R, p = palm(B, R, p, 'r', [-.35, -.72, -.62], [.2, .6, -.7], .45); b = p[ix['spine']]
        R, p = limb(B, R, p, ['uarm-l', 'farm-l', 'hand-l'], b + np.array([.045, -.175, .09]) * k, np.array([1, .1, -.5]), False); fr.append(palm(B, R, p, 'l', [-.95, .05, -.1], [.1, 1, 0], .4))
    out['helped'] = (plant(fr, [p for _, p in S1]), tr * FPS); fr = []
    S0 = slow(0)
    for i, (R, p) in enumerate(S0):
        s = np.sin(i / m2 * T2 + .6); R = bow(R, spine=5, chest=5, head=2); R = twist(R, 'spine', 2.5 + s, Y); R = twist(R, 'head', 17); p = B.fk(R, p[0]); R, p = hold(B, R, p, 'r', [-.165, p[0][1] - .135, sh - .055], [.25, -.1, 1], [.55, .8, 0], [-.8, .1, -1], .9)
        R, p = limb(B, R, p, ['uarm-l', 'farm-l', 'hand-l'], np.array([DIU + .0, p[0][1] + .155 * k, p[0][2] + .15]), np.array([.35, 1, -.5]), False); fr.append(palm(B, R, p, 'l', [.9, -.38, -.05], [-.3, -.95, 0], .35))
    out['support'] = (plant(fr, [p for _, p in S0]), tr * FPS)
    put('hoe', loop(32, hoe)); return order(out)
def order(out):
    L = sorted(((k, v) for k, v in out.items() if k in THEM), key=lambda q: THEM[q[0]]); [out.pop(k) for k, _ in L]; out.update(L)
