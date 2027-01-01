"""Đồ của tiệm, quán, kho: quầy rượu, quầy tính tiền, quầy tiếp, kệ hàng, quầy rau, thùng, tủ đông. Khách ở phía -Y, người bán ở phía +Y.
Quầy cách nhau 1 m nên thân rộng 1,0 cho liền mặt. Mẫu thật: quầy tạp hoá Old Sturbridge; máy tính tiền National bằng đồng 1910; tủ bánh kính; băng chuyền siêu thị."""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _do import *  # noqa: E402,F401,F403
from _do import _kit  # noqa: E402,F401
from ban import book  # noqa: E402
from bep import crock, doors, pulls  # noqa: E402
from ngoi import cushv  # noqa: E402
T = .93


def than(c, top, h=T, m=WOOD, mt=WOOD, over=.05, back=True, kick=INK):
    """Thân quầy liền mặt: chân lùi, thùng, mặt nhô ra phía khách."""
    return [bx(-.5, .5, -.2, .25, 0, .1, kick, PLAIN, 0, no='du'), bx(-.5, .5, -.26, .29, .09, h - .04, c, m, 0, no='du', g=1), bx(-.505, .505, -.28 - over, .32, h - .045, h, top, mt, .008, no='')]


def nep(c, y=-.26, z0=.16, z1=.82, n=2, m=WOOD):
    """Ván lõm mặt trước quầy."""
    w = 1.0 / n
    return [bx(-.5 + i * w + .03, -.5 + (i + 1) * w - .03, y - .018, y + .002, z0, z1, shade(c, 1.1), m, .01, no='b', g=1) for i in range(n)]


# ── quầy rượu, quầy quán ──
def taps(x, y, z, n=3, c=BRASS):
    """Trụ rót bia: thân trụ đồng tròn, n vòi chĩa ra phía người bán, cần gỗ thuôn có đầu tròn, khay hứng."""
    o = [spin(x, y, [(.075, z - .004), (.07, z + .02), (.05, z + .035), (.05, z + .2), (.062, z + .215), (.05, z + .25), (.0, z + .262)], c, 12, METAL, ang=50), bx(x - .15, x + .15, y + .07, y + .2, z - .003, z + .014, STEEL, METAL, .003)]
    for i in range(n):
        a = math.radians(90 + (i - (n - 1) / 2) * 52)
        d = lambda r, h: (x + r * math.cos(a), y + r * math.sin(a), z + h)
        o += [posts([(d(.04, .19), d(.115, .19), .026, .022), (d(.11, .195), d(.115, .13), .02, .014)], c, METAL, 6, cap=True), posts([(d(.085, .2), d(.1, .34), .02, .036)], (0x6a3d2c, 0x3f5a4c, 0x8a5a34)[i % 3], GLOSS, 6), ball(*d(.1, .345), .021, (0x6a3d2c, 0x3f5a4c, 0x8a5a34)[i % 3], GLOSS, 6)]
    return o


def bar_c():
    """Quầy ván thô: thùng bia nhỏ đặt ngang, cốc thiếc, đĩa phô mai."""
    c = 0x6d4b31
    o = than(c, shade(c, 1.25)) + [many([(-.5 + i * .2 + .004, -.3 + i * .2 - .004, -.276, -.255, .1, .9) for i in range(5)], shade(c, 1.05), g=1)]
    K = []
    for a, b in ((-.16, .1), (-.06, .125), (.06, .125), (.16, .1)):
        K.append((b, a))
    k = spin(0, 0, K, 0x86643f, 12, WOOD, bot=True, ang=50)
    h = [spin(0, 0, [(.117, -.1), (.122, -.08)], IRON, 12, METAL, top=False), spin(0, 0, [(.122, .08), (.117, .1)], IRON, 12, METAL, top=False)]
    for p in [k] + h:
        p.location, p.rotation_euler = (-.22, .12, T + .13), (math.radians(90), 0, 0)
    o += [k] + h + [many([(-.33, -.29, .03, .21, T - .003, T + .07), (-.15, -.11, .03, .21, T - .003, T + .07)], shade(c, .8)), posts([((-.22, .28, T + .06), (-.22, .35, T + .06), .02, .02)], BRASS, METAL, 5, cap=True)]
    for x, y in ((.08, .1), (.2, .15), (.13, -.12)):
        o += [spin(x, y, [(.045, T - .003), (.038, T + .11), (.042, T + .12)], PEW, 9, METAL, top=False), spin(x, y, [(.038, T + .1), (.02, T + .104)], 0xd9c48a, 7, PLAIN), tag(sweep([(x + .04, y, T + .09), (x + .075, y, T + .07), (x + .042, y, T + .03)], .007, PEW, 4), METAL)]
    return o + [spin(.36, -.08, [(.1, T - .003), (.11, T + .012)], 0x9a7650, 11), tag(mesh([(.36, -.08, T + .01), (.44, -.1, T + .01), (.43, -.02, T + .01), (.36, .0, T + .01), (.36, -.08, T + .07), (.44, -.1, T + .07), (.43, -.02, T + .07), (.36, .0, T + .07)], [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 0xd3a848, angle=30), PLAIN)]


def bar_s():
    """Quầy gỗ gụ: cột tiện, thanh đồng gác chân, cần rót bia, chai."""
    o = than(MAH, 0x8a5138, mt=GLOSS, over=.08) + nep(MAH, n=2) + [spin(x, -.29, [(.035, .1), (.035, .2), (.022, .24), (.032, .5), (.022, .78), (.035, .82), (.035, .9)], shade(MAH, 1.15), 7, WOOD, ang=45) for x in (-.5, 0, .5)]
    o += [posts([((-.505, -.38, .17), (.505, -.38, .17), .035, .035)], BRASS, METAL, 7), posts([((0, -.38, .17), (0, -.27, .17), .025, .025)], BRASS, METAL, 5)] + taps(-.12, .12, T)
    return o + [bottle(.2 + i * .09, .2, T, .032, .28 + .02 * (i % 2), (0x3c5a44, 0x7a4a26, 0x8fb0a8)[i], GLASS) for i in range(3)] + [spin(x, y, [(.03, T - .003), (.036, T + .11)], 0xc98f3a, 8, GLASS) for x, y in ((-.36, -.12), (.14, -.16))] + [spin(x, y, [(.036, T + .105), (.02, T + .125)], 0xeee6d2, 8, PLAIN) for x, y in ((-.36, -.12), (.14, -.16))] + [cush(-.5, -.3, .0, .18, T - .003, T + .02, 0xd9d2c0, CLOTH, 0, .03, .003, 3, 3)]


def bar_d():
    """Quầy quán ăn nhanh: mặt tráng men viền thép, vách thép rãnh, lồng bánh ngọt, máy pha."""
    o = than(0x7d9a90, 0xdcd6c6, m=GLOSS, mt=GLOSS, over=.08, kick=INK) + [bx(-.506, .506, -.368, -.36, T - .04, T - .006, STEEL, METAL, 0, no='b'), many([(-.5 + i * .1 + .01, -.4 + i * .1 - .01, -.274, -.258, .14, .86) for i in range(10)], STEEL, METAL, g=1)]
    o += [spin(-.26, .02, [(.05, T - .003), (.02, T + .02), (.02, T + .07), (.14, T + .08), (.14, T + .09)], STEEL, 12, METAL, ang=45), spin(-.26, .02, [(.1, T + .088), (.1, T + .15), (.07, T + .165)], 0xa9623a, 10, PLAIN, ang=45), spin(-.26, .02, [(.085, T + .155), (.02, T + .18)], 0xe6d8b8, 9, PLAIN)]
    o += [bx(.12, .44, .06, .28, T - .003, T + .34, STEEL, METAL, .03, no='d', seg=2), spin(.28, .17, [(.07, T + .33), (.05, T + .4), (.015, T + .42)], STEEL, 9, METAL), many([(.2, .23, .03, .07, T + .1, T + .14), (.33, .36, .03, .07, T + .1, T + .14)], INK, GLOSS)]
    return o + mug(.02, -.2, T, .038, .085, 0xe9e4d6) + mug(.3, -.18, T, .038, .085, 0xe9e4d6) + [bx(-.06, .04, .08, .18, T - .003, T + .12, STEEL, METAL, .008), bottle(.1, .0, T, .022, .16, 0xa23c2c, GLOSS)]


def bar_m():
    """Quầy gỗ óc chó mặt đá, máy pha espresso, cốc giấy, hũ bánh quy."""
    o = than(MWAL, 0xc9c5bb, mt=STONE, over=.07) + [many([(-.5 + i * .0625 + .008, -.5 + (i + 1) * .0625 - .008, -.278, -.256, .1, .885) for i in range(16)], shade(MWAL, 1.15), g=1)]
    o += [bx(-.42, .1, .0, .28, T + .05, T + .38, 0xb4b8ba, METAL, .02, no='', seg=2), bx(-.42, .1, -.08, .28, T - .003, T + .055, INK, METAL, .008), bx(-.4, .08, .02, .26, T + .375, T + .4, INK, METAL, 0)] + [spin(x, -.03, [(.035, T + .2), (.035, T + .25), (.05, T + .25), (.05, T + .29)], STEEL, 8, METAL, bot=True) for x in (-.29, -.05)] + [posts([((x, -.06, T + .225), (x, -.17, T + .215), .022, .028)], INK, PLAIN, 5, cap=True) for x in (-.29, -.05)] + [bx(x - .05, x + .05, -.05, .01, T + .24, T + .34, 0xb4b8ba, METAL, 0, no='') for x in (-.29, -.05)]
    o += [q for i, x in enumerate((-.34, -.24, -.14, -.04)) for q in mug(x, .14, T + .4, .034, .06, WHITE)] + [spin(.22, .14, [(.036, T - .003), (.046, T + .1)], WHITE, 9, PAPER)] + [spin(.22, .14, [(.045, T + .095 + i * .03), (.049, T + .126 + i * .03)], WHITE, 9, PAPER) for i in range(4)]
    return o + [spin(.38, .1, [(.075, T - .003), (.085, T + .03), (.085, T + .16), (.07, T + .18)], 0xc9ddd6, 11, GLASS), spin(.38, .1, [(.075, T + .178), (.06, T + .2), (.015, T + .22)], LOAK, 10)] + [spin(.38, -.16, [(.1, T - .003), (.11, T + .012)], WHITE, 11, GLOSS), ball(.36, -.16, T + .04, .042, 0xa9683a, PLAIN, 7, .8), ball(.41, -.13, T + .038, .038, 0xb9803f, PLAIN, 7, .8)]


def bar_f():
    o = [bx(-.5, .5, -.2, .25, 0, .12, 0xb9b6ac, STONE, 0, no='du'), bx(-.5, .5, -.26, .29, .1, .88, PEARL, GLOSS, 0, no='du'), bx(-.505, .505, -.35, .32, .875, T, ASH, WOOD, .02, no='', seg=2), bx(-.5, .5, -.268, -.258, .83, .842, 0xbfeadf, GLOW, 0, no='b'), many([(-.5 + i * .1 + .03, -.5 + (i + 1) * .1 - .03, -.27, -.258, .16, .78) for i in range(10)], ASH, g=1)]
    # máy pha: hai vòi dưới hộp gỗ uốn, khay ly, cốc úp trên nóc
    o += [bx(-.44, -.04, -.02, .24, T - .003, T + .05, 0x8f9692, METAL, .012, no='d'), bx(-.42, -.06, .1, .24, T + .045, T + .24, PEARL, GLOSS, .03, no='', seg=2), bx(-.45, -.03, -.03, .25, T + .22, T + .37, PEARL, GLOSS, .045, no='', seg=2), bx(-.4, -.08, -.037, -.026, T + .27, T + .33, 0x2f4a4c, SCREEN, 0, no='b'), bx(-.44, -.04, -.01, .24, T + .365, T + .385, ASH, WOOD, .008, no='')]
    o += [spin(a, .03, [(.03, T + .17), (.034, T + .23)], STEEL, 8, METAL, bot=True) for a in (-.33, -.15)] + [q for a in (-.33, -.15) for q in mug(a, .03, T + .05, .032, .06, WHITE)] + [spin(a, .12, [(.04, T + .383), (.03, T + .45), (.012, T + .452)], WHITE, 9, GLOSS) for a in (-.35, -.24, -.13)]
    return o + [spin(x, y, [(.02, T - .003), (.036, T + .05), (.034, T + .12)], k, 9, GLASS) for x, y, k in ((-.02, .0, 0xb9d98f), (.1, .08, 0xe0a070), (-.05, -.2, 0x9fd8d0))] + plant(.34, .1, T, .26, .18, GREEN, 6, 8, 0xc9a07c, .1, .08)


# ── tính tiền ──
def bell_scale(x, y, z):
    """Cân đĩa đồng."""
    o = [bx(x - .12, x + .12, y - .05, y + .05, z - .003, z + .03, WAL, bev=.006), posts([((x, y, z + .02), (x, y, z + .3), .022, .018), ((x - .17, y, z + .28), (x + .17, y, z + .28), .016, .016)], BRASS, METAL, 5)]
    for s, h in ((-1, .07), (1, .1)):
        o += [spin(x + s * .16, y, [(.03, z + h), (.075, z + h + .018), (.07, z + h + .016)], BRASS, 10, METAL, ang=60), posts([((x + s * .16, y, z + .28), (x + s * .16 + a, y + b, z + h + .014), .005, .005) for a, b in ((.065, 0), (-.035, .055), (-.035, -.055))], BRASS, METAL, 3)]
    return o


def tien_c():
    """Quầy tạp hoá thuộc địa: cân đĩa, sổ ghi nợ, lọ kẹo, xấp vải."""
    c = 0x86643f
    o = than(c, shade(c, 1.15), kick=shade(c, .6)) + nep(c, n=3) + bell_scale(-.22, .02, T) + book(.12, .1, T, .26, .2, .012, 0x5b3d2a, 180, True) + [posts([((.23, .18, T), (.26, .2, T + .17), .006, .018)], LINEN, PAPER, 3)]
    return o + [spin(.36, -.12, [(.06, T - .003), (.065, T + .15), (.045, T + .17), (.05, T + .19)], 0xa9c0b4, 9, GLASS), cush(-.02, .2, -.27, -.1, T - .003, T + .05, 0x8f4b3f, CLOTH, 0, .03, .006, 3, 3), cush(.0, .18, -.25, -.11, T + .03, T + .09, 0x4d5f78, CLOTH, 0, .03, .006, 3, 3, .0, 4)]


def quay_t():
    """Quầy kính gỗ sồi: vải, khuy, hộp; trên mặt có lọ kẹo."""
    c = 0x8a5f38
    o = [bx(-.5, .5, -.22, .27, 0, .1, shade(c, .7), WOOD, 0, no='du'), bx(-.5, .5, -.28, .3, .09, .42, c, WOOD, 0, no='d'), bx(-.505, .505, -.32, .32, T - .035, T, shade(c, 1.12), WOOD, .007, no=''), many([(x0, x1, y0, y1, .41, T - .03) for x0, x1 in ((-.5, -.465), (.465, .5)) for y0, y1 in ((-.28, -.245), (.26, .3))] + [(-.5, .5, .28, .3, .41, T - .03)], c, no='ud'), bx(-.465, .465, -.27, -.262, .42, T - .035, 0xb9cfca, GLASS, 0, no='udlr')] + nep(c, -.28, .13, .38, 2)
    o += [bx(-.465, .465, -.2, .28, .64, .655, 0xb9cfca, GLASS, 0, no='')] + [cush(-.42 + i * .17, -.28 + i * .17, -.2, .1, .415, .47, (0x8f4b3f, 0x4d5f78, 0x74806a, 0xc9a860, 0x6b3540)[i], CLOTH, 0, .02, .006, 3, 3) for i in range(5)] + [many([(-.42 + i * .15, -.31 + i * .15, -.18, .0, .653, .7 + .02 * (i % 2), (0xc9bda2, 0x6a7f72, 0x9a5b46)[i % 3]) for i in range(6)], 0xc9bda2, PAPER)]
    for i in range(3):
        o += [spin(-.36 + i * .15, .08, [(.055, T - .003), (.06, T + .17), (.04, T + .19)], 0xbfd0c6, 9, GLASS), spin(-.36 + i * .15, .08, [(.042, T + .188), (.02, T + .22)], BRASS, 8, METAL), spin(-.36 + i * .15, .08, [(.057, T + .0), (.0595, T + .1)], (0xa8483a, 0xc9a24a, 0x6f8a52)[i], 9, GLOSS)]
    return o + [bx(.18, .42, -.12, .16, T - .003, T + .02, 0x6b4a32, bev=.004), spin(.3, .02, [(.05, T + .018), (.05, T + .2)], 0xc9b48a, 9, PAPER), posts([((.2, -.02, T + .1), (.4, -.02, T + .1), .012, .012)], IRON, METAL)]


def may_tien(x, y, z, c=BRASS, big=True):
    """Máy tính tiền National: thân đồng chạm có đường viền, bậc phím tròn, ngăn kéo gỗ, bảng số trong khung kính. Người bán ở +Y, khách nhìn từ -Y."""
    d = shade(c, .72)
    o = [bx(x - .21, x + .21, y - .18, y + .21, z - .003, z + .1, 0x54382a, WOOD, .01), bx(x - .17, x + .17, y + .208, y + .218, z + .02, z + .08, d, METAL, .003, no='f'), ball(x, y + .225, z + .05, .014, c, METAL, 6)]
    prof = [(.19, .1), (.19, .135), (.05, .27), (.03, .33), (-.13, .33), (-.16, .1)]
    n = len(prof)
    o += [tag(mesh([(x + s * .185, y + a, z + b) for s in (-1, 1) for a, b in prof], [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], c, bevel=.014, seg=2, angle=40, shade=S), METAL, 0)]
    o += [many([(x - .13, x + .13, y - .172, y - .148, z + .15 + i * .05, z + .165 + i * .05) for i in range(3)], d, METAL), bx(x - .2, x + .2, y - .175, y + .2, z + .095, z + .112, d, METAL, .004)]
    o += [bx(x - .17, x + .17, y - .1, y - .0, z + .325, z + .49, d, METAL, .022, no='d', seg=2), bx(x - .14, x + .14, y - .108, y - .098, z + .365, z + .46, 0xefe8d2, PAPER, 0, no='b'), bx(x - .14, x + .14, y - .002, y + .008, z + .365, z + .46, 0xefe8d2, PAPER, 0, no='f'), many([(x - .11 + i * .08, x - .065 + i * .08, y - .113, y - .106, z + .385, z + .44) for i in range(3)], INK, PLAIN, no='b'), posts([((x - .17, y - .05, z + .5), (x + .17, y - .05, z + .5), .03, .03)], c, METAL, 6, cap=True)]
    o += [spin(x - .135 + i * .054, y + .168 - j * .045, [(.019, z + .135 + j * .044), (.019, z + .168 + j * .044), (.008, z + .172 + j * .044)], (0xefe8d2, INK, 0xefe8d2)[j], 6, GLOSS) for i in range(6) for j in range(3)]
    return o + [posts([((x + .18, y + .04, z + .2), (x + .235, y + .04, z + .2), .02, .02), ((x + .235, y + .04, z + .2), (x + .235, y + .13, z + .29), .016, .016)], STEEL, METAL, 5), ball(x + .235, y + .135, z + .295, .022, 0x3a2a22, WOOD, 6)]


def tien_s():
    """Quầy gỗ sồi, máy tính tiền đồng, cuộn giấy gói."""
    c = 0x7d5233
    return than(c, 0x97683f) + nep(c, n=2) + may_tien(.1, .05, T) + [posts([((-.44, .14, T + .07), (-.18, .14, T + .07), .1, .1)], 0xc2a878, PAPER, 9, cap=True), many([(-.47, -.44, .07, .21, T - .003, T + .1), (-.18, -.15, .07, .21, T - .003, T + .1)], IRON, METAL)] + [spin(-.34, -.16, [(.05, T - .003), (.055, T + .13), (.035, T + .15)], 0xbfd0c6, 9, GLASS), spin(-.34, -.16, [(.052, T), (.0545, T + .08)], 0xa8483a, 9, GLOSS)]


def tien_d():
    """Quầy 1930: kính cong trưng hàng, máy tính tiền sơn, túi giấy."""
    c = 0x6f4a31
    return than(c, 0xcfc8b6, mt=GLOSS) + [bx(-.46, .46, -.285, -.255, .3, .84, 0xb9cfca, GLASS, .012, no='b'), many([(-.42 + i * .17, -.3 + i * .17, -.292, -.28, .34 + .25 * (i % 2), .5 + .25 * (i % 2), (0xa8533c, 0xc9a24a, 0x5f7f72, 0xd9d2c0, 0x6a7486)[i]) for i in range(5)], 0xa8533c, PAPER)] + may_tien(.14, .05, T, 0x7a7f82) + [bx(-.4, -.24, .0, .1, T - .003, T + .27, 0xb9986a, PAPER, 0, no='du'), bx(-.395, -.245, .005, .095, T + .2, T + .24, 0x8fa05a, LEAF, 0), bx(-.43, -.16, -.26, -.1, T - .003, T + .02, 0xd9d2c0, PAPER, 0)]


def tien_k():
    """Quầy thu ngân siêu thị: băng chuyền đen, máy quét, màn hình, hàng trên băng, kẹo phía trước."""
    c = 0xb9bdb9
    o = [bx(-.5, .5, -.22, .27, 0, .1, INK, PLAIN, 0, no='du'), bx(-.5, .5, -.28, .3, .09, .86, c, METAL, 0, no='du'), bx(-.505, .505, -.33, .33, .85, .9, 0x6b7f86, GLOSS, .01, no=''), bx(-.49, .12, -.24, .16, .895, .91, 0x33363a, PLAIN, 0), bx(.14, .36, -.2, .1, .895, .908, 0x9fb8bd, GLASS, .002), many([(-.505, .14, -.285, -.24, .89, .935), (-.505, .14, .16, .2, .89, .935)], STEEL, METAL)]
    o += [bx(-.42, -.32, -.1, .0, .905, 1.12, 0xb5683f, PAPER, 0), spin(-.2, -.06, [(.045, .905), (.045, 1.02)], 0x6f8a52, 9, METAL), bx(-.12, .02, -.14, .04, .905, .98, 0xd9d2c0, PAPER, 0), bottle(-.25, .08, .91, .04, .26, 0xe9e6dc, GLOSS), ball(-.02, .09, .94, .038, 0xa8483a, GLOSS, 7)]
    o += [posts([((.3, .24, .89), (.3, .24, 1.28), .04, .04)], DGREY, METAL), bx(.12, .46, .2, .228, 1.16, 1.4, INK, PLAIN, .006, no=''), bx(.135, .445, .227, .2295, 1.175, 1.385, 0x5f8a94, SCREEN, 0, no='f', g=0), bx(.18, .4, .19, .201, 1.2, 1.26, 0x8fd6a0, GLOW, 0, no='b'), bx(.36, .46, -.26, -.16, .895, 1.04, INK, PLAIN, .008), bx(.375, .445, -.262, -.258, .95, 1.03, 0x8fb8c0, SCREEN, 0, no='b')]
    o += [bx(-.48, .48, -.34, -.275, z, z + .015, 0xd0d2ce, METAL, 0, no='') for z in (.3, .5, .7)] + [many([(-.46 + i * .103, -.375 + i * .103, -.335, -.28, z + .012, z + .1 + .03 * ((i + j) % 2), (0xa8483a, 0xc9a24a, 0x4f7a94, 0x8a5b7a, 0x6f8a52, 0xd9d2c0)[(i * 2 + j) % 6]) for j, z in enumerate((.3, .5, .7)) for i in range(9)], WHITE, PAPER)]
    return o


def tien_m():
    """Quầy tiệm nhỏ hiện đại: gỗ sồi, máy bảng thanh toán, giỏ hàng nhỏ, túi vải."""
    o = than(0xe0ddd4, LOAK, m=GLOSS) + [many([(-.5 + i * .1 + .008, -.4 + i * .1 - .008, -.276, -.256, .12, .87) for i in range(10)], LOAK, g=1)]
    o += [spin(.12, .1, [(.06, T - .003), (.055, T + .012), (.02, T + .02), (.02, T + .1)], WHITE, 9, GLOSS)] + _pad(.12, .1, T)
    o += [bx(.28, .38, -.1, .04, T - .003, T + .035, INK, PLAIN, .006), bx(.29, .37, -.02, .03, T + .034, T + .0355, 0x8fb8a0, SCREEN, 0), bx(-.42, -.14, -.2, .02, T - .003, T + .1, 0xb08c5c, STRAW, .01)] + [cush(-.4 + i * .09, -.32 + i * .09, -.17, -.02, T + .05, T + .15, (0xa9b4a0, 0xc98a70, 0xd9cfae)[i], CLOTH, 0, .02, .01, 3, 3) for i in range(3)]
    return o + plant(-.34, .16, T, .2, .15, GREEN, 3, 7, WHITE, .09, .065) + [bx(.32, .46, .1, .2, T - .003, T + .24, 0xd6c8a8, CLOTH, .01, no='du')]


def _pad(x, y, z):
    o = [bx(-.13, .13, -.008, .008, -.09, .09, INK, PLAIN, .004, no=''), bx(-.12, .12, .008, .0095, -.08, .08, 0x6a9aa8, SCREEN, 0, no='f', g=0)]
    for p in o:
        p.location, p.rotation_euler = (x, y, z + .15), (math.radians(-22), 0, 0)
    return o


def quay_k():
    """Tủ kính trưng bày hiện đại, hai kệ bánh hay hàng nhỏ, đèn trong tủ."""
    o = [bx(-.5, .5, -.22, .27, 0, .1, INK, PLAIN, 0, no='du'), bx(-.5, .5, -.28, .3, .09, .36, 0xe0ddd4, GLOSS, 0, no='d'), bx(-.505, .505, -.02, .32, 1.14, 1.17, LOAK, WOOD, .006, no=''), bx(-.5, .5, .27, .3, .35, 1.145, 0xe0ddd4, GLOSS, 0, no='ud')]
    o += [tag(mesh([(-.5, -.28, .36), (.5, -.28, .36), (.5, -.26, .82), (-.5, -.26, .82), (.5, -.02, 1.15), (-.5, -.02, 1.15)], [(0, 1, 2, 3), (3, 2, 4, 5)], 0xb9d0cc, angle=20), GLASS, 0), bx(-.48, .48, -.2, .28, .66, .675, 0xb9d0cc, GLASS, 0, no=''), bx(-.46, .46, .0, .04, 1.125, 1.142, 0xffedc4, GLOW, 0, no='u'), posts([((s * .495, -.28, .35), (s * .495, -.26, .82), .014, .014) for s in (-1, 1)] + [((s * .495, -.26, .82), (s * .495, -.02, 1.15), .014, .014) for s in (-1, 1)], STEEL, METAL)]
    k = random.Random(5)
    for j, z in enumerate((.358, .673)):
        for i in range(5):
            x, y = -.38 + i * .19, -.02 + .08 * (i % 2)
            if (i + j) % 3 == 0:
                o += [spin(x, y, [(.07, z), (.07, z + .07)], 0xd9b48a, 10, PLAIN), spin(x, y, [(.072, z + .065), (.06, z + .085)], (0x8a4f3a, 0xe6d8c8)[j], 10, GLOSS)]
            else:
                o += [ball(x + k.uniform(-.02, .02) + dx, y + dy, z + .026, .036, (0xb9803f, 0xa9683a, 0xc99a58)[(i + j) % 3], PLAIN, 6, .75) for dx, dy in ((-.035, -.03), (.035, -.02), (0, .045))]
    return o + [bx(-.36, -.2, .08, .24, 1.167, 1.2, 0xd9d2c0, PAPER, 0), spin(.3, .15, [(.05, 1.167), (.06, 1.28)], 0xc9ddd6, 9, GLASS)]


def tien_f():
    o = [bx(-.5, .5, -.2, .25, 0, .12, 0xb9b6ac, STONE, 0, no='du'), bx(-.5, .5, -.26, .29, .1, .88, PEARL, GLOSS, 0, no='du'), bx(-.505, .505, -.33, .32, .875, T, ASH, WOOD, .02, no='', seg=2), bx(-.5, .5, -.268, -.258, .2, .212, 0xbfeadf, GLOW, 0, no='b')]
    o += [spin(.1, .05, [(.13, T - .003), (.12, T + .012), (.1, T + .014)], 0x3a4a48, 16, GLOSS), spin(.1, .05, [(.09, T + .0145), (.05, T + .015)], 0xbfeadf, 16, GLOW)]
    o += [bx(-.42, -.14, -.2, .04, T - .003, T + .09, ASH, WOOD, .02, no='d')] + [ball(-.36 + i * .08, -.08 + .05 * (i % 2), T + .1, .045, (0xb5533f, 0xc98a3a, 0x8a9a4a, 0xd0a050)[i], GLOSS, 7) for i in range(4)]
    return o + plant(.36, .12, T, .28, .18, GREEN, 8, 8, 0xc9a07c, .11, .08) + [bx(-.3, -.06, .14, .15, T - .003, T + .22, 0x8fc4bd, SCREEN, .003, no='')]


# ── quầy tiếp ──
def tiep_c():
    """Quầy tiếp gỗ có chấn song thấp: sổ lớn, chuông, đèn."""
    c = 0x6a452d
    o = than(c, 0x86593a) + nep(c, n=2) + [bx(-.505, .505, -.3, -.2, 1.1, 1.13, 0x86593a, bev=.006, no='')] + [posts([((-.45 + i * .15, -.25, T - .005), (-.45 + i * .15, -.25, 1.105), .03, .03) for i in range(7)], 0x86593a, n=5)]
    return o + book(-.14, .1, T, .42, .28, .016, 0x3f4a3c, 180, True) + [spin(.2, .0, [(.05, T - .003), (.045, T + .02), (.012, T + .05), (.014, T + .06)], BRASS, 9, METAL), spin(.37, .14, [(.07, T - .003), (.06, T + .02), (.014, T + .03), (.014, T + .22)], BRASS, 9, METAL), spin(.37, .14, [(.1, T + .2), (.08, T + .29), (.03, T + .32)], 0xffdfa6, 10, GLOW, bot=True)] + [bx(.06, .2, .14, .26, T - .003, T + .06, 0xd9d2c0, PAPER, 0)]


def tiep_m():
    """Quầy tiếp hiện đại: vách ốp sồi, bậc cao cho khách, màn hình, hoa."""
    o = than(0xe3e1da, 0xe9e7e0, m=GLOSS, mt=GLOSS, over=-.02) + [many([(-.5 + i * .1 + .006, -.4 + i * .1 - .006, -.3, -.255, .1, 1.1) for i in range(10)], LOAK, g=1), bx(-.505, .505, -.33, -.1, 1.09, 1.125, 0xe9e7e0, GLOSS, .008, no='')]
    o += [posts([((-.1, .06, T - .005), (-.1, .06, T + .14), .04, .04)], STEEL, METAL), bx(-.34, .14, .05, .075, T + .1, T + .4, INK, PLAIN, .006, no=''), bx(-.325, .125, .0745, .0765, T + .115, T + .385, 0x55788c, SCREEN, 0, no='f', g=0), bx(-.28, .06, .16, .27, T - .003, T + .014, 0xd9d8d4, PLAIN, .003)]
    return o + plant(.34, -.2, 1.123, .24, .15, 0x7f9a5c, 4, 7, 0x8fa3ab, .13, .05) + [bx(.22, .44, .05, .26, T - .003, T + .05, 0xcfd3d0, PAPER, 0), bx(-.42, -.28, -.28, -.16, 1.122, 1.14, 0xc9ddd6, PAPER, 0)]


def tiep_f():
    o = [bx(-.5, .5, -.2, .25, 0, .12, 0xb9b6ac, STONE, 0, no='du'), bx(-.5, .5, -.26, .29, .1, .88, PEARL, GLOSS, 0, no='du'), bx(-.505, .505, -.3, .32, .875, T, ASH, WOOD, .02, no='', seg=2), many([(-.5 + i * .1 + .025, -.4 + i * .1 - .025, -.275, -.258, .16, .82) for i in range(10)], ASH, g=1), bx(-.5, .5, -.268, -.258, .84, .85, 0xbfeadf, GLOW, 0, no='b')]
    return o + [bx(-.3, .18, .04, .048, T - .003, T + .3, 0x8fc4bd, SCREEN, .003, no='')] + plant(.34, .06, T, .3, .2, GREEN, 5, 9, 0xc9a07c, .11, .085) + [spin(-.4, .1, [(.05, T - .003), (.07, T + .05), (.05, T + .1)], 0xb98a68, 10, GLOSS, ang=60)]


# ── kệ hàng: 1,5 x 0,6 m, hàng quay ra -Y và +Y ──
def tins(x0, x1, y, z, h, pal, k, r=.045, n=7):
    o, x = [], x0 + r
    while x < x1 - r * .6:
        o.append(spin(x, y, [(r, z - .003), (r, z + h)], k.choice(pal), n, METAL))
        x += r * 2.15
    return o


def boxes(x0, x1, y0, y1, z, h, pal, k, w=.13, m=PAPER):
    q, x = [], x0
    while x < x1 - w * .7:
        u, c, t = w * k.uniform(.7, 1.25), k.choice(pal), h * k.uniform(.62, 1)
        for _ in range(k.choice((1, 2, 2, 3))):
            if x + u > x1:
                break
            q.append((x + .003, x + u - .003, y0 + k.uniform(0, .015), y1, z - .003, z + t, c))
            x += u
    return many(q, 0, m, no='d', g=1 if m == HANG else None)


def ke_c():
    """Kệ ván tạp hoá: vại gốm, hũ, cuộn vải, nến bó, xoong."""
    c, k = 0x7d5b3c, random.Random(4)
    o = [bx(min(s * .75, s * .71), max(s * .75, s * .71), -.27, .27, 0, 1.5, c, bev=.005, no='d', g=1) for s in (-1, 1)] + [bx(-.72, .72, -.27, .27, z, z + .03, shade(c, 1.1), bev=0, no='') for z in (.1, .55, .98, 1.38)] + [bx(-.72, .72, .24, .265, .1, 1.5, shade(c, .8), bev=0, no='ud', g=1)]
    o += crock(-.52, -.02, .13, .13, .3) + crock(-.22, .02, .13, .11, .24, 0x9a6a4c, 0x7a4f38) + [bx(.0, .64, -.2, .18, .128, .4, 0x9a7650, bev=.006), cush(.03, .61, -.17, .15, .36, .44, 0xd9c9a0, STRAW, 0, .05, .04, 5, 3, .012)]
    for i in range(6):
        o.append(posts([((-.62 + i * .13, -.2, .632), (-.62 + i * .13, .16, .632), .12, .12)], (0x8f4b3f, 0x4d5f78, 0xc9bda2, 0x74806a, 0xbd9f64, 0x6d5a4a)[i], CLOTH, 8, cap=True))
    o += [posts([((-.55 + i * .14, -.18, .72), (-.55 + i * .14, .14, .72), .11, .11)], (0xc9bda2, 0x74806a, 0x8f4b3f)[i], CLOTH, 8, cap=True) for i in range(3)] + [bx(.22, .5, -.18, .14, .577, .84, 0x8a6a48, bev=.006), bx(.53, .69, -.16, .1, .577, .76, 0xa9854f, STRAW, .01)]
    o += tins(-.66, -.1, -.06, 1.01, .2, (0xa89a82, 0x8a5b42, 0xc9bda2), k, .06, 8) + [many([(.02 + i * .05, .05 + i * .05, -.12, .1, 1.008, 1.03) for i in range(6)], LINEN), many([(.02 + i * .05, .05 + i * .05, -.12, .1, 1.03, 1.05) for i in range(6)], shade(LINEN, .94)), spin(.52, .0, [(.1, 1.007), (.13, 1.1), (.13, 1.2)], COP, 10, METAL)]
    return o + [spin(-.45, .0, [(.13, 1.407), (.17, 1.55), (.15, 1.55)], 0xa9854f, 10, STRAW), spin(-.45, .0, [(.15, 1.54), (.08, 1.58)], 0xb9793f, 9, PLAIN)] + crock(.0, .02, 1.41, .1, .22) + [bx(.25, .6, -.15, .15, 1.407, 1.55, 0x8a6a48, bev=.006)]


def ke_s():
    """Kệ gỗ sồi thời Victoria: hộc kéo dưới, hộp thiếc in, chai thuốc."""
    c, k = 0x7a4f30, random.Random(7)
    P = (0x8a3f34, 0x3f5a4c, 0xc2a050, 0x3f5168, 0xd3c8ae, 0x6b3540)
    o = [bx(-.75, .75, -.28, .28, 0, .5, c, WOOD, 0, no='d')] + [q for j in range(2) for q in pulls(-.73, .73, -.28, .06 + j * .22, .26 + j * .22, 4, shade(c, 1.12))] + [bx(-.77, .77, -.3, .3, .49, .53, shade(c, 1.15), bev=.008, no='')]
    o += [bx(min(s * .75, s * .71), max(s * .75, s * .71), -.2, .27, .52, 1.72, c, bev=0, no='ud', g=1) for s in (-1, 1)] + [bx(-.72, .72, -.2, .26, z, z + .028, shade(c, 1.08), bev=0, no='') for z in (.86, 1.18, 1.48)] + [bx(-.72, .72, .24, .265, .52, 1.72, shade(c, .8), bev=0, no='ud', g=1), bx(-.8, .8, -.25, .3, 1.7, 1.78, shade(c, 1.15), bev=.02, no='', seg=2)]
    o += tins(-.69, .0, -.06, .53, .22, P, k, .055, 8) + [boxes(.03, .69, -.14, .12, .53, .26, P, k, .14), boxes(-.69, .1, -.14, .12, .888, .24, P, k, .12)] + [bottle(.16 + i * .09, -.06, .888, .034, .24, (0x3c5a44, 0x7a4a26, 0x4f6f8a)[i % 3]) for i in range(6)]
    return o + [bottle(-.64 + i * .09, -.06, 1.208, .032, .2 + .02 * (i % 2), (0x7a4a26, 0x8fb0a8, 0x3c5a44)[i % 3]) for i in range(7)] + [boxes(.06, .69, -.14, .12, 1.208, .22, P, k, .11), boxes(-.69, .69, -.12, .12, 1.508, .16, P, k, .2)]


def ke_t():
    """Kệ siêu thị hai mặt: tôn trắng, hàng xếp kín, thẻ giá."""
    k = random.Random(11)
    P = (0xa8483a, 0xc9a24a, 0x4f7a94, 0x6f8a52, 0xd9d2c0, 0x8a5b7a, 0xc27a42, 0x3f6a6c)
    o = [bx(-.75, .75, -.28, .28, 0, .13, 0x8b8f93, METAL, 0, no='d'), bx(-.74, .74, -.02, .02, .12, 1.5, 0xd3d3cc, METAL, 0, no='d'), many([(s * .75 - .015, s * .75 + .015, -.28, .28, .0, .5) for s in (-1, 1)] + [(s * .75 - .015, s * .75 + .015, -.2, .2, .5, 1.5) for s in (-1, 1)], 0xc9c9c2, METAL)]
    for s in (-1, 1):
        for j, (z, d) in enumerate(((.13, .28), (.48, .25), (.82, .22), (1.14, .2))):
            if j:
                o.append(bx(-.74, .74, min(0, s * d), max(0, s * d), z - .02, z, 0xdcdcd5, METAL, 0, no=''))
            o.append(bx(-.74, .74, min(s * d, s * (d + .008)), max(s * d, s * (d + .008)), z - .035, z + .005, (0xc9a24a, 0xe9e6dc, 0xe9e6dc, 0xe9e6dc)[j], PAPER, 0, no='ud'))
            a, b = sorted((s * .04, s * (d - .02)))
            if j % 2 == (s > 0):
                o.append(boxes(-.72, .72, a, b, z, .27, P, k, .12, HANG))
            else:
                m = -.72 + 1.44 * k.uniform(.4, .6)
                if j == 1:  # túi bánh phồng xếp nghiêng
                    c = k.sample(P, 2)
                    for i in range(6):
                        x = -.72 + i * .118
                        v = cushv(-.056, .056, -.03, .03, -.11, .11, c[i // 3], GLOSS, 0, .05, .03)
                        v.location = (x + .06, s * (d - .065), z + .112)
                        v.rotation_euler = (math.radians(-6 * s), 0, math.pi if s > 0 else 0)
                        o.append(v)
                    o.append(boxes(.0, .72, a, b, z, .25, P, k, .1, HANG))
                elif j == 2:  # lọ thuỷ tinh nắp kim loại
                    for i in range(6):
                        x, c = -.67 + i * .112, (0xa8483a, 0xc98a3c, 0x6f8a52)[i // 2]
                        o += [spin(x, s * (d - .065), [(.044, z - .003), (.046, z + .1), (.032, z + .13)], c, 7, GLOSS), spin(x, s * (d - .065), [(.036, z + .128), (.036, z + .15)], 0xd9d2c0, 7, METAL)]
                    o.append(boxes(.0, .72, a, b, z, .25, P, k, .1, HANG))
                else:
                    o += [boxes(-.72, m, a, b, z, .25, P, k, .1, HANG)] + tins(m + .02, .72, s * (d - .07), z, .2, P, k, .046, 6)
    return o


def ke_l():
    """Tủ mát đứng: cửa kính, chai sữa, nước, đèn trắng, biển trên."""
    k = random.Random(3)
    o = [bx(-.75, .75, -.24, .28, .0, .16, INK, METAL, 0, no='d'), bx(-.75, .75, .24, .28, .15, 1.95, 0xc9ccc8, METAL, 0, no='d'), many([(s * .735 - .015, s * .735 + .015, -.24, .26, .15, 1.95) for s in (-1, 1)], 0xc9ccc8, METAL), bx(-.75, .75, -.26, .28, 1.78, 2.0, 0x4f7a94, GLOSS, .01, no=''), bx(-.7, .7, -.265, -.255, 1.82, 1.94, 0xdfeaf0, GLOW, 0, no='b'), tag(mesh([(c + r * math.cos(a) + w * math.cos(b), -.2665, 1.88 + r * math.sin(a) + w * math.sin(b)) for c in (-.02,) for q in range(3) for a, b, r, w in ((math.pi * q / 3 + math.pi / 6, math.pi * q / 3 + math.pi * 2 / 3, e * .048, f * .006) for e, f in ((-1, -1), (1, -1), (1, 1), (-1, 1)))], [tuple(range(q * 4, q * 4 + 4))[::-1] for q in range(3)], 0x2f6f94), PAPER), many([q for x in (-.55, -.43, -.31, .25, .37, .49) for q in ((x, x + .055, -.267, -.2655, 1.835, 1.895), (x + .016, x + .039, -.267, -.2655, 1.895, 1.925))], 0x4f7a94, PAPER, no='udlrb'), bx(-.71, .71, .232, .242, .17, 1.78, 0xe3eef0, GLOW, 0, no='b' if False else 'udlr')]
    o += [many([(x - .022, x + .022, -.265, -.235, .15, 1.79) for x in (-.72, 0, .72)] + [(-.72, .72, -.265, -.235, .15, .2)], 0xb4b8ba, METAL), posts([((s * .06, -.285, .7), (s * .06, -.285, 1.2), .022, .022) for s in (-1, 1)], STEEL, METAL, 5), many([(s * .06 - .01, s * .06 + .01, -.285, -.24, z, z + .02) for s in (-1, 1) for z in (.72, 1.16)] + [(-.07, .07, -.25, -.24, z, z + .02) for z in (.72, 1.16)], STEEL, METAL)]
    for j, z in enumerate((.16, .56, .96, 1.36)):
        o.append(bx(-.72, .72, -.2, .24, z - .015, z, 0xd9dcd8, METAL, 0, no='d'))
        x = -.66
        while x < .68:
            c = ((0xe9e6dc, 0xdfe6ea), (0xc98a3a, 0xa8483a), (0x6f8a52, 0xc9d8c8), (0x4f7a94, 0xe9e6dc))[j][k.random() > .6]
            o.append(bottle(x, -.1, z, .042, .3, c, GLOSS, 6) if j % 2 == 0 else bx(x - .042, x + .042, -.14, .0, z - .003, z + .24, c, PAPER, 0))
            x += .096
    return o


def ke_f():
    """Kệ gỗ uốn ba tầng: hộp nạp lại, lọ thuỷ tinh, rau sống."""
    o = [tag(sweep([(s * .7, .2, 0), (s * .73, .2, 1.3), (s * .6, .2, 1.52), (0, .2, 1.56)], .03, ASH, 6), WOOD) for s in (-1, 1)] + [tag(sweep([(s * .7, -.22, 0), (s * .72, -.2, .9), (s * .7, .2, 1.25)], .028, ASH, 6), WOOD) for s in (-1, 1)]
    o += [bx(-.72, .72, -d, .24, z - .03, z, PEARL, GLOSS, .01, no='') for z, d in ((.22, .27), (.62, .25), (1.02, .16))] + [bx(-.7, .7, -d - .004, -d + .004, z - .02, z - .01, 0xbfeadf, GLOW, 0, no='b') for z, d in ((.22, .27), (.62, .25), (1.02, .16))]
    for i in range(6):
        o += [spin(-.6 + i * .24, .0, [(.08, .217), (.09, .25), (.09, .46), (.06, .48)], (0xc9ddd6, 0xd9c9a0, 0xb98a68)[i % 3], 10, GLASS if i % 3 == 0 else GLOSS), spin(-.6 + i * .24, .0, [(.065, .478), (.05, .5)], ASH, 9)]
        o += plant(-.6 + i * .24, -.02, .62, .2, .14, (0x7a9a52, 0x5f8a4c, 0x8a5a5c)[i % 3], i, 7)
        o.append(bx(-.68 + i * .24, -.52 + i * .24, -.1, .14, 1.017, 1.17 + .04 * (i % 2), (0xa9b49c, 0xd0b48c, 0x8fa3ab)[i % 3], GLOSS, .02, no='d'))
    return o


def ke_b():
    """Kệ sách của tiệm sách: thấp, hai mặt, đầy gáy sách, sách dựng bìa."""
    c = 0x5f3f2a
    o = [bx(min(s * .75, s * .715), max(s * .75, s * .715), -.27, .27, 0, 1.42, c, bev=.005, no='d', g=1) for s in (-1, 1)] + [bx(-.72, .72, -.26, .26, z, z + .028, shade(c, 1.12), bev=0, no='') for z in (.08, .42, .76, 1.08)] + [bx(-.76, .76, -.28, .28, 1.4, 1.44, shade(c, 1.2), bev=.008, no=''), bx(-.72, .72, -.01, .01, .08, 1.41, shade(c, .7), bev=0, no='ud')]
    for j, z in enumerate((.108, .448, .788, 1.108)):
        for s in (-1, 1):
            f = books(-.71, .71, -.22, -.02, z - .003, .28, j * 2 + (s > 0) + 3)
            if s > 0:
                f.rotation_euler = (0, 0, math.pi)
            o.append(f)
    return o + [q for i, x in enumerate((-.45, -.05, .4)) for q in book(x, .0, 1.438, .2, .27, .05 + .02 * i, BOOKS[i * 2], 8 - i * 9)[:2]] + [bx(.1, .25, -.03, .02, 1.437, 1.68, 0x3f5168, PAPER, 0, no='d', rot=(-10, 0, 0))]


def ke_a():
    """Sào áo: ống thép, mười bốn móc áo, kệ giày phía dưới, mũ trên cùng."""
    o = [posts([((s * .7, 0, .03), (s * .7, 0, 1.5), .035, .035) for s in (-1, 1)] + [((-.7, 0, 1.49), (.7, 0, 1.49), .035, .035)] + [((s * .7, -.26, .03), (s * .7, .26, .03), .04, .04) for s in (-1, 1)], INK, METAL, 6), bx(-.7, .7, -.16, .16, .2, .225, LOAK, bev=0, no='')]
    P = (0x4d5f78, 0xc9bda2, 0x8f4b3f, 0x5f7260, 0xd6d2c6, 0x6a5648, 0x8a7a9a, 0xb08a4e)
    k, v, f, col = random.Random(8), [], [], []
    for i in range(15):
        x, c, L, w = -.62 + i * .089, P[(i * 3) % 8], k.choice((.62, .75, .95)), .022
        q = [(-.2, 1.34), (-.05, 1.42), (.05, 1.42), (.2, 1.34), (.22 - .02 * (L > .9), 1.38 - L), (-.22 + .02 * (L > .9), 1.38 - L)]
        b = len(v)
        v += [(x - w * (1 if j in (1, 2) else 1.5) + k.uniform(-.006, .006), y, z) for j, (y, z) in enumerate(q)] + [(x + w * (1 if j in (1, 2) else 1.5), y, z) for j, (y, z) in enumerate(q)]
        F = [tuple(b + j for j in range(6)), tuple(b + 6 + j for j in reversed(range(6)))] + [(b + j, b + 6 + j, b + 6 + (j + 1) % 6, b + (j + 1) % 6) for j in range(6)]
        f += F
        col += [c] * len(F)
    o += [tag(mesh(v, f, lambda i, _: col[i], angle=50, shade=(.85, 1.05)), CLOTH, 1), posts([((-.62 + i * .089, 0, 1.4), (-.62 + i * .089, 0, 1.49), .01, .01) for i in range(15)], STEEL, METAL, 3)]
    return o + [q for i in range(5) for dx in (-.04, .04) for q in [cush(-.55 + i * .27 + dx - .034, -.55 + i * .27 + dx + .034, -.13, .12, .223, .29, (0x5b3d2a, 0x2b2d32, 0x8a5b42, 0xd6d2c6, 0x4d5f78)[i], LEATHER, 0, .03, .012, 3, 3)]] + [spin(-.35, 0, [(.13, 1.505), (.14, 1.515), (.075, 1.52), (.07, 1.6), (.05, 1.62)], 0xa9854f, 11, STRAW, ang=50), spin(.3, 0, [(.12, 1.505), (.13, 1.515), (.07, 1.52), (.068, 1.59), (.05, 1.61)], 0x4a4038, 11, CLOTH, ang=50)]


def _banh(go):
    """Giá bánh mì: khung, khay gỗ nghiêng, bánh tròn, bánh dài dựng giỏ. `go`: khung gỗ, không có bảng phấn ghi giá (1700)."""
    k, kh, vl = random.Random(2), 0x7a5636 if go else INK, WOOD if go else METAL
    o = [posts([((sx * .72, sy * .25, 0), (sx * .72, sy * .25, 1.5 if sy > 0 else 1.1), .03, .03) for sx in (-1, 1) for sy in (-1, 1)] + [((-.72, .25, 1.49), (.72, .25, 1.49), .03, .03)] + [((s * .72, -.25, 1.09), (s * .72, .25, 1.3), .028, .028) for s in (-1, 1)], kh, vl, 4 if go else 5)]
    for j, z in enumerate((.25, .62, .99)):
        t = bx(-.72, .72, -.26, .26, 0, .02, 0xb08c5c, bev=0, no=''), many([(-.72, .72, -.27, -.25, 0, .07), (-.72, .72, .24, .26, 0, .07)], 0xa07a4c)
        L = list(t)
        for i in range(6 if j else 5):
            x, r = -.6 + i * (.24 if j else .3), .1 if j else .13
            L += [cush(x - r, x + r, y - .09, y + .09, .015, .1 + .02 * j, (0xb9793f, 0xa9653a, 0xc98f4a)[(i + j) % 3], PLAIN, 0, .06, .035, 3, 3, .004, i) for y in (-.12, .11)]
        for p in L:
            p.location, p.rotation_euler = (0, 0, z), (math.radians(12), 0, 0)
        o += L
    if not go:
        o += [bx(-.3, .2, .24, .27, 1.3, 1.49, 0x3a3f3d, PLAIN, .006, no=''), many([(-.24, .05, .235, .242, 1.42, 1.44), (-.24, .12, .235, .242, 1.37, 1.385), (-.24, -.02, .235, .242, 1.33, 1.345)], 0xd9d6c8, PAPER)]
    return o + [spin(.5, .1, [(.1, 1.24), (.12, 1.42), (.105, 1.42)], 0xa9854f, 10, STRAW), *([ball(.5 + x, .1 + y, z, .055, 0xb9793f, PLAIN, 7, .8) for x, y, z in ((-.045, -.03, 1.42), (.05, -.02, 1.42), (0, .05, 1.43), (0, 0, 1.47))] if go else [posts([((.5 + k.uniform(-.06, .06), .1 + k.uniform(-.05, .05), 1.3), (.5 + k.uniform(-.13, .13), .1 + k.uniform(-.08, .08), 1.85), .055, .045) for _ in range(6)], 0xc08a48, PLAIN, 6, cap=True)]), many([(-.73, .73, -.0, .26, 1.24, 1.25)], 0xa07a4c)]


def ke_w():
    return _banh(False)


def ke_g():
    return _banh(True)


def ke_v():
    """Kệ vải 1700 và 1880: hai tầng súc vải cuộn nằm, tầng trên chăn gấp, một khổ vải buông mép, mũ trên nóc. Trước 1906 tiệm chưa bày áo trên móc."""
    c, P = 0x7a5636, (0x4d5f78, 0xc9bda2, 0x8f4b3f, 0x5f7260, 0xb08a4e, 0x6a5648, 0xd6d2c6, 0x6b3f4a)
    o = [bx(min(s * .75, s * .715), max(s * .75, s * .715), -.28, .28, 0, 1.42, c, bev=.005, no='d', g=1) for s in (-1, 1)] + [bx(-.72, .72, -.27, .27, z, z + .028, shade(c, 1.12), bev=0, no='') for z in (.08, .5, .92)] + [bx(-.77, .77, -.29, .29, 1.4, 1.44, shade(c, 1.2), bev=.008, no=''), bx(-.72, .72, -.01, .01, .08, 1.41, shade(c, .7), bev=0, no='ud')]
    k = random.Random(5)
    for j, z in enumerate((.108, .528)):
        for s in (-1, 1):
            for h, (x0, x1) in enumerate(((-.7, -.02), (.02, .7))):
                for i, (y, dz) in enumerate(((.075, .058), (.2, .058), (.138, .16))):
                    w, m = P[(i * 3 + h * 2 + j * 5 + (s > 0)) % 8], k.uniform(0, .05)
                    o += [posts([((x0 + m, s * y, z + dz), (x1 - .05 + m, s * y, z + dz), .124, .124)], w, CLOTH, 9, cap=True), posts([((x0 + m - .012, s * y, z + dz), (x1 - .038 + m, s * y, z + dz), .036, .036)], 0xb08c5c, WOOD, 5, cap=True)]
    for s in (-1, 1):
        for i in range(4):
            x = -.52 + i * .345
            for q in range(2 + (i + (s > 0)) % 2):
                o.append(cush(x - .15, x + .15, *sorted((s * .03, s * .25)), .94 + q * .062, 1.03 + q * .062, P[(i * 3 + q * 2 + (s > 0)) % 8], CLOTH, 0, .035, .012, 3, 3, .003, i + q))
        x = -.36 * s
        o += [bx(x - .2, x + .2, *sorted((s * .262, s * .272)), .26, .72, P[2 if s < 0 else 0], CLOTH, 0, no=''), many([(x - .2, x + .2, *sorted((s * .268, s * .275)), z, z + .012) for z in (.29, .32)], 0xd6d2c6, CLOTH, no='')]
    return o + [spin(-.35, 0, [(.13, 1.435), (.14, 1.445), (.075, 1.45), (.07, 1.53), (.05, 1.55)], 0xa9854f, 11, STRAW, ang=50), spin(.02, .02, [(.12, 1.435), (.13, 1.445), (.07, 1.45), (.068, 1.52), (.05, 1.54)], 0x4a4038, 11, CLOTH, ang=50), cush(.3, .62, -.14, .14, 1.435, 1.52, 0xc9bda2, CLOTH, 0, .04, .012, 3, 3, .003, 3)]


# ── giữa tiệm: 0,84 x 0,74 m ──
def rau():
    """Quầy rau quả nghiêng: bốn hộc quả khác màu, thẻ giá cắm."""
    c = 0x97704a
    o = [bx(-.4, .4, -.32, .35, 0, .36, c, WOOD, 0, no='d', g=1), many([(-.41, .41, -.345, -.32, z, z + .1) for z in (.03, .15)], shade(c, 1.15))]
    tray, k = [bx(-.41, .41, -.36, .36, 0, .02, shade(c, .8), bev=0, no=''), many([(-.42, .42, -.37, -.345, 0, .12), (-.42, .42, .345, .37, 0, .12), (-.42, -.395, -.36, .36, 0, .12), (.395, .42, -.36, .36, 0, .12), (-.012, .012, -.35, .35, 0, .11), (-.4, .4, -.012, .012, 0, .11)], shade(c, 1.1), no='')], random.Random(6)
    for (x0, x1, y0, y1), r, P in (((-.39, -.015, -.34, -.015), .052, (0xa8402f, 0xb9543a)), ((.015, .39, -.34, -.015), .05, (0xcb8a33, 0xd89a45)), ((-.39, -.015, .015, .34), .056, (0x7f9a4a, 0x96ab5a)), ((.015, .39, .015, .34), .045, (0x6b3f5a, 0x7f4a5f))):
        tray += heap(x0, x1, y0, y1, .02, r, P, k.randint(1, 99), m=GLOSS, side=5)
    tray += [bx(x - .05, x + .05, y - .004, y + .004, .1, .22, 0xe6e0cc, PAPER, 0, no='') for x in (-.2, .2) for y in (-.01, .35)]
    for p in tray:
        p.location, p.rotation_euler = (0, 0, .5), (math.radians(20), 0, 0)
    return o + tray + [bx(-.4, .4, .05, .35, .35, .52, c, WOOD, 0, no='d'), many([(-.4, -.37, -.32, .1, .35, .42), (.37, .4, -.32, .1, .35, .42)], c)]


def rau_f():
    """Tháp rau thuỷ canh: ba vòng khay, rau sống, đèn trồng."""
    o = [spin(0, 0, [(.36, 0), (.35, .08), (.08, .12), (.06, .9), (.06, 1.5)], PEARL, 14, GLOSS, ang=50)]
    for j, (z, r, n) in enumerate(((.42, .34, 7), (.82, .28, 6), (1.2, .2, 4))):
        o += [spin(0, 0, [(r * .5, z - .05), (r, z - .02), (r, z + .05), (r * .9, z + .05), (r * .88, z + .02)], ASH if j % 2 else PEARL, 14, WOOD if j % 2 else GLOSS, ang=50), spin(0, 0, [(r * 1.001, z + .0), (r * 1.001, z + .012)], 0xbfeadf, 14, GLOW, top=False)]
        for i in range(n):
            a = 2 * math.pi * (i + j * .5) / n
            o += plant(r * .72 * math.cos(a), r * .72 * math.sin(a), z + .015, .18, .13, (0x7a9a52, 0x5f8a4c, 0x8a5a5c)[(i + j) % 3], i + j * 9, 6)
    return o + [spin(0, 0, [(.055, 1.47), (.1, 1.48), (.2, 1.53), (.18, 1.56), (.05, 1.58)], PEARL, 14, GLOSS, ang=60), spin(0, 0, [(.142, 1.5), (.187, 1.5225)], 0xf6dfe6, 14, GLOW)]


def dong():
    """Tủ đông nắp kính: ba khoang chia bằng vách lưới, mỗi khoang một mặt hàng xếp ngay ngắn (hộp pizza dựng, hũ kem, túi đậu), thanh giá phía trước."""
    o = [bx(-.42, .42, -.36, .37, 0, .1, INK, PLAIN, 0, no='d'), many([(-.42, .42, -.37, -.32, .09, .86), (-.42, .42, .32, .37, .09, .9), (-.42, -.37, -.33, .33, .09, .88), (.37, .42, -.33, .33, .09, .88)], 0xd9dcd8, GLOSS), bx(-.38, .38, -.33, .33, .54, .56, 0xdfe6ea, GLOSS, 0), bx(-.421, .421, -.374, -.368, .52, .62, 0x4f7a94, GLOSS, 0, no='b')]
    o += [many([(-.36, -.14, -.31 + i * .075, -.245 + i * .075, .555, .775, (0xa8483a, 0xa8483a, 0xa8483a, 0xc98a3c)[i // 2 % 4]) for i in range(8)], WHITE, HANG, g=1), many([(x - .004, x + .004, -.33, .33, .55, .83) for x in (-.125, .125)], STEEL, METAL, no='d')]
    for i in range(2):
        for j in range(5):
            x, y, c = -.06 + i * .12, -.26 + j * .13, (0xe6dcc4, 0xe6dcc4, 0xc98a8f, 0x8a6045, 0x9fc0a0)[j]
            o += [spin(x, y, [(.048, .555), (.056, .715)], 0xe9e6de, 9, PAPER, top=False), spin(x, y, [(.06, .712), (.06, .735), (.054, .74)], c, 9, GLOSS)]
    o += [cush(.14, .36, -.31 + j * .16, -.17 + j * .16, .55, .72 + .02 * (j % 2), (0x5f8f4c, 0x5f8f4c, 0xd9a24a, 0xd9a24a)[j], GLOSS, 0, .03, .03, 3, 3, .006, j) for j in range(4)]
    o += [tag(mesh([(-.4, -.35, .862), (.4, -.35, .862), (.4, -.19, .874), (-.4, -.19, .874)], [(0, 1, 2, 3)], 0xc2d6da), GLASS, 0), many([(-.42, .42, -.2, -.18, .862, .888), (-.42, .42, -.372, -.35, .855, .875), (-.42, .42, .34, .372, .895, .915)], STEEL, METAL), posts([((-.12, -.2, .892), (.12, -.2, .892), .02, .02)], INK, PLAIN, 5)]
    return o + [many([(-.33 + i * .26, -.2 + i * .26, -.379, -.37, .7, .78) for i in range(3)], 0xe9dfa0, PAPER, no='b'), many([(-.3 + i * .26, -.235 + i * .26, -.3805, -.3785, .725, .757) for i in range(3)], 0xa8483a, PLAIN, no='b')]


def thung(w, d, h, c, z=0, x=0, y=0):
    """Thùng gỗ nan."""
    o = [bx(x - w / 2 + .012, x + w / 2 - .012, y - d / 2 + .012, y + d / 2 - .012, z + .004, z + h - .01, shade(c, .72), WOOD, 0, no='d')]
    n = max(2, round(h / .14))
    for i in range(n):
        a, b = z + i * h / n + .006, z + (i + 1) * h / n - .006
        o.append(many([(x - w / 2, x + w / 2, y - d / 2, y - d / 2 + .014, a, b), (x - w / 2, x + w / 2, y + d / 2 - .014, y + d / 2, a, b), (x - w / 2, x - w / 2 + .014, y - d / 2, y + d / 2, a, b), (x + w / 2 - .014, x + w / 2, y - d / 2, y + d / 2, a, b)], shade(c, 1 + .06 * (i % 2)), no=''))
    o.append(many([(x + sx * (w / 2 - .03) - .03, x + sx * (w / 2 - .03) + .03, y + sy * d / 2 - .012, y + sy * d / 2 + .012, z, z + h) for sx in (-1, 1) for sy in (-1, 1)], shade(c, 1.12), g=1))
    o.append(many([(x - w / 2, x + w / 2, y - d / 2 + j * d / 4 + .005, y - d / 2 + (j + 1) * d / 4 - .005, z + h - .014, z + h) for j in range(4)], shade(c, 1.1)))
    return o


def thung_c():
    return thung(.8, .68, .55, 0xa9854f) + thung(.5, .46, .36, 0x97704a, .548, -.1, .04) + [tag(sweep([(.25, -.2, .56), (.33, -.05, .57), (.28, .12, .57), (.2, .0, .575), (.25, -.17, .58)], .018, 0xb59c6c, 5), STRAW)]


def barrel(x, y, z, r, h, c=0x86643f, hoop=IRON):
    o = [spin(x, y, [(r * .84, z), (r * .97, z + h * .25), (r, z + h * .5), (r * .97, z + h * .75), (r * .84, z + h), (r * .78, z + h), (r * .78, z + h - .025)], c, 12, WOOD, ang=50)]
    return o + [spin(x, y, [(r * (a - .01), z + h * b0), (r * (a + .012), z + h * (b0 + .01)), (r * (a2 + .012), z + h * (b1 - .01)), (r * (a2 - .01), z + h * b1)], hoop, 12, METAL, top=False, ang=50) for a, a2, b0, b1 in ((.87, .9, .06, .12), (.965, .98, .28, .34), (.98, .965, .66, .72), (.9, .87, .88, .94))]


def thung_b():
    """Hai thùng tròn, một bao tải."""
    return barrel(-.17, .1, 0, .24, .8) + barrel(.15, -.14, 0, .17, .55, 0x97704a) + [cush(.06, .4, .06, .34, 0, .5, 0xb9a47c, CLOTH, 0, .1, .05, 4, 3, .014), posts([((.23, .2, .5), (.23, .2, .6), .07, .13)], 0xb9a47c, CLOTH, 7, cap=True), spin(.23, .2, [(.04, .53), (.045, .55)], 0x8a6a42, 7, STRAW)]


def thung_t():
    """Bao tải chồng trên pa lét gỗ."""
    o = [many([(-.4, .4, -.34 + i * .17, -.22 + i * .17, .08, .105) for i in range(5)] + [(-.4 + i * .36, -.32 + i * .36, -.34, .36, 0, .085) for i in range(3)], 0x97704a)]
    for i, (x, y, z, r, c) in enumerate(((-.2, -.12, .1, 0, 0xc2ae84), (.2, -.12, .1, 0, 0xb39d74), (-.2, .2, .1, 0, 0xb9a47c), (.2, .2, .1, 0, 0xc2ae84), (0, -.1, .25, 90, 0xb39d74), (.02, .18, .25, 90, 0xc9b68e), (-.03, .05, .4, 8, 0xb9a47c))):
        p = cush(-.2, .2, -.15, .15, 0, .17, c, CLOTH, 0, .08, .03, 4, 3, .008, i, both=True)
        p.location, p.rotation_euler = (x, y, z), (0, 0, math.radians(r * .15 if r == 90 else r))
        o.append(p)
    return o


def thung_m():
    """Pa lét hàng: thùng các tông dán băng keo, màng quấn, nhãn."""
    o = [many([(-.4, .4, -.34 + i * .17, -.22 + i * .17, .08, .105) for i in range(5)] + [(-.4 + i * .36, -.32 + i * .36, -.34, .36, 0, .085) for i in range(3)], 0xa98a5f)]
    for x0, x1, y0, y1, z0, z1, c in ((-.39, .0, -.33, .02, .1, .48, 0xb08c62), (.005, .39, -.33, .02, .1, .42, 0xa98258), (-.39, .39, .03, .34, .1, .5, 0xb8946a), (-.37, .05, -.3, .05, .478, .8, 0xa98258), (.08, .36, .05, .33, .498, .76, 0xb08c62)):
        m = (x0 + x1) / 2
        o += [bx(x0, x1, y0, y1, z0, z1, c, PAPER, .006), many([(m - .03, m + .03, y0 - .002, y1 + .002, z1 - .1, z1 + .002)], 0xcbb088, GLOSS), many([(x1 - .14, x1 - .03, y0 - .003, y0 + .001, z0 + .05, z0 + .13)], 0xe6e4dc, PAPER)]
    return o


def thung_f():
    """Hộp hàng bo góc chồng ngàm, có dải sáng."""
    o = []
    for x0, x1, y0, y1, z0, z1, c in ((-.4, .4, -.34, .34, .02, .34, 0xd9d6cc), (-.4, .4, -.34, .34, .36, .68, 0xa9b49c), (-.38, .02, -.3, .3, .7, .96, 0xd0b48c)):
        o += [bx(x0, x1, y0, y1, z0, z1, c, GLOSS, .035, no='', seg=2), bx(x0 + .08, x1 - .08, y0 + .06, y1 - .06, z0 - .03, z0 + .01, DGREY, PLAIN, 0, no='u'), bx(x0 + .1, x1 - .1, y0 - .004, y0 + .002, (z0 + z1) / 2 - .008, (z0 + z1) / 2 + .008, 0xbfeadf, GLOW, 0, no='b')]
    return o


def build():
    K = {k: v for k, v in globals().items() if (k.split('_')[0] in ('bar', 'tien', 'tiep', 'ke', 'rau') and k != 'bar' or k in ('quay_t', 'quay_k', 'dong', 'rau', 'rau_f', 'thung_c', 'thung_b', 'thung_t', 'thung_m', 'thung_f')) and callable(v)}
    return {k: done(*K[k]()) for k in sorted(K)}
