"""Bản gọn của những món hay lặp hàng chục lần trên một tầng: ghế họp, bàn giấy, kệ hàng, quầy rau. Chỉ dùng ở mức `low` khi tầng vượt trần.
Cùng tên, cùng cỡ, cùng màu với bản gốc ở ngoi.py, ban.py, tiem.py; chỉ giữ khối lớn nên đứng cách 6 m vẫn ra đúng món."""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _do import *  # noqa: E402,F401,F403
from _do import _kit  # noqa: E402,F401
from ngoi import NGA  # noqa: E402
H = .75


def b(*a, c=0, m=WOOD, no='d', **k):
    return bx(*a, c, m, 0, no=no, **k)


def chan(x, y, h, w, c, m=WOOD, dy=0):
    return posts([((sx * x, sy * y, h), (sx * (x + .03), sy * (y + .03) + dy, 0), w, w * .8) for sx in (-1, 1) for sy in (-1, 1)], c, m, 3)


def chair_s(c=0x4a2c20):
    k = _kit.curve([(-.15, .15, .45), (-.185, .21, .78), (0, .25, .95), (.185, .21, .78), (.15, .15, .45)], 1)
    return [spin(0, 0, [(.21, .44), (.205, .482)], 0x9a7446, 7, STRAW), chan(.15, .15, .45, .034, c), tag(sweep(k, .018, c, 3, cap=False), WOOD, 1)]


def chair_o():
    return [b(-.24, .24, -.03, .03, .03, .08, c=DGREY, m=METAL), b(-.03, .03, -.24, .24, .03, .08, c=DGREY, m=METAL), posts([((0, 0, .07), (0, 0, .43), .05, .05)], DGREY, METAL, 3), b(-.23, .23, -.22, .21, .41, .495, c=0x4a4f55, m=CLOTH, t=1, no=''), bx(-.2, .2, .2, .25, .54, .98, 0x4a4f55, CLOTH, 0, no='', t=1), posts([((0, .21, .44), (0, .25, .6), .05, .05)], INK, PLAIN, 3)]


def vo(c, m, w):
    v = [(x * k, y, z) for y, z, k in ((-.2, .47, .92), (.13, .46, 1), (.2, .62, 1), (.25, .86, .8)) for x in (-w, w)]
    return tag(mesh(v, [(0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 7, 6), (2, 3, 1, 0), (4, 5, 3, 2), (6, 7, 5, 4)], c, angle=50, shade=S), m, 0)


def chair_p():
    return [vo(0x62778a, GLOSS, .21), chan(.17, .14, .465, .028, STEEL, METAL)]


def chair_f():
    return [vo(PEARL, GLOSS, .225), b(-.19, .19, -.19, .13, .465, .49, c=0x8a9a80, m=CLOTH, t=1), spin(0, 0, [(.2, 0), (.04, .05), (.04, .36), (.1, .465)], ASH, 6, WOOD, ang=60, top=False)]


def den(x, y, c=0x2f6b4c):
    return [posts([((x, y, H), (x, y, H + .3), .03, .03)], BRASS, METAL, 3), b(x - .15, x + .15, y - .06, y + .06, H + .28, H + .36, c=c, m=GLOW, top=.75)]


def giay_s(c=0x6a432b):
    o = [b(-.72, .72, -.35, .35, H - .045, H, c=c, no='')] + [b(s * .5 - .2, s * .5 + .2, -.32, .33, .0, H - .045, c=shade(c, .92), g=1) for s in (-1, 1)]
    v = [(x, y, H + z) for x in (-.72, .72) for y, z in ((-.35, 0), (-.35, .42), (-.14, .42), (.02, .32))]
    o += [tag(mesh(v, [(0, 1, 2, 3), (7, 6, 5, 4), (1, 5, 6, 2), (2, 6, 7, 3), (0, 4, 5, 1), (3, 7, 4, 0)], c, angle=40, shade=S), WOOD, 0), many([(-.3, .3, .0, .28, H, H + .012)], 0xd8ceb4, PAPER)]
    return o + [posts([((.5, .05, H), (.5, .05, H + .2), .04, .03)], BRASS, METAL, 3), spin(.5, .05, [(.085, H + .2), (.03, H + .42)], 0xffdfa6, 5, GLOW, top=False)]


def giay_d(c=0x654129):
    o = [b(-.73, .73, -.36, .36, H - .04, H, c=c, no='')] + [b(s * .53 - .18, s * .53 + .18, -.33, .33, 0, H - .04, c=shade(c, .92), g=1) for s in (-1, 1)]
    return o + den(.5, -.16) + [b(-.2, .16, -.12, .16, H, H + .13, c=INK, m=GLOSS, top=.8), b(-.12, .08, -.06, -.05, H + .12, H + .3, c=WHITE, m=PAPER), b(.38, .62, .0, .32, H, H + .05, c=0xd9d2c0, m=PAPER), b(-.6, -.44, -.18, -.06, H, H + .13, c=INK, m=GLOSS, top=.7)]


def man(x, y, w=.56, h=.33, c=0x3b4f5a, ang=0):
    return [b(x - w / 2, x + w / 2, y - .015, y + .015, H + .14, H + .14 + h, c=INK, m=PLAIN), many([(x - w / 2 + .015, x + w / 2 - .015, y + .016, y + .018, H + .155, H + .125 + h)], c, SCREEN, no='dufrl'), posts([((x, y, H), (x, y, H + .16), .06, .05)], INK, METAL, 3)]


def giay_m():
    return [b(-.73, .73, -.36, .36, H - .03, H, c=LOAK, no='')] + [b(s * .58 - .035, s * .58 + .035, -.3 if z else -.05, .3 if z else .05, 0, .035 if z else H - .03, c=WHITE, m=METAL) for s in (-1, 1) for z in (0, 1)] + man(-.27, -.13) + man(.28, -.13, c=0x6a6f80) + [b(-.2, .16, .1, .23, H, H + .018, c=0xd9d8d4, m=PLAIN), b(.36, .7, -.25, .3, .0, .56, c=0xd5d3cd, m=METAL)]


def giay_n():
    return [b(-.73, .73, -.34, .36, H - .03, H, c=0xe3e1da, m=GLOSS, no=''), b(-.74, .74, -.375, -.335, .3, 1.12, c=0x7f8d92, m=CLOTH, t=1), posts([((sx * .68, sy * .31, H - .02), (sx * .68, sy * .31, 0), .045, .045) for sx in (-1, 1) for sy in (-1, 1)], 0xb9bcbe, METAL, 3)] + man(.1, -.16, .7, .36, 0x4f7c78) + [b(-.6, -.3, -.02, .18, H, H + .014, c=0x8f9498, m=METAL), b(-.6, -.3, -.03, -.02, H, H + .2, c=0x6a7f9a, m=SCREEN)]


def la(x, y, z, h, r, c=GREEN, n=4):
    v, f = [], []
    for i in range(n):
        a = math.tau * i / n + .4
        d, k = (math.cos(a), math.sin(a)), len(v)
        v += [(x, y, z), (x + d[0] * r - d[1] * r * .35, y + d[1] * r + d[0] * r * .35, z + h * .9), (x + d[0] * r + d[1] * r * .35, y + d[1] * r - d[0] * r * .35, z + h * .9), (x + d[0] * r * 1.3, y + d[1] * r * 1.3, z + h * .6)]
        f += [(k, k + 1, k + 2), (k + 1, k + 3, k + 2), (k + 2, k + 1, k), (k + 2, k + 3, k + 1)]
    return tag(mesh(v, f, lambda i, _: shade(c, .85 + .1 * (i % 4)), angle=60, shade=(.7, 1.1)), LEAF, 1)


def man_f(x0, x1, z0, z1):
    """Màn hình trong suốt gọn: bốn thanh viền, vài nét sáng."""
    w, h = x1 - x0, z1 - z0
    return many([(x0, x1, -.262, -.244, z, z + .018, PEARL) for z in (z0, z1 - .018)] + [(x, x + .018, -.262, -.244, z0, z1, PEARL) for x in (x0, x1 - .018)] + [(x0, x0 + w * .34, -.254, -.252, z0, z1, 0xc3dcd6)], 0, GLOSS, no=''), many([(x0 + w * .04, x0 + w * (.18 + .06 * (i % 3)), -.257, -.249, z0 + h * (.7 - i * .17), z0 + h * (.75 - i * .17), (0x4f8f88, 0x4f7fa0)[i % 2]) for i in range(4)] + [(x0 + w * (.47 + i * .13), x0 + w * (.56 + i * .13), -.257, -.249, z0, z0 + h * (.25 + .12 * ((i * 3) % 4)), (0xf0c48a, 0x9fe6da)[i % 2]) for i in range(4)] + [(x0, x1, -.257, -.249, z0 + h * .84, z0 + h * .88, 0x9fe6da)], 0, GLOW, no='udlr')


def giay_g():
    o = giay_f()[:2]
    return o + [*man_f(-.29, .29, H + .08, H + .4), posts([((0, -.25, H), (0, -.25, H + .09), .05, .05)], ASH, WOOD, 3), posts([((.56, -.2, H), (.5, -.14, H + .4), .025, .025)], PEARL, GLOSS, 3), spin(.42, -.07, [(.09, H + .36), (.03, H + .41)], 0xb88f74, 5, GLOSS), b(-.58, -.38, -.07, .2, H, H + .042, c=0xa9b49c, m=PAPER), b(-.14, .14, .06, .16, H, H + .014, c=0xd9d8d0, m=GLOSS)]


def giay_e(c=0x654129):
    o = [b(-.73, .73, -.36, .36, H - .04, H, c=c, no='')] + [b(s * .53 - .18, s * .53 + .18, -.33, .33, 0, H - .04, c=shade(c, .92), g=1) for s in (-1, 1)]
    return o + den(-.52, -.18) + [b(-.02, .24, -.14, .14, H, H + .15, c=0x3a3d40, m=GLOSS, top=.8), b(.42, .66, -.18, .14, H, H + .145, c=0xb39a6a, m=PAPER), b(-.25, .05, .15, .34, H, H + .008, c=0xe3dcc6, m=PAPER)]


def giay_f():
    v = [(x, y, z) for y in (-.34, .34) for x, z in ((-.72, 0), (-.72, .69), (-.66, H), (.66, H), (.72, .69), (.72, 0), (-.68, 0), (-.68, .67), (.68, .67), (.68, 0))]
    f = [(i, 10 + i, 11 + i, 1 + i) for i in range(5)] + [(7, 17, 16, 6), (8, 18, 17, 7), (9, 19, 18, 8)]
    for k, r in ((0, 1), (10, 0)):
        for q in ((0, 1, 7, 6), (1, 2, 3, 4), (1, 4, 8, 7), (4, 5, 9, 8)):
            f.append(tuple(k + i for i in (q if r else q[::-1])))
    o = [tag(mesh(v, f, PEARL, angle=50, shade=S), GLOSS, 0), b(-.63, .63, -.31, .31, H - .01, H + .002, c=ASH, no='d'), *man_f(-.42, .42, H + .07, H + .42), posts([((0, -.25, H), (0, -.25, H + .08), .05, .05)], PEARL, GLOSS, 3), b(-.2, .2, .04, .18, H, H + .018, c=0xd9d8d0, m=GLOSS)]
    return o + [spin(.56, -.18, [(.08, H), (.1, H + .11)], PEARL, 5, GLOSS), la(.56, -.18, H + .09, .24, .14)]


def dia(x, y, c, r=.11):
    return spin(x, y, [(r, H), (r * .9, H + .016)], c, 6, GLOSS)


def ban_f():
    return [spin(0, 0, [(.3, 0), (.06, .12), (.06, .6), (.3, H - .035)], ASH, 7, WOOD, ang=70, top=False), spin(0, 0, [(.5, H - .045), (.555, H - .02), (.54, H)], PEARL, 12, GLOSS, bot=True, g=0), spin(0, 0, [(.13, H), (.15, H + .05)], 0xb98a68, 6, GLOSS), la(0, 0, H + .04, .16, .12)] + [dia(.36 * math.cos(a), .36 * math.sin(a), 0xa9bfae) for a in (.5, 2.6, 4.7)]


def ban_p():
    return [b(-.56, .56, -.46, .46, H - .032, H, c=0xd3cdbf, m=GLOSS, no=''), posts([((0, 0, .05), (0, 0, H - .03), .08, .08)], DGREY, METAL, 4), b(-.36, .36, -.035, .035, 0, .05, c=INK, m=METAL), b(-.035, .035, -.36, .36, 0, .05, c=INK, m=METAL), b(-.06, .06, .08, .2, H, H + .12, c=STEEL, m=METAL), b(.1, .145, .12, .165, H, H + .17, c=0xa23c2c, m=GLOSS), b(-.145, -.1, .14, .185, H, H + .17, c=0xc99a3a, m=GLOSS), dia(-.32, -.2, 0xe9e6dc, .125), dia(.33, -.14, 0xe9e6dc, .125)]


def hang(x0, x1, y0, y1, z, h, n, P, k, no='db'):
    """Một hàng hộp liền nhau, cao thấp khác nhau: n khối."""
    w = (x1 - x0) / n
    return [(x0 + w * i + .004, x0 + w * (i + 1) - .004, y0, y1, z, z + h * k.uniform(.72, 1), k.choice(P)) for i in range(n)]


def rau():
    c, k = 0x97704a, random.Random(6)
    o = [b(-.4, .4, -.32, .35, 0, .5, c=c, no='du', g=1)]
    t = [b(-.42, .42, -.37, .37, 0, .1, c=shade(c, 1.1), no='')]
    for x0, y0, C in ((-.39, -.34, 0xa8402f), (.02, -.34, 0xcb8a33), (-.39, .02, 0x7f9a4a), (.02, .02, 0x6b3f5a)):
        v, f = [], []
        for j in range(3):
            for i in range(3):
                x, y, n = x0 + .06 + i * .125, y0 + .055 + j * .105, len(v)
                v += [(x - .06, y - .052, .09), (x + .06, y - .052, .09), (x + .06, y + .052, .09), (x - .06, y + .052, .09), (x, y, .15)]
                f += [(n, n + 1, n + 4), (n + 1, n + 2, n + 4), (n + 2, n + 3, n + 4), (n + 3, n, n + 4)]
        t.append(tag(mesh(v, f, lambda i, _, C=C: shade(C, .88 + .24 * ((i // 4 * 5) % 7) / 7), angle=80, shade=(.85, 1.1)), GLOSS))
    for p in t:
        p.location, p.rotation_euler = (0, 0, .47), (math.radians(20), 0, 0)
    return o + t


def rau_f():
    o = [spin(0, 0, [(.36, 0), (.07, .1), (.06, 1.5)], PEARL, 6, GLOSS, ang=50)]
    for j, (z, r, n) in enumerate(((.42, .34, 5), (.82, .28, 4), (1.2, .2, 3))):
        o.append(spin(0, 0, [(r * .5, z - .05), (r, z - .02), (r, z + .05)], ASH if j % 2 else PEARL, 8, WOOD if j % 2 else GLOSS, ang=50))
        for i in range(n):
            a = math.tau * (i + j * .5) / n
            o.append(la(r * .68 * math.cos(a), r * .68 * math.sin(a), z + .04, .15, .09, (0x7a9a52, 0x5f8a4c, 0x8a5a5c)[(i + j) % 3], 3))
    return o + [spin(0, 0, [(.06, 1.48), (.2, 1.53), (.05, 1.58)], PEARL, 8, GLOSS, ang=60)]


def ke_t():
    k, P = random.Random(11), (0xa8483a, 0xc9a24a, 0x4f7a94, 0x6f8a52, 0xd9d2c0, 0x8a5b7a, 0xc27a42, 0x3f6a6c)
    o = [b(-.75, .75, -.28, .28, 0, .13, c=0x8b8f93, m=METAL), many([(s * .75 - .015, s * .75 + .015, -.24, .24, 0, 1.5) for s in (-1, 1)], 0xc9c9c2, METAL)]
    for z, d, n in ((.13, .27, 5), (.48, .24, 6), (.82, .21, 5), (1.14, .19, 7)):
        o += [many([(-.74, .74, -d, d, z - .03, z)], 0xdcdcd5, METAL, no=''), many(hang(-.72, .72, -d + .02, d - .02, z, .27, n, P, k, 'd'), 0, HANG, g=1)]
    return o


def ke_s():
    c, k, P = 0x7a4f30, random.Random(7), (0x8a3f34, 0x3f5a4c, 0xc2a050, 0x3f5168, 0xd3c8ae, 0x6b3540)
    o = [b(-.75, .75, -.28, .28, 0, .53, c=c, g=0), b(-.75, .75, .22, .28, .52, 1.72, c=shade(c, .8), g=1), many([(s * .73 - .02, s * .73 + .02, -.2, .24, .52, 1.72) for s in (-1, 1)], c), many([(-.72, .72, -.2, .24, z, z + .028) for z in (.86, 1.18, 1.48)], shade(c, 1.08), no='lrb'), b(-.8, .8, -.25, .3, 1.7, 1.78, c=shade(c, 1.15), no='')]
    return o + [many(hang(-.69, .69, -.14, .1, z, h, n, P, k) , 0, PAPER, no='db') for z, h, n in ((.53, .25, 7), (.888, .23, 9), (1.208, .22, 8), (1.508, .16, 6))]


def ke_f():
    k = random.Random(5)
    o = [tag(sweep([(s * .7, .2, 0), (s * .73, .2, 1.3), (0, .2, 1.56)], .03, ASH, 4), WOOD) for s in (-1, 1)] + [posts([((s * .7, -.22, 0), (s * .72, -.2, .9), .05, .05), ((s * .72, -.2, .9), (s * .7, .2, 1.25), .05, .05)], ASH, WOOD, 3) for s in (-1, 1)]
    o += [many([(-.72, .72, -d, .24, z - .03, z) for z, d in ((.22, .27), (.62, .25), (1.02, .16))], PEARL, GLOSS, no='')]
    for i in range(6):
        x = -.6 + i * .24
        o += [spin(x, 0, [(.09, .22), (.09, .46), (.05, .5)], (0xc9ddd6, 0xd9c9a0, 0xb98a68)[i % 3], 5, GLOSS), la(x, -.02, .62, .2, .1, (0x7a9a52, 0x5f8a4c, 0x8a5a5c)[i % 3], 3)]
    return o + [many(hang(-.68, .68, -.1, .14, 1.02, .2, 6, (0xa9b49c, 0xd0b48c, 0x8fa3ab), k), 0, GLOSS)]


def ke_l():
    k = random.Random(3)
    o = [b(-.75, .75, -.24, .28, 0, .16, c=INK, m=METAL), b(-.75, .75, .22, .28, .15, 1.95, c=0xe3eef0, m=GLOW), many([(s * .735 - .015, s * .735 + .015, -.24, .26, .15, 1.95) for s in (-1, 1)], 0xc9ccc8, METAL), b(-.75, .75, -.26, .28, 1.78, 2.0, c=0x4f7a94, m=GLOSS, no=''), many([(-.7, .7, -.266, -.26, 1.82, 1.94)], 0xdfeaf0, GLOW, no='dulrb'), many([(-.022, .022, -.265, -.24, .15, 1.79)], 0xb4b8ba, METAL)]
    for j, z in enumerate((.16, .56, .96, 1.36)):
        o += [many([(-.72, .72, -.2, .22, z - .015, z)], 0xd9dcd8, METAL, no='dlrb'), many(hang(-.7, .7, -.14, .05, z, .28, 9, ((0xe9e6dc, 0xdfe6ea), (0xc98a3a, 0xa8483a), (0x6f8a52, 0xc9d8c8), (0x4f7a94, 0xe9e6dc))[j], k), 0, PAPER, no='db')]
    return o


def dong():
    o = [b(-.42, .42, -.36, .37, 0, .1, c=INK, m=PLAIN), many([(-.42, .42, -.37, -.32, .09, .86), (-.42, .42, .32, .37, .09, .9), (-.42, -.37, -.33, .33, .09, .88), (.37, .42, -.33, .33, .09, .88)], 0xd9dcd8, GLOSS), many([(-.421, .421, -.374, -.37, .52, .62)], 0x4f7a94, GLOSS, no='dulrb'), many([(-.33 + i * .26, -.2 + i * .26, -.379, -.37, .7, .78) for i in range(3)], 0xe9dfa0, PAPER, no='dulrb')]
    o += [many([(-.36, -.14, -.31 + i * .155, -.18 + i * .155, .555, .775, (0xa8483a, 0xa8483a, 0xa8483a, 0xc98a3c)[i]) for i in range(4)], WHITE, HANG, no='dlr'), many([(-.11, .11, -.32 + j * .13, -.21 + j * .13, .6, .738, (0xe6dcc4, 0xe6dcc4, 0xc98a8f, 0x8a6045, 0x9fc0a0)[j]) for j in range(5)], 0, GLOSS, no='dlr'), many([(.14, .36, -.31 + j * .32, -.02 + j * .32, .6, .74, (0x5f8f4c, 0xd9a24a)[j]) for j in range(2)], 0, GLOSS, no='dlr')]
    return o + [tag(mesh([(-.4, -.35, .862), (.4, -.35, .862), (.4, -.19, .874), (-.4, -.19, .874)], [(0, 1, 2, 3)], 0xc2d6da), GLASS, 0)]


def build():
    K = {k: v for k, v in globals().items() if k.split('_')[0] in ('chair', 'giay', 'ban', 'rau', 'ke', 'dong') and callable(v)}
    return {k: done(*nga(NGA.get(k, 0), *K[k]())) for k in sorted(K)}
