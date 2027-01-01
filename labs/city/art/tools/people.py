"""Người: khung xương và hoạt hình của Kenney Mini Characters (CC0), đổi màu theo ô bảng màu, đội mũ, mặc váy, đeo kính dựng thêm.
person(era, role, age, seed, clip, t) -> lưới, chân ở z = 0, mặt nhìn -y. Người lớn cao 1,5 m."""
import glob, math, random
import numpy as np
from geom import B, hue
from gltf import Gltf
from stage import A, M, join, lin

_G = {}
MALE, FEMALE = 'aefdbg', 'bdefc'
SKIN = [0xf6d3b3, 0xeab893, 0xd09468, 0xa9693f, 0x7a4a30]
HAIR = [0x2b2430, 0x5a3a28, 0x8a5a34, 0xd8a24a, 0xb5502f, 0x3b3f55]
GREY = 0xd9d6d2
HD, PV, TALL = .86, np.array([0, .343, 0]), 1.5  # đầu thu nhỏ quanh cổ; người lớn cao 1,5 m để lọt cửa 2,1 m và ngồi vừa ghế
C_ = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)


def rig(name):
    if name not in _G:
        g = Gltf(glob.glob(f'{A}/raw/kenney/mini-characters/**/{name}.glb', recursive=True)[0]); g.bind = g.pose(); g.nm = {n.get('name'): i for i, n in enumerate(g.j['nodes'])}; P = []
        for i, n in enumerate(g.j['nodes']):
            if 'mesh' not in n: continue
            for p in g.j['meshes'][n['mesh']]['primitives']:
                a = p['attributes']; v = g.acc(a['POSITION']).astype(float); t = g.acc(p['indices'])[:, 0].astype(int).reshape(-1, 3); uv = g.acc(a['TEXCOORD_0'])[t].mean(1); sk = g.j['skins'][n['skin']]
                P.append(dict(part=n['name'][:4], v=np.c_[v, np.ones(len(v))], t=t, c=g.colors(p, t), slot=np.floor(uv * [16, 4]).astype(int) @ [1, 100], z=v[t].mean(1)[:, 1], J=g.acc(a['JOINTS_0']).astype(int), W=g.acc(a['WEIGHTS_0']).astype(float), joints=sk['joints'], ib=g.acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)))
        _G[name] = (g, P)
    return _G[name]


def shade(c, mask, new):
    if mask.any():
        l = c[mask] @ [0.2126, 0.7152, 0.0722]; k = np.clip(l / max(l.mean(), 1e-4), .72, 1.25); c[mask] = np.clip(lin(new) * k[..., None], 0, 1)


def person(era='modern', role='', age=30, seed=0, clip='walk', t=.3, base=None, top=None, low=None):
    r = random.Random(seed * 7 + 3); fem = r.random() < .5; name = base or f"character-{'female' if fem else 'male'}-{r.choice(FEMALE if fem else MALE)}"
    g, P = rig(name); W = g.pose(clip, t); out = []; keep = name.split('-')[-1] in ('knight', 'worker', 'robot', 'soldier')
    E = dict(medieval=([0x9a5b3c, 0x5f7f4f, 0x3f6f8a, 0xb98a3f, 0x8a3f3f, 0x7a6a8a, 0xc9a06a], [0x5a4636, 0x6f5a44, 0x4a4a52]), modern=([0xe2503f, 0x2f9e8f, 0xf0b040, 0x3f7fd0, 0xf6f0e4, 0xc9518a, 0x5aa04a, 0x4a4f66], [0x35507a, 0x4a4f5c, 0xc9b48a, 0x6a4a3a]), future=([0xf4f4fa, 0xdfe3f2, 0x35c8c0, 0x8a6be0, 0xff8a6b, 0x8fd46a], [0xe6e9f5, 0x5a6590, 0x3f8fa0]))[era]
    U = dict(hospital=(0xf6fbf9, 0x17a98f), police=(0x2f62d6, 0x26345e), fire=(0xdd3b2c, 0x3a3f4c), priest=(0xf7f0dc, 0xf7f0dc), mayor=(0x8757c7, 0x3a3f4c), worker=(0xf08030, 0x4a5f86), teacher=(0xf5c32c, 0x4a4f5c), chef=(0xffffff, 0x4a4f5c), bride=(0xffffff, 0xffffff), groom=(0x2c3040, 0x2c3040)).get(role, (None, None))
    top = top or U[0] or r.choice(E[0]); low = low or U[1] or r.choice(E[1]); skin = r.choice(SKIN); hair = GREY if age > 62 else r.choice(HAIR); shoe = r.choice([0x3a3036, 0x6a4632, 0xe9e6e0] if era == 'modern' else [0x4a3428] if era == 'medieval' else [0xf4f4fa, 0x5a6590])
    for p in P:
        c = p['c'].copy(); s, z = p['slot'], p['z']; tri = p['t']
        if era != 'modern' and p['part'] == 'head' and name[-6:] in ('male-a', 'male-e') and 'female' not in name:  # bỏ kính
            ok = ~np.isin(s, (305, 315)); c, s, z, tri = c[ok], s[ok], z[ok], tri[ok]
        if not keep:
            ids, n = np.unique(s, return_counts=True); sk = getattr(g, 'skin', None)
            if p['part'] == 'head': sk = ids[np.argmin(abs(n - 124))]; g.skin = sk
            else: sk = [q['slot'] for q in P if q['part'] == 'head'][0]; i2, n2 = np.unique(sk, return_counts=True); sk = i2[np.argmin(abs(n2 - 124))]
            skm = s == sk
            if p['part'] == 'head':
                o = [(k, i) for i, k in zip(ids, n) if i != sk]; hs = max(o)[1] if o else -1; shade(c, skm, skin); shade(c, (s == hs), hair)
            else: skm |= (s % 100 <= 7) & (s >= 200) & (s < 300) & (z > .17) & (z < .35) & (n[np.searchsorted(ids, s)] < 70); shade(c, skm, skin); shade(c, ~skm & (z >= .195), top); shade(c, ~skm & (z < .195) & (z >= .07), low); shade(c, ~skm & (z < .07), shoe)
        J = np.stack([W[j] @ p['ib'][k] for k, j in enumerate(p['joints'])]); w = p['W'] / p['W'].sum(1, keepdims=True); pv = p['v'].copy()
        if p['part'] == 'head': pv[:, :3] = PV + (pv[:, :3] - PV) * HD
        v = np.einsum('nk,nkij,nj->ni', w, J[p['J']], pv)[:, :3]; out.append(M(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1), tri, c))
    def att(bone, b):
        i = g.nm[bone]; S = C_ @ W[i] @ np.linalg.inv(g.bind[i]) @ np.linalg.inv(C_); m = b.mesh(); m.v = (np.c_[m.v, np.ones(len(m.v))] @ S.T)[:, :3]; out.append(m)
    h, bd = B(seed), B(seed + 1); hx = 0.0
    if not keep:
        if era == 'medieval':
            long = fem or role in ('priest', 'mayor', 'hospital') or r.random() < .25
            if long and clip not in ('sit', 'die'): bd.lathe([(.205, .04), (.18, .11), (.135, .2), (.115, .26)][::1], 12, [hue(low if fem and role == '' else top, .92), hue(low if fem and role == '' else top, 1), hue(top, 1.02)], (0, .0), top=False, sy=1.0)
            else: bd.lathe([(.16, .125), (.135, .19), (.118, .235)], 12, hue(top, .95), (0, 0), top=False, sy=.85)
            bd.lathe([(.134, .205), (.13, .232)], 12, 0x5a3b2d, (0, 0), top=False, sy=.95)
            q = role or r.choice(['hood', 'straw', 'coif', 'none', 'none', 'cap'])
            if q in ('hood', 'hospital'): c = 0xf3efe4 if role else hue(top, .8); h.blob(0, .085, .53, .2, c, (1.02, .88, 1.05), 0, 2, grad=(.8, 1.08)); h.lathe([(.17, .33), (.13, .4)], 12, c, (0, .03), top=False)
            if q == 'straw': h.lathe([(.27, .575), (.275, .59), (.15, .605), (.135, .69), (.09, .715)], 14, [0xd9b45a, 0xe6c56c, 0xd9b45a, 0xe6c56c])
            if q == 'coif': h.lathe([(.185, .53), (.19, .6), (.15, .68), (.05, .72)], 12, 0xf3efe4, (0, .02))
            if q == 'cap': h.lathe([(.195, .585), (.21, .63), (.17, .69), (.06, .71)], 12, r.choice([0x8a3f3f, 0x3f6f8a, 0x5f7f4f]), (0, .01))
            if q == 'police': h.lathe([(.23, .575), (.19, .6), (.175, .67), (.06, .76)], 12, 0xaab0bb); 
            if q == 'fire': h.lathe([(.21, .57), (.2, .64), (.05, .74)], 12, 0xdd3b2c)
            if q == 'mayor': h.lathe([(.18, .62), (.19, .72)], 12, 0xf6c445, top=False); 
            if q == 'chef' or (not role and r.random() < .3): bd.box(-.085, .085, -.2, -.17, .07, .2, 0xf3efe4, .008); bd.box(-.06, .06, -.15, -.1, .2, .3, 0xf3efe4, .008)
        if era == 'modern':
            if role == 'police': h.lathe([(.185, .6), (.2, .65), (.215, .68), (.2, .7)], 12, 0x26345e); h.box(-.12, .12, -.26, -.14, .595, .612, 0x1c2030, .005)
            elif role == 'fire': h.lathe([(.245, .585), (.2, .6), (.185, .68), (.08, .76)], 12, 0xdd3b2c, (0, .02)); h.box(-.05, .05, -.2, -.16, .62, .72, 0xf6c445, .01)
            elif role == 'hospital': h.lathe([(.185, .62), (.185, .7)], 12, 0xffffff); h.box(-.012, .012, -.2, -.18, .635, .69, 0x17a98f, 0); h.box(-.03, .03, -.2, -.18, .652, .674, 0x17a98f, 0); bd.box(-.05, .05, -.105, -.09, .24, .31, 0x17a98f, .004)
            elif role == 'chef': h.lathe([(.17, .62), (.17, .7), (.22, .74), (.2, .82), (.08, .85)], 12, 0xffffff)
            elif role == 'bride': h.lathe([(.27, .3), (.21, .55), (.12, .7)], 12, 0xffffff, (0, .07), top=True); bd.lathe([(.22, .02), (.16, .12), (.1, .24)], 14, 0xffffff, top=False)
            elif not role and r.random() < .22: c = r.choice(E[0]); h.lathe([(.19, .59), (.185, .65), (.1, .71)], 12, c, (0, .01)); h.box(-.1, .1, -.29, -.14, .588, .605, hue(c, .8), .005)
            elif not role and r.random() < .3 and age > 14: bd.box(-.075, .075, .07, .15, .2, .35, r.choice(E[0]), .02)
        if era == 'future':
            c = {None: r.choice(ACCF)}.get(U[1], U[1] if role != 'police' else 0x4a86ff); bd.lathe([(.125, .335), (.135, .35), (.125, .366)], 14, 0xffffff, (0, 0), top=False, sy=.9); bd.lathe([(.132, .215), (.132, .236)], 14, c, (0, 0), .9, False, sy=.9); bd.box(-.03, .03, -.12, -.095, .255, .3, c, .005, .9)
            if fem and clip != 'sit' and r.random() < .5: bd.lathe([(.15, .11), (.112, .2)], 14, hue(top, .97), top=False, sy=.88)
            if r.random() < .35 or role: h.lathe([(.185, .475), (.19, .5), (.19, .53), (.183, .55)], 18, [c, 0x9ff5ff, c], (0, -.012), .5, False)
            if role in ('hospital', 'police', 'fire', 'worker'): h.lathe([(.2, .57), (.205, .62), (.15, .7), (.04, .73)], 14, [c, 0xffffff, 0xffffff], (0, .01))
    for v in h.v: v[:, :2] *= 1.24  # đầu của bộ này rộng hơn vai
    for v in h.v: v[:] = [0, 0, PV[1]] + (v - [0, 0, PV[1]]) * HD
    if h.v: att('head', h)
    if bd.v: att('torso', bd)
    m = join(out); k = TALL / (.343 + .327 * HD)
    if age < 3: k *= .42
    elif age < 18: k *= .56 + .44 * (age - 3) / 15
    m.v *= [k * r.uniform(.96, 1.04), k, k * r.uniform(.96, 1.05)]
    return m


ACCF = [0x35c8c0, 0x8a6be0, 0xff8a6b, 0x8fd46a, 0xf2b93f]
