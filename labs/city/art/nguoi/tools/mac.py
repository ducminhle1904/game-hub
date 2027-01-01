"""May đồ lên thân người mẫu. Mỗi món là một lưới hàng x cột đo từ thân thật ra (tia từ trục thân tới lớp vải ngoài cùng của người mẫu), nếp vải nhô thật trên lưới và cùng nếp ấy đậm nhạt trên ảnh, nên hình và ảnh khớp nhau.
Hệ: mét, Z lên, mặt trước -Y. Góc θ = 0 ở giữa ngực, 90 độ ở bên trái người, 180 ở giữa lưng.
Mặt thân: surf(θ, q): q 0 vành cổ, 1 ngang nách, 2 ngang hông, trên 2 thì mỗi 1 là một mét xuống dưới."""
import numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from nguoi import BONES, lin
VAYX = [f'sk-{a}-{q}' for a in 'tkh' for q in 'lr']; ix = {b: i for i, b in enumerate(BONES + VAYX)}; NB = 29; X, Y, Z = np.eye(3); D2 = np.pi / 180; PX = 620; VAI = Path('/private/tmp/city/art/nguoi/raw/vai'); NEUTRAL = {}
nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9); sm = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1)); SAT = [1.]; hexl = lambda h: (lambda c: c @ [.2126, .7152, .0722] * (1 - SAT[0]) + c * SAT[0])(lin(np.array([h >> 16 & 255, h >> 8 & 255, h & 255]) / 255)); lerp = lambda a, b, t: a + (b - a) * t
def curve(*K):
    """hàm êm qua các mốc (x, y)"""
    x, y = np.array(K, float).T; return lambda t: (lambda t: (lambda i, u: y[i] + (y[i + 1] - y[i]) * sm(u))(*(lambda i: (i, (t - x[i]) / np.maximum(x[i + 1] - x[i], 1e-9)))(np.clip(np.searchsorted(x, t, 'right') - 1, 0, len(x) - 2))))(np.clip(np.asarray(t, float), x[0], x[-1]))
line = lambda *K: (lambda t: np.interp(t, *np.array(K, float).T))
def far(V, T, o, d, lim=np.inf):
    """khoảng cách tới mặt xa nhất trên tia (không quá lim); -inf nếu không trúng"""
    q = V[T]; a, e1, e2 = q[:, 0], q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; out = np.full(len(o), -np.inf); lim = np.broadcast_to(lim, len(o))
    for i in range(0, len(o), 32):
        O, D = o[i:i + 32, None], d[i:i + 32, None]; p = np.cross(D, e2[None]); det = (p * e1[None]).sum(-1); det = np.where(np.abs(det) < 1e-12, 1e-12, det); t = O - a[None]; u = (t * p).sum(-1) / det; c = np.cross(t, e1[None]); v = (D * c).sum(-1) / det; r = (c * e2[None]).sum(-1) / det; out[i:i + 32] = np.where((u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0001) & (r > 2e-4) & (r < lim[i:i + 32, None]), r, -np.inf).max(1)
    return out
class Than:
    """thân người đã đứng đúng cỡ: V đỉnh, T mặt, M (0 thân, 1 đầu, 2 tóc), W trọng số 23 xương, B ma trận xương"""
    def __init__(s, V, T, M, W, B, face):
        s.V, s.T, s.M, s.W, s.face = V, T, M, W, face; s.J = {b: B[i, :3, 3].copy() for i, b in enumerate(BONES)}; J = s.J; s.k = J['neck'][2] / 1.474; k = s.k; tb = W[T].mean(1); s.g = lambda *n: tb[:, [i for i, b in enumerate(BONES) if b.split('-')[0] in n]].sum(1); s.body = M == 0; s.side = V[T].mean(1)[:, 0]
        tor = s.body & (s.g('pelvis', 'spine', 'chest', 'neck', 'clav', 'uarm', 'thigh') > .75) & (s.g('uarm') < .8); s.zc = J['uarm-l'][2] - .085 * k; s.zh = J['pelvis'][2] + .012 * k; s.zn = J['neck'][2] - .012 * k; C = V[T[tor]].reshape(-1, 3)
        def yc(z): q = C[(np.abs(C[:, 2] - z) < .03 * k) & (np.abs(C[:, 0]) < .1 * k)][:, 1]; return (q.min() + q.max()) / 2 if len(q) > 4 else np.nan
        zs = np.linspace(s.zh, s.zc, 9); ys = np.array([yc(z) for z in zs]); ok = np.isfinite(ys); ys = nd.gaussian_filter1d(np.interp(zs, zs[ok], ys[ok]), 1.2, mode='nearest'); s.yc = lambda z: np.interp(z, zs, ys)
        s.th = np.arange(72) * 5 * D2; h = np.stack([np.sin(s.th), -np.cos(s.th), 0 * s.th], -1); neck = (M == 1) & (s.g('neck', 'head', 'chest') > .8) | s.body & (s.g('neck') > .3); cn = np.array([0, J['neck'][1] * .4 + s.yc(s.zc) * .6, s.zn]); rn = s.ray(np.broadcast_to(cn, h.shape), h, neck); rn = np.where(np.isfinite(rn), rn, np.nan); rn = s.fill1(rn, .062 * k); rn = nd.gaussian_filter1d(np.minimum(rn, .095 * k), 1.5, mode='wrap'); s.Pn = cn + h * rn[:, None]; s.cn = cn
        # dáng còng: cổ lùi sau tâm ngực thì góc ngẩng quá 90 độ, nên đo theo chính hướng θ rồi bù phần lệch ở vành cổ
        C0 = np.array([0, s.yc(s.zc), s.zc]); s.C0 = C0; dn = s.Pn - C0; s.haz = h; s.phn = np.arctan2(dn[:, 2], (dn * h).sum(1)); s.rn = np.linalg.norm(dn, axis=1); s.fix = s.Pn - (C0 + (h * np.cos(s.phn)[:, None] + Z * np.sin(s.phn)[:, None]) * s.rn[:, None]); NU = 13; s.tu = np.linspace(0, 1, NU); R = np.zeros((NU, 72)); s.xs = abs(J['uarm-l'][0]) + .016 * k
        for i, t in enumerate(s.tu):
            ph = s.phn * (1 - t); d = s.dirU(i / (NU - 1) + 0 * s.th, np.arange(72)); R[i] = s.ray(np.broadcast_to(C0, d.shape), d, tor); R[i] = np.minimum(np.where(np.isfinite(R[i]), R[i], np.nan), .46 * k)
        R[0] = s.rn; R[1] = lerp(s.rn, R[1], .5) if np.isfinite(R[1]).all() else np.where(np.isfinite(R[1]), lerp(s.rn, R[1], .5), s.rn); s.RU = s.smooth(R, 1.1, 1.6, keep0=True); NM = 13; s.tm = np.linspace(s.zc, s.zh, NM); R = np.array([s.ray(np.stack([0 * s.th, 0 * s.th + s.yc(z), 0 * s.th + z], -1), h, tor & (s.g('uarm', 'farm') < .5)) for z in s.tm]); R = np.where(R > .34 * k, np.nan, R); s.RM = s.smooth(R, 1.2, 1.6); s.RM[0] = lerp(s.RM[0], np.minimum(s.RU[-1], s.xs / np.maximum(np.abs(np.sin(s.th)), 1e-3)), .5); s.h = h; s.tor = tor
        sel = np.flatnonzero((s.W[:, [ix[b] for b in ix if b.split('-')[0] in ('pelvis', 'spine', 'chest', 'neck', 'clav', 'uarm')]].sum(1) > .7)); s.kd = {'thân': (cKDTree(V[sel]), sel)}
        for q in 'lr':
            for n, bs in (('tay', ('clav', 'uarm', 'farm', 'hand', 'chest')), ('chân', ('pelvis', 'thigh', 'calf', 'foot'))): sg = 1 if q == 'l' else -1; sel = np.flatnonzero((s.W[:, [i for b, i in ix.items() if b.split('-')[0] in bs and (len(b.split('-')) < 2 or b.endswith(q))]].sum(1) > .7) & (V[:, 0] * sg > -.01)); s.kd[n + q] = (cKDTree(V[sel]), sel)
        h_ = M == 0; hv = np.unique(T[h_ & (s.g('hand', 'fing') > .5) & (s.side > 0)]); ax = nrm(J['fing-l'] - J['hand-l']); dv = V[hv] - J['hand-l']; al = dv @ ax; q_ = np.linalg.norm(dv - al[:, None] * ax, axis=1)[np.abs(al - .004 * k) < .016 * k]; s.wrist = float(np.clip(np.median(q_) if len(q_) > 3 else .028 * k, .020 * k, .034 * k))
        # đầu: mặt cầu quanh tâm sọ, đo da đầu (không tính thẻ tóc)
        e = (face['LEye'] + face['REye']) / 2; hd = (M == 1) & (s.g('head') > .6); P = V[T[hd]].reshape(-1, 3); up = P[P[:, 2] > e[2] + .03 * k]; s.e = e; s.Hc = np.array([0, (up[:, 1].min() + up[:, 1].max()) / 2, e[2] + .028 * k]); s.pe = np.linspace(-50, 90, 29) * D2; s.RH = s.smooth(np.array([s.ray(np.broadcast_to(s.Hc, h.shape), h * np.cos(p) + Z * np.sin(p), hd) for p in s.pe]), .8, 1.2); s.hk = s.RH[10].mean() / .083
    def dirU(s, t, j): ph = s.phn[j] * (1 - t); return s.haz[j] * np.cos(ph)[..., None] + Z * np.sin(ph)[..., None]
    def fill1(s, r, d): ok = np.isfinite(r); return np.interp(np.arange(len(r)), np.flatnonzero(ok), r[ok], period=len(r)) if ok.sum() > 3 else np.full(len(r), d)
    def smooth(s, R, a, b, keep0=False):
        R = R.copy(); ok = np.isfinite(R); i = nd.distance_transform_edt(~np.tile(ok, (1, 3)), return_distances=False, return_indices=True)[:, :, 72:144]; R = np.tile(np.where(ok, R, 0), (1, 3))[i[0], i[1]]; Q = nd.gaussian_filter(np.tile(R, (1, 3)), (a, b), mode='nearest')[:, 72:144]
        if keep0: w = np.exp(-np.arange(len(R)) / 1.0)[:, None]; Q = Q * (1 - w) + R * w; Q[0] = R[0]
        return Q
    def ray(s, o, d, sel):
        """khoảng cách tới mặt XA nhất trên tia: lớp vải ngoài cùng"""
        q = s.V[s.T[sel]]; a, e1, e2 = q[:, 0], q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; out = np.full(len(o), -np.inf)
        for i in range(0, len(o), 24):
            O, D = o[i:i + 24, None], d[i:i + 24, None]; p = np.cross(D, e2[None]); det = (p * e1[None]).sum(-1); det = np.where(np.abs(det) < 1e-12, 1e-12, det); t = O - a[None]; u = (t * p).sum(-1) / det; c = np.cross(t, e1[None]); v = (D * c).sum(-1) / det; r = (c * e2[None]).sum(-1) / det; r = np.where((u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0001) & (r > .004), r, -np.inf); out[i:i + 24] = r.max(1)
        return np.where(np.isfinite(out), out, np.nan)
    def tab(s, R, r, th): j = (np.asarray(th) % (2 * np.pi)) / (5 * D2); return nd.map_coordinates(np.pad(R, ((0, 0), (2, 3)), 'wrap'), [np.broadcast_to(r, j.shape), j + 2], order=1, mode='nearest')
    def surf(s, th, q, ease=0., arm=0., drop=None):
        """điểm trên mặt thân, đã nới ra `ease` mét; `arm`: cho phủ ra ngoài đầu vai bao nhiêu; drop(θ, sâu): bán kính thêm khi xuống dưới hông"""
        th, q, ease = np.broadcast_arrays(np.asarray(th, float), np.asarray(q, float), np.asarray(ease, float)); j = (th % (2 * np.pi)) / (5 * D2); w1 = lambda A: nd.map_coordinates(np.pad(A, (2, 3), 'wrap'), [j + 2], order=1) if A.ndim == 1 else np.stack([w1(A[:, i]) for i in range(3)], -1); tu = np.clip(q, 0, 1); ph = w1(s.phn) * (1 - tu); hz = nrm(w1(s.haz)); d = hz * np.cos(ph)[..., None] + Z * np.sin(ph)[..., None]; r = s.tab(s.RU, tu * (len(s.RU) - 1), th); lim = (s.xs + arm) / np.maximum(np.abs(d[..., 0]), 1e-3); lim = np.where(tu > .12, lim, 9); r = -np.logaddexp(-(r + ease) * 90, -lim * 90) / 90; PU = s.C0 + d * r[..., None] + w1(s.fix) * ((1 - tu) ** 2)[..., None]
        hh = np.stack([np.sin(th), -np.cos(th), 0 * th], -1); tm = np.clip(q - 1, 0, 1); z = lerp(s.zc, s.zh, tm); rm = s.tab(s.RM, tm * (len(s.RM) - 1), th) + ease; dp = np.maximum(q - 2, 0); rm = rm + (drop(th, dp) if drop is not None else 0); PM = np.stack([0 * th, s.yc(z), z - dp], -1) + hh * rm[..., None]; w = sm((q - .85) / .3)[..., None]; return PU * (1 - w) + PM * w if True else PU
    def qz(s, z): """q của độ cao z""" ; return 1 + (s.zc - z) / (s.zc - s.zh) if z >= s.zh else 2 + s.zh - z
    def head(s, th, p, ease=0.):
        """điểm trên sọ ở góc ngẩng p (độ), nới ra `ease`"""
        th, p = np.broadcast_arrays(np.asarray(th, float), np.asarray(p, float) * D2); h = np.stack([np.sin(th) * np.cos(p), -np.cos(th) * np.cos(p), np.sin(p)], -1); return s.Hc + h * (s.tab(s.RH, (p / D2 + 50) / 5, th) + ease)[..., None]
    def near(s, P, what, k=10):
        t, sel = s.kd[what]; d, i = t.query(P.reshape(-1, 3), k); w = 1 / (d + .012) ** 2; return np.pad(((s.W[sel[i]][..., :23] * w[..., None]).sum(1) / w.sum(1)[:, None]), ((0, 0), (0, NB - 23))).reshape(*P.shape[:-1], NB)
    def skirtW(s, P, top, vay=False):
        rong = vay or len(P) and np.ptp(P[..., 0]) > .5 * s.k  # váy rộng: dải trộn trái phải rộng hơn
        """váy, vạt áo dài: theo sáu xương ảo ở ba mức (đùi, gối, gấu), nửa trái và nửa phải. Mỗi đỉnh chỉ được hai xương: hai bên trộn theo chiều cao, dải giữa trộn trái phải ở mức gần nhất"""
        k, x, z = s.k, P[..., 0], P[..., 2]; W = np.zeros((*P.shape[:-1], NB)); L = sm(x / ((.26 if rong else .17) * k) + .5); L = np.where(L < .06, 0, np.where(L > .94, 1, L)); zc, zf = s.J['calf-l'][2], s.J['foot-l'][2]; zt = (s.J['thigh-l'][2] + zc) / 2; top = max(top, zt + .08 * k); lv = np.interp(z, [zf, zc, zt, top], [3, 2, 1, 0.]); lv = np.minimum(lv, 1.) if z.size and z.min() > zc + .03 * k and not vay else lv;  # gấu trên gối: theo đùi thôi, theo cả xương gối thì ngồi xuống gấu bị kéo dựng lên
        mid = (L > 0) & (L < 1); lv = np.where(mid, np.round(lv), lv); lo = np.minimum(np.floor(lv), 2).astype(int); f = lv - lo; I = np.arange(P[..., 0].size)
        Wf = W.reshape(-1, NB); L, lo, f = L.ravel(), lo.ravel(), f.ravel()
        for q, l in ((0, L), (1, 1 - L)): bone = lambda n: np.where(n == 0, 0, 21 + 2 * n + q); np.add.at(Wf, (I, bone(lo)), l * (1 - f)); np.add.at(Wf, (I, bone(lo + 1)), l * f)
        return Wf.reshape(W.shape)
_ph = {}
def photo(n):
    """độ sáng của ảnh vải CC0, trung bình 1"""
    if n not in _ph: a = np.asarray(Image.open(VAI / f'{n}.jpg').convert('L').resize((512, 512), Image.BOX), float) / 255; a = lin(a); a = a / np.maximum(nd.gaussian_filter(a, 40, mode='wrap'), 1e-3); _ph[n] = a / a.mean()
    return _ph[n]
class Vai:
    """một mảnh vải w x h mét: màu tuyến tính, phần giữ màu riêng, nếp (mét)"""
    def __init__(s, w, h, c, photo_=None, scale=.35, grain=.6, seed=1, mot=.05):
        s.d = 1.; s.w, s.h = w, h; s.W, s.H = max(24, round(w * PX)), max(24, round(h * PX)); s.c0 = hexl(c); s.y, s.x = [a / PX for a in np.mgrid[:s.H, :s.W] + .5]; s.keep = np.zeros((s.H, s.W)); s.D = np.zeros((s.H, s.W)); s.r = np.random.default_rng(seed); s.t = np.ones((s.H, s.W, 3)) * s.c0
        if photo_: a = photo(photo_); i = lambda v: (v / scale * 512).astype(int) % 512; s.t *= (1 + (a[i(s.y), i(s.x)] - 1) * grain)[..., None]
        if mot: s.t *= (1 + s.noise(.05, .05) * mot)[..., None]
    def noise(s, sy, sx): n = nd.gaussian_filter(s.r.normal(size=(s.H, s.W)), (sy * PX, sx * PX), mode='reflect'); n = n - n.mean(); return n / (n.std() + 1e-9)
    def nep(s, amp, sy, sx, m=1.): """nếp ngẫu nhiên: dài `sy` theo chiều dọc, `sx` theo chiều ngang""" ; s.D += s.noise(sy, sx) * amp * m; return s
    def ly(s, amp, n, m=1., warp=.25, sharp=.8):
        """ly chạy dọc: n ly trên bề ngang, nhỏ ở trên to ở dưới theo m"""
        x = s.x / s.w * n + s.noise(.25, .12) * warp; s.D += (np.abs(np.cos(np.pi * x)) ** sharp - .6) * amp * m; return s
    def band(s, m, c, a=1.): """tô màu riêng, không đổi theo màu áo""" ; m = np.clip(m, 0, 1) * a; s.t = s.t * (1 - m[..., None]) + hexl(c) * m[..., None]; s.keep = np.maximum(s.keep, m); return s
    def dark(s, m, k): s.t *= (1 - np.clip(m, 0, 1) * k)[..., None]; return s
    def seam(s, d, k=.35, w=.0022): """đường may, mép gấp: khe sẫm, bờ sáng cạnh nó. d: khoảng cách tới đường (mét)""" ; s.t *= (1 - k * np.exp(-(d / w) ** 2) + .16 * np.exp(-((d - .005) / .003) ** 2))[..., None]; return s
    def buttons(s, ys, c, r=.0075, x=.004, hole=True):
        for y in ys: d = np.hypot(s.x - x, s.y - y); s.dark(np.exp(-((d - r * .9) / .004) ** 2) * (d > r * .7), .5); m = sm((r - d) / .0016); s.band(m, c); s.t *= (1 + .5 * m * np.clip((y - s.y) / r, -.6, .8))[..., None]; hole and s.dark(np.exp(-((s.y - y) / .0016) ** 2) * (s.x > x + r) * (s.x < x + r + .022), .4)
        return s
    def pocket(s, x, y, w, h, c=None):
        """nắp túi"""
        dx, dy = np.abs(s.x - x) - w / 2, np.abs(s.y - y) - h / 2; d = np.maximum(dx, dy); s.seam(np.abs(d), .5, .003); s.t *= (1 + .10 * (d < 0) - .25 * np.exp(-((s.y - y - h / 2 - .006) / .006) ** 2) * (dx < 0))[..., None]; return s
    def hem(s, dirt=.35, h=.09, edge=True): edge and s.seam(np.abs(s.h - .018 - s.y), .25); s.t *= (1 - dirt * sm((s.y - s.h + h) / h) * (.7 + .3 * np.clip(s.noise(.02, .03), -1, 1)))[..., None]; return s
    def done(s, k=1.):
        """nếp đổi ra đậm nhạt: rãnh tối, sống sáng, mặt dưới nếp tối hơn mặt trên"""
        D = s.D; f = nd.gaussian_filter(D, .004 * PX); hi = f - nd.gaussian_filter(D, .03 * PX); gy, gx = np.gradient(f, 1 / PX); sh = 1 + k * (np.clip(hi / .006, -1.3, 1.) * .22 - np.clip(gy, -.8, .8) * .16); s.t = np.clip(s.t * np.clip(sh, .42, 1.28)[..., None], 0, 1.6); return s
    def tile(s, w, h, zone, base, neu, pad):
        """thu mảnh vải vào ô ảnh w x h, đổi sang dạng của ảnh người: màu chia cho màu vùng; alpha 1 theo màu vùng, 0,6 giữ màu riêng"""
        L = np.array([.2126, .7152, .0722]); f = lambda a: np.asarray(Image.fromarray(a.astype('f4')).resize((w, h), Image.BOX), float); t = np.stack([f(s.t[..., i]) for i in range(3)], -1); kp = np.clip(f(s.keep), 0, 1)
        if zone == 0: o, a = t, np.ones((h, w))
        else: r = np.clip((t @ L) / max(s.c0 @ L, 1e-4), .12, 1.6); o = r[..., None] * neu * (1 - kp[..., None]) + t * kp[..., None]; a = 1 - .4 * kp
        return np.pad(np.dstack([o, a]), ((pad, pad), (pad, pad), (0, 0)), 'edge')
class Do:
    """bộ đồ: gom các món lại"""
    def __init__(s, b): s.b = b; s.L = []; s.note = []; s.toc = lambda th, p: np.zeros(np.shape(th), bool); s.so = lambda th, p: np.zeros(np.shape(th), bool); s.da = .5; s.the = True; s.giu = False; s.cat = lambda q: np.zeros(len(q['P']), bool)
    def c0(s, z):
        """màu mặc định của một vùng: món may trước tiên thuộc vùng đó"""
        return next((q['vai'].c0 for q in s.L if q['zone'] == z), np.ones(3) * .5)
    def hop(s, z, vai):
        """mỗi vùng một màu đổi được, thuộc món may trước. Món sau khác màu thì giữ màu riêng của nó (vùng 0)"""
        q = next((q['vai'] for q in s.L if q['zone'] == z), None); return z if q is None or q is vai or np.abs(np.sqrt(q.c0) - np.sqrt(vai.c0)).max() < .035 or z in (1, 2) else 0
    def drop(s, own, q):
        """mặt nào của người mẫu phải bỏ: áo quần, giày; tóc nằm dưới mũ, khăn (s.toc: góc quanh đầu, góc ngẩng, độ)"""
        J = s.b.J; ha = np.max([np.where(q['P'][:, 0] * g_ > 0, (q['P'] - J[f'hand-{n_}']) @ nrm(J[f'fing-{n_}'] - J[f'hand-{n_}']), -9) for n_, g_ in (('l', 1), ('r', -1))], 0); skin = (q['zone'] == 1) & (q['M'] == 0) & (q['hand'] > s.da) & (ha > (-9 if s.da == .5 else .008 * s.b.k)); head = q['M'] == 1; hair = (q['M'] == 2) | head & ~q['main'] & (q['zone'] == 2) | (q['M'] > 2) & (q['zone'] == 2); v = q['P'] - s.b.Hc; th = np.degrees(np.arctan2(v[:, 0], -v[:, 1])); p = np.degrees(np.arctan2(v[:, 2], np.hypot(v[:, 0], v[:, 1]))); return ~(skin | head & ~hair & ~(q['main'] & s.so(th, p)) | hair & ~s.toc(th, p) & ((q['M'] != 2) | s.the))
    def bot(s, own, q):
        """giữ nguyên áo quần của người mẫu, chỉ bỏ tóc nằm dưới phần tóc mới (s.toc)"""
        v = q['P'] - s.b.Hc; th = np.degrees(np.arctan2(v[:, 0], -v[:, 1])); p = np.degrees(np.arctan2(v[:, 2], np.hypot(v[:, 0], v[:, 1]))); return (q['zone'] == 2) & (q['M'] == 2) & s.toc(th, p) | s.cat(q)
    def add(s, name, P, W, vai, zone, u, v, nhom=None, close=False, lip=0., lipTop=0., flip=False, out=None, sides=1, d=1., bend=1., ease_in=.010):
        """P (hàng, cột, 3); u, v (hàng, cột) trong 0..1 của mảnh vải. lip: gấu gập vào trong (mét), để nhìn vào không thấy vải mỏng như giấy hay nhìn xuyên"""
        zone = s.hop(zone, vai); R, C = P.shape[:2]; u, v = [np.broadcast_to(a, (R, C)).astype(float) for a in (u, v)]; W = np.asarray(W); W = np.broadcast_to(np.pad(W, [(0, 0)] * (W.ndim - 1) + [(0, NB - W.shape[-1])]), (R, C, NB)).copy(); kin = np.allclose(P[:, 0], P[:, -1], atol=1e-4)
        if kin: W[:, 0] = W[:, -1] = (W[:, 0] + W[:, -1]) / 2
        tip = [r_ for r_ in range(R) if np.ptp(P[r_], axis=0).max() < 2.5e-3]
        def nor(P): a = np.gradient(P, axis=0); b = (np.roll(P, -1, 1) - np.roll(P, 1, 1)) if close and np.allclose(P[:, 0], P[:, -1]) is False else np.gradient(P, axis=1); return nrm(np.cross(b, a))
        N = nor(P); c = out if out is not None else P.mean((0, 1)); sg = np.sign((N * (P - c)).sum(-1).mean()) if out is None or np.ndim(out) else 1; N = N * sg; N[:, 0] = N[:, -1] = nrm(N[:, 0] + N[:, -1]) if np.allclose(P[:, 0], P[:, -1], atol=1e-4) else N[:, 0]; 
        if vai.D.any(): DD = nd.gaussian_filter(vai.D, .004 * PX); P = P + N * (nd.map_coordinates(np.clip(DD - np.quantile(DD, .35), -.0025, None), [v * (vai.H - 1), u * (vai.W - 1)], order=1, mode='nearest') * bend)[..., None]
        for r_ in tip: P[r_] = P[r_].mean(0)
        rows = [(P, W, u, v)]
        if lip: i = P[-1] - N[-1] * ease_in; up = nrm(P[-2] - P[-1]); rows.append((np.stack([i + up * .002, i + up * lip - N[-1] * .006]), np.stack([W[-1]] * 2), np.stack([u[-1]] * 2), np.stack([v[-1] * .995, v[-1] * .97])))
        if lipTop: i = P[0] - N[0] * ease_in; dn = nrm(P[1] - P[0]); rows.insert(0, (np.stack([i + dn * lipTop - N[0] * .004, i + dn * .002]), np.stack([W[0]] * 2), np.stack([u[0]] * 2), np.stack([v[0] + .02, v[0] + .004])))
        P, W, u, v = [np.concatenate([r[i] for r in rows]) for i in range(4)]; R = len(P); i, j = np.meshgrid(np.arange(R - 1), np.arange(C - 1), indexing='ij'); K_ = np.arange(R * C).reshape(R, C)
        if kin and np.allclose(u[:, 0], u[:, -1]): K_[:, -1] = K_[:, 0]
        for r_ in range(R):
            if np.ptp(P[r_], axis=0).max() < 1e-6: K_[r_] = K_[r_, 0]
        a, b_, c_, d_ = K_[i, j], K_[i, j + 1], K_[i + 1, j + 1], K_[i + 1, j]; T = np.concatenate([np.stack([a, b_, c_], -1).reshape(-1, 3), np.stack([a, c_, d_], -1).reshape(-1, 3)]); T = T if sg > 0 else T[:, ::-1]; V = P.reshape(-1, 3); T = T[:, ::-1] if flip else T
        ar = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); T = T[ar > 1e-8]
        if sides == 2: n = len(V); vn = np.zeros_like(V); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(vn, T[:, j], fn) for j in range(3)]; day_ = np.full((R, C), .004); day_[[0, -1]] = .001; kin or day_.__setitem__((slice(None), [0, -1]), .001); V = np.concatenate([V, V - nrm(vn) * day_.reshape(-1, 1)]);  # mép khép lại, nhìn ngang vành mũ không thấy khe;  # mặt trong tách ra 4 mm: trùng khít thì bước rút lưới khoá cứng cả tấm
        if sides == 2: T = np.concatenate([T, T[:, ::-1] + n]); W = np.concatenate([W.reshape(-1, NB)] * 2); u, v = np.concatenate([u.ravel()] * 2), np.concatenate([v.ravel()] * 2)
        s.L.append(dict(name=name, v=V, t=T, W=W.reshape(-1, NB), uv=np.stack([u.ravel(), v.ravel()], -1), vai=vai, zone=zone, d=d, nhom=nhom)); return P
    def tach(s, o, d, r, nhom, gap):
        """lớp ngoài không được chìm vào lớp trong: đẩy bán kính ra ngoài mặt xa nhất của các món cùng nhóm đã may trước"""
        L = [q for q in s.L if q['nhom'] == nhom]
        if not L: return r
        n = np.cumsum([0] + [len(q['v']) for q in L]); V = np.concatenate([q['v'] for q in L]); T = np.concatenate([q['t'] + a for q, a in zip(L, n)]); sh = r.shape; f = far(V, T, np.broadcast_to(o, (*sh, 3)).reshape(-1, 3), np.broadcast_to(d, (*sh, 3)).reshape(-1, 3), r.ravel() + .07).reshape(sh); return np.where(np.isfinite(f), np.maximum(r, f + gap), r)
    def nach(s, P, t):
        """đầu tay áo nằm dưới mặt thân áo: đo từ giữa ngực ra, chỗ nào lòi ra ngoài thì kéo vào"""
        b = s.b; L = [q for q in s.L if q['nhom'] == 'thân']; n = np.cumsum([0] + [len(q['v']) for q in L]); V = np.concatenate([q['v'] for q in L]); T = np.concatenate([q['t'] + a for q, a in zip(L, n)]); i = np.flatnonzero(t < .07 * b.k); Q = P[i]; d = Q - b.C0; r = np.linalg.norm(d, axis=-1); d = d / r[..., None]; f = far(V, T, np.broadcast_to(b.C0, Q.shape).reshape(-1, 3), d.reshape(-1, 3)).reshape(r.shape); w = 1 - sm((t[i] / b.k + .020) / .03)[:, None]; up = sm((Q[..., 2] - b.J['uarm-l'][2] + .02 * b.k) / (.03 * b.k)); ok = np.isfinite(f); g = np.where(ok, np.minimum(r, f - .004 * b.k), r); h = np.where(ok, lerp(r, np.maximum(r, f + .003 * b.k), up), r); P = P.copy(); P[i] = b.C0 + d * lerp(h, g, w)[..., None]; return P
    def gon(s):
        """bỏ mặt bị một món khác cùng nhóm che kín (thử ba góc và giữa mặt, theo hướng nhìn ra ngoài)"""
        for g in {q['nhom'] for q in s.L if q['nhom']}:
            L = [q for q in s.L if q['nhom'] == g]; new = []
            for i, q in enumerate(L):
                ao = q['name'].startswith('váy'); ngoai = [w for j, w in enumerate(L) if j > i]; O = [w for w in ngoai if not (ao and 'tạp dề' in w['name'])]  # tạp dề lệch khỏi váy khi bước, chạy: váy dưới nó phải còn nguyên, chỉ lùi sâu vào
                if ao and len(O) < len(ngoai): td = [w for w in ngoai if 'tạp dề' in w['name']]; nn = np.cumsum([0] + [len(w['v']) for w in td]); VV = np.concatenate([w['v'] for w in td]); TT = np.concatenate([w['t'] + a for w, a in zip(td, nn)]); c_ = np.array([0, s.b.yc(s.b.zh), 0]); ra = (q['v'] - c_) * [1, 1, 0]; ra = nrm(ra); ph = np.isfinite(far(VV, TT, q['v'] - ra * .01, ra, .07)); z_ = sm((s.b.zh + .04 * s.b.k - q['v'][:, 2]) / (.14 * s.b.k)); q['v'] = q['v'] - ra * (ph * (.014 + .022 * z_) * s.b.k)[:, None]
                if not O: new.append(q['t']); continue
                n = np.cumsum([0] + [len(w['v']) for w in O]); V = np.concatenate([w['v'] for w in O]); T = np.concatenate([w['t'] + a for w, a in zip(O, n)]); K = q['v'][q['t']]; N = nrm(np.cross(K[:, 1] - K[:, 0], K[:, 2] - K[:, 0])); c = K.mean(1); hid = np.ones(len(K), bool)
                for P in (c, *[K[:, j] * .86 + c * .14 for j in range(3)]): ii = np.flatnonzero(hid); hid[ii] = np.isfinite(far(V, T, P[ii] - N[ii] * .014 * s.b.k, N[ii], .075)) if len(ii) else False
                see = np.zeros(len(q['v']), bool); see[q['t'][~hid]] = True; p_ = np.unique(np.round(q['v'] * 1e4).astype(int), axis=0, return_inverse=True)[1].ravel(); sp = np.zeros(p_.max() + 1, bool); sp[p_[see]] = True; vn = np.zeros((p_.max() + 1, 3)); [np.add.at(vn, p_[q['t'][:, j]], N) for j in range(3)]; vn = nrm(vn)[p_]; cov = np.isfinite(far(V, T, q['v'] - vn * .014 * s.b.k, vn, .06)); cg = np.zeros(p_.max() + 1, bool); cg[p_[cov]] = True; q['v'] = q['v'] - vn * ((.022 if q['name'].startswith(('váy', 'vạt khố')) else .003 if q['name'].startswith('tạp dề') else .008 + .010 * sm((s.b.J['spine'][2] + .125 * s.b.k - q['v'][:, 2]) / (.02 * s.b.k)) if q['name'].startswith('áo cánh') else .008) * s.b.k * cg[p_])[:, None]; new.append(q['t'][~hid | sp[p_][q['t']].any(1)])  # giữ thêm một vòng mặt quanh chỗ thấy được, để nhìn chéo không hở
            [q.__setitem__('t', t) for q, t in zip(L, new)]
        s.L = [q for q in s.L if len(q['t'])]; return s
    # ── các món cơ bản ──
    def torso(s, name, vai, zone, q0, q1, ease, cols=30, rows=14, gap=None, span=None, drop=None, arm=0., lip=.03, lipTop=.02, fold=True, skirt=None, sides=1, d=1., mirror=1, rowsAt=None, weights=None, gap_=.006):
        """áo quanh thân. q0, q1: mép trên, mép dưới, số hay hàm của θ. gap(q): nửa góc hở trước (độ). span: (θ0, θ1) độ, chỉ làm một phần. skirt: từ độ cao nào trở xuống thì theo chân"""
        b = s.b; f = lambda q, th: q(th) if callable(q) else np.full_like(th, q); a = np.linspace(0, 1, cols + 1)
        if span: th0 = np.broadcast_to(lerp(span[0], span[1], a) * D2, (rows + 1, cols + 1))
        r = np.linspace(0, 1, rows + 1) if rowsAt is None else np.asarray(rowsAt)
        if not span: base = a * 2 * np.pi; Q0, Q1 = f(q0, base), f(q1, base); q = Q0 + (Q1 - Q0) * r[:, None]; g = (gap(q) if gap else 0 * q) * D2; th0 = g + (2 * np.pi - 2 * g) * a; 
        Q0, Q1 = f(q0, th0), f(q1, th0); q = Q0 + (Q1 - Q0) * r[:, None]; e = ease(q, th0) if callable(ease) else ease; P = b.surf(th0, q, e, arm, drop); o = np.where((q >= 1)[..., None], np.stack([0 * q, b.yc(np.clip(P[..., 2], b.zh, b.zc)), P[..., 2]], -1), b.C0); rr = np.linalg.norm(P - o, axis=-1); di = (P - o) / rr[..., None]; P = o + di * s.tach(o, di, rr, 'thân', gap_ * b.k)[..., None]; W = b.near(P, 'thân'); W = nd.gaussian_filter(W, (.8, .8, 0), mode='nearest'); dn = np.concatenate([np.zeros((1, cols + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1), 0)]); v = dn / np.maximum(dn[-1], 1e-6)
        if skirt is not None: w = sm((skirt + .03 * b.k - P[..., 2]) / (.10 * b.k))[..., None]; W = W * (1 - w) + b.skirtW(P, skirt + .06 * b.k, name == 'tạp dề') * w
        if weights is not None: W = weights(P, W)
        u = (1 - np.abs(1 - 2 * a) if not span else np.abs(2 * a - 1) if fold else a) if fold else a; return s.add(name, P, W, vai, zone, np.broadcast_to(u, v.shape), v, nhom='thân', close=not gap and not span, lip=lip, lipTop=lipTop, sides=sides, d=d, out=np.array([0, b.yc(b.zc), P[..., 2].mean()]) if not span else None if False else np.array([0, b.yc(b.zc), P[..., 2].mean()]))
    def limb(s, name, vai, zone, pts, t0, t1, rad, kd, cols=12, rows=12, sel=None, lip=.03, lipTop=0., d=1., front=-Y, inside=None, both=True, rowsAt=None, W=None):
        """ống quanh một đường gấp khúc: tay áo, ống quần, tất. pts(q): các điểm trục; rad(t, r đo được, góc): bán kính. t: mét dọc trục tính từ điểm đầu"""
        for q in 'lr' if both else 'l':
            b = s.b; A = np.array(pts(q)); L = np.linalg.norm(np.diff(A, axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(L)]); t = (lerp(t0, t1, np.linspace(0, 1, rows + 1)) if rowsAt is None else np.asarray(rowsAt)); dirs = nrm(np.diff(A, axis=0)); c = np.stack([np.interp(t, cum, A[:, i]) for i in range(3)], -1); c = np.where((t < 0)[:, None], A[0] + dirs[0] * t[:, None], c); c = np.where((t > cum[-1])[:, None], A[-1] + dirs[-1] * (t - cum[-1])[:, None], c); mid = (cum[1:] + cum[:-1]) / 2; ax = nrm(np.stack([np.interp(t, mid, dirs[:, i]) for i in range(3)], -1)); u1 = nrm(front - (ax @ front)[:, None] * ax); u2 = np.cross(ax, u1) * (1 if q == 'l' else -1); a = np.linspace(0, 2 * np.pi, cols + 1); dr = np.cos(a)[None, :, None] * u1[:, None] + np.sin(a)[None, :, None] * u2[:, None]
            sg = 1 if q == 'l' else -1; pick = b.body & (b.g(*sel) > .5) & (b.side * sg > 0) if sel else None; o = np.broadcast_to(c[:, None], dr.shape); r = b.ray(o.reshape(-1, 3), dr.reshape(-1, 3), pick).reshape(dr.shape[:2]) if sel else np.zeros(dr.shape[:2]); 
            if sel: r[:, -1] = r[:, 0]; ok = np.isfinite(r) & (r < .2 * b.k); i = nd.distance_transform_edt(~ok, return_distances=False, return_indices=True); r = r[i[0], i[1]]; r = nd.gaussian_filter(np.tile(r[:, :-1], (1, 3)), (1., .9), mode='nearest')[:, cols:2 * cols + 1]
            R = np.broadcast_to(rad(t[:, None], r, a[None]), r.shape); R = s.tach(o, dr, R, kd + q, .003 * b.k); P = o + dr * np.broadcast_to(R, r.shape)[..., None]
            if kd == 'tay' and any(z['nhom'] == 'thân' for z in s.L) and t[0] < .02 * b.k: P = s.nach(P, t)
            if inside is not None: P = inside(P, sg)
            w = b.near(P, kd + q) if W is None else W(P, q); w = nd.gaussian_filter(w, (.6, .8, 0), mode='nearest'); dn = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1).mean(1))]); v = dn / dn[-1]; u = 1 - np.abs(1 - 2 * a / (2 * np.pi)); s.add(name + '-' + q, P, w, vai, zone, np.broadcast_to(u, r.shape), np.broadcast_to(v[:, None], r.shape), nhom=kd + q, close=True, lip=lip, lipTop=lipTop, d=d, out=c.mean(0))
        return P
    def sleeve(s, name, vai, zone, t1, rad, t0=-.035, rows=12, cols=12, lip=.03, d=1., lipTop=0., rowsAt=None):
        b = s.b; J = b.J; return s.limb(name, vai, zone, lambda q: [J[f'uarm-{q}'], J[f'farm-{q}'], J[f'hand-{q}'] + (J[f'fing-{q}'] - J[f'hand-{q}']) * .25], t0 * b.k, t1, rad, 'tay', cols, rows, ('uarm', 'farm', 'clav', 'hand'), lip, lipTop, d, rowsAt=rowsAt)
    @property
    def armL(s): J = s.b.J; return np.linalg.norm(J['farm-l'] - J['uarm-l']), np.linalg.norm(J['farm-l'] - J['uarm-l']) + np.linalg.norm(J['hand-l'] - J['farm-l'])
    def leg(s, name, vai, zone, z0, z1, rad, rows=10, cols=12, lip=.02, d=1., lipTop=0., sel=('thigh', 'calf', 'foot', 'pelvis'), rowsAt=None):
        b = s.b; J = b.J; top = J['thigh-l'][2]; f = lambda P, sg: np.stack([np.where(P[..., 0] * sg < .003, .003 * sg + (P[..., 0] - .003 * sg) * .1, P[..., 0]), P[..., 1], P[..., 2]], -1); return s.limb(name, vai, zone, lambda q: [J[f'thigh-{q}'], J[f'calf-{q}'], [J[f'foot-{q}'][0], J[f'foot-{q}'][1], J[f'foot-{q}'][2]]], top - z0, top - z1, rad, 'chân', cols, rows, sel, lip, lipTop, d, inside=f, rowsAt=None if rowsAt is None else top - np.asarray(rowsAt))
    def shell(s, name, vai, zone, P, u, v, bone='head', close=True, lip=0., lipTop=0., d=1., sides=1, flip=False, out=None):
        W = np.zeros((*P.shape[:2], NB)); W[..., ix[bone]] = 1; return s.add(name, P, W, vai, zone, u, v, close=close, lip=lip, lipTop=lipTop, d=d, sides=sides, flip=flip, out=out)
    def shoe(s, name, vai, zone, toe=1., heel=.022, high=.0, wide=1., tongue=0., d=1., tron=0.):
        """giày: các lát cắt ngang bàn chân từ gót tới mũi. high: cổ giày cao thêm. vai: u quanh lát cắt, v từ gót tới mũi"""
        b = s.b; k = b.k
        for q, sg in (('l', 1), ('r', -1)):
            F, O = b.J[f'foot-{q}'], b.J[f'toe-{q}']; f = nrm(np.array([O[0] - F[0], O[1] - F[1], 0])); r = np.array([-f[1], f[0], 0]) * 1.; h0 = F[2]; L = .118 * k; x = np.array([-.062, -.055, -.03, .0, .035, .075, .11, .14, .165, .178 * toe]) * k * 1.0; top = np.interp(x / k, [-.062, -.03, 0, .035, .075, .12, .165, .18], [.075, .085, .092, .083, .062, .046 + .004 * tron, .036 + .010 * tron, .026 + .012 * tron]) * k + high * np.interp(x / k, [-.062, .0, .04], [1, 1, 0]); wd = np.interp(x / k, [-.062, -.05, -.02, .03, .08, .12, .155, .18], [.018, .028, .033, .035, .043, .046, .038 + .005 * tron, .022 + .012 * tron]) * k * wide; bot = np.interp(x / k, [-.062, -.02, -.015, .03, .1, .18], [0, 0, 0, .004, 0, .006]) * k; a = np.linspace(0, 2 * np.pi, 13); P = []
            for xi, ti, wi, bi in zip(x, top, wd, bot):
                ca, sa = np.cos(a), np.sin(a); y = np.where(ca > 0, bi + .016 * k + (ti - bi - .016 * k) * np.abs(ca) ** .85, bi + .016 * k - .016 * k * np.minimum(1, np.abs(ca) * 2.2)); w = wi * np.where(ca > 0, np.abs(sa) ** .8, 1 - .12 * np.abs(ca)) * np.sign(sa) * np.where(ca > 0, 1, np.minimum(1, np.abs(sa) * 3) ** .3); P.append(np.array([F[0], F[1], 0]) + f * xi + r * w[:, None] + Z * y[:, None])
            P = np.array(P); c = P[:, :-1].mean(1, keepdims=True); P = np.concatenate([c[:1] + (P[:1] - c[:1]) * .15 + f * -.004 * k, P, c[-1:] + (P[-1:] - c[-1:]) * .3 + f * .005 * k]); W = np.zeros((*P.shape[:2], NB)); t = sm(((P - np.array([F[0], F[1], 0])) @ f - .085 * k) / (.05 * k)); W[..., ix[f'foot-{q}']] = 1 - t; W[..., ix[f'toe-{q}']] = t; v = np.linspace(0, 1, len(P))[:, None]; u = 1 - np.abs(1 - 2 * a / (2 * np.pi)); s.add(name + '-' + q, P, W, vai, zone, np.broadcast_to(u, P.shape[:2]), np.broadcast_to(v, P.shape[:2]), close=True, d=d, out=P.mean((0, 1)))
