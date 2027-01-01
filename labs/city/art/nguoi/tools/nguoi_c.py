"""Người mức C: lưới gốc gộp về khung chung, ảnh 512 một người. nguoi_c.py <tên...> -> tmp/c/<tên>.{json,bin,png}
Ảnh = màu gốc chia cho màu của vùng, nên nhân lại màu mặc định thì ra đúng ảnh gốc, nhân màu khác thì đổi màu.
Alpha: da (vùng 1) là phần tóc, râu, chân mày; áo quần (3 tới 7) là phần giữ màu gốc; 1 = theo màu vùng, 0,6 = hết. Thẻ tóc (vùng 2) là lỗ khoét."""
import sys, os, glob, json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from nguoi import R, TMP, BONES, SIM, skeleton, morph, lin, two, yup
from manh import islands
from bo import BO, TAT
OUT = f'{TMP}/c'; os.makedirs(OUT, exist_ok=True); S, N, PAD, NEU = 1024, 512, 4, .6
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055); lum = lambda c: c @ np.array([.2126, .7152, .0722]); smooth = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1)); hx = lambda c: int('%02x%02x%02x' % tuple(np.round(np.clip(enc(np.asarray(c, float)), 0, 1) * 255).astype(int)), 16); unhex = lambda h: lin(np.array([h >> 16 & 255, h >> 8 & 255, h & 255]) / 255)
def oklab(c): m = np.cbrt(np.maximum(c @ np.array([[.4122, .2119, .0883], [.5363, .6807, .2817], [.0514, .1074, .6300]]), 0)); return m @ np.array([[.2105, 1.9780, .0259], [.7936, -2.4286, .7828], [-.0041, .4506, -.8087]])
FAM = dict(m=dict(k=1.75 / 1.806, grow=SIM), f=dict(k=1.63 / 1.739, grow=SIM), boy=dict(tall=1.27, ref='Male_Child_02', grow=dict(head=1.28, hand=1.05, eye=1.14, neck=1.06, leg=.93, arm=.95, torso=.97)), girl=dict(tall=1.25, ref='Female_Child_01', grow=dict(head=1.24, hand=1.05, eye=1.14, neck=1.06, leg=.93, arm=.95, torso=.97)), ong=dict(k=1.70 / 1.806, grow=dict(SIM, belly=1.05)), ba=dict(k=1.57 / 1.739, grow=dict(SIM, belly=1.04)))
def famof(f):
    c = dict(FAM[f])
    if 'ref' in c: d = np.load(f'{TMP}/luoi/{c["ref"]}.npz'); W, B0, fc = skeleton(d); one = dict(k=1., grow=c['grow']); v = morph(d['v'], W, B0, dict(fc), one)[0]; c['foot'] = float(v[:, 2].min()); c['k'] = c.pop('tall') / float(v[:, 2].max() - c['foot'])
    return c
def load(n, p, alpha=False):
    f = sorted(glob.glob(f'{R}/{n}/*{p}_color*.tga')); f = [x for x in f if 'm156' not in x and ('glasses' in p or 'glasses' not in x)] or f; i = Image.open(f[0]); return np.asarray(i.convert('RGBA').resize((S, S), Image.BOX), float) / 255
def mask(tris, box, k=1):
    """các mặt UV vẽ ra trong ô `box` (điểm ảnh ở cỡ S)"""
    x0, y0, x1, y1 = box; Z = Image.new('L', (x1 - x0, y1 - y0)); q = ImageDraw.Draw(Z)
    for t in tris: p = [(a - x0, b - y0) for a, b in t]; q.polygon(p, fill=1, outline=1)
    return np.asarray(Z).astype(bool)
def stick(im, n, f, src, dst):
    """dán phù hiệu từ một ảnh khác của cùng người mẫu: chỉ lấy phần sáng hoặc có màu, bỏ nền vải"""
    q = np.asarray(Image.open(f'{R}/{n}/{f}').convert('RGB').resize((S, S), Image.BOX), float) / 255; a, b = [[int(v * S) for v in w] for w in (src, dst)]; q = q[a[1]:a[3], a[0]:a[2]]; h, w = b[3] - b[1], b[2] - b[0]; q = np.asarray(Image.fromarray((q * 255).astype('u1')).resize((w, h), Image.BOX), float) / 255; bg = np.median(np.concatenate([q[0], q[-1], q[:, 0], q[:, -1]]), 0); m = nd.binary_fill_holes(nd.binary_closing(np.abs(q - bg).max(-1) > .13, iterations=2)); m = nd.gaussian_filter(m.astype(float), .7)[..., None]; im[b[1]:b[3], b[0]:b[2], :3] = im[b[1]:b[3], b[0]:b[2], :3] * (1 - m) + q * m
def wrinkle(L, old, k):
    """già đi: chép nếp nhăn từ ảnh mặt một người già thật sang. Mọi mặt Rocketbox chung một cách trải ảnh (mắt, miệng lệch dưới 0,005) nên chép thẳng được; chừa mắt, chân mày, môi, lỗ mũi"""
    o = np.log(lum(lin(load(old, 'head')[..., :3])) + .01); d = nd.gaussian_filter(o, .8) - nd.gaussian_filter(o, 13); y, x = np.mgrid[:S, :S] / S; el = lambda cx, cy, rx, ry: ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1; m = el(.5, .35, .185, .19); m &= ~(el(.443, .287, .034, .017) | el(.557, .287, .034, .017) | el(.5, .424, .056, .019) | el(.5, .372, .03, .014) | el(.437, .252, .05, .013) | el(.563, .252, .05, .013)); m = nd.gaussian_filter(m.astype(float), 7); return L * np.exp(np.clip(d, -.5, .3) * k * m)[..., None]
def fill(im, m): i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); return im[i[0], i[1]]
def wipe(im, how, *box):
    """xoá nhãn hiệu trên ảnh thân. 'chu': chỉ chữ sáng trong ô; 'o': cả ô. Lấp bằng vải ngay cạnh"""
    x0, y0, x1, y1 = [round(v * S) for v in box]; p = 6; q = im[y0 - p:y1 + p, x0 - p:x1 + p]; m = np.zeros(q.shape[:2], bool); m[p:-p, p:-p] = nd.binary_dilation(q[p:-p, p:-p, :3].min(-1) > np.median(q[p:-p, p:-p, :3].min(-1)) + .07, iterations=2) if how == 'chu' else True; r = fill(q, ~m); s = np.dstack([nd.gaussian_filter(r[..., i], 1.2) for i in range(q.shape[-1])]); q[m] = s[m]
def chu(im, box, text, rot=0, khung=False, dam=.90, mau=None):
    """thay chữ trên ảnh gốc: xoá ô (x0, y0, x1, y1), viết chữ mới cùng chỗ, cùng góc; khung: viền quanh; mau: màu chữ, không ghi là trắng"""
    from PIL import ImageDraw, ImageFont
    wipe(im, 'o', *box); x0, y0, x1, y1 = [round(v * S) for v in box]; w, h = x1 - x0, y1 - y0; K = 8; text = text or ' '; f = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 200); q = f.getbbox(text); t = Image.new('L', (q[2] - q[0] + 8, q[3] - q[1] + 8)); ImageDraw.Draw(t).text((4 - q[0], 4 - q[1]), text, 255, font=f); m = Image.new('L', (w * K, h * K)); d = ImageDraw.Draw(m); p = (h * K) // (6 if khung else 14)
    if khung: d.rounded_rectangle((K, K, w * K - K, h * K - K), 3 * K, outline=255, width=int(1.6 * K))
    m.paste(t.resize((w * K - 2 * p - (2 * K if khung else 0), h * K - 2 * p), Image.LANCZOS), (p + (K if khung else 0), p)); m = np.asarray(m.rotate(rot, Image.BICUBIC).resize((w, h), Image.BOX), float)[..., None] / 255; im[y0:y1, x0:x1, :3] = im[y0:y1, x0:x1, :3] * (1 - m) + (dam if mau is None else np.array(mau)) * m
def doi_net(V, T, M, face, k):
    """nét mặt khác từ cùng một mặt gốc: `mui` bề ngang mũi, `moi` môi, `ham` hàm, `mat` mắt, `ma` má, `tran` trán: hệ số quanh 1. Cả mắt, miệng, thẻ tóc dời theo cùng một trường êm nên không hở"""
    h = np.zeros(len(V), bool); h[T[M <= 2]] = True; e = (face['LEye'] + face['REye']) / 2; u = np.linalg.norm(face['LEye'] - face['REye']) / .064; mo = (face['LMouthCorner'] + face['RMouthCorner']) / 2; V = V.copy(); F = {q: np.array(p, float) for q, p in face.items()}
    def field(P):
        D = np.zeros_like(P); g = lambda c, r, sx, sy=1.: np.exp(-((P[:, 0] - c[0]) / (r[0] * u)) ** 2 - ((P[:, 1] - c[1]) / (r[1] * u)) ** 2 - ((P[:, 2] - c[2]) / (r[2] * u)) ** 2)[:, None] * (P - c) * [sx - 1, (sy - 1) * .5, (sy - 1)]
        D += g(face['MNose'], (.026, .030, .024), k.get('mui', 1), 1 + (k.get('mui', 1) - 1) * .3) + g(mo, (.034, .024, .016), 1 + (k.get('moi', 1) - 1) * .5, k.get('moi', 1))
        for q in ('LEye', 'REye'): D += g(face[q], (.022, .026, .017), k.get('mat', 1), k.get('mat', 1))
        z = (P[:, 2] - e[2]) / u; near = np.exp(-np.maximum(np.abs(P[:, 1] - e[1] - .05 * u) - .06 * u, 0) ** 2 / (.03 * u) ** 2); D[:, 0] += P[:, 0] * near * ((k.get('ham', 1) - 1) * np.exp(-((z + .085) / .035) ** 2) + (k.get('ma', 1) - 1) * np.exp(-((z + .035) / .025) ** 2) + (k.get('tran', 1) - 1) * np.exp(-((z - .045) / .035) ** 2)); return D
    V[h] += field(V[h]); Q = [q for q, p in F.items() if np.ndim(p) == 1 and len(p) == 3]; A = np.array([F[q] for q in Q]); A = A + field(A); F.update(dict(zip(Q, A))); return V, F
def blur(x, m, s): w = nd.gaussian_filter(m.astype(float), s); return nd.gaussian_filter(np.where(m, x, 0.), s) / np.maximum(w, 1e-4)
def even(L, m, base, low, top, sig=26):
    """độ sáng tương đối của vải, tóc: bỏ loang lớn (chỉ chừa `low`), giữ sợi, nếp, đường may, rồi nén độ lệch về `top`"""
    e = .12 * base + .002; g = np.log(np.maximum(L, 0) + e) - np.log(base + e); b = blur(g, m, sig); d = g - b; s = d[m].std() + 1e-6; k = min(1.15, top / s); mid = np.median((d * k + b * low)[m]); x = d * k + b * low - mid; return np.exp(np.clip(.62 * np.tanh(x / .62), -.9, .48))
def hairline(o, c0, h, lam=.06):
    """đường chân tóc trước trán, từ thái dương này qua đỉnh trán tới thái dương kia: dọc mỗi tia từ giữa mặt ra tìm chỗ màu và độ sợi đổi hẳn, rồi nối các tia cho trơn (quy hoạch động).
    Dùng cho tóc sáng gần màu da, nơi so màu từng điểm không phân biệt nổi. Trả 0 phía mặt, 1 phía tóc"""
    A = np.radians(np.linspace(188, 352, 165)); tx = nd.gaussian_filter(np.abs(o[..., 0] - nd.gaussian_filter(o[..., 0], 2.5)), 3) * 5; F = np.dstack([nd.gaussian_filter(o, (2, 2, 0)) * [1, 2.5, 2.5], tx]); n = 90; r0 = 1 / np.hypot(np.cos(A) / 1.02, np.sin(A) / .5); r1 = 1 / np.hypot(np.cos(A) / 1.55, np.sin(A) / 1.5); r = (r0[:, None] + (r1 - r0)[:, None] * np.linspace(0, 1, n)) * h; X, Y = c0[0] + np.cos(A)[:, None] * r, c0[1] + np.sin(A)[:, None] * r; f = np.stack([nd.map_coordinates(F[..., k], [Y, X], order=1, mode='nearest') for k in range(4)], -1); c1, c2 = np.cumsum(f, 1), np.cumsum(f * f, 1); N_ = np.arange(1, n + 1); E = np.full((len(A), n), 9e9)
    for j in range(5, n - 8): a, b = N_[j], n - N_[j]; E[:, j] = ((c2[:, j] - c1[:, j] ** 2 / a) + (c2[:, -1] - c2[:, j] - (c1[:, -1] - c1[:, j]) ** 2 / b)).sum(-1)
    E = E / np.median(E[:, 5:-8].min(1)); C = E.copy(); B = np.zeros(C.shape, int); d = np.abs(np.arange(n)[:, None] - np.arange(n)[None]) * lam
    for i in range(1, len(A)): q = C[i - 1][None] + d; B[i] = q.argmin(1); C[i] += q.min(1)
    j = [int(C[-1].argmin())]
    for i in range(len(A) - 1, 0, -1): j.append(B[i][j[-1]])
    rb = nd.gaussian_filter1d(r[np.arange(len(A)), j[::-1]], 2.5, mode='nearest'); yy, xx = np.mgrid[:o.shape[0], :o.shape[1]]; th = np.degrees(np.arctan2(yy - c0[1], xx - c0[0])) % 360; R_ = np.hypot(xx - c0[0], yy - c0[1]); return smooth((R_ - np.interp(th, np.degrees(A), rb) + 3) / 12) * ((th > 188) & (th < 352))
def warp(c, r, hi, lo, far, n=2048):
    """mật độ điểm ảnh dọc một trục: `hi` quanh tâm mặt, xa thì thưa dần. Trả hàm UV -> 0..1"""
    x = np.linspace(0, 1, n); w = np.interp(np.abs(x - c), [r, r + .13], [1, lo]) if np.isscalar(lo) else np.interp(x - c, [-r - .1, -r, hi, hi + .1], [lo[0], 1, 1, lo[1]]); a = np.concatenate([[0], np.cumsum((w[1:] + w[:-1]) / 2)]); return lambda u, a=a: np.interp(u, x, a)
def pull(im, f, u0, u1, n, ax):
    """lấy mẫu có khử răng cưa dọc một trục: điểm ảnh ra i phủ đoạn nguồn f^-1(i) tới f^-1(i+1)"""
    g = np.linspace(u0 - .02, u1 + .02, 8192); h = (f(np.clip(g, 0, 1)) + np.minimum(g, 0) * f(1e-3) * 1e3 + np.maximum(g - 1, 0) * (f(1.) - f(.999)) * 1e3 - f(u0)) / (f(u1) - f(u0)) * n; e = np.interp(np.arange(n + 1), h, g) * S; m = im.shape[ax]; W = np.zeros((n, m))
    for i in range(n): a, b = e[i], e[i + 1]; j = np.arange(max(int(a), 0), min(int(b) + 1, m)); w = np.minimum(j + 1, b) - np.maximum(j, a); W[i, j] = np.maximum(w, 0) if len(j) else 0; W[i] = W[i] / max(W[i].sum(), 1e-9) if W[i].sum() > 0 else np.eye(1, m, min(max(int(a), 0), m - 1))[0]
    return np.moveaxis(np.tensordot(W, im, (1, ax)), 0, ax)
def pack(sz, NH=512):
    """xếp hình chữ nhật vào N x NH bằng đường chân trời; trả chỗ hoặc None"""
    sky = [(0, 0, N)]; out = {}
    for i in sorted(range(len(sz)), key=lambda i: (-sz[i][1], -sz[i][0])):
        best = None; w, h = sz[i]
        for x, _, _ in sky:
            if x + w > N: continue
            y = max(b for a, b, c in sky if a < x + w and a + c > x)
            if y + h <= NH and (best is None or (y + h, x) < best[:2]): best = (y + h, x, y)
        if best is None: return None
        _, x, y = best; out[i] = (x, y); new = []
        for a, b, c in sky:
            if a + c <= x or a >= x + w: new.append((a, b, c)); continue
            if a < x: new.append((a, b, x - a))
            if a + c > x + w: new.append((x + w, b, a + c - x - w))
        sky = sorted(new + [(x, y + h, w)])
    return out
TAY = .93  # tay sáng bằng mấy phần mặt
def two29(W, V, T, zone, c, Bn, do, I):
    """hai xương nặng nhất; người mẫu mặc váy sẵn thì phần vải dưới hông chuyển sang xương váy"""
    W = np.pad(W, ((0, 0), (0, 29 - W.shape[1])))
    if c.get('vay') and not do and not c.get('quan'):
        import mac; b = object.__new__(mac.Than); b.J = {q: Bn[i, :3, 3] for i, q in enumerate(BONES)}; b.k = b.J['neck'][2] / 1.474; arm = W[:, [i for i, q in enumerate(BONES) if q.split('-')[0] in ('uarm', 'farm', 'hand', 'fing', 'clav')]].sum(1); top = b.J['thigh-l'][2] + .02 * b.k; s = np.zeros(len(V), bool); tren = {i: V[T[I == i]][..., 2].min() > c['vay'] * V[:, 2].max() - .03 for i in np.unique(I)}; s[T[(zone != 1) & (zone != 2) & (zone != 5) & (zone >= 0) & np.array([tren[i] for i in I])]] = True; h0 = c['vay'] * V[:, 2].max()
        duoi = np.zeros(len(V), bool); duoi[T[(zone > 2) & np.array([not tren[i] for i in I])]] = True; chan_ = np.zeros(len(V), bool); chan_[T[zone == 1]] = True; chan_ &= W[:, [BONES.index(f'{a}-{q}') for a in ('thigh', 'calf') for q in 'lr']].sum(1) > .6; duoi |= chan_; duoi &= ~s & (V[:, 2] > h0 + .03) & (V[:, 2] < top + .06 * b.k) & (arm < .3)
        for q in 'lr': A_, B_ = b.J[f'thigh-{q}'], b.J[f'calf-{q}']; k_ = duoi & ((V[:, 0] > 0) == (A_[0] > 0)); t_ = (V[k_, 2] - B_[2]) / (A_[2] - B_[2]); ax = B_ + t_[:, None] * (A_ - B_); r_ = (V[k_] - ax) * [1, 1, 0]; V[k_] -= r_ * (np.where(chan_[k_], .5, c.get('thu', .2)) * np.clip((V[k_, 2] - h0 - .03) / .08, 0, 1))[:, None]  # đùi khuất trong váy thu nhỏ lại, bước dài không chọc thủng vải
        s &= (V[:, 2] < top) & (arm < .3) & (V[:, 2] > c['vay'] * V[:, 2].max() - .03); W[s] = b.skirtW(V[s], top)
    o = np.argsort(-W, 1, kind='stable')[:, :2]; a = np.take_along_axis(W, o, 1); return o, a[:, 0] / np.maximum(a.sum(1), 1e-9)
def build(name):
    c = TAT[name]; n = c['src']; fam = famof(c['fam']); d = np.load(f'{TMP}/luoi/{n}.npz'); I = islands(d); T, U, M = d['t'], d['uv'] % 1.0001, d['mat']; mats = [str(x) for x in d['mats']]; W, B0, fc = skeleton(d); V, Bn, face, sc = morph(d['v'], W, B0, fc, fam); V, face = doi_net(V, T, M, face, c['doinet']) if 'doinet' in c else (V, face); hs = fam['grow']['head']; mood = [d[k] * sc * hs for k in ('vui', 'buon')]; ty = np.stack([U[..., 0], 1 - U[..., 1]], -1); im = {0: load(n, 'body'), 1: load(n, 'head')}; im.update({2: load(n, 'opacity')} if (M == 2).any() else {}); im.update({k: load(n, {'equpiment': 'equipment', 'glasses': 'glasses_opacity'}.get(mats[k], mats[k])) for k in range(3, len(mats)) if mats[k] != 'pistol'}); cut = [2] + [k for k in im if k > 2 and mats[k] == 'glasses']; [stick(im[0 if p == 'body' else 1], n, *q) for p, *q in c.get('dan', [])]; [wipe(im[0], *q) for q in c.get('xoa', [])]; [chu(im[0 if p == 'body' else 1], *q) for p, *q in c.get('chu', [])]; L = {k: lin(a[..., :3]) for k, a in im.items()}
    if 'gia' in c: L[1] = wrinkle(L[1], *c['gia'])
    # ── mảnh ──
    main = I[np.flatnonzero(M == 1)[np.linalg.norm(V[T[M == 1]].mean(1) - face['MNose'], axis=1).argmin()]]; e = (face['LEye'] + face['REye']) / 2; bw = np.zeros((len(T), 23)); [np.add(bw, W[T[:, k]] / 3, out=bw) for k in range(3)]; g = lambda *k: bw[:, [i for i, b in enumerate(BONES) if b.split('-')[0] in k]].sum(1)
    P = V[T].mean(1); nose = face['MNose']; mt = (M == 1) & (I == main); fr = mt & (np.abs(P[:, 0]) < .058 * sc * hs) & (P[:, 1] < e[1] + .03) & (P[:, 2] < e[2] + .055 * sc) & (P[:, 2] > nose[2] - .02 * sc); px = lambda m, q: L[m][np.clip((q[..., 1] * S).astype(int), 0, S - 1), np.clip((q[..., 0] * S).astype(int), 0, S - 1)]; fc_ = px(1, ty[fr].mean(1)); mid = np.median(fc_, 0); lab0 = oklab(mid); lift = lambda q, b: max(1., float(np.quantile((q / b).max(-1), .985)) / 1.6); skin = mid * lift(fc_, mid); zone = np.full(len(T), -1); note = []
    for i in np.unique(I):
        s = I == i; m = M[s][0]; q = ty[s].reshape(-1, 2); x0, y0, x1, y1 = q[:, 0].min(), q[:, 1].min(), q[:, 0].max(), q[:, 1].max(); x, y = (x0 + x1) / 2, (y0 + y1) / 2
        if m in cut: zone[s] = -1 if c.get('bo_the') else 2; continue
        if m > 2: zone[s] = 0 if m in L else -1; continue
        if m == 1 and x1 - x0 < .2 and .2 < x < .33 and y > .6 and y1 - y0 < .2 and i != main and abs(P[s][:, 2].mean() - e[2]) < .02 * sc and P[s][:, 1].mean() < e[1] + .03: zone[s] = 0; note.append('mắt'); continue
        if m == 1 and i != main and x1 < .36 and y > .6 and np.abs(P[s] - [0, nose[1] + .05, nose[2] - .04]).max() < .09: continue  # khoang miệng, răng, lưỡi
        col = np.median(px(m, ty[s].mean(1)), 0); near = np.linalg.norm((oklab(col) - lab0) * [.5, 1, 1]) ; near, close = near < .05, near < .075; low, foot, hand = g('thigh', 'calf')[s].mean(), g('foot', 'toe')[s].mean(), g('hand', 'fing')[s].mean()
        z = 1 if (m == 1 and i == main) else c.get('mu', 2) if m == 1 else 1 if hand > .6 or close and g('uarm', 'farm', 'calf')[s].mean() > .7 or near and s.sum() < 80 and foot < .5 else 5 if foot > .62 else 4 if low > .5 else 3
        if m == 0 and c.get('job'): z = 1 if z == 1 else 0
        z = next((zz for a, a0, b0, a1, b1, zz in c.get('vung', []) if a == m and a0 <= x <= a1 and b0 <= y <= b1), z); zone[s] = z; note.append((m, s.sum(), round(x, 2), round(y, 2), z))
    # ── đồ may: bỏ áo quần của người mẫu, nối các món tự may vào sau lưới gốc ──
    do, cao = None, float(V[:, 2].max())
    if c.get('do'):
        import importlib, mac; md = importlib.import_module('do_' + c['thoi']); mac.SAT[0] = md.SAT; do = getattr(md, c['do'])(mac.Than(V, T, np.minimum(M, 2), W, Bn, face), c).gon(); W = np.pad(W, ((0, 0), (0, 6))); own = np.arange(len(T)); drop = (do.bot if do.giu else do.drop)(own, dict(M=M, zone=zone, P=P, main=mt, hand=g('hand', 'fing'), g=g)); zone[drop] = -1; vs = {}; nv = len(V)
        for q in do.L: vs.setdefault(id(q['vai']), (len(vs), q['vai']))
        A_ = [[], [], [], [], [], []]
        for q in do.L: j = 100 + vs[id(q['vai'])][0]; A_[0].append(q['v']); A_[1].append(q['t'] + nv); A_[2].append(q['W'] / q['W'].sum(1, keepdims=True)); A_[3].append(q['uv'][q['t']]); A_[4].append(np.full(len(q['t']), j)); A_[5].append(np.full(len(q['t']), q['zone'])); nv += len(q['v'])
        V = np.concatenate([V, *A_[0]]); T = np.concatenate([T, *A_[1]]); W = np.concatenate([W, *A_[2]]); ty = np.concatenate([ty, *A_[3]]); M = np.concatenate([M, *A_[4]]); zone = np.concatenate([zone, *A_[5]]); ad = len(T) - len(own); I = np.concatenate([I, np.full(ad, -1)]); mt = np.concatenate([mt, np.zeros(ad, bool)]); P = V[T].mean(1); mood = [np.concatenate([q, np.zeros((len(V) - len(q), 3))]) for q in mood]; bw = np.zeros((len(T), 29)); [np.add(bw, W[T[:, k]] / 3, out=bw) for k in range(3)]; vais = {100 + i: v for i, v in vs.values()}; do = None if do.giu else do
    # ── màu từng vùng ──
    def pick(z, only=None): s = (zone == z) & (M < 100) & ~np.isin(M, cut) & (only if only is not None else True); a = np.linalg.norm(np.cross(V[T[s][:, 1]] - V[T[s][:, 0]], V[T[s][:, 2]] - V[T[s][:, 0]]), axis=1); r = np.random.default_rng(1); q = np.concatenate([px(m, np.einsum('nk,nkd->nd', r.dirichlet([1, 1, 1], (s & (M == m)).sum()), ty[s & (M == m)])) for _ in range(6) for m in np.unique(M[s])]) if s.any() else np.zeros((1, 3)) + .5; return q
    keep = {z: [unhex(h) for h in cs] for z, cs, *_ in c.get('giu', [])}; rad = {z: r for z, cs, r, *_ in c.get('giu', [])}
    def held(z, x):
        """phần giữ màu gốc của từng điểm ảnh trong vùng quần áo"""
        if z not in keep: return np.zeros(x.shape[:-1])
        o = oklab(x); k = np.min([np.linalg.norm((o - oklab(h)) * [.8, 1.3, 1.3], axis=-1) for h in keep[z]], 0); return smooth((rad[z] * 1.35 - k) / (rad[z] * .7))
    base = {0: np.ones(3), 1: skin}
    for z in range(3, 8):
        if do: base.update({z: do.c0(z)} if (zone == z).any() else {}); continue
        q = pick(z)
        if (zone == z).any(): h = held(z, q) < .5; base[z] = np.median(q[h] if h.sum() > 20 else q, 0)
    back = mt & (P[:, 1] > e[1] + .12 * sc * hs) & (P[:, 2] > e[2] - .01) ; hq = px(1, ty[back].mean(1)); cards = (M == 2) & (np.abs(P[:, 2] - e[2]) > .03 * sc)
    base[2] = np.median(hq, 0) if len(hq) and not c.get('troc') else skin * .3
    if (zone == 2)[M == 1].any(): base[2] = (base[2] + np.median(pick(2), 0)) / 2
    if 'toc0' in c: base[2] = unhex(c['toc0'])
    qb = px(0, ty[(zone == 1) & (M == 0)].mean(1)); skinb = (np.median(qb, 0) if len(qb) else mid) * skin / mid
    # da thân nối liền da cổ: so màu hai ảnh ngay ở đường nối, không so trung bình cả tay với cả mặt
    pk = lambda s: {tuple(np.round(V[T[i, j]] * 2000).astype(int)): ty[i, j] * .8 + ty[i].mean(0) * .2 for i in np.flatnonzero(s) for j in range(3)}; sa, sb = pk(mt & (P[:, 2] < e[2] - .1 * sc)), pk((zone == 1) & (M == 0)); both = [q for q in sa if q in sb]
    if len(both) >= 6: skinb = skin / np.clip(np.median(px(1, np.array([sa[q] for q in both])), 0) / np.median(px(0, np.array([sb[q] for q in both])), 0), .55, 1.8); note.append('nối da %d' % len(both))
    # tay sáng gần bằng mặt: nhiều ảnh gốc có tay sẫm hẳn, nhìn như đeo găng. Cân cả mảnh cánh tay để không lộ đường nối
    dt = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1)
    tay_ = TAY - .13 * float(smooth((.16 - lum(skin)) / .08))  # da sẫm thì lòng bàn tay vốn sáng hơn hẳn: lùi lại để cả bàn không nhạt hơn mặt
    def giua(s, m): q = np.concatenate([px(m, np.einsum('nk,nkd->nd', np.tile(w_, (s.sum(), 1)), ty[s])) for w_ in ([1 / 3] * 3, [.6, .2, .2], [.2, .6, .2], [.2, .2, .6])]); x = lum(q); o_ = np.argsort(x); w_ = np.cumsum(np.tile(dt[s], 4)[o_]); return float(x[o_][np.searchsorted(w_, w_[-1] / 2)])  # theo diện tích: mắt, môi dày tam giác. Tay thì đếm theo mặt: mảng to ở cổ tay nằm trong bóng ống tay áo
    ho = (zone == 1) & (M == 0) & (bw[:, [BONES.index(f'{a}-{q}') for a in ('hand', 'fing') for q in 'lr']].sum(1) > .6); mf = fr & (zone[:len(fr)] == 1) if len(fr) == len(zone) else np.pad(fr, (0, len(zone) - len(fr))) & (zone == 1); mf = mf & (P[:, 2] < e[2] + .035 * sc); rf = giua(mf, 1) / lum(skin); kt = float(np.clip(float(np.median(lum(px(0, ty[ho].mean(1))))) / lum(skinb) / (tay_ * rf), .6, 1.6)) / c.get('sang_tay', 1.) if ho.any() else 1.; note.append('cân tay %.2f' % kt)
    mau_tay = np.median(px(0, ty[ho].mean(1)), 0) / (skinb * kt) if ho.any() else np.ones(3); mau_tay = mau_tay * (rf * .95 / lum(mau_tay) if lum(skin) < .16 else 1)  # cẳng tay may thêm phải cùng màu bàn tay nối vào nó, không phải màu da gốc
    hs_, hh = oklab(mid), oklab(base[2])
    # ── phần tóc trên mảnh mặt ──
    UV2P = {}
    def hairness(x, box):
        """0 da, 1 tóc: so màu với da và tóc, chỉ ở nơi có thể mọc: da đầu, chân mày, râu"""
        w, h = box[2] - box[0], box[3] - box[1]; tri = np.flatnonzero(mt); z3 = np.zeros((h, w, 3)); got = np.zeros((h, w), bool)
        for t in tri:  # vị trí 3D của từng điểm ảnh
            q = ty[t] * S - [box[0], box[1]]; a, b = np.floor(q.min(0)).astype(int), np.ceil(q.max(0)).astype(int) + 1; a = np.maximum(a, 0); b = np.minimum(b, [w, h]); gx, gy = np.meshgrid(np.arange(a[0], b[0]) + .5, np.arange(a[1], b[1]) + .5); D = np.linalg.det(np.c_[q, np.ones(3)])
            if abs(D) < 1e-6 or gx.size == 0: continue
            (x1_, y1_), (x2_, y2_), (x3_, y3_) = q; k1 = ((y2_ - y3_) * (gx - x3_) + (x3_ - x2_) * (gy - y3_)) / D; k2 = ((y3_ - y1_) * (gx - x3_) + (x1_ - x3_) * (gy - y3_)) / D; k = np.stack([k1, k2, 1 - k1 - k2], -1); ok = (k > -.02).all(-1); sub = z3[a[1]:b[1], a[0]:b[0]]; sub[ok] = (k @ V[T[t]])[ok]; got[a[1]:b[1], a[0]:b[0]] |= ok
        p = fill(z3, got); k = 1 / (sc * hs); X, Y, Z = np.abs(p[..., 0]) * k, (p[..., 1] - e[1]) * k, (p[..., 2] - e[2]) * k; o = oklab(x); sm = nd.gaussian_filter(o, (1, 1, 0)); ray = lambda c0, a, b: np.linalg.norm(sm - c0 * np.clip((sm @ c0) / (c0 @ c0), a, b)[..., None], axis=-1); ds, dh = ray(hs_, .82, 1.15), ray(hh, .55, 1.35); gap = max(np.linalg.norm(hs_ - hh), .05); m = smooth(.5 + (ds - dh) / gap * c.get('net', 2.) + c.get('duong', 0))
        soft = gap < c.get('sang', .15) and not c.get('troc')
        if soft: q_ = [ty[mt][np.argmin(np.linalg.norm(V[T[mt]] - face[k], axis=-1).min(1))].mean(0) * S for k in ('LEye', 'REye', 'LMouthCorner', 'RMouthCorner')]; c0 = (q_[0] + q_[1]) / 2; front = hairline(o, c0 - box[:2], float((q_[2] + q_[3])[1] / 2 - c0[1]))
        dark = smooth((np.minimum(hs_[0] - .02, nd.gaussian_filter(o[..., 0], 14)) - o[..., 0]) / .07)  # sẫm hơn da quanh đó: chân mày, râu
        brow = smooth((Z - .008) / .008) * smooth((.043 - Z) / .008) * smooth((.064 - X) / .008) * smooth((.05 - Y) / .02) * smooth((X - .004) / .006); scalp = np.maximum(smooth((Z - .045) / .02), smooth((Y - .03) / .02) * smooth((Z + .085 + np.clip(Y - .06, 0, .06) * .7) / .03)); ear = (X > .068) & (Y > .045) & (Y < .115) & (Z < -.006) & (Z > -.068); jaw = smooth((-.022 - Z) / .012) * smooth((Y * -1 + .115) / .02) * smooth((Z + .125) / .02); lip = (np.abs(Z - (nose[2] - e[2]) * k + .034) < .011) & (X < .027)
        crown = np.maximum(smooth((Z - .05) / .02) * smooth((Y - .035) / .025), smooth((Y - .1) / .02) * smooth((Z + .055) / .03)) if not c.get('troc') else 0; m0 = m; m = np.maximum(m * scalp * ~ear * (Y > .045 if soft else 1), crown * ~ear)
        if (not soft or 'toc_moi' in c) and not c.get('troc'):  # tóc mái, tóc mai, tóc xoã trên cổ: màu tóc và dính liền với tóc trên đỉnh
            free = ~((X < .058) & (Y < .06) & (Z < .012) & (Z > -.03)) & ~((X < .045) & (Y < .07) & (Z <= -.02) & (Z > -.11)); hit = (m0 > (.62 if soft else .5)) & free; seed = m > .6; lab, _ = nd.label(nd.binary_opening(hit, iterations=1) | seed); ok = np.isin(lab, np.setdiff1d(np.unique(lab[seed]), 0)); ok = nd.binary_closing(np.pad(ok, 12), iterations=6)[12:-12, 12:-12] & free; m = np.maximum(m, nd.gaussian_filter(ok.astype(float), 1.) * np.maximum(m0, .8 * ok))
        m = m +0.; m = np.maximum(m, front * ~ear * smooth((Z + .03) / .02)) if soft else m; note.append('cách da %.3f' % gap); m = np.maximum(m, .9 * dark * brow); m = np.maximum(m, np.maximum(m, .85 * dark) * jaw * ~lip) if c.get('rau') else m; m = np.where(np.isin(*(lambda lb: (lb, [i for i, k in enumerate(np.bincount(lb.ravel())) if i and k < .02 * lb.size]))(nd.label((m < .6) & got & (Z > .045))[0])), 1., m) if c.get('kin') else m; return np.clip(nd.gaussian_filter(m, .7), 0, 1)
    # ── gộp mảnh trùng chỗ và mảnh đối xứng, rồi xếp vào ảnh ──
    G = []; Ig = np.where(zone >= 0, I, -1)  # mảnh bị đồ may che một phần (tay liền cánh tay) thì phần còn lại vẫn phải có chỗ trong ảnh; gai3 từng mất chỗ nên tay ăn màu tóc
    for m in np.unique(M):
        if m >= 100: v_ = vais[m]; s = M == m; G.append(dict(m=m, tri=np.flatnonzero(s), b=[0., 0., 1., 1.], d=v_.d, vai=v_)); continue
        ids = [i for i in np.unique(Ig[M == m]) if i >= 0]
        if m > 2 and m not in cut: s = (M == m) & (zone >= 0); q = ty[s].reshape(-1, 2); G += [dict(m=m, tri=np.flatnonzero(s), b=[*q.min(0), *q.max(0)], d=.32 if 'eq' in mats[m] else .55)] if s.any() else []; continue
        bx = {i: [*ty[Ig == i].reshape(-1, 2).min(0), *ty[Ig == i].reshape(-1, 2).max(0)] for i in ids}; gs = [[i] for i in ids]; go = True
        while go:
            go = False
            for a in range(len(gs)):
                for b in range(a + 1, len(gs)):
                    A, C = [[min(bx[i][0] for i in g_), min(bx[i][1] for i in g_), max(bx[i][2] for i in g_), max(bx[i][3] for i in g_)] for g_ in (gs[a], gs[b])]; ov = max(0, min(A[2], C[2]) - max(A[0], C[0])) * max(0, min(A[3], C[3]) - max(A[1], C[1])); ar = min((A[2] - A[0]) * (A[3] - A[1]), (C[2] - C[0]) * (C[3] - C[1]))
                    if zone[Ig == gs[a][0]][0] == zone[Ig == gs[b][0]][0] and ov > .55 * max(ar, 1e-9): gs[a] += gs.pop(b); go = True; break
                if go: break
        for g_ in gs: s = np.isin(Ig, g_); q = ty[s].reshape(-1, 2); G.append(dict(m=m, tri=np.flatnonzero(s), b=[*q.min(0), *q.max(0)], d=.5 if m in cut else .72 if m == 1 else .8 if zone[Ig == g_[0]][0] == 5 else 1., face=main in g_))
    pair = {}
    for a in range(len(G)):
        for b in range(a + 1, len(G)):
            A, C = G[a], G[b]
            if A['m'] != C['m'] or A['m'] > 1 or a in pair or b in pair or a in pair.values() or b in pair.values() or zone[A['tri'][0]] != zone[C['tri'][0]]: continue
            if max(abs(A['b'][0] + C['b'][2] - 1), abs(A['b'][2] + C['b'][0] - 1), abs(A['b'][1] - C['b'][1]), abs(A['b'][3] - C['b'][3])) < .025 and abs(len(A['tri']) - len(C['tri'])) < .25 * len(A['tri']) + 4: pair[b] = a
    solo = [i for i in range(len(G)) if i not in pair]
    for i in solo:
        q = G[i]; x0, y0, x1, y1 = q['b']
        if q.get('face'): eye = [ty[mt][np.argmin(np.linalg.norm(V[T[mt]] - face[k], axis=-1).min(1))].mean(0) for k in ('LEye', 'REye', 'LMouthCorner', 'RMouthCorner')]; cx, ye, ym = np.mean([p[0] for p in eye]), (eye[0][1] + eye[1][1]) / 2, (eye[2][1] + eye[3][1]) / 2; h = ym - ye; q['fx'], q['fy'] = warp(cx, 1.15 * h, 1, .42, 0), warp(ye, .6 * h, 1.75 * h, (.5, .3), 0); q['note'] = (round(float(cx), 3), round(float(ye), 3), round(float(ym), 3))
        else: q['fx'] = q['fy'] = lambda u: np.asarray(u, float) * 2047
        q['w'], q['h'] = [float(f(b) - f(a)) / 2047 for f, a, b in ((q['fx'], x0, x1), (q['fy'], y0, y1))]
        if 'vai' in q: q['w'], q['h'] = q['vai'].w / 1.4, q['vai'].h / 1.4
    nua = c.get('doi_anh', (0, 0))[1]; lo, hi, best = .1, 1.6, None  # hai trẻ chung một ảnh: mỗi trẻ nửa ảnh trên hoặc dưới
    while hi - lo > .004:
        k = (lo + hi) / 2; sz = [(max(3, round(G[i]['w'] * k * N * (c.get('mat', 1.3) if G[i].get('face') else G[i]['d']))) + 2 * PAD, max(3, round(G[i]['h'] * k * N * (c.get('mat', 1.3) if G[i].get('face') else G[i]['d']))) + 2 * PAD) for i in solo] + [(12, 12)]; at = pack(sz, N // 2 if 'doi_anh' in c else N)
        if at: lo, best = k, (sz, at)
        else: hi = k
    sz, at = best; at = {i: (x, y + N // 2 * nua) for i, (x, y) in at.items()}; A = np.zeros((N, N, 4)); A[..., :3] = NEU; A[..., 3] = 1; dx, dy = at[len(solo)]; A[dy:dy + 12, dx:dx + 12, :3] = [.03, .012, .01]; new = np.zeros_like(ty); rk = np.zeros(ty.shape[:2])
    for j, i in enumerate(solo):
        q = G[i]; w, h = sz[j]; x, y = at[j]; q['at'] = (x + PAD, y + PAD, w - 2 * PAD, h - 2 * PAD); x0, y0, x1, y1 = q['b']
        if 'vai' in q:
            z = zone[q['tri'][0]]; A[y:y + h, x:x + w] = q['vai'].tile(w - 2 * PAD, h - 2 * PAD, z, base[z], NEU, PAD)
            if z == 1: A[y:y + h, x:x + w, :3] = np.clip(A[y:y + h, x:x + w, :3] * mau_tay, 0, 1)
            continue
        ex = [PAD * (x1 - x0) / (w - 2 * PAD), PAD * (y1 - y0) / (h - 2 * PAD)]; box = [int(np.floor(x0 * S)) - 14, int(np.floor(y0 * S)) - 14, int(np.ceil(x1 * S)) + 14, int(np.ceil(y1 * S)) + 14]; src = np.pad(L[q['m']], ((40, 40), (40, 40), (0, 0)), 'edge')[box[1] + 40:box[3] + 40, box[0] + 40:box[2] + 40]; al = np.pad(im[q['m']][..., 3], 40, 'edge')[box[1] + 40:box[3] + 40, box[0] + 40:box[2] + 40]; ms = mask(ty[q['tri']] * S, box); z = zone[q['tri'][0]]; a = np.ones(ms.shape)
        if q['m'] in cut:
            m2 = ms & (al > .5); m2 = m2 if m2.sum() > 30 else ms; own = np.median(src[m2], 0); t = np.repeat(even(lum(src), m2, lum(own), .5, .26, 20)[..., None], 3, 2) * NEU; t = fill(t, m2); a = np.where(ms, al, 0)
        elif z == 0: t = fill(src, ms)
        elif z == 2: t = np.repeat(even(lum(src), ms, float(np.median(lum(src[ms]))), .5, .26, 20)[..., None], 3, 2) * NEU; t = fill(t, ms)
        elif z == 1:
            s0 = skin if q['m'] == 1 else np.median(src[ms], 0) if c.get('tat') and g('thigh', 'calf', 'foot')[q['tri']].mean() > .5 else skinb * (kt if q['m'] == 0 and bw[q['tri']][:, [BONES.index(f'{a}-{s_}') for a in ('hand', 'fing', 'farm', 'uarm') for s_ in 'lr']].sum(1).mean() > .5 else 1); hr = hairness(src, box) if q.get('face') else np.zeros(ms.shape); mix = s0 * (1 - hr[..., None]) + base[2] * hr[..., None]; r = np.clip(src / mix, 0, 1.66)
            if lum(skin) < .16 and q['m'] == 0 and s0 is not skinb and ms.any() and not q.get('face') and bw[q['tri']][:, [BONES.index(f'{a}-{s_}') for a in ('hand', 'fing', 'farm', 'uarm') for s_ in 'lr']].sum(1).mean() > .5:  # da sẫm: mu bàn tay, cẳng tay tối hơn mặt hẳn mà lòng bàn tay thì sáng, cân bằng một hệ số là không đủ. San dần từng vùng về độ sáng của mặt, giữ vân và khe ngón
                lf = nd.gaussian_filter(lum(r) * ms, 22) / np.maximum(nd.gaussian_filter(ms.astype(float), 22), 1e-4); r = np.clip(r * np.clip((rf * .95 / np.maximum(lf, .02)) ** .75, .55, 2.2)[..., None], 0, 1.66)
            if hr.any(): hm = ms & (hr > .5); g1 = even(lum(src), hm, float(np.median(lum(src[hm]))), .45, .26, 20) if hm.sum() > 200 else np.ones(ms.shape); r = r * (1 - hr[..., None]) + g1[..., None] * hr[..., None]
            t = fill(r * NEU, ms); a = fill(1 - .4 * hr, ms)
        else:
            kp = held(z, src); fr_ = ms & (kp < .5); low, top = {3: (.12, .17), 6: (.12, .15), 4: (.22, .19), 7: (.15, .17), 5: (1., .5)}[z]; low = c.get('loang', {}).get(z, low); own = lum(base[z]); r = even(lum(src), fr_ if fr_.sum() > 50 else ms, own, low, top) if z != 5 else np.clip((lum(src) + .01) / (own + .01), .15, 1.66); t = r[..., None] * NEU * (1 - kp[..., None]) + src * kp[..., None]; t = fill(t, ms); a = fill(1 - .4 * kp, ms)
        t = np.dstack([t, a]); fx, fy = q['fx'], q['fy']; off = lambda f, b0: (lambda u: f(u))
        def side(f, u0, u1, n_, ax, arr, b0):  # ô có viền: nới đoạn nguồn thêm PAD điểm ảnh mỗi bên
            s0, s1 = f(u0), f(u1); g = np.linspace(-.1, 1.1, 24001); inv = lambda v: np.interp(v, f(np.clip(g, 0, 1)) + np.minimum(g, 0) * 2047 * .4 + np.maximum(g - 1, 0) * 2047 * .4, g); e = inv(s0 + (np.arange(-PAD, n_ + PAD + 1)) / n_ * (s1 - s0)) * S - b0; m_ = arr.shape[ax]; Wm = np.zeros((n_ + 2 * PAD, m_))
            for r_ in range(len(Wm)):
                a_, b_ = e[r_], max(e[r_ + 1], e[r_] + 1e-3); jj = np.arange(int(np.floor(a_)), int(np.floor(b_)) + 1); ww = np.maximum(np.minimum(jj + 1, b_) - np.maximum(jj, a_), 0); np.add.at(Wm[r_], np.clip(jj, 0, m_ - 1), ww); Wm[r_] /= max(Wm[r_].sum(), 1e-9)
            return np.moveaxis(np.tensordot(Wm, arr, (1, ax)), 0, ax)
        o = side(fy, y0, y1, h - 2 * PAD, 0, t, box[1]); o = side(fx, x0, x1, w - 2 * PAD, 1, o, box[0]); A[y:y + h, x:x + w] = o
    for i in range(len(G)):
        q = G[pair.get(i, i)]; s = G[i]['tri']; u = ty[s].copy()
        if i in pair: b, a = G[i]['b'], q['b']; u[..., 0] = a[0] + (b[2] - u[..., 0]) / (b[2] - b[0]) * (a[2] - a[0]); u[..., 1] = a[1] + (u[..., 1] - b[1]) / (b[3] - b[1]) * (a[3] - a[1])
        X, Y, w, h = q['at']; x0, y0, x1, y1 = q['b']; new[s, :, 0] = (X + (q['fx'](u[..., 0]) - q['fx'](x0)) / (q['fx'](x1) - q['fx'](x0)) * w) / N; new[s, :, 1] = (Y + (q['fy'](u[..., 1]) - q['fy'](y0)) / (q['fy'](y1) - q['fy'](y0)) * h) / N
    rgb = np.clip(enc(A[..., :3]), 0, 1); al = np.clip(A[..., 3], 0, 1); img = np.round(np.dstack([rgb, al]) * 255).astype('u1'); Image.fromarray(img).save(f'{OUT}/{name}.png'); Image.fromarray(img).save(f'{OUT}/{name}.webp', quality=82, alpha_quality=100, method=0 if os.environ.get('NHANH') else 6, exact=True)
    b2, w2 = two29(W, V, T, zone, c, Bn, do, I); k = zone >= 0; low = nd.uniform_filter(A, (5, 5, 0)); at_ = np.clip((new[k][..., 1] * N).astype(int), 0, N - 1), np.clip((new[k][..., 0] * N).astype(int), 0, N - 1); vc = low[at_]
    # bậc vừa lấy màu ở đỉnh, mặt chỉ còn vài chục đỉnh: hốc mắt tối rơi trúng một đỉnh là thành dải đen ngang mặt. Lấy da trung bình rộng, bỏ điểm tối; tròng mắt thì tô sậm vừa
    X, Y, w, h = next(G[i]['at'] for i in solo if G[i].get('face')); sk = np.zeros((N, N)); sk[Y:Y + h, X:X + w] = (A[Y:Y + h, X:X + w, 3] > .85) & (lum(A[Y:Y + h, X:X + w, :3]) > .5 * NEU); sw = nd.gaussian_filter(sk, 9); wide = np.stack([nd.gaussian_filter(A[..., i] * sk, 9) / np.maximum(sw, 1e-3) for i in range(3)], -1); sel = mt[k][:, None] & (vc[..., 3] > .75) & (sw[at_] > .05); vc[..., :3] = np.where(sel[..., None], wide[at_] * .85 + vc[..., :3] * .15, vc[..., :3]); eye = (M[k] == 1) & (zone[k] == 0) & (I[k] != main) & (np.abs(P[k][:, 2] - e[2]) < .02 * sc) & (P[k][:, 1] < e[1] + .03); vc[eye, :, :3] = skin * .3; vc[eye, :, 3] = 1; hk_ = ho[k]; cm = np.median(vc[hk_][..., :3].reshape(-1, 3), 0) if hk_.any() else None; hk_.any() and vc.__setitem__((hk_, slice(None), slice(0, 3)), cm * (tay_ * rf * NEU / lum(cm)) * .8 + vc[hk_][..., :3] * .2); me = fam['grow']; parts = dict(v=yup(V).astype('<f4'), t=T[k].astype('<u4'), u=new[k].astype('<f4'), m=np.where(np.isin(M, cut), 2, np.minimum(M, 100))[k].astype('<u4'), z=zone[k].astype('<u4'), b=b2.astype('<u4'), w=w2.astype('<f4'), e=np.c_[yup(mood[0]), yup(mood[1])].astype('<f4'), c=vc.astype('<f4')); off, meta = 0, {}
    with open(f'{OUT}/{name}.bin', 'wb') as f:
        for q, a in parts.items(): meta[q] = [off, a.size, a.dtype.str[1:]]; f.write(a.tobytes()); off += a.nbytes
    face['LEye2'], face['REye2'] = face['LEye'], face['REye']
    mau = [hx(base[z]) if z in base else 0xffffff for z in range(8)]; mau[2] = c.get('toc_moi', mau[2]); [mau.__setitem__(*q) for q in c.get('doi', {}).items()]; json.dump(dict(parts=meta, src=n, **({'anh': c['doi_anh'][0]} if 'doi_anh' in c else {}), darkUv=[(dx + 6) / N, (dy + 6) / N], fam=c['fam'], scale=sc, head=hs, mau=mau, toc=[mau[2]] + c.get('toc', []), job=c.get('job'), tuoi=c.get('tuoi'), vay=c.get('vay'), kinvay=c.get('kinvay'), xe_ta=c.get('xe_ta'), ha=c.get('ha'), **{q: c[q] for q in ('ngoi', 'ey', 'kn') if q in c}, xv=bool((b2 >= 23).any()), cao=cao, lot=c.get('mu') == 7 and c.get('troc'), **({'gioi': c['gioi']} if 'gioi' in c else {}), **({'khan': True} if c.get('bo_the') or c.get('lot_het') else {}), **({'ao': do.note, 'thoi': c['thoi']} if do else {}), face={q: (yup(np.array(p)).tolist() if np.ndim(p) else p) for q, p in face.items()}, joints={q: yup(Bn[i, :3, 3]).tolist() for i, q in enumerate(BONES)}), open(f'{OUT}/{name}.json', 'w')); np.savez(f'{OUT}/{name}-xuong.npz', B=Bn)
    fs = next(sz[j] for j, i in enumerate(solo) if G[i].get('face')); print(name, n, 'mảnh', len(G), 'gộp đối xứng', len(pair), 'tỷ lệ %.2f' % lo, 'mặt', fs, G[[i for i in solo if G[i].get('face')][0]].get('note'), 'màu', ['%06x' % x for x in mau], 'cao %.3f' % cao, flush=True)
    if '-v' in sys.argv: print(name, note)
if __name__ == '__main__': [build(n) for n in ([a for a in sys.argv[1:] if a[0] != '-'] or BO)]
