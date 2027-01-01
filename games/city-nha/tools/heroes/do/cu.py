"""Món thay cho món sai thời (bảng kèm nguồn: do-nha2/sai-thoi.md của nhóm skyline). 1700: giá bảng chữ thay bảng đen, quầy ván thay tủ kính. Khoảng 1880: tủ chén cánh thiếc đục lỗ thay tủ Hoosier, tủ kính hai cánh cao thay tủ xếp tầng."""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _do import *  # noqa: E402,F401,F403
from _do import _kit  # noqa: E402,F401
from ban import book  # noqa: E402
from bep import doors, pulls  # noqa: E402
from cong import chu, viet  # noqa: E402
from ngu import khung  # noqa: E402
from them2 import bang_chu  # noqa: E402
T = .95


def bang_0():
    """Giá dạy chữ: hai cột, tờ chữ cái in lớn dán trên ván, hai hàng bảng chữ cầm tay treo móc, kệ sách vần và sừng mực."""
    c = 0x7d5b3c
    o = [posts([((s * 1.02, .06, 0), (s * 1.02, .06, 1.95), .06, .055) for s in (-1, 1)] + [((s * 1.02, -.2, .03), (s * 1.02, .2, .03), .06, .06) for s in (-1, 1)], c, cap=True), many([(-1.05, 1.05, .035, .06, a, b) for a, b in ((1.78, 1.9), (1.32, 1.42), (.86, .96))], shade(c, 1.1), no='')]
    o += [bx(-.92, -.12, .018, .037, 1.0, 1.84, shade(c, 1.2), WOOD, .004, no=''), bx(-.88, -.16, .012, .02, 1.04, 1.8, 0xe0d2aa, PAPER, 0, no='b')] + viet('ABCD', -.83, .012, 1.56, .17, 0x3a2e24, .016) + chu(-.84, -.2, .0122, 1.48, 0x4a3a2c, 7, 6, .024, .055)
    o += [q for i in range(4) for q in bang_chu(.05 + i * .25, .012, 1.82, .3, (.05, -.04, .03, -.06)[i])] + [q for i in range(4) for q in bang_chu(.05 + i * .25, .012, 1.36, .3, (-.03, .05, -.05, .02)[i])] + [posts([((.05 + i * .25, .0, z), (.05 + i * .25, .04, z), .014, .014) for i in range(4) for z in (1.815, 1.355)], IRON, METAL)]
    o += [bx(-1.0, 1.0, -.14, .07, .74, .768, shade(c, 1.1), WOOD, .004, no=''), posts([((s * .8, .06, .6), (s * .8, -.11, .745), .035, .03) for s in (-1, 1)] + [((-1.02, .06, .6), (1.02, .06, .6), .05, .05)], c)]
    o += book(-.72, -.03, .768, .15, .2, .03, 0x5b3d2a, 5) + book(-.71, -.03, .795, .14, .19, .026, 0x7a4f38, -7) + book(-.48, -.03, .768, .26, .18, .01, 0x6a4636, 0, True) + [spin(-.2 + i * .11, -.02, [(.032, .766), (.028, .82), (.034, .85)], 0x6b5a42, 8, GLOSS) for i in range(4)]
    return o + [spin(.36, -.02, [(.045, .766), (.05, .87)], 0x8a5b42, 9, GLOSS, top=False), posts([((.36 + .008 * i, -.02, .77), (.31 + .03 * i, -.05 + .03 * (i % 2), 1.02), .006, .022) for i in range(5)], LINEN, PAPER, 4, cap=True), many([(.55, .8, -.1, .04, .766, .84, 0x8a6a48)], 0, WOOD), posts([((.58 + i * .05, -.03, .83), (.56 + i * .055, -.05, 1.12), .012, .008) for i in range(4)], 0x6b5138, WOOD)]


def quay_v():
    """Quầy tạp hoá 1700: mặt ván dày trên thân ván ghép, cuộn vải, bánh đường nón bọc giấy xanh, cân tay, bó nến."""
    c = 0x7d5b3c
    o = [bx(-.5, .5, -.2, .25, 0, .08, shade(c, .6), WOOD, 0, no='du'), bx(-.5, .5, -.26, .29, .07, T - .05, c, WOOD, 0, no='du', g=1), bx(-.505, .505, -.33, .32, T - .055, T, shade(c, 1.12), WOOD, .008, no=''), many([(-.5 + i * .2 + .004, -.5 + (i + 1) * .2 - .004, -.276, -.255, .1, T - .07) for i in range(5)], shade(c, 1.06), WOOD, no='b', g=1), bx(-.5, .5, -.288, -.262, .62, .7, shade(c, .9), WOOD, .004, no='b')]
    o += [posts([((-.44, -.2 + i * .115, T + .05), (-.1, -.2 + i * .115, T + .05), .11, .11)], (0x7a4a3c, 0x4d5f68, 0xb5a27a)[i], CLOTH, 8, cap=True) for i in range(3)] + [posts([((-.42, -.145 + i * .115, T + .128), (-.12, -.145 + i * .115, T + .128), .11, .11)], (0x6f7a58, 0x8f7c4a)[i], CLOTH, 8, cap=True) for i in range(2)]
    o += [spin(x, .14, [(.07, T - .003), (.065, T + .06), (.03, T + .24), (.012, T + .27)], 0x4f6078, 9, PAPER, ang=50) for x in (.06, .21)]
    o += [spin(.28, -.14, [(.06, T - .003), (.05, T + .02), (.012, T + .03), (.012, T + .36)], BRASS, 8, METAL), posts([((.1, -.14, T + .345), (.46, -.14, T + .365), .014, .012)], BRASS, METAL)]
    for x, z in ((.11, T + .345), (.45, T + .363)):
        o += [posts([((x, -.14, z), (x + .055 * math.cos(a), -.14 + .055 * math.sin(a), z - .2), .004, .004) for a in (.5, 2.6, 4.7)], BRASS, METAL), spin(x, -.14, [(.03, z - .215), (.06, z - .198), (.055, z - .2)], BRASS, 10, METAL, bot=True)]
    return o + [posts([((.36 + i * .032, .2, T + .012), (.36 + i * .032, .02, T + .012), .026, .026) for i in range(4)], 0xe3d8b4, PLAIN, 6, cap=True)]


def quay_p():
    """Tủ chén khoảng 1880: cánh thiếc đục lỗ hoa, hai hộc, trên nóc bánh nướng, rổ trứng, ấm men."""
    c = 0x8a6038
    o = [posts([((sx * .46, sy * .25 + .02, 0), (sx * .46, sy * .25 + .02, .2), .05, .05) for sx in (-1, 1) for sy in (-1, 1)], c), bx(-.5, .5, -.26, .32, .16, .9, c, WOOD, .005, no='', g=1), bx(-.53, .53, -.31, .33, .89, .925, shade(c, 1.15), WOOD, .008, no='')] + pulls(-.47, .47, -.26, .74, .87, 2, shade(c, 1.08))
    for s in (-1, 1):
        x = s * .24
        o += [bx(x - .22, x + .22, -.278, -.256, .2, .72, shade(c, 1.06), WOOD, .005, no='b', g=1), bx(x - .17, x + .17, -.284, -.274, .25, .67, 0x9a9c96, METAL, 0, no='b'), posts([((x - s * .2, -.29, .46), (x - s * .2, -.27, .46), .03, .03)], BRASS, METAL, 7, cap=True)]
        L = [(x + R * math.cos(math.tau * i / k), .46 + R * 1.15 * math.sin(math.tau * i / k)) for R, k in ((.05, 6), (.1, 10)) for i in range(k)] + [(x + a * .145, .46 + b * .185) for a in (-1, 1) for b in (-1, 1)] + [(x, .46)]
        o.append(many([(u - .007, u + .007, -.2865, -.2835, v - .007, v + .007) for u, v in L], 0x3a3a36, PLAIN, no='udlrb'))
    o += [spin(-.3, -.08, [(.11, .923), (.13, .95), (.125, .955)], TIN, 13, METAL, ang=50), spin(-.3, -.08, [(.12, .95), (.09, .975), (.03, .985)], 0xb5803f, 13, PLAIN, ang=60), spin(.02, .1, [(.1, .923), (.13, .99), (.135, 1.0), (.115, .985)], 0xa9854f, 11, STRAW, ang=50)] + [ball(.02 + .055 * math.cos(a), .1 + .055 * math.sin(a), .995, .032, (0xe6d8bd, 0xd9b892)[i % 2], GLOSS, 6) for i, a in enumerate((.3, 1.6, 2.9, 4.1, 5.3))]
    return o + [spin(.32, -.05, [(.08, .923), (.1, .97), (.09, 1.05), (.05, 1.09), (.055, 1.1), (.012, 1.12), (.016, 1.14)], 0x4f6480, 12, GLOSS, ang=50), tag(sweep([(.23, -.05, .98), (.17, -.05, 1.02), (.15, -.05, 1.08)], .014, 0x4f6480, 6), GLOSS), tag(sweep([(.4, -.05, .97), (.47, -.05, 1.0), (.46, -.05, 1.07), (.39, -.05, 1.07)], .009, 0x4f6480, 5), GLOSS), many([(-.44, -.12, .14, .28, .923, .96, CREAM), (-.43, -.13, .15, .27, .96, .99, 0xb9c0b6)], 0, CLOTH)]


def tu_v():
    """Tủ sách kính hai cánh khoảng 1880: mũ tủ chạm, cánh kính nan gỗ, sách da, tượng bán thân, dương xỉ."""
    c = 0x6a4028
    o = khung(c, 1.62, (.14, .56, .92, 1.27), .155) + [bx(-.58, .58, -.17, .155, 0, .14, shade(c, .85), bev=.012, no=''), bx(-.6, .6, -.185, .16, 1.6, 1.66, shade(c, 1.15), WOOD, .016, no='', seg=2)]
    for j, z in enumerate((.14, .56, .92, 1.27)):
        o.append(books(-.5, .5, -.08, .12, z - .003, .3, j + 61, pal=(0x6b3540, 0x3f5a4c, 0x5b3d2a, 0x3f5168, 0x8a7a4a), gap=.03))
    o += [many([(s * a - w, s * a + w, -.165, -.145, .15, 1.6) for s in (-1, 1) for a, w in ((.525, .025), (.022, .02), (.27, .007))] + [(min(s * .005, s * .545), max(s * .005, s * .545), -.164, -.146, z - .012, z + .02) for s in (-1, 1) for z in (.16, .73, 1.1, 1.575)], shade(c, 1.2), WOOD, no='b'), posts([((s * .03, -.185, .86), (s * .03, -.16, .86), .024, .024) for s in (-1, 1)], BRASS, METAL, 7, cap=True)]
    o += [spin(.34, 0, [(.07, 1.657), (.07, 1.69), (.03, 1.7), (.05, 1.74), (.085, 1.78), (.04, 1.82)], 0xd6d0bf, 10, STONE, ang=50), ball(.34, -.005, 1.87, .05, 0xd6d0bf, STONE, 8, 1.2)]
    return o + plant(-.3, 0, 1.657, .22, .24, 0x66804f, 6, 11, 0x8a5b42, .1, .08) + [many([(-.02, .14, -.08, .08, 1.657, 1.685, 0x6b3540), (-.01, .13, -.07, .075, 1.685, 1.715, 0x3f5168)], 0, PAPER)]


def build():
    return {k: done(*globals()[k]()) for k in ('bang_0', 'quay_v', 'quay_p', 'tu_v')}
