"""Đồ ngồi: ghế, ghế đẩu, ghế băng, ghế dài. Mặt ngồi 0,48 m; người ngồi ghế dài ở x = ±0,3.

Mẫu thật: ghế lưng thang đan cói và ghế Windsor New England (thuộc địa); Thonet số 14 (hơi nước); ghế bọc da 1930, ghế ống thép quán ăn (điện);
ghế gỗ bọc nệm, ghế xoay, ghế nhựa chân ống (hiện đại); ghế vỏ liền (tương lai)."""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _do import *  # noqa: E402,F401,F403
from _do import _kit  # noqa: E402,F401


def chair_c(c=0x6a4a33):
    o = [posts([((sx * .19, .19, 0), (sx * .2, .215, 1.0), .036, .03) for sx in (-1, 1)] + [((sx * .21, -.18, 0), (sx * .21, -.18, .5), .038, .036) for sx in (-1, 1)], c, n=6)]
    o += [spin(sx * .2, .215, [(.012, .99), (.021, 1.015), (.008, 1.05)], c, 6) for sx in (-1, 1)]
    for z, h in ((.62, .07), (.76, .075), (.9, .085)):
        o.append(tag(mesh([(x, .2 + .012 * (z - .6) / .3 + (.018 if i in (1, 2) else 0) + d, z + (h if t else 0) + (.012 if t and i in (1, 2) else 0)) for d in (0, .012) for t in (0, 1) for i, x in enumerate((-.185, -.07, .07, .185))],
                          [(i, i + 1, 5 + i, 4 + i) for i in range(3)] + [(8 + i + 1, 8 + i, 12 + i, 13 + i) for i in range(3)] + [(4 + i, 5 + i, 13 + i, 12 + i) for i in range(3)], c, angle=40, shade=S), WOOD, 0))
    o.append(posts([((-.2, -.18, .2), (.2, -.18, .2), .02, .02), ((-.2, -.18, .33), (.2, -.18, .33), .02, .02)] + [((sx * .205, -.17, z), (sx * .195, .19, z), .018, .018) for sx in (-1, 1) for z in (.16, .28)], c, n=4))
    o.append(cush(-.225, .225, -.2, .2, .445, .48, 0xb59c6c, STRAW, 0, .03, -.008, 4, 4))
    return o


def chair_w(c=0x3f4a3c):
    """Windsor: mặt gỗ khoét, nan tiện xoè, vành uốn."""
    o = [cush(-.22, .22, -.21, .2, .44, .485, c, WOOD, 0, .03, -.006, 4, 4, g=0)]
    o.append(posts([((sx * .15, sy * .14 - .005, .45), (sx * .2, sy * .2, 0), .034, .028) for sx in (-1, 1) for sy in (-1, 1)], c, n=6))
    o.append(posts([((-.18, 0, .2), (.18, 0, .2), .02, .02)] + [((sx * .175, -.17, .2), (sx * .175, .17, .2), .02, .02) for sx in (-1, 1)], c))
    P = [(-.2, .16, .47), (-.215, .2, .7), (-.17, .235, .92), (0, .25, 1.0), (.17, .235, .92), (.215, .2, .7), (.2, .16, .47)]
    o.append(tag(sweep(_kit.curve(P, 2), .013, c, 5), WOOD, 1))
    o.append(posts([((x * .8, .165, .47), (x, .235 - abs(x) * .1, .965 - abs(x) * .8 * abs(x) * 6), .012, .01) for x in (-.13, -.078, -.026, .026, .078, .13)], c, n=3))
    return o


def chair_s(c=0x4a2c20, seat=0x9a7446):
    """Thonet: mặt tròn đan mây, lưng hai vòng gỗ uốn."""
    o = [spin(0, 0, [(.2, .445), (.212, .455), (.212, .475), (.2, .482)], c, 14), spin(0, 0, [(.175, .4825), (.05, .48)], seat, 14, STRAW)]
    o.append(posts([((sx * .15, -.14, .45), (sx * .185, -.19, 0), .03, .024) for sx in (-1, 1)], c, n=6))
    o.append(tag(sweep(_kit.curve([(-.2, .2, 0), (-.152, .142, .46), (-.185, .21, .78), (0, .25, .95), (.185, .21, .78), (.152, .142, .46), (.2, .2, 0)], 3), .014, c, 5), WOOD, 1))
    o.append(tag(sweep(_kit.curve([(-.1, .17, .47), (-.115, .205, .7), (0, .235, .84), (.115, .205, .7), (.1, .17, .47)], 3), .01, c, 4), WOOD, 1))
    o.append(tag(sweep([(.228 * math.cos(math.pi * (i + .5) / 4 + math.pi / 8), .228 * math.sin(math.pi * (i + .5) / 4 + math.pi / 8), .24) for i in range(8)], .009, c, 4, closed=True), WOOD, 0))
    return o


def chair_d(c=0x5f3f2a):
    """Ghế ăn 1930: lưng nan giữa bản rộng, mặt bọc da."""
    o = [posts([((sx * .18, .19, 0), (sx * .19, .23, .98), .04, .032) for sx in (-1, 1)] + [((sx * .195, -.185, 0), (sx * .195, -.185, .44), .03, .042) for sx in (-1, 1)], c)]
    o += [bx(-.215, .215, -.205, .205, .4, .45, c, bev=.005), cush(-.205, .205, -.2, .18, .448, .485, 0x6b3b30, LEATHER, 1, .035, .012, 4, 4)]
    o += [bx(-.205, .205, .205, .235, .9, .99, c, bev=.01), bx(-.075, .075, .2, .22, .49, .9, c, bev=.004, no='du'), bx(-.18, .18, .195, .22, .52, .56, c, bev=0)]
    return o


def chair_m(c=LOAK):
    """Gỗ sồi bo tròn, nệm vải, lưng cong một thanh."""
    o = [posts([((sx * .185, -.17, .44), (sx * .21, -.2, 0), .036, .024) for sx in (-1, 1)] + [((sx * .2, .215, 0), (sx * .185, .2, .46), .024, .034) for sx in (-1, 1)] + [((sx * .185, .2, .44), (sx * .2, .225, .78), .034, .024) for sx in (-1, 1)], c, n=6)]
    o += [bx(-.2, .2, -.19, .2, .4, .44, c, bev=.008), cush(-.222, .222, -.215, .2, .438, .485, 0x8a8f86, CLOTH, 1, .04, .012, 4, 4)]
    v = [(x, .19 + .055 * (1 - (x / .23) ** 2) + d, z) for d in (0, .022) for z in (.68, .83) for x in (-.23, -.12, 0, .12, .23)]
    f = [(i, i + 1, 6 + i, 5 + i) for i in range(4)] + [(11 + i, 10 + i, 15 + i, 16 + i) for i in range(4)] + [(5 + i, 6 + i, 16 + i, 15 + i) for i in range(4)] + [(1 + i, i, 10 + i, 11 + i) for i in range(4)] + [(0, 5, 15, 10), (9, 4, 14, 19)]
    o.append(tag(mesh(v, f, c, angle=50, shade=S), WOOD, 0))
    return o


def chair_o(c=INK):
    """Ghế xoay: năm chân, ty hơi, lưng lưới, tay vịn."""
    o = [posts([((0, 0, .09), (.25 * math.cos(a), .25 * math.sin(a), .07), .05, .03) for a in [math.pi * 2 * (i + .25) / 5 for i in range(5)]], DGREY, METAL)]
    o += [spin(.245 * math.cos(a), .245 * math.sin(a), [(.02, 0), (.028, .03), (.02, .065)], INK, 6, PLAIN) for a in [math.pi * 2 * (i + .25) / 5 for i in range(5)]]
    o += [spin(0, 0, [(.035, .07), (.035, .22), (.02, .22), (.02, .432)], DGREY, 7, METAL), bx(-.1, .1, -.1, .1, .385, .425, INK, PLAIN, 0)]
    o += [cush(-.23, .23, -.22, .21, .42, .49, 0x4a4f55, CLOTH, 1, .06, .012, 4, 4, both=True)]
    o += [cushv(-.2, .2, .2, .25, .56, .98, 0x4a4f55), posts([((0, .1, .41), (0, .255, .46), .05, .04), ((0, .25, .44), (0, .262, .7), .04, .03)], INK, PLAIN)]
    for s in (-1, 1):
        o += [posts([((s * .22, .02, .44), (s * .265, .02, .66), .025, .025)], INK, PLAIN), bx(s * .265 - .03, s * .265 + .03, -.12, .12, .655, .68, INK, PLAIN, .006, no='')]
    return o


def cushv(x0, x1, y0, y1, z0, z1, c, m=CLOTH, t=1, r=.05, bow=.02):
    """Đệm dựng đứng, phồng ra trước (-Y), hơi ôm."""
    us, vs = (0, .1, .5, .9, 1), (0, .1, .5, .9, 1)
    v = []
    for b in vs:
        for a in us:
            e = (a in (0, 1)) + (b in (0, 1))
            v.append((x0 + (x1 - x0) * a + ((.5 - a) * r * .5 if e == 2 else 0), y0 + (r * .5 if e else 0) - bow * math.sin(math.pi * a) * math.sin(math.pi * b), z0 + (z1 - z0) * b + ((.5 - b) * r * .5 if e == 2 else 0)))
    f = [(j * 5 + i, j * 5 + i + 1, (j + 1) * 5 + i + 1, (j + 1) * 5 + i) for j in range(4) for i in range(4)]
    rim = [0, 1, 2, 3, 4, 9, 14, 19, 24, 23, 22, 21, 20, 15, 10, 5]
    k = len(v)
    v += [(v[i][0], y1, v[i][2]) for i in rim]
    f += [(k + i, k + (i + 1) % 16, rim[(i + 1) % 16], rim[i]) for i in range(16)] + [tuple(k + i for i in reversed(range(16)))]
    return tag(mesh(v, f, c, angle=75, shade=(.92, 1.05)), m, 1, t)


def shell(c, m=PLAIN, t=1, w=.22):
    """Vỏ ghế liền mặt ngồi và lưng."""
    prof = [(-.22, .455), (-.17, .48), (.06, .472), (.15, .5), (.2, .62), (.235, .8), (.235, .86)]
    us = (-1, -.6, 0, .6, 1)
    v = [(w * u * (1 if j < 5 else .96 - .08 * (j - 4)), y - (.03 * abs(u) ** 2 if j > 3 else 0), z + (.028 * abs(u) ** 2 if j < 4 else 0)) for j, (y, z) in enumerate(prof) for u in us]
    n = len(v)
    v += [(x, y + (.014 if j // 5 > 3 else .003), z - (.016 if j // 5 < 5 else .004)) for j, (x, y, z) in enumerate(v)]
    f = [(j * 5 + i, j * 5 + i + 1, (j + 1) * 5 + i + 1, (j + 1) * 5 + i) for j in range(6) for i in range(4)]
    f += [(n + a[1], n + a[0], n + a[3], n + a[2]) for a in list(f)]
    rim = [0, 1, 2, 3, 4] + [j * 5 + 4 for j in range(1, 7)] + [33, 32, 31, 30] + [j * 5 for j in range(5, 0, -1)]
    f += [(n + rim[i], n + rim[(i + 1) % len(rim)], rim[(i + 1) % len(rim)], rim[i]) for i in range(len(rim))]
    return tag(mesh(v, f, c, angle=60, shade=S), m, 0, t)


def chair_p():
    """Ghế nhựa chân ống thép: lớp học, phòng chờ, quán bình dân."""
    L = [tag(sweep([(s * .17, -.16, .476), (s * .2, -.2, 0)], .012, STEEL, 5, cap=False), METAL) for s in (-1, 1)] + [tag(sweep([(s * .17, .1, .472), (s * .2, .2, 0)], .012, STEEL, 5, cap=False), METAL) for s in (-1, 1)]
    return L + [posts([((-.18, -.155, .46), (.18, -.155, .46), .02, .02), ((-.18, .1, .458), (.18, .1, .458), .02, .02)], STEEL, METAL), shell(0x62778a)]


def chair_v():
    """Ghế quán ăn 1950: ống thép uốn, nệm da bóng."""
    o = [tag(sweep([(s * .19, .235, .9), (s * .19, .2, .45), (s * .19, -.17, .43), (s * .2, -.19, .02), (s * .2, .16, .012)], .013, STEEL, 5), METAL) for s in (-1, 1)]
    return o + [posts([((-.2, .16, .012), (.2, .16, .012), .022, .022)], STEEL, METAL), cush(-.21, .21, -.21, .19, .435, .485, 0x8a3b38, LEATHER, 1, .045, .014, 4, 4, both=True), cushv(-.2, .2, .205, .245, .62, .9, 0x8a3b38, LEATHER)]


def chair_f():
    """Vỏ liền trên chân nấm, lót nệm mỏng."""
    o = [shell(PEARL, GLOSS, 0, .225), cush(-.205, .205, -.205, .145, .474, .494, 0x8a9a80, CLOTH, 1, .07, .006, 4, 4)]
    return o + [spin(0, 0, [(.2, 0), (.19, .012), (.045, .035), (.03, .16), (.032, .36), (.1, .462)], ASH, 12, WOOD, ang=60)]


def stool_c(c=0x76553a):
    return [spin(0, 0, [(.17, .44), (.18, .455), (.18, .475), (.165, .485)], c, 12, g=0), posts([((.1 * math.cos(a), .1 * math.sin(a), .45), (.17 * math.cos(a), .17 * math.sin(a), 0), .04, .03) for a in (.5, 2.6, 4.7)], c, n=6)]


def stool_s(c=0x54331f):
    o = [spin(0, 0, [(.165, .44), (.175, .45), (.175, .47), (.16, .482)], c, 14, g=0), posts([((sx * .11, sy * .11, .445), (sx * .145, sy * .145, 0), .034, .03) for sx in (-1, 1) for sy in (-1, 1)], c, n=6)]
    return o + [tag(sweep([(.186 * math.cos(math.pi * i / 4), .186 * math.sin(math.pi * i / 4), .17) for i in range(8)], .009, BRASS, 4, closed=True), METAL)]


def stool_m():
    """Ghế quầy chân cột, nệm da tròn viền thép."""
    return [spin(0, 0, [(.17, 0), (.165, .012), (.035, .03), (.028, .05), (.028, .4)], STEEL, 12, METAL, ang=50), spin(0, 0, [(.165, .395), (.172, .404), (.172, .43)], STEEL, 14, METAL, bot=True), spin(0, 0, [(.168, .43), (.176, .452), (.15, .482), (.06, .488)], 0x8a3b38, 14, LEATHER, t=1, ang=80)]


def stool_k():
    """Ghế đẩu học trò: mặt ván ép, chân ống."""
    return [bx(-.16, .16, -.15, .15, .462, .484, LOAK, bev=.008, no=''), posts([((sx * .12, sy * .11, .465), (sx * .155, sy * .145, 0), .024, .022) for sx in (-1, 1) for sy in (-1, 1)], 0x5d6a72, METAL, n=5), posts([((-.14, sy * .13, .2), (.14, sy * .13, .2), .016, .016) for sy in (-1, 1)], 0x5d6a72, METAL)]


def stool_f():
    return [spin(0, 0, [(.15, 0), (.145, .01), (.06, .1), (.05, .25), (.09, .4), (.17, .445), (.175, .465), (.15, .484)], ASH, 14, WOOD, ang=70, g=0), spin(0, 0, [(.14, .4845), (.1, .492)], 0x8a9a80, 12, CLOTH, t=1)]


W2 = 2.08  # nửa ghế băng dài 4,16 m
# lưng ghế ngả ra sau bao nhiêu mét mỗi mét cao, chọn theo soi-ngoi.ts; gon.py dùng chung
NGA = dict(chair_c=.14, chair_d=.17, chair_f=.1, chair_m=.1, chair_o=.2, chair_p=.1, chair_s=.12, chair_v=.16, chair_w=.12, pew_c=.14, pew_f=.14, pew_s=.18, pew_t=.1, sofa_d=.14, sofa_f=.15, sofa_m=.14, sofa_n=.14, sofa_s=.06)


def pew_c(c=0x7c5c40):
    """Ghế băng nhà nguyện thuộc địa: ván thẳng, không đệm, không chạm trổ."""
    o = [bx(-W2, W2, -.2, .19, .445, .48, c, bev=.006, no=''), bx(-W2, W2, .2, .225, .56, .7, c, bev=.004, no=''), bx(-W2, W2, .215, .24, .8, .96, c, bev=.006, no='')]
    for x in (-W2 + .03, -.7, .7, W2 - .03):
        o += [bx(x - .025, x + .025, -.19, .2, 0, .446, shade(c, .92), bev=0, no='du', g=1), posts([((x, .215, .44), (x, .235, .97), .05, .04)], shade(c, .92))]
    return o


def pew_s(c=0x6a4128):
    """Ghế nhà thờ: đầu hồi liền tấm có gờ, giá để sách kinh, bậc quỳ."""
    o = [bx(-W2, W2, -.2, .2, .44, .48, c, bev=.008, no=''), bx(-W2, W2, .2, .23, .3, .98, c, bev=0, no='du', g=0), bx(-W2 - .02, W2 + .02, .185, .245, .975, 1.01, shade(c, 1.12), bev=.01, no='')]
    for x in (-W2, W2):
        o += [tag(mesh([(x + d, y, z) for d in (-.03, .03) for y, z in ((-.22, 0), (.25, 0), (.25, 1.04), (.13, 1.06), (.07, .78), (-.2, .62))], [tuple(reversed(range(6))), tuple(range(6, 12))] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], shade(c, .95), bevel=.006, angle=30, shade=S), WOOD, 1)]
    o += [bx(x - .03, x + .03, -.18, .2, 0, .44, shade(c, .9), bev=0, no='du', g=1) for x in (-.7, .7)]
    o += [bx(-W2 + .05, W2 - .05, .23, .29, .62, .635, c, bev=0, no=''), books(-1.3, -.75, .235, .275, .635, .17, 3, pal=(WINE, INK), gap=0), books(.5, 1.1, .235, .275, .635, .17, 4, pal=(WINE, INK), gap=0)]
    return o


def pew_t(c=0x744a2c):
    """Ghế chờ nhà ga: nan gỗ uốn, tay vịn gang chia từng chỗ."""
    o = [many([(-W2, W2, -.2 + i * .1, -.11 + i * .1, .455, .48) for i in range(4)], c, no=''), many([(-W2, W2, .2 + i * .015, .222 + i * .015, .56 + i * .12, .66 + i * .12) for i in range(4)], c, no='')]
    for i in range(5):
        x = -W2 + .04 + i * (2 * W2 - .08) / 4
        o.append(tag(sweep([(x, -.19, 0), (x, -.17, .44), (x, .19, .44), (x, .245, .06), (x, .25, 0)], .02, IRON, 4), METAL))
        o.append(tag(sweep([(x, .2, .44), (x, .262, 1.0)], .018, IRON, 4), METAL))
        o.append(tag(sweep([(x, -.17, .44), (x, -.18, .66), (x, .22, .68)], .016, IRON, 4), METAL))
    return o


def pew_f():
    """Băng gỗ liền khối uốn, nệm rời từng chỗ."""
    o = [bx(-W2, W2, -.2, .2, .4, .45, ASH, bev=.015, no=''), bx(-W2, W2, .2, .235, .5, .86, ASH, bev=.012, no='')]
    o += [bx(x - .12, x + .12, -.14, .18, 0, .4, PEARL, STONE, .012, no='du') for x in (-1.5, 0, 1.5)] + [posts([((x, .19, .42), (x, .22, .7), .06, .05)], ASH) for x in (-1.5, -.5, .5, 1.5)]
    return o + [cush(-W2 + .06 + i * 1.03, -W2 + .98 + i * 1.03, -.19, .18, .449, .482, 0x8a9a80, CLOTH, 1, .05, .01, 3, 3) for i in range(4)]


def sofa_c(c=0x6d4d35):
    """Settle: ghế băng lưng cao chắn gió, hai hông có tai, hộc dưới, chăn vắt."""
    o = [bx(-.93, .93, -.34, .3, .4, .46, c, bev=.008, no=''), bx(-.9, .9, -.3, .3, .05, .4, shade(c, .93), bev=0, no='du', g=0)]
    o += [bx(-.92 + i * .46, -.47 + i * .46 - .01, .3, .335, .42, 1.2, c, bev=.005, no='d', g=1) for i in range(4)] + [bx(-.95, .95, .28, .36, 1.19, 1.25, c, bev=.01, no='')]
    for s in (-1, 1):
        x = s * .93
        o.append(tag(mesh([(x + d, y, z) for d in (-.022, .022) for y, z in ((-.34, 0), (.34, 0), (.34, 1.2), (.06, 1.2), (.0, .95), (.02, .74), (-.32, .66))], [tuple(reversed(range(7))), tuple(range(7, 14))] + [(i, (i + 1) % 7, 7 + (i + 1) % 7, 7 + i) for i in range(7)], shade(c, .95), bevel=.006, angle=30, shade=S), WOOD, 1))
    o += [cush(-.88, .88, -.32, .29, .455, .5, 0x7c5046, CLOTH, 1, .04, .012, 5, 3, .003, 2)]
    o += [cush(.42, .88, .262, .375, .95, 1.275, 0x9a8a6a, CLOTH, 0, .03, .01, 4, 3, .006, 5)]
    return o


def sofa_s():
    """Lưng lạc đà thời Victoria: viền gỗ chạm, nhung chần nút, chân cong."""
    v, f, N = [], [], 9
    for d, zz in ((.18, 0), (.36, 0)):
        for i in range(N):
            x = -.9 + 1.8 * i / (N - 1)
            h = .84 + .16 * math.cos(x / .9 * math.pi * .5) ** 2
            v += [(x, d, .42), (x, d + .01 - (.03 if d < .3 else 0), .66), (x, d + .03, h)]
    f += [(i * 3 + j, i * 3 + 3 + j, i * 3 + 4 + j, i * 3 + 1 + j) for i in range(N - 1) for j in range(2)]
    k = N * 3
    f += [(k + i * 3 + 3 + j, k + i * 3 + j, k + i * 3 + 1 + j, k + i * 3 + 4 + j) for i in range(N - 1) for j in range(2)]
    f += [(i * 3 + 2, i * 3 + 5, k + i * 3 + 5, k + i * 3 + 2) for i in range(N - 1)]
    o = [tag(mesh(v, f, 0x6b3540, angle=70, shade=S), CLOTH, 1, 1)]
    o.append(tag(sweep([(x, .27, .845 + .17 * math.cos(x / .9 * math.pi * .5) ** 2) for x in [-.92 + 1.84 * i / 10 for i in range(11)]], .028, MAH, 5), WOOD, 0))
    o += [bx(-.94, .94, -.36, .34, .22, .31, MAH, bev=.012, no=''), cush(-.9, .9, -.38, .22, .3, .49, 0x6b3540, CLOTH, 1, .07, .025, 6, 3, .004)]
    for s in (-1, 1):
        o += [cush(min(s * .78, s * .97), max(s * .78, s * .97), -.36, .3, .3, .68, 0x6b3540, CLOTH, 1, .09, .03, 3, 4), bx(s * .875 - .07, s * .875 + .07, -.385, -.355, .3, .64, MAH, bev=.02, no='b', g=1)]
        o.append(posts([((s * .84, -.3, .23), (s * .88, -.34, 0), .06, .035), ((s * .84, .28, .23), (s * .86, .33, 0), .05, .035)], MAH, n=6))
    o += [ball(x, .165, .66, .014, 0x54262f, CLOTH, 5) for x in (-.5, -.25, 0, .25, .5)]
    return o


def sofa_d():
    """Club 1930: tay tròn dày, da nâu, ba đệm."""
    o = [bx(-.95, .95, -.36, .4, .07, .32, 0x6f4a36, LEATHER, .03, no='d', t=1, seg=2), cush(-.72, .72, .14, .42, .3, .88, 0x6f4a36, LEATHER, 1, .09, .03, 4, 3)]
    for s in (-1, 1):
        o += [tag(mesh([(s * .83 + .125 * math.cos(a), y, .5 + .125 * math.sin(a)) for y in (-.4, .4) for a in [math.pi * 2 * i / 12 for i in range(12)]], [(i, (i + 1) % 12, 12 + (i + 1) % 12, 12 + i) for i in range(12)] + [tuple(reversed(range(12))), tuple(range(12, 24))], 0x6f4a36, bevel=.014, angle=40, shade=S), LEATHER, 2, 1), bx(s * .83 - .11, s * .83 + .11, -.37, .38, .1, .5, 0x6f4a36, LEATHER, 0, no='du', t=1)]
    o += [cush(-.7 + i * .7, .0 + i * .7 - .006, -.37, .16, .31, .5, 0x7a5340, LEATHER, 1, .06, .03, 3, 3) for i in range(2)]
    return o + [posts([((sx * .82, sy * .3, .08), (sx * .82, sy * .3, 0), .07, .05) for sx in (-1, 1) for sy in (-1, 1)], INK), cush(-.7, -.42, .08, .19, .5, .78, 0xb39a6a, CLOTH, 0, .06, .03, 3, 3)]


def sofa_m(c=0x76808a, w=1.9, legs=MWAL):
    """Chân gỗ thuôn, thân thấp, đệm rời, gối hai màu, chăn vắt tay ghế."""
    o = [bx(-.92, .92, -.37, .38, .19, .31, c, CLOTH, .015, no='', t=1), cushv(-.8, .8, .2, .4, .34, .84, c, CLOTH, 1, .07, .0)]
    for s in (-1, 1):
        o.append(bx(min(s * .8, s * .945), max(s * .8, s * .945), -.38, .4, .19, .62, c, CLOTH, .03, no='d', t=1, seg=2))
    o += [cush(-.795 + i * .8, .0 + i * .8 - .005, -.39, .2, .3, .49, shade(c, 1.07), CLOTH, 1, .05, .03, 4, 3, .002, i) for i in range(2)]
    o += [cushv(-.77 + i * .78, -.02 + i * .78, .165, .29, .48, .86, shade(c, 1.04), CLOTH, 1, .07, .035) for i in range(2)]
    o.append(posts([((sx * .8, sy * .3, .2), (sx * .85, sy * .34, 0), .05, .028) for sx in (-1, 1) for sy in (-1, 1)], legs, n=6))
    p = cushv(-.17, .17, -.05, .06, -.17, .17, 0xb0895a, CLOTH, 0, .07, .05)
    p.location, p.rotation_euler = (-.64, .07, .65), (math.radians(-14), math.radians(10), math.radians(-14))
    o += [p, cush(.77, .975, -.25, .1, .34, .645, 0xd9d1bf, CLOTH, 0, .04, .01, 3, 4, .006, 8)]
    return o


def sofa_n():
    """Ghế thấp bo tròn, nỉ sáng, chân giấu."""
    c = 0xc2b8a6
    o = [bx(-.9, .9, -.34, .36, 0, .1, INK, PLAIN, 0, no='du'), bx(-.94, .94, -.38, .4, .08, .3, c, CLOTH, .05, no='', t=1, seg=2), cushv(-.94, .94, .16, .42, .28, .76, c, CLOTH, 1, .12, .03)]
    for s in (-1, 1):
        o.append(bx(min(s * .74, s * .95), max(s * .74, s * .95), -.38, .36, .24, .58, c, CLOTH, .07, no='d', t=1, seg=2))
    o += [cush(-.735, .735, -.39, .19, .29, .49, shade(c, 1.05), CLOTH, 1, .07, .03, 5, 3)]
    for x, k, r in ((-.6, TERRA, 12), (.59, 0x6f7f6a, -14)):
        p = cushv(-.16, .16, -.05, .06, -.16, .16, k, CLOTH, 0, .08, .05)
        p.location, p.rotation_euler = (x, .13, .64), (math.radians(-16), math.radians(r * .6), math.radians(r))
        o.append(p)
    return o


def sofa_f():
    """Sofa vỏ liền: thân ngọc trai bo tròn nổi trên chân thụt, khe sáng dưới gầm, tay vịn ốp gỗ, ba đệm ngồi, ba đệm lưng; một gối."""
    c, o = 0xa9b49c, []
    o += [bx(-.72, .72, -.2, .24, 0, .13, DGREY, PLAIN, 0, no='du'), bx(-.7, .7, -.207, -.196, .055, .08, 0x9fe6da, GLOW, 0, no='b'), bx(-.94, .94, -.36, .36, .11, .28, PEARL, GLOSS, .06, no='', seg=3), bx(-.95, .95, .26, .365, .2, .85, PEARL, GLOSS, .05, no='d', seg=3)]
    for s in (-1, 1):
        o += [bx(s * .905 - .05, s * .905 + .05, -.33, .33, .2, .6, PEARL, GLOSS, .045, no='d', seg=3), bx(s * .905 - .04, s * .905 + .04, -.27, .25, .59, .617, ASH, WOOD, .01, no='d', seg=2)]
    for i in range(3):
        x = -.57 + i * .57
        o.append(cush(x - .283, x + .283, -.355, .2, .255, .47, c, CLOTH, 1, .07, .022, 5, 5, .003, i))
        b = cushv(-.275, .275, -.07, .08, -.2, .2, shade(c, .96), CLOTH, 1, .1, .05)
        b.location, b.rotation_euler = (x, .225, .66), (math.radians(-12), 0, 0)
        o.append(b)
    p = cushv(-.16, .16, -.05, .06, -.16, .16, 0xc59a72, CLOTH, 0, .08, .05)
    p.location, p.rotation_euler = (.64, .08, .63), (math.radians(-22), 0, math.radians(-10))
    return o + [p]


def build():
    K = {k: v for k, v in globals().items() if k.split('_')[0] in ('chair', 'stool', 'pew', 'sofa') and callable(v)}
    return {k: done(*nga(NGA.get(k, 0), *K[k]())) for k in sorted(K)}
