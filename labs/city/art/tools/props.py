"""Đồ đường phố, cây, xe, nội thất cho ba thời kỳ. Mỗi hàm trả một lưới, gốc ở giữa chân, mặt trước -y."""
import math, random
from pathlib import Path
import numpy as np
from bld import ACC, CIV, GOLD, INK, LUX, ST, ST2, WHITE, MT, MT2, FG, SH, SH2, TR, emblem, sides, dome
from geom import B, hue, ring
from stage import A, M, join, lin, model

PI = math.pi
LEAF = dict(medieval=[0x6f9a3f, 0x86a844, 0x5a8a45, 0xb7a53f, 0xd08a3f], modern=[0x5fa049, 0x78b352, 0x4b8f52, 0x93bd58], future=[0x4fc09a, 0x7ad3a0, 0xf29ac0, 0xc79af0, 0x9be07a])


def tree(era, seed, street=False):
    b = B(seed); r = b.r; c = r.choice(LEAF[era][:4 if era != 'medieval' or seed % 5 else 5]); bark = 0x7a5a42 if era != 'future' else 0xd9d3e6
    if era == 'medieval' and seed % 4 == 0:  # thông
        b.cyl(0, 0, 0, 1.2, .2, bark, 7, .15); h = r.uniform(4.6, 6.2)
        for i in range(4): z = .9 + i * h * .2; R = 1.55 * (1 - i * .21); b.lathe([(R, z), (R * .92, z + .12), (.08, z + h * .34)], 9, [hue(0x3f7a4c, .8), hue(0x4c8a55, 1 + .06 * i)], (r.uniform(-.05, .05), r.uniform(-.05, .05)))
        return b.mesh()
    if era == 'future' and seed % 3 == 0:  # tán tròn xếp tầng
        b.cyl(0, 0, 0, 3.6, .16, bark, 8, .09); [b.lathe([(.3, z), (R, z + .22), (R * .95, z + .5), (.1, z + .72)], 14, [hue(c, .7), hue(c, 1), hue(c, 1.15)]) for z, R in ((1.7, 1.5), (2.7, 1.15), (3.5, .7))]; return b.mesh()
    H = r.uniform(1.5, 2.0) if not street else 2.1; b.lathe([(.26, 0), (.17, .35), (.13, H + .5)], 7, bark, (0, 0), top=False); [b.on(a, 0, 0, H * .85).box(-.05, .05, 0, .8, 0, .1, bark, .02, rot=('x', .7)) for a in (0.4, 2.6, 4.4)]
    b.blob(0, 0, H + 1.05, 1.32, c, (1, 1, .86), .1, 1)
    for i in range(5): a = i * 2 * PI / 5 + r.random(); R = r.uniform(.65, .95); b.blob(math.cos(a) * .92, math.sin(a) * .92, H + r.uniform(.5, 1.4), R, hue(c, r.uniform(.9, 1.12)), (1, 1, .85), .1, 1)
    b.blob(.15, -.1, H + 2.05, .82, hue(c, 1.12), (1, 1, .8), .1, 1); return b.mesh()


def bush(era, seed):
    b = B(seed); r = b.r; c = r.choice(LEAF[era][:3]); f = r.choice([0xf6d24a, 0xf08fb0, 0xffffff, 0xe8566a])
    for i in range(3): x, y, R = r.uniform(-.5, .5), r.uniform(-.4, .4), r.uniform(.4, .62); b.blob(x, y, R * .6, R, hue(c, r.uniform(.9, 1.1)), (1, 1, .8), .12, 1); [b.blob(x + math.cos(a) * R * .75, y + math.sin(a) * R * .75, R * r.uniform(.7, 1.0), .08, f, sub=0) for a in np.linspace(0, 5.5, 4) if seed % 2]
    return b.mesh()


def lamp(era, on=0):
    b = B(1)
    if era == 'medieval': b.box(-.09, .09, -.09, .09, 0, 2.9, MT2, .02); b.box(-.05, .05, -.75, .05, 2.65, 2.77, MT2, .01); b.beam((0, 2.1), (0, 2.1001), .01, .01, MT2) if False else None; b.box(-.14, .14, -.78, -.5, 2.05, 2.1, 0x4a4550, .01); b.box(-.11, .11, -.75, -.53, 2.1, 2.42, 0xffd27a, .02, .6 + on); b.lathe([(.22, 2.42), (.04, 2.6)], 4, 0x4a4550, (0, -.64)); b.box(-.2, .2, -.2, .2, 0, .25, ST2, .05)
    elif era == 'modern': b.cyl(0, 0, 0, .3, .16, 0x4a5262, 8); b.cyl(0, 0, .3, 4.6, .075, 0x4a5262, 8, .055, top=False); b.box(-.05, .05, -1.2, .05, 4.52, 4.62, 0x4a5262, .01); b.box(-.17, .17, -1.35, -.65, 4.42, 4.58, 0x4a5262, .04); b.box(-.13, .13, -1.3, -.7, 4.39, 4.43, 0xfff2c4, 0, .8 + on)
    else: b.lathe([(.24, 0), (.12, .5), (.07, 3.4)], 10, SH); b.lathe([(.62, 3.55), (.7, 3.62), (.62, 3.7)], 18, SH); b.lathe([(.6, 3.52), (.2, 3.5)][::-1], 18, LUX, e=1.2 + on, top=False); b.lathe([(.085, 1.0), (.082, 2.6)], 10, LUX, e=.9, top=False)
    return b.mesh()


def bench(era):
    b = B(2); c = dict(medieval=0x9c6a42, modern=0xb8794a, future=SH)[era]
    if era == 'future': b.loft([ring(1.9, .6, 0, 16, 5), ring(2.0, .68, .42, 16, 5)], SH); b.loft([ring(2.02, .7, .2, 16, 5), ring(2.02, .7, .26, 16, 5)], LUX, 1, top=False); return b.mesh()
    [b.box(-.85, .85, -.25 + i * .17, -.11 + i * .17, .42, .48, c, .015) for i in range(3)]; [b.box(-.85, .85, .24, .29, .58 + i * .18, .71 + i * .18, c, .015) for i in range(2 if era == 'modern' else 0)]; [b.box(x - .05, x + .05, -.22, .26, 0, .42, 0x4a5262 if era == 'modern' else MT2, .015) for x in (-.65, .65)]; [b.box(x - .04, x + .04, .24, .3, .4, .95, 0x4a5262, .01) for x in (-.65, .65)] if era == 'modern' else None
    return b.mesh()


def fountain(era):
    b = B(3); c = dict(medieval=ST, modern=0xe6e0d2, future=SH)[era]; b.lathe([(2.7, 0), (2.7, .2), (2.45, .22), (2.4, .65), (2.55, .7), (2.55, .8), (2.15, .8), (2.12, .5)], 20, c, top=False); b.lathe([(2.13, .58), (.01, .6)], 20, 0x5fc3dc, e=.05); b.lathe([(.5, .5), (.28, .8), (.26, 1.5), (1.15, 1.75), (1.2, 1.9), (1.0, 1.9)], 16, c, top=False); b.lathe([(1.0, 1.86), (.01, 1.87)], 16, 0x7fd6ea, e=.1); b.lathe([(.18, 1.8), (.14, 2.4), (.3, 2.6), (.05, 2.75)], 10, c if era != 'future' else LUX, e=0 if era != 'future' else .8)
    for i in range(8): a = i * PI / 4; [b.blob(math.cos(a) * (1.0 + t * .75), math.sin(a) * (1.0 + t * .75), 2.0 + .35 * math.sin(t * PI) - t * 1.3, .1, 0xd8f4fb, sub=0, e=.2) for t in (.15, .4, .65, .9)]
    return b.mesh()


def well(era=None):
    b = B(4); [b.on(i * PI / 6, 0, 0).box(-.3, .3, -1.05, -.75, z * .3, z * .3 + .28, hue(ST, .9 + .08 * ((i + z) % 3)), .04) for i in range(12) for z in range(3)]; b.lathe([(.8, .5), (.01, .51)], 12, 0x3f7f96); [b.box(s * 1.0 - .09, s * 1.0 + .09, -.09, .09, 0, 2.5, MT2, .02) for s in (-1, 1)]; b.box(-1.0, 1.0, -.07, .07, 1.75, 1.9, 0x9c6a42, .03); b.roof(-1.0, 1.0, -.85, .85, 2.35, .8, 0xb8503a, .15, .1, 3, .4); b.cyl(.2, 0, 1.0, 1.35, .17, 0x9c6a42, 9, .21); b.box(.18, .22, -.02, .02, 1.3, 1.8, 0xd9c9a0, 0); return b.mesh()


def stall(era, seed):
    b = B(seed); r = b.r; c = r.choice([0xd84a3f, 0x2f9e8f, 0xf0a030, 0x3f7fd0, 0xa85ac0]); food = [0xe0653f, 0xf0b93f, 0x8cb04a, 0xd84a5a, 0xf08a3a, 0xc98a52]
    if era == 'future': b.loft([ring(2.6, 1.6, 0, 18, 4), ring(2.7, 1.7, .95, 18, 4), ring(2.75, 1.75, 1.02, 18, 4)], [SH, c]); b.cyl(-1.0, .6, 1, 2.6, .06, SH2, 8); b.cyl(1.0, .6, 1, 2.6, .06, SH2, 8); b.loft([ring(3.1, 2.3, 2.6, 18, 3), ring(3.2, 2.4, 2.72, 18, 3), ring(2.0, 1.3, 2.95, 18, 3)], [c, SH]); b.loft([ring(2.72, 1.72, .5, 18, 4), ring(2.72, 1.72, .58, 18, 4)], LUX, 1, top=False)
    else:
        w = 0x9c6a42 if era == 'medieval' else 0xe6e0d2; b.box(-1.25, 1.25, -.75, .35, .72, .85, w, .02); b.box(-1.2, 1.2, -.7, -.62, .1, .72, hue(w, .85), .02); [b.box(sx * 1.22 - .05, sx * 1.22 + .05, y - .05, y + .05, 0, z, MT2 if era == 'medieval' else 0x6d7683, .01) for sx in (-1, 1) for y, z in ((-.78, 2.05), (.75, 2.5))]; n = 7
        for i in range(n): x0, x1 = -1.4 + 2.8 * i / n, -1.4 + 2.8 * (i + 1) / n; k = c if i % 2 == 0 else WHITE; b.box(x0, x1, -1.05, 1.0, 2.24, 2.3, k, 0, rot=('x', .27)); b.box(x0, x1, -1.02, -.98, 1.78, 2.02, k, 0)
        b.box(-1.1, 1.1, .75, 1.3, 0, .5, hue(w, .8), .03)
    for i in range(4):
        x = -.95 + i * .62; col = r.choice(food); b.box(x - .26, x + .26, -.68, -.1, .86 if era != 'future' else 1.02, 1.0 if era != 'future' else 1.14, 0xc99a62, .015); [b.blob(x - .13 + (j % 2) * .26, -.55 + (j // 2) * .17, 1.05 if era != 'future' else 1.2, .11, hue(col, r.uniform(.9, 1.1)), sub=0) for j in range(6)]
    return b.mesh()


def grave(era, seed):
    b = B(seed); c = hue(0xcfcabd if era != 'future' else SH, b.r.uniform(.88, 1.05)); b.box(-.45, .45, -.2, .2, 0, .14, hue(c, .9), .03); h = b.r.uniform(.6, .95)
    if era == 'future': b.lathe([(.16, .14), (.12, h)], 8, c); b.blob(0, 0, h + .15, .14, LUX, jag=0, e=1); return b.mesh()
    b.box(-.32, .32, -.09, .09, .12, h, c, .04); a = np.linspace(0, PI, 7); P = [(-.09, .32 * math.cos(q), h - .02 + .3 * math.sin(q)) for q in a]; b.put([(x, y, z) for y, x, z in P] + [(x, .09, z) for y, x, z in P], [(0, i, i + 1) for i in range(1, 6)] + [(7, 7 + i + 1, 7 + i) for i in range(1, 6)] + [u for i in range(6) for u in ((i, 7 + i, 7 + i + 1), (i, 7 + i + 1, i + 1))], c)
    b.box(-.3, .3, -.75, -.25, 0, .07, 0x7a9a4a, .02) if seed % 2 else [b.blob(x, -.35, .1, .09, k, sub=0) for x, k in ((-.12, 0xe8566a), (.04, 0xf6d24a), (.16, 0xffffff))]; return b.mesh()


def holo():
    b = B(5); b.lathe([(2.6, 0), (2.6, .3), (2.2, .5), (1.4, .7)], 24, SH); b.lathe([(2.35, .44), (2.3, .47)], 24, LUX, e=1.3, top=False)
    for R, z, t in ((1.9, 3.2, .4), (1.5, 3.2, -.5), (1.1, 3.2, 1.2)):
        n = 28; q = b.on(0, 0, 0)
        for i in range(n): a = i * 2 * PI / n; p = np.array([R * math.cos(a), R * math.sin(a) * math.cos(t), z + R * math.sin(a) * math.sin(t)]); q.blob(*p, .11, LUX, jag=0, sub=0, e=1.0)
    b.blob(0, 0, 3.2, .75, 0x6cc7de, jag=0, sub=2, e=.5); return b.mesh()


def cone():
    b = B(6); b.box(-.2, .2, -.2, .2, 0, .05, 0x3a3f4c, .01); b.lathe([(.15, .05), (.11, .22), (.11, .22), (.07, .38), (.07, .38), (.03, .56)], 10, [0xf0702f, 0xf0702f, WHITE, WHITE, 0xf0702f]); return b.mesh()


def traffic():
    b = B(7); b.cyl(0, 0, 0, 3.2, .07, 0x3f4756, 8); b.box(-.17, .17, -.2, .14, 2.3, 3.25, 0x2c3040, .04); [b.blob(0, -.2, z, .1, c, jag=0, sub=1, e=e) for z, c, e in ((3.05, 0xff4a3f, 1.2), (2.78, 0x8a6a30, 0), (2.5, 0x2f7a4a, 0))]; return b.mesh()


# ---------------------------------------------------------------- xe
KCAR = dict(sedan=1.72, taxi=1.72, van=1.72, suv=1.7, hatchback='hatchback-sports', police=1.6, ambulance=1.72, firetruck=2.0, truck=1.75, delivery=1.72)


def car(kind):
    n = KCAR[kind]; k, f = (1.6, n) if isinstance(n, str) else (n, kind); return model(f'car-kit/{f}').at(k=k)


def wheel_(b, x, y, r, c=MT2):
    q = b.on(PI / 2, x, y, r); n = 12; a = np.arange(n) * 2 * PI / n; O = np.stack([r * np.cos(a), np.full(n, -.05), r * np.sin(a)], 1); I = O * [.8, 1, .8]; t = lambda o, s: [u for i in range(n) for u in ((o + i, s + i, s + (i + 1) % n), (o + i, s + (i + 1) % n, o + (i + 1) % n))]
    v = np.concatenate([O, I, O + [0, .1, 0], I + [0, .1, 0]]); T = t(n, 0) + t(2 * n, 3 * n) + t(0, 2 * n) + t(3 * n, n); q.put(v, T + [w[::-1] for w in T], c)
    for i in range(6): an = i * PI / 6; q.box(-r * .85, r * .85, -.03, .03, -.035, .035, 0x9c6a42, 0, rot=('y', an))
    q.box(-.09, .09, -.1, .1, -.09, .09, MT2, .02)


def horse(seed=0):
    m = model(str(A / f'raw/pp/qHorse{1 + seed % 3}.glb')); s = m.size(); m = m.at(k=2.25 / s[2]); return m


def cart(kind='', seed=0):
    b = B(seed); c = CIV.get(kind, 0x9c6a42); wd = 0x9c6a42; L = 2.6
    b.box(-.75, .75, -L / 2, L / 2, .8, .95, wd, .03); [b.box(s * .75 - .05, s * .75 + .05, -L / 2, L / 2, .95, 1.4, hue(wd, .92 + .1 * (s > 0)), .02) for s in (-1, 1)]; b.box(-.75, .75, L / 2 - .1, L / 2, .95, 1.4, wd, .02); [wheel_(b, s * .92, y, r) for s in (-1, 1) for y, r in ((-.85, .5), (.8, .58))]; [b.box(s * .5 - .05, s * .5 + .05, -L / 2 - 2.6, -L / 2 + .1, .82, .92, MT2, .02) for s in (-1, 1)]
    if kind in ('hospital', 'police', 'inn'):  # mui vải, dấu lớn hai bên
        n = 9; P = lambda y: np.array([(.86 * math.cos(PI - i * PI / (n - 1)), y, 1.35 + 1.15 * math.sin(i * PI / (n - 1))) for i in range(n)])
        ys = np.linspace(-L / 2 + .15, L / 2 + .1, 5); R = [P(y) * [1, 1, 1] + [0, 0, .05 * (j % 2)] for j, y in enumerate(ys)]
        for a, d in zip(R, R[1:]): T = [u for i in range(n - 1) for u in ((i, i + 1, n + i + 1), (i, n + i + 1, n + i))]; b.put(np.concatenate([a, d]), T, 0xf6f0e0); b.put(np.concatenate([a, d]) * [.97, 1, .99], [q[::-1] for q in T], 0xcfc4ac)
        [emblem(b.on(s * PI / 2, s * .87, 0), kind, 0, 1.6, .8, c, .03) for s in (-1, 1)]; [b.box(-.9, .9, y - .06, y + .06, 1.36, 1.44, c, .02) for y in (-L / 2 + .15,)]
    elif kind == 'fire': b.cyl(0, .3, .95, 1.85, .62, c, 12); b.lathe([(.65, 1.2), (.65, 1.3)], 12, GOLD, (0, .3), top=False); b.lathe([(.66, 1.6), (.66, 1.7)], 12, GOLD, (0, .3), top=False); b.box(-1.0, 1.0, -.55, -.43, 1.75, 1.87, MT2, .03); b.box(-.08, .08, -.6, -.4, .95, 1.8, 0x4a4550, .02); emblem(b.on(0, 0, -.31), 'fire', 0, 1.42, .4, WHITE, .05)
    elif kind == 'hay': [b.blob(b.r.uniform(-.4, .4), b.r.uniform(-.8, .8), 1.4 + b.r.random() * .4, .5, 0xe3bd58, sub=1) for _ in range(9)]
    else: [b.cyl(x, y, .95, 1.75, .32, 0xa8744a, 10) for x, y in ((-.35, -.7), (.35, -.7), (-.35, .1), (.35, .1))]; b.box(-.6, .6, .5, 1.15, .95, 1.5, 0xc99a62, .04)
    return b.mesh()


def team(kind='', seed=0):
    """xe kéo có ngựa đi trước"""
    return join([cart(kind, seed), horse(seed).at(y=-2.9)])


def pod(kind='', seed=0):
    """xe lướt: vỏ trứng trắng, dải màu việc, đáy sáng"""
    b = B(seed); c = CIV.get(kind) or b.r.choice(ACC); L, W, H = (4.4, 2.0, 1.55) if not kind else (5.4, 2.3, 2.1); z = .35; R = lambda l, w, zz, y=0, p=2.6: ring(w, l, zz, 20, p, 0, y)
    b.loft([R(L * .8, W * .8, z), R(L, W, z + H * .22), R(L * .98, W * .98, z + H * .42)], [SH2, c], bottom=True, top=False); b.loft([R(L * .985, W * .985, z + H * .42), R(L * .82, W * .86, z + H * .74, .1)], [0x2f6f96], top=False); b.loft([R(L * .82, W * .86, z + H * .74, .1), R(L * .6, W * .66, z + H * .95, .15), R(L * .2, W * .3, z + H, .15)], SH); b.loft([R(L * .74, W * .74, z - .1), R(L * .8, W * .8, z)], LUX, 1.4, top=False, bottom=True)
    [b.box(s * W * .3 - .16, s * W * .3 + .16, -L * .475, -L * .4, z + H * .2, z + H * .32, 0xfff6d0, .03, 1.6) for s in (-1, 1)]
    if kind: [emblem(b.on(s * PI / 2, s * W * .46, 0), kind, 0, z + H * .56, .95, WHITE if kind != 'hospital' else 0x17d0b0, .04, .6) for s in (-1, 1)]; b.lathe([(.5, z + H * .97), (.5, z + H * 1.1), (.3, z + H * 1.14)], 14, [0x5fa0ff if kind != 'fire' else 0xff5a4a, WHITE], (0, -.2), 1.6)
    return b.mesh()


def drone(seed=0):
    b = B(seed); c = b.r.choice(ACC); b.blob(0, 0, 0, .32, SH, (1, 1, .55), 0, 1); b.box(-.22, .22, -.22, .22, -.55, -.2, 0xc99a62, .03); [(b.cyl(x, y, .02, .08, .22, c, 12), b.box(min(0, x), max(0, x), min(0, y) - .03, max(0, y) + .03, 0, .05, SH2, 0)) for x in (-.45, .45) for y in (-.45, .45)]; return b.mesh()


def vehicle(era, kind='', seed=0):
    if era == 'medieval': return cart(kind if kind in ('hospital', 'police', 'fire', 'hay', 'inn') else ('hay' if seed % 2 else ''), seed)
    if era == 'modern': return car(dict(hospital='ambulance', police='police', fire='firetruck', depot='delivery').get(kind) or ['sedan', 'taxi', 'van', 'suv', 'hatchback', 'sedan', 'truck', 'delivery'][seed % 8])
    return pod(kind, seed)


# ---------------------------------------------------------------- nội thất
P_ = dict(medieval=dict(w=0xa8744a, d=0x6f4a35, m=0x4a4550, s=0xb8503a, s2=0xe9d9b0, a=0xd79a35), modern=dict(w=0xd9a56c, d=0x8a5f42, m=0xc9d0d8, s=0x3f8fa0, s2=0xf4efe4, a=0xf0b040), future=dict(w=0xf4f4fa, d=0xcdd2ea, m=0xa9b2cf, s=0x8a6be0, s2=0xffffff, a=0x35c8c0))


def item(n, era, seed=0):
    b = B(seed); r = b.r; p = P_[era]; w, d, m, s, s2, a = (p[k] for k in ('w', 'd', 'm', 's', 's2', 'a')); fut = era == 'future'; med = era == 'medieval'; s = r.choice([s, 0xe2703f, 0x5aa06a, 0x4a78b8]) if not fut else r.choice(ACC)
    def legs(x, y, h, t=.05, c=d): [b.box(sx * x - t, sx * x + t, sy * y - t, sy * y + t, 0, h, c, .01) for sx in (-1, 1) for sy in (-1, 1)]
    if n in ('chair', 'stool', 'pew'):
        if n == 'pew': W = 4.2; b.box(-W / 2, W / 2, -.22, .22, .42, .5, w, .02); b.box(-W / 2, W / 2, .18, .26, .3, 1.0, w, .02); [b.box(x - .06, x + .06, -.25, .27, 0, .95, d, .02) for x in (-W / 2, 0, W / 2)]
        elif fut: b.lathe([(.22, 0), (.08, .1), (.08, .36), (.27, .44), (.28, .5)], 14, SH); b.on(0, 0, 0).loft([ring(.5, .1, .5, 12, 3, 0, .22), ring(.52, .1, .95, 12, 3, 0, .26)], s) if n == 'chair' else b.lathe([(.27, .5), (.2, .54)], 14, s)
        elif n == 'stool': b.cyl(0, 0, .4, .48, .22, w, 10); legs(.12, .12, .42, .03)
        else: b.box(-.24, .24, -.24, .24, .42, .49, w if med else s, .02); legs(.2, .2, .42, .03); [b.box(-.23, .23, .19, .24, z, z + .13, w, .015) for z in (.62, .85)]; [b.box(x - .03, x + .03, .19, .24, .45, 1.0, d, .01) for x in (-.21, .21)]
    elif n in ('table', 'podium', 'altar', 'desk', 'deskSmall', 'bench'):
        W, D, H = dict(table=(1.25, 1.0, .75), podium=(1.2, .6, 1.1), altar=(2.2, .8, .95), desk=(1.5, .75, .75), deskSmall=(.8, .5, .68), bench=(1.8, .8, .85))[n]
        if fut and n == 'table': b.lathe([(.4, 0), (.1, .12), (.1, .66), (.62, .7), (.64, .76)], 18, SH); b.lathe([(.645, .71), (.645, .74)], 18, LUX, e=.8, top=False)
        elif n in ('podium', 'altar'): b.box(-W / 2, W / 2, -D / 2, D / 2, 0, H, w if n == 'podium' else s2, .04); b.box(-W / 2 - .06, W / 2 + .06, -D / 2 - .06, D / 2 + .06, H, H + .08, d if not fut else a, .02); b.box(-W * .2, W * .2, -D / 2 - .03, -D / 2, .1, H - .1, GOLD if n == 'altar' else CIV['hall'], .01); [b.cyl(x, 0, H + .08, H + .4, .05, WHITE, 8) for x in (-.8, .8)] if n == 'altar' else None
        else: b.box(-W / 2, W / 2, -D / 2, D / 2, H - .08, H, w, .02); legs(W / 2 - .08, D / 2 - .08, H - .08, .04)
        if n == 'table': z = H + .01; [(b.cyl(x, y, z, z + .03, .15, WHITE if not med else 0xc99a62, 10), b.blob(x, y, z + .06, .08, r.choice([0xe0653f, 0xf0b93f, 0x8cb04a]), sub=0)) for x, y in ((-.3, -.2), (.3, .15))]; b.cyl(0, .1, z, z + .2, .06, s, 8); b.box(-.18, .18, -.3, .3, z - .008, z + .006, s if not fut else SH2, 0) 
        if n == 'desk' and med: b.box(-.05, .4, -.2, .12, H, H + .05, 0xf6ecd4, .01); b.cyl(-.45, .1, H, H + .22, .05, WHITE, 8); b.blob(-.45, .1, H + .27, .05, 0xffc24a, sub=0, e=2); b.cyl(.55, .15, H, H + .12, .06, INK, 8)
        elif n == 'desk': (b.box(-.3, .3, .02, .06, H + .1, H + .48, INK if not med else 0xe9dcc0, .02), b.box(-.26, .26, 0, .025, H + .14, H + .44, 0x8fd6ea if not med else 0xf6ecd4, 0, .5 if not med else 0), b.box(-.05, .05, .0, .1, H, H + .12, m, 0)); b.box(-.55, -.3, -.2, .1, H, H + .04, WHITE, 0)
        if n == 'deskSmall': b.box(-.2, .2, -.12, .12, H, H + .03, r.choice([WHITE, 0xf5c32c, 0x8fd6ea]), 0)
        if n == 'bench': [b.box(x, x + .3, -.15, .1, H, H + .15, c, .02) for x, c in ((-.6, m), (.1, s))]; b.box(-W / 2, W / 2, .3, .36, H, H + .6, d, .01)
    elif n in ('counter', 'stove', 'sink'):
        b.box(-.5, .5, -.3, .3, .06, .86, (s if era == 'modern' and False else w) if not fut else SH, .03); b.box(-.53, .53, -.34, .32, .86, .93, s2 if not med else d, .015); [b.box(x - .2, x + .2, -.325, -.3, .16, .76, hue(w, 1.08) if not fut else SH2, .01) for x in (-.24, .24)] if n != 'stove' else None
        if n == 'counter' and seed % 3 == 0: b.cyl(-.2, 0, .93, 1.15, .09, s, 8); b.box(.05, .35, -.12, .12, .93, .99, 0xc99a62, .01)
        if n == 'counter' and seed % 3 == 1: b.cyl(.1, .05, .93, 1.05, .15, m, 10); b.blob(-.25, 0, 1.02, .1, 0xe0653f, sub=0)
        if n == 'stove':
            if med: b.box(-.62, .62, -.42, .34, 0, .95, ST2, .06); b.box(-.36, .36, -.46, -.3, .1, .62, INK, .02); [b.blob(x, -.34, .2, .13, c, sub=0, e=1.6) for x, c in ((-.15, 0xff9a3a), (.05, 0xffc24a), (.2, 0xff7a2a))]; b.box(-.45, .45, -.1, .34, .95, 2.5, ST, .08); b.cyl(-.1, -.2, .95, 1.2, .2, INK, 10)
            else: b.box(-.5, .5, -.33, .3, .1, .9, 0x3a4150 if not fut else SH2, .03); b.box(-.36, .36, -.35, -.32, .2, .62, 0xffb45a, .01, .3); [b.cyl(x, y, .93, .95, .11, INK if not fut else a, 10, e=0 if not fut else .8) for x in (-.24, .24) for y in (-.12, .13)]; b.cyl(-.24, -.12, .95, 1.14, .13, s, 10)
        if n == 'sink' and med: b.cyl(-.15, 0, .93, 1.12, .24, 0x8a5f42, 12); b.cyl(-.15, 0, 1.1, 1.125, .2, 0x7fc7da, 12); b.cyl(.32, .05, .93, 1.25, .1, 0xc98a52, 10, .07)
        elif n == 'sink': b.box(-.28, .28, -.2, .16, .9, .94, 0x7fc7da, .01); b.box(-.02, .02, .16, .2, .93, 1.22, m, 0); b.box(-.02, .02, .0, .2, 1.2, 1.24, m, 0)
    elif n in ('bed', 'bedDouble'):
        W = .95 if n == 'bed' else 1.65; L = 2.05; b.box(-W / 2 - .04, W / 2 + .04, -L / 2, L / 2, .12, .34, w, .03); b.box(-W / 2 - .04, W / 2 + .04, L / 2 - .02, L / 2 + .07, 0, .95, d if not fut else SH2, .04); b.box(-W / 2, W / 2, -L / 2 + .04, L / 2 - .03, .33, .5, s2, .06); b.box(-W / 2 - .02, W / 2 + .02, -L / 2 + .02, L * .16, .36, .55, s, .06); b.box(-W / 2 - .025, W / 2 + .025, L * .1, L * .19, .37, .565, s2, .03); [b.box(x - .3, x + .3, L / 2 - .5, L / 2 - .12, .49, .62, WHITE, .06) for x in ((0,) if n == 'bed' else (-.4, .4))]; legs(W / 2 - .03, L / 2 - .06, .14, .05)
        if fut: b.box(-W / 2 - .05, W / 2 + .05, -L / 2 - .01, L / 2, .12, .17, a, .01, .9)
    elif n == 'sofa': b.box(-.95, .95, -.4, .4, .1, .42, s, .07); b.box(-.95, .95, .18, .45, .3, .88, hue(s, .93), .08); [b.box(x - .12, x + .12, -.4, .42, .2, .62, hue(s, .97), .07) for x in (-.9, .9)]; [b.box(x - .4, x + .4, -.36, .2, .4, .53, hue(s, 1.1), .06) for x in (-.4, .4)]; b.box(-.7, -.4, .0, .2, .52, .8, a, .06)
    elif n in ('shelf', 'shelfShop', 'cabinet', 'wardrobe'):
        W, D, H = dict(shelf=(1.1, .32, 1.7), shelfShop=(1.5, .6, 1.4), cabinet=(.55, .45, .75), wardrobe=(.95, .55, 1.95))[n]
        if n in ('wardrobe', 'cabinet'): b.box(-W / 2, W / 2, -D / 2, D / 2, .05, H, w, .03); [b.box(x * W * .24 - W * .21, x * W * .24 + W * .21, -D / 2 - .025, -D / 2, .14, H - .1, hue(w, 1.1), .01) for x in (-1, 1)]; [b.box(x * .05 - .015, x * .05 + .015, -D / 2 - .05, -D / 2, H * .5, H * .5 + .14, GOLD, 0) for x in (-1, 1)]
        else:
            b.box(-W / 2, W / 2, D / 2 - .04, D / 2, 0, H, d, .01); [b.box(x - .03, x + .03, -D / 2, D / 2, 0, H, w, .01) for x in (-W / 2, W / 2)]; k = 4 if n == 'shelf' else 3
            for i in range(k):
                z = .1 + i * (H - .12) / k; b.box(-W / 2, W / 2, -D / 2, D / 2, z, z + .05, w, .01); x = -W / 2 + .1
                while x < W / 2 - .12: q = r.uniform(.07, .16); hh = r.uniform(.16, .28); b.box(x, x + q, -D * .3, D * .3, z + .05, z + .05 + hh, r.choice([0xd84a3f, 0xf0b040, 0x3f7fd0, 0x5aa06a, WHITE, 0xa85ac0]), .01); x += q + r.uniform(.01, .08)
            b.box(-W / 2 - .02, W / 2 + .02, -D / 2, D / 2, H - .04, H + .02, w, .01)
    elif n == 'lamp': b.cyl(0, 0, 0, .06, .18, d, 10); b.cyl(0, 0, .06, 1.35, .03, d, 6); b.lathe([(.26, 1.3), (.17, 1.68)], 12, 0xffe2a0, e=.7)
    elif n == 'crate': b.box(-.4, .4, -.35, .35, 0, .7, 0xc08a55, .03); [b.box(-.42, .42, -.37, .37, z, z + .1, 0x9c6a42, .02) for z in (.04, .55)]; b.box(-.25, .3, -.2, .25, .7, 1.05, 0xb07a48, .03) if seed % 2 else None
    elif n == 'keg': b.box(-.45, .45, -.4, .4, 0, .35, d, .03); q = b.on(PI / 2 * 0, 0, 0); q.cyl(0, 0, .35, 1.15, .4, w, 12); [q.cyl(0, 0, z, z + .08, .42, m, 12) for z in (.45, .95)]
    elif n == 'anvil': b.cyl(0, 0, 0, .5, .3, d, 9); b.box(-.18, .18, -.12, .12, .5, .7, INK, .03); b.box(-.45, .35, -.16, .16, .68, .86, 0x5c6673, .04)
    elif n == 'machine': b.box(-1.3, 1.3, -.7, .7, 0, .5, m, .05); b.box(-1.1, .2, -.6, .6, .5, 1.6, s2, .07); b.box(.3, 1.1, -.5, .5, .5, 1.1, CIV['factory'], .06); b.box(-.9, 0, -.63, -.58, .9, 1.35, 0x8fd6ea, .01, .4); b.cyl(.7, 0, 1.1, 2.1, .16, INK, 10)
    elif n == 'board': b.box(-1.3, 1.3, -.05, .05, .8, 2.0, d, .02); b.box(-1.2, 1.2, -.07, -.04, .88, 1.92, 0x3f6f5a if not fut else 0x8fe6ea, 0, 0 if not fut else .5)
    elif n == 'bars': [b.box(x - .03, x + .03, -.03, .03, 0, 2.2, 0x4a5262, 0) for x in np.linspace(-1.3, 1.3, 12)]; [b.box(-1.35, 1.35, -.04, .04, z, z + .07, 0x4a5262, 0) for z in (.1, 2.1)]
    else: b.box(-.4, .4, -.4, .4, 0, .8, w, .04)
    return b.mesh()


PROP = dict(tree=lambda e, s: tree(e, s), treeStreet=lambda e, s: tree(e, s, True), bush=bush, lamp=lambda e, s: lamp(e), bench=lambda e, s: bench(e), fountain=lambda e, s: fountain(e), well=lambda e, s: well(), stall=stall, grave=grave, holo=lambda e, s: holo())
