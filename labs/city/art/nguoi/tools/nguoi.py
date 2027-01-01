"""Lưới gốc của từng người, còn dày, để nuong.mjs rút xuống các bậc. nguoi.py [tên...] -> tmp/cao/<tên>.{json,bin}
Nguồn: Microsoft Rocketbox (MIT). Ở đây: gộp 80 xương còn 23, chỉnh tỷ lệ theo tuổi, chia vùng màu theo mảnh UV, cắt đường chân tóc, đắp tóc thành khối, lấy bóng vải từ ảnh gốc (làm mịn), nướng bóng khe.
Mét, Z lên, mặt trước -Y tới hết file này; ghi ra thì đổi sang Y lên, mặt trước +Z."""
import json, sys, glob, re, numpy as np
from PIL import Image, ImageFilter
from manh import islands
import bpy  # noqa: mở đường cho mathutils
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
R, TMP = '/private/tmp/city/art/nguoi/raw/rocketbox', '/private/tmp/city/art/nguoi/tmp'
BONES = ['pelvis', 'spine', 'chest', 'neck', 'head'] + [f'{b}-{s}' for s in ('l', 'r') for b in ('clav', 'uarm', 'farm', 'hand', 'fing')] + [f'{b}-{s}' for s in ('l', 'r') for b in ('thigh', 'calf', 'foot', 'toe')]
PAR = dict(spine='pelvis', chest='spine', neck='chest', head='neck'); [PAR.update({f'clav-{s}': 'neck', f'uarm-{s}': f'clav-{s}', f'farm-{s}': f'uarm-{s}', f'hand-{s}': f'farm-{s}', f'fing-{s}': f'hand-{s}', f'thigh-{s}': 'spine', f'calf-{s}': f'thigh-{s}', f'foot-{s}': f'calf-{s}', f'toe-{s}': f'foot-{s}'}) for s in 'lr']
SRC = dict(pelvis='Pelvis', spine='Spine', chest='Spine2', neck='Neck', head='Head'); [SRC.update({f'{a}-{s}': f'{s.upper()} {b}' for a, b in dict(clav='Clavicle', uarm='UpperArm', farm='Forearm', hand='Hand', fing='Finger2', thigh='Thigh', calf='Calf', foot='Foot', toe='Toe0').items()}) for s in 'lr']
def near(n):
    n = n.replace('Bip01 ', ''); inv = {v: k for k, v in SRC.items()}
    if n in inv: return inv[n]
    if n == 'Spine1': return 'chest'
    m = re.match(r'([LR]) Finger(\d)', n)
    if m: return ('hand-' if m[2] == '0' else 'fing-') + m[1].lower()
    return 'head'
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
# vùng: 0 giữ màu đỉnh, 1 da, 2 tóc, 3 áo ngoài, 4 quần, váy, 5 giày, 6 áo trong, 7 điểm nhấn. (ảnh, x0, y0, x1, y1): mảnh có tâm trong ô
H, B = 1, 0; HAND = [(B, 0, .84, .24, 1, 1), (B, .77, .84, 1, 1, 1)]; HANDF = [(B, 0, 0, .2, .25, 1), (B, .8, 0, 1, .25, 1)]
SIM = dict(head=1.065, hand=1.07, eye=1.14)
WHO = {
 'm': dict(src='Male_Adult_12', fam='m', grow=SIM, k=1.75 / 1.806, hair=.009, zones=HAND + [(B, .3, 0, .68, .085, 6), (B, 0, 0, .3, .43, 4), (B, .7, 0, 1, .43, 4), (B, .22, .6, .42, .9, 5), (B, .58, .6, .79, .92, 5), (B, 0, 0, 1, 1, 3)]),
 'f': dict(src='Female_Adult_01', fam='f', grow=SIM, lock=(.20, .045, 22), k=1.63 / 1.739, hair=.012, zones=HANDF + [(B, .13, 0, .32, .27, 5), (B, .69, 0, .86, .27, 5), (B, .03, .3, .22, .47, 1), (B, .78, .3, .97, .47, 1), (B, .46, .45, .54, .54, 1), (B, 0, .58, .31, 1, 4), (B, .69, .58, 1, 1, 4), (B, 0, 0, 1, 1, 3), (H, .5, .7, 1, 1, 2)]),
 'child': dict(src='Male_Child_02', fam='child', tall=1.27, slit=[(lambda V, Bn, s: .022 - np.abs(V[:, 2] - .845), 3, 7), (lambda V, Bn, s: .008 - np.abs(V[:, 2] - .805), 3, 7)], hair=.007, grow=dict(head=1.28, hand=1.05, eye=1.14, neck=1.06, leg=.93, arm=.95, torso=.97), zones=HAND + [(B, 0, .6, .27, .86, 1), (B, .73, .6, 1, .86, 1), (B, 0, 0, .28, .23, 4), (B, .72, 0, 1, .23, 4), (B, 0, .23, .28, .44, 1), (B, .72, .23, 1, .44, 1), (B, .2, .7, .4, 1, 5), (B, .6, .7, .8, 1, 5), (B, 0, 0, 1, 1, 3)]),
 'elder': dict(src='Male_Adult_03', fam='elder', tall=1.70, bald=True, hair=.006, slit=[(lambda V, Bn, s: np.where(V[:, 1] < -.02, np.clip((V[:, 2] - 1.165) * .20, -1, .055) - np.abs(V[:, 0]), -.05), 3, 6)], lock=(.125, .115, 20, .03), grow=dict(SIM, belly=1.07), zones=HAND + [(B, 0, 0, .3, .43, 4), (B, .7, 0, 1, .43, 4), (B, .2, .72, .4, 1, 5), (B, .6, .72, .8, 1, 5), (B, .25, .42, .345, .74, 6), (B, .42, .9, .58, 1, 6), (B, 0, 0, 1, 1, 3)]),
 'nurse': dict(src='Medical_Female_01', fam='f', grow=SIM, lock=(.19, .06, 22), k=1.63 / 1.739, hair=.011, zones=HANDF + [(B, .13, 0, .32, .27, 5), (B, .68, 0, .87, .27, 5), (B, 0, .3, .29, .49, 1), (B, .71, .3, 1, .49, 1), (B, 0, .6, .31, 1, 4), (B, .69, .6, 1, 1, 4), (B, .46, .48, .54, .8, 6), (B, 0, 0, 1, 1, 3), (H, 0, 0, .13, .08, 7), (H, .42, 0, .58, .08, 7), (H, .88, 0, 1, .08, 7), (H, .12, .65, 1, 1, 2)]),
}
exec(open('/private/tmp/city/art/nguoi/tools/may.py').read())
def tex(n, p, k=1):
    i = Image.open(glob.glob(f'{R}/{n}/*{p}_color.tga')[0]); i = i.resize((1024, 1024) if i.size[0] == i.size[1] else (1024, 512), Image.BOX); return np.asarray(i.convert('RGB').filter(ImageFilter.GaussianBlur(k)), float) / 255
def pick(im, uv): h, w = im.shape[:2]; x = np.clip((uv[..., 0] % 1.0001) * w, 0, w - 1).astype(int); y = np.clip((1 - uv[..., 1] % 1.0001) * h, 0, h - 1).astype(int); return im[y, x]
def skeleton(d):
    b = [str(x) for x in d['bones']]; W = np.zeros((len(d['v']), 23))
    for i, n in enumerate(b): W[:, BONES.index(near(n))] += d['w'][:, i]
    return W, np.array([d['B'][b.index('Bip01 ' + SRC[k])] for k in BONES]), {k: d['B'][b.index('Bip01 ' + k)][:3, 3] for k in ('LEye', 'REye', 'LInnerEyebrow', 'LOuterEyebrow', 'RInnerEyebrow', 'ROuterEyebrow', 'MNose', 'LMouthCorner', 'RMouthCorner', 'MUpperLip')}
def morph(v, W, Bn, face, c):
    """tỷ lệ theo tuổi: mỗi khúc xương một hệ số dài và một hệ số to, rồi co cả người về chiều cao chuẩn"""
    g = c.get('grow', {}); N = Bn.copy(); S = {k: 1. for k in BONES}; S['head'] = g.get('head', 1); S['neck'] = g.get('neck', 1); [S.__setitem__(f'{a}-{q}', g.get('hand', 1)) for a in ('hand', 'fing') for q in 'lr']
    for i, k in enumerate(BONES):
        p = PAR.get(k)
        if not p: continue
        j = BONES.index(p); o = Bn[i, :3, 3] - Bn[j, :3, 3]; part = k.split('-')[0]; f = g.get('leg', 1) if part in ('calf', 'foot') else g.get('arm', 1) if part in ('farm', 'hand') else g.get('hand', 1) if part == 'fing' else g.get('torso', 1) if part in ('spine', 'chest', 'neck') else S['neck'] if k == 'head' else 1; N[i, :3, 3] = N[j, :3, 3] + o * f
    def app(v, W):
        o = np.zeros_like(v)
        for i, k in enumerate(BONES):
            w = W[:, i:i + 1]
            if not w.any(): continue
            q = v - Bn[i, :3, 3]; s = np.full(3, S[k])
            if k in ('spine', 'chest', 'pelvis'): s = s * np.array([g.get('belly', 1), g.get('belly', 1), 1])
            o += w * (q * s + N[i, :3, 3])
        return o
    v2 = app(v, W); one = np.zeros((1, 23)); one[0, 4] = 1; face = {k: app(p[None], one)[0] for k, p in face.items()}; foot = v2[:, 2].min(); foot = c.get('foot', 0. if 'k' in c else foot); k = c['k'] if 'k' in c else c['tall'] / (v2[:, 2].max() - foot); mv = lambda p: (p - [0, 0, foot]) * k
    N[:, :3, 3] = mv(N[:, :3, 3]); v2, face = mv(v2), {a: mv(p) for a, p in face.items()}; return wide(v2, face, S['head'] * k, g.get('eye', 1.13)), N, face, k
def wide(v, face, s, by):
    """mắt to hơn thật một chút: nở quanh tâm mắt, tắt dần trong 4 cm"""
    v = v.copy()
    for q in ('LEye', 'REye'): e = face[q]; d = np.linalg.norm((v - e) * [1, .55, 1.15], axis=1) / s; w = np.clip((.036 - d) / .019, 0, 1); w = w * w * (3 - 2 * w); v += (v - e) * (w * (by - 1))[:, None]
    return v
def tone(q, slit):
    """màu da so với giữa mặt: bỏ bóng vẽ sẵn, giữ sắc môi, má; điểm quá tối không còn sắc đáng tin nên về màu da, riêng khe miệng thì sẫm"""
    L = q @ [.2126, .7152, .0722]; k = np.clip((L - .22) / .3, 0, 1)[..., None]; return (np.clip(q / np.maximum(L, 1e-4)[..., None], .5, 1.6) ** .85 * k + 1 - k) * np.where(slit & (L < .3), .38, np.clip(L ** .55, .80, 1.12))[..., None]
def rings(T, n):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); a = np.concatenate([e[:, 0], e[:, 1]]); b = np.concatenate([e[:, 1], e[:, 0]]); deg = np.bincount(a, minlength=n).astype(float); return lambda x: np.stack([np.bincount(a, x[b, j], n) for j in range(x.shape[1])], 1) / np.maximum(deg, 1)[:, None]
def split(V, T, U, W, sel):
    """chia bốn những mặt được chọn; điểm giữa cạnh nằm đúng trên cạnh nên không hở"""
    mid = {}; V, W = list(V), list(W); nT, nU, src = [], [], []
    def m(a, b):
        k = (min(a, b), max(a, b))
        if k not in mid: mid[k] = len(V); V.append((V[a] + V[b]) / 2); W.append((W[a] + W[b]) / 2)
        return mid[k]
    for i, (t, u) in enumerate(zip(T, U)):
        if not sel[i]: nT.append(t); nU.append(u); src.append(i); continue
        a, b, c = t; x, y, z = m(a, b), m(b, c), m(c, a); p, q, r = (u[0] + u[1]) / 2, (u[1] + u[2]) / 2, (u[2] + u[0]) / 2
        nT += [(a, x, z), (x, b, y), (z, y, c), (x, y, z)]; nU += [(u[0], p, r), (p, u[1], q), (r, q, u[2]), (p, q, r)]; src += [i] * 4
    return np.array(V), np.array(nT), np.array(nU), np.array(W), np.array(src)
def cut(V, T, U, W, f):
    """cắt lưới theo đường f = 0; trả thêm dấu của từng mặt"""
    new = {}; V, W, F = list(V), list(W), list(f); nT, nU, src, sg = [], [], [], []
    def m(a, b):
        k = (min(a, b), max(a, b)); s = np.clip(F[k[0]] / (F[k[0]] - F[k[1]]), .06, .94)
        if k not in new: new[k] = len(V); V.append(V[k[0]] * (1 - s) + V[k[1]] * s); W.append(W[k[0]] * (1 - s) + W[k[1]] * s); F.append(0)
        return new[k], (s if a == k[0] else 1 - s)
    for i, (t, u) in enumerate(zip(T, U)):
        s = [F[k] > 0 for k in t]
        if all(s) or not any(s): nT.append(t); nU.append(u); src.append(i); sg.append(s[0]); continue
        j = next(j for j in range(3) if s[j] != s[j - 1] and s[j] != s[(j + 1) % 3]); a, b, c = t[j], t[(j + 1) % 3], t[(j + 2) % 3]; ua, ub, uc = u[j], u[(j + 1) % 3], u[(j + 2) % 3]; (x, p), (y, q) = m(a, b), m(a, c); ux, uy = ua * (1 - p) + ub * p, ua * (1 - q) + uc * q
        nT += [(a, x, y), (x, b, c), (x, c, y)]; nU += [(ua, ux, uy), (ux, ub, uc), (ux, uc, uy)]; src += [i] * 3; sg += [s[j], not s[j], not s[j]]
    return np.array(V), np.array(nT), np.array(nU), np.array(W), np.array(src), np.array(sg)
def normals(V, T): n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); o = np.zeros_like(V); [np.add.at(o, T[:, k], n) for k in range(3)]; return o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-12)
def shade_ao(V, T, N, r=.16, k=40):
    """phần trời nhìn thấy trong 16 cm, mỗi đỉnh 40 tia"""
    t = BVHTree.FromPolygons(V.tolist(), T.tolist()); i = np.arange(k) + .5; z = 1 - i / k; a = i * 2.399963; D = np.stack([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z], 1); o = np.ones(len(V))
    for j, (p, n) in enumerate(zip(V, N)):
        if not n.any(): continue
        u = np.cross(n, [0, 0, 1.] if abs(n[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); q = np.cross(n, u); d = D[:, :1] * u + D[:, 1:2] * q + D[:, 2:] * n; s = 0
        for x in d: h = t.ray_cast(p + n * .004, x, r); s += 1 if h[0] is None else (h[3] / r) ** .7
        o[j] = s / k
    return o
def seen(V, T, N, k=26):
    """mặt nào có ít nhất một tia thoát ra ngoài; nới thêm hai vòng để cổ áo, gấu tay hở ra khi cử động vẫn kín"""
    t = BVHTree.FromPolygons(V.tolist(), T.tolist()); c = V[T].mean(1); i = np.arange(k) + .5; z = 1 - 1.55 * i / k; a = i * 2.399963; q = np.sqrt(np.maximum(1 - z * z, 0)); D = np.stack([q * np.cos(a), q * np.sin(a), z], 1); n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); o = np.zeros(len(T), bool)
    for j in range(len(T)):
        for d in D:
            e = d if d @ n[j] > .05 else None
            if e is not None and t.ray_cast(c[j] + n[j] * .001, e, .9)[0] is None: o[j] = True; break
    for _ in range(2): v = np.zeros(len(V), bool); v[T[o].ravel()] = True; o = v[T].any(1)
    return o
def brow(V, T, U, im, face, sg, s):
    """đường giữa chân mày trên ảnh gốc: năm điểm từ trong ra ngoài"""
    e = face['LEye2' if sg > 0 else 'REye2']; r = np.random.default_rng(3); b = r.dirichlet([1, 1, 1], 24); P = (b @ V[T]).reshape(-1, 3); q = (b @ U).reshape(-1, 2); L = lin(pick(im, q)) @ [.2126, .7152, .0722]; out = []; ok = (P[:, 1] < e[1] + .01) & (P[:, 2] > e[2] + .012 * s) & (P[:, 2] < e[2] + .034 * s)
    for x in np.linspace(.013, .047, 6) * s:
        k = ok & (np.abs(P[:, 0] * sg - x) < .003 * s)
        if k.sum() < 8: out.append([x * sg, e[1], e[2] + .021 * s]); continue
        w = np.clip(np.quantile(L[k], .6) - L[k], 0, None) ** 2 + 1e-9; out.append((P[k] * w[:, None]).sum(0) / w.sum())
    o = np.array(out); f = np.polyfit(o[:, 0] * sg, o[:, 2], 2); t = np.linspace(0, 1, 6); o[:, 2] = np.polyval(f, o[:, 0] * sg).mean() + s * (.0012 + .0034 * np.sin(np.pi * np.clip(t * .92 + .12, 0, 1)) - .0022 * t ** 2 - .0012); return o
def locks(P, e, s, L):
    """lọn tóc: rãnh chạy từ chân tóc về một điểm (xoáy, chỗ buộc). L = (lùi sau mắt, cao hơn mắt, số lọn); trả -1 ở rãnh tới 1 ở sống"""
    if not L: return np.zeros(len(P))
    c = np.array([0, e[1] + .095 * s, e[2] + .02 * s]); pole = np.array([L[3] if len(L) > 3 else 0, e[1] + L[0], e[2] + L[1]]) - c; a = pole / np.linalg.norm(pole); u = np.cross(a, [1., 0, 0]); u /= np.linalg.norm(u); w = np.cross(a, u); q = P - c; t = np.arctan2(q @ u, q @ w); r = np.hypot(q @ u, q @ w) / np.maximum(np.linalg.norm(q, axis=1), 1e-6); n = L[2]; g = 1 - 2 * np.abs(np.sin(t * n / 2 + .5 * np.sin(t * 3 + 1))) ** .62; return -g * np.clip(r * 1.6 - .25, 0, 1)
def bob(cards, V, T, zone, M, face, c, im, W):
    CV, CT, CU, src = cards; e = (face['LEye2'] + face['REye2']) / 2; a = np.asarray(Image.open(glob.glob(f'{R}/{src}/*opacity_color.tga')[0]).convert('RGBA').resize((1024, 1024)), float) / 255; b = np.random.default_rng(1).dirichlet([1, 1, 1], 16); al = pick(a, b @ CU)[..., 3].mean(1); mid = CV[CT].mean(1); ok = (al > .45) & ~((np.abs(mid[:, 2] - e[2]) < .025) & (mid[:, 1] < e[1] + .02) & (np.abs(mid[:, 0]) < .055)); CT = CT[ok]; N = normals(CV, CT); SC = T[(zone == 2)]; SN = normals(V, SC); vs, ts = [], []
    for P, Q, n, up, dn in ((CV, CT, N, .0045, .0045), (V, SC, SN, .001, .012)):
        k = np.unique(Q); idx = np.full(len(P), -1); idx[k] = np.arange(len(k)); q = idx[Q]; o = sum(len(v) for v in vs); m = len(k); vs += [P[k] + n[k] * up, P[k] - n[k] * dn]; he = {(int(t[i]), int(t[(i + 1) % 3])) for t in q for i in range(3)}; side = [(b_, a_, a_ + m) for a_, b_ in he if (b_, a_) not in he] + [(b_, a_ + m, b_ + m) for a_, b_ in he if (b_, a_) not in he]; ts += [q + o, q[:, ::-1] + m + o] + ([np.array(side) + o] if side else [])
    v, t = np.concatenate(vs), np.concatenate(ts); bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('t'); me.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .0052; s = o.modifiers.new('s', 'SMOOTH'); s.iterations = c.get('bobsmooth', 5); s.factor = .5; g = bpy.context.evaluated_depsgraph_get(); q = o.evaluated_get(g).to_mesh(); q.calc_loop_triangles(); hv = np.array([x.co[:] for x in q.vertices]); ht = np.array([x.vertices[:] for x in q.loop_triangles]); tr = BVHTree.FromPolygons(CV.tolist(), CT.tolist()); L = lin(a[..., :3]) @ [.2126, .7152, .0722]; sh = np.ones(len(hv)); mean = np.median(L[a[..., 3] > .6])
    for i, x in enumerate(hv):
        h = tr.find_nearest(x)
        if h[0] is not None and h[3] < .02: tt = CT[h[2]]; w = np.linalg.lstsq(np.r_[CV[tt].T, np.ones((1, 3))], np.r_[np.array(h[0]), 1], rcond=None)[0]; u = w @ CU[h[2]]; px = int((u[0] % 1) * 1023), int((1 - u[1] % 1) * 1023); sh[i] = np.clip((L[max(px[1] - 6, 0):px[1] + 7, max(px[0] - 6, 0):px[0] + 7].mean() / mean) ** .5, .6, 1.35)
    return hv, ht, np.repeat(sh[ht][..., None], 3, 2)
def build(name):
    c = WHO[name]; n = c['src']; Vs, Ts, Us, Ms, Ws, Zs, ims, off, raw = [], [], [], [], [], [], {}, 0, None
    for pi, (src, zones) in enumerate(c.get('parts') or [(n, c['zones'])]):
        d = np.load(f'{TMP}/luoi/{src}.npz'); I = islands(d); T, U, M = d['t'], d['uv'], d['mat']; W, B0, fc = skeleton(d); V, Bn, fc, scale = morph(d['v'], W, B0, fc, c); W = np.c_[W, np.c_[d['vui'], d['buon']] * scale * c.get('grow', {}).get('head', 1)]; zone = np.full(len(T), -1); eye = np.zeros(len(T), bool); ims.update({pi * 2 + k: tex(src, q, 3) for k, q in ((B, 'body'), (H, 'head'))})
        for q in np.unique(I):
            s = I == q; u = U[s].reshape(-1, 2); m = M[s][0]; x, y = (u[:, 0].min() + u[:, 0].max()) / 2, 1 - (u[:, 1].min() + u[:, 1].max()) / 2; w = u[:, 0].max() - u[:, 0].min()
            if m == 2: continue
            if m == H and w < .13 and .2 < x < .33 and y > .86: eye |= s; continue
            if m == H and w < .13 and x < .2 and y > .62: continue  # khoang miệng, răng, lưỡi
            z = next((z for a, x0, y0, x1, y1, z in zones if a == m and x0 <= x <= x1 and y0 <= y <= y1), 1 if pi == 0 else None); zone[s] = -1 if z is None else z
        if pi == 0:
            face, hm = fc, H; ball = V[np.unique(T[eye])]; fit = [np.linalg.lstsq(np.c_[2 * b, np.ones(len(b))], (b * b).sum(1), rcond=None)[0] for b in (ball[ball[:, 0] > 0], ball[ball[:, 0] < 0])]
            face['LEye2'], face['REye2'] = [q[:3] for q in fit]; face['eyeR'] = float(np.mean([np.sqrt(q[3] + q[:3] @ q[:3]) for q in fit])); raw = dict(V=V, T=T, U=U, M=M, W=W, keep=(zone >= 0) | eye | (M == 2), zone=np.where(M == 2, 2, np.where(eye, 0, zone))); cards = (V, T[M == 2], U[M == 2], src)
        ok = zone >= 0; Vs.append(V); Ts.append(T[ok] + off); Us.append(U[ok]); Ms.append(M[ok] + pi * 2); Ws.append(W); Zs.append(zone[ok]); off += len(V)
    V, T, U, M, W, zone = [np.concatenate(x) for x in (Vs, Ts, Us, Ms, Ws, Zs)]
    if 'pre' in c: V, zone = c['pre'](V, T, W, zone, M, Bn, scale)
    V, T, U, W, src = split(V, T, U, W, (M == H) | np.isin(zone, [3, 4, 6])); M, zone = M[src], zone[src]
    if 'slit' in c:  # cắt lưới theo đường may: hàm trả giá trị dương ở phía vùng mới
        for fn, z0, z1 in c['slit']: m0 = np.isin(np.arange(len(V)), T[zone == z0]); f = np.where(m0, fn(V, Bn, scale), -1.); V, T, U, W, src, sg = cut(V, T, U, W, f); zone, M = zone[src], M[src]; zone = np.where((zone == z0) & sg & (f.shape[0] > 0), z1, zone)
    # chân tóc: so màu ảnh với màu da mặt và màu tóc sau gáy, làm mượt rồi cắt lưới theo đường đó
    im = {**ims, H: tex(c['parts'][0][0] if 'parts' in c else n, 'head', 2)}; n0 = c['parts'][0][0] if 'parts' in c else n; hd = (M == H) & (zone == 1); vu = np.zeros((len(V), 2)); vu[T[hd].ravel()] = U[hd].reshape(-1, 2); on = np.zeros(len(V), bool); on[T[hd].ravel()] = True; col = np.sqrt(pick(im[H], vu)); e = (face['LEye'] + face['REye']) / 2
    back = on & (V[:, 1] > e[1] + .13) & (V[:, 2] > e[2] - .01) & (V[:, 2] < e[2] + .06); skin = on & (V[:, 1] < e[1] + .02) & (V[:, 2] < e[2] - .015) & (V[:, 2] > e[2] - .06); ch, cs = np.median(col[back], 0), np.median(col[skin], 0); f = np.linalg.norm(col - cs, axis=1) - np.linalg.norm(col - ch, axis=1); f = f / np.linalg.norm(ch - cs) + c.get('line', .1)
    f[(V[:, 1] < e[1] + .045) & (V[:, 2] < e[2] + .028)] = -.6; f[V[:, 2] < e[2] - .115 * scale] = -.6; f[~on] = -1; hs_ = c.get('grow', {}).get('head', 1) * scale; f = np.where(on & (V[:, 1] > e[1] + .06 * hs_) & (V[:, 2] > e[2] + .075 * hs_) & (not c.get('bald')), np.maximum(f, .5), f); f = np.where(on & (V[:, 1] > e[1] + .105 * hs_) & (V[:, 2] > e[2] - .035 * hs_) & (not c.get('bald')), np.maximum(f, .5), f); ring = rings(T[hd], len(V)); g = f[:, None]
    ear = on & (np.abs(V[:, 0]) > .068 * scale * c.get('grow', {}).get('head', 1)) & (V[:, 2] < e[2] + .012) & (V[:, 1] < e[1] + .125); g[ear] = -.5
    kd = KDTree(int(on.sum())); ids = np.flatnonzero(on); [kd.insert(V[i], int(i)) for i in ids]; kd.balance(); mir = np.array([kd.find((-V[i, 0], V[i, 1], V[i, 2]))[1] for i in ids]); g[ids] = (g[ids] + g[mir]) / 2 if c.get('even', True) else g[ids]
    for _ in range(3): g = np.where(on[:, None], g * .5 + ring(g) * .5, g)
    V, T, U, W, src, sg = cut(V, T, U, W, np.where(on, g[:, 0], -1.)); zs = zone[src]; M = M[src]; zone = np.where((zs == 1) & (M == H) & sg, 2, zs)
    lab = np.arange(len(V)); h0 = np.flatnonzero((zone == 2) & (M == H) & (zs == 1))
    for _ in range(80):
        m = lab[T[h0]].min(1); l2 = lab.copy(); np.minimum.at(l2, T[h0].ravel(), np.repeat(m, 3))
        if (l2 == lab).all(): break
        lab = l2
    k, n_ = np.unique(lab[T[h0][:, 0]], return_counts=True); small = np.isin(lab[T[h0][:, 0]], k[n_ < 60]); zone[h0[small]] = 1
    hs = (M == H) & (zone == 1); face['LBrow'], face['RBrow'] = [brow(V, T[hs], U[hs], tex(n0, 'head', 1), face, k, scale * c.get('grow', {}).get('head', 1)) for k in (1, -1)]
    # màu: vùng quần áo lấy bóng nếp vải từ ảnh (mịn, hạ độ gắt); da giữ cả sắc môi, má
    C = np.stack([pick(im[k], U) for k in sorted(im)])[np.searchsorted(sorted(im), M), np.arange(len(T))]; C = lin(C); A = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); L = C @ [.2126, .7152, .0722]
    for z in np.unique(zone):
        s = zone == z; w = A[s][:, None] * np.ones(3)
        if z == 1: C[s] = tone(C[s] / np.median(C[s & (M == H)].reshape(-1, 3), 0), (np.abs(V[T[s]][..., 0]) < .032 * scale) & (np.abs(V[T[s]][..., 2] - (face['LMouthCorner'][2] + face['MUpperLip'][2]) / 2) < .013 * scale) & (V[T[s]][..., 1] < face['LMouthCorner'][1] + .012)) if (s & (M == H)).any() else 1
        else: mean = np.exp((np.log(L[s] + .004) * w).sum() / w.sum()); C[s] = np.clip(((L[s] + .004) / mean) ** c.get('fold', .5), .62, 1.3)[..., None]
    # tay chân trần ở ảnh thân có tông hơi khác ảnh mặt: kéo về cùng mức
    for q in np.unique(M):
        s = (zone == 1) & (M == q)
        if q != H and s.any(): C[s] = C[s] / np.median(C[s].reshape(-1, 3), 0)
    for fn, z0, k in [(lambda V, Bn, s: .026 * s - V[:, 2], 5, .55)] + c.get('tone', []):
        m0 = np.isin(np.arange(len(V)), T[zone == z0]); V, T, U, W, q, sg = cut(V, T, U, W, np.where(m0, fn(V, Bn, scale), -1.)); C, M, zone = C[q], M[q], zone[q]; C[sg & (zone == z0)] *= k
    # tóc: tách khỏi da, đẩy ra theo khoảng cách tới chân tóc, mép có bề dày
    hair = (zone == 2) & (M == H); scalp = hair & (np.isin(T, np.unique(T[(zone == 1) & (M == H)])).any(1) | True); N = normals(V, T); hv = np.unique(T[scalp]); edge = np.intersect1d(hv, np.unique(T[zone == 1])); big = len(edge) > 0
    if big:
        P = V[hv]; q = V[edge]; dist = np.min(np.linalg.norm(P[:, None] - q[None], axis=2), 1) if len(P) * len(q) < 4e7 else np.concatenate([np.min(np.linalg.norm(p[:, None] - q[None], axis=2), 1) for p in np.array_split(P, 20)]); k = np.clip(dist / .03, 0, 1); k = k * k * (3 - 2 * k); out = .0022 + (c['hair'] - .0022) * k; gro = locks(P, e, hs_, c.get('lock')); out = out * (1 + .4 * gro * k); big_g = np.zeros(len(V) + len(hv)); big_g[len(V):] = gro; base = len(V); idx = np.full(len(V), -1); idx[hv] = base + np.arange(len(hv)); bone = W[hv]
        V = np.concatenate([V, P + N[hv] * out[:, None]]); W = np.concatenate([W, bone]); rim = []
        he = {}
        for t in T[scalp]:
            for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): he[(a, b)] = 1
        sk = {(a, b) for t in T[(zone == 1) & (M == H)] for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))}
        for a, b in he:
            if (b, a) in sk: rim += [(a, b, idx[b]), (a, idx[b], idx[a])]
        T[scalp] = idx[T[scalp]]; C[scalp] = C[scalp] * (1 + .34 * big_g[T[scalp]] - .06)[..., None] if c.get('lock') else C[scalp]; rim = np.array(rim); T = np.concatenate([T, rim]); zone = np.concatenate([zone, np.full(len(rim), 2)]); M = np.concatenate([M, np.full(len(rim), H)]); U = np.concatenate([U, np.zeros((len(rim), 3, 2))]); C = np.concatenate([C, np.full((len(rim), 3, 3), .8)])
    if c.get('bob'):
        hv, ht, hc = bob(cards, V, T, zone, M, face, c, ims[H], W); keep = ~((zone == 2) & (M == H)); T, C, zone = T[keep], C[keep], zone[keep]; T = np.concatenate([T, ht + len(V)]); V = np.concatenate([V, hv]); C = np.concatenate([C, hc]); zone = np.concatenate([zone, np.full(len(ht), 2)]); one = np.zeros((len(hv), 29)); one[:, 4] = 1; W = np.concatenate([W, one])
    N = normals(V, T); o = seen(V, T, N); T, C, zone = T[o], C[o], zone[o]; ao = shade_ao(V, T, N); ao = np.clip(.5 + .62 * ao, 0, 1.06)
    save(name, V, T, C, zone, W, Bn, face, scale, ao, raw, n0); print(name, 'mặt', len(T), 'vùng', {int(z): int((zone == z).sum()) for z in np.unique(zone)}, 'cao %.3f' % V[:, 2].max(), 'mắt', np.round(face['LEye2'], 3), 'r %.4f' % face['eyeR'])
yup = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)
def two(W):
    """hai xương nặng nhất"""
    W = W[:, :23]; o = np.argsort(-W, 1)[:, :2]; a = np.take_along_axis(W, o, 1); return o, a[:, 0] / np.maximum(a.sum(1), 1e-9)
def save(name, V, T, C, zone, W, Bn, face, scale, ao, raw, src):
    b, w = two(W); ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, C, zone = T[ok], C[ok], zone[ok]; k = raw['keep']; rb, rw = two(raw['W']); parts = dict(v=yup(V).astype('<f4'), t=T.astype('<u4'), c=C.astype('<f4'), z=zone.astype('<u4'), b=b.astype('<u4'), w=w.astype('<f4'), ao=ao.astype('<f4'), e=np.c_[yup(W[:, 23:26]), yup(W[:, 26:29])].astype('<f4'), re=np.c_[yup(raw['W'][:, 23:26]), yup(raw['W'][:, 26:29])].astype('<f4'), rv=yup(raw['V']).astype('<f4'), rt=raw['T'][k].astype('<u4'), ru=raw['U'][k].astype('<f4'), rm=raw['M'][k].astype('<u4'), rz=raw['zone'][k].astype('<u4'), rb=rb.astype('<u4'), rw=rw.astype('<f4')); off, meta = 0, {}
    with open(f'{TMP}/cao/{name}.bin', 'wb') as f:
        for q, a in parts.items(): meta[q] = [off, a.size, a.dtype.str[1:]]; f.write(a.tobytes()); off += a.nbytes
    json.dump(dict(parts=meta, src=src, fam=WHO[name]['fam'], scale=scale, head=WHO[name].get('grow', {}).get('head', 1) if WHO[name]['fam'] != 'child' else 1, face={q: (yup(np.array(p)).tolist() if np.ndim(p) else p) for q, p in face.items()}, joints={q: yup(Bn[i, :3, 3]).tolist() for i, q in enumerate(BONES)}), open(f'{TMP}/cao/{name}.json', 'w')); np.savez(f'{TMP}/cao/{name}-xuong.npz', B=Bn)
if __name__ == '__main__': [build(n) for n in (sys.argv[1:] or WHO)]
