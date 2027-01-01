"""Xe trong gara, đầu xe ở -Y. Trạm cứu hoả nhỏ sâu 8 m nên xe cứu hoả dài không quá 6,4 m; bãi xe sâu 10 m nên buýt không quá 7,8 m.

Mẫu thật: xe bơm Mack 1935 mui trần; xe bơm cỡ nhỏ hiện nay; buýt Twin Coach 1935; buýt điện thành phố. `xe_pod` lấy từ kho xe của nhóm render (bake-do.mjs)."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _do import *  # noqa: E402,F401,F403
from _do import _kit  # noqa: E402,F401


def lop(x, y, r, w=.26, rim=0xb9bdbf, hub=None, dual=False):
    """Bánh xe: lốp bo vai, vành, moay ơ."""
    s, n = (1 if x > 0 else -1), 18
    prof = [(r * .6, w / 2), (r * .93, w / 2), (r, w * .32), (r, -w * .32), (r * .93, -w / 2)]
    v = [(x + s * a, y + q * math.cos(2 * math.pi * i / n), r + q * math.sin(2 * math.pi * i / n)) for q, a in prof for i in range(n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(4) for i in range(n)]
    if s > 0:
        f = [tuple(reversed(q)) for q in f]
    o = [tag(mesh(v, f, 0x2a2b2e, angle=40, shade=S), PLAIN, 0)]
    face = x + s * w * .5
    o += [posts([((face - s * .1, y, r), (face - s * .03, y, r), r * 1.24, r * 1.24)], rim, METAL, n, cap=True), posts([((face - s * .04, y, r), (face + s * .012, y, r), r * .5, r * .42)], hub or shade(rim, .85), METAL, 10, cap=True)]
    return o + [posts([((face - s * .035, y + r * .42 * math.cos(a), r + r * .42 * math.sin(a)), (face - s * .015, y + r * .42 * math.cos(a), r + r * .42 * math.sin(a)), .05, .05) for a in [math.pi * 2 * i / 6 for i in range(6)]], INK, PLAIN, 5, cap=True)]


def truc(x, ys, r):
    """Trục nối hai bánh, đi dưới gầm."""
    return posts([((-x, y, r), (x, y, r), .12, .12) for y in ys], 0x2f3034, METAL, 8, cap=True)


def than_xe(w, prof, c, bev=.05, m=GLOSS, top=1.0, seg=2, z_t=99.0):
    """Thân dựng từ mặt cắt dọc (y, z), đùn theo bề ngang, trên thu vào `top` từ cao độ z_t."""
    n = len(prof)
    k = lambda z: top if z >= z_t else 1.0
    v = [(s * w / 2 * k(z), y, z) for s in (-1, 1) for y, z in prof]
    return tag(mesh(v, [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], c, bevel=bev, seg=seg, angle=35, shade=S), m, 0)


def gio(v, f, b, d, thuan):
    """Gờ bốn cạnh của ô kính, cắm vào thân để kính không lơ lửng."""
    k = len(v)
    v += [tuple(v[b + i][j] + d[j] for j in range(3)) for i in range(4)]
    for i in range(4):
        q = (b + i, k + i, k + (i + 1) % 4, b + (i + 1) % 4)
        f.append(q if thuan else tuple(reversed(q)))


def kinh(s, x, y0, y1, z0, z1, n=1, gap=.07, c=0x31434b, x1=None):
    """Kính hông: n ô, nằm sát mặt hông x (dưới) tới x1 (trên)."""
    x1, L = x if x1 is None else x1, (y1 - y0 - gap * (n - 1)) / n
    v, f = [], []
    for i in range(n):
        a = y0 + i * (L + gap)
        b = len(v)
        v += [(s * x, a, z0), (s * x, a + L, z0), (s * x1, a + L, z1), (s * x1, a, z1)]
        f.append((b, b + 1, b + 2, b + 3) if s > 0 else (b + 3, b + 2, b + 1, b))
        gio(v, f, b, (-s * .016, 0, 0), s > 0)
    return tag(mesh(v, f, c, angle=30), GLASS, 2)


def truoc(w0, w1, y0, y1, z0, z1, c=0x31434b, n=1, back=False):
    """Kính chắn gió nghiêng: w0 rộng dưới ở y0, w1 rộng trên ở y1; n ô."""
    v, f = [], []
    for i in range(n):
        a, e = -.5 + i / n + (.012 if n > 1 else 0), -.5 + (i + 1) / n - (.012 if n > 1 else 0)
        b = len(v)
        v += [(a * w0, y0, z0), (e * w0, y0, z0), (e * w1, y1, z1), (a * w1, y1, z1)]
        f.append((b + 3, b + 2, b + 1, b) if back else (b, b + 1, b + 2, b + 3))
        gio(v, f, b, (0, -.016 if back else .016, 0), not back)
    return tag(mesh(v, f, c, angle=30), GLASS, 0)


def den(x, y, z, r, c=0xfff0cc, ring=STEEL, back=False):
    d = -1 if not back else 1
    return [posts([((x, y - d * .06, z), (x, y + d * .012, z), r * 2.3, r * 2.3)], ring, METAL, 12, cap=True), posts([((x, y, z), (x, y + d * .02, z), r * 1.9, r * 1.8)], c, GLOW, 12, cap=True)]


def thang(x, y0, y1, z, w=.34, c=STEEL, m=METAL):
    return [posts([((x, y0, z + s * w / 2), (x, y1, z + s * w / 2), .05, .05) for s in (-1, 1)] + [((x, y0 + .15 + i * .3, z - w / 2), (x, y0 + .15 + i * .3, z + w / 2), .03, .03) for i in range(int((y1 - y0 - .2) / .3) + 1)], c, m, 5)]


def xe_l2():
    """Mack 1935: mui trần, tản nhiệt kền, cuộn vòi trên thùng, thang gỗ, chuông đồng."""
    R, K, G_ = 0x7e2826, STEEL, 0xb0904f
    o = [bx(-.42, .42, -2.7, 2.9, .5, .62, 0x2f3034, METAL, 0, no='')] + [q for s in (-1, 1) for y in (-1.85, 1.75) for q in lop(s * .86, y, .46, .22, R, K)] + [truc(.9, (-1.85, 1.75), .46), bx(-.3, .3, 1.6, 1.9, .4, .6, 0x2f3034, METAL, 0, no=''), bx(-.3, .3, -2.0, -1.7, .4, .6, 0x2f3034, METAL, 0, no='')]
    o += [than_xe(.92, [(-2.62, .6), (-2.62, 1.3), (-2.5, 1.38), (-1.1, 1.44), (-1.1, .6)], R), bx(-.44, .44, -2.72, -2.6, .62, 1.4, K, METAL, .04, no='b', seg=2), many([(-.36 + i * .08, -.335 + i * .08, -2.735, -2.71, .68, 1.28) for i in range(10)], 0x8f9496, METAL, g=1), ball(0, -2.66, 1.44, .05, K, METAL, 8)]
    o += [many([(s * .465 - .008, s * .465 + .008, -2.3 + i * .14, -2.24 + i * .14, .9, 1.25) for s in (-1, 1) for i in range(7)], shade(R, .7), METAL)] + [q for s in (-1, 1) for q in den(s * .62, -2.55, 1.06, .13)] + [posts([((-.62, -2.52, 1.06), (.62, -2.52, 1.06), .035, .035)], K, METAL)]
    for s in (-1, 1):  # chắn bùn lượn
        P = [(-2.62, .6), (-2.5, .86), (-2.2, 1.02), (-1.85, 1.06), (-1.5, 1.0), (-1.25, .78), (-1.0, .56), (-.2, .5)]
        v = [(x, y, z) for y, z in P for x in (s * .46, s * 1.0)] + [(s * 1.0, y, z - .09) for y, z in P]
        q = [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(7)] + [(i * 2 + 1, 16 + i, 17 + i, i * 2 + 3) for i in range(7)]
        o.append(tag(mesh(v, q + [tuple(reversed(a)) for a in q], R, angle=60, shade=S), GLOSS, 2))
    o += [bx(-.98, .98, -1.12, -.1, .55, .98, R, GLOSS, .03, no='d', seg=2), bx(-.9, .9, -.55, -.16, .96, 1.16, INK, LEATHER, .05, no='d', seg=2), bx(-.9, .9, -.2, -.06, 1.05, 1.56, INK, LEATHER, .04, no='d', seg=2), bx(-.9, .9, -1.12, -1.04, .96, 1.36, R, GLOSS, .02, no='d'), many([(-.88, .88, -1.11, -1.09, 1.35, 1.38), (-.88, .88, -1.11, -1.09, 1.78, 1.81), (-.88, -.85, -1.11, -1.09, 1.35, 1.8), (.85, .88, -1.11, -1.09, 1.35, 1.8), (-.012, .012, -1.11, -1.09, 1.35, 1.8)], K, METAL, no=''), truoc(1.7, 1.7, -1.1, -1.1, 1.38, 1.78, 0x8fa6aa)]
    o += [tag(sweep([(-.42 + .2 * math.cos(a), -.86 + .04 * math.sin(a), 1.34 + .2 * math.sin(a)) for a in [math.pi * 2 * i / 12 for i in range(12)]], .016, INK, 5, closed=True), PLAIN), posts([((-.42, -.86, 1.34), (-.42, -1.08, 1.1), .03, .03)] + [((-.42, -.86, 1.34), (-.42 + .2 * math.cos(a), -.86 + .04 * math.sin(a), 1.34 + .2 * math.sin(a)), .018, .018) for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6)], K, METAL)]
    o += [bx(-.98, .98, -.08, 2.9, .62, 1.3, R, GLOSS, .025, no='d', seg=2), bx(-.99, .99, .0, .55, .56, 1.02, K, METAL, .01, no='d')] + [q for s in (-1, 1) for q in (posts([((s * .98, .15 + i * .15, .86), (s * 1.06, .15 + i * .15, .86), .1, .1) for i in range(3)], G_, METAL, 8, cap=True), bx(s * 1.0 - .03 * (s > 0), s * 1.0 + .03 * (s < 0), .7, 2.75, 1.24, 1.3, G_, METAL, 0, no=''))]
    o += [many([(-.9, .9, .1, 2.84, 1.28, 1.32)], 0x3a2a22, WOOD), posts([((-.72, 1.0, 1.66), (.72, 1.0, 1.66), .7, .7)], 0xcfc2a0, CLOTH, 16, cap=True)] + [posts([((s * .76, 1.0, 1.66), (s * .72, 1.0, 1.66), .86, .86)], R, GLOSS, 16, cap=True) for s in (-1, 1)] + [posts([((s * .76, 1.0, 1.3), (s * .76, 1.0, 1.66), .07, .07) for s in (-1, 1)], K, METAL)]
    o += [q for i in range(5) for q in [cush(-.78, .78, 1.55 + i * .01, 2.78 - i * .03, 1.31 + i * .05, 1.38 + i * .05, (0xcfc2a0, 0xc2b38e)[i % 2], CLOTH, 0, .04, .01, 5, 3, .008, i)]]
    for s in (-1, 1):
        o += thang(s * 1.02, .2, 3.0, 1.52, .3, 0xb08c5c, WOOD) + [posts([((s * .96, y, 1.28), (s * 1.02, y, 1.38), .03, .03) for y in (.5, 2.5)], K, METAL)]
    o += [spin(.6, -1.2, [(.12, 1.52), (.11, 1.56), (.07, 1.66), (.03, 1.7)], G_, 12, METAL, bot=True), posts([((.6, -1.2, 1.44), (.6, -1.2, 1.54), .03, .03), ((.44, -1.14, 1.38), (.6, -1.2, 1.46), .03, .03)], K, METAL)]
    return o + [bx(-.98, .98, 2.88, 3.14, .5, .56, K, METAL, .01, no='')] + [q for s in (-1, 1) for q in den(s * .8, 2.92, .95, .05, 0xd8482f, back=True)]


def xe_lua():
    """Xe bơm cỡ nhỏ hiện nay: cabin vuông, cửa cuốn nhôm, bảng bơm, đèn nóc, sọc phản quang."""
    R, W = 0x8a2a2a, 0xdcdad3
    o = [bx(-.5, .5, -3.0, 3.0, .42, .66, 0x2f3034, METAL, 0, no='')] + [q for s in (-1, 1) for y in (-2.05, 1.75) for q in lop(s * .99, y, .5, .3)] + [truc(1.07, (-2.05, 1.75), .5)]
    o += [than_xe(2.3, [(-3.1, .62), (-3.12, 1.36), (-.95, 1.36), (-.95, .62), (-1.5, .62), (-1.6, .95), (-1.8, 1.08), (-2.3, 1.08), (-2.5, .95), (-2.6, .62)], R, .04), than_xe(2.28, [(-3.11, 1.34), (-2.98, 2.3), (-2.8, 2.45), (-.95, 2.45), (-.95, 1.34)], W, .05, top=.96, z_t=2.2), bx(-1.06, 1.06, -2.72, -.98, 2.42, 2.5, W, GLOSS, .03, no='d', seg=2)]
    o += [truoc(2.04, 1.94, -3.11, -2.989, 1.44, 2.26, n=2)] + [q for s in (-1, 1) for q in (kinh(s, 1.141, -2.72, -1.95, 1.44, 2.14, 1, x1=1.108), kinh(s, 1.141, -1.82, -1.08, 1.44, 2.14, 1, x1=1.108), many([(s * 1.15 - .012, s * 1.15 + .012, y, y + .014, .8, 2.2) for y in (-1.89, -1.03)], shade(R, .5), PLAIN), many([(s * 1.16 - .015, s * 1.16 + .015, y, y + .16, 1.24, 1.28) for y in (-2.1, -1.28)], INK, PLAIN), bx(s * 1.28 - .09, s * 1.28 + .09, -2.98, -2.9, 1.6, 2.02, INK, PLAIN, .02, no='', seg=2), posts([((s * 1.1, -2.9, 1.95), (s * 1.24, -2.94, 1.95), .035, .035)], INK, PLAIN))]
    o += [bx(-1.16, 1.16, -3.3, -3.02, .46, .78, STEEL, METAL, .03, no='', seg=2), bx(-.62, .62, -3.135, -3.09, .84, 1.28, INK, PLAIN, .02, no='b'), many([(-.58, .58, -3.145, -3.13, .88 + i * .09, .92 + i * .09) for i in range(4)], STEEL, METAL)] + [q for s in (-1, 1) for q in den(s * .86, -3.12, 1.0, .1)] + [bx(s * .86 - .16, s * .86 + .16, -3.14, -3.1, 1.16, 1.26, 0xd8482f, GLOW, .01, no='b') for s in (-1, 1)]
    o += [bx(-1.0, 1.0, -2.6, -2.3, 2.49, 2.64, 0x3a3d42, PLAIN, .02, no='d'), many([(-.98, -.3, -2.61, -2.29, 2.52, 2.62, 0xd8482f), (.3, .98, -2.61, -2.29, 2.52, 2.62, 0xd8482f), (-.28, .28, -2.605, -2.295, 2.52, 2.62, 0xe9e6dc)], 0xd8482f, GLOW)]
    o += [than_xe(2.34, [(-.88, .62), (-.88, 2.35), (3.0, 2.35), (3.0, .62), (2.35, .62), (2.25, .95), (2.05, 1.08), (1.5, 1.08), (1.3, .95), (1.2, .62)], R, .025), bx(-1.17, 1.17, -.96, -.86, .62, 2.3, 0x3a3d42, METAL, 0, no='')]
    for s in (-1, 1):
        a = s * 1.17
        o += [bx(min(a, a + s * .012), max(a, a + s * .012), -.84, -.3, .68, 1.85, STEEL, METAL, .004, no=''), posts([((a + s * .01, -.72 + (i % 3) * .16, .86 + (i // 3) * .26), (a + s * .09, -.72 + (i % 3) * .16, .86 + (i // 3) * .26), .1, .1) for i in range(6)], (0xb0904f if s > 0 else STEEL), METAL, 8, cap=True), posts([((a + s * .01, -.72 + i * .16, 1.55), (a + s * .025, -.72 + i * .16, 1.55), .12, .12) for i in range(3)], WHITE, PAPER, 10, cap=True)]
        for y0, y1, z0 in ((-.22, 1.1, .7), (1.16, 2.38, 1.16), (2.44, 2.95, .7)):
            o += [many([(min(a, a + s * .014), max(a, a + s * .014), y0, y1, z0 + i * .1 + .006, z0 + (i + 1) * .1) for i in range(int((2.05 - z0) / .1))], 0xb5b9bb, METAL, no='', g=2)]
        o += [many([(min(a, a + s * .016), max(a, a + s * .016), -.84, 2.98, 2.12, 2.24), (min(s * 1.15, s * 1.166), max(s * 1.15, s * 1.166), -3.0, -.98, 1.2, 1.3)], 0xe6dcb8, GLOSS, no='')] + [bx(a - .02, a + .02, y, y + .3, 2.26, 2.32, 0xd8482f, GLOW, 0, no='') for y in (-.5, 2.5)]
    o += [posts([((x, -.6, 2.43), (x, 2.85, 2.43), .05, .05) for x in (.35, .75)] + [((.35, -.45 + i * .3, 2.43), (.75, -.45 + i * .3, 2.43), .03, .03) for i in range(11)] + [((x, y, 2.33), (x, y, 2.44), .04, .04) for x in (.35, .75) for y in (-.3, 2.5)], STEEL, METAL, 5)]
    o += [bx(-.95, .1, -.5, 2.8, 2.34, 2.42, 0x54575c, PLAIN, .01, no='d')] + [cush(-.9, .05, -.4 + i * .8, .36 + i * .8, 2.4, 2.5, (0xc9b072, 0x6f8a94)[i % 2], CLOTH, 0, .06, .02, 4, 3, .008, i) for i in range(4)]
    o += [bx(-1.16, 1.16, 2.98, 3.22, .46, .56, STEEL, METAL, .012, no=''), bx(-.5, .5, 2.99, 3.02, .8, 2.0, 0xb5b9bb, METAL, .004, no='')] + [many([(-1.14 + i * .2, -1.04 + i * .2, 3.0, 3.012, .62, .78, (0xd9b24a, 0xa3322c)[i % 2]) for i in range(12)], 0xd9b24a, GLOSS, no='')] + [q for s in (-1, 1) for q in den(s * .9, 3.02, 1.1, .06, 0xd8482f, back=True)]
    return o


def xe_b2():
    """Twin Coach 1935: hai màu kem xanh, đầu tròn, cửa xếp, ghế thấy qua kính."""
    C, G_ = 0xd9cfae, 0x4f6f62
    o = [bx(-.5, .5, -3.4, 3.4, .42, .6, 0x2f3034, METAL, 0, no='')] + [q for s in (-1, 1) for y in (-2.1, 2.1) for q in lop(s * .97, y, .46, .26, C, STEEL)] + [truc(1.03, (-2.1, 2.1), .46)]
    low = [(-3.7, .6), (-3.78, .9), (-3.76, 1.34), (3.7, 1.34), (3.78, .9), (3.7, .6), (2.66, .6), (2.56, .88), (2.36, 1.02), (1.84, 1.02), (1.64, .88), (1.54, .6), (-1.54, .6), (-1.64, .88), (-1.84, 1.02), (-2.36, 1.02), (-2.56, .88), (-2.66, .6)]
    o += [than_xe(2.24, low, G_, .07), than_xe(2.2, [(-3.72, 1.33), (-3.6, 2.2), (-3.3, 2.46), (-2.9, 2.54), (2.9, 2.54), (3.4, 2.44), (3.66, 2.1), (3.7, 1.33)], C, .12), bx(-.7, .7, -2.4, 2.6, 2.5, 2.62, C, GLOSS, .05, no='d', seg=2)]
    o += [truoc(1.96, 1.84, -3.715, -3.615, 1.44, 2.14, n=2), truoc(1.3, 1.24, 3.702, 3.668, 1.5, 2.06, back=True), bx(-.5, .5, -3.6, -3.45, 2.2, 2.38, INK, GLOSS, .02, no='b'), bx(-.44, .44, -3.606, -3.598, 2.23, 2.35, 0xffe2a8, GLOW, 0, no='b')]
    for s in (-1, 1):
        o += [kinh(s, 1.103, -2.2 if s > 0 else -3.3, 3.4, 1.46, 2.08, 6 if s > 0 else 8, .1, 0x3a4c52), many([(min(s * 1.1, s * 1.128), max(s * 1.1, s * 1.128), -3.6, 3.66, 1.33, 1.37)], STEEL, METAL, no='')]
    o += [bx(1.1, 1.13, -3.3, -2.5, .7, 2.14, G_, GLOSS, .006, no='l'), many([(1.128, 1.136, -3.25 + i * .38, -2.93 + i * .38, .82, 2.06) for i in range(2)], 0x3a4c52, GLASS, no='l'), many([(1.12, 1.14, -2.91, -2.89, .7, 2.12)], INK)]
    o += [bx(-1.1, 1.1, -3.92, -3.68, .5, .66, STEEL, METAL, .03, no='', seg=2), bx(-1.1, 1.1, 3.68, 3.9, .5, .66, STEEL, METAL, .03, no='', seg=2), many([(-.4, .4, -3.79, -3.76, .8 + i * .07, .83 + i * .07) for i in range(5)], STEEL, METAL)]
    return o + [q for s in (-1, 1) for q in den(s * .78, -3.77, 1.0, .11) + den(s * .86, 3.77, 1.05, .05, 0xd8482f, back=True)] + [spin(0, -1.0 + i * 1.6, [(.1, 2.6), (.12, 2.66), (.06, 2.7)], C, 10, GLOSS) for i in range(2)]


def xe_buyt():
    """Buýt điện sàn thấp: kính liền, hộp pin trên nóc, biển tuyến."""
    W, B = 0xdedcd5, 0x2f6e66
    o = [bx(-.5, .5, -3.3, 3.3, .34, .5, 0x2f3034, METAL, 0, no='')] + [q for s in (-1, 1) for y in (-2.2, 2.0) for q in lop(s * 1.02, y, .47, .28)] + [truc(1.09, (-2.2, 2.0), .47)]
    P = [(-3.82, .36), (-3.88, 1.1), (-3.74, 2.42), (-3.56, 2.64), (3.78, 2.64), (3.84, 2.5), (3.84, .36), (2.58, .36), (2.5, .82), (2.3, 1.02), (1.7, 1.02), (1.5, .82), (1.42, .36), (-1.62, .36), (-1.7, .82), (-1.9, 1.02), (-2.5, 1.02), (-2.7, .82), (-2.78, .36)]
    o += [than_xe(2.4, P, W, .05), bx(-.95, .95, -2.6, 2.4, 2.62, 2.86, 0xcfd0cb, GLOSS, .05, no='d', seg=2), many([(-.9, .9, -2.3 + i * .5, -2.1 + i * .5, 2.855, 2.87) for i in range(9)], 0x8b9094, PLAIN)]
    o += [truoc(2.18, 2.1, -3.882, -3.772, 1.02, 2.2), truoc(1.7, 1.7, 3.843, 3.843, 1.5, 2.3, back=True), bx(-.95, .95, -3.77, -3.66, 2.24, 2.44, INK, GLOSS, .01, no='b'), bx(-.8, .8, -3.776, -3.768, 2.27, 2.41, 0xffb45a, GLOW, 0, no='b')]
    for s in (-1, 1):
        a = s * 1.2
        o += [kinh(s, 1.203, -2.3 if s > 0 else -3.5, 3.5, 1.22, 2.3, 5 if s > 0 else 6, .05, 0x2f4048), many([(min(a, a + s * .01), max(a, a + s * .01), -3.6, 3.7, 1.05, 1.18), (min(a, a + s * .01), max(a, a + s * .01), -1.5, 1.35, .5, .56)], B, GLOSS, no=''), posts([((s * 1.1, -3.74, 2.3), (s * 1.34, -3.9, 2.25), .04, .04)], INK, PLAIN), bx(s * 1.34 - .09, s * 1.34 + .09, -3.95, -3.86, 1.86, 2.28, INK, PLAIN, .02, no='', seg=2)]
    for y in (-3.5, .0):
        o += [bx(1.196, 1.212, y, y + 1.12, .44, 2.34, INK, PLAIN, 0, no='l'), many([(1.21, 1.217, y + .04 + i * .53, y + .52 + i * .53, .5, 2.28) for i in range(2)], 0x3a4f58, GLASS, no='l')]
    o += [many([(-1.0, 1.0, -3.9, -3.8, .5, .62)], INK, PLAIN), bx(-.34, .34, -3.9, -3.83, .68, .82, WHITE, PAPER, 0, no='b')]
    return o + [bx(s * .9 - .17, s * .9 + .17, -3.895, -3.84, .74, .84, 0xfff0cc, GLOW, .012, no='b') for s in (-1, 1)] + [bx(s * 1.08 - .05, s * 1.08 + .05, 3.83, 3.86, .8, 1.3, 0xd8482f, GLOW, .01, no='') for s in (-1, 1)]


def xe_pod():
    """Buýt tự lái nhỏ: vỏ trắng ngà, kính quanh, khung cửa gỗ, mái trồng sedum."""
    W, D, K_ = 0xdad8cf, 0x3c5158, 0xb59a70
    o = [bx(-.45, .45, -2.0, 2.0, .2, .4, 0x2f3034, METAL, 0, no='')] + [q for s in (-1, 1) for y in (-1.45, 1.45) for q in lop(s * .9, y, .34, .2, 0xcfd0cb)] + [truc(.96, (-1.45, 1.45), .34)]
    o += [than_xe(2.08, [(-2.32, .3), (-2.42, .6), (-2.38, .98), (2.38, .98), (2.42, .6), (2.32, .3), (1.86, .3), (1.78, .6), (1.6, .74), (1.3, .74), (1.12, .6), (1.04, .3), (-1.04, .3), (-1.12, .6), (-1.3, .74), (-1.6, .74), (-1.78, .6), (-1.86, .3)], W, .07)]
    o += [than_xe(1.98, [(-2.36, .96), (-2.2, 2.1), (2.2, 2.1), (2.36, .96)], D, .09, GLASS), than_xe(2.1, [(-2.24, 2.06), (-2.26, 2.22), (-2.05, 2.36), (2.05, 2.36), (2.26, 2.22), (2.24, 2.06)], W, .07)]
    o += [tag(mesh([(s * (.9 + a) * 1.0, y * (2.3 - .17 * t) + b * .05, .96 + 1.12 * t) for t in (0, 1) for a, b in ((0, 1), (.1, 1), (.1, -1), (0, -1))], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0), (4, 5, 6, 7)], W, bevel=.012, angle=35, shade=S), GLOSS, 1) for s in (-1, 1) for y in (-1, 1)]
    o += [bx(-.86, .86, -1.9, 1.9, 2.34, 2.4, K_, WOOD, .008, no='d'), cush(-.8, .8, -1.84, 1.84, 2.36, 2.47, 0x6f7d4e, LEAF, 0, .05, .02, 8, 12, .02, 3)]
    for s in (-1, 1):
        a = s * .99
        o += [many([(min(a, a + s * .04), max(a, a + s * .04), y - .035, y + .035, .9, 2.08) for y in (-.66, .66)] + [(min(a, a + s * .04), max(a, a + s * .04), -.66, .66, 2.0, 2.08), (min(a, a + s * .025), max(a, a + s * .025), -.012, .012, .96, 2.02)], K_, WOOD, no='')]
        o += [posts([((s * 1.0, d * .08, 1.3), (s * 1.0, d * .08, 1.62), .03, .03) for d in (-1, 1)], STEEL, METAL)]
    o += [bx(-.72, .72, -2.43, -2.36, .74, .79, 0xfff0cc, GLOW, .008, no='b'), bx(-.72, .72, 2.36, 2.43, .74, .79, 0xd8482f, GLOW, .008, no='f'), bx(-.34, .34, -2.32, -2.16, 1.86, 1.98, INK, GLOSS, .01, no='b'), bx(-.3, .3, -2.325, -2.31, 1.885, 1.955, 0x8fe0cf, GLOW, 0, no='b')]
    return o


def build():
    return {k: done(*globals()[k](), rays=24) for k in ('xe_b2', 'xe_buyt', 'xe_l2', 'xe_lua', 'xe_pod')}
