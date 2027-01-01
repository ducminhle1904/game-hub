"""Đồ bày thêm cho lớp học, siêu thị, và dấu hiệu của thời tương lai: build/bay.ts đặt vào chỗ trống. Mặt trước -Y, lưng (phía tường) +Y. Bảng bộ phận: do-nha2/bo-phan.md."""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _do import *  # noqa: E402,F401,F403
from _do import _kit  # noqa: E402,F401
from ban import book, globe  # noqa: E402
from ngu import khung  # noqa: E402
from them import MINT, TAU, banh, mat_rb  # noqa: E402
from tiem import heap  # noqa: E402
LUC, CAM, TROI = 0x9fe6da, 0xf0c48a, 0xa9d4ee


def bang_chu(x, y, z, h=.3, nghieng=0.0, c=0x8a6440):
    """Bảng chữ cầm tay: ván có cán, tờ chữ dưới miếng sừng, viền đồng. Treo bằng cán quay xuống."""
    w = h * .5
    o = [bx(-w / 2, w / 2, -.006, .006, -h * .68, 0, c, WOOD, .003, no=''), bx(-.016, .016, -.006, .006, -h, -h * .66, c, WOOD, .003, no=''), bx(-w / 2 + .012, w / 2 - .012, -.0085, -.005, -h * .64, -.014, 0xddcb9a, GLOSS, 0, no='b')]
    o.append(many([(-w / 2 + .022, w / 2 - .022 - (.02 if i % 3 == 2 else 0), -.0105, -.008, -.034 - i * h * .085, -.026 - i * h * .085) for i in range(6)], 0x4a3a2c, PAPER, no='udlrb'))
    for p in o:
        p.location, p.rotation_euler = (x, y, z), (0, nghieng, 0)
    return o


def sach_c():
    """Kệ lớp 1700: ba tầng ván, vài quyển da, bảng chữ treo ở mép, lọ mực sừng, bó bút lông, ghế nhóm lửa."""
    c = 0x7d5b3c
    o = khung(c, 1.42, (.1, .56, 1.0), .14, .46, False)
    o += [books(-.4, .12, -.09, .1, .558, .26, 21, pal=(0x5b3d2a, 0x6a4636, 0x3f3a30, 0x7a4f38, 0x8a7a58), gap=.2), many([(.18, .4, -.1, .1, .558, .6, 0x6a4636), (.2, .39, -.09, .09, .6, .635, 0x8a7a58)], 0, PAPER)]
    o += [q for i in range(4) for q in bang_chu(-.33 + i * .2, -.157, .99, .28, (.05, -.06, .03, -.04)[i])] + [posts([((-.33 + i * .2, -.166, .985), (-.33 + i * .2, -.12, .985), .014, .014) for i in range(4)], IRON, METAL)]
    o += [spin(-.3 + i * .13, 0, [(.034, .998), (.03, 1.05), (.036, 1.08)], 0x6b5a42, 8, GLOSS) for i in range(3)] + [spin(.22, .0, [(.045, .998), (.05, 1.1)], 0x8a5b42, 9, GLOSS, top=False), posts([((.22 + .01 * i, .0, 1.0), (.17 + .035 * i, -.03 + .03 * (i % 2), 1.24), .006, .022) for i in range(4)], LINEN, PAPER, 4, cap=True)]
    return o + [spin(-.16, 0, [(.13, .098), (.16, .26), (.165, .27), (.14, .26)], 0xa9854f, 11, STRAW, ang=50), many([(-.24 + i * .05, -.2 + i * .05, -.08, .08, .2, .29, (CREAM, 0xd9ccb0)[i % 2]) for i in range(4)], 0, PAPER), bx(.08, .38, -.1, .1, .098, .3, 0x8a6a48, bev=.008), many([(.07, .39, -.108, .108, .16, .18)], IRON, METAL, no='')]


def sach_s():
    """Tủ sách lớp học gỗ sồi: ba tầng sách đều gáy, quả địa cầu, bản đồ cuộn trên nóc."""
    c = 0x7a5232
    o = khung(c, 1.3, (.08, .48, .88), .155, .5) + [q for j, z in enumerate((.08, .48, .88)) for q in (books(-.46, .46, -.1, .12, z - .003, .33, 31 + j, pal=(0x6b3540, 0x3f5a4c, 0x8a5b42, 0x3f5168, 0x8a7a4a, 0x8a7a4a), gap=.08), bx(-.49, .49, -.165, -.15, z - .03, z + .006, shade(c, 1.15), no=''))]
    return o + globe(-.26, 0, 1.32, .13) + [posts([((.0, .05, 1.345), (.46, .05, 1.345), .055, .055), ((.02, -.03, 1.342), (.44, -.01, 1.342), .05, .05), ((.03, .01, 1.392), (.45, .015, 1.392), .05, .05)], 0xe0d6ba, PAPER, 7, cap=True)]


def sach_m():
    """Kệ thấp lớp học nay: ba hàng ô, hộp nhựa màu trầm, sách tranh, khối xếp, chậu cây."""
    o = [bx(-.62, .62, -.18, .18, 0, .06, shade(LOAK, .8), WOOD, 0, no='d'), bx(-.62, .62, .16, .18, .06, 1.02, shade(LOAK, .9), WOOD, 0, no='ud'), bx(-.64, .64, -.19, .19, 1.0, 1.035, LOAK, WOOD, .008, no='')] + [many([(x - .012, x + .012, -.18, .17, .06, 1.005) for x in (-.608, -.2, .2, .608)] + [(-.61, .61, -.175, .17, z - .011, z + .011) for z in (.065, .385, .7)], LOAK, WOOD, no='')]
    k, P = random.Random(5), (0x6f9fb8, 0xd0a85a, 0x8fae7a, 0xc98a72)
    for i, x in enumerate((-.4, 0, .4)):
        for j, z in enumerate((.076, .396, .711)):
            if (i + j) % 3 == 1:
                o.append(books(x - .17, x + .17, -.12, .12, z - .003, .25, 41 + i + j, pal=(0xa8483a, 0x3f6f86, 0xd9b24a, 0x5f8a4c, 0xe6dcc4, 0x7a5a86), gap=.05))
            else:
                c = P[(i * 2 + j) % 4]
                o += [bx(x - .165, x + .165, -.165, .13, z, z + .19, c, GLOSS, .014, no='', top=1.0), bx(x - .05, x + .05, -.1695, -.163, z + .1, z + .14, WHITE, PAPER, 0, no='b')] + [bx(x - .1 + .1 * e, x - .03 + .1 * e, -.06, .04, z + .186, z + .23 + .02 * (e % 2), P[(e + i) % 4], GLOSS, .004) for e in range(2)]
    for i, (x, z, c) in enumerate(((.1, 1.033, 0xd0a85a), (.19, 1.033, 0x6f9fb8), (.145, 1.101, 0xc98a72), (.3, 1.033, 0x8fae7a))):
        o.append(bx(x - .035, x + .035, -.06, .01, z, z + .07, c, GLOSS, .005))
    return o + plant(-.42, .02, 1.033, .26, .2, GREEN, 3, 9, 0xb98a68, .12, .09) + [many([(-.2, .02, -.1, .08, 1.033, 1.05, 0x3f6f86), (-.18, .0, -.09, .07, 1.05, 1.064, 0xd9b24a)], 0, PAPER)]


def kinh_nhin(x, y, z, w, h, seed=0, c=LUC, khung_=PEARL):
    """Màn hình trong suốt: viền, một dải kính mờ bên trái mang danh mục, phần còn lại nhìn xuyên qua, chỉ có nét sáng to."""
    k, t = random.Random(seed), .012 + .006 * (w > .8)
    o = [many([(x - w / 2 - t, x + w / 2 + t, y - .011, y + .011, z + (h if s else -t), z + (h + t if s else 0)) for s in (0, 1)] + [(x + s * (w / 2 + t / 2) - t / 2, x + s * (w / 2 + t / 2) + t / 2, y - .011, y + .011, z - t / 2, z + h + t / 2) for s in (-1, 1)], khung_, GLOSS, no=''), bx(x - w / 2, x - w * .2, y - .0015, y + .0015, z, z + h, 0xc3dcd6, GLOSS, 0, no='udlr')]
    L, r = [], lambda a, b, p, q, col=c: L.append((x - w / 2 + w * a, x - w / 2 + w * b, y - .0045, y + .0045, z + h * p, z + h * q, col))
    r(.04, .24, .88, .94, CAM), r(.3, 1.0, .87, .89)
    for i in range(6):
        r(.04, .12 + .13 * k.random(), .74 - i * .12, .775 - i * .12, (0x4f8f88, 0x4f7fa0)[i % 2])
    for i in range(6):
        a = .38 + i * .1
        r(a, a + .065, 0, .16 + .36 * abs(math.sin(i * 1.1 + seed)), (CAM, c, c)[i % 3])
    o.append(many(L, c, GLOW, no='udlr'))
    R, q = h * .13, (x + w * .2, z + h * .74)  # vòng tròn đo, treo dưới vạch trên
    return o + [tag(mesh([(q[0] + e * math.cos(TAU * i / 16), y + s, q[1] + e * math.sin(TAU * i / 16)) for s in (-.004, .004) for e in (R * .68, R) for i in range(16)], [(i, (i + 1) % 16, 16 + (i + 1) % 16, 16 + i) for i in range(16)] + [(32 + i, 48 + i, 48 + (i + 1) % 16, 32 + (i + 1) % 16) for i in range(16)], CAM, angle=60), GLOW, 0)]


def hien_f():
    """Màn hình đứng trong suốt trên chân ngọc trai: nhìn xuyên qua được."""
    return kinh_nhin(0, 0, .72, 1.2, .95, 2) + [spin(0, 0, [(.26, 0), (.25, .022), (.06, .035), (.03, .06), (.026, .7), (.05, .715)], PEARL, 18, GLOSS, ang=50), spin(0, 0, [(.245, .006), (.2625, .01), (.2625, .018), (.245, .024)], LUC, 18, GLOW, top=False), bx(-.3, .3, -.022, .022, .695, .722, PEARL, GLOSS, .008, no='')]


def sach_f():
    """Kệ uốn: ba mâm ôm nhau trên hai cột, sách, bảng kính nhỏ, chậu rau."""
    o = [bx(s * .48 - .03, s * .48 + .03, -.05, .05, 0, 1.5, PEARL, GLOSS, .02, no='d', seg=2) for s in (-1, 1)]
    for j, z in enumerate((.3, .72, 1.14, 1.5)):
        o += [bx(-.62, .62, -.17, .17, z - .03, z, ASH if j % 2 else PEARL, WOOD if j % 2 else GLOSS, .014, no='', seg=2), bx(-.58, .58, -.1745, -.168, z - .02, z - .011, LUC, GLOW, 0, no='b')]
    o += [books(-.42, .16, -.1, .1, .298, .27, 51, pal=(0xa9b49c, 0xc7b394, 0x8fa3ab, 0xb88f74, 0xe6dcc4), gap=.1), books(-.05, .42, -.1, .1, .718, .25, 52, pal=(0xa9b49c, 0xc7b394, 0x8fa3ab, 0xb88f74, 0xe6dcc4), gap=.1)]
    return o + kinh_nhin(-.24, 0, .731, .3, .24, 4) + plant(.3, .0, .298, .24, .15, 0x8aa25c, 7, 9, 0xd9e0d6, .1, .08) + [q for i in range(3) for q in plant(-.34 + i * .32, 0, 1.138 if i < 2 else 1.138, .2, .13, (GREEN, 0x7a9a52, 0x9ab06a)[i], i + 2, 7, 0xe3e6dc, .1, .075)] + [spin(.38, 0, [(.07, 1.498), (.09, 1.56), (.05, 1.66), (.06, 1.68)], 0xb88f74, 12, GLOSS, ang=50), spin(-.3, 0, [(.13, 1.498), (.15, 1.53), (.14, 1.535)], ASH, 14, WOOD)]


def moc_s():
    """Chỗ treo áo cặp: ván có móc sắt trên hai cột, ghế băng dưới, áo dạ, mũ rơm, cặp da, ủng."""
    c = 0x7a5232
    o = [posts([((s * .68, .12, 0), (s * .68, .12, 1.58), .055, .045) for s in (-1, 1)] + [((s * .68, -.16, 0), (s * .68, -.16, .4), .055, .045) for s in (-1, 1)], c, cap=True), bx(-.74, .74, .09, .115, 1.4, 1.52, c, bev=.006, no=''), bx(-.74, .74, -.02, .14, 1.56, 1.585, shade(c, 1.12), bev=.004, no=''), bx(-.74, .74, -.2, .15, .39, .425, shade(c, 1.1), bev=.008, no='')]
    X = [-.55 + i * .22 for i in range(6)]
    o += [tag(sweep([(x, .1, 1.44), (x, .03, 1.43), (x, .005, 1.47)], .008, IRON, 4), METAL) for x in X]
    for x, col, L in ((X[0], 0x5b4a44, .72), (X[1], 0x6b7a5c, .6), (X[3], 0x7a4a42, .68), (X[4], 0x4d5a6a, .58)):
        o.append(spin(x, .045, [(.115, 1.42 - L), (.1, 1.24), (.085, 1.36), (.03, 1.44)], col, 7, CLOTH, ang=70))
    o += [bx(X[2] - .1, X[2] + .1, -.03, .06, 1.1, 1.28, 0x6a4636, LEATHER, .014, no=''), posts([((X[2] - .08, .015, 1.27), (X[2], .02, 1.46), .018, .006), ((X[2] + .08, .015, 1.27), (X[2], .02, 1.46), .018, .006)], 0x5a3a2c, LEATHER)]
    o += [spin(X[5], .03, [(.14, 1.4), (.145, 1.408), (.08, 1.42), (.07, 1.49), (.04, 1.5)], 0xc9ab6a, 12, STRAW, bot=True, ang=50)]
    return o + [q for x in (-.4, -.28, .16, .28) for q in (bx(x - .04, x + .04, -.1, .09, 0, .07, 0x3f2f26, LEATHER, .02), spin(x, .04, [(.045, .05), (.05, .22), (.046, .225)], 0x3f2f26, 8, LEATHER))] + [bx(.38, .6, -.13, .08, .423, .5, 0x8a6a48, PAPER, .006)]


def moc_m():
    """Dãy ngăn đồ học trò: bốn ô có móc, ba lô, áo khoác, hộp cơm; ghế liền bên dưới."""
    P = (0x6f9fb8, 0xc98a5a, 0x7f9a6a, 0xb0655a)
    o = [bx(-.72, .72, .15, .17, 0, 1.5, shade(LOAK, .92), WOOD, 0, no='ud'), many([(x - .012, x + .012, -.17, .16, 0, 1.5) for x in (-.708, -.354, 0, .354, .708)] + [(-.71, .71, -.17, .16, z - .012, z + .012) for z in (1.2, 1.5)], LOAK, WOOD, no=''), bx(-.72, .72, -.2, .16, .33, .37, LOAK, WOOD, .008, no=''), bx(-.7, .7, -.15, .15, 0, .05, INK, PLAIN, 0, no='d')]
    for i, x in enumerate((-.531, -.177, .177, .531)):
        o += [bx(x - .12, x + .12, -.14, .12, 1.21, 1.35, P[(i + 1) % 4], GLOSS, .012, no=''), bx(x - .045, x + .045, -.147, -.138, 1.26, 1.3, WHITE, PAPER, 0, no='b'), posts([((x, .16, 1.1), (x, .07, 1.1), .016, .016)], STEEL, METAL, 5, cap=True)]
        if i != 2:
            o += [bx(x - .13, x + .13, -.06, .11, .66, 1.05, P[i], CLOTH, .05, no='', seg=2), bx(x - .1, x + .1, -.1, -.04, .69, .86, shade(P[i], .82), CLOTH, .025, no='b', seg=2), posts([((x, .05, 1.03), (x, .09, 1.11), .03, .012)], INK)]
        else:
            o += [spin(x, .06, [(.14, .56), (.12, .8), (.1, .98), (.03, 1.11)], 0x5d6f80, 8, CLOTH, ang=70)]
        o += [bx(x + s * .05 - .035, x + s * .05 + .035, -.12, .08, .048, .12, (WHITE, 0x3f4a56, 0xa8563c, 0x8a8f92)[i], GLOSS, .02) for s in (-1, 1)]
    return o


def dan_s():
    """Đàn đứng gỗ gụ: nắp phím mở, bản nhạc, hai chân nến đồng, ghế đẩu xoay."""
    c = 0x5a3424
    o = [bx(-.72, .72, -.02, .3, .04, 1.2, c, WOOD, .008, no='d'), bx(-.75, .75, -.05, .32, 1.19, 1.24, shade(c, 1.15), WOOD, .012, no=''), bx(-.74, .74, -.05, .31, 0, .1, shade(c, .85), WOOD, .008), bx(-.7, .7, -.3, .0, .62, .68, shade(c, 1.06), WOOD, .01, no=''), many([(s * .71 - .035, s * .71 + .035, -.3, .0, .62, .79) for s in (-1, 1)], c, WOOD)] + [spin(s * .66, -.25, [(.045, 0), (.05, .06), (.03, .12), (.045, .3), (.03, .5), (.05, .6), (.05, .63)], c, 8, WOOD, ang=45) for s in (-1, 1)]
    o += [bx(-.66, .66, -.28, -.13, .678, .705, 0xe9e4d4, GLOSS, 0), many([(-.64 + i * .0367 - .009, -.64 + i * .0367 + .009, -.22, -.13, .703, .717) for i in range(1, 36) if i % 7 not in (0, 3)], INK, GLOSS), many([(-.6405 + i * .0367 + .0155, -.6405 + i * .0367 + .0185, -.281, -.225, .702, .7065) for i in range(35)], 0x8d8a82, PLAIN), bx(-.66, .66, -.13, -.0, .69, .76, shade(c, 1.1), WOOD, .004)]
    n = [bx(-.3, .3, -.01, .01, 0, .28, shade(c, 1.2), WOOD, .004, no=''), bx(-.2, -.005, -.0155, -.008, .02, .27, CREAM, PAPER, 0, no='b'), bx(.005, .2, -.0155, -.008, .02, .27, CREAM, PAPER, 0, no='b'), many([(s + .02, s + .17, -.0175, -.0145, .05 + j * .045, .062 + j * .045) for s in (-.2, .005) for j in range(5)], 0x5a524a, PAPER, no='udlrb')]
    for p in n:
        p.location, p.rotation_euler = (0, -.06, .79 - .035), (math.radians(-12), 0, 0)
    o += n + [posts([((s * .5, -.005, 1.0), (s * .5, -.14, .98), .012, .012), ((s * .5, -.14, .98), (s * .5, -.14, 1.05), .022, .03)], BRASS, METAL, 6, cap=True) for s in (-1, 1)] + [posts([((s * .5, -.14, 1.045), (s * .5, -.14, 1.17), .02, .018)], CREAM, PLAIN, 6, cap=True) for s in (-1, 1)]
    return o + [spin(-.1, -.62, [(.17, .47), (.18, .5), (.17, .525)], 0x6b3540, 12, LEATHER, bot=True), spin(-.1, -.62, [(.03, .08), (.045, .2), (.03, .3), (.04, .48)], c, 8, WOOD, ang=45), posts([((-.1, -.62, .16), (-.1 + .19 * math.cos(a), -.62 + .19 * math.sin(a), 0), .04, .03) for a in (.5, 2.6, 4.7)], c, n=5)] + plant(.5, .12, 1.238, .22, .2, 0x66804f, 8, 9, 0x8a5b42, .11, .08) + [many([(-.5, -.26, .03, .24, 1.238, 1.262, 0x6b3540), (-.48, -.27, .04, .23, 1.262, 1.285, 0x46586a)], 0, PAPER)]


def cau_s():
    """Quả địa cầu lớn trên giá gỗ ba chân, vành kinh tuyến đồng."""
    c, z, r = 0x6a4028, .78, .24
    o = [spin(0, 0, [(r * math.sin(a), z - r * math.cos(a)) for a in (.12, .5, .9, 1.3, 1.57, 1.85, 2.25, 2.65, 3.02)], 0x6f8f96, 16, GLOSS, bot=True, ang=80)]
    dat = lambda la, lo, d=.004: ((r + d) * math.cos(la) * math.cos(lo), (r + d) * math.cos(la) * math.sin(lo), z + (r + d) * math.sin(la))  # noqa: E731
    for n, (lo, pts) in enumerate(((-2.1, ((.9, -.5), (.95, .3), (.5, .5), (.2, .15), (.3, -.35))), (-1.6, ((.1, -.2), (.05, .35), (-.5, .2), (-.8, .05), (-.4, -.15))), (-.3, ((.55, -.4), (.5, .4), (.05, .55), (-.5, .2), (.05, -.25))), (.7, ((1.1, -.7), (1.05, .8), (.4, .7), (.2, .1), (.6, -.5))), (2.6, ((.9, -.6), (.8, .5), (.2, .4), (-.3, .1), (.3, -.4))))):
        m = [dat(la, lo + e) for la, e in pts]
        o.append(tag(mesh([dat(sum(p[0] for p in pts) / 5, lo + sum(p[1] for p in pts) / 5, .012)] + m, [(0, 1 + (i + 1) % 5, 1 + i) for i in range(5)], (0xb9a262, 0xa98f5a, 0xc2a874, 0x9aa070, 0xb3a06a)[n], angle=80), PAPER, 1))
    o += [tag(sweep([((r + .02) * math.cos(a), 0, z + (r + .02) * math.sin(a)) for a in (TAU * i / 18 for i in range(18))], .009, BRASS, 4, closed=True), METAL), posts([((0, 0, z + r - .01), (0, 0, z + r + .035), .024, .024), ((0, 0, z - r - .035), (0, 0, z - r + .01), .024, .024)], BRASS, METAL, 6, cap=True)]
    ring = [(R * math.cos(TAU * i / 18), R * math.sin(TAU * i / 18), h) for h in (z - .012, z + .012) for R in (r + .012, r + .075) for i in range(18)]
    o.append(tag(mesh(ring, [f for i in range(18) for j in [(i + 1) % 18] for f in ((36 + i, 54 + i, 54 + j, 36 + j), (18 + i, 18 + j, 54 + j, 54 + i), (j, i, 36 + i, 36 + j), (i, j, 18 + j, 18 + i))], c, angle=40, shade=S), WOOD, 0))
    return o + [posts([((.29 * math.cos(a), .29 * math.sin(a), z), (.24 * math.cos(a), .24 * math.sin(a), 0), .04, .03) for a in (.5, 2.6, 4.7)], c, n=6), spin(0, 0, [(.05, .46), (.05, .51)], c, 8, WOOD, bot=True), posts([((0, 0, .5), (.26 * math.cos(a), .26 * math.sin(a), .4), .03, .026) for a in (.5, 2.6, 4.7)], c, n=5), posts([((0, 0, .49), (0, 0, z - r - .01), .03, .024)], BRASS, METAL, 6)]


def cui_c():
    """Đống củi trong giá gỗ thấp, rìu dựa, giỏ dăm."""
    c, k = 0x7d5b3c, random.Random(8)
    o = [posts([((s * .5, y, 0), (s * .5, y, .62), .05, .05) for s in (-1, 1) for y in (-.15, .15)], c, cap=True), many([(-.52, .52, y - .02, y + .02, .05, .09) for y in (-.15, .15)], c, no='')]
    for j in range(5):
        for i in range(7 - j % 2):
            x, r = -.42 + i * .14 + (j % 2) * .07, .078 + .004 * k.random()
            z = .155 + j * .112
            o.append(posts([((x, -.2, z), (x, .2, z), r * 2, r * 2)], (0x6b5138, 0x7a5f42, 0x5f4a36)[k.randrange(3)], WOOD, 6)), o.append(posts([((x, -.208 - .02 * k.random(), z), (x, -.19, z), r * 2, r * 2)], (0xc2a273, 0xb59465)[i % 2], WOOD, 6, cap=True))
    return o


def xe_day():
    """Ba xe đẩy siêu thị lồng nhau: giỏ nan thép, tay nắm màu, bánh xoay."""
    o = []
    for n in range(3):
        y = -.42 + n * .24
        T_ = lambda u, v, z: (u * (.2 + .07 * v), y - .36 + .72 * v, z)  # noqa: E731
        N = [((T_(-1, 0, h), T_(-1, 1, h + .06)), .009) for h in (.5, .62, .74, .86)] + [((T_(1, 0, h), T_(1, 1, h + .06)), .009) for h in (.5, .62, .74, .86)] + [((T_(-1, 0, h), T_(1, 0, h)), .009) for h in (.5, .62, .74, .86)] + [((T_(s, v, .5), T_(s, v, .92 if v else .87)), .009) for s in (-1, 1) for v in (0, .33, .66, 1)] + [((T_(u, 0, .5), T_(u, 1, .56)), .008) for u in (-.5, 0, .5)] + [((T_(-.34, 0, .5), T_(-.34, 0, .86)), .008), ((T_(.34, 0, .5), T_(.34, 0, .86)), .008)]
        o.append(posts([(*p, w * 1.5, w * 1.5) for p, w in N] + [(T_(-1, v, .5 + .06 * v), T_(1, v, .5 + .06 * v), .012, .012) for v in (0, .5, 1)], 0xa9afb2, METAL, 3))
        o.append(posts([(T_(s, 1, .92), T_(s, 1, .12), .024, .024) for s in (-1, 1)] + [(T_(s, 1, .14), T_(s, .05, .14), .024, .024) for s in (-1, 1)] + [(T_(s, 1, .92), T_(s, 1.12, .99), .022, .022) for s in (-1, 1)], 0x8d9599, METAL, 5, cap=True))
        o += [posts([(T_(-1.12, 1.12, .99), T_(1.12, 1.12, .99), .036, .036)], 0xa8563c, GLOSS, 6, cap=True)] + [posts([((x - .012, T_(0, v, 0)[1], .05), (x + .012, T_(0, v, 0)[1], .05), .1, .1)], INK, PLAIN, 8, cap=True) for v, x in ((1, -.27), (1, .27), (.05, -.2), (.05, .2))] + [posts([((x, T_(0, v, 0)[1], .05), (x, T_(0, v, 0)[1], .15), .03, .016)], DGREY, METAL) for v, x in ((1, -.27), (1, .27), (.05, -.2), (.05, .2))]
    return o


def gio_c():
    """Chồng giỏ đan, bao tải, thùng nhỏ: hàng chờ bày ở chợ 1700."""
    o = [spin(-.3, 0, [(.15, 0), (.19, .2), (.195, .22), (.17, .215)], 0xa9854f, 12, STRAW, ang=50), spin(-.3, 0, [(.155, .2), (.195, .36), (.2, .38), (.18, .375), (.14, .25)], 0xb8945a, 12, STRAW, ang=50)] + heap(-.43, -.17, -.12, .12, .25, .045, (0xa8402f, 0x8a9a4a), 7, m=GLOSS, side=5)
    o += [spin(.1, .05, [(.16, 0), (.19, .1), (.18, .36), (.12, .46), (.14, .52), (.08, .5)], 0xbfae86, 9, CLOTH, ang=60), spin(.34, -.02, [(.13, 0), (.16, .08), (.15, .28), (.1, .36), (.12, .41), (.06, .4)], 0xb5a279, 9, CLOTH, ang=60)]
    return o + [tag(sweep([(-.3 + .19 * math.cos(a), 0, .37 + .17 * math.sin(a)) for a in (math.pi * i / 6 for i in range(7))], .01, 0x8a6a3c, 4), STRAW), spin(.1, .05, [(.125, .445), (.125, .465)], 0x6b5a3c, 9, CLOTH, top=False)]


def gio_m():
    """Chồng giỏ xách siêu thị trên giá có bánh, hai quai gập."""
    c = 0x8a4a3c
    o = banh((-.17, .17), (-.11, .11), .03, INK) + [bx(-.22, .22, -.15, .15, .075, .1, STEEL, METAL, .006, no='')]
    for i in range(7):
        z = .098 + i * .062
        o.append(bx(-.23, .23, -.155, .155, z, z + .066, shade(c, 1 + .05 * (i % 2)), GLOSS, 0, top=1.07, no='ud' if i < 6 else 'd'))
    z = .098 + 7 * .062
    o += [bx(-.215, .215, -.14, .14, z - .008, z + .002, shade(c, .5), PLAIN, 0), many([(-.255, .255, -.178, -.16, z - .014, z + .006), (-.255, .255, .16, .178, z - .014, z + .006), (-.258, -.236, -.17, .17, z - .014, z + .006), (.236, .258, -.17, .17, z - .014, z + .006)], shade(c, 1.15), GLOSS, no='')]
    return o + [tag(sweep([(-.2, s * .15, z), (-.17, s * .03, z + .035), (.17, s * .03, z + .035), (.2, s * .15, z)], .009, INK, 4), GLOSS) for s in (-1, 1)]


def dao_c():
    """Sạp giữa chợ 1700: ván kê trên hai thùng, cuộn vải, bánh mì, đèn cầy, phô mai."""
    c = 0x8d6b47
    o = [spin(s * .48, 0, [(.2, 0), (.25, .18), (.26, .34), (.25, .5), (.2, .68)], 0x86643f, 12, WOOD, ang=40) for s in (-1, 1)] + [spin(s * .48, 0, [(r, z), (r + .004, z + .035)], IRON, 12, METAL, top=False) for s in (-1, 1) for r, z in ((.228, .09), (.2395, .53))] + [bx(-.8, .8, -.32, .32, .675, .715, c, bev=.006, no=''), many([(-.8, .8, y - .003, y + .003, .713, .7165) for y in (-.11, .1)], shade(c, .5), PLAIN)]
    o += [posts([((-.68 + .02 * (i % 2), -.2 + i * .12, .763), (-.28, -.2 + i * .12, .763), .11, .11)], (0x7a4a3c, 0x4d5f68, 0x8f7c4a, 0x6f7a58)[i], CLOTH, 8, cap=True) for i in range(4)] + [posts([((-.64, -.14 + i * .12, .84), (-.32, -.14 + i * .12, .84), .11, .11)], (0xb5a27a, 0x6b3540, 0x5f6b5a)[i], CLOTH, 8, cap=True) for i in range(3)]
    o += [spin(.0, .08, [(.15, .714), (.155, .76), (.15, .8)], 0xd0a850, 14, PLAIN), spin(.02, -.17, [(.1, .714), (.105, .75), (.1, .785)], 0xc9a04a, 12, PLAIN)] + [spin(.33 + (i % 2) * .19, -.17 + (i // 2) * .17, [(.07, .712), (.085, .745), (.06, .785), (.02, .795)], (0xa9713c, 0x9a6232)[i % 2], 9, PLAIN, ang=60) for i in range(5)]
    return o + [many([(.24, .62, .2, .3, .714, .76, 0x8a6a48)], 0, WOOD), posts([((.27 + i * .045, .25, .76), (.27 + i * .045, .25, .9), .03, .028) for i in range(8)], 0xe3d8b4, PLAIN, 6, cap=True)]


def thap_hop(x, y, z, n, r, h, P, nhan=True, m=GLOSS):
    """Hộp thiếc xếp tháp: n tầng, mỗi tầng bớt một hàng."""
    o = []
    for j in range(n):
        a = n - j
        for i in range(a):
            for q in range(a):
                if 0 < i < a - 1 and 0 < q < a - 1 and j < n - 1:
                    continue
                X, Y, Z = x + (i - (a - 1) / 2) * r * 2.02, y + (q - (a - 1) / 2) * r * 2.02, z + j * (h - .001)
                o.append(spin(X, Y, [(r, Z), (r, Z + h)], P[(i + q + j) % len(P)], 8, m))
                if nhan:
                    o.append(spin(X, Y, [(r * 1.012, Z + h * .25), (r * 1.012, Z + h * .6)], CREAM, 8, PAPER, top=False))
    return o


def dao_s():
    """Bàn bày giữa tiệm gỗ sồi: tháp hộp thiếc in, hộp bánh, biển đứng."""
    c = 0x7a5232
    o = [bx(-.72, .72, -.34, .34, .7, .74, c, bev=.01, no=''), bx(-.66, .66, -.29, .29, .6, .705, shade(c, .9), bev=0, no='')] + [spin(sx * .6, sy * .24, [(.035, 0), (.05, .06), (.03, .12), (.048, .34), (.03, .52), (.05, .61)], shade(c, .95), 8, WOOD, ang=45) for sx in (-1, 1) for sy in (-1, 1)] + [bx(-.6, .6, -.24, .24, .13, .155, shade(c, .85), bev=0, no='')]
    o += thap_hop(-.32, .0, .738, 4, .055, .14, (0x8a3f34, 0x3f5a4c), True) + [many([(.14 + i * .17, .29 + i * .17, -.26, -.06, .738, .738 + .1 * (3 - i % 2), (0xc2a050, 0x3f5168, 0x8a3f34)[i]) for i in range(3)], 0, PAPER), many([(.145 + i * .17, .285 + i * .17, -.263, -.258, .8, .88) for i in range(3)], CREAM, PAPER, no='b')]
    o += [many([(.12 + i * .06, .17 + i * .06, .06, .24, .738, .96, (0x6b3540, 0xd3c8ae, 0x3f5a4c)[i % 3]) for i in range(8)], 0, PAPER, g=1)]
    return o + [many([(-.5 + i * .3, -.26 + i * .3, -.18, .18, .153, .4, (0x8a6a48, 0x9a7a52, 0x7f6242)[i % 3]) for i in range(4)], 0, WOOD, g=1)]


def dao_m():
    """Đảo bày hàng: kệ tầng hai mặt, chồng hộp, tháp lon, biển giá giơ cao."""
    k, P = random.Random(12), (0xa8483a, 0xd0a040, 0x3f6f86, 0x6f8a52, 0xe0dccf, 0xc27a42, 0x7a5a86)
    o = [bx(-.7, .7, -.42, .42, 0, .12, 0x4a5054, PLAIN, 0, no='d'), bx(-.72, .72, -.44, .44, .11, .15, LOAK, WOOD, .008, no=''), bx(-.02, .02, -.02, .02, .14, 1.62, DGREY, METAL, 0), bx(-.58, .58, -.03, .03, .14, 1.05, 0xd6d4cc, METAL, 0)]
    for s in (-1, 1):
        for z, d in ((.5, .34), (.82, .26)):
            o += [bx(-.66, .66, min(0, s * d), max(0, s * d), z - .02, z, 0xd6d4cc, METAL, 0, no=''), bx(-.66, .66, *sorted((s * d, s * (d + .008))), z - .035, z + .012, 0xc9543f, GLOSS, 0, no='')]
        for z, d, h, w in ((.15, .4, .24, .19), (.5, .31, .22, .13), (.82, .23, .2, .16)):
            x = -.64
            while x < .64 - w + .03:
                c = k.choice(P)
                o.append(many([(x, x + w - .008, *sorted((s * .04, s * (d - .02 * k.random()))), z - .002, z + h * (.72 + .28 * k.random()), c)], c, HANG, no='d', g=1))
                x += w
    o += [bx(-.27, .27, -.014, .014, 1.32, 1.7, 0xe9e2cd, GLOSS, .03, no='', seg=2)]
    for s in (-1, 1):  # quả táo đỏ, cuống, lá
        o += [posts([((x, s * .012, 1.49), (x, s * .0175, 1.49), .2, .2)], 0xa8483a, GLOSS, 14, cap=True) for x in (-.045, .045)] + [many([(-.008, .008, *sorted((s * .012, s * .0175)), 1.57, 1.635)], 0x5d4230, PLAIN, no=''), posts([((.05, s * .012, 1.625), (.05, s * .0175, 1.625), .07, .07)], 0x5f8a4c, GLOSS, 8, cap=True)]
    return o


def dao_f():
    """Đảo bày tương lai: mâm tròn ngọc trai ba tầng, rau quả tươi, vòng sáng, cây ở đỉnh."""
    o = [spin(0, 0, [(.42, 0), (.4, .03), (.2, .1), (.18, .34), (.5, .472)], PEARL, 20, GLOSS, top=False, ang=60)]
    for R, z, r in ((.62, .5, .36), (.4, .8, .2), (.22, 1.1, .1)):
        o += [spin(0, 0, [(R * .5, z - .05), (R - .03, z - .03), (R, z), (R, z + .05), (R - .025, z + .052), (R - .03, z + .01)], PEARL, 20, GLOSS, ang=50, bot=True), spin(0, 0, [(R - .012, z - .024), (R + .003, z - .012), (R + .003, z - .004), (R - .006, z + .004)], LUC, 20, GLOW, top=False), spin(0, 0, [(.07, z), (.06, z + .28)], PEARL, 10, GLOSS, top=False)]
        n = max(6, round(TAU * (R - .11) / .115))
        for i in range(n):
            a, j = TAU * i / n, int(i * 6 / n)
            o.append(ball((R - .1) * math.cos(a), (R - .1) * math.sin(a), z + .055, .055, (0xb0543f, 0xd9a24a, 0x8aa25c, 0xc98a5a, 0x7a4f6a, 0xa9b86a)[j], GLOSS, 5))
    return o + plant(0, 0, 1.36, .36, .26, 0x7a9a52, 6, 11)


def hoa_m():
    """Giá hoa tươi: hai bậc gỗ, sáu xô thiếc, bó hoa nhiều màu, giấy gói."""
    o = [many([(-.52, .52, -.3, .02, .3, .33), (-.52, .52, .0, .3, .62, .65)] + [(s * .5 - .015, s * .5 + .015, -.29, .01, 0, .31) for s in (-1, 1)] + [(s * .5 - .015, s * .5 + .015, .0, .29, 0, .63) for s in (-1, 1)] + [(-.5, .5, .27, .29, .2, .3)], LOAK, WOOD, no='')]
    for i in range(6):
        x, y, z = -.34 + (i % 3) * .34, (-.14, .15)[i // 3], (.328, .648)[i // 3]
        r, c = random.Random(i + 3), (0xc96a5a, 0xe0c060, 0xd9a0a8, 0xe9e4d6, 0x8a7ab0, 0xd98a4a)[i]
        o += [spin(x, y, [(.085, z), (.11, z + .2), (.116, z + .205), (.1, z + .19)], 0xa3aaab, 11, METAL, ang=50)] + plant(x, y, z + .15, .2, .15, 0x6a8a4c, i + 1, 6)
        L = [(x + .09 * math.cos(a) * e, y + .09 * math.sin(a) * e, z + .36 + .07 * r.random() - .05 * e) for a, e in [(0, 0)] + [(TAU * j / 6 + r.random() * .5, 1) for j in range(6)]]
        o += [posts([((x, y, z + .16), p, .007, .007) for p in L], 0x6a8a4c, LEAF, 3)] + [ball(*p, .038, shade(c, .9 + .2 * r.random()), LEAF, 5, .8) for p in L]
    return o


def rb_f():
    """Người máy giúp việc: thân giọt nước ngọc trai, cổ gỗ, mặt kính, hai tay đỡ khay có cốc và khăn."""
    o = [spin(0, 0, [(.16, 0), (.19, .025), (.185, .07)], DGREY, 16, PLAIN, top=False), spin(0, 0, [(.18, .055), (.215, .1), (.225, .26), (.19, .5), (.13, .7), (.08, .76)], PEARL, 18, GLOSS, ang=70), spin(0, 0, [(.2, .1), (.2235, .112), (.2245, .128), (.2, .14)], LUC, 18, GLOW, top=False), spin(0, 0, [(.085, .745), (.1, .76), (.095, .785), (.06, .8)], ASH, 14, WOOD, ang=50), spin(0, 0, [(.05, .79), (.05, .86)], DGREY, 10, PLAIN, top=False)] + mat_rb(.97, .155) + [posts([((0, 0, 1.08), (0, 0, 1.17), .01, .01)], STEEL, METAL, 5), ball(0, 0, 1.175, .016, CAM, GLOW, 6)]
    for s in (-1, 1):
        o += [tag(sweep([(s * .135, 0, .64), (s * .225, -.03, .6), (s * .22, -.14, .55), (s * .15, -.25, .575)], .026, PEARL, 7, scale=[1.15, 1, .9, .8]) if 'scale' in sweep.__code__.co_varnames else sweep([(s * .135, 0, .64), (s * .225, -.03, .6), (s * .22, -.14, .55), (s * .15, -.25, .575)], .024, PEARL, 7), GLOSS), ball(s * .15, -.255, .578, .032, DGREY, PLAIN, 7)]
    return o + [bx(-.2, .2, -.4, -.17, .596, .616, ASH, WOOD, .008, no='', seg=2)] + mug(-.1, -.3, .614, .034, .08, 0xb88f74) + mug(.0, -.27, .614, .034, .08, 0xa9b49c) + [cush(.05, .18, -.37, -.22, .612, .65, 0xe3ddcd, CLOTH, 0, .012, .004, 3, 3)]


def vuon_f():
    """Tường rau: khung ngọc trai, bốn máng đất, rau xà lách, thảo mộc, cà chua, dải đèn nuôi cây."""
    o = [bx(-.8, .8, .06, .13, .02, 1.95, PEARL, GLOSS, .02, no='d', seg=2), bx(-.74, .74, .126, .137, .14, 1.89, ASH, WOOD, 0, no='f', g=1), bx(-.84, .84, -.16, .14, 0, .09, PEARL, GLOSS, .02, no='d', seg=2)] + [bx(s * .8 - .025, s * .8 + .025, -.1, .13, .02, 1.97, ASH, WOOD, .008, no='d') for s in (-1, 1)]
    P, k = (0x8aaa52, 0x5f8a4c, 0x9ab86a, 0x6f8f4a, 0x86506a), random.Random(4)
    for j in range(4):
        z = .24 + j * .45
        o += [bx(-.78, .78, -.12, .07, z, z + .11, PEARL, GLOSS, .014, no=''), bx(-.75, .75, -.095, .065, z + .1, z + .114, 0x4a3a2a, LEAF, 0), bx(-.77, .77, -.125, -.117, z + .012, z + .026, CAM, GLOW, 0, no='b')]
        for i in range(8):
            x = -.68 + i * .194
            o += plant(x, -.02, z + .105, .2 + .09 * k.random(), .15, P[(i * (j + 2) + j) % 5], i + j * 9, 7)
        if j == 2:
            o += [posts([((-.6 + i * .2, -.06, z + .11), (-.6 + i * .2, -.14 - .02 * (i % 2), z + .2 + .05 * (i % 3)), .009, .007) for i in range(7)], 0x5f8a4c, LEAF, 3)] + [ball(-.6 + i * .2, -.14 - .02 * (i % 2), z + .2 + .05 * (i % 3), .028, (0xc2503a, 0xd98a3a)[i % 2], GLOSS, 6) for i in range(7)]
    return o


def ngan_f():
    """Bồn cây ngăn chỗ: máng ngọc trai dài, vòng sáng chân, cỏ cao và rau."""
    o = [bx(-.8, .8, -.16, .16, .05, .5, PEARL, GLOSS, .07, no='', seg=3), bx(-.7, .7, -.1, .1, 0, .07, DGREY, PLAIN, 0, no='du'), bx(-.7, .7, -.117, -.108, .045, .066, LUC, GLOW, 0, no='b'), bx(-.7, .7, .108, .117, .045, .066, LUC, GLOW, 0, no='f'), bx(-.73, .73, -.1, .1, .49, .506, 0x4a3a2a, LEAF, 0), bx(-.8, .8, -.165, -.158, .3, .34, ASH, WOOD, 0, no='b')]
    return o + [q for i in range(7) for q in plant(-.63 + i * .21, .02 * (-1) ** i, .5, .5 + .18 * (i % 3), .2, (0x7a9a52, 0x5f8a4c, 0x9ab06a)[i % 3], i + 2, 8)]


def build():
    K = ('sach_c', 'sach_s', 'sach_m', 'sach_f', 'moc_s', 'moc_m', 'dan_s', 'cau_s', 'cui_c', 'xe_day', 'gio_c', 'gio_m', 'dao_c', 'dao_s', 'dao_m', 'dao_f', 'hoa_m', 'rb_f', 'vuon_f', 'hien_f', 'ngan_f')
    return {'x' + k: done(*globals()[k]()) for k in K}
