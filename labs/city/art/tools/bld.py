"""Nhà ghép theo thời kỳ. house(b, era) nhận một dòng `Building` của citygen (w, d, floors, kind, seed) và trả một lưới.
Gốc ở giữa mặt tiền, x dọc mặt tiền, y sâu vào trong. Màu việc công cộng giống nhau ở cả ba thời kỳ."""
import math
import numpy as np
from geom import B, hue, ico, lin, ring
from stage import M

PI = math.pi
CIV = dict(hospital=0x17a98f, school=0xf5c32c, police=0x2f62d6, fire=0xdd3b2c, hall=0x8757c7, worship=0xf6c445, factory=0xf08030, market=0xe86a86, tavern=0xa2467a, inn=0xb768c9, depot=0x6f7f92, eatery=0xf0913f, shop=0x3f9c8c, office=0x5d86b5, workshop=0xb0763f, home=0x7a9c5a, flats=0x7a9c5a)
GOLD, INK, WHITE = 0xf6c445, 0x2c3040, 0xf7f3ea
FLOOR = dict(medieval=2.8, modern=3.1, future=3.2)


def sides(b, w, d, z=0, x=0, y=0):
    return [(b.on(0, x - w / 2, y, z), w), (b.on(PI / 2, x + w / 2, y, z), d), (b.on(PI, x + w / 2, y + d, z), w), (b.on(-PI / 2, x - w / 2, y + d, z), d)]


# ---------------------------------------------------------------- dấu hiệu
def emblem(f, kind, x, z, s, c=WHITE, out=0.1, e=0.0):
    """hình nhận việc, không chữ; f là hệ của mặt tường"""
    o = -out
    def bx(a, b_, c_, d_, col=c, rot=None, t=0.1): f.box(x + a * s, x + b_ * s, o - t, o + 0.02, z + c_ * s, z + d_ * s, col, 0.02, e, None, rot)
    def disc(r, n=14, col=c, t=0.1, cx=0, cz=0):
        a = np.arange(n) * 2 * PI / n; P = np.stack([x + (cx + r * np.cos(a)) * s, np.full(n, o - t), z + (cz + r * np.sin(a)) * s], 1); Q = P + [0, t, 0]
        f.put(np.concatenate([P, Q]), [(0, i, i + 1) for i in range(1, n - 1)] + [u for i in range(n) for u in ((i, n + i, n + (i + 1) % n), (i, n + (i + 1) % n, (i + 1) % n))], col, e)
    def shape(pts, col=c, t=0.1):
        n = len(pts); P = np.array([(x + a * s, o - t, z + b_ * s) for a, b_ in pts]); Q = P + [0, t, 0]; m = np.array([[x + np.mean([p[0] for p in pts]) * s, o - t, z + np.mean([p[1] for p in pts]) * s]])
        f.put(np.concatenate([P, Q, m]), [(2 * n, i, (i + 1) % n) for i in range(n)] + [u for i in range(n) for u in ((i, n + i, n + (i + 1) % n), (i, n + (i + 1) % n, (i + 1) % n))], col, e)
    if kind == 'hospital': bx(-.17, .17, -.5, .5); bx(-.5, .5, -.17, .17)
    elif kind == 'police': shape([(math.sin(i * PI / 5) * (.52 if i % 2 == 0 else .23), math.cos(i * PI / 5) * (.52 if i % 2 == 0 else .23)) for i in range(9, -1, -1)])
    elif kind == 'fire': shape([(0, .6), (-.2, .25), (-.38, 0), (-.34, -.32), (0, -.5), (.34, -.32), (.38, 0), (.24, .1), (.18, .3)])
    elif kind == 'school': bx(-.5, -.03, -.3, .3, rot=('y', .12)); bx(.03, .5, -.3, .3, rot=('y', -.12))
    elif kind == 'worship':
        disc(.27, 14)
        for i in range(8): a = i * PI / 4; f.box(x + math.cos(a) * .45 * s - .09 * s, x + math.cos(a) * .45 * s + .09 * s, o - .1, o, z + math.sin(a) * .45 * s - .05 * s, z + math.sin(a) * .45 * s + .05 * s, c, 0.01, e, None, ('y', -a))
    elif kind == 'factory' or kind == 'workshop':
        disc(.34, 14)
        for i in range(8): a = i * PI / 4; f.box(x + math.cos(a) * .4 * s - .12 * s, x + math.cos(a) * .4 * s + .12 * s, o - .1, o, z + math.sin(a) * .4 * s - .09 * s, z + math.sin(a) * .4 * s + .09 * s, c, 0.01, e, None, ('y', -a))
        disc(.14, 10, INK, .13)
    elif kind == 'tavern': bx(-.3, .2, -.42, .22); bx(-.36, .26, .2, .42, WHITE); bx(.2, .44, .06, .14); bx(.36, .46, -.24, .12); bx(.2, .44, -.28, -.2)
    elif kind == 'eatery': shape([(-.5, .02), (-.36, -.28), (-.14, -.42), (.14, -.42), (.36, -.28), (.5, .02)]); bx(-.16, -.09, .1, .42); bx(.05, .12, .1, .42)
    elif kind == 'inn': disc(.42); disc(.34, 14, CIV['inn'], .12, .2, .12)
    elif kind == 'depot': disc(.46); disc(.3, 14, INK, .12); disc(.12, 10, c, .15)
    elif kind == 'hall': shape([(-.46, -.34), (.46, -.34), (.5, .36), (.22, .02), (0, .46), (-.22, .02), (-.5, .36)])
    elif kind == 'office': bx(-.4, -.16, -.4, 0); bx(-.12, .12, -.4, .24); bx(.16, .4, -.4, .44)
    else: shape([(-.4, .1), (-.3, -.42), (.3, -.42), (.4, .1)]); bx(-.24, -.16, .08, .4); bx(.16, .24, .08, .4); bx(-.24, .24, .33, .41)


# ---------------------------------------------------------------- TRUNG CỔ
MP = [0xf3e3c3, 0xeed3a6, 0xf0dccb, 0xe3dfc4, 0xf6ead4]
MR = [0xb9664c, 0xa8573f, 0xc07f52, 0x8f5f49, 0xc9a567, 0xb58a5a, 0x9a6a58]
MT, MT2, ST, ST2 = 0x6f4a35, 0x5a3b2d, 0xb8ad9e, 0x9a8f84
SHUT = [0x3f8f86, 0xb84a3d, 0xd79a35, 0x4a78a8, 0x6a8f4a]


def m_window(f, x, z, w, h, shut=None, box=False, lit=0):
    f.box(x - w / 2 - .1, x + w / 2 + .1, -.1, .02, z - .1, z + h + .1, MT, .03)
    f.box(x - w / 2, x + w / 2, -.13, -.08, z, z + h, 0xffdf9a if lit else 0x55748a, .01, lit, (0.8, 1.15))
    f.box(x - .035, x + .035, -.16, -.1, z, z + h, MT, 0); f.box(x - w / 2, x + w / 2, -.16, -.1, z + h * .55, z + h * .55 + .06, MT, 0)
    f.box(x - w / 2 - .18, x + w / 2 + .18, -.24, .02, z - .2, z - .09, MT, .03)
    if shut is not None:
        for s in (-1, 1): f.box(x + s * (w / 2 + .1 + w * .24) - w * .23, x + s * (w / 2 + .1 + w * .24) + w * .23, -.12, .0, z - .04, z + h + .04, shut, .03)
    if box:
        f.box(x - w / 2 - .1, x + w / 2 + .1, -.48, -.12, z - .32, z - .08, 0x8a5a3a, .03)
        for i in range(4): f.blob(x - w * .42 + i * w * .28, -.3, z - .02, .16, [0xe8566a, 0xf4c04a, 0xf3f0e6, 0x5d9a4a][(i + int(f.r.random() * 4)) % 4], sub=0)


def m_door(f, x, w=1.05, h=2.1, c=0x8a5a35, arch=False):
    f.box(x - w / 2 - .16, x + w / 2 + .16, -.14, .02, 0, h + .16, MT2, .04); f.box(x - w / 2, x + w / 2, -.2, -.1, 0.02, h, c, .03)
    for i in (-1, 0, 1): f.box(x + i * w * .27 - .02, x + i * w * .27 + .02, -.215, -.19, .06, h - .06, MT2, 0, shade=None)
    for z in (.5, 1.55): f.box(x - w / 2 + .05, x + w / 2 - .1, -.235, -.19, z, z + .1, 0x4a4550, 0)
    f.box(x + w * .3, x + w * .42, -.29, -.19, 1.0, 1.12, GOLD, .02); f.box(x - w / 2 - .25, x + w / 2 + .25, -.75, 0, -.18, .02, ST, .05)


def timber(f, L, z0, z1, n, braces=True, skip=()):
    """khung gỗ một tầng: xà trên dưới, cột, thanh chống chéo ở hai đầu"""
    f.beam((0, z0 + .1), (L, z0 + .1), .22, .1, MT); f.beam((0, z1 - .1), (L, z1 - .1), .22, .1, MT)
    for i in range(n + 1): x = .1 + (L - .2) * i / n; f.box(x - .1, x + .1, -.1, .02, z0, z1, MT, .02)
    if braces:
        q = (L - .2) / n
        for i in range(n):
            if i in skip: continue
            a, b_ = .1 + q * i, .1 + q * (i + 1)
            if i % 2 == 0: f.beam((a, z0 + .2), (b_, z1 - .2), .16, .08, MT)
            else: f.beam((a, z1 - .2), (b_, z0 + .2), .16, .08, MT)


def m_chimney(b, x, y, z, h, s=.75):
    b.box(x - s / 2, x + s / 2, y - s / 2, y + s / 2, z, z + h, ST2, .06); b.box(x - s / 2 - .1, x + s / 2 + .1, y - s / 2 - .1, y + s / 2 + .1, z + h - .1, z + h + .16, ST, .05); b.cyl(x, y, z + h + .1, z + h + .5, .19, 0xb0583f, 8)


def medieval(k, w, d, fl, seed, near=True, lit=0):
    b = B(seed); r = b.r; fh = FLOOR['medieval']; seg = .62 if near else 0
    plas, rf = r.choice(MP), r.choice(MR); shut = r.choice(SHUT); civ = CIV[k]
    if k == 'worship': return m_church(b, w, d, near, lit)
    if k == 'hall': return m_hall(b, w, d, near, lit)
    if k == 'fire': return m_firetower(b, w, d, near)
    big = k in ('hospital', 'school', 'police', 'factory', 'depot', 'inn')
    if k == 'hospital': plas, rf, shut = 0xf8f2e6, 0x3f9488, civ
    if k == 'school': plas, rf, shut = 0xf7e6b4, 0xd9a63a, 0xb8503a
    if k == 'police': plas, rf, shut = 0xb8ad9e, 0x456a9c, civ
    if k == 'factory': plas, rf = 0xc9b8a0, 0x8d5a40
    if k == 'tavern': rf, shut = 0x8c4a5e, GOLD
    stone = k in ('police', 'factory') or r.random() < .35
    b.box(-w / 2 - .1, w / 2 + .1, -.1, d + .1, 0, .32, ST2, .06)
    z = .3; jt = 0
    for f in range(fl):
        j = .34 * f if near or True else 0; y0, wall = -j, (ST if stone and f == 0 else plas)
        b.box(-w / 2, w / 2, y0, d + j * .5, z, z + fh, wall, .03, shade=(.9, 1.04))
        for i, (q, L) in enumerate(sides(b, w, d + j * 1.5, z, 0, y0)):
            n = max(2, round(L / 1.65)); front = i == 0
            if stone and f == 0:
                for u in range(int(L / .8) * 2): xx, zz = r.uniform(.3, L - .3), r.uniform(.2, fh - .4); q.box(xx - .28, xx + .28, -.035 - .0011 * u, .02, zz - .13, zz + .13, hue(ST, r.uniform(.86, 1.1)), .03) if near or u % 4 == 0 else None
                q.beam((0, fh - .1), (L, fh - .1), .22, .12, MT)
            else: timber(q, L, 0, fh, n, braces=True, skip=[c for c in range(n) if (c % 2 == 1 if n > 2 else c == 0)] if not (f == 0 and front) else range(n))
            if i == 2 and not near: continue
            if front and f == 0:
                gx = L * .5 - w * (.2 if seed % 2 else .03) * (k == 'home')
                if k in ('factory', 'depot'):
                    for s in ([-1, 1] if k == 'depot' else [0]): cx = L / 2 + s * L * .24; q.box(cx - 1.5, cx + 1.5, -.12, .02, -.2, 2.5, MT2, .05); q.box(cx - 1.35, cx + 1.35, -.17, -.08, -.2, 2.38, 0x8a5a35, .02); [q.box(cx + u - .03, cx + u + .03, -.2, -.1, -.1, 2.3, MT2, 0) for u in (-.9, -.45, 0, .45, .9)]
                else: m_door(q, gx, c=civ if big else r.choice([0x8a5a35, 0x7a4a34, 0x3f6f6a, 0x9a4338]))
                if k in ('shop', 'eatery', 'market', 'workshop'):
                    s = -1 if gx > L / 2 or k != 'home' else 1; cx = L * .24; q.box(cx - 1.0, cx + 1.0, -.1, .02, .8, 2.1, MT2, .03); q.box(cx - .9, cx + .9, -.12, -.06, .9, 2.0, 0x3b3440, 0); q.box(cx - 1.1, cx + 1.1, -.7, .02, .72, .86, 0x9c6a42, .03)
                    for u in range(4): q.blob(cx - .75 + u * .5, -.42, .98, .17, r.choice([0xe0653f, 0xf0b93f, 0x8cb04a, 0xc98a52]), sub=0)
                    n_ = 5
                    for u in range(n_): q.on(0, 0, 0, 0).box(cx - 1.2 + 2.4 * u / n_, cx - 1.2 + 2.4 * (u + 1) / n_, -1.25, -.05, 2.24, 2.33, civ if u % 2 == 0 else WHITE, 0.01, rot=('x', .32))
                    m_window(q, L * .8, .9, .7, 1.0, None, False, lit) if L > 6 else None
                elif k not in ('factory', 'depot'):
                    for x in ([L * .2, L * .8] if abs(gx - L / 2) < .1 else [L - gx]): m_window(q, x, .85, .8, 1.05, shut, r.random() < .5, lit)
                    if L > 13: [m_window(q, L * u, .85, .8, 1.05, shut, True, lit) for u in (.08, .33, .67, .92)]
            else:
                xs = [(.1 + (L - .2) * (c + .5) / n) for c in range(n) if (c % 2 == 1 if n > 2 else c == 0)]
                for x in xs: m_window(q, x, .95 if f else .85, .72, 1.0, shut if (front and L / n > 1.5) else None, front and r.random() < .6, lit * (r.random() < .6))
        z += fh
    j = .34 * (fl - 1); y0, y1 = -j, d + j * .5; axis = 'y' if (w < d * 1.02 and not big and r.random() < .6) else 'x'; span = (y1 - y0) if axis == 'x' else w; rise = span * (.6 if not big else .5)
    b.gablewall(-w / 2, w / 2, y0, y1, z, rise, plas, axis)
    b.roof(-w / 2, w / 2, y0, y1, z, rise, rf, .5, .2, 6 if near else 4, seg, axis, hue(rf, .8))
    # đầu hồi có khung gỗ
    ends = [(b.on(0, -w / 2, y0, z), w)] if axis == 'y' else [(b.on(PI / 2, w / 2, y0, z), y1 - y0), (b.on(-PI / 2, -w / 2, y1, z), y1 - y0)]
    for q, L in ends: q.beam((.2, .12), (L - .2, .12), .2, .1, MT); q.box(L / 2 - .1, L / 2 + .1, -.1, .02, 0, rise * .86, MT, .02); q.beam((L * .22, .1), (L * .42, rise * .62), .16, .09, MT); q.beam((L * .78, .1), (L * .58, rise * .62), .16, .09, MT); m_window(q, L / 2, rise * .22, .6, .75, None, False, lit)
    m_chimney(b, w * .3 * (1 if seed % 3 else -1), d * .66, z + rise * .3, rise * .95)
    fr = b.on(0, -w / 2, -j if fl > 1 else 0, 0)
    if k in ('shop', 'eatery', 'tavern', 'inn', 'workshop', 'market') or big:  # bảng treo chìa ra phố
        zz = 2.75 if fl > 1 else 2.55; xx = w * .5 + (1.15 if k != 'shop' else .95); s = .62 if not big else .85
        fr.box(xx - .05, xx + .05, -1.35, 0, zz + .42, zz + .52, MT2, .01); q = fr.on(PI / 2, xx, -1.3); q2 = fr.on(-PI / 2, xx, -.2)
        fr.box(xx - .06, xx + .06, -1.3, -.35, zz - .5, zz + .38, civ, .05); emblem(fr.on(PI / 2, xx + .02, -.825), k, 0, zz - .06, s * .95, WHITE, .06); emblem(fr.on(-PI / 2, xx - .02, -.825), k, 0, zz - .06, s * .95, WHITE, .06)
    if k == 'hospital':  # vườn thuốc, cờ lớn, tháp chuông nhỏ có dấu cộng
        b.box(-.9, .9, d * .5 - .9, d * .5 + .9, z + rise * .8, z + rise + 1.5, WHITE, .06); b.lathe([(1.5, z + rise + 1.4), (.9, z + rise + 2.1), (.05, z + rise + 3.4)], 8, rf, (0, d * .5)); q = b.on(0, 0, d * .5 - .9); emblem(q, k, 0, z + rise + .75, 1.1, civ, .02)
        for s in (-1, 1): bn = b.on(0, s * w * .32, -.1); bn.box(-.5, .5, -.12, -.04, 1.0, 3.0, civ, .03); emblem(bn, k, 0, 2.1, .7, WHITE, .1)
    if k == 'school': b.box(-.8, .8, d * .5 - .8, d * .5 + .8, z + rise * .8, z + rise + .5, 0xf7e6b4, .05); [b.box(sx * .62 - .1, sx * .62 + .1, d * .5 + sy * .62 - .1, d * .5 + sy * .62 + .1, z + rise + .4, z + rise + 1.6, MT, .02) for sx in (-1, 1) for sy in (-1, 1)]; b.lathe([(.12, z + rise + 1.4), (.38, z + rise + .75), (.46, z + rise + .7)][::-1], 8, GOLD, (0, d * .5)); b.lathe([(1.25, z + rise + 1.55), (.05, z + rise + 2.7)], 4, civ, (0, d * .5))
    if k == 'police':
        for s in (-1, 1): b.box(s * w / 2 - .9, s * w / 2 + .9, -.6, 1.3, 0, z + 1.4, ST, .08); [b.box(s * w / 2 + u - .24, s * w / 2 + u + .24, -.65 + v, -.2 + v, z + 1.3, z + 1.95, ST, .05) for u in (-.68, 0, .68) for v in (0, 1.5)]
        q = b.on(0, 0, 0); q.box(-.55, .55, -.14, -.02, 2.7, 4.6, civ, .03); emblem(q, k, 0, 3.8, .9, GOLD, .12)
    if k == 'factory':
        b.box(w * .22, w * .22 + 1.9, d * .5, d * .5 + 1.9, 0, z + rise + 2.6, 0xa5573f, .1); b.box(w * .22 - .12, w * .22 + 2.02, d * .5 - .12, d * .5 + 2.02, z + rise + 2.4, z + rise + 2.9, ST, .08); b.box(w * .22 - .03, w * .22 + 1.93, d * .5 - .03, d * .5 + 1.93, z + rise + 1.4, z + rise + 1.9, civ, .04); wheel(b.on(PI / 2, w / 2 + .55, d * .4), 2.1, 2.2)
    if k in ('inn', 'tavern') and near:
        for x in (-w * .36, -w * .25): b.cyl(x, -.65, 0, .95, .34, 0x9c6a42, 10); b.cyl(x, -.65, .25, .33, .37, 0x4a4550, 10); b.cyl(x, -.65, .65, .73, .37, 0x4a4550, 10)
    return b.mesh()


def wheel(q, z, r):
    n = 12
    for i in range(n): a = i * 2 * PI / n; q.beam((0, z), (math.cos(a) * r, z + math.sin(a) * r), .12, .1, MT, out=.1); A = a + PI / n; q.box(math.cos(a) * r - .28, math.cos(a) * r + .28, -.6, 0, z + math.sin(a) * r - .06, z + math.sin(a) * r + .06, 0x9c6a42, .01, rot=('y', -a - PI / 2)); q.beam((math.cos(a) * r * .8, z + math.sin(a) * r * .8), (math.cos(a + 2 * PI / n) * r * .8, z + math.sin(a + 2 * PI / n) * r * .8), .14, .12, MT, out=.1)


def m_church(b, w, d, near, lit):
    W, wall, rf = w - 1.4, 0xf6efe0, 0x5a7f94; h = 6; t = 4.4
    b.box(-w / 2, w / 2, .6, d, 0, .4, ST, .08); b.box(-W / 2, W / 2, 2.4, d - .4, .3, h, wall, .05); b.gablewall(-W / 2, W / 2, 2.4, d - .4, h, 5, wall, 'y'); b.roof(-W / 2, W / 2, 2.4, d - .4, h, 5, rf, .45, .22, 7 if near else 4, .7 if near else 0, 'y', GOLD)
    b.box(-t / 2, t / 2, .8, .8 + t, 0, 11.5, wall, .08); [b.box(-t / 2 - .12, t / 2 + .12, .68, .92 + t, z, z + .3, ST, .06) for z in (.3, 4.6, 8.2, 11.4)]
    b.lathe([(3.3, 11.7), (2.3, 13), (1.2, 16), (.08, 20.4)], 4, [hue(rf, 1), hue(rf, 1.05), hue(rf, 1.12)], (0, .8 + t / 2)) if False else None
    q = b.on(PI / 4, 0, .8 + t / 2); s = q.lathe([(3.45, 11.7), (2.35, 13), (1.15, 16.2), (.06, 20.2)], 4, [hue(rf, .95), hue(rf, 1.05), hue(rf, 1.15)])
    b.blob(0, .8 + t / 2, 20.4, .34, GOLD, sub=1, jag=0, e=.2); f = b.on(0, 0, .8); emblem(f, 'worship', 0, 7.0, 2.0, GOLD, .02); m_door(f, 0, 1.6, 2.8, 0x8a5a35)
    for q, L in sides(b, t, t, 8.7, 0, .8): q.box(L / 2 - .75, L / 2 + .75, -.06, .02, 0, 2.2, ST2, .05); q.box(L / 2 - .55, L / 2 + .55, -.09, -.03, .15, 2.0, 0x3b3440, .02); q.box(L / 2 - .3, L / 2 + .3, -.13, -.05, .5, 1.1, GOLD, .1)
    for s in (0, 1):
        q = b.on(PI / 2 if not s else -PI / 2, W / 2 if not s else -W / 2, 2.4 if not s else d - .4); L = d - 2.8
        for i in range(4): x = L * (i + .5) / 4; q.box(x - .45, x + .45, -.08, .02, 1.6, 4.6, ST2, .05); q.box(x - .3, x + .3, -.12, -.04, 1.75, 4.45, [0x4fa3c8, 0xe59a3c, 0xc75a7a, 0x5fae7a][i], .02, .15 + lit)
        for i in range(5): x = L * i / 4; q.box(x - .25, x + .25, -.7, .02, 0, 4.2, ST, .08); 
    return b.mesh()


def m_hall(b, w, d, near, lit):
    fh, wall, rf, civ = 3.2, 0xf4e6cb, 0xb5553d, CIV['hall']
    # tầng trệt là hàng cột cho chợ họp
    b.box(-w / 2 - .3, w / 2 + .3, -.3, d + .2, 0, .4, ST, .08); b.box(-w / 2 + .4, w / 2 - .4, 2.2, d, .3, fh + .4, ST, .05)
    n = max(4, round(w / 2.9))
    for i in range(n + 1): x = -w / 2 + .35 + (w - .7) * i / n; b.box(x - .3, x + .3, 0, .6, .3, fh + .1, ST, .08); b.box(x - .42, x + .42, -.12, .72, fh - .1, fh + .4, ST2, .06)
    f = b.on(0, 0, 2.2); m_door(f, 0, 1.6, 2.4, civ); b.box(-w / 2, w / 2, 0, d, fh + .3, fh * 2 + .4, wall, .04, shade=(.92, 1.04))
    for i, (q, L) in enumerate(sides(b, w, d, fh + .3)): m = max(3, round(L / 2)); timber(q, L, 0, fh + .1, m, True, [c for c in range(m) if c % 2 == 1]); [m_window(q, .1 + (L - .2) * (c + .5) / m, .9, .95, 1.3, civ if i == 0 else None, i == 0, lit) for c in range(m) if c % 2 == 1]
    z = fh * 2 + .4; b.gablewall(-w / 2, w / 2, 0, d, z, 4.8, wall); b.roof(-w / 2, w / 2, 0, d, z, 4.8, rf, .55, .22, 6, .66 if near else 0, 'x', civ)
    t = 3.4; y = -.2; b.box(-t / 2, t / 2, y, y + t, fh + .3, 13.2, wall, .06); [q.beam((0, zz), (L, zz), .26, .12, MT) for q, L in sides(b, t, t, 0, 0, y) for zz in (z, 10.2, 13.1)]; [q.box(x - .12, x + .12, -.12, .02, fh + .3, 13.2, MT, .02) for q, L in sides(b, t, t, 0, 0, y) for x in (.12, L - .12)]
    for q, L in sides(b, t, t, 0, 0, y): clock(q, L / 2, 11.65, 1.05)
    b.on(PI / 4, 0, y + t / 2).lathe([(3.0, 13.2), (2.0, 14.4), (.9, 16.4), (.06, 18.6)], 4, [hue(civ, .9), hue(civ, 1), hue(civ, 1.12)]); flag(b, 0, y + t / 2, 18.4, 2.2, civ)
    for s in (-1, 1): q = b.on(0, s * w * .33, 0); q.box(-.5, .5, -.32, -.22, fh + .9, fh + 3.1, civ, .03); emblem(q, 'hall', 0, fh + 2.2, .8, GOLD, .3)
    return b.mesh()


def clock(q, x, z, r):
    n = 16; a = np.arange(n) * 2 * PI / n
    for R, y, c in ((r, -.12, GOLD), (r * .84, -.16, 0xfffaf0)): P = np.stack([x + R * np.cos(a), np.full(n, y), z + R * np.sin(a)], 1); q.put(np.concatenate([P, P + [0, .14, 0]]), [(0, i, i + 1) for i in range(1, n - 1)] + [u for i in range(n) for u in ((i, n + i, n + (i + 1) % n), (i, n + (i + 1) % n, (i + 1) % n))], c)
    q.beam((x, z), (x, z + r * .62), .11, .03, INK, 0, out=.16); q.beam((x, z), (x + r * .42, z - r * .16), .11, .03, INK, 0, out=.16)


def flag(b, x, y, z, h, c):
    b.cyl(x, y, z, z + h, .06, 0xe8e2d4, 6); v = [(x + .05, y, z + h - .05), (x + .8, y + .12, z + h - .1), (x + 1.5, y - .06, z + h - .02), (x + .05, y, z + h - .95), (x + .8, y + .12, z + h - 1.0), (x + 1.5, y - .06, z + h - .9)]
    t = [(0, 3, 4), (0, 4, 1), (1, 4, 5), (1, 5, 2)]; b.put(v, t + [q[::-1] for q in t], c)


def m_firetower(b, w, d, near):
    civ = CIV['fire']; h = 11; b.box(-w / 2, w / 2, .5, d, 0, 3.4, ST, .08); q = b.on(0, 0, .5); q.box(-1.6, 1.6, -.12, .02, 0, 2.7, MT2, .05); [q.box(s * .8 - .72, s * .8 + .72, -.18, -.08, 0, 2.55, civ, .03) for s in (-1, 1)]; [q.beam((s * .8 - .62, .2), (s * .8 + .62, 2.35), .14, .04, WHITE, 0, out=.16) for s in (-1, 1)]
    b.box(-w / 2 - .15, w / 2 + .15, .35, d + .15, 3.3, 3.7, ST2, .06); s = 2.0; cy = d * .55
    for sx in (-1, 1):
        for sy in (-1, 1): b.put([(sx * (s + .3) - .16, cy + sy * (s + .3) - .16, 3.6), (sx * (s + .3) + .16, cy + sy * (s + .3) - .16, 3.6), (sx * (s + .3) + .16, cy + sy * (s + .3) + .16, 3.6), (sx * (s + .3) - .16, cy + sy * (s + .3) + .16, 3.6), (sx * s - .14, cy + sy * s - .14, h), (sx * s + .14, cy + sy * s - .14, h), (sx * s + .14, cy + sy * s + .14, h), (sx * s - .14, cy + sy * s + .14, h)], [(0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7)], MT)
    for q, L in sides(b, 2 * s + .4, 2 * s + .4, 3.7, 0, cy - s - .2): q.beam((0, .2), (L, 3.4), .16, .1, MT); q.beam((L, .2), (0, 3.4), .16, .1, MT); q.beam((0, 3.5), (L, 3.5), .2, .14, MT); q.beam((0, 3.8), (L, 7), .16, .1, MT); q.beam((L, 3.8), (0, 7), .16, .1, MT)
    b.box(-s - .7, s + .7, cy - s - .7, cy + s + .7, h - .1, h + .2, 0x9c6a42, .05); [(q.box(0, L, -.06, .06, .9, 1.05, MT, .02), [q.box(x - .06, x + .06, -.05, .05, 0, 1, MT, 0) for x in np.linspace(.1, L - .1, 5)]) for q, L in sides(b, 2 * s + 1.2, 2 * s + 1.2, h + .2, 0, cy - s - .6)]
    [b.box(sx * s - .12, sx * s + .12, cy + sy * s - .12, cy + sy * s + .12, h + .2, h + 2.4, MT, .02) for sx in (-1, 1) for sy in (-1, 1)]; b.on(PI / 4, 0, cy).lathe([(4.1, h + 2.3), (.1, h + 4.8)], 4, civ); b.lathe([(.6, h + 1.0), (.5, h + 1.25), (.3, h + 1.75), (.1, h + 1.9)], 10, GOLD, (0, cy)); emblem(b.on(0, 0, .35), 'fire', 0, 4.6, 1.5, civ, .1)
    return b.mesh()


# ---------------------------------------------------------------- HIỆN ĐẠI
DW = [0xf6f0e4, 0xf4cda8, 0xc3dfcf, 0xbdd6e8, 0xc9705a, 0xead6ac, 0xe9b7ad, 0xa9b6c6]
DR = [0x5b6b80, 0xa85e49, 0x7d6054, 0x4a7070]
GL, GD, TR = 0x7db7da, 0x47739c, 0xfbf8f0
AWN = [0xe2503f, 0x2f9e8f, 0xf0a030, 0x3f7fd0, 0xc9518a, 0x5aa04a]


def d_window(f, x, z, w, h, fr=TR, lit=0, bars=1, sill=True):
    f.box(x - w / 2 - .11, x + w / 2 + .11, -.1, .02, z - .11, z + h + .11, fr, .03); f.box(x - w / 2, x + w / 2, -.12, -.06, z, z + h, 0xffe2a0 if lit else GL, 0, lit, (.72, 1.12))
    for i in range(bars): u = x - w / 2 + w * (i + 1) / (bars + 1); f.box(u - .035, u + .035, -.15, -.08, z, z + h, fr, 0)
    if sill: f.box(x - w / 2 - .2, x + w / 2 + .2, -.24, .02, z - .2, z - .1, fr, .03)


def d_door(f, x, w=1.1, h=2.15, c=0x4a7070, glass=False):
    f.box(x - w / 2 - .13, x + w / 2 + .13, -.12, .02, 0, h + .13, TR, .03); f.box(x - w / 2, x + w / 2, -.17, -.08, .02, h, c, .02)
    f.box(x - w * .3, x + w * .3, -.19, -.14, h * (.15 if glass else .58), h * .9, GL, 0); f.box(x + w * .32, x + w * .42, -.26, -.15, 1.0, 1.1, GOLD, .01)


def parapet(b, w, d, z, c, h=.7, x=0, y=0, cap=TR, floor=None):
    pick = b.r.choice([0x8b919c, 0xa8a49a, 0xb07f68, 0x84a86c, 0x9aa7b4])
    b.box(x - w / 2 + .15, x + w / 2 - .15, y + .15, y + d - .15, z - .05, z + .1, pick if floor is None else floor, 0)
    for i, (q, L) in enumerate(sides(b, w, d, z, x, y)): g = .22 if i % 2 else 0; u = .31 if i % 2 else -.09; q.box(g, L - g, .01, .22, 0, h, c, 0); q.box(u, L - u, -.09, .3, h - .02, h + .16, cap, .03)


def rooftop(b, w, d, z, r, busy=1.0):
    """đồ trên mái: thứ làm hai nhà cùng khuôn nhìn khác nhau từ trên cao"""
    P = [(-w * .24, d * .3), (w * .22, d * .66), (-w * .2, d * .72), (w * .25, d * .28)]; r.shuffle(P)
    for (x, y), k in zip(P, r.sample(['ac', 'tank', 'stair', 'garden', 'solar', 'ac', 'vent'], 4)):
        if r.random() > busy: continue
        if k == 'ac': [(b.box(x + u - .55, x + u + .55, y - .5, y + .5, z + .1, z + .95, 0xdfe3e6, .06), b.cyl(x + u, y, z + .94, z + 1.02, .38, 0x5c6673, 10)) for u in ((-.7, .7) if w > 9 else (0,))]
        elif k == 'tank': b.cyl(x, y, z + .7, z + 2.1, .75, 0x5f9ccf, 12); b.lathe([(.8, z + 2.05), (.1, z + 2.5)], 12, 0x4a7fb0, (x, y)); [b.box(x + u - .07, x + u + .07, y + v - .07, y + v + .07, z, z + .8, 0x6b7280, 0) for u in (-.5, .5) for v in (-.5, .5)]
        elif k == 'stair': b.box(x - 1.2, x + 1.2, y - 1.1, y + 1.1, z, z + 2.3, 0xe9e2d4, .05); b.box(x - 1.35, x + 1.35, y - 1.25, y + 1.25, z + 2.2, z + 2.42, 0x6d7683, .04); d_door(b.on(0, x, y - 1.1, z), 0, .9, 1.9, 0x6d7683)
        elif k == 'garden': b.box(x - 1.3, x + 1.3, y - .8, y + .8, z, z + .4, 0x9c6a4a, .05); [b.blob(x + u, y + r.uniform(-.3, .3), z + .6, .42, r.choice([0x6aa84a, 0x86bb55, 0x4f9150]), sub=0) for u in (-.9, -.3, .3, .9)]
        elif k == 'solar': [b.box(x + u - .55, x + u + .55, y - .75, y + .75, z + .5, z + .58, 0x35598f, .01, rot=('x', .45)) for u in (-.65, .65)]
        else: b.cyl(x, y, z, z + 1.3, .22, 0xb9bfc6, 8); b.lathe([(.36, z + 1.25), (.3, z + 1.5), (.05, z + 1.6)], 8, 0x8b919c, (x, y))


def awning(f, x, w, z, c, n=None, depth=1.2):
    n = n or max(4, round(w / .5)); n += 1 - n % 2
    for i in range(n): a, b_ = x - w / 2 + w * i / n, x - w / 2 + w * (i + 1) / n; k = c if i % 2 == 0 else TR; f.box(a, b_, -depth, 0, z - .06, z + .06, k, 0, rot=('x', .38)); f.box(a, b_, -depth - .04, -depth + .04, z - .52, z - .2, k, 0)


def modern(k, w, d, fl, seed, near=True, lit=0):
    b = B(seed); r = b.r; fh = FLOOR['modern']; civ = CIV[k]; wall = r.choice(DW); h = fl * fh; L_ = lambda: lit * (r.random() < .55)
    if k == 'home':
        rf = r.choice(DR); g = r.random() < .6 and w > 9.5; gw = 3.6 if g else 0; s = 1 if seed % 2 else -1; W = w - gw * .9; cx = -s * gw * .45
        b.box(-w / 2 - .1, w / 2 + .1, -.1, d + .1, 0, .3, 0x9aa0a8, .05); b.box(cx - W / 2, cx + W / 2, 0, d, .25, h + .2, wall, .04, shade=(.93, 1.04))
        for i, (q, L) in enumerate(sides(b, W, d, .2, cx)):
            for x in (.12, L - .12): q.box(x - .12, x + .12, -.05, .02, 0, h, TR, .02)
            for f in range(fl):
                n = max(2, round(L / 3)); dx = L / 2 - w * (.2 if seed % 2 else .03) - cx
                if i == 0 and f == 0: d_door(q, dx, c=r.choice([0xc9513f, 0x3f7f78, 0x4a6fa5, 0xe0a030]))
                for c in range(n):
                    x = L * (c + .5) / n
                    if i == 0 and f == 0 and abs(x - dx) < 1.35: continue
                    d_window(q, x, f * fh + .95, 1.25, 1.2, TR, L_(), 1)
        ax = 'x' if r.random() < .6 else 'y'; span = d if ax == 'x' else W; rise = span * .36; b.gablewall(cx - W / 2, cx + W / 2, 0, d, h + .2, rise, wall, ax); b.roof(cx - W / 2, cx + W / 2, 0, d, h + .2, rise, rf, .5, .2, 6 if near else 3, .9 if near else 0, ax, hue(rf, .75), jit=.04)
        if ax == 'y': d_window(b.on(0, cx, 0, h + .2), 0, rise * .25, .9, .8, TR, L_())
        else: q = b.on(0, cx, .2, h + .2); q.box(-1.1, 1.1, .3, 2.4, 0, 1.5, wall, .03); q.gablewall(-1.1, 1.1, .3, 2.6, 1.45, .9, wall, 'y'); q.roof(-1.1, 1.1, .3, 3.0, 1.45, .9, rf, .25, .14, 2, 0, 'y', hue(rf, .75)); d_window(q.on(0, 0, .3), 0, .35, 1.0, .9, TR, L_())
        if g: gx = s * (w / 2 - gw / 2); b.box(gx - gw / 2, gx + gw / 2, .8, d * .8, .1, 2.9, hue(wall, .95), .04); parapet(b, gw, d * .8 - .8, 2.85, hue(wall, .95), .35, gx, .8); q = b.on(0, gx, .8, .1); q.box(-1.4, 1.4, -.1, .02, 0, 2.3, TR, .03); [q.box(-1.28, 1.28, -.15, -.06, .06 + u * .54, .54 + u * .54, 0xe7e9ec, .03) for u in range(4)]
        q = b.on(0, -w * (.2 if seed % 2 else .03), 0); q.box(-1.5, 1.5, -1.5, 0, 0, .3, 0xc9c3b6, .05); [q.box(u - .09, u + .09, -1.4, -1.2, .3, 2.6, TR, .02) for u in (-1.3, 1.3)]; q.box(-1.7, 1.7, -1.65, .1, 2.55, 2.75, rf, .05)
        b.box(cx + W * .3, cx + W * .3 + .7, d * .6, d * .6 + .7, h, h + rise + 1.0, 0xb0674f, .05); b.box(cx + W * .3 - .08, cx + W * .3 + .78, d * .6 - .08, d * .6 + .78, h + rise + .9, h + rise + 1.12, TR, .03)
        return b.mesh()
    if k == 'worship': return d_chapel(b, w, d, near, lit)
    if k == 'factory': return d_factory(b, w, d, near, lit)
    if k == 'workshop': return d_work(b, w, d, seed, near, lit)
    if k == 'market' or k == 'depot': return d_shed(b, k, w, d, near, lit)
    civs = k in ('hospital', 'school', 'police', 'fire', 'hall')
    if k == 'hospital': wall = 0xfafaf6
    if k == 'school': wall = 0xf8dc8a
    if k == 'police': wall = 0xdfe6f0
    if k == 'fire': wall = 0xc9563f
    if k == 'hall': wall = 0xf3e8d2
    if k == 'office': wall = r.choice([0xdfe6ec, 0xc7d3df, 0xe8dcc6, 0x9db3c6])
    if k == 'inn': wall = r.choice([0xf0d6e8, 0xe7c7b0])
    b.box(-w / 2 - .1, w / 2 + .1, -.1, d + .1, 0, .2, 0x9aa0a8, .04); b.box(-w / 2, w / 2, 0, d, .1, h, wall, .05, shade=(.94, 1.04)); band = civ if civs or k in ('inn', 'office') else r.choice(AWN); front = b.on(0, -w / 2, 0)
    glassy = k == 'office' and r.random() < .6
    for i, (q, L) in enumerate(sides(b, w, d)):
        for f in range(fl):
            z = f * fh
            if i == 0 and (f == 0 or k in ('fire', 'hall')): continue
            if glassy: q.box(.35, L - .35, -.08, .02, z + .7, z + fh - .35, GD if (f + i) % 2 else GL, .02, L_() * .7, (.8, 1.1)); [q.box(x - .05, x + .05, -.13, -.04, z + .7, z + fh - .35, TR, 0) for x in np.linspace(.35, L - .35, max(3, round(L / 1.7)))]; continue
            n = max(2, round(L / (2.6 if k != 'hospital' else 2.4)))
            for c in range(n):
                x = L * (c + .5) / n; d_window(q, x, z + .95, 1.3 if k != 'hospital' else 1.6, 1.35, TR if k != 'shop' else r.choice([TR, TR, 0x5b6b80]), L_(), 1)
                if k in ('flats', 'inn') and i == 0 and (c + seed) % 2 == 0 and f: q.box(x - 1.05, x + 1.05, -1.0, 0, z + .02, z + .2, TR, .03); q.box(x - 1.05, x + 1.05, -1.02, -.92, z + .2, z + 1.0, band, .02); [q.box(x + u - .05, x + u + .05, -1.0, 0, z + .2, z + 1.0, band, 0) for u in (-1.0, 1.0)]; (q.blob(x + .6, -.7, z + .55, .3, 0x6aa84a, sub=0) if r.random() < .6 else None)
            if near and k in ('shop', 'eatery', 'tavern') and i in (1, 3) and f and r.random() < .5: q.box(L * .5 - .45, L * .5 + .45, -.5, 0, z + .3, z + .9, 0xdfe3e6, .04)
        q.box(-.05 - .03 * (i % 2), L + .05 + .03 * (i % 2), -.12 + .02 * (i % 2), .02, fh - .12 - .01 * (i % 2), fh + .16 + .01 * (i % 2), TR if k != 'office' else band, .04)
        if k in ('flats', 'office') and fl > 4: [q.box(-.04 - .03 * (i % 2), L + .04 + .03 * (i % 2), -.1 + .02 * (i % 2), .02, f * fh - .1 - .01 * (i % 2), f * fh + .1 + .01 * (i % 2), TR, .03) for f in range(2, fl)]
    parapet(b, w, d, h, wall, .7 if k != 'fire' else .9, cap=TR, floor=civ if civs else None); rooftop(b, w, d, h, r, .9 if not civs else .5)
    if k in ('shop', 'eatery', 'tavern', 'flats', 'inn', 'office'):
        q = front; q.box(.2, w - .2, -.1, .02, .15, fh - .35, 0x4d5a6c if k != 'eatery' else 0x7a4a3a, .03); m = max(2, round((w - 1.6) / 2)); dx = w / 2; q.box(.4, w - .4, -.14, -.06, .55, fh - .6, 0xffe6a8 if lit else 0x9fd0e6, 0, lit * .8, (.75, 1.1)); [q.box(x - .06, x + .06, -.19, -.06, .3, fh - .5, TR, 0) for x in np.linspace(.4, w - .4, m + 1)]; q.box(.3, w - .3, -.22, .02, .15, .55, band, .03); q.box(dx - .75, dx + .75, -.18, 0, .1, 2.35, TR, .03); q.box(dx - .62, dx + .62, -.22, -.1, .1, 2.24, 0x6fb0d0, 0); q.box(dx - .04, dx + .04, -.26, -.1, .1, 2.24, TR, 0)
        if k in ('shop', 'eatery', 'tavern'): awning(q, w / 2, w - .7, fh - .55, band); q.box(w * .5 - w * .3, w * .5 + w * .3, -.26, .02, fh + .12, fh + .98, band, .05); emblem(q, k, w / 2, fh + .55, .7, TR, .24, .25 * bool(lit)); q.box(w - .75, w - .6, -1.15, 0, fh + 1.0, fh + 1.1, INK, 0); q.box(w - .72, w - .62, -1.15, -.2, fh + .2, fh + 1.0, band, .04); emblem(q.on(PI / 2, w - .63, -.68), k, 0, fh + .6, .62, TR, .02); emblem(q.on(-PI / 2, w - .71, -.68), k, 0, fh + .6, .62, TR, .02)
        else: q.box(w / 2 - 1.8, w / 2 + 1.8, -1.4, .05, fh - .5, fh - .28, band, .05)
        if k == 'tavern': [q.box(w * .5 - w * .3 + u * w * .6 / 6 - .06, w * .5 - w * .3 + u * w * .6 / 6 + .06, -.32, -.2, fh + 1.05, fh + 1.17, GOLD, .02, 1.2) for u in range(7)]
        if k == 'inn': q.box(w - 1.5, w - .5, -.3, .02, fh * 1.5, h + 1.4, civ, .06); [emblem(q, 'inn', w - 1.0, fh * 1.5 + u * 1.3 + .8, .8, TR, .28, .3) for u in range(int((h - fh * 1.2) / 1.3))]
    if k == 'hospital':
        q = front; q.box(0, w, -.14, .02, h - .75, h - .1, civ, .03); q.box(.4, w - .4, -.12, -.04, .5, fh - .5, 0xa8dbe6, 0, lit * .8, (.8, 1.1)); [q.box(x - .06, x + .06, -.17, -.04, .2, fh - .4, TR, 0) for x in np.linspace(.4, w - .4, 10)]; q.box(w / 2 - 4.2, w / 2 + 4.2, -4.4, .1, fh - .35, fh + .1, civ, .08); [q.box(w / 2 + u - .18, w / 2 + u + .18, -4.1, -3.75, 0, fh - .3, TR, .04) for u in (-3.9, 3.9)]; emblem(q, k, w / 2, fh * 2.45 + .2, 3.4, civ, .06, .15)
        # dấu cộng lớn đứng trên mái: đọc được từ độ cao cả thành phố
        z = h + .7; [b.box(-.9, .9, d * .5 - .45, d * .5 + .45, z, z + 4.8, WHITE, .08, .15), b.box(-2.4, 2.4, d * .5 - .47, d * .5 + .47, z + 1.6, z + 3.3, WHITE, .08, .15)]; b.cyl(w * .32, d * .5, h + .12, h + .35, 3.0, 0x7a828f, 20); b.cyl(w * .32, d * .5, h + .34, h + .37, 2.6, 0xf2f0e8, 20); q = b.on(0, w * .32, d * .5, h + .38); q.box(-.3, .3, -1.5, 1.5, 0, .03, civ, 0); q.box(-1.5, 1.5, -.3, .3, 0, .03, civ, 0)
    if k == 'school':
        q = front; q.box(0, w, -.12, .02, fh - .3, fh + .3, 0xc9563f, .04); m = max(4, round(w / 3)); [d_window(q, w * (c + .5) / m, .9, 1.5, 1.4, TR, L_(), 2) for c in range(m) if abs(w * (c + .5) / m - w / 2) > 2.4]; [q.box(w / 2 + s * .7 - .62, w / 2 + s * .7 + .62, -.7, -.5, .1, 2.4, 0xc9563f, .03) for s in (-1, 1)]; q.box(w / 2 - 2.4, w / 2 + 2.4, -.5, .3, .1, h + 1.8, 0xc9563f, .06); q.gablewall(w / 2 - 2.4, w / 2 + 2.4, -.5, .3, h + 1.78, 1.6, 0xc9563f, 'y'); q.box(w / 2 - 2.6, w / 2 + 2.6, -1.8, -.3, 2.7, 2.95, TR, .05); clock(q.on(0, 0, -.5), w / 2, h + 1.2, 1.0); emblem(q.on(0, 0, -.5), k, w / 2, fh + 1.6, 1.7, TR, .02); [q.box(w / 2 + s * .7 - .5, w / 2 + s * .7 + .5, -.76, -.62, .1, 2.3, civ, .02) for s in (-1, 1)]; flag(b, w * .36, -2.2, 0, 7.5, civ)
    if k == 'police':
        q = front; q.box(0, w, -.12, .02, fh + .5, fh + 1.1, civ, .03); [d_window(q, w * u, .8, 1.6, 1.5, TR, L_(), 2) for u in (.14, .32, .84)]; q.box(w * .5, w * .5 + 3, -1.4, 0, 0, .3, 0xc9c3b6, .05); d_door(q, w * .5 + 1.5, 1.5, 2.3, civ, True); q.box(w * .5 - .2, w * .5 + 3.2, -1.7, .1, 2.7, 3.0, civ, .06); q.box(w * .28 - 1.4, w * .28 + 1.4, -.3, .02, h - 1.9, h + 1.1, civ, .1); emblem(q, k, w * .28, h - .4, 2.2, TR, .3, .1); b.box(w * .3 - .8, w * .3 + .8, d * .5 - .2, d * .5 + .2, h + .1, h + .5, INK, .04); b.box(w * .3 - .75, w * .3 - .05, d * .5 - .25, d * .5 + .25, h + .5, h + 1.0, 0x3f7fff, .06, 1.6); b.box(w * .3 + .05, w * .3 + .75, d * .5 - .25, d * .5 + .25, h + .5, h + 1.0, 0xff4a3f, .06, 1.6)
    if k == 'fire':
        q = front; [(q.box(x - 2.1, x + 2.1, -.14, .02, 0, 3.6, TR, .05), [q.box(x - 1.9, x + 1.9, -.2, -.08, .05 + u * .68, .67 + u * .68, civ if u != 3 else 0x9fd0e6, .03) for u in range(5)]) for x in (w * .17 + .3, w * .5 + .2)]; d_door(q, w * .86, 1.1, 2.2, civ); [d_window(q, w * u, fh + 1.05, 1.5, 1.2, TR, L_(), 1) for u in (.17, .5, .84)]; emblem(q, k, w * .335 + .2, fh + 1.65, 1.6, GOLD, .08, .1); tx, ty = w * .3, d * .62; b.box(tx - 1.7, tx + 1.7, ty - 1.7, ty + 1.7, 0, h + 6.2, wall, .06); [q_.box(L / 2 - .7, L / 2 + .7, -.08, .02, h + 3.4, h + 5.4, INK, .03) for q_, L in sides(b, 3.4, 3.4, 0, tx, ty - 1.7)]; b.box(tx - 1.9, tx + 1.9, ty - 1.9, ty + 1.9, h + 6.1, h + 6.5, TR, .06); b.on(PI / 4, tx, ty).lathe([(2.6, h + 6.5), (.1, h + 8.2)], 4, civ)
    if k == 'hall':
        q = front; b.box(-w / 2 - .4, w / 2 + .4, -.6, d + .1, 0, .5, 0xd8d0c0, .06); pw = 10; q.box(w / 2 - pw / 2, w / 2 + pw / 2, -2.6, 0, 0, .7, 0xd8d0c0, .06); q.box(w / 2 - pw / 2 + .6, w / 2 + pw / 2 - .6, -3.6, -2.5, 0, .35, 0xd8d0c0, .06); [b.cyl(u, -2.0, .7, h + .1, .34, TR, 12, .29) for u in np.linspace(-pw / 2 + .7, pw / 2 - .7, 6)]; b.box(-pw / 2, pw / 2, -2.6, .2, h, h + .7, TR, .07); b.gablewall(-pw / 2, pw / 2, -2.5, .4, h + .7, 1.7, TR, 'y'); b.roof(-pw / 2, pw / 2, -2.4, 1, h + .7, 1.7, civ, .2, .2, 2, 0, 'y', civ); emblem(b.on(0, 0, -2.5), k, 0, h + 1.35, 1.1, civ, .02); d_door(q, w / 2, 1.8, 2.7, civ); [d_window(q, x, f * fh + 1.1, 1.3, 1.5, TR, L_()) for f in range(fl) for x in (1.6, 4.1, w - 4.1, w - 1.6)]
        z = h + .7; t = 3.6; cy = d * .5; b.box(-t / 2, t / 2, cy - t / 2, cy + t / 2, h, h + 6, wall, .06); [clock(q_, L / 2, h + 4.4, 1.15) for q_, L in sides(b, t, t, 0, 0, cy - t / 2)]; b.box(-t / 2 - .2, t / 2 + .2, cy - t / 2 - .2, cy + t / 2 + .2, h + 5.8, h + 6.2, TR, .06); b.lathe([(1.7, h + 6.2), (1.6, h + 7.2), (1.2, h + 8.2), (.5, h + 8.9), (.06, h + 9.4)], 14, [hue(civ, .95), hue(civ, 1.05), hue(civ, 1.12), hue(civ, 1.18)], (0, cy)); flag(b, 0, cy, h + 9.3, 2.4, civ)
    return b.mesh()


def d_chapel(b, w, d, near, lit):
    wall, rf = 0xfaf6ea, 0x5b7c94; W = w - 1.5; h = 5.4; b.box(-w / 2, w / 2, 0, d, 0, .35, 0xd8d0c0, .06); b.box(-W / 2, W / 2, 1.4, d - .3, .3, h, wall, .05); b.gablewall(-W / 2, W / 2, 1.4, d - .3, h, 4.4, wall, 'y'); b.roof(-W / 2, W / 2, 1.4, d - .3, h, 4.4, rf, .45, .22, 6, .8 if near else 0, 'y', GOLD); t = 3.4; b.box(-t / 2, t / 2, .3, .3 + t, 0, 11.6, wall, .07); b.box(-t / 2 - .15, t / 2 + .15, .15, .45 + t, 11.4, 11.8, TR, .06)
    b.on(PI / 4, 0, .3 + t / 2).lathe([(2.5, 11.8), (1.2, 14.4), (.06, 18.4)], 4, [hue(rf, 1), hue(rf, 1.12)]); b.blob(0, .3 + t / 2, 18.6, .3, GOLD, jag=0, e=.3); f = b.on(0, 0, .3); emblem(f, 'worship', 0, 6.8, 1.9, GOLD, .02, .1); d_door(f, 0, 1.5, 2.6, 0x7a4a34)
    for q, L in sides(b, t, t, 8.6, 0, .3): q.box(L / 2 - .7, L / 2 + .7, -.06, .02, 0, 2.2, 0xc9c3b6, .04); q.box(L / 2 - .5, L / 2 + .5, -.09, -.03, .15, 2.05, INK, 0); q.box(L / 2 - .3, L / 2 + .3, -.13, -.04, .5, 1.2, GOLD, .08)
    for s in (0, 1):
        q = b.on(PI / 2 if not s else -PI / 2, W / 2 if not s else -W / 2, 1.4 if not s else d - .3); L = d - 1.7
        for i in range(4): x = L * (i + .5) / 4; q.box(x - .5, x + .5, -.1, .02, 1.4, 4.3, TR, .04); q.box(x - .36, x + .36, -.13, -.05, 1.55, 4.15, [0x4fa3c8, 0xe59a3c, 0xc75a7a, 0x5fae7a][i], 0, .15 + lit)
    return b.mesh()


def d_factory(b, w, d, near, lit):
    civ = CIV['factory']; r = b.r; wall = 0xc3b7a6; h = 5.6; W = w * .74; b.box(-w / 2 - .2, w / 2 + .2, -.2, d + .2, 0, .25, 0x9aa0a8, .05); x0 = -w / 2; b.box(x0, x0 + W, 0, d, .2, h, wall, .05); n = 4
    for i in range(n):  # mái răng cưa
        a, c = x0 + W * i / n, x0 + W * (i + 1) / n; v = [(a, 0, h), (c, 0, h), (a, 0, h + 2.5), (a, d, h), (c, d, h), (a, d, h + 2.5)]; b.put(v, [(0, 1, 2), (3, 5, 4)], wall); b.put(v, [(1, 4, 5), (1, 5, 2)], 0x6a7585); b.put(v, [(0, 2, 5), (0, 5, 3)], 0x8cc6de, lit * .5); b.box(a - .12, a + .12, -.1, d + .1, h + 2.4, h + 2.65, civ, .04)
    q = b.on(0, x0, 0); q.box(0, W, -.1, .02, h - .8, h - .1, civ, .03); [(q.box(x - 1.9, x + 1.9, -.12, .02, .1, 4.0, 0x6d7683, .04), [q.box(x - 1.7, x + 1.7, -.18, -.06, .15 + u * .62, .74 + u * .62, 0xdfe3e6, .03) for u in range(6)]) for x in (W * .24, W * .56)]; d_door(q, W * .84, 1.1, 2.2, civ); emblem(q, 'factory', W * .84, 3.6, 1.5, civ, .06)
    ox = x0 + W; ow = w - W; b.box(ox, ox + ow, 1.5, d * .62, .2, 6.8, 0xe6ddca, .05); [d_window(b.on(0, ox, 1.5), ow * u, 1 + f * 3.1, 1.2, 1.3, TR, lit) for u in (.27, .73) for f in (0, 1)]; parapet(b, ow, d * .62 - 1.5, 6.8, 0xe6ddca, .5, ox + ow / 2, 1.5)
    for i, (x, y, H) in enumerate(((ox + ow * .3, d * .8, 17), (ox + ow * .8, d * .8, 14))): b.lathe([(1.0, 0), (.82, H * .6), (.8, H * .6), (.76, H * .74), (.75, H * .74), (.7, H * .88), (.7, H * .88), (.66, H)], 14, [0xd8cfc0, 0xd8cfc0, civ, civ, 0xf5efe2, 0xf5efe2, civ], (x, y)); b.cyl(x, y, H - .1, H + .25, .8, 0x6d7683, 14)
    b.cyl(x0 + 2.2, d + 1.2, 0, 4.5, 1.4, 0xdfe3e6, 14); b.lathe([(1.45, 4.4), (.2, 5.2)], 14, civ, (x0 + 2.2, d + 1.2)); b.cyl(x0 + 2.2, d + 1.2, 2.2, 2.7, 1.45, civ, 14)
    return b.mesh()


def d_shed(b, k, w, d, near, lit):
    civ = CIV[k]; r = b.r; h = 4.6 if k != 'market' else 4.2; wall = 0xf4ead6 if k == 'market' else r.choice([0xb9c3cd, 0xd8c6a8, 0xa9b9ae]); b.box(-w / 2 - .1, w / 2 + .1, -.1, d + .1, 0, .2, 0x9aa0a8, .04); b.box(-w / 2, w / 2, 0, d, .1, h, wall, .05); f = b.on(0, -w / 2, 0)
    if k == 'market':
        b.roof(-w / 2, w / 2, 0, d, h, 2.6, civ, .7, .22, 5, 1.1 if near else 0, 'x', TR); b.gablewall(-w / 2, w / 2, 0, d, h, 2.6, wall); n = max(3, round(w / 5)); [(f.box(x - w / n * .42, x + w / n * .42, -.1, .02, .15, 3.0, 0x5a4a4a, .03), awning(f, x, w / n * .88, 3.05, [civ, 0x2f9e8f, 0xf0a030, 0x3f7fd0, civ][i % 5], None, 1.7), f.box(x - w / n * .36, x + w / n * .36, -1.2, -.2, .2, .85, 0x9c6a42, .04), [f.blob(x - w / n * .3 + u * w / n * .15, -.7, 1.0, .26, r.choice([0xe0653f, 0xf0b93f, 0x8cb04a, 0xd84a5a, 0xf08a3a]), sub=0) for u in range(5)]) for i in range(n) for x in [w * (i + .5) / n]]; f.box(w / 2 - 2.4, w / 2 + 2.4, -.3, .1, h - .5, h + 1.8, civ, .1); emblem(f, k, w / 2, h + .65, 1.7, TR, .3)
    else:
        b.roof(-w / 2, w / 2, 0, d, h, 1.9, 0x6d7a8a, .4, .16, 3, 0, 'x'); b.gablewall(-w / 2, w / 2, 0, d, h, 1.9, wall); n = 3 if w > 15 else 2; [(f.box(x - 1.9, x + 1.9, -.12, .02, .1, 3.5, TR, .04), [f.box(x - 1.72, x + 1.72, -.18, -.06, .12 + u * .66, .76 + u * .66, civ, .03) for u in range(5)]) for i in range(n) for x in [w * (i + .5) / n]]; f.box(0, w, -.12, .02, h - .8, h - .15, civ, .03); f.box(w / 2 - 1.1, w / 2 + 1.1, -.25, .05, h - .7, h + 1.5, civ, .08); emblem(f, k, w / 2, h + .45, 1.6, TR, .24); [b.box(-w / 2 + .3 + i * .95, -w / 2 + 1.1 + i * .95, -1.1, -.3, 0, .8, 0xb98a5a, .04) for i in range(2)]
    return b.mesh()


def d_work(b, w, d, seed, near, lit):
    """Xưởng nhỏ: sáu dáng khối, bốn màu vỏ, sáu màu mái, bốn bộ đồ kèm, lấy từ bốn nét trong hạt giống nên nhà kề nhau luôn khác. Dấu hiệu chung để nhận ra: cửa cuốn, băng màu của xưởng, đồ chất trước nhà."""
    form, shell, accent, kit = traits(seed); civ = CIV['workshop']; wall = [0xb9c3cd, 0xe2cfae, 0x9fb5a6, 0xb5705a][shell]; rf = [0x8a4f42, 0x55707e, 0x6f7f5a, 0x4f5463, 0xb07a45, 0x7d8a94][accent]; side = 1 if seed % 2 else -1; h = [4.6, 4.8, 4.0, 5.0, 4.9, 4.2][form]
    b.box(-w / 2 - .1, w / 2 + .1, -.1, d + .1, 0, .2, 0x9aa0a8, .04); f = b.on(0, -w / 2, 0)
    def gate(x, g=3.5, m=1.9): f.box(x - m, x + m, -.12, .02, .1, g, TR, .04); n = round((g - .3) / .64); [f.box(x - m + .18, x + m - .18, -.18, -.06, .12 + u * .66, .76 + u * .66, 0xdfe3e6, .03) for u in range(n)]
    def band(x0, x1, z): f.box(x0, x1, -.12, .02, z - .8, z - .15, civ, .03); c = (x0 + x1) / 2; f.box(c - 1.1, c + 1.1, -.25, .05, z - .7, z + 1.5, civ, .08); emblem(f, 'workshop', c, z + .45, 1.6, TR, .24)
    if form == 0:  # mái dọc phố
        b.box(-w / 2, w / 2, 0, d, .1, h, wall, .05); b.roof(-w / 2, w / 2, 0, d, h, 1.9, rf, .4, .16, 3, 0, 'x'); b.gablewall(-w / 2, w / 2, 0, d, h, 1.9, wall); [gate(w * u) for u in ((.25, .75) if w <= 15 else (.17, .5, .83))]; band(0, w, h)
    elif form == 1:  # đầu hồi quay ra phố
        q = min(3.2, w * .24); b.box(-w / 2, w / 2, 0, d, .1, h, wall, .05); b.roof(-w / 2, w / 2, 0, d, h, q, rf, .4, .16, 3, 0, 'y'); b.gablewall(-w / 2, w / 2, 0, d, h, q, wall, 'y'); gate(w / 2, 3.7, 2.3); [d_window(f, w * u, 1.2, 1.2, 1.3, TR, lit) for u in (.13, .87)]; f.box(0, w, -.12, .02, h - .6, h - .1, civ, .03); f.box(w / 2 - 1.1, w / 2 + 1.1, -.25, .05, h - .1, h + 2.0, civ, .08); emblem(f, 'workshop', w / 2, h + .95, 1.6, TR, .24)
    elif form == 2:  # gian cao một bên, gian thấp mái bằng một bên
        W = w * .56; x0, x1 = (-w / 2, -w / 2 + W) if side < 0 else (w / 2 - W, w / 2); y0, y1 = (x1, w / 2) if side < 0 else (-w / 2, x0); b.box(x0, x1, 0, d, .1, h + 1.6, wall, .05); b.roof(x0, x1, 0, d, h + 1.6, 1.7, rf, .35, .16, 3, 0, 'y'); b.gablewall(x0, x1, 0, d, h + 1.6, 1.7, wall, 'y'); b.box(y0, y1, .6, d, .1, 3.3, hue(wall, .88), .05); parapet(b, y1 - y0, d - .6, 3.25, hue(wall, .88), .4, (y0 + y1) / 2, .6); gate((x0 + x1) / 2 + w / 2, 3.9, 2.0); band(x0 + w / 2, x1 + w / 2, h + 1.0); d_door(b.on(0, (y0 + y1) / 2 - 1.0, .6), 0, 1.0, 2.1, rf); d_window(b.on(0, (y0 + y1) / 2 + .9, .6), 0, 1.0, 1.4, 1.2, TR, lit)
    elif form == 3:  # mái răng cưa, kính quay một phía
        b.box(-w / 2, w / 2, 0, d, .1, h - .8, wall, .05); n = max(2, round(w / 4.5))
        for i in range(n):
            a, c = -w / 2 + w * i / n, -w / 2 + w * (i + 1) / n; a, c = (a, c) if side > 0 else (c, a); z = h - .8; v = [(a, 0, z), (c, 0, z), (a, 0, z + 1.9), (a, d, z), (c, d, z), (a, d, z + 1.9)]; T = [([(0, 1, 2), (3, 5, 4)], wall, 0), ([(1, 4, 5), (1, 5, 2)], rf, 0), ([(0, 2, 5), (0, 5, 3)], 0x8cc6de, lit * .5)]
            for t, col, e in T: b.put(v, t if side > 0 else [q[::-1] for q in t], col, e)
        [gate(w * u, 3.1) for u in (.26, .74)]; band(0, w, h - .7)
    elif form == 4:  # mái bằng, hộp lấy sáng ở giữa
        b.box(-w / 2, w / 2, 0, d, .1, h, wall, .05); parapet(b, w, d, h, wall, .6); b.box(-w * .3, w * .3, d * .32, d * .68, h, h + 1.3, 0x8cc6de, .04, lit * .4); b.box(-w * .3 - .25, w * .3 + .25, d * .32 - .25, d * .68 + .25, h + 1.3, h + 1.5, rf, .04); gate(w * (.3 if side < 0 else .7), 3.6, 2.2); [d_window(f, w * (.62 if side < 0 else .12) + u * 1.6, 1.3, 1.3, 1.5, TR, lit) for u in range(2)]; band(0, w, h)
    else:  # mái dốc một chiều, cao phía phố
        b.box(-w / 2, w / 2, 0, d, .1, h, wall, .05); v = [(-w / 2, 0, h), (w / 2, 0, h), (w / 2, 0, h + 1.7), (-w / 2, 0, h + 1.7), (w / 2, d, h), (-w / 2, d, h)]; b.put(v, [(0, 1, 2), (0, 2, 3), (1, 4, 2), (0, 3, 5)], wall); o = .4; z = 1.7 / d; b.put([(-w / 2 - o, -o, h + 1.75 + o * z), (w / 2 + o, -o, h + 1.75 + o * z), (w / 2 + o, d + o, h + .05 - o * z), (-w / 2 - o, d + o, h + .05 - o * z), (-w / 2 - o, -o, h + 1.55 + o * z), (w / 2 + o, -o, h + 1.55 + o * z), (w / 2 + o, d + o, h - .15 - o * z), (-w / 2 - o, d + o, h - .15 - o * z)], [(0, 1, 2), (0, 2, 3), (4, 5, 1), (4, 1, 0), (5, 6, 2), (5, 2, 1), (6, 7, 3), (6, 3, 2), (7, 4, 0), (7, 0, 3)], rf); [gate(w * u, 3.3) for u in ((.25, .75) if w <= 15 else (.17, .5, .83))]; band(0, w, h + .7)
    x = side * (w / 2 - 1.2)  # đồ kèm: thùng gỗ, ống khói, bồn, đống gỗ
    if kit == 0: [b.box(x - .4 - i * .95 * side, x + .4 - i * .95 * side, -1.1, -.3, j * .82, .8 + j * .82, 0xb98a5a, .04) for i in range(3) for j in range(2 - (i > 1))]
    elif kit == 1: b.cyl(-x, d * .8, 0, h + 4.6, .42, 0xb0674f, 12); b.cyl(-x, d * .8, h + 4.2, h + 4.7, .5, 0x4a4650, 12); b.box(x - .4, x + .4, -1.1, -.3, 0, .8, 0xb98a5a, .04)
    elif kit == 2: b.cyl(x, -.95, 0, 1.15, .42, 0x3f7fa8, 12); b.cyl(x - .95 * side, -.95, 0, 1.15, .42, 0xd98a35, 12); b.cyl(x - 1.9 * side, -.95, 0, 1.15, .42, 0x3f7fa8, 12)
    else: [b.box(x - .95, x + .95, -1.15 + i * .26 + j * .12, -.92 + i * .26 + j * .12, j * .24, .22 + j * .24, [0xc49a62, 0xa9845a][(i + j) % 2], .02) for j in range(4) for i in range(4 - j)]
    return b.mesh()


# ---------------------------------------------------------------- TƯƠNG LAI
SH, SH2, FG, FD = 0xfbfaf8, 0xe3e6f0, 0x86d9e8, 0x4a9cc4
ACC = [0xffab98, 0xa5dc7c, 0xf7b6cb, 0xe8d3a6, 0xa9d6f2, 0xb9e8d2]  # nhà dân dùng tông nhạt; tông đậm để dành cho việc công (CIV)
LUX = 0x8ffcf0
# vỏ nhà dân tương lai: trắng, cát, bạc hà, oải hương; mỗi màu kèm màu vành sàn
SHELL = [(0xfbfaf8, 0xe3e6f0), (0xf6dcc2, 0xe6c6aa), (0xc6e8de, 0xa9d2c8), (0xd8cdf0, 0xbdb0de)]
def traits(s): return s % 6, s // 6 % 4, s // 24 % 6, s // 144 % 4  # đúng thứ tự của citygen/look.ts


def leaf(b, x, y, z, r, c=None):
    b.blob(x, y, z, r, c or b.r.choice([0x5fc08a, 0x3fae8a, 0x8fd46a, 0xf08fb0]), (1, 1, .8), .14, 0 if r < .45 else 1)


def f_floor(b, w, d, z, h, x, y, a, acc, p=3.2, n=24, lit=0, glow=False, terrace=0.0, shell=None):
    shell = SH if shell is None else shell
    """một tầng: vành sàn trắng dày, dải kính lùi vào, vạch sáng"""
    R = lambda k, zz: ring(w * k, d * k, zz, n, p, x, y, a)
    b.loft([R(.99, z), R(1.04, z + .12), R(1.04, z + .5), R(1.0, z + .62), R(.93, z + .64)], [SH2, shell, shell, shell], top=False, bottom=True)
    if glow: b.loft([R(1.045, z + .2), R(1.045, z + .36)], acc, .9, top=False)
    b.loft([R(.93, z + .62), R(.93, z + h * .55), R(.93, z + h)], [FD, FG], [lit * .6, lit * .6], top=False)
    b.loft([R(.93, z + h - .03), R(.92, z + h - .02)], SH2)
    m = n // 2
    for i in range(m): q = R(.95, 0)[i * 2]; an = math.atan2(q[1] - y, q[0] - x); b.on(an, q[0], q[1]).box(-.06, .06, -.08, .08, z + .6, z + h, shell, 0)
    if terrace:
        for i in range(n):
            if b.r.random() < terrace: q = R(.985, 0)[i]; leaf(b, q[0], q[1], z + .8, b.r.uniform(.3, .5))


def f_door(b, y, c, w=1.5, h=2.3):
    b.box(-w / 2 - .3, w / 2 + .3, y - .35, y + .8, 0, h + .35, SH, .14); b.box(-w / 2, w / 2, y - .42, y - .2, .05, h, 0x9fe9ef, .06, .25); b.box(-w / 2 - .12, w / 2 + .12, y - .45, y - .3, h + .02, h + .16, c, .03, 1.2); b.box(-w / 2 - .5, w / 2 + .5, y - 1.6, y, 0, .14, SH2, .05)


def dome(b, x, y, z, r, c, k=.8, n=20, m=4, e=0.0, sy=1.0, bands=None):
    P = [(r * math.cos(i / m * PI / 2), z + r * k * math.sin(i / m * PI / 2)) for i in range(m)] + [(r * .03, z + r * k)]
    b.lathe(P, n, bands or [hue(c, .92 + .05 * i) for i in range(m)], (x, y), e, sy=sy)


def future(k, w, d, fl, seed, near=True, lit=0):
    global SH, SH2
    b = B(seed); r = b.r; fh = FLOOR['future']; form, shell, accent, roof = traits(seed); acc = ACC[accent]; civ = CIV[k]; cy = d / 2; SH, SH2 = SHELL[shell if k in ('home', 'flats', 'shop', 'eatery', 'workshop', 'office') else 0]
    if k == 'home':  # vỏ sò trên bệ, ban công cây
        s = 1 if roof % 2 else -1; v = form; b.loft([ring(w, d, 0, 24, 3.6, 0, cy), ring(w, d, .3, 24, 3.6, 0, cy)], SH2)
        W, D = w * .92, d * .9
        if v == 0:
            f_floor(b, W, D, .2, 2.9, 0, cy, 0, acc, 3, 24, lit, True, .15); z = 3.1; b.loft([ring(W * 1.02, D * 1.02, z, 24, 3, 0, cy), ring(W * 1.05, D * 1.05, z + .35, 24, 3, 0, cy), ring(W * .92, D * .92, z + 1.2, 24, 2.6, 0, cy), ring(W * .6, D * .6, z + 2.0, 24, 2.2, 0, cy), ring(W * .12, D * .12, z + 2.35, 24, 2, 0, cy)], [SH, SH, SH, hue(SH, 1.02)]); q = ring(W * .8, D * .8, 0, 8, 2.4, 0, cy); [b.on(math.atan2(p[1] - cy, p[0]), p[0], p[1], z + 1.35).box(-.5, .16, -.42, .42, -.2, .45, FG, .12, lit * .7) for i, p in enumerate(q) if i % 2]
        elif v == 1:
            f_floor(b, W, D, .2, 2.9, 0, cy, 0, acc, 4, 24, lit, True, .1); f_floor(b, W * .66, D * .72, 3.1, 2.7, s * W * .14, cy + .6, 0, acc, 3, 20, lit, False, 0); b.loft([ring(W * .7, D * .76, 5.8, 20, 3, s * W * .14, cy + .6), ring(W * .74, D * .8, 6.1, 20, 3, s * W * .14, cy + .6), ring(W * .5, D * .5, 6.5, 20, 2.4, s * W * .14, cy + .6)], [SH, acc]); [leaf(b, -s * W * .3 + r.uniform(-.8, .8), cy + r.uniform(-D * .3, D * .3), 4.1, r.uniform(.45, .8)) for _ in range(6)]; b.loft([ring(W * .24, D * .6, 3.7, 14, 3, -s * W * .33, cy), ring(W * .24, D * .6, 3.86, 14, 3, -s * W * .33, cy)], 0x7cc98a)
        elif v == 3:  # khối trên vươn ra ngoài khối dưới, mái cỏ
            f_floor(b, W * .62, D * .8, .2, 2.9, s * W * .16, cy, 0, acc, 6, 20, lit, False, 0); f_floor(b, W, D * .74, 3.1, 2.7, -s * W * .02, cy + .3, 0, acc, 7, 24, lit, True, .1); b.loft([ring(W * .98, D * .72, 5.8, 24, 7, -s * W * .02, cy + .3), ring(W * .98, D * .72, 6.15, 24, 7, -s * W * .02, cy + .3)], [acc]); b.loft([ring(W * .9, D * .64, 6.15, 20, 7, -s * W * .02, cy + .3), ring(W * .9, D * .64, 6.3, 20, 7, -s * W * .02, cy + .3)], 0x7cc98a); [leaf(b, r.uniform(-W * .35, W * .35), cy + r.uniform(-D * .2, D * .2), 6.6, r.uniform(.4, .75)) for _ in range(5)]
        elif v == 4:  # nhà vành khăn quanh giếng trời kính
            R = min(W, D) * .5; f_floor(b, W * .98, D * .98, .2, 2.7, 0, cy, 0, acc, 2.1, 26, lit, True, .06); b.loft([ring(W * .98, D * .98, 2.9, 26, 2.1, 0, cy), ring(W * 1.04, D * 1.04, 3.25, 26, 2.1, 0, cy), ring(W * .62, D * .62, 3.5, 26, 2, 0, cy)], [acc, SH]); dome(b, 0, cy, 3.45, R * .6, FG, .7, 20, 5, lit * .5, bands=[FG, SH, FG, FG, SH])
        elif v == 5:  # ba bậc thềm lùi dần, bậc nào cũng trồng cây
            for i in range(3): q = 1 - .24 * i; y = cy + D * .11 * i; f_floor(b, W * q, D * (1 - .22 * i), .2 + i * 2.5, 2.5, s * W * .06 * i, y, 0, acc, 5, 22, lit, i == 1, .22); 
            b.loft([ring(W * .54, D * .58, 7.7, 20, 5, s * W * .12, cy + D * .22), ring(W * .58, D * .62, 8.05, 20, 5, s * W * .12, cy + D * .22)], acc)
        else:
            for i, (x, R, H) in enumerate(((-s * W * .2, D * .46, 1.0), (s * W * .26, D * .33, .95))): b.lathe([(R, .2), (R * 1.02, 1.4)], 22, SH, (x, cy)); b.lathe([(R * 1.03, 1.35), (R * 1.03, 1.6)], 22, acc, (x, cy), .9, False); dome(b, x, cy, 1.6, R, SH, .82, 22, 5, bands=[FG if i == 0 else SH, SH, hue(SH, 1.02), hue(SH, 1.02), acc])
        f_door(b, .35 if v == 2 else .55, acc); return b.mesh()
    if k in ('flats', 'office', 'inn'):
        W, D = w * .94, d * .94; p, step, tw, tp = [(2.1, 0, 0, .012), (5, 3, 0, 0), (3, 0, .085, 0), (7, 4, 0, .012), (3, 3, -.05, 0), (2.1, 4, .05, .03)][form]; W *= [1, 1, 1, .84, 1, .92][form]; n = 24; b.loft([ring(w, d, 0, n, 4, 0, cy), ring(w, d, .3, n, 4, 0, cy)], SH2); z = .2
        for f in range(fl):
            s = 1 - tp * f - (.16 * (f // step) if step and fl > 5 else 0); s = max(.5, s); f_floor(b, W * s, D * s, z, fh, 0, cy, tw * f, acc if k != 'inn' else civ, p, n, lit, f % 3 == 0, (.34 if k == 'flats' else .1), acc if form in (1, 3) and f % 3 == 1 else SH); z += fh
        s = max(.5, 1 - tp * fl - (.16 * ((fl - 1) // step) if step and fl > 5 else 0)); a = tw * fl; b.loft([ring(W * s, D * s, z, n, p, 0, cy, a), ring(W * s * 1.05, D * s * 1.05, z + .3, n, p, 0, cy, a), ring(W * s * .9, D * s * .9, z + .5, n, p, 0, cy, a)], [SH, SH2]); top = ['garden', 'dome', 'spire', 'pad'][roof]
        if top == 'garden': b.loft([ring(W * s * .82, D * s * .82, z + .5, n, p, 0, cy, a), ring(W * s * .82, D * s * .82, z + .62, n, p, 0, cy, a)], 0x7cc98a); [leaf(b, r.uniform(-W, W) * s * .28, cy + r.uniform(-D, D) * s * .28, z + 1.1, r.uniform(.6, 1.1)) for _ in range(6)]
        elif top == 'dome': dome(b, 0, cy, z + .5, min(W, D) * s * .36, FG, .85, 18, 4, lit * .5, bands=[FG, SH, FG, SH])
        elif top == 'spire': b.lathe([(W * s * .2, z + .5), (W * s * .1, z + 2.2), (.12, z + 6)], 12, [SH, SH], (0, cy)); b.lathe([(W * s * .24, z + 1.0), (W * s * .24, z + 1.2)], 14, acc, (0, cy), 1, True); b.blob(0, cy, z + 6.2, .35, acc, jag=0, e=2)
        else: b.cyl(0, cy, z + .4, z + .75, min(W, D) * s * .4, 0x8791b0, 20); b.lathe([(min(W, D) * s * .36, z + .76), (min(W, D) * s * .32, z + .77)], 20, acc, (0, cy), 1.2)
        f_door(b, .45, acc if k != 'inn' else civ, 2.0, 2.4)
        if k == 'inn': q = b.on(0, 0, .2); emblem(q, 'inn', 0, fh * 1.62, 1.7, civ, .2, .6)
        return b.mesh()
    base = lambda: b.loft([ring(w, d, 0, 28, 4, 0, cy), ring(w, d, .3, 28, 4, 0, cy)], SH2)
    if k == 'hospital':  # hai khối giao nhau thành dấu cộng khi nhìn từ trên, viền sáng ngọc
        base(); A = dict(p=5, n=24, lit=lit)
        for f in range(fl): f_floor(b, w * .92, d * .5, .2 + f * fh, fh, 0, cy, 0, civ, glow=f == fl - 1 or f == 0, **A); f_floor(b, w * .36, d * .92, .23 + f * fh, fh, 0, cy, 0, civ, glow=f == fl - 1 or f == 0, **A)
        z = .2 + fl * fh; [b.loft([ring(a, c, z, 24, 5, 0, cy), ring(a * 1.03, c * 1.03, z + .35 + u, 24, 5, 0, cy)], SH) for a, c, u in ((w * .92, d * .5, 0), (w * .36, d * .92, .03))]; b.box(-w * .36, w * .36, cy - d * .13, cy + d * .13, z + .3, z + .66, civ, .06, .35); b.box(-w * .1, w * .1, cy - d * .36, cy + d * .36, z + .3, z + .69, civ, .06, .35); f_door(b, .5, civ, 3, 2.6); q = b.on(0, 0, d * .04); emblem(q, k, 0, fh * 2.6, 2.6, civ, .25, .8); return b.mesh()
    if k == 'school':
        base(); [f_floor(b, w * .92, d * .9, .2 + f * fh, fh, 0, cy, 0, civ, 3.4, 28, lit, True, .1) for f in range(fl)]; z = .2 + fl * fh; b.loft([ring(w * .92, d * .9, z, 28, 3.4, 0, cy), ring(w * .96, d * .94, z + .35, 28, 3.4, 0, cy)], civ); b.loft([ring(w * .84, d * .8, z + .35, 28, 3.4, 0, cy), ring(w * .84, d * .8, z + .5, 28, 3.4, 0, cy)], 0x7cc98a); [dome(b, x, cy, z + .5, R, c, .8, 18, 4, bands=[c, SH, c, SH]) for x, R, c in ((-w * .27, 2.6, civ), (w * .02, 3.4, FG), (w * .3, 2.3, 0xff8a6b))]; [leaf(b, r.uniform(-w * .38, w * .38), cy + r.choice([-1, 1]) * d * .32, z + .9, r.uniform(.4, .7)) for _ in range(8)]; f_door(b, .5, civ, 2.6, 2.6); emblem(b.on(0, 0, d * .02), k, 0, fh * 1.6, 1.9, civ, .2, .5); return b.mesh()
    if k == 'worship':  # quả cầu sáng trong hai vòm giao nhau
        base(); b.cyl(0, cy, .3, .8, w * .42, SH, 24); H = 9.5
        for a in (PI / 4, -PI / 4):
            q = b.on(a, 0, cy); n = 14
            for i in range(n): t0, t1 = i / n * PI, (i + 1) / n * PI; R = w * .42; P = [(R * math.cos(t), .6 + H * math.sin(t)) for t in (t0, t1)]; L = math.dist(*P); an = math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]); mx, mz = np.mean(P, 0); q.box(mx - L / 2 - .1, mx + L / 2 + .1, -.5, .5, mz - .28, mz + .28, SH if i % 2 else hue(SH, .97), .08, rot=('y', -an), shade=None)
        b.blob(0, cy, 4.6, 2.3, GOLD, jag=0, sub=2, e=1.1, grad=(.9, 1.1)); b.lathe([(2.0, .8), (1.2, 1.4), (1.0, 2.4)], 16, SH2, (0, cy)); b.lathe([(w * .43, .5), (w * .43, .68)], 24, GOLD, (0, cy), 1, False); return b.mesh()
    if k == 'hall':
        base(); z = .2; W, D = w * .9, d * .9; [f_floor(b, W * (1 - .1 * f), D * (1 - .1 * f), .2 + f * fh, fh, 0, cy, .06 * f, civ, 2.4, 28, lit, f % 2 == 0, .2) for f in range(fl)]; z += fl * fh; s = 1 - .1 * fl; b.loft([ring(W * s, D * s, z, 24, 2.4, 0, cy), ring(W * s * 1.1, D * s * 1.1, z + .4, 24, 2.4, 0, cy), ring(W * s * .5, D * s * .5, z + 2.4, 24, 2, 0, cy), ring(W * s * .1, D * s * .1, z + 9, 24, 2, 0, cy)], [SH, civ, SH]); [b.lathe([(R, z + h_), (R, z + h_ + .3)], 24, civ, (0, cy), .9, False) or b.lathe([(R - .3, z + h_ + .3), (R - .3, z + h_), (R, z + h_)], 24, SH, (0, cy), 0, False) for R, h_ in ((3.4, 3.4), (2.4, 5.0))]; b.blob(0, cy, z + 9.2, .5, GOLD, jag=0, e=2); f_door(b, .6, civ, 3, 2.7); emblem(b.on(0, 0, d * .05), k, 0, fh * 1.7, 2.2, civ, .2, .6); return b.mesh()
    if k == 'police':
        base(); [f_floor(b, w * .86, d * .86, .2 + f * fh, fh, 0, cy, 0, civ, 6, 24, lit, True, 0, SH) for f in range(fl)]; z = .2 + fl * fh; b.loft([ring(w * .86, d * .86, z, 24, 6, 0, cy), ring(w * .92, d * .92, z + .4, 24, 6, 0, cy), ring(w * .5, d * .5, z + 1.6, 24, 4, 0, cy)], [civ, SH]); b.lathe([(1.4, z + 1.5), (1.4, z + 2.3)], 16, 0x5fa0ff, (0, cy), 1.4); f_door(b, .8, civ, 2.4, 2.5); emblem(b.on(0, 0, d * .07), k, 0, fh * 1.95, 2.6, civ, .22, .6); return b.mesh()
    if k in ('fire', 'depot'):
        base(); n = 3 if k == 'depot' else 2; W = w * .92 / n
        for i in range(n):
            x = -w * .46 + W * (i + .5); m = 12; P = lambda y, s=1: np.array([(x + W * .48 * s * math.cos(PI - t * PI / m), y, .2 + (5.4 if k == 'fire' else 4.8) * s * math.sin(t * PI / m)) for t in range(m + 1)])
            A, C = P(d * .06), P(d * .94); v = np.concatenate([A, C]); b.put(v, [u for t in range(m) for u in ((t, t + 1, m + 2 + t), (t, m + 2 + t, m + 1 + t))], np.array([[hue(civ if 3 < t // 2 < 8 and t // 2 % 2 == 0 else SH, 1)] * 3 for t in range(2 * m)])); I = P(d * .1, .84); b.put(np.concatenate([A, I]), [u for t in range(m) for u in ((t, m + 1 + t, m + 2 + t), (t, m + 2 + t, t + 1))], SH); b.put(I, [(0, t + 1, t) for t in range(1, m)], hue(civ, .85), 0); E = P(d * .94); b.put(E, [(0, t, t + 1) for t in range(1, m)], SH2); [b.box(x - W * .38, x + W * .38, d * .085, d * .11, .3 + u * .9, .42 + u * .9, SH, 0, .3) for u in range(3)]
            b.box(x - .9, x + .9, d * .02, d * .1, 4.4 if k == 'depot' else 5.0, 4.9 if k == 'depot' else 5.6, civ, .08, .5)
        b.cyl(0, cy + d * .1, 4.6, 6.0, 1.4, SH, 16); b.cyl(0, cy + d * .1, 6.0, 6.3, 2.8, SH2, 22); b.lathe([(2.5, 6.31), (2.1, 6.32)], 22, civ, (0, cy + d * .1), 1); emblem(b.on(0, 0, d * .03), k, 0, 6.0 if k == 'fire' else 5.6, 2.0, civ, 0, .5); return b.mesh()
    if k == 'factory':
        base(); f_floor(b, w * .92, d * .5, .2, 4.4, 0, d * .32, 0, civ, 5, 28, lit, True, 0); b.loft([ring(w * .92, d * .5, 4.6, 28, 5, 0, d * .32), ring(w * .96, d * .54, 5.0, 28, 5, 0, d * .32), ring(w * .8, d * .36, 5.5, 28, 5, 0, d * .32)], [civ, SH]); [(b.lathe([(R, .2), (R * 1.02, H * .72), (R * .9, H * .86), (R * .5, H), (R * .5, H + .5)], 18, [SH, SH, civ, SH2], (x, d * .76)), b.lathe([(R * 1.05, H * .3), (R * 1.05, H * .4)], 18, civ, (x, d * .76), .8, False), b.lathe([(R * 1.04, H * .55), (R * 1.04, H * .59)], 18, LUX, (x, d * .76), 1, False)) for x, R, H in ((-w * .34, 2.7, 11), (-w * .08, 2.3, 8.5), (w * .15, 2.3, 9.5), (w * .36, 2.5, 12.5))]; b.box(-w * .36, w * .38, d * .73, d * .79, 5.6, 6.3, civ, .2); f_door(b, d * .07, civ, 3, 2.7); emblem(b.on(0, 0, d * .06), k, 0, 6.6, 2.2, civ, .1, .4); return b.mesh()
    # shop, eatery, tavern, market, workshop: mái cánh hoa trên khối kính, bảng hiệu sáng
    base(); W, D = w * .9, d * .88; c = civ if k != 'shop' else acc; P_ = [3.4, 7, 2.2][form % 3]; f_floor(b, W, D, .2, 3.1, 0, cy, 0, c, P_, 24, lit or .25, True, .08); z = 3.3
    if k in ('market', 'workshop'):
        n = 5 if k == 'market' else 2 + form % 3; [b.loft([ring(W / n * 1.02, D * 1.04, z, 14, 4, -W / 2 + W * (i + .5) / n, cy), ring(W / n * 1.02, D * 1.04, z + .4, 14, 4, -W / 2 + W * (i + .5) / n, cy), ring(W / n * .7, D * .8, z + 1.5, 14, 3, -W / 2 + W * (i + .5) / n, cy), ring(W / n * .1, D * .4, z + 1.9, 14, 2, -W / 2 + W * (i + .5) / n, cy)], [SH, c if (i + form // 3) % 2 == 0 else SH, SH if (i + form // 3) % 2 == 0 else c]) for i in range(n)]
        if k == 'workshop' and form > 2: [b.cyl(-W * .3 + W * .3 * q, cy + D * .3, 3.2, 6.4 + q * .5, .42, SH2, 12) for q in range(form - 2)]
    else:
        for f in range(1, fl): f_floor(b, W * .78, D * .78, z, 2.9, W * .05, cy + .6, 0, c, P_, 20, lit, False, .2); z += 2.9
        q = .8 if fl > 1 else 1; X, Y = (W * .05, cy + .6) if fl > 1 else (0, cy)
        if form >= 4: b.loft([ring(W * q, D * q, z, 24, P_, X, Y), ring(W * q * 1.06, D * q * 1.06, z + .4, 24, P_, X, Y)], c); dome(b, X, Y, z + .4, min(W, D) * q * .42, FG if form == 4 else SH, .75, 20, 4, lit * .4, bands=[FG, SH, FG, SH] if form == 4 else [SH, c, SH, SH])
        elif form >= 2: b.loft([ring(W * q, D * q, z, 24, P_, X, Y), ring(W * q * 1.05, D * q * 1.05, z + .45, 24, P_, X, Y)], c); b.loft([ring(W * q * .9, D * q * .9, z + .45, 20, P_, X, Y), ring(W * q * .9, D * q * .9, z + .6, 20, P_, X, Y)], 0x7cc98a); [leaf(b, X + r.uniform(-W, W) * q * .3, Y + r.uniform(-D, D) * q * .28, z + .95, r.uniform(.35, .7)) for _ in range(5)]
        else: b.loft([ring(W * q, D * q, z, 24, 3, X, Y), ring(W * q * 1.12, D * q * 1.12, z + .4, 24, 3, X, Y), ring(W * q * .7, D * q * .7, z + .9, 24, 2.4, X, Y), ring(W * q * .2, D * q * .2, z + 1.1, 24, 2, X, Y)], [SH, c, SH])
        if r.random() < .6: [leaf(b, X + r.uniform(-W, W) * .22, Y + r.uniform(-D, D) * .22, z + 1.4, r.uniform(.4, .8)) for _ in range(4)]
    f_door(b, .5, c, 2, 2.4); b.cyl(0, .1, 3.0, 5.2, .1, SH2, 6) if False else None; q = b.on(0, 0, .2); q.box(-1.0, 1.0, -.2, 0, 3.55, 5.35, c, .2); emblem(q, k, 0, 4.45, 1.35, WHITE, .2, .5); q.box(-.12, .12, -.05, .3, 3.0, 3.7, SH2, .02)
    return b.mesh()


def house(b, era, near=True, lit=0):
    return dict(medieval=medieval, modern=modern, future=future)[era](b['kind'], b['w'], b['d'], b['floors'], b['seed'], near, lit)
