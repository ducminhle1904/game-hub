"""Bàn: ăn, họp, giấy tờ, học trò, thợ. Mặt 0,75 m (bàn học 0,68, bàn thợ 0,86).
Ngồi bàn giấy ở phía +Y nên màn hình, hộc tủ quay về +Y; học trò và thợ ở phía -Y."""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _do import *  # noqa: E402,F401,F403
from _do import _kit  # noqa: E402,F401
H = .75


def quat(n, R, r0=0.0):
    return [(R * math.cos(2 * math.pi * i / n + r0), R * math.sin(2 * math.pi * i / n + r0)) for i in range(n)]


def book(x, y, z, w, d, t, c, turn=0, open_=False):
    """Sách nằm; `open_`: đang mở, hai trang cong."""
    if not open_:
        o = [bx(-w / 2, w / 2, -d / 2, d / 2, 0, t, c, PAPER, 0), bx(-w / 2 + .006, w / 2 + .004, -d / 2 + .006, d / 2 - .006, .004, t - .004, CREAM, PAPER, 0)]
    else:
        v = [(a * w / 2, b * d / 2, h) for b in (-1, 1) for a, h in ((-1, .004), (-.5, .022), (0, .008), (.5, .022), (1, .004))]
        o = [bx(-w / 2 - .01, w / 2 + .01, -d / 2 - .01, d / 2 + .01, 0, .006, c, PAPER, 0), tag(mesh(v, [(i, i + 1, 6 + i, 5 + i) for i in range(4)], CREAM, angle=80), PAPER, 0)]
    for p in o:
        p.location, p.rotation_euler = (x, y, z - .003), (0, 0, math.radians(turn))
    return o


def candle(x, y, z, h=.16, c=PEW):
    return [spin(x, y, [(.05, z), (.055, z + .012), (.018, z + .02), (.016, z + .05), (.024, z + .055)], c, 8, METAL), spin(x, y, [(.012, z + .05), (.012, z + .05 + h)], LINEN, 6, PLAIN), spin(x, y, [(.004, z + .05 + h), (.011, z + .065 + h), (.001, z + .1 + h)], 0xffc46a, 5, GLOW)]


def bowl(x, y, z, r, c, food=None, pal=None, m=GLOSS):
    o = [spin(x, y, [(r * .45, z), (r * .8, z + r * .3), (r, z + r * .62), (r * .9, z + r * .6)], c, 10, m, top=False, ang=70)]
    if food is not None:
        o.append(spin(x, y, [(r * .9, z + r * .5), (r * .5, z + r * .68)], food, 9, PLAIN, ang=80))
    if pal:
        o += [ball(x + a, y + b, z + r * .66, r * .36, pal[i % len(pal)], PLAIN, 6) for i, (a, b) in enumerate(quat(4, r * .45, .4))]
    return o


def lathe_leg(x, y, h, r, c, n=7):
    return spin(x, y, [(r * .55, 0), (r * .7, h * .06), (r * .5, h * .12), (r, h * .3), (r * .62, h * .5), (r * .95, h * .68), (r * .9, h)], c, n, WOOD, top=False, ang=50)


def ban_c(c=0x86623f):
    """Bàn ván chân chữ X, một thanh giằng dài có chốt."""
    o = [bx(-.6, .6, -.46 + i * .31, -.165 + i * .31, H - .045, H, shade(c, (1, 1.08, .95)[i]), bev=.005, no='') for i in range(3)]
    for s in (-1, 1):
        o += [posts([((s * .42, -.36, 0), (s * .42, .32, H - .05), .07, .07), ((s * .42, .36, 0), (s * .42, -.32, H - .05), .07, .07)], shade(c, .85)), bx(s * .42 - .035, s * .42 + .035, -.4, .4, H - .1, H - .045, shade(c, .85), bev=0)]
    o += [bx(-.52, .52, -.028, .028, H * .47, H * .47 + .06, shade(c, .9), bev=0, no=''), posts([((s * .49, 0, H * .4), (s * .49, 0, H * .64), .03, .035) for s in (-1, 1)], shade(c, .7))]
    o += candle(0, .05, H) + [spin(.24, .2, [(.05, H), (.075, H + .06), (.06, H + .13), (.04, H + .17), (.05, H + .2)], 0x8a8378, 9, GLOSS, ang=60)]
    for x, y in ((-.34, -.24), (.36, -.14), (-.3, .28)):
        o += [spin(x, y, [(.06, H), (.115, H + .016), (.07, H + .01)], PEW, 10, METAL, ang=70)]
    o += [cush(-.12, .14, -.3, -.12, H - .003, H + .075, 0xa9743f, PLAIN, 0, .05, .03, 3, 3), posts([((-.2, -.2, H + .003), (-.02, -.1, H + .004), .014, .01)], PEW, METAL)]
    return o


def ban_s(c=MAH):
    """Chân đế chạm bốn nhánh, khăn trải rủ bốn góc, lọ hoa."""
    o = [spin(0, 0, [(.07, .16), (.11, .26), (.06, .4), (.1, .55), (.16, H - .05)], c, 9, WOOD, top=False, ang=50)]
    for x, y in quat(4, 1, math.pi / 4):
        o.append(tag(sweep([(x * .06, y * .06, .26), (x * .25, y * .25, .16), (x * .4, y * .4, .035)], .032, c, 5), WOOD))
    o.append(bx(-.56, .56, -.48, .48, H - .05, H - .012, c, bev=0, no=''))
    k = 12
    top = [(.585 * max(-1, min(1, 1.35 * math.cos(2 * math.pi * (i + .5) / k))), .505 * max(-1, min(1, 1.35 * math.sin(2 * math.pi * (i + .5) / k)))) for i in range(k)]
    v = [(x, y, H) for x, y in top] + [(x * (1.04 + .05 * (i % 2)), y * (1.04 + .05 * (i % 2)), H - .2 - .07 * (abs(x * y) > .2)) for i, (x, y) in enumerate(top)]
    o.append(tag(mesh(v, [tuple(range(k))] + [(k + i, k + (i + 1) % k, (i + 1) % k, i) for i in range(k)], 0xd8ccb2, angle=50, shade=(.82, 1.02)), CLOTH, 0))
    o += [spin(0, 0, [(.05, H), (.07, H + .07), (.035, H + .14), (.055, H + .17)], 0x56657a, 9, GLOSS, top=False, ang=60)] + [ball(x, y, H + .25 + .03 * (i % 2), .05, (0xb5636a, 0xd9c8b0, 0xa04a50)[i % 3], LEAF, 6) for i, (x, y) in enumerate(quat(5, .07))] + plant(0, 0, H + .15, .12, .12, 0x55704a, 3, 6)
    for x, y in ((-.36, -.24), (.36, .2)):
        o += plate_(x, y, H + .002, .115, 0xe9e4d6) + [posts([((x - .15, y - .08, H + .004), (x - .15, y + .08, H + .004), .012, .012)], PEW, METAL)]
    return o


def ban_d(c=0x6b4630):
    """1930: chân tiện, mặt viền, khăn giữa bàn, tô trái cây, tách trà."""
    o = [bx(-.6, .6, -.48, .48, H - .04, H, c, bev=.01, no=''), bx(-.52, .52, -.4, .4, H - .12, H - .04, shade(c, .85), bev=0)] + [lathe_leg(x, y, H - .05, .05, c) for x in (-.5, .5) for y in (-.38, .38)]
    o += [bx(-.18, .18, -.47, .47, H - .003, H + .004, 0xd9cdb2, CLOTH, 0, g=2)] + bowl(0, 0, H + .004, .14, 0xb9c4b6, None, (0xa8483a, 0xc08a3e, 0x8a9a4a))
    for x, y in ((-.4, .2), (.4, -.2)):
        o += plate_(x, y, H, .07, WHITE) + mug(x, y, H + .01, .035, .06)
    return o + book(-.4, -.24, H, .3, .22, .006, 0xcfc8b6, 14)


def ban_m(c=LOAK):
    """Sồi bo góc, chân chéo thuôn, khay, bình nước, cốc."""
    k = 5
    pts = [(sx * (.6 - .16) + .16 * math.cos(a), sy * (.48 - .16) + .16 * math.sin(a)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for a in [(a0 + i / (k - 1)) * math.pi / 2 for i in range(k)]]
    n = len(pts)
    o = [tag(mesh([(x, y, H) for x, y in pts] + [(x * .985, y * .985, H - .034) for x, y in pts], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(n + i, n + (i + 1) % n, (i + 1) % n, i) for i in range(n)], c, bevel=.006, angle=40, shade=S), WOOD, 0)]
    o += [posts([((sx * .4, sy * .28, H - .03), (sx * .5, sy * .38, 0), .06, .034) for sx in (-1, 1) for sy in (-1, 1)], shade(c, .95), n=7)]
    o += [spin(.05, .06, [(.15, H), (.16, H + .012), (.145, H + .01)], 0x6d7568, 14, GLOSS, ang=60)] + bowl(.05, .06, H + .01, .1, 0xe3ded2, None, (0xb56a3e, 0xc79a48, 0x8a9a52)) + [bottle(-.2, .2, H, .04, .24, 0x8fb0a8)]
    for x, y in ((-.38, -.22), (.4, -.16)):
        o += [bx(x - .2, x + .2, y - .14, y + .14, H, H + .003, 0x9aa49a, CLOTH, 0)] + plate_(x, y, H + .003, .12, 0xe6e2d8)
    return o + mug(.36, .26, H, c=0x6f8590)


def ban_f():
    """Mặt ngọc trai viền sáng trên chân gỗ tiện liền khối, vườn rau nhỏ giữa bàn."""
    o = [spin(0, 0, [(.3, 0), (.28, .02), (.1, .1), (.06, .32), (.1, .58), (.34, H - .045)], ASH, 16, WOOD, ang=70), spin(0, 0, [(.5, H - .045), (.55, H - .03), (.557, H - .012), (.54, H)], PEARL, 22, GLOSS, bot=True, g=0), spin(0, 0, [(.505, H - .05), (.53, H - .0445), (.5, H - .044)], 0x9fe6da, 22, GLOW, top=False, bot=True)]
    o += [spin(0, 0, [(.13, H), (.15, H + .05), (.13, H + .05), (.12, H + .03)], 0xb98a68, 12, GLOSS)] + plant(0, 0, H + .03, .16, .15, GREEN, 5, 8)
    for x, y in quat(3, .36, .5):
        o += plate_(x, y, H, .1, 0xa9bfae) + mug(x * .62 - y * .5, y * .62 + x * .5, H, .032, .1, 0xc98a68, GLOSS, 7, 0xbfe0d8)
    return o


def ban_q(c=0x6f4c30):
    """Bàn quán rượu tròn: mặt ván dày, chân trụ, cốc thiếc, bộ bài, nến."""
    o = [spin(0, 0, [(.53, H - .05), (.55, H - .04), (.55, H - .01), (.535, H)], c, 18, WOOD, bot=True, g=0), spin(0, 0, [(.075, .05), (.095, .2), (.06, .3), (.085, .5), (.07, H - .05)], shade(c, .85), 8, WOOD, top=False, ang=50)]
    o += [tag(mesh([(x * a - y * b, y * a + x * b, z) for a, b, z in ((.03, -.045, .2), (.03, .045, .2), (.4, .045, .05), (.4, -.045, .05), (.03, -.045, .06), (.03, .045, .06), (.4, .045, 0), (.4, -.045, 0))], [(0, 1, 2, 3)[::-1], (0, 3, 7, 4), (1, 5, 6, 2), (3, 2, 6, 7)], shade(c, .8), angle=30), WOOD, 0) for x, y in quat(3, 1, .5)]
    o += candle(.02, .04, H, .11, IRON)
    for i, (x, y) in enumerate(quat(4, .34, .3)):
        o += [spin(x, y, [(.045, H), (.038, H + .11), (.042, H + .12)], PEW if i % 2 else 0x9a8468, 9, METAL if i % 2 else GLOSS, top=False), spin(x, y, [(.036, H + .1), (.02, H + .108)], 0xd9c48a, 7, PLAIN), tag(sweep([(x + .04, y, H + .09), (x + .075, y, H + .07), (x + .042, y, H + .03)], .007, PEW if i % 2 else 0x9a8468, 4), METAL)]
    for i in range(4):
        b = bx(-.03, .03, -.045, .045, 0, .003, CREAM, PAPER, 0)
        b.location, b.rotation_euler = (-.06 + i * .05, -.2 - .02 * i, H + .001 * i), (0, 0, .5 - i * .35)
        o.append(b)
    return o


def ban_p():
    """Bàn quán ăn: mặt laminate viền thép, chân gang bốn nhánh, hộp khăn giấy, lọ tương."""
    o = [bx(-.56, .56, -.46, .46, H - .032, H, 0xd3cdbf, GLOSS, .01, no=''), many([(-.566, .566, -.466, -.459, H - .03, H - .004), (-.566, .566, .459, .466, H - .03, H - .004), (-.566, -.559, -.46, .46, H - .03, H - .004), (.559, .566, -.46, .46, H - .03, H - .004)], STEEL, METAL, no='')]
    o += [spin(0, 0, [(.045, .05), (.035, .1), (.035, H - .06), (.14, H - .025)], DGREY, 9, METAL, top=False)] + [posts([((0, 0, .07), (x, y, .025), .08, .05) for x, y in quat(4, .36, .6)], INK, METAL)]
    o += [bx(-.06, .06, .08, .2, H, H + .12, STEEL, METAL, .008), bx(-.045, .045, .075, .081, H + .02, H + .1, WHITE, PAPER, 0, no='b'), bottle(.12, .14, H, .024, .17, 0xa23c2c, GLOSS), bottle(-.12, .16, H, .024, .17, 0xc99a3a, GLOSS), spin(.1, .04, [(.018, H), (.018, H + .06), (.014, H + .075)], STEEL, 7, METAL)]
    for x, y, f in ((-.32, -.2, 0xb8833e), (.33, -.14, 0x9a5b36)):
        o += plate_(x, y, H, .125, 0xe9e6dc, food=f) + mug(x + .17, y + .12, H, .034, .08, WHITE)
    return o


def ban_h(c=0x6a452d):
    """Bàn họp, bàn ăn chung: sồi sẫm, hai trụ, mép soi, giấy tờ, bình mực."""
    o = [bx(-.6, .6, -.5, .5, H - .045, H, c, bev=.012, no='')]
    for s in (-1, 1):
        o += [spin(s * .34, 0, [(.06, .07), (.085, .25), (.05, .42), (.1, H - .035)], shade(c, .88), 8, WOOD, top=False, ang=50), bx(s * .34 - .05, s * .34 + .05, -.38, .38, 0, .09, shade(c, .8), bev=.02)]
    o += [bx(-.3, .3, -.025, .025, .2, .27, shade(c, .85), bev=0, no='')]
    o += book(-.32, -.24, H, .22, .3, .005, CREAM, 8) + book(.3, .22, H, .22, .3, .005, CREAM, 170) + book(.34, -.2, H, .17, .24, .035, 0x6a3a34, -12) + book(-.1, .2, H, .3, .22, .01, 0x4c5a50, 5, True)
    o += [spin(.03, -.06, [(.04, H), (.045, H + .03), (.02, H + .04), (.022, H + .055)], INK, 8, GLASS), posts([((.03, -.06, H + .04), (.08, -.02, H + .2), .006, .02)], LINEN, PAPER, 3)]
    return o + mug(-.42, .1, H, .036, .07, 0xd9d2c0)


def ban_i():
    """Bàn họp trắng chân chữ A, máy tính, cốc giấy, điện thoại hội nghị."""
    o = [bx(-.6, .6, -.5, .5, H - .028, H, 0xdad8d1, GLOSS, .008, no='')] + [posts([((s * .46, sy * .18, H - .03), (s * .52, sy * .42, 0), .045, .045) for s in (-1, 1) for sy in (-1, 1)], DGREY, METAL), posts([((s * .47, -.2, H - .05), (s * .47, .2, H - .05), .05, .05) for s in (-1, 1)], DGREY, METAL)]
    o += [spin(0, 0, [(.1, H), (.085, H + .03), (.03, H + .045)], INK, 6, PLAIN), spin(0, 0, [(.012, H + .046), (.01, H + .05)], 0x8fd6a0, 6, GLOW)]
    for x, y, r in ((-.3, -.24, 0), (.32, .22, 180)):
        q = [bx(-.16, .16, -.11, .11, 0, .012, 0x9aa0a4, METAL, .003), bx(-.13, .13, -.02, .08, .012, .014, INK, PLAIN, 0)]
        lid = [bx(-.16, .16, .108, .116, .01, .21, 0x9aa0a4, METAL, 0, no='', rot=None), bx(-.15, .15, .104, .108, .02, .2, 0x4f6f86, SCREEN, 0, no='b', g=0)]
        for p in q + lid:
            p.location, p.rotation_euler = (x, y, H), (0, 0, math.radians(180 - r))
        o += q + lid
    return o + mug(-.05, .28, H, .036, .1, WHITE, PAPER) + mug(.1, -.3, H, .036, .1, 0xa9805a, PAPER) + book(.3, -.2, H, .2, .28, .006, 0xe3e0d8, 10)


# ── bàn giấy ──
def drawers(x0, x1, y, z0, z1, n, c, knob=BRASS, face=1, m=WOOD):
    """Mặt hộc kéo quay về +Y (face 1) hay -Y (face -1)."""
    o, h = [], (z1 - z0) / n
    for i in range(n):
        a, b = z0 + i * h + .008, z0 + (i + 1) * h - .008
        o.append(bx(x0 + .012, x1 - .012, min(y, y + face * .014), max(y, y + face * .014), a, b, shade(c, 1.1), m, 0, no='f' if face > 0 else 'b'))
        o.append(bx((x0 + x1) / 2 - .03, (x0 + x1) / 2 + .03, min(y + face * .012, y + face * .03), max(y + face * .012, y + face * .03), (a + b) / 2 - .008, (a + b) / 2 + .01, knob, METAL, 0, no=''))
    return o


def giay_c(c=0x7d5638):
    """Bàn viết dốc thuộc địa: nắp nghiêng về người ngồi, lọ mực, bút lông, nến, thư."""
    o = [posts([((sx * .5, sy * .28, 0), (sx * .5, sy * .28, .6), .045, .055) for sx in (-1, 1) for sy in (-1, 1)], c), bx(-.56, .56, -.33, .33, .6, .72, c, bev=.006, no='')]
    v = [(-.54, .31, .74), (.54, .31, .74), (.54, -.14, .86), (-.54, -.14, .86), (-.54, .31, .72), (.54, .31, .72), (.54, -.14, .72), (-.54, -.14, .72)]
    o += [tag(mesh(v, [(1, 0, 3, 2), (0, 1, 5, 4), (2, 3, 7, 6), (3, 0, 4, 7), (1, 2, 6, 5)], shade(c, 1.1), bevel=.005, angle=30, shade=S), WOOD, 0), bx(-.55, .55, -.32, -.14, .72, .865, c, bev=.006)]
    b = book(0, .07, .806, .44, .3, .01, 0x6a4636, 0, True)
    for p in b:
        p.rotation_euler = (-math.atan2(.12, .45), 0, 0)
    o += b + [spin(.34, -.23, [(.035, .865), (.04, .9), (.018, .91), (.02, .925)], 0x3c4650, 8, GLASS), tag(mesh([(.34, -.23, .9), (.37, -.2, 1.02), (.42, -.18, 1.13), (.4, -.17, 1.02), (.355, -.215, .96)], [(0, 1, 2, 3, 4), (4, 3, 2, 1, 0)], LINEN), PAPER, 1)]
    return o + candle(-.42, -.23, .865, .13, BRASS) + [bx(-.2, -.02, -.28, -.18, .865, .885, CREAM, PAPER, 0), bx(-.5, .5, -.02, .02, .14, .18, shade(c, .85), bev=0, no='')] + [bx(s * .5 - .015, s * .5 + .015, -.28, .28, .14, .18, shade(c, .85), bev=0, no='') for s in (-1, 1)] + drawers(-.5, .5, .33, .61, .71, 2, c)


def giay_s(c=0x6a432b):
    """Bàn cuốn: hai tủ hộc, ngăn thư, cửa cuốn kéo nửa chừng."""
    o = [bx(-.72, .72, -.35, .35, H - .045, H, c, bev=.008, no='')]
    for s in (-1, 1):
        o += [bx(s * .5 - .2, s * .5 + .2, -.32, .32, .04, H - .045, shade(c, .92), bev=.005)] + drawers(s * .5 - .2, s * .5 + .2, .32, .08, H - .07, 4, c)
    prof = [(.18, 0), (.17, .12), (.1, .25), (0, .34), (-.14, .4), (-.34, .41), (-.34, 0)]
    for s in (-1, 1):
        o.append(tag(mesh([(s * .71 + d, y, H + z) for d in (-.014, .014) for y, z in prof], [tuple(range(7)), tuple(reversed(range(7, 14)))] + [(i, 7 + i, 7 + (i + 1) % 7, (i + 1) % 7) for i in range(7)], c, angle=40, shade=S), WOOD, 1))
    for i in range(6):
        a = math.pi / 2 * i / 6 + .5
        o.append(bx(-.7, .7, -.02 - .0, .02, -.018, .018, shade(c, 1.06 if i % 2 else .94), bev=0, no='d', g=0))
        o[-1].location, o[-1].rotation_euler = (0, -.17 + .29 * math.cos(a), H + .09 + .31 * math.sin(a)), (a - math.pi / 2, 0, 0)
    o += [bx(-.7, .7, -.35, -.33, H, H + .41, shade(c, .8), bev=0, no=''), bx(-.71, .71, -.35, -.12, H + .4, H + .425, c, bev=.006, no=''), many([(-.66 + i * .22, -.65 + i * .22, -.33, -.18, H, H + .24) for i in range(7)] + [(-.66, .67, -.33, -.18, H + .12, H + .13), (-.66, .67, -.33, -.18, H + .235, H + .245)], shade(c, 1.1))]
    o += [many([(-.6 + i * .22, -.5 + i * .22, -.3, -.2, H + (.13 if i % 2 else 0), H + (.2 if i % 2 else .07), (CREAM, 0xd9ccb0, 0xc9b28a)[i % 3]) for i in range(6)], CREAM, PAPER)] + book(0, .08, H, .3, .24, .01, 0x4c5a50, 180, True) + [spin(.5, .05, [(.06, H), (.06, H + .02), (.02, H + .03), (.02, H + .2)], BRASS, 8, METAL), spin(.5, .05, [(.04, H + .2), (.085, H + .22), (.05, H + .32), (.03, H + .42)], 0xffdfa6, 9, GLOW, top=False)]
    return o


def typer(x, y, z):
    return [bx(x - .17, x + .17, y - .14, y + .16, z, z + .07, INK, GLOSS, .015), bx(x - .17, x + .17, y - .14, y + .0, z + .07, z + .15, INK, GLOSS, .02), posts([((x - .22, y - .09, z + .17), (x + .22, y - .09, z + .17), .055, .055)], 0x23242a, GLOSS, 8, cap=True), bx(x - .11, x + .11, y - .12, y - .11, z + .16, z + .34, CREAM, PAPER, 0, no='')] + [many([(x - .13 + i * .055, x - .095 + i * .055, y + .03 + j * .04, y + .055 + j * .04, z + .07, z + .088 - j * .006) for j in range(3) for i in range(5)], 0xd6d0c0)]


def than_d(c):
    o = [bx(-.73, .73, -.36, .36, H - .04, H, c, bev=.01, no=''), bx(-.4, .4, -.33, -.31, .25, H - .04, shade(c, .85), bev=0, no='d')]
    for s in (-1, 1):
        o += [bx(s * .53 - .18, s * .53 + .18, -.33, .33, .05, H - .04, shade(c, .92), bev=.006)] + drawers(s * .53 - .18, s * .53 + .18, .33, .1, H - .06, 3, c)
    return o


def giay_d(c=0x654129):
    """Bàn gỗ 1930: máy chữ, đèn chao xanh, điện thoại, giỏ công văn."""
    o = than_d(c) + typer(-.02, .02, H) + [spin(.5, -.16, [(.08, H), (.075, H + .02), (.014, H + .03), (.014, H + .3)], BRASS, 9, METAL), tag(mesh([(.5 + a, -.16 + b, H + h) for a, b, h in ((-.16, -.05, .28), (.16, -.05, .28), (.16, .07, .28), (-.16, .07, .28), (-.14, -.02, .36), (.14, -.02, .36), (.14, .04, .36), (-.14, .04, .36))], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 0x2f6b4c, angle=30), GLOW, 0), bx(.37, .63, -.19, -.09, H + .275, H + .283, 0xffe2a8, GLOW, 0, no='u')]
    o += [spin(-.52, -.12, [(.075, H), (.06, H + .05), (.03, H + .11)], INK, 9, GLOSS), tag(sweep([(-.62, -.12, H + .1), (-.58, -.12, H + .125), (-.46, -.12, H + .125), (-.42, -.12, H + .1)], .022, INK, 6), GLOSS)]
    return o + book(.5, .16, H, .24, .32, .05, 0xd9d2c0, 4) + book(-.5, .17, H, .24, .3, .012, 0xcbb58e, -8) + mug(.28, .2, H, .034, .07)


def giay_e():
    """Bàn gỗ 1930 thứ hai: máy cộng tay quay, chồng hồ sơ buộc dây, đèn bên trái, lịch bàn, mực."""
    o = than_d(0x654129) + [bx(-.02, .24, -.14, .14, H, H + .08, 0x3a3d40, GLOSS, .01), bx(-.02, .24, -.14, .02, H + .07, H + .17, 0x3a3d40, GLOSS, .014, top=.9), many([(.005 + i * .045, .035 + i * .045, .035 + j * .032, .057 + j * .032, H + .08, H + .092) for i in range(5) for j in range(3)], 0xd6d0bd, GLOSS), posts([((.06, -.1, H + .183), (.17, -.1, H + .183), .05, .05)], 0xe6e0cf, PAPER, 8, cap=True), posts([((.24, -.02, H + .1), (.3, -.02, H + .1), .014, .014), ((.3, -.02, H + .09), (.3, -.02, H + .2), .014, .022)], BRASS, METAL, 5, cap=True)]
    o += [spin(-.52, -.18, [(.08, H), (.075, H + .02), (.014, H + .03), (.014, H + .3)], BRASS, 9, METAL), tag(mesh([(-.52 + a, -.18 + b, H + h) for a, b, h in ((-.16, -.05, .28), (.16, -.05, .28), (.16, .07, .28), (-.16, .07, .28), (-.14, -.02, .36), (.14, -.02, .36), (.14, .04, .36), (-.14, .04, .36))], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 0x2f6b4c, angle=30), GLOW, 0), bx(-.65, -.39, -.21, -.11, H + .275, H + .283, 0xffe2a8, GLOW, 0, no='u')]
    for i, t in enumerate((3, -5, 2, 7)):
        o += book(.54, -.02, H + i * .033, .24, .32, .034, (0xb39a6a, 0xc2ab7c, 0x9c8458, 0xcbb58e)[i], t)
    return o + [many([(.53, .55, -.18, .14, H + .131, H + .136)], 0x7a3238, CLOTH), spin(-.3, .2, [(.035, H), (.035, H + .045), (.015, H + .055)], INK, 8, GLOSS), tag(mesh([(-.72 + .05, .06, H), (-.72 + .25, .06, H), (-.72 + .25, .02, H + .15), (-.72 + .05, .02, H + .15), (-.72 + .05, -.03, H), (-.72 + .25, -.03, H)], [(1, 0, 3, 2), (4, 5, 2, 3), (0, 4, 3), (5, 1, 2)], 0xe3dcc6), PAPER)] + book(-.1, .24, H, .3, .2, .006, 0xe3dcc6, 4)


def monitor(x, y, z, w=.52, h=.3, c=INK, tone=0x55788c, turn=0):
    """Màn hình quay về +Y."""
    o = [bx(-w / 2, w / 2, -.018, .008, .12, .12 + h, c, PLAIN, .006, no=''), bx(-w / 2 + .012, w / 2 - .012, .008, .0095, .132, .108 + h, tone, SCREEN, 0, no='f', g=0), posts([((0, -.03, .01), (0, -.02, .2), .05, .035)], STEEL, METAL), bx(-.1, .1, -.1, .06, 0, .01, STEEL, METAL, 0)]
    for p in o:
        p.location, p.rotation_euler = (x, y, z), (0, 0, math.radians(turn))
    return o


def giay_m():
    """Bàn nâng chân thép: hai màn hình, bàn phím, tai nghe vắt, tủ hộc di động."""
    o = [bx(-.73, .73, -.36, .36, H - .028, H, LOAK, bev=.006, no='')] + [x for s in (-1, 1) for x in (posts([((s * .58, 0, .03), (s * .58, 0, H - .02), .07, .09)], WHITE, METAL), bx(s * .58 - .035, s * .58 + .035, -.32, .32, 0, .035, WHITE, METAL, .008))]
    o += [bx(-.55, .55, -.03, .03, H - .08, H - .03, WHITE, METAL, 0, no='')] + monitor(-.27, -.13, H, turn=8) + monitor(.28, -.13, H, tone=0x6a6f80, turn=-8)
    o += [bx(-.2, .16, .1, .23, H, H + .016, 0xd9d8d4, PLAIN, .004), many([(-.185 + i * .056, -.14 + i * .056, .115 + j * .036, .142 + j * .036, H + .016, H + .021) for j in range(3) for i in range(6)], 0x6a6e73), cush(.22, .28, .12, .22, H, H + .03, INK, PLAIN, 0, .02, .008, 3, 3)]
    o += mug(-.5, .14, H, .04, .09, 0x7d5a48) + [bx(.36, .7, -.25, .3, .04, .56, 0xd5d3cd, METAL, .01)] + drawers(.36, .7, .3, .07, .55, 3, 0xd5d3cd, DGREY, 1, METAL)
    return o + plant(-.62, -.2, H, .16, .13, GREEN, 4, 7, TERRA, .09, .06)


def giay_n():
    """Bàn trắng vách nỉ thấp: một màn hình lớn, laptop, giấy nhớ, ba lô dưới chân."""
    o = [bx(-.73, .73, -.34, .36, H - .028, H, 0xe3e1da, GLOSS, .006, no=''), bx(-.74, .74, -.375, -.335, .3, 1.12, 0x7f8d92, CLOTH, .008, no='', t=1)] + [posts([((sx * .68, sy * .31, 0), (sx * .68, sy * .31, H - .02), .045, .045) for sx in (-1, 1) for sy in (-1, 1)], 0xb9bcbe, METAL)]
    o += monitor(.1, -.16, H, .7, .36, INK, 0x4f7c78) + [many([(-.5 + i * .13, -.41 + i * .13, -.336, -.332, .88 + (i % 2) * .06, .97 + (i % 2) * .06, (0xd9c069, 0xd99a7a, 0x9fc0a0)[i % 3]) for i in range(3)], 0xd9c069, PAPER, no='f')]
    lap = [bx(-.16, .16, -.11, .11, 0, .012, 0x8f9498, METAL, .003), bx(-.13, .13, -.07, .03, .012, .014, INK, PLAIN, 0), bx(-.16, .16, -.118, -.11, .01, .21, 0x8f9498, METAL, 0, no=''), bx(-.15, .15, -.11, -.108, .02, .2, 0x6a7f9a, SCREEN, 0, no='f', g=0)]
    for p in lap:
        p.location, p.rotation_euler = (-.45, .05, H), (0, 0, math.radians(12))
    o += lap + mug(.5, .1, H, .038, .1, WHITE, PAPER) + book(.5, -.12, H, .2, .27, .03, 0x6b7a6a, 6)
    return o + [cush(-.66, -.38, -.35, -.15, 0, .4, 0x4f5d6a, CLOTH, 0, .08, .04, 3, 3), bx(-.61, -.43, -.155, -.11, .06, .24, 0x46525e, CLOTH, .01)]


def cong(k=7, dy=0, w=.84, z0=.07, z1=.42, ui=0):
    """Màn hình cong trong suốt: chỉ có viền mảnh và nét sáng lơ lửng, hai mặt đều thấy."""
    at = lambda u, d=0: (-w / 2 + w * u, dy - .2 - .07 * math.cos((u - .5) * 2.6) + d)  # noqa: E731
    o = [tag(sweep([(*at(i / k), H + z0) for i in range(k + 1)] + [(*at(1 - i / k), H + z1) for i in range(k + 1)], .0095, PEARL, 4, closed=True), GLOSS)]

    def net(u0, u1, a, b, c, day=.003, m=GLOW):
        n = max(1, round((u1 - u0) * k))
        v = [(*at(u0 + (u1 - u0) * i / n), H + z0 + (z1 - z0) * z) for z in (a, b) for i in range(n + 1)]
        f = [(n + 1 + i, n + 2 + i, i + 1, i) for i in range(n)]
        return tag(mesh([(x, y + day, z) for x, y, z in v] + [(x, y - day, z) for x, y, z in v], f + [tuple(2 * n + 2 + q for q in reversed(g)) for g in f], c, angle=60), m, 0)
    lam, cam, troi = 0x9fe6da, 0xf0c48a, 0xa9d4ee
    o.append(net(.0, .34, .02, .98, 0xc3dcd6, .0012, GLOSS))
    L = [(.34, 1, .84, .875, lam), (.04, .3, .86, .92, cam)]
    if ui == 0:
        L += [(.04, .16 + .14 * ((i * 7) % 5) / 5, .7 - i * .14, .745 - i * .14, (0x4f8f88, 0x4f7fa0)[i % 2]) for i in range(5)] + [(.45 + i * .11, .53 + i * .11, 0, .22 + .42 * abs(math.sin(i * 1.3 + .6)), (cam, lam, lam)[i % 3]) for i in range(5)]
    else:
        L += [(.34, 1, .38, .41, troi)] + [(.42 + i * .2, .56 + i * .2, .41, .72, (lam, cam, troi)[i]) for i in range(3)] + [(.04, .16 + .14 * ((i * 3) % 4) / 4, .68 - i * .15, .73 - i * .15, (0x4f8f88, 0x4f7fa0)[i % 2]) for i in range(4)] + [(.34, .6 + .1 * i, .24 - i * .14, .28 - i * .14, lam) for i in range(2)]
    return o + [net(*q) for q in L]


def giay_g():
    """Bàn tương lai thứ hai: mặt uốn như giay_f, màn hình hẹp, đèn vòm, sổ vải, hộp bút, ghế đẩu kê giấy."""
    o = giay_f()[:2] + cong(5, 0, .58, .08, .4, 1) + [spin(0, -.26, [(.08, H), (.07, H + .012), (.015, H + .02), (.015, H + .1)], ASH, 10, WOOD)]
    o += [tag(sweep([(.56, -.2, H), (.56, -.2, H + .3), (.5, -.14, H + .4), (.38, -.04, H + .4)], .011, PEARL, 6), GLOSS), spin(.56, -.2, [(.07, H - .002), (.065, H + .018)], PEARL, 10, GLOSS), spin(.36, -.02, [(.085, H + .36), (.07, H + .395), (.02, H + .415)], 0xb88f74, 10, GLOSS), spin(.36, -.02, [(.07, H + .363), (.07, H + .364)], 0xffe6b0, 10, GLOW)]
    o += book(-.48, .06, H, .2, .27, .024, 0xa9b49c, 8) + book(-.47, .05, H + .024, .18, .24, .018, 0xc7b394, -6) + [bx(-.14, .14, .06, .16, H - .002, H + .012, 0xd9d8d0, GLOSS, .005), spin(-.58, -.2, [(.04, H - .002), (.045, H + .1)], 0xc9a07c, 9, GLOSS, top=False), posts([((-.58 + i * .012, -.2, H + .01), (-.6 + i * .03, -.2 + (i % 2) * .02, H + .17), .009, .009) for i in range(4)], 0x5d8f86, GLOSS, 4, cap=True)]
    return o + mug(.2, .2, H, .034, .08, 0xb88f74)


def giay_f():
    """Mặt uốn liền chân, mặt gỗ sáng ghép giữa, màn hình trong suốt, cây, đèn hắt mép."""
    prof = [(-.72, 0), (-.72, .68), (-.66, H), (.66, H), (.72, .68), (.72, 0)]
    th = .035
    inn = [(-.72 + th, 0), (-.72 + th, .67), (-.65, H - th), (.65, H - th), (.72 - th, .67), (.72 - th, 0)]
    v = [(x, y, z) for y in (-.34, .34) for x, z in prof + inn]
    f = [(i, 12 + i, 12 + i + 1, i + 1) for i in range(5)] + [(6 + i + 1, 18 + i + 1, 18 + i, 6 + i) for i in range(5)] + [(i, i + 1, 7 + i, 6 + i) for i in range(5)] + [(12 + i + 1, 12 + i, 18 + i, 19 + i) for i in range(5)]
    o = [tag(mesh(v, f, PEARL, bevel=.005, angle=50, shade=S), GLOSS, 0), bx(-.63, .63, -.31, .31, H - .01, H + .002, ASH, WOOD, 0, no='d')]
    k = 7
    o += cong(k)
    o += [spin(0, -.26, [(.09, H), (.08, H + .012), (.015, H + .02), (.015, H + .1)], PEARL, 10, GLOSS), bx(-.2, .2, .04, .18, H - .002, H + .014, 0xd9d8d0, GLOSS, .005), many([(-.185 + i * .0475, -.185 + i * .0475 + .039, .05 + j * .042, .05 + j * .042 + .034, H + .013, H + .019) for i in range(8) for j in range(3)], 0xa9b0ae, GLOSS), spin(.29, .1, [(.03, H - .002), (.032, H + .012), (.015, H + .025)], 0xd9d8d0, 8, GLOSS)] + plant(.56, -.18, H, .24, .18, GREEN, 6, 8, PEARL, .11, .075)
    return o + mug(-.5, .1, H, .034, .1, 0xcfd9cf) + [bx(-.6, .6, .335, .342, H - .03, H - .018, 0xbfeadf, GLOW, 0, no='')]


def globe(x, y, z, r=.11):
    return [spin(x, y, [(.07, z), (.06, z + .02), (.012, z + .03), (.012, z + .07)], BRASS, 8, METAL), spin(x, y, [(.008, z + .06), (r * .2, z + .065), (r * .75, z + .07 + r * .32), (r, z + .07 + r), (r * .75, z + .07 + r * 1.68), (r * .2, z + .065 + r * 2)], 0x5f8390, 10, GLOSS, ang=80), many([(x - r * .7, x - r * .1, y - r * .93, y - r * .6, z + .1 + r * .4, z + .08 + r * 1.3, 0x9a8a58), (x + r * .15, x + r * .6, y - r * .92, y - r * .6, z + .07 + r * .9, z + .1 + r * 1.4, 0x7f8f5a)], 0x9a8a58, GLOSS)]


def giay_t(c=0x75502f):
    """Bàn thầy cô: gỗ sồi, quả địa cầu, chồng vở, chuông, táo."""
    o = [bx(-.68, .68, -.34, .34, H - .035, H, c, bev=.008, no=''), bx(-.62, .62, -.31, -.29, .2, H - .035, shade(c, .95), bev=0, no='d'), bx(-.62, .62, -.3, .3, H - .16, H - .035, shade(c, .9), bev=0)] + [posts([((sx * .61, sy * .29, 0), (sx * .61, sy * .29, H - .03), .05, .065) for sx in (-1, 1) for sy in (-1, 1)], shade(c, .9))]
    o += globe(-.5, -.14, H) + book(.42, -.1, H, .24, .3, .04, 0x6a3f38, 3) + book(.43, -.1, H + .037, .22, .28, .03, 0x46586a, -6) + book(.42, -.09, H + .063, .2, .27, .03, 0x8a7a4a, 5) + book(0, .1, H, .36, .26, .01, 0x4c5a50, 180, True)
    o += [spin(.16, -.18, [(.045, H), (.04, H + .03), (.012, H + .05), (.012, H + .09)], BRASS, 9, METAL), ball(-.2, -.18, H + .03, .038, 0x9a3a30, GLOSS, 7), posts([((-.2, -.18, H + .05), (-.19, -.18, H + .09), .006, .005)], WAL)]
    return o + drawers(-.6, 0, .3, H - .15, H - .045, 1, c) + drawers(0, .6, .3, H - .15, H - .045, 1, c)


def giay_u():
    """Bàn giáo viên hiện đại: laptop, chồng vở màu, ống bút, tủ hộc."""
    o = [bx(-.68, .68, -.34, .34, H - .028, H, LOAK, bev=.006, no=''), bx(-.62, .62, -.3, -.28, .3, H - .028, 0xa9b3ae, METAL, 0, no='d')] + [posts([((sx * .63, sy * .29, 0), (sx * .63, sy * .29, H - .02), .04, .04) for sx in (-1, 1) for sy in (-1, 1)], DGREY, METAL), bx(.28, .6, -.26, .28, .2, H - .02, 0xc9cbc6, METAL, .006)] + drawers(.28, .6, .28, .22, H - .05, 2, 0xc9cbc6, DGREY, 1, METAL)
    lap = [bx(-.16, .16, -.11, .11, 0, .012, 0x9aa0a4, METAL, .003), bx(-.13, .13, -.07, .03, .012, .014, INK, PLAIN, 0), bx(-.16, .16, -.118, -.11, .01, .21, 0x9aa0a4, METAL, 0, no=''), bx(-.15, .15, -.11, -.108, .02, .2, 0x5f8a80, SCREEN, 0, no='f', g=0)]
    for p in lap:
        p.location = (-.05, .02, H)
    o += lap + [many([(-.56 + d, -.3 + d, -.2 + d, .1 + d, H + i * .012, H + i * .012 + .011, c) for i, (d, c) in enumerate(((0, 0x6f8fa0), (.01, 0xb8834a), (-.008, 0x8a9a6a), (.006, 0xa85f50), (-.004, 0x6a7f96)))], 0x6f8fa0, PAPER)]
    return o + [spin(.34, -.16, [(.04, H), (.04, H + .1)], 0x5f7a74, 8, GLOSS, top=False), posts([((.34 + a * .3, -.16 + b * .3, H + .01), (.34 + a, -.16 + b, H + .17), .01, .01) for a, b in quat(4, .03)], 0xc09a4a, PLAIN, 3)] + mug(.5, .1, H, .04, .09, 0xb9654a) + plant(.56, -.2, H, .14, .11, GREEN, 9, 6, WHITE, .08, .055)


# ── bàn học trò: ngồi phía -Y ──
def hoc_c(c=0x80603e):
    """Bàn ván một: bảng chữ cầm tay (tờ chữ dưới miếng sừng), sách vần, sừng mực, bút lông."""
    o = [bx(-.39, .39, -.2, .22, .64, .68, c, bev=.005, no=''), posts([((sx * .32, .16, .65), (sx * .34, .2, 0), .05, .045) for sx in (-1, 1)] + [((sx * .32, -.1, .65), (sx * .34, -.14, 0), .05, .045) for sx in (-1, 1)], shade(c, .88)), bx(-.33, .33, .15, .18, .2, .25, shade(c, .85), bev=0, no='')]
    b = [bx(-.075, .075, -.1, .11, 0, .012, 0x8f6f4c, WOOD, 0), bx(-.017, .017, .1, .2, 0, .012, 0x8f6f4c, WOOD, 0), bx(-.062, .062, -.088, .098, .012, .0145, 0xddcb9a, GLOSS, 0), many([(-.05, .05 - .02 * (i % 3 == 2), -.07 + i * .027, -.06 + i * .027, .0145, .016) for i in range(6)], 0x4a3a2c, PAPER)]
    for p in b:
        p.location, p.rotation_euler = (-.08, -.04, .68), (0, 0, .12)
    return o + b + [spin(.31, -.1, [(.026, .678), (.022, .72), (.028, .74)], 0x6b5a42, 8, GLOSS), tag(mesh([(.31, -.1, .71), (.325, -.085, .8), (.35, -.07, .88), (.34, -.07, .8), (.318, -.092, .74)], [(0, 1, 2, 3, 4), (4, 3, 2, 1, 0)], LINEN), PAPER, 1)] + book(.24, .1, .68, .14, .19, .025, 0x6a4636, 8)


def hoc_s(c=0x8a5f38):
    """Bàn học chân gang đúc: mặt nghiêng có rãnh bút, ngăn sách hở, lọ mực."""
    o = [bx(-.37, .37, -.2, .2, .66, .685, c, bev=.006, no=''), bx(-.35, .35, -.17, .2, .55, .565, shade(c, .8), bev=0, no=''), many([(-.35, -.335, -.17, .2, .565, .66), (.335, .35, -.17, .2, .565, .66), (-.35, .35, .185, .2, .565, .66)], shade(c, .9))]
    for s in (-1, 1):
        o += [tag(sweep(_kit.curve([(s * .31, -.2, .02), (s * .31, -.07, .12), (s * .31, .04, .3), (s * .31, -.05, .45), (s * .31, -.1, .56)], 2), .018, IRON, 4), METAL), tag(sweep(_kit.curve([(s * .31, .2, .02), (s * .31, .1, .14), (s * .31, .03, .3), (s * .31, .1, .45), (s * .31, .13, .56)], 2), .018, IRON, 4), METAL)]
    o += [posts([((-.31, .03, .3), (.31, .03, .3), .03, .03)], IRON, METAL), spin(.28, .14, [(.026, .685), (.026, .7), (.016, .705)], 0x2c3440, 7, GLASS), bx(-.3, .2, .13, .15, .685, .688, shade(c, .6), PLAIN, 0)]
    return o + book(-.06, -.03, .686, .3, .2, .01, 0x4c5a50, 0, True) + [many([(-.25, .05, -.1, .12, .566, .6, 0x6a3f38), (-.22, .07, -.09, .11, .6, .63, 0x46586a)], 0x6a3f38, PAPER), posts([((.14, -.08, .69), (.22, .03, .692), .009, .007)], 0xb58a40)]


def hoc_m():
    """Mặt ép sáng, chân ống màu, hộc thép, vở, hộp bút, cặp treo."""
    c = 0x62778a
    o = [bx(-.37, .37, -.22, .22, .662, .684, LOAK, bev=.008, no=''), bx(-.325, .325, -.16, .18, .56, .668, 0x9aa3a8, METAL, 0, no='du')]
    o += [tag(sweep([(s * .33, -.19, .0), (s * .33, -.17, .645), (s * .33, .17, .645), (s * .33, .19, 0)], .014, c, 5), METAL, None, 1) for s in (-1, 1)] + [posts([((-.33, .18, .16), (.33, .18, .16), .022, .022)], c, METAL, t=1)]
    o += book(-.1, -.02, .684, .3, .21, .008, 0x5f8a80, 4, True) + [cush(.14, .32, .06, .13, .684, .725, 0xb0604a, CLOTH, 0, .02, .008, 3, 3)]
    return o + [cush(.36, .47, -.14, .14, .22, .56, 0x566a80, CLOTH, 0, .05, .02, 3, 3, both=True), posts([((.4, -.06, .54), (.35, -.04, .66), .02, .02), ((.4, .06, .54), (.35, .04, .66), .02, .02)], INK, CLOTH)]


def hoc_f():
    """Mặt hình giọt uốn liền, máy tính bảng, chậu mầm."""
    o = [bx(-.36, .36, -.2, .22, .655, .684, ASH, bev=.012, no='', seg=2), spin(0, .06, [(.19, 0), (.18, .012), (.05, .05), (.04, .35), (.06, .55), (.16, .656)], PEARL, 12, STONE, top=False, ang=70)]
    b = bx(-.13, .13, -.09, .09, 0, .01, INK, GLOSS, .004), bx(-.12, .12, -.08, .08, .01, .0115, 0x6fb0a0, SCREEN, 0, g=0)
    for p in b:
        p.location, p.rotation_euler = (-.05, -.03, .69), (.16, 0, 0)
    return o + list(b) + plant(.25, .1, .684, .13, .09, GREEN, 3, 6, 0xcfd9cf, .07, .05)


# ── bàn thợ: đứng phía -Y ──
def vise(x, y, z, c=0x55606a):
    return [bx(x - .09, x + .09, y - .02, y + .14, z, z + .05, c, METAL, .006), bx(x - .07, x + .07, y + .02, y + .06, z + .05, z + .15, c, METAL, .006), bx(x - .07, x + .07, y - .08, y - .04, z + .03, z + .15, c, METAL, .006), posts([((x, y - .2, z + .07), (x, y + .03, z + .07), .03, .03), ((x - .08, y - .18, z + .07), (x + .08, y - .18, z + .07), .016, .016)], STEEL, METAL, 6)]


def tho_c(c=0x93704a):
    """Bàn thợ mộc: mặt dày, ê tô gỗ, bào, cưa, vỏ bào, giá dụng cụ."""
    Z = .86
    o = [bx(-.86, .86, -.3, .26, Z - .09, Z, c, bev=.008, no=''), posts([((sx * .72, sy * .22, 0), (sx * .72, sy * .22, Z - .08), .09, .09) for sx in (-1, 1) for sy in (-1, 1)], shade(c, .82)), bx(-.7, .7, -.2, .2, .2, .24, shade(c, .85), bev=0, no='')]
    o += [bx(-.8, -.52, -.37, -.295, Z - .2, Z - .005, shade(c, 1.1), bev=.008, no=''), posts([((-.66, -.42, Z - .11), (-.66, -.3, Z - .11), .05, .05)], shade(c, .8), n=6, cap=True), posts([((-.66, -.415, Z - .24), (-.66, -.415, Z + .02), .018, .018)], shade(c, .7))]
    o += [bx(-.84, .84, .26, .3, Z - .09, Z + .26, shade(c, .85), bev=.004, no=''), many([(-.7 + i * .11, -.685 + i * .11, .235, .262, Z + .02 + (i % 3) * .03, Z + .2, STEEL) for i in range(5)], STEEL, METAL), many([(-.71 + i * .11, -.675 + i * .11, .23, .265, Z + .17, Z + .28, 0x7a4f30) for i in range(5)], 0x7a4f30)]
    o += [bx(-.1, .16, -.14, -.07, Z, Z + .06, 0x6a4630, bev=.008), ball(-.06, -.105, Z + .076, .022, 0x5a3a26, WOOD, 6), tag(mesh([(.3, .05, Z - .002), (.78, .02, Z - .002), (.78, .1, Z - .002), (.3, .17, Z - .002), (.3, .05, Z + .006), (.78, .02, Z + .006), (.78, .1, Z + .006), (.3, .17, Z + .006)], [(4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6)], STEEL), METAL, 0), bx(.2, .32, .05, .17, Z - .002, Z + .022, 0x7a4f30, bev=.01)]
    o += [bx(-.45, .55, -.27, -.17, Z, Z + .03, 0xc9a674, bev=.003), many([(-.6, .5, -.15, -.02, .24, .28, 0xb8935f), (-.55, .6, 0, .12, .24, .27, 0xa9834f), (-.5, .4, -.1, .05, .28, .31, 0xc9a674)], 0xb8935f)]
    k = random.Random(4)
    for _ in range(7):
        x, y = k.uniform(-.4, .6), k.uniform(-.2, .15)
        o.append(tag(mesh([(x + .03 * math.cos(a), y + d, Z + .021 + .024 * math.sin(a)) for d in (0, .025) for a in (3.6, 4.7, 5.8, 7.0, 8.2)], [(i, i + 1, 6 + i, 5 + i) for i in range(4)], 0xdcc08c, angle=80), WOOD))
    return o


def tho_s(c=0x75553a, den=True):
    """Bàn lắp ráp, bàn nguội xưởng máy: mặt bọc tôn, ê tô sắt, thùng linh kiện, đèn treo."""
    Z = .86
    o = [bx(-.86, .86, -.34, .34, Z - .07, Z, c, bev=.006, no=''), bx(-.858, .858, -.338, .2, Z - .004, Z + .006, 0x8d9294, METAL, 0), posts([((sx * .76, sy * .27, 0), (sx * .76, sy * .27, Z - .06), .07, .07) for sx in (-1, 1) for sy in (-1, 1)], IRON, METAL), bx(-.74, .74, -.24, .24, .22, .25, shade(c, .8), bev=0, no='')]
    o += vise(-.6, -.24, Z + .006) + [many([(-.3 + i * .22, -.1 + i * .22, .1, .3, Z + .006, Z + .12, (0x6a7f72, 0x8a5b42, 0x5f6f80, 0x8f7f52)[i]) for i in range(4)], 0x6a7f72, METAL)] + [ball(-.2 + i * .22 + a, .2 + b, Z + .12, .032, (STEEL, BRASS, 0x7d8286, COP)[i], METAL, 5) for i in range(4) for a, b in ((-.05, .03), (.05, -.03))]
    if den:
        o += [posts([((.72, .28, Z), (.72, .28, Z + .5), .025, .025), ((.72, .28, Z + .5), (.45, .02, Z + .58), .022, .022)], IRON, METAL), spin(.45, .02, [(.11, Z + .47), (.05, Z + .57), (.02, Z + .6)], 0x3f5f52, 9, GLOSS, ang=50), spin(.45, .02, [(.05, Z + .475), (.045, Z + .49)], 0xffe2a8, 7, GLOW, bot=True)]
    o += [spin(.1, -.12, [(.09, Z + .006), (.09, Z + .05), (.05, Z + .05), (.05, Z + .1)], 0x9aa0a2, 10, METAL), posts([((-.3, -.2, Z + .012), (-.08, -.16, Z + .012), .018, .014), ((.25, -.22, Z + .012), (.42, -.14, Z + .012), .02, .012)], STEEL, METAL)]
    return o + [many([(-.6, -.2, -.18, .16, .25, .48, 0x8a6a48), (-.1, .22, -.18, .14, .25, .42, 0x6f7f72), (.32, .62, -.15, .16, .25, .5, 0x7a5a42)], 0x8a6a48)]


def tho_h():
    """Bàn nguội khoảng 1880: như tho_s, chưa có đèn điện."""
    return tho_s(den=False)


def tho_m():
    """Bàn lắp ráp hiện đại: khung nhôm, bảng treo dụng cụ thấp, hộp linh kiện xanh, màn hình nhỏ, đèn dài."""
    Z = .86
    o = [bx(-.86, .86, -.34, .34, Z - .035, Z, 0xc9ccc8, GLOSS, .006, no=''), posts([((sx * .8, sy * .29, 0), (sx * .8, sy * .29, Z - .03), .05, .05) for sx in (-1, 1) for sy in (-1, 1)] + [((sx * .8, .31, Z - .02), (sx * .8, .31, 1.62), .045, .045) for sx in (-1, 1)] + [((sx * .79, .31, 1.615), (sx * .79, .12, 1.615), .03, .03) for sx in (-1, 1)], 0xb9bdbf, METAL), bx(-.78, .78, .3, .32, 1.02, 1.42, 0x8c979c, METAL, 0, no=''), bx(-.8, .8, -.29, .29, .24, .262, 0xaab0b2, METAL, 0, no='')]
    o += [many([(-.72 + i * .2, -.54 + i * .2, .14, .3, Z, Z + .1, (0x4f7a94, 0xb8833e)[i % 2]) for i in range(5)], 0x4f7a94, GLOSS), bx(-.8, .8, .1, .2, 1.6, 1.63, 0xb9bdbf, METAL, 0, no=''), bx(-.74, .74, .12, .18, 1.592, 1.6, 0xf3f4ee, GLOW, 0, no='u')]
    o += [many([(-.66 + i * .12, -.63 + i * .12, .28, .3, 1.1 + (i % 3) * .04, 1.32, (INK, 0xa8483a, 0xc09a3e)[i % 3]) for i in range(6)], INK), bx(.32, .68, .27, .302, 1.1, 1.36, INK, PLAIN, .004), bx(.335, .665, .266, .27, 1.115, 1.345, 0x5f8a94, SCREEN, 0, no='b', g=0)]
    o += [bx(-.3, .24, -.24, .04, Z, Z + .012, 0x4f6f68, PLAIN, .003), bx(-.18, .1, -.18, 0, Z + .012, Z + .07, 0x9aa3a6, METAL, .008), many([(-.14, .06, -.16, -.03, Z + .07, Z + .075, 0x3f6a54), (-.1, -.04, -.13, -.07, Z + .075, Z + .09, INK), (0, .04, -.1, -.05, Z + .075, Z + .095, 0xb0b4b4)], 0x3f6a54), tag(sweep([(.42, .0, Z), (.45, -.02, Z + .2), (.3, -.08, Z + .26)], .012, 0xc79a3a, 4), GLOSS)]
    return o + [many([(-.6, -.16, -.2, .18, .262, .5, 0x4f7a94), (.0, .46, -.2, .18, .262, .46, 0xa9865c)], 0x4f7a94, GLOSS)]


def tho_f():
    """Bàn chế tác: mặt gỗ trên trụ liền, máy in lớp nhỏ, khay vật liệu, vòng đèn."""
    Z = .86
    o = [bx(-.86, .86, -.34, .34, Z - .04, Z, ASH, bev=.012, no='', seg=2)] + [bx(s * .6 - .14, s * .6 + .14, -.24, .24, 0, Z - .04, PEARL, STONE, .03, no='du') for s in (-1, 1)]
    o += [bx(-.72, -.28, -.1, .26, Z, Z + .04, PEARL, GLOSS, .012), posts([((x, .2, Z + .04), (x, .2, Z + .46), .03, .03) for x in (-.68, -.32)], PEARL, METAL), posts([((-.7, .2, Z + .46), (-.3, .2, Z + .46), .05, .05)], PEARL, METAL), posts([((-.5, .2, Z + .44), (-.5, .06, Z + .245), .045, .02)], DGREY, METAL), spin(-.5, .06, [(.08, Z + .04), (.1, Z + .1), (.07, Z + .18), (.085, Z + .24)], 0xb98a68, 10, GLOSS, top=False, ang=70), spin(-.5, .06, [(.012, Z + .235), (.006, Z + .25)], 0xbfeadf, 6, GLOW)]
    o += [many([(-.1 + i * .17, .04 + i * .17, .1, .28, Z, Z + .07, (0x9fb59c, 0xc7a98a, 0x8fa3ab, 0xd9cfae)[i]) for i in range(4)], 0x9fb59c, GLOSS), bx(-.05, .3, -.24, -.02, Z, Z + .008, INK, GLOSS, .003), bx(-.04, .29, -.23, -.03, Z + .008, Z + .009, 0x6fb0a0, SCREEN, 0, g=0)]
    return o + plant(.72, .2, Z, .24, .18, GREEN, 8, 8, PEARL, .12, .08) + [spin(.52, -.1, [(.09, Z), (.1, Z + .03), (.05, Z + .09)], 0xb98a68, 9, WOOD)]


def tho_v():
    """Luống rau trong tháp vườn: khay gỗ hai hàng xà lách, ống tưới, đèn trồng."""
    Z = .8
    o = [bx(-.86, .86, -.36, .36, .5, Z, ASH, bev=.01, no=''), bx(-.82, .82, -.32, .32, Z - .02, Z + .004, 0x4a3626, LEAF, 0), posts([((sx * .76, sy * .28, 0), (sx * .76, sy * .28, .52), .06, .06) for sx in (-1, 1) for sy in (-1, 1)], 0xa9aeac, METAL)]
    for j, y in enumerate((-.17, .15)):
        for i in range(6):
            o += plant(-.68 + i * .272, y, Z, .13 + .04 * ((i + j) % 3), .15, (0x7a9a52, 0x5f8a4c, 0x8a5a5c)[(i + 2 * j) % 3], i + j * 7, 7)
    o += [posts([((sx * .82, .3, Z - .1), (sx * .82, .3, 1.5), .035, .035) for sx in (-1, 1)] + [((-.82, .3, 1.5), (.82, .3, 1.5), .04, .04), ((-.82, 0, Z + .05), (.82, 0, Z + .05), .022, .022)], 0xa9aeac, METAL), bx(-.78, .78, .1, .28, 1.46, 1.49, PEARL, GLOSS, 0, no=''), bx(-.74, .74, .13, .25, 1.452, 1.46, 0xf6dfe6, GLOW, 0, no='u')]
    return o


def ban_b():
    """Bàn bày sách trong tiệm: chồng sách bìa, giá dựng, khăn phủ."""
    o = [bx(-.4, .4, -.34, .34, .68, .72, 0x6b4a32, bev=.008, no='')] + [lathe_leg(x, y, .69, .035, 0x6b4a32, 6) for x in (-.33, .33) for y in (-.27, .27)]
    k = random.Random(2)
    for i in range(3):
        for j in range(2):
            z = .72
            for n in range(k.randint(2, 5)):
                t = .024 + k.random() * .016
                o += book(-.26 + i * .26, -.16 + j * .31, z, .17, .24, t, k.choice(BOOKS), k.uniform(-7, 7))[:2]
                z += t - .002
    return o


def ban_a():
    """Bàn áo gấp: chồng áo len, áo sơ mi, tượng cổ áo."""
    o = [bx(-.4, .4, -.34, .34, .68, .715, 0xa9825a, bev=.008, no=''), posts([((sx * .34, sy * .28, 0), (sx * .34, sy * .28, .69), .045, .05) for sx in (-1, 1) for sy in (-1, 1)], 0x8a6643), bx(-.36, .36, -.3, .3, .2, .225, 0x8a6643, bev=0, no='')]
    for i, x in enumerate((-.26, 0, .26)):
        for j, y in enumerate((-.16, .15)):
            for n in range(2 + (i + j) % 3):
                o.append(cush(x - .11, x + .11, y - .13, y + .13, .715 + n * .038 - .024, .753 + n * .038, ((0x6a7486, 0xc9bda2, 0x8a4f44, 0x5f7260, 0xd6d2c6)[(i * 2 + j * 3 + n * 2) % 5]), CLOTH, 0, .03, .005, 3, 3, .002, i + j + n))
    return o + [many([(-.32, -.02, -.26, .24, .225, .42, 0x8a7a62), (.04, .3, -.26, .24, .225, .38, 0x6f7a80)], 0x8a7a62)]


def build():
    K = {k: v for k, v in globals().items() if k.split('_')[0] in ('ban', 'giay', 'hoc', 'tho') and callable(v)}
    return {k: done(*K[k]()) for k in sorted(K)}
