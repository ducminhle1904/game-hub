"""Đồ bày thêm cho bệnh viện và văn phòng: build/bay.ts đặt vào chỗ trống, không ai ngồi, đứng, nằm ở đó. Mặt trước -Y, lưng (phía tường) +Y.
Bảng bộ phận: do-nha2/bo-phan.md của nhóm skyline. Đuôi tên: c 1700, s hơi nước và điện, m hiện đại, f tương lai."""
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
from ngoi import shell  # noqa: E402
TEAL_, MINT, MEN = 0x6f9c9c, 0xa7c0bd, 0xdedbce
TAU = math.tau


def banh(xs, ys, r=.04, c=INK):
    """Bánh xoay dưới chân xe đẩy."""
    return [q for x in xs for y in ys for q in (posts([((x - .012, y, r), (x + .012, y, r), r * 2, r * 2)], c, PLAIN, 8, cap=True), bx(x - .02, x + .02, y - .018, y + .018, r * 1.1, r * 2 + .03, STEEL, METAL, 0, no='d'))]


def khan(x, y, z, n, w=.2, d=.16, pal=(WHITE, 0xc9d6d4, 0xe6dfcf)):
    """Chồng khăn gấp."""
    return [cush(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + i * .035 - (.012 if i else .004), z + i * .035 + .036, pal[i % len(pal)], CLOTH, 0, .012, .004, 3, 3, .002, i) for i in range(n)]


def cay(x, y, z, cao, tan, c=GREEN, seed=1, than=WAL, cum=4, la=7, k=.55):
    """Cây thân gỗ: thân hơi cong, tán là vài cụm lá rộng chồng nhau."""
    r, o = random.Random(seed), []
    P = [(x, y, z), (x + .03, y, z + cao * .3), (x - .02, y + .02, z + cao * .58)]
    o.append(tag(sweep(P, .022, than, 5), WOOD))
    for i in range(cum):
        a, h = TAU * i / cum + r.random(), z + cao * (.5 + .36 * i / max(1, cum - 1))
        q = (x + tan * .3 * math.cos(a), y + tan * .3 * math.sin(a), h)
        o += [posts([(P[2], q, .016, .012)], than, WOOD, 4)] + plant(*q, cao * .2, tan * k, c, seed + i * 3, la)
    return o


# ── bệnh viện ──
def day_s():
    """Xe băng gạc sắt men trắng: hai kệ có gờ, chậu men, chai nâu, khăn gấp."""
    o = [posts([((sx * .34, sy * .18, .08), (sx * .34, sy * .18, .86), .024, .024) for sx in (-1, 1) for sy in (-1, 1)] + [((-.34, sy * .18, .9), (.34, sy * .18, .9), .018, .018) for sy in (-1, 1)] + [((.34, -.18, .96), (.34, .18, .96), .022, .022)] + [((.34, s * .18, .84), (.34, s * .18, .97), .02, .02) for s in (-1, 1)], MEN, GLOSS, 6)]
    for z in (.3, .82):
        o += [bx(-.36, .36, -.2, .2, z, z + .018, MEN, GLOSS, 0, no='')] + [bx(a, b, c, d, z + .01, z + .045, shade(MEN, .94), GLOSS, 0, no='d') for a, b, c, d in ((-.365, .365, -.205, -.193), (-.365, .365, .193, .205))]
    o += banh((-.34, .34), (-.18, .18), .045) + [spin(-.17, 0, [(.08, .836), (.13, .91), (.14, .915), (.12, .91), (.07, .85)], WHITE, 14, GLOSS, ang=60), spin(-.17, 0, [(.141, .908), (.141, .918)], 0x3f5f8a, 14, GLOSS, top=False)]
    o += [bottle(.06 + i * .075, .1 - .05 * (i % 2), .838, .03, .19, (0x7a4a26, 0x3c5a44, 0x7a4a26, 0x8fb0a8)[i]) for i in range(4)] + [bx(.02, .3, -.16, -.03, .837, .85, STEEL, METAL, .004), posts([((.05 + i * .05, -.14, .852), (.07 + i * .05, -.05, .852), .01, .008) for i in range(4)], STEEL, METAL)]
    return o + khan(-.18, 0, .318, 4, .26, .24) + [spin(.14, 0, [(.1, .315), (.1, .44), (.104, .445), (.05, .47)], MEN, 12, GLOSS), ball(.14, 0, .48, .018, INK, PLAIN, 6)]


def day_m():
    """Xe thuốc: năm ngăn kéo, mặt có gờ, hộp kim đỏ, hộp găng, máy bảng trên tay đỡ."""
    o = [bx(-.33, .33, -.22, .23, .13, .9, 0xe3e3dc, GLOSS, .02, no='', seg=2), bx(-.36, .36, -.25, .26, .89, .925, 0x8fa9ac, GLOSS, .014, no='')] + banh((-.28, .28), (-.18, .18), .05)
    for i, (z, h) in enumerate(((.16, .2), (.37, .16), (.54, .12), (.67, .1), (.78, .1))):
        o += pulls(-.315, .315, -.22, z, z + h - .012, 1, (TEAL_, 0xe9e9e2, 0xe9e9e2, 0xc98f5a, 0xe9e9e2)[i], DGREY, GLOSS)
    o += [posts([((s * .35, .24, .9), (s * .35, .24, 1.02), .02, .02) for s in (-1, 1)] + [((-.35, .24, 1.02), (.35, .24, 1.02), .02, .02), ((-.35, -.16, 1.0), (-.35, .24, 1.02), .02, .02), ((.35, -.16, 1.0), (.35, .24, 1.02), .02, .02)], STEEL, METAL, 5), posts([((.32, -.16, .84), (.43, -.16, .84), .02, .02), ((.32, .16, .84), (.43, .16, .84), .02, .02), ((.43, -.18, .84), (.43, .18, .84), .026, .026)], DGREY, METAL, 5)]
    o += [bx(-.3, -.14, .04, .2, .922, 1.1, 0xa8483a, GLOSS, .012), bx(-.29, -.15, .05, .19, 1.098, 1.115, WHITE, GLOSS, .004), bx(-.08, .14, .08, .2, .922, 1.0, 0x6f9fb8, PAPER, .004), bx(-.01, .07, .1, .17, .998, 1.012, WHITE, PAPER, 0), bx(.17, .29, .08, .2, .922, 1.03, 0x7f9a7a, PAPER, .004)]
    o += [spin(-.24 + i * .07, -.12, [(.022, .922), (.022, .985), (.012, .99)], (WHITE, 0xc98a3a, WHITE)[i], 7, GLOSS) for i in range(3)] + [posts([((.23, .03, .92), (.22, .0, 1.21), .022, .018)], STEEL, METAL, 6)]
    t = [bx(-.13, .13, -.008, .008, -.09, .09, INK, PLAIN, .005, no=''), bx(-.118, .118, -.0105, -.007, -.078, .078, 0x6fa3b0, SCREEN, 0, no='b', g=0)]
    for p in t:
        p.location, p.rotation_euler = (.22, -.01, 1.21), (math.radians(-18), 0, 0)
    return o + t


def mat_rb(z, r, y=0.0, k=1.0):
    """Đầu người máy: khối tròn sáng, mặt kính sẫm, hai mắt và miệng là nét sáng. Mặt quay ra -Y."""
    o = [spin(0, y, [(r * .55, z - r * .78), (r * .92, z - r * .42), (r, z), (r * .92, z + r * .42), (r * .55, z + r * .74), (r * .2, z + r * .84)], PEARL, 16, GLOSS, bot=True, ang=80)]
    kinh = [(r * 1.05 * math.sin(a) * (1 if abs(h) < .3 else .93), y - r * 1.05 * math.cos(a) * (1 if abs(h) < .3 else .96), z + h * r) for h in (-.4, -.15, .2, .42) for a in (-.95, -.5, 0, .5, .95)]
    o.append(tag(mesh(kinh, [(j * 5 + i, j * 5 + i + 1, j * 5 + 6 + i, j * 5 + 5 + i) for j in range(3) for i in range(4)], 0x1f2b30, angle=80), GLOSS, 0))
    for s in (-1, 1):
        o.append(posts([((s * r * .34, y - r * .93, z + r * .06), (s * r * .34, y - r * 1.03, z + r * .06), r * .2 * k, r * .2 * k)], 0xa8f0e2, GLOW, 8, cap=True))
    return o + [bx(-r * .16, r * .16, y - r * 1.065, y - r * .98, z - r * .27, z - r * .21, 0xa8f0e2, GLOW, 0, no='b')]


def om(z0, z1, r, d, c, goc=(-50, -30, -10, 10, 30, 50), m=GLOSS):
    """Tấm ôm mặt trước thân trụ 18 cạnh, dày d, kín mép."""
    k, A = len(goc), [math.radians(a) for a in goc]
    v = [(q * math.sin(a), -q * math.cos(a), z) for q in (r + d, r - .006) for z in (z0, z1) for a in A]
    f = [(j, j + 1, k + j + 1, k + j) for j in range(k - 1)] + [(k + j, k + j + 1, 3 * k + j + 1, 3 * k + j) for j in range(k - 1)] + [(2 * k + j, 2 * k + j + 1, j + 1, j) for j in range(k - 1)] + [(2 * k, 0, k, 3 * k), (k - 1, 3 * k - 1, 4 * k - 1, 2 * k - 1)]
    return tag(mesh(v, f, c, angle=50), m, 0)


def day_f():
    """Người máy phát thuốc: thân trụ bo tròn, ba ngăn kéo viền sáng, mặt kính hai mắt, khay cốc trên đầu."""
    o = [spin(0, 0, [(.2, .0), (.24, .03), (.24, .07)], DGREY, 18, PLAIN, top=False), spin(0, 0, [(.235, .06), (.27, .1), (.28, .3), (.27, .68), (.22, .8), (.12, .85)], PEARL, 18, GLOSS, ang=60), spin(0, 0, [(.267, .104), (.276, .109), (.276, .122), (.267, .127)], 0x9fe6da, 18, GLOW, top=False)]
    for i, z in enumerate((.2, .36, .52)):
        o += [om(z, z + .13, .279 - .0035 * i, .006, (0xdfe4dd, MINT, 0xdfe4dd)[i]), bx(-.045, .045, -.29, -.272, z + .1, z + .112, 0x9fe6da, GLOW, 0, no='b')]
    o += [spin(0, 0, [(.07, .84), (.07, .9)], DGREY, 10, PLAIN, top=False)] + mat_rb(1.03, .17) + [spin(0, .02, [(.05, 1.16), (.05, 1.2), (.2, 1.205), (.21, 1.235), (.195, 1.235), (.19, 1.215)], ASH, 16, WOOD, ang=40)]
    return o + [spin(.1 * math.cos(a), .02 + .1 * math.sin(a), [(.03, 1.212), (.036, 1.28)], (0xdfeee8, 0xd0b48c, 0x9fc8c0)[i], 9, GLOSS, top=False) for i, a in enumerate((.4, 2.5, 4.6))] + [spin(.1 * math.cos(a), .02 + .1 * math.sin(a), [(.034, 1.265), (.01, 1.266)], 0xb8d8cc, 9, GLOSS) for a in (.4, 2.5, 4.6)]


def lan_s():
    """Xe lăn khoảng 1890: bánh gỗ lớn, ghế đan mây, gác chân nan."""
    c = 0x6d4630
    o = [q for s in (-1, 1) for q in wheel(s * .32, .06, .33, .33, .03, c, WOOD, 18, 10, .035, 'x', .03)] + wheel(0, .42, .11, .11, .025, c, WOOD, 12, 6, .02, 'x', .02) + [posts([((-.34, .06, .33), (.34, .06, .33), .03, .03), ((0, .42, .11), (0, .3, .46), .03, .03)], IRON, METAL, 6)]
    o += [bx(-.25, .25, -.26, .22, .45, .49, c, bev=.006, no=''), bx(-.225, .225, -.23, .2, .485, .5, 0xb9985f, STRAW, 0)] + [posts([((s * .24, .2, .47), (s * .24, .32, 1.06), .034, .03), ((s * .24, -.24, .47), (s * .26, -.24, .72), .03, .03), ((s * .26, -.28, .72), (s * .255, .26, .74), .05, .04), ((s * .2, -.22, .46), (s * .19, -.44, .13), .03, .026), ((s * .24, .06, .31), (s * .24, .06, .47), .04, .034)], c, WOOD, 6, cap=True) for s in (-1, 1)]
    b = bx(-.235, .235, -.012, .012, .0, .52, 0xb9985f, STRAW, 0, no='')
    b.location, b.rotation_euler = (0, .215, .5), (math.radians(-11), 0, 0)
    return o + [b, many([(-.2, .2, -.47 + i * .05, -.435 + i * .05, .11, .13) for i in range(3)], c), cush(-.2, .2, -.2, .16, .49, .54, 0x8a4a45, CLOTH, 0, .06, .01, 4, 3), posts([((-.25, .33, 1.06), (.25, .33, 1.06), .034, .034)], c, WOOD, 6, cap=True)]


def lan_m():
    """Xe lăn gập: bánh lớn có vành đẩy, yên vải xanh, gác chân, tay đẩy."""
    o = [q for s in (-1, 1) for q in wheel(s * .31, .1, .3, .3, .035, INK, PLAIN, 20, 0, .03, 'x', .03) + wheel(s * .345, .1, .3, .26, .014, STEEL, METAL, 18, 0, .02, 'x', .014)] + [posts([((s * .31, .1, .3), (s * .31, .1 + .27 * math.cos(a), .3 + .27 * math.sin(a)), .012, .012) for s in (-1, 1) for a in (TAU * i / 8 for i in range(8))] + [((s * .315, .1 + .28 * math.cos(a), .3 + .28 * math.sin(a)), (s * .345, .1 + .253 * math.cos(a), .3 + .253 * math.sin(a)), .012, .012) for s in (-1, 1) for a in (.4, 1.97, 3.54, 5.11)], STEEL, METAL, 3)]
    o += [q for s in (-1, 1) for q in wheel(s * .24, -.3, .08, .08, .03, DGREY, PLAIN, 10, 4, .02, 'x', .03)] + [posts([((-.34, .1, .3), (.34, .1, .3), .03, .03)] + [e for s in (-1, 1) for e in (((s * .25, .24, .3), (s * .25, .3, .98), .028, .028), ((s * .25, -.24, .12), (s * .25, -.24, .7), .028, .028), ((s * .25, -.24, .48), (s * .25, .26, .48), .028, .028), ((s * .25, -.24, .7), (s * .25, .28, .7), .028, .028), ((s * .25, .29, .96), (s * .25, .42, .93), .03, .03), ((s * .22, -.25, .46), (s * .18, -.42, .14), .024, .024))], 0x8d9599, METAL, 6, cap=True)]
    o += [cush(-.24, .24, -.24, .22, .455, .515, 0x3f5a74, CLOTH, 0, .05, .006, 4, 3), many([(s * .25 - .03, s * .25 + .03, -.2, .1, .7, .73) for s in (-1, 1)], INK, no='d'), many([(s * .11 - .07, s * .11 + .07, -.52, -.38, .12, .138) for s in (-1, 1)], DGREY)]
    b = bx(-.246, .246, -.014, .014, 0, .42, 0x3f5a74, CLOTH, .006, no='')
    b.location, b.rotation_euler = (0, .255, .52), (math.radians(-7), 0, 0)
    return o + [b]


def phong_(c, vai, m=WOOD, n=4, w=.028, banh_=False):
    P, o = [(-.72, .1), (-.24, -.08), (.24, .1), (.72, -.08)], []
    for i, (a, b) in enumerate(zip(P, P[1:])):
        A, B = Vector((*a, 0)), Vector((*b, 0))
        d = (B - A).normalized()
        A, B = A + d * .012, B - d * .012
        z0, z1 = (.12, 1.7) if banh_ else (.1, 1.68)
        o.append(posts([(A, A + Vector((0, 0, z1 + .02)), w, w), (B, B + Vector((0, 0, z1 + .02)), w, w), (A + Vector((0, 0, z0)), B + Vector((0, 0, z0)), w, w), (A + Vector((0, 0, z1)), B + Vector((0, 0, z1)), w, w)], c, m, n, cap=True))
        k, v = 6, []
        q = Vector((-d.y, d.x, 0))
        for s in (-.004, .004):
            for zz in (z0 + .01, z1 - .01):
                v += [tuple(A + (B - A) * (j / k) + q * (s + (.012 if j % 2 else -.004)) + Vector((0, 0, zz))) for j in range(k + 1)]
        f = [(j, j + 1, k + 2 + j, k + 1 + j) for j in range(k)]
        o.append(tag(mesh(v, f + [tuple(2 * (k + 1) + e for e in reversed(g)) for g in f], shade(vai, 1 - .05 * (i % 2)), angle=70), CLOTH, 1))
    return o


def phong_c():
    """Bình phong ba cánh: khung gỗ, vải lanh xếp nếp."""
    return phong_(0x6d4b31, 0xd6c9a8)


def phong_m():
    """Bình phong ba cánh: ống thép, vải xanh bạc hà, chân có bánh."""
    return phong_(0xc9cccb, 0x9fbfba, METAL, 6, .026, True) + [q for x, y in ((-.72, .1), (-.24, -.08), (.24, .1), (.72, -.08)) for q in [posts([((x, y - .12, .05), (x, y + .12, .05), .03, .03), ((x, y, .05), (x, y, .13), .026, .026)], 0xc9cccb, METAL, 6, cap=True)] + [posts([((x - .012, y + s * .11, .03), (x + .012, y + s * .11, .03), .06, .06)], INK, PLAIN, 7, cap=True) for s in (-1, 1)]]


def kinh_(c, m, pal, feet=.12, h=1.78, knob=STEEL, khay=False, seed=3):
    """Tủ cao: dưới hai cánh hay hộc, trên bốn tầng hở có khung cửa mảnh."""
    k, W = random.Random(seed), .46
    o = [bx(-W, W, -.18, .2, feet, .68, c, m, .008, no=''), bx(-W - .01, W + .01, -.2, .21, .67, .7, shade(c, 1.05), m, .006, no=''), bx(-W, W, .18, .2, .69, h, shade(c, .9), m, 0, no='ud'), bx(-W - .01, W + .01, -.19, .21, h - .03, h + .02, shade(c, 1.05), m, .01, no='')] + [bx(min(s * W, s * (W - .025)), max(s * W, s * (W - .025)), -.17, .19, .69, h, c, m, 0, no='ud', g=1) for s in (-1, 1)]
    o += ([posts([((sx * (W - .05), sy * .13 + .01, 0), (sx * (W - .05), sy * .13 + .01, feet + .02), .035, .045) for sx in (-1, 1) for sy in (-1, 1)], c, m, 6)] if feet else []) + (pulls(-W + .01, W - .01, -.18, .5, .655, 2, shade(c, 1.03), knob, m) + doors(-W + .01, W - .01, -.18, feet + .02, .48, 2, shade(c, 1.03), knob, m))
    Z = [.7 + (h - .73) * i / 4 for i in range(4)]
    for j, z in enumerate(Z):
        if j:
            o.append(bx(-W + .02, W - .02, -.15, .19, z - .012, z, shade(c, .97), m, 0, no='lr'))
        x = -W + .07
        while x < W - .05:
            t = k.random()
            if khay:
                w = .17
                o.append(bx(x - .03, x - .03 + w, -.13, .12, z, z + .14, pal[(j + int(x * 9)) % len(pal)], GLOSS, .006, no='d', top=1.0)), o.append(bx(x, x - .06 + w, -.134, -.128, z + .05, z + .09, WHITE, PAPER, 0, no='b'))
                x += w + .012
            elif t < .62:
                o.append(bottle(x, -.02 + k.uniform(-.04, .05), z, .032, .15 + .05 * k.random(), k.choice(pal), GLASS if t < .4 else GLOSS, 7))
                x += .082
            else:
                o.append(bx(x - .03, x + .09, -.1, .08, z - .002, z + .09 + .06 * k.random(), k.choice((0xe6e1d2, 0xc9bda2, 0x9fb0a8, 0xb98a5c)), PAPER, .003))
                x += .15
    return o + [many([(x - .011, x + .011, -.19, -.172, .7, h - .03) for x in (-W + .012, -.012, .012, W - .012)] + [(a, b, -.19, -.172, zz, zz + .022) for a, b in ((-W, -.01), (.01, W)) for zz in (.7, h - .05)], shade(c, 1.04), m, no='b'), many([(s * .027 - .007, s * .027 + .007, -.215, -.18, 1.12, 1.24) for s in (-1, 1)], knob, METAL, no='b')]


def kinh_s():
    """Tủ thuốc sắt men trắng: chai nâu, chai lục, hộp băng."""
    return kinh_(MEN, GLOSS, (0x7a4a26, 0x3c5a44, 0x8fb0a8, 0x4f6f8a, 0x7a4a26))


def kinh_m():
    """Tủ vật tư hiện đại: cánh xanh, khay nhựa có nhãn."""
    return kinh_(0xe3e4df, GLOSS, (0x6f9fb8, 0xd0a85a, 0x8fae9a, 0xc98a72), .08, 1.8, DGREY, True)


def kinh_f():
    """Tủ vật tư tương lai: vỏ ngọc trai bo tròn, bốn hốc sáng, lọ tròn cùng cỡ."""
    o = [bx(-.46, .46, -.16, .2, .04, 1.86, PEARL, GLOSS, .07, no='', seg=3), bx(-.4, .4, -.12, .16, 0, .06, DGREY, PLAIN, 0, no='du'), bx(-.37, .37, .195, .206, .14, 1.76, ASH, WOOD, 0, no='f', g=1)]
    for j, z in enumerate((.3, .68, 1.06, 1.44)):
        o += [bx(-.36, .36, -.1645, -.158, z, z + .28, 0x3a4a4c, PLAIN, .0, no='b'), bx(-.36, .36, -.2, -.16, z - .016, z, ASH, WOOD, .006, no='b'), bx(-.34, .34, -.168, -.162, z + .262, z + .274, 0xcff2ea, GLOW, 0, no='b')]
        o += [spin(-.28 + i * .112, -.185, [(.034, z), (.036, z + .1 + .04 * ((i + j) % 2)), (.02, z + .115 + .04 * ((i + j) % 2))], (MINT, 0xd0b48c, 0xe3e6dc, 0x8fa3ab)[(i * 3 + j) % 4], 9, GLOSS) for i in range(6)]
    return o


def can_s():
    """Cân đứng: bệ gang, cột, đòn cân có quả chạy, thước đo cao."""
    K = 0xd8d5c9
    o = [bx(-.19, .19, -.3, .12, .03, .09, 0x4a4f52, METAL, .012, no=''), bx(-.16, .16, -.27, .06, .088, .1, 0x2f3236, PLAIN, 0), bx(-.15, .15, .1, .22, .0, .12, K, GLOSS, .01), bx(-.045, .045, .12, .19, .1, 1.34, K, GLOSS, .01, no='d', g=1), bx(-.24, .24, .09, .13, 1.34, 1.42, K, GLOSS, .01, no='')]
    return o + [posts([((-.28, .08, 1.45), (.28, .08, 1.45), .014, .014), ((-.24, .08, 1.38), (.24, .08, 1.38), .02, .02), ((0, .16, 1.3), (0, .16, 1.92), .024, .024), ((0, .17, 1.91), (0, -.16, 1.91), .03, .02)] + [((sx * .15, sy, 0), (sx * .15, sy, .05), .05, .05) for sx in (-1, 1) for sy in (-.26, .08)], STEEL, METAL, 6, cap=True), many([(-.06, -.01, .05, .11, 1.36, 1.47), (.1, .13, .055, .105, 1.42, 1.48)], 0x3a3d40, METAL), many([(-.22 + i * .04, -.214 + i * .04, .086, .092, 1.35, 1.368) for i in range(12)], INK, no='b')]


def cho_c():
    """Ghế băng chờ: ván dày, lưng thấp, khăn choàng bỏ quên."""
    c = 0x6d4b31
    o = [bx(-.84, .84, -.2, .18, .44, .48, c, bev=.008, no=''), many([(s * .74 - .025, s * .74 + .025, -.18, .2, 0, .445) for s in (-1, 1)], shade(c, .9), g=1), bx(-.72, .72, -.01, .02, .14, .2, shade(c, .85), bev=0, no='')] + [posts([((s * .74, .17, .44), (s * .74, .25, .98), .045, .04)], c, cap=True) for s in (-1, 1)]
    for z, h in ((.62, .1), (.82, .12)):
        b = bx(-.8, .8, -.012, .012, 0, h, shade(c, 1.08), bev=.005, no='')
        b.location, b.rotation_euler = (0, .17 + (z - .44) * .15, z), (math.radians(-8), 0, 0)
        o.append(b)
    return o + [cush(.3, .62, -.14, .1, .476, .53, 0x6f4a52, CLOTH, 0, .06, .012, 4, 3, .01), spin(-.5, -.02, [(.13, .478), (.14, .486), (.08, .49), (.075, .58), (.05, .6)], 0x3a3532, 12, CLOTH, ang=50)]


def cho_m():
    """Ghế chờ: ba ghế nhựa trên thanh thép, đầu kia là bàn nhỏ có tạp chí và cây."""
    o = [posts([((-1.02, .02, .36), (1.02, .02, .36), .05, .05)] + [((s * .8, .02, .35), (s * .8, .02, .03), .045, .045) for s in (-1, 1)] + [((s * .8, -.24, .025), (s * .8, .26, .025), .045, .045) for s in (-1, 1)], 0x8d9599, METAL, 6, cap=True)]
    for i in range(3):
        g = [shell((0x5f8690, 0xc08a5c, 0x5f8690)[i], GLOSS, 0, .23), posts([((-.1, .02, .37), (-.1, .0, .47), .03, .03), ((.1, .02, .37), (.1, .0, .47), .03, .03)], DGREY, METAL, 5)]
        for p in g:
            p.location = (-.78 + i * .52, 0, 0)
        o += g
    o += [bx(.56, 1.03, -.22, .22, .42, .45, LOAK, bev=.012, no='', seg=2), posts([((.8, .02, .36), (.8, .02, .43), .08, .08)], DGREY, METAL, 6)]
    return o + book(.72, -.08, .448, .2, .26, .008, 0xb8654a, 12) + book(.73, -.07, .453, .2, .26, .007, 0x5f86a0, -8) + plant(.9, .1, .447, .2, .15, GREEN, 4, 7, WHITE, .1, .06)


def cho_f():
    """Ghế chờ uốn: khối ngồi liền bo tròn, lưng là bồn cây, dải sáng dưới chân."""
    o = [bx(-.94, .94, -.27, .3, .08, .42, PEARL, GLOSS, .09, no='', seg=3), bx(-.82, .82, -.18, .24, 0, .09, DGREY, PLAIN, 0, no='du'), bx(-.84, .84, -.2, -.185, .075, .09, 0xbff0e6, GLOW, 0, no='b'), cush(-.9, .46, -.25, .1, .41, .475, 0x9fb09a, CLOTH, 0, .1, .012, 5, 4)]
    o += [bx(-.9, .9, .13, .31, .4, .72, PEARL, GLOSS, .05, no='d', seg=2), bx(-.84, .84, .16, .28, .7, .724, 0x4a3a2a, LEAF, 0)] + [q for i in range(7) for q in plant(-.75 + i * .25, .22, .715, .3 + .1 * (i % 2), .17, (GREEN, 0x7a9a52, 0x5f8a4c)[i % 3], i + 3, 6)]
    return o + [spin(.7, -.08, [(.16, .418), (.16, .44)], ASH, 14, WOOD)] + mug(.68, -.1, .44, .035, .09, 0xc7b394) + [cush(-.8, -.46, -.02, .12, .47, .68, 0xc7a98a, CLOTH, 0, .08, .03, 4, 3)]


def nuoc_m():
    """Cây nước: thân trắng, bình xanh úp, hai vòi, ống cốc giấy."""
    o = [bx(-.16, .16, -.15, .17, 0, .96, 0xe6e6e0, GLOSS, .02, no='d', seg=2), bx(-.12, .12, -.157, -.145, .6, .84, 0x6f7a7e, PLAIN, .006, no='b'), bx(-.1, .1, -.2, -.14, .58, .605, DGREY, METAL, .004, no='')] + [q for s in (-1, 1) for q in (bx(s * .05 - .014, s * .05 + .014, -.19, -.15, .74, .775, (0x4f7fa8, 0xa8483a)[s > 0], GLOSS, .004, no=''), )]
    return o + [spin(0, .01, [(.05, .95), (.05, .99), (.13, 1.06), (.138, 1.1), (.13, 1.18), (.138, 1.22), (.13, 1.3), (.1, 1.36), (.04, 1.38)], 0x8fc0d4, 14, GLASS, ang=60), posts([((.19, -.04, .62), (.19, -.04, .92), .075, .075)], 0xd6dbd9, GLASS, 9, cap=True), spin(.19, -.04, [(.03, .56), (.036, .63)], WHITE, 9, PAPER, top=False, bot=True)]


def ban_m():
    """Máy bán hàng: ô kính sáng bốn tầng hàng, bàn phím, khe nhận, biển trên."""
    c, k = 0x3f6478, random.Random(4)
    o = [bx(-.45, .45, -.34, .36, .05, 1.84, c, GLOSS, .025, no='', seg=2), bx(-.4, .4, -.28, .32, 0, .06, INK, PLAIN, 0, no='du'), bx(-.41, .2, -.349, -.338, .5, 1.56, 0xe9eee6, GLOW, 0, no='b'), bx(-.4, .4, -.35, -.338, 1.63, 1.79, 0xe9b65a, GLOW, 0, no='b'), many([(-.34, .1, -.353, -.349, 1.69, 1.73)], 0x3a4a52, PAPER, no='b'), bx(-.36, .16, -.36, -.338, .2, .38, INK, PLAIN, .008, no='b')]
    for j in range(5):
        z = .52 + j * .205
        o.append(bx(-.41, .2, -.362, -.346, z - .012, z, 0xb7bbbd, METAL, 0, no='b'))
        o.append(many([(-.385 + i * .095, -.315 + i * .095, -.361, -.348, z, z + .11 + .04 * k.random(), k.choice((0xa8483a, 0xc9a24a, 0x4f7a94, 0x6f8a52, 0xd9d2c0, 0x8a5b7a, 0xc27a42))) for i in range(6)], WHITE, HANG, no='db', g=1))
    return o + [many([(s, t, -.358, -.344, .48, 1.58) for s, t in ((-.43, -.41), (.2, .22))] + [(-.43, .22, -.358, -.344, a, b) for a, b in ((.47, .5), (1.56, 1.59))], 0x2b3a42, METAL), bx(.26, .4, -.352, -.338, 1.0, 1.42, 0x2b3a42, PLAIN, .006, no='b'), bx(.28, .38, -.356, -.35, 1.3, 1.38, 0x9fd8a8, SCREEN, 0, no='b', g=0), many([(.285 + i * .033, .31 + i * .033, -.358, -.35, 1.08 + j * .045, 1.11 + j * .045) for i in range(3) for j in range(4)], 0xc9ccc8, GLOSS)]


def lo_s():
    """Lò bụng phệ: gang, cửa mi ca cháy, vành kền, ống khói tới trần, xô than, tấm lót."""
    K = 0x34363a
    o = [bx(-.42, .42, -.38, .34, 0, .015, 0x8d8a82, METAL, .003), posts([((.14 * math.cos(a), .14 * math.sin(a), .2), (.24 * math.cos(a), .24 * math.sin(a), .01), .05, .035) for a in (.8, 2.35, 3.93, 5.5)], K, METAL, 5), spin(0, 0, [(.19, .17), (.2, .25), (.18, .3), (.27, .42), (.29, .52), (.27, .64), (.19, .76), (.2, .8), (.21, .83), (.15, .88), (.07, .9)], K, 16, METAL, bot=True, ang=50), spin(0, 0, [(.25, .4), (.298, .42), (.262, .44)], STEEL, 16, METAL, top=False, ang=60)]
    o += [bx(-.11, .11, -.305, -.24, .46, .66, K, METAL, .012, no='b'), bx(-.08, .08, -.312, -.3, .49, .63, 0xff9a4a, FIRE, 0, no='b', g=1), many([(-.084, .084, -.316, -.308, .555, .563), (-.004, .004, -.316, -.308, .49, .63)], K, METAL, no='b'), bx(-.09, .09, -.26, -.17, .2, .27, K, METAL, .006, no='b'), posts([((.1, -.31, .56), (.15, -.33, .56), .02, .02)], STEEL, METAL, 6, cap=True)]
    o += [spin(0, .0, [(.065, .88), (.065, 1.5), (.08, 1.51), (.08, 1.56), (.065, 1.57), (.065, 2.45)], 0x2f3134, 10, METAL, ang=40, top=False)]
    return o + [spin(.33, -.22, [(.07, .01), (.1, .2), (.11, .24), (.095, .24), (.08, .17)], 0x55595c, 10, METAL, ang=50), tag(sweep([(.23, -.22, .23), (.27, -.22, .33), (.39, -.22, .33), (.43, -.22, .23)], .007, 0x55595c, 4), METAL)] + [ball(.33 + a, -.22 + b, .2, .035, 0x1f2023, GLOSS, 5) for a, b in ((-.03, .02), (.035, -.02), (0, -.045), (.02, .04))]


# ── văn phòng ──
def hoso_s():
    """Tủ hồ sơ gỗ sồi tám hộc, tay đồng có ô nhãn; trên nóc hộp giấy, dương xỉ."""
    c = 0x8a6038
    o = [bx(-.43, .43, -.28, .29, .0, 1.3, c, WOOD, .006, no='d', g=1), bx(-.45, .45, -.3, .3, 1.29, 1.33, shade(c, 1.12), bev=.01, no=''), bx(-.45, .45, -.3, .3, .0, .07, shade(c, .8), bev=.006, no='d')]
    for s in (-1, 1):
        for j in range(4):
            z, x = .09 + j * .3, s * .212
            o += [bx(x - .195, x + .195, -.3, -.278, z, z + .285, shade(c, 1.06 + .03 * ((j + s) % 2)), WOOD, .006, no='b', g=0), bx(x - .05, x + .05, -.308, -.298, z + .16, z + .215, BRASS, METAL, .003, no='b'), bx(x - .04, x + .04, -.311, -.307, z + .17, z + .205, CREAM, PAPER, 0, no='b'), bx(x - .05, x + .05, -.33, -.3, z + .09, z + .112, BRASS, METAL, .005, no='b')]
    return o + [bx(-.38, -.1, -.2, .2, 1.328, 1.52, 0xa58a62, PAPER, .006), bx(-.3, -.18, -.206, -.198, 1.4, 1.46, CREAM, PAPER, 0, no='b')] + plant(.22, .02, 1.33, .3, .3, 0x66804f, 5, 12, 0x8a5b42, .14, .11)


def hoso_m():
    """Tủ hồ sơ tôn ba ngăn ngang, trên nóc dãy bìa, khay giấy, cây."""
    c = 0xc4c8c6
    o = [bx(-.48, .48, -.22, .23, .03, 1.02, c, METAL, .01, no=''), bx(-.44, .44, -.18, .2, 0, .04, INK, PLAIN, 0, no='du'), bx(-.49, .49, -.24, .235, 1.01, 1.04, LOAK, WOOD, .006, no='')]
    for j in range(3):
        z = .05 + j * .32
        o += [bx(-.465, .465, -.238, -.218, z, z + .305, shade(c, 1.05), METAL, .006, no='b'), bx(-.1, .1, -.25, -.236, z + .2, z + .222, DGREY, METAL, .003, no='b'), bx(-.05, .05, -.241, -.237, z + .235, z + .27, WHITE, PAPER, 0, no='b')]
    o.append(many([(-.45 + i * .062, -.45 + i * .062 + .056, -.14, .14, 1.037, 1.34, (0x3f5f78, 0xa8563c, 0x3f5f78, 0x5f7a5c, 0xc9a24a, 0x3f5f78, 0x8a8f92)[i]) for i in range(7)], 0, PAPER, g=1)), o.append(many([(-.435 + i * .062, -.41 + i * .062, -.143, -.139, 1.16, 1.27) for i in range(7)], WHITE, PAPER, no='b'))
    return o + [bx(.04, .26, -.16, .14, 1.037, 1.05, 0x6f7a7e, PLAIN, .003), many([(.05, .25, -.15, .13, 1.05, 1.075)], WHITE, PAPER), bx(.04, .26, -.16, .14, 1.1, 1.112, 0x6f7a7e, PLAIN, .003), posts([((x, y, 1.04), (x, y, 1.1125), .012, .012) for x in (.05, .25) for y in (-.14, .12)], DGREY, METAL)] + plant(.38, .02, 1.038, .3, .2, GREEN, 7, 8, WHITE, .13, .08)


def in_m():
    """Máy chụp giấy: ba khay, thân thụt chỗ giấy ra, nắp kính, bảng điều khiển nghiêng, xấp giấy bên cạnh."""
    c, g_ = 0xdad9d2, 0x5f686c
    o = [bx(-.32, .32, -.28, .3, .04, .62, c, GLOSS, .012, no=''), bx(-.29, .29, -.24, .27, 0, .05, INK, PLAIN, 0, no='du')] + [q for j in range(3) for q in (bx(-.3, .3, -.292, -.278, .07 + j * .18, .235 + j * .18, shade(c, 1.04), GLOSS, .006, no='b'), bx(-.09, .09, -.298, -.29, .19 + j * .18, .212 + j * .18, g_, PLAIN, 0, no='b'))]
    o += [bx(-.32, -.06, -.24, .3, .61, .84, c, GLOSS, .01, no='du'), bx(-.07, .32, .1, .3, .61, .84, c, GLOSS, .008, no='du'), bx(-.32, .32, -.27, .3, .82, .96, shade(c, 1.03), GLOSS, .012, no=''), bx(-.04, .28, -.2, .09, .618, .63, g_, PLAIN, 0), many([(-.02, .24, -.18, .06, .63, .645)], WHITE, PAPER), bx(-.27, .24, -.22, .24, .955, .97, 0x2f3a3e, GLASS, .003), bx(-.3, .3, -.2, .28, .965, 1.03, 0x7f888b, GLOSS, .016, no='d', seg=2)]
    p = [bx(-.12, .12, -.1, .1, -.012, .012, INK, PLAIN, .006, no=''), bx(-.1, .03, -.08, .08, .012, .014, 0x6fa0a8, SCREEN, 0, g=0), many([(.05 + i * .024, .066 + i * .024, -.06 + j * .034, -.038 + j * .034, .012, .017) for i in range(2) for j in range(4)], 0xc9ccc8, GLOSS)]
    for q in p:
        q.location, q.rotation_euler = (.2, -.32, .95), (math.radians(28), 0, 0)
    return o + p + [posts([((.2, -.25, .9), (.2, -.31, .935), .05, .05)], g_, PLAIN), bx(.3, .48, -.1, .18, .56, .575, g_, PLAIN, .003, no=''), many([(.33, .47, -.08, .15, .575, .583)], WHITE, PAPER)]


def ngan_m():
    """Vách ngăn vải hai màu: khung nhôm, giấy ghim, ngăn cây trên đỉnh, chân thép."""
    o = [bx(-.8, .8, -.03, .03, .1, 1.14, 0x6f8790, CLOTH, .006, no=''), bx(-.8, .8, -.033, .033, .1, .5, 0x8d9a8a, CLOTH, 0, no='ud'), many([(s * .81 - .014, s * .81 + .014, -.04, .04, .06, 1.16) for s in (-1, 1)] + [(-.8, .8, -.04, .04, .08, .11)], 0xb7bbbd, METAL, no='')] + [bx(s * .72 - .03, s * .72 + .03, -.2, .2, .0, .03, 0xb7bbbd, METAL, .006) for s in (-1, 1)] + [posts([((s * .72, 0, .02), (s * .72, 0, .1), .05, .05) for s in (-1, 1)], 0xb7bbbd, METAL)]
    o += [bx(-.82, .82, -.09, .09, 1.13, 1.27, LOAK, WOOD, .008, no=''), bx(-.79, .79, -.065, .065, 1.262, 1.274, 0x4a3a2a, LEAF, 0)] + [q for i in range(7) for q in plant(-.68 + i * .227, 0, 1.265, .2 + .06 * (i % 2), .15, (GREEN, 0x7a9a52, 0x5f8a4c)[i % 3], i + 11, 6)]
    return o + [many([(x, x + w, -.0345, -.028, z, z + h, c) for x, w, z, h, c in ((-.6, .2, .78, .26, WHITE), (-.35, .15, .82, .2, 0xe3c98a), (-.14, .22, .74, .3, 0xd9e0dd), (.3, .16, .84, .18, 0xd3a58a), (.5, .2, .76, .26, WHITE))] + [(x, x + w, .028, .0345, z, z + h, c) for x, w, z, h, c in ((-.5, .22, .76, .28, WHITE), (.0, .15, .84, .18, 0xa9bcc4), (.24, .2, .78, .25, 0xe3c98a))], WHITE, PAPER, no='ud')]


def rac_s():
    """Sọt giấy đan, giấy vo đầy miệng."""
    return [spin(0, 0, [(.1, 0), (.13, .28), (.135, .3), (.12, .29), (.1, .2)], 0xa9854f, 11, STRAW, ang=50)] + [ball(x, y, z, .04, CREAM, PAPER, 5, .9) for x, y, z in ((-.03, .02, .23), (.05, -.02, .24), (.0, -.05, .22))]


def rac_m():
    """Hai thùng rác phân loại: nắp lỗ tròn và nắp khe."""
    o = []
    for x, c in ((-.15, 0x5f7f8a), (.15, 0x6f8a5c)):
        o += [bx(x - .135, x + .135, -.13, .14, .0, .56, 0xc4c8c6, METAL, .012, no='d', g=1), bx(x - .14, x + .14, -.135, .145, .55, .61, c, GLOSS, .014, no='')]
    return o + [spin(-.15, .0, [(.06, .609), (.055, .613)], INK, 12, PLAIN), bx(.07, .23, -.02, .02, .608, .613, INK, PLAIN, 0), many([(-.2, -.1, -.1335, -.129, .3, .4, 0x5f7f8a), (.1, .2, -.1335, -.129, .3, .4, 0x6f8a5c)], 0, PAPER, no='b')]


def treo_s():
    """Cây treo áo: cột tiện, sáu móc cong, hai áo khoác dạ, mũ phớt, ô."""
    c = 0x5f3a29
    o = [spin(0, 0, [(.035, .04), (.05, .12), (.03, .2), (.026, .9), (.045, .96), (.026, 1.02), (.024, 1.68), (.045, 1.72), (.02, 1.8)], c, 9, WOOD, ang=50)] + [tag(sweep([(.02 * math.cos(a), .02 * math.sin(a), .16), (.14 * math.cos(a), .14 * math.sin(a), .1), (.24 * math.cos(a), .24 * math.sin(a), .015)], .018, c, 5), WOOD) for a in (.5, 2.07, 3.64, 5.21)] + [tag(sweep([(.02 * math.cos(a), .02 * math.sin(a), 1.58), (.12 * math.cos(a), .12 * math.sin(a), 1.56), (.17 * math.cos(a), .17 * math.sin(a), 1.66)], .011, BRASS, 5), METAL) for a in (TAU * i / 6 for i in range(6))]
    for a, col, L in ((3.9, 0x4d4a48, .95), (.75, 0x6b4f3a, .82), (5.3, 0x4f5f52, .6)):
        x, y = .13 * math.cos(a), .13 * math.sin(a)
        o.append(spin(x, y, [(.135, 1.6 - L), (.12, 1.3), (.1, 1.45), (.05, 1.6), (.02, 1.64)], col, 7, CLOTH, ang=70)), o[-1].scale.__setitem__(1, 1.0)
    return o + [spin(.17 * math.cos(2.1), .17 * math.sin(2.1), [(.13, 1.65), (.14, 1.66), (.085, 1.67), (.08, 1.75), (.05, 1.77)], 0x4a4038, 12, CLOTH, bot=True, ang=50)]


def bang_l():
    """Bảng trắng có bánh: sơ đồ viết tay, giấy dán màu, khay bút."""
    o = [bx(-.72, .72, -.012, .02, .78, 1.72, 0xeeeee9, GLOSS, 0, no=''), many([(-.75, .75, -.022, .03, a, b) for a, b in ((.75, .79), (1.71, 1.75))] + [(s * .735 - .018, s * .735 + .018, -.022, .03, .76, 1.74) for s in (-1, 1)], 0xa9aeac, METAL, no=''), bx(-.5, .5, -.08, -.015, .76, .775, 0xa9aeac, METAL, 0, no=''), posts([((s * .7, 0, .1), (s * .7, 0, .78), .035, .035) for s in (-1, 1)] + [((s * .7, -.24, .085), (s * .7, .24, .085), .04, .04) for s in (-1, 1)] + [((-.7, 0, .3), (.7, 0, .3), .026, .026)], 0xa9aeac, METAL, 6, cap=True)] + banh((-.7, .7), (-.22, .22), .035)
    o += chu(-.64, -.1, -.0122, 1.62, 0x3f5f8a, 3, 3, .035, .1) + [many([(-.02, .2, -.0155, -.0125, 1.42, 1.56, 0xd9e6ea), (.36, .58, -.0155, -.0125, 1.42, 1.56, 0xe6dcc0), (.17, .4, -.0155, -.0125, 1.06, 1.2, 0xdfe6d2)], 0, PAPER, no='udlrb'), posts([((.2, -.014, 1.49), (.36, -.014, 1.49), .012, .012), ((.1, -.014, 1.42), (.24, -.014, 1.2), .012, .012), ((.46, -.014, 1.42), (.33, -.014, 1.2), .012, .012)], 0xa8483a, PAPER, 4)]
    return o + [many([(-.62 + (i % 4) * .12, -.53 + (i % 4) * .12, -.0155, -.0125, 1.14 - (i // 4) * .13, 1.235 - (i // 4) * .13, (0xe3c65a, 0xd98a6a, 0x9fc08a, 0xe3c65a, 0x8fb8d0, 0xe3c65a, 0xd98a6a)[i]) for i in range(7)], 0, PAPER, no='udlrb'), many([(-.3 + i * .13, -.2 + i * .13, -.06, -.04, .774, .793, (0x3f5f8a, 0xa8483a, 0x3a3d40)[i]) for i in range(3)] + [(.2, .34, -.07, -.03, .774, .8, 0x5f686c)], 0, GLOSS)]


def tra_m():
    """Bàn thấp mặt sồi bo tròn: tạp chí, cốc, chậu nhỏ."""
    o = [bx(-.46, .46, -.24, .24, .35, .38, LOAK, bev=.014, no='', seg=2), posts([((sx * .36, sy * .16, .355), (sx * .41, sy * .2, 0), .04, .026) for sx in (-1, 1) for sy in (-1, 1)], shade(LOAK, .86), n=7), bx(-.386, .386, -.182, .182, .16, .175, shade(LOAK, .94), bev=0, no='')]
    return o + book(-.2, .02, .378, .22, .28, .01, 0x5f86a0, 10) + book(-.18, .0, .388, .21, .27, .009, 0xb8654a, -6) + mug(.1, -.1, .378, .036, .08, 0xe6e1d2) + plant(.28, .06, .378, .15, .13, GREEN, 2, 7, 0xb98a68, .08, .06) + book(.05, .0, .175, .24, .2, .03, 0x6f7a7e, 4)


def tra_f():
    """Bàn thấp hình giọt: mặt ngọc trai viền sáng, khay gỗ, cốc, rêu trong bát kính."""
    o = [spin(0, 0, [(.2, 0), (.19, .02), (.07, .06), (.06, .22), (.2, .335)], PEARL, 16, GLOSS, top=False, ang=60), spin(0, 0, [(.2, .315), (.33, .325), (.35, .345), (.34, .365)], PEARL, 20, GLOSS, bot=True, ang=60), spin(0, 0, [(.329, .3255), (.346, .33), (.35, .344)], 0xbff0e6, 20, GLOW, top=False)]
    return o + [spin(-.12, .05, [(.13, .364), (.13, .376)], ASH, 14, WOOD)] + mug(-.16, .04, .378, .032, .08, 0xa9b49c) + mug(-.07, .08, .378, .032, .08, 0xc7a98a) + plant(.15, -.06, .363, .15, .12, 0x7a9a52, 5, 9, 0xd9e0d6, .05, .09)


def cay_s():
    """Dừa cảnh trong chậu đồng trên đôn chân tiện."""
    c = 0x5f3a29
    return [spin(0, 0, [(.17, .44), (.18, .46), (.17, .48)], c, 12, WOOD, bot=True), posts([((.1 * math.cos(a), .1 * math.sin(a), .45), (.17 * math.cos(a), .17 * math.sin(a), 0), .034, .028) for a in (.5, 2.6, 4.7)], c, n=6), spin(0, 0, [(.1, .478), (.15, .56), (.16, .68), (.17, .7), (.145, .7), (.14, .67)], 0xa8834a, 13, METAL, ang=50)] + plant(0, 0, .67, .85, .46, 0x5f7f4a, 9, 11) + plant(0, 0, .67, .55, .34, 0x6f8c58, 4, 8)


def cay_m():
    """Bàng cảnh: chậu gốm trắng trên đế gỗ, hai thân, tán lá to."""
    return [spin(0, 0, [(.15, .05), (.19, .38), (.2, .4), (.18, .4), (.175, .36)], 0xe3e0d8, 16, GLOSS, ang=50, bot=True), spin(0, 0, [(.172, .355), (.05, .362)], 0x4a3a2a, 10, LEAF), posts([((.12 * math.cos(a), .12 * math.sin(a), .1), (.17 * math.cos(a), .17 * math.sin(a), 0), .035, .03) for a in (.5, 2.07, 3.64, 5.21)], LOAK, n=6)] + cay(-.03, 0, .35, 1.35, .5, 0x5f8a4c, 3, WAL, 5, 7, .62) + cay(.06, .03, .35, .85, .36, GREEN, 8, WAL, 3, 6, .7)


def cay_f():
    """Cây nhỏ trong bồn ngọc trai có vòng sáng quanh miệng và ghế gỗ ôm nửa vòng."""
    return [spin(0, 0, [(.24, 0), (.32, .05), (.35, .3), (.33, .42), (.3, .43), (.29, .39)], PEARL, 20, GLOSS, ang=60), spin(0, 0, [(.346, .286), (.354, .291), (.354, .307), (.345, .314)], 0xbff0e6, 20, GLOW, top=False), spin(0, 0, [(.292, .385), (.06, .4)], 0x4a3a2a, 12, LEAF)] + plant(.16, .1, .38, .16, .14, 0x8aa25c, 5, 6) + plant(-.15, -.08, .38, .14, .14, GREEN, 6, 6) + cay(0, 0, .38, 1.5, .55, 0x6f9a5c, 5, 0x9a7a5a, 6, 7, .58)


def build():
    K = ('day_s', 'day_m', 'day_f', 'lan_s', 'lan_m', 'phong_c', 'phong_m', 'kinh_s', 'kinh_m', 'kinh_f', 'can_s', 'cho_c', 'cho_m', 'cho_f', 'nuoc_m', 'ban_m', 'lo_s', 'hoso_s', 'hoso_m', 'in_m', 'ngan_m', 'rac_s', 'rac_m', 'treo_s', 'bang_l', 'tra_m', 'tra_f', 'cay_s', 'cay_m', 'cay_f')
    return {'x' + k: done(*globals()[k]()) for k in K}
