"""Giường, tủ, kệ, đèn. Mặt giường 0,50 (tầng trên 1,45), đầu giường ở +Y; tủ quay mặt ra -Y.

Mẫu thật: giường bốn cọc có màn vải lanh và chăn chần New England; giường sắt núm đồng; giường tủ 1930; giường nỉ; giường bệnh có thanh chắn."""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _do import *  # noqa: E402,F401,F403
from _do import _kit  # noqa: E402,F401
from bep import doors, pulls  # noqa: E402
from ban import book  # noqa: E402


# ── giường ──
def nem(w, y0=-1.0, y1=1.0, z=.5, c=LINEN, h=.17):
    return [cush(-w / 2, w / 2, y0, y1, z - h, z, c, CLOTH, 0, .06, .004, 4, 4)]


def goi(x, y, z, w=.5, d=.32, c=LINEN, h=.13, t=0):
    return [cush(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z - .01, z + h * .5, c, CLOTH, t, .08, h * .5, 4, 4, .004, 3)]


def chan(w, y0, y1, z, drop, c, t=1, fold=.008, pat=None, seed=2):
    """Chăn phủ: mặt trên gợn, hai bên và chân giường rủ xuống, mép gập trên."""
    k, us = random.Random(seed), (-1, -.96, -.5, 0, .5, .96, 1)
    vs = (0, .05, .28, .52, .76, 1)
    v, f = [], []
    for b in vs:
        y = y0 + (y1 - y0) * b
        v.append((-w / 2 - .035, y, z - drop + k.uniform(-.012, .012)))
        for u in us:
            e = abs(u) == 1 or b == 0
            v.append((u * w / 2 * (1.03 if abs(u) == 1 else 1), y - (.02 if b == 0 else 0), z + (.0 if e else .022) + (0 if e else k.uniform(-fold, fold))))
        v.append((w / 2 + .035, y, z - drop + k.uniform(-.012, .012)))
    n, N = 9, len(vs)
    f += [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(N - 1) for i in range(n - 1)]
    b0 = len(v)
    v += [(v[i][0], y0 - .03, z - drop) for i in range(1, 8)]
    f += [(b0 + i, b0 + i + 1, i + 2, i + 1) for i in range(6)]
    o = [tag(mesh(v, f, c, angle=60, shade=(.86, 1.05)), CLOTH, 0, t)]
    if pat:  # ô vải chần
        sq, m = [], 6
        for j in range(m):
            for i in range(m):
                if (i + j) % 2:
                    a, e = -w / 2 * .92 + i * w * .92 / m, y0 + .04 + j * (y1 - y0 - .08) / m
                    sq.append((a + .02, a + w * .92 / m - .02, e + .02, e + (y1 - y0 - .08) / m - .02, z + .01, z + .034, pat[(i * 2 + j) % len(pat)]))
        o.append(many(sq, 0, CLOTH))
    o.append(cush(-w / 2 - .03, w / 2 + .03, y1 - .03, y1 + .16, z - .05, z + .04, LINEN, CLOTH, 0, .03, .006, 4, 3, .004))
    return o


def coc(x, y, h, r, c, n=7):
    """Cọc giường tiện."""
    return spin(x, y, [(r * .8, 0), (r, .06), (r, .5), (r * .6, .56), (r * .95, .66), (r * .55, .78), (r * .7, h * .7), (r * .45, h - .06), (r * .8, h - .03), (r * .1, h + .03)], c, n, WOOD, ang=45)


def doi_c():
    """Bốn cọc, đầu giường ván lượn, màn vải lanh buộc ở đầu, chăn len sọc viền."""
    c, W = 0x6d4b31, 1.5
    o = [coc(sx * .78, sy * .98, 2.05 if sy > 0 else 2.05, .045, c) for sx in (-1, 1) for sy in (-1, 1)] + [bx(-.78, .78, sy * .98 - .02, sy * .98 + .02, .26, .44, c, bev=0, no='') for sy in (-1, 1)] + [bx(s * .78 - .02, s * .78 + .02, -.98, .98, .26, .44, c, bev=0, no='') for s in (-1, 1)]
    P = [(-.76, .5), (-.76, .95), (-.45, 1.0), (-.25, 1.12), (.25, 1.12), (.45, 1.0), (.76, .95), (.76, .5)]
    o.append(tag(mesh([(x, y, z) for y in (.965, .995) for x, z in P], [tuple(range(8)), tuple(reversed(range(8, 16)))] + [(i, 8 + i, 8 + (i + 1) % 8, (i + 1) % 8) for i in range(8)], c, angle=30, shade=S), WOOD, 0))
    o += [posts([((-.78, s * .98, 2.03), (.78, s * .98, 2.03), .03, .03) for s in (-1, 1)] + [((s * .78, -.98, 2.03), (s * .78, .98, 2.03), .03, .03) for s in (-1, 1)], c)]
    v, f = [], []
    N = 30  # diềm màn quanh khung trên
    for i in range(N + 1):
        t = i / N * 4
        k, u = int(min(3, t)), t - int(min(3, t))
        x, y = ((-.79 + 1.58 * u, -.99), (.79, -.99 + 1.98 * u), (.79 - 1.58 * u, .99), (-.79, .99 - 1.98 * u))[k]
        g_ = .02 if i % 2 else 0
        nx, ny = ((0, -1), (1, 0), (0, 1), (-1, 0))[k]
        v += [(x + nx * .01, y + ny * .01, 2.06), (x + nx * (g_ + .012), y + ny * (g_ + .012), 1.84 + .02 * (i % 2))]
    f += [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(N)]
    f += [tuple(reversed(q)) for q in f]
    o.append(tag(mesh(v, f, 0xcabf9f, angle=70, shade=(.84, 1.04)), CLOTH, 1, 1))
    for s in (-1, 1):  # màn buộc ở hai cọc đầu giường
        o.append(tag(sweep([(s * .78, .93, 2.04), (s * .8, .86, 1.7), (s * .79, .9, 1.2), (s * .8, .88, .95), (s * .8, .87, .3)], .07, 0xcabf9f, 6, scale=[.9, 1.3, .7, 1.0, 1.35]) if 'scale' in sweep.__code__.co_varnames else posts([((s * .78, .9, 2.03), (s * .79, .87, 1.2), .17, .1), ((s * .79, .87, 1.2), (s * .8, .86, .3), .1, .2)], 0xcabf9f, CLOTH, 7), CLOTH, 1, 1))
    return o + nem(W) + goi(-.37, .74, .5) + goi(.37, .74, .5) + chan(W, -.99, .42, .5, .3, 0xc2b48e, 0) + [many([(-.72, .72, y, y + w, .508, .534) for y, w in ((-.84, .07), (-.74, .025), (.3, .025), (.36, .07))], 0x5d6b7a, CLOTH), many([(-.6, .6, -.955, -.78, .53, .58), (-.58, .58, -.945, -.79, .58, .61)], 0x7d4f45, CLOTH)]


def doi_s():
    """Giường sắt núm đồng: song uốn, chăn móc, nệm dày."""
    o, K = [], 0x2f3035
    for y, h in ((1.0, 1.25), (-1.0, .85)):
        o += [posts([((s * .74, y, 0), (s * .74, y, h - .06), .035, .035) for s in (-1, 1)] + [((-.74, y, .42), (.74, y, .42), .022, .022)] + [((-.5 + i * .25, y, .42), (-.5 + i * .25, y, h + .03 - .1 * abs(i - 2) ** 1.4 * .4), .016, .016) for i in range(5)], K, METAL, 6), tag(sweep(_kit.curve([(-.74, y, h - .1), (-.5, y, h + .0), (0, y, h + .08), (.5, y, h + .0), (.74, y, h - .1)], 2), .016, K, 5), METAL)] + [ball(s * .74, y, h - .03, .036, BRASS, METAL, 8) for s in (-1, 1)] + [ball(0, y, h + .1, .026, BRASS, METAL, 7)]
    o += [bx(s * .72 - .015, s * .72 + .015, -1.0, 1.0, .28, .34, K, METAL, 0, no='') for s in (-1, 1)]
    return o + [cush(-.72, .72, -.97, .97, .31, .5, 0xcfc6ae, CLOTH, 0, .05, .004, 4, 4)] + goi(-.35, .72, .5) + goi(.35, .72, .5) + chan(1.44, -.95, .4, .5, .26, 0x7d5a55, 1) + [cush(-.66, .66, -.9, -.55, .51, .57, 0xd3c8ae, CLOTH, 0, .05, .01, 4, 3, .008, 6)]


def doi_d():
    """1930: đầu giường gỗ bo cong vân đối xứng, chăn chenille."""
    c = 0x74492f
    o = []
    for y, h, a in ((1.0, 1.1, .02), (-.99, .72, -.02)):
        P = [(-.82, 0), (-.82, h - .18), (-.76, h - .05), (-.6, h), (.6, h), (.76, h - .05), (.82, h - .18), (.82, 0)]
        o += [tag(mesh([(x, yy, z) for yy in (y - .025, y + .025) for x, z in P], [tuple(range(8)), tuple(reversed(range(8, 16)))] + [(i, 8 + i, 8 + (i + 1) % 8, (i + 1) % 8) for i in range(8)], c, bevel=.008, angle=40, shade=S), WOOD, 1), many([(-.5, .5, y - .035, y + .035, h - .2, h - .18), (-.5, .5, y - .035, y + .035, h - .15, h - .13)], 0xcaa06a, WOOD, no='')]
    o += [bx(s * .79 - .02, s * .79 + .02, -.98, .98, .22, .42, c, bev=0, no='') for s in (-1, 1)]
    o += nem(1.52) + goi(-.37, .74, .5) + goi(.37, .74, .5) + chan(1.52, -.95, .42, .5, .24, 0x8f9a80, 1)
    return o + [many([(-.66 + i * .12, -.63 + i * .12, -.9, .36, .505, .53) for i in range(12)], 0xd9cfb2, CLOTH)] if False else o


def doi_m():
    """Nệm trên khung gỗ thấp, đầu giường nỉ chia múi, chăn bông, tấm vắt cuối giường."""
    o = [bx(-.8, .8, -1.0, .98, .14, .32, MWAL, bev=.01, no=''), posts([((sx * .68, sy * .84, .16), (sx * .7, sy * .86, 0), .05, .035) for sx in (-1, 1) for sy in (-1, 1)], shade(MWAL, .85), n=6)]
    for i in range(4):
        q = cushv_(-.8 + i * .4 + .003, -.4 + i * .4 - .003, .94, 1.03, .25, 1.05, 0x76808a)
        o.append(q)
    o += [cush(-.76, .76, -.97, .94, .3, .5, 0xe3dfd4, CLOTH, 0, .07, .004, 4, 4)] + goi(-.38, .68, .5, .6, .4, 0xe6e2d8, .15) + goi(.38, .68, .5, .6, .4, 0xe6e2d8, .15)
    o += chan(1.54, -.96, .36, .5, .3, 0xd6d1c5, 0, .014) + [cush(-.8, .8, -.88, -.42, .38, .545, 0x76808a, CLOTH, 1, .04, .012, 5, 3, .008, 4)]
    return o + goi(.02, .45, .53, .42, .26, 0xb0895a, .12)


def cushv_(x0, x1, y0, y1, z0, z1, c, m=CLOTH, t=1, r=.05, bow=.02):
    from ngoi import cushv
    return cushv(x0, x1, y0, y1, z0, z1, c, m, t, r, bow)


def doi_n():
    """Giường gỗ sồi đầu nan thưa, chăn lanh, gối nhiều cỡ."""
    o = [posts([((sx * .78, sy * .97, 0), (sx * .78, sy * .97, 1.0 if sy > 0 else .42), .06, .055) for sx in (-1, 1) for sy in (-1, 1)], LOAK), bx(-.78, .78, .95, .99, .92, 1.0, LOAK, bev=.008, no=''), bx(-.78, .78, .95, .99, .42, .48, LOAK, bev=0, no=''), posts([((-.66 + i * .12, .97, .46), (-.66 + i * .12, .97, .94), .022, .022) for i in range(12)], LOAK, n=5), bx(-.78, .78, -.99, -.95, .22, .38, LOAK, bev=.006, no='')] + [bx(s * .78 - .015, s * .78 + .015, -.97, .97, .22, .38, LOAK, bev=0, no='') for s in (-1, 1)]
    o += nem(1.5, -.94, .94, .5, 0xe3dfd4, .2) + goi(-.37, .7, .5, .58, .38, 0xe6e2d8, .15) + goi(.37, .7, .5, .58, .38, 0xe6e2d8, .15) + goi(-.2, .47, .54, .42, .26, 0xc2b8a6, .12)
    return o + chan(1.5, -.93, .34, .5, .22, 0x8d9a8a, 1, .016)


def doi_f():
    """Vỏ gỗ uốn ôm đầu giường, đèn hắt, nệm liền."""
    P = [(-.84, .12), (-.84, .7), (-.76, .92), (-.55, 1.02), (.55, 1.02), (.76, .92), (.84, .7), (.84, .12)]
    o = [tag(mesh([(x, y - .05 * (abs(x) > .6), z) for y in (.95, 1.0) for x, z in P], [tuple(range(8)), tuple(reversed(range(8, 16)))] + [(i, 8 + i, 8 + (i + 1) % 8, (i + 1) % 8) for i in range(8)], ASH, bevel=.01, angle=40, shade=S), WOOD, 0), bx(-.84, .84, -1.0, .98, .18, .34, ASH, WOOD, .03, no='', seg=2), bx(-.68, .68, -.84, .84, 0, .19, PEARL, STONE, .02, no='du'), bx(-.7, .7, .935, .952, .86, .875, 0xffe6c2, GLOW, 0, no='')]
    o += [cush(-.77, .77, -.95, .92, .32, .5, 0xe6e2d6, CLOTH, 0, .08, .004, 4, 4)] + goi(-.37, .7, .5, .58, .36, 0xe9e6dc, .15) + goi(.37, .7, .5, .58, .36, 0xe9e6dc, .15)
    return o + chan(1.54, -.94, .4, .5, .18, 0xa9b49c, 1, .012)


def don_c():
    """Giường dây cọc thấp, nệm rơm lòi mép, chăn len kẻ sọc."""
    c = 0x7d5b3c
    o = [posts([((sx * .46, sy * .98, 0), (sx * .46, sy * .98, .85 if sy > 0 else .6), .06, .05) for sx in (-1, 1) for sy in (-1, 1)], c, n=6), bx(-.46, .46, .965, .995, .42, .78, c, bev=.006, no=''), bx(-.46, .46, -.995, -.965, .28, .4, c, bev=0, no='')] + [bx(s * .46 - .02, s * .46 + .02, -.98, .98, .28, .38, c, bev=0, no='') for s in (-1, 1)]
    o += [cush(-.45, .45, -.95, .95, .31, .5, 0xcdbf98, STRAW, 0, .07, .004, 4, 4, .008)] + goi(0, .76, .5, .58, .3) + chan(.88, -.94, .46, .5, .16, 0x8f7a5c, 1, .01)
    return o + [many([(-.43, .43, -.8 + i * .3, -.74 + i * .3, .505, .532) for i in range(4)], 0xcfc4a6, CLOTH)]


def don_s():
    """Giường sắt đơn."""
    o, K = [], 0x34353a
    for y, h in ((1.0, 1.05), (-1.0, .74)):
        o += [tag(sweep([(-.45, y, 0), (-.45, y, h - .14), (-.36, y, h), (.36, y, h), (.45, y, h - .14), (.45, y, 0)], .018, K, 6), METAL), posts([((-.27 + i * .18, y, .36), (-.27 + i * .18, y, h), .014, .014) for i in range(4)] + [((-.45, y, .36), (.45, y, .36), .02, .02)], K, METAL, 5)]
    o += [bx(s * .44 - .012, s * .44 + .012, -1.0, 1.0, .28, .33, K, METAL, 0, no='') for s in (-1, 1)]
    return o + [cush(-.45, .45, -.97, .97, .31, .5, 0xcfc6ae, CLOTH, 0, .05, .004, 4, 4)] + goi(0, .76, .5, .58, .32) + chan(.9, -.95, .44, .5, .18, 0x6f7a68, 1)


def don_m():
    """Giường đơn gỗ sồi có ngăn kéo, chăn màu, gấu bông."""
    c = 0xd9d4c6
    o = [bx(-.49, .49, -1.0, 1.0, .05, .32, LOAK, bev=.008, no=''), bx(-.5, .5, .97, 1.02, .0, .92, LOAK, bev=.012, no='d'), many([(-.51, -.488, -.9, -.02, .1, .28), (-.51, -.488, .02, .9, .1, .28), (.488, .51, -.9, -.02, .1, .28), (.488, .51, .02, .9, .1, .28)], 0xe6e2d8, GLOSS), many([(s * .505 - .012, s * .505 + .012, y - .05, y + .05, .22, .235) for s in (-1, 1) for y in (-.46, .46)], DGREY, METAL)]
    o += [cush(-.47, .47, -.97, .95, .3, .5, c, CLOTH, 0, .07, .004, 4, 4)] + goi(0, .7, .5, .6, .36, 0xe6e2d8, .14) + chan(.95, -.96, .38, .5, .14, 0x5f7286, 1, .012)
    b = 0xa98258
    return o + [ball(.3, .52, .578, .06, b, CLOTH, 7), ball(.3, .5, .665, .045, b, CLOTH, 7), ball(.265, .5, .705, .018, b, CLOTH, 5), ball(.335, .5, .705, .018, b, CLOTH, 5), ball(.3, .46, .655, .018, shade(b, 1.3), CLOTH, 5)]


def don_f():
    o = [bx(-.5, .5, -1.0, 1.0, .18, .34, ASH, WOOD, .03, no='', seg=2), bx(-.38, .38, -.84, .84, 0, .19, PEARL, STONE, .02, no='du'), bx(-.5, .5, .95, 1.01, .2, .92, ASH, WOOD, .03, no='d', seg=2), bx(-.38, .38, .942, .952, .8, .812, 0xffe6c2, GLOW, 0, no='')]
    return o + [cush(-.47, .47, -.96, .93, .32, .5, 0xe6e2d6, CLOTH, 0, .08, .004, 4, 4)] + goi(0, .7, .5, .6, .34, 0xe9e6dc, .14) + chan(.94, -.95, .4, .5, .14, 0xa9b49c, 1, .012)


def vong():
    """Giường ống trong trại lính, buồng giam, đồn: khung ống, chăn len xám gấp vuông."""
    K = 0x59615f
    o = [tag(sweep([(-.43, y, 0), (-.43, y, h), (.43, y, h), (.43, y, 0)], .02, K, 6), METAL) for y, h in ((.98, .82), (-.98, .62))] + [posts([((-.43, y, z), (.43, y, z), .025, .025) for y, z in ((.98, .6), (-.98, .4))] + [((s * .43, -.98, .33), (s * .43, .98, .33), .04, .04) for s in (-1, 1)], K, METAL, 5)]
    return o + [cush(-.43, .43, -.95, .95, .32, .5, 0xb9b39c, CLOTH, 0, .05, .004, 4, 4)] + goi(0, .76, .5, .56, .3, 0xd6d2c4) + chan(.86, -.94, .42, .5, .12, 0x6f7570, 0, .006) + [cush(-.3, .3, -.9, -.6, .51, .6, 0x5f5a4c, CLOTH, 0, .03, .006, 3, 3)]


def benh_s():
    """Giường bệnh viện sắt sơn trắng, bảng bệnh án treo cuối giường."""
    o, K = [], 0xd6d3c6
    for y, h in ((1.0, 1.05), (-1.0, .8)):
        o += [tag(sweep([(-.45, y, .08), (-.45, y, h - .08), (-.38, y, h), (.38, y, h), (.45, y, h - .08), (.45, y, .08)], .018, K, 6), GLOSS), posts([((-.27 + i * .18, y, .36), (-.27 + i * .18, y, h), .014, .014) for i in range(4)] + [((-.45, y, .36), (.45, y, .36), .02, .02)], K, GLOSS, 5)] + [bx(s * .45 - .015, s * .45 + .015, y - .04, y + .04, 0, .09, DGREY, METAL, .01) for s in (-1, 1)]
    o += [bx(s * .44 - .012, s * .44 + .012, -1.0, 1.0, .28, .33, K, GLOSS, 0, no='') for s in (-1, 1)] + [bx(-.075, .075, -1.035, -1.01, .6, .8, 0x8b8f93, METAL, .004, no=''), bx(-.06, .06, -1.038, -1.034, .61, .77, WHITE, PAPER, 0, no='b')]
    return o + [cush(-.45, .45, -.97, .97, .31, .5, 0xdedacd, CLOTH, 0, .05, .004, 4, 4)] + goi(0, .74, .5, .6, .34, 0xe6e2d8) + chan(.9, -.95, .4, .5, .18, 0xc9cdbf, 0, .006) + [cush(-.44, .44, -.85, -.5, .47, .545, 0x8a5b52, CLOTH, 0, .03, .006, 4, 3)]


def benh_m():
    """Giường bệnh hiện đại: khung nâng, đầu dốc, thanh chắn, cọc truyền, máy theo dõi."""
    W = 0xdcdcd5
    o = [bx(-.44, .44, -.98, .98, .22, .32, 0xa9b4b6, GLOSS, .012, no=''), bx(-.3, .3, -.7, .7, .1, .23, DGREY, METAL, 0, no=''), bx(-.48, .48, .97, 1.03, .25, 1.0, W, GLOSS, .04, no='', seg=2), bx(-.48, .48, -1.03, -.97, .25, .8, W, GLOSS, .04, no='', seg=2), bx(-.36, .36, -1.037, -1.028, .4, .68, LOAK, WOOD, .003, no='b')]
    o += [spin(sx * .36, sy * .8, [(.03, 0), (.055, .03), (.055, .07), (.03, .1), (.02, .12)], INK, 8, PLAIN) for sx in (-1, 1) for sy in (-1, 1)]
    o += [bx(-.38, .38, y - .03, y + .03, .1, .23, DGREY, METAL, 0, no='') for y in (-.8, .8)]
    for s in (-1, 1):
        o += [bx(s * .475 - .012, s * .475 + .012, .1, .78, .5, .78, W, GLOSS, .03, no='', seg=2), bx(s * .475 - .016, s * .475 + .016, .22, .66, .58, .7, 0x8fb0b4, GLOSS, .01, no=''), posts([((s * .44, y, .28), (s * .475, y, .56), .03, .03) for y in (.25, .62)], DGREY, METAL)]
    o += [cush(-.43, .43, -.94, .94, .3, .5, 0xc9d6d4, CLOTH, 0, .05, .004, 4, 4)] + goi(0, .72, .5, .62, .36, 0xe6e6e0, .15) + chan(.86, -.93, .36, .5, .16, 0x9fbab8, 0, .012)
    o += [posts([((.44, .94, .3), (.44, .94, 1.85), .034, .034), ((.28, .94, 1.84), (.54, .94, 1.84), .028, .028)], STEEL, METAL, 6), bx(.29, .37, .92, .96, 1.55, 1.835, 0xcfe0dc, GLASS, .015, no=''), tag(sweep([(.33, .94, 1.55), (.34, .85, 1.1), (.3, .6, .75), (.22, .3, .56)], .005, 0xcfd6d2, 3), GLASS)]
    return o + [bx(-.54, -.2, .97, 1.03, 1.03, 1.31, 0xdcdcd5, GLOSS, .014, no='', seg=2), bx(-.51, -.23, .964, .972, 1.06, 1.28, 0x1b463a, SCREEN, 0, no='b', g=0), many([(-.49, -.25, .959, .965, 1.1, 1.116), (-.49, -.33, .959, .965, 1.17, 1.186), (-.49, -.4, .959, .965, 1.225, 1.241)], 0x8fe6bd, GLOW), posts([((-.37, 1.01, .9), (-.37, 1.01, 1.06), .07, .06)], STEEL, METAL)]


def benh_f():
    o = [bx(-.48, .48, -1.0, 1.0, .2, .34, PEARL, GLOSS, .05, no='', seg=2), bx(-.3, .3, -.6, .6, 0, .21, 0xb9b6ac, STONE, .02, no='du'), bx(-.49, .49, .94, 1.01, .22, .95, PEARL, GLOSS, .05, no='', seg=2), bx(-.485, .485, -.95, .9, .262, .276, 0xbfeadf, GLOW, 0, no='ud')]
    for y in (-.35, .1, .55):
        o.append(bx(-.49, .49, y - .006, y + .006, .336, .346, PEARL, GLOSS, 0))
    o += [bx(-.3, .3, .93, .945, .78, .86, 0xbfeadf, GLOW, 0, no='b'), posts([((.31, .975, .93), (.31, .975, 1.1), .06, .05)], PEARL, GLOSS, 8), bx(.13, .49, .955, .995, 1.06, 1.34, PEARL, GLOSS, .012, no='', seg=2), bx(.15, .47, .949, .957, 1.08, 1.32, 0x24565a, GLOW, 0, no='b'), many([(.18, .3, .944, .95, 1.25, 1.28, 0xd9824a)] + [(.18 + i * .055, .215 + i * .055, .944, .95, 1.11, 1.11 + h, 0x9fe6da) for i, h in enumerate((.04, .08, .05, .09, .06))], 0, GLOW, no='b')]
    return o + [cush(-.45, .45, -.95, .92, .32, .5, 0xe3e6dc, CLOTH, 0, .08, .004, 4, 4)] + goi(0, .7, .5, .6, .34, 0xe9e6dc, .14) + chan(.9, -.94, .38, .5, .12, 0xa9c0b8, 0, .01)


def hai_tang(c, m, rail, bed_c, blanket, n=4, t=1, slat=.04):
    """Giường tầng: cọc, thang, lan can trên."""
    o = [posts([((sx * .47, sy * .99, 0), (sx * .47, sy * .99, 1.85), .07, .07) for sx in (-1, 1) for sy in (-1, 1)], c, m, n, cap=True)]
    for z in (.3, 1.25):
        o += [bx(s * .47 - .02, s * .47 + .02, -.98, .98, z - .06, z + .06, c, m, 0, no='') for s in (-1, 1)] + [bx(-.47, .47, s * .99 - .02, s * .99 + .02, z - .06, z + .06, c, m, 0, no='') for s in (-1, 1)] + [bx(-.46, .46, -.97, .97, z - .02, z + .01, shade(c, .8), m, 0, no='')]
        o += [cush(-.45, .45, -.95, .95, z, z + .2, bed_c, CLOTH, 0, .06, .004, 4, 4)] + goi(0, .74, z + .2, .58, .32) + chan(.9, -.94, .44, z + .2, .1, blanket, t, .01, seed=int(z * 7))
    o += [many([(-.47, .47, .975, 1.005, .7 + i * .2, .7 + i * .2 + slat) for i in range(2)] + [(-.47, .47, .975, 1.005, 1.6, 1.64), (-.47, .47, -1.005, -.975, 1.6, 1.64)] + [(s * .47 - .012, s * .47 + .012, -.3 if s < 0 else -.98, .98, z, z + slat) for s in (-1, 1) for z in (1.56, 1.7)], rail, m, no='')]
    return o + [posts([((-.5, y, 0), (-.5, y, 1.74), .035, .035) for y in (-.8, -.45)] + [((-.5, -.8, .25 + i * .28), (-.5, -.45, .25 + i * .28), .03, .03) for i in range(5)], rail, m, 5)]


def tang_c():
    return hai_tang(0x7d5b3c, WOOD, 0x8a6643, 0xcdbf98, 0x8f4b3f)


def tang_s():
    return hai_tang(0x3a3b40, METAL, 0x4a4b50, 0xcfc6ae, 0x6f7a68, 6, 1, .02)


def tang_m():
    return hai_tang(LOAK, WOOD, 0xd0b088, 0xd9d4c6, 0x5f7286) + [ball(.26, .5, 1.5, .05, 0xa98258, CLOTH, 7)]


def tang_f():
    return hai_tang(PEARL, GLOSS, ASH, 0xe6e2d6, 0xa9b49c, 7) + [many([(-.4, .4, .966, .98, z, z + .012) for z in (1.2, 1.612)], 0xffe6c2, GLOW, no='')]


# ── tủ áo, rương ──
def ao_c():
    """Tủ hai cánh ván nẹp, mũ và giỏ trên nóc."""
    c = 0x6f7a6c
    o = [bx(-.46, .46, -.24, .26, .08, 1.8, c, WOOD, .006, no='d', g=1), bx(-.5, .5, -.27, .27, 1.79, 1.86, shade(c, 1.12), bev=.02, no='', seg=2), bx(-.48, .48, -.25, .26, 0, .1, shade(c, .85), bev=.008)]
    for s in (-1, 1):
        a, b = sorted((s * .008, s * .43))
        o += [bx(a, b, -.258, -.238, .14, 1.74, shade(c, 1.1), bev=0, no='b', g=1), bx(a + .06, b - .06, -.264, -.256, .2, .88, shade(c, .92), bev=.006, no='b', g=1), bx(a + .06, b - .06, -.264, -.256, .96, 1.68, shade(c, .92), bev=.006, no='b', g=1)]
    o += [many([(-.43, -.38, -.264, -.256, z, z + .1) for z in (.3, 1.5)] + [(.38, .43, -.264, -.256, z, z + .1) for z in (.3, 1.5)], IRON, METAL), spin(.05, -.262, [(.016, .93), (.016, .96)], IRON, 6, METAL, bot=True)]
    return o + [spin(-.2, 0, [(.16, 1.857), (.2, 1.98), (.17, 1.98), (.15, 1.95)], 0xa9854f, 11, STRAW, top=False, ang=50), cush(-.34, -.06, -.14, .14, 1.9, 2.0, LINEN, CLOTH, 0, .08, .03, 3, 3, .01), bx(.1, .38, -.12, .12, 1.857, 1.96, 0x5b4331, bev=.01)]


def ruong():
    """Rương sơn sáu ván, nắp cong, chăn gấp và nến trên nắp."""
    c = 0x4d5f6e
    o = [bx(-.46, .46, -.24, .25, .1, .5, c, WOOD, .006, no=''), bx(-.48, .48, -.26, .26, .0, .12, shade(c, .8), bev=.01), bx(-.48, .48, -.26, .26, .5, .56, shade(c, 1.1), bev=.014, no='', seg=2)]
    o += [many([(x - .025, x + .025, -.246, -.238, .12, .5) for x in (-.33, .33)] + [(-.04, .04, -.264, -.238, .38, .53)], IRON, METAL), many([(-.24, -.06, -.245, -.238, .2, .4, 0xb59a5f), (.06, .24, -.245, -.238, .2, .4, 0xb59a5f)], BUTTER, PAPER)]
    return o + [cush(-.38, .05, -.18, .2, .555, .66, 0x8f4b3f, CLOTH, 1, .04, .01, 4, 3, .008), cush(-.36, .03, -.17, .19, .635, .73, 0xcdbf98, CLOTH, 0, .04, .01, 4, 3, .008, 5)] + book(.26, .02, .56, .2, .26, .04, 0x5b3d2a, 12) + [spin(.26, .02, [(.05, .593), (.05, .605), (.014, .615), (.014, .72)], BRASS, 8, METAL), spin(.26, .02, [(.011, .71), (.011, .82)], LINEN, 6, PLAIN)]


def ao_s():
    """Tủ gương thời Victoria: cánh gương giữa, mái lượn, hộc dưới, hộp mũ."""
    c = 0x5f3a29
    o = [bx(-.47, .47, -.24, .26, .06, 1.84, c, WOOD, .006, no='d', g=1), bx(-.49, .49, -.27, .27, 0, .34, shade(c, 1.08), bev=.01), bx(-.5, .5, -.28, .27, 1.82, 1.9, shade(c, 1.15), bev=.025, no='', seg=2)] + pulls(-.44, .44, -.27, .09, .29, 2, shade(c, 1.2))
    P = [(-.34, 0), (-.2, .06), (-.08, .16), (.08, .16), (.2, .06), (.34, 0)]
    o += [tag(mesh([(x, y, 1.89 + z) for y in (-.26, -.22) for x, z in P], [tuple(range(6)), tuple(reversed(range(6, 12)))] + [(i, 6 + i, 6 + (i + 1) % 6, (i + 1) % 6) for i in range(6)], shade(c, 1.15), angle=40, shade=S), WOOD, 0)]
    o += [bx(-.2, .2, -.262, -.238, .38, 1.76, shade(c, 1.15), bev=.006, no='b', g=1), bx(-.16, .16, -.266, -.26, .43, 1.71, 0xa9bcc2, GLOSS, 0, no='b')] + [bx(s * .32 - .09, s * .32 + .09, -.258, -.238, .42, 1.72, shade(c, .92), bev=.008, no='b', g=1) for s in (-1, 1)] + [spin(.18, -.268, [(.014, 1.0), (.014, 1.03)], BRASS, 6, METAL, bot=True)]
    return o + [spin(.22, .06, [(.16, 1.897), (.16, 2.05), (.17, 2.05), (.17, 2.1)], 0x8a9a94, 13, PAPER)]


def ao_d():
    """Tủ 1930 bo góc, vân gỗ đối xứng, tay nắm nhựa."""
    c = 0x7d4f33
    o = [bx(-.47, .47, -.25, .26, .08, 1.82, c, WOOD, .04, no='', g=1, seg=2), bx(-.43, .43, -.22, .24, 0, .1, INK, PLAIN, 0)]
    for s in (-1, 1):
        a, b = sorted((s * .006, s * .42))
        o += [bx(a, b, -.266, -.245, .14, 1.76, shade(c, 1.15), bev=.01, no='b', g=1), bx(s * .05 - .014, s * .05 + .014, -.3, -.262, .85, 1.1, 0xd9c9a0, GLOSS, .01, no='b')]
    return o + [many([(-.42, .42, -.27, -.264, z, z + .014) for z in (1.5, 1.54, 1.58)], 0xcaa06a, WOOD), bx(-.34, .02, -.16, .16, 1.815, 2.0, 0x8a5b42, LEATHER, .02, no='d'), many([(-.27, -.24, -.165, -.158, 1.82, 1.99), (-.08, -.05, -.165, -.158, 1.82, 1.99)], 0x5b3d2a, LEATHER), spin(.24, 0, [(.13, 1.817), (.135, 1.83), (.08, 1.835), (.075, 1.92), (.05, 1.94)], 0x6f6a5c, 12, CLOTH, ang=50)]


def ao_m():
    """Tủ cửa lùa trắng và gỗ, một cánh gương, hộp vải trên nóc."""
    c = 0xe0ddd4
    o = [bx(-.47, .47, -.24, .27, .05, 2.0, c, GLOSS, .004, no='', g=1), bx(-.44, .44, -.2, .25, 0, .06, INK, PLAIN, 0), bx(-.465, .02, -.265, -.238, .08, 1.97, 0xe9e7e0, GLOSS, .004, no='b', g=1), bx(-.02, .465, -.285, -.262, .08, 1.97, LOAK, WOOD, .004, no='', g=1), bx(.04, .4, -.289, -.284, .14, 1.91, 0xb3c2c6, GLOSS, 0, no='b'), many([(-.44, -.42, -.285, -.26, .9, 1.2), (.0, .018, -.305, -.28, .9, 1.2)], DGREY, METAL)]
    return o + [bx(-.42, -.06, -.18, .2, 1.997, 2.2, 0x9aa39a, CLOTH, .015), bx(.02, .36, -.18, .2, 1.997, 2.17, 0xb9ab92, STRAW, .015)]


def ao_f():
    o = [bx(-.47, .47, -.25, .26, .08, 1.95, PEARL, GLOSS, .06, no='', seg=2, g=1), bx(-.4, .4, -.2, .22, 0, .1, 0xb9b6ac, STONE, 0, no='du')] + [many([(-.42 + i * .06, -.38 + i * .06, -.266, -.245, .2, 1.84) for i in range(7)], ASH, g=1), bx(.04, .42, -.262, -.246, .2, 1.84, 0xb9cac6, GLOSS, .012, no='b'), bx(-.012, .012, -.262, -.246, .3, 1.7, 0xbfeadf, GLOW, 0, no='b')]
    return o + plant(.2, 0, 1.945, .26, .2, GREEN, 9, 8, 0xc9a07c, .11, .08) + [spin(-.22, 0, [(.12, 1.947), (.14, 2.0), (.13, 2.08)], 0xd0b48c, 12, STRAW)]


# ── kệ nhà ở, kệ văn phòng: 1,14 x 0,32 ──
def khung(c, h, zs, d=.15, w=.55, back=True, m=WOOD, th=.03, top=True):
    """Khung kệ: hai hông, lưng, các tầng."""
    o = [bx(min(s * w, s * (w - th)), max(s * w, s * (w - th)), -d, d, 0, h, c, m, 0, no='d', g=1) for s in (-1, 1)] + [bx(-w + th, w - th, -d + .005, d, z - .024, z, shade(c, 1.1), m, 0, no='') for z in zs]
    if back:
        o.append(bx(-w + th, w - th, d - .015, d, 0, h, shade(c, .74), m, 0, no='d', g=1))
    return o + ([bx(-w - .02, w + .02, -d - .01, d, h - .01, h + .025, shade(c, 1.15), m, .007, no='')] if top else [])


def tu_c():
    """Kệ thuộc địa: đĩa thiếc dựng, sách da, hũ, đèn dầu, ngăn dưới có cửa."""
    c, k = 0x7d5b3c, random.Random(1)
    o = khung(c, 1.68, (.06, .66, 1.0, 1.34)) + doors(-.52, .52, -.145, .058, .638, 2, shade(c, 1.1), IRON)
    for i in range(4):
        d = spin(0, 0, [(.06, 0), (.11, .014), (.07, .007)], PEW if i != 2 else 0x8fa0ad, 11, METAL if i != 2 else GLOSS, ang=60)
        d.location, d.rotation_euler = (-.38 + i * .255, .106, 1.102), (math.radians(80), 0, 0)
        o.append(d)
    o += [books(-.5, .1, -.1, .1, .657, .28, 4, pal=(0x5b3d2a, 0x6a4636, 0x3f3a30, 0x7a4f38, 0x8a7a58), gap=.12), spin(.3, 0, [(.08, .657), (.1, .74), (.09, .85), (.06, .9)], 0xa89a82, 10, GLOSS, ang=50), spin(.45, .02, [(.045, .657), (.05, .76), (.035, .78)], 0x8a5b42, 8, GLOSS)]
    o += [spin(-.4 + i * .17, .0, [(.05, 1.337), (.06, 1.38), (.055, 1.47 + .03 * (i % 2)), (.035, 1.5 + .03 * (i % 2))], (0x9a6a4c, 0xa89a82, 0xc9bda2)[i % 3], 9, GLOSS, ang=50) for i in range(4)] + [bx(.26, .5, -.1, .1, 1.337, 1.47, 0x8a6a48, bev=.008)]
    return o + [spin(-.36, 0, [(.12, 1.702), (.15, 1.8), (.13, 1.8)], 0xa9854f, 11, STRAW), spin(.3, 0, [(.05, 1.702), (.07, 1.76), (.04, 1.84), (.05, 1.87)], PEW, 9, METAL, ang=50)]


def tu_s():
    """Tủ sách kính kiểu luật sư: bốn tầng cánh kính, tượng bán thân, cây dương xỉ."""
    c = 0x6a4028
    o = khung(c, 1.6, (.12, .5, .87, 1.24), .155) + [bx(-.57, .57, -.165, .155, 0, .1, shade(c, .85), bev=.008)]
    for j, z in enumerate((.12, .5, .87, 1.24)):
        o += [books(-.5, .5, -.1, .12, z - .003, .3, j + 11, pal=(0x6b3540, 0x3f5a4c, 0x5b3d2a, 0x3f5168, 0x8a7a4a), gap=.04), many([(-.52, .52, -.16, -.14, z - .025, z + .012), (-.52, .52, -.16, -.14, z + .315, z + .345)], shade(c, 1.2)), bx(-.03, .03, -.172, -.156, z + .315, z + .34, BRASS, METAL, 0, no='b')]
    o += [spin(.34, 0, [(.07, 1.622), (.07, 1.65), (.03, 1.66), (.05, 1.7), (.085, 1.74), (.04, 1.78)], 0xd6d0bf, 10, STONE, ang=50), ball(.34, -.005, 1.83, .05, 0xd6d0bf, STONE, 8, 1.2)]
    return o + plant(-.3, 0, 1.622, .22, .24, 0x66804f, 6, 11, 0x8a5b42, .1, .08) + [many([(-.02, .14, -.08, .08, 1.622, 1.65, 0x6b3540), (-.01, .13, -.07, .075, 1.65, 1.68, 0x3f5168)], 0, PAPER)]


def tu_d():
    """Kệ 1930 thấp bậc thang: đài radio vòm, sách, khung ảnh, đồng hồ."""
    c = 0x74492f
    o = khung(c, 1.02, (.08, .4, .7), .155) + [books(-.52, .2, -.1, .12, .077, .28, 5), books(-.3, .52, -.1, .12, .397, .26, 8), bx(.22, .5, -.11, .11, .077, .3, 0x8a5b42, LEATHER, .015), books(-.52, -.02, -.1, .12, .697, .25, 21)]
    o += [bx(-.48, -.34, -.1, .08, .397, .56, 0xb9986a, PAPER, .004), spin(.16, 0, [(.05, .697), (.07, .76), (.04, .86), (.05, .89)], 0x5c8585, 10, GLOSS, ang=60), bx(.3, .48, -.02, .0, .7, .9, 0xb0904f, METAL, .004, no='d', rot=(-10, 0, 0))]
    P = [(-.19, 0), (-.19, .2), (-.15, .31), (-.07, .38), (.07, .38), (.15, .31), (.19, .2), (.19, 0)]
    o += [tag(mesh([(-.18 + x, y, 1.042 + z) for y in (-.11, .1) for x, z in P], [tuple(range(8)), tuple(reversed(range(8, 16)))] + [(i, 8 + i, 8 + (i + 1) % 8, (i + 1) % 8) for i in range(8)], 0x8a5836, bevel=.006, angle=35, shade=S), WOOD, 1), bx(-.3, -.06, -.117, -.108, 1.2, 1.36, 0xb59c6c, CLOTH, .003, no='b'), bx(-.27, -.09, -.117, -.108, 1.1, 1.16, 0xffd9a0, GLOW, .004, no='b')] + [spin(-.18 + s * .12, -.118, [(.014, 1.12), (.014, 1.14)], INK, 6, GLOSS, bot=True) for s in (-1, 1)]
    return o + [bx(.16, .4, -.02, .0, 1.04, 1.3, 0xb0904f, METAL, .006, no='d', rot=(-9, 0, 0)), bx(.18, .38, -.026, -.018, 1.06, 1.27, 0xc9bda2, PAPER, 0, no='b', rot=(-9, 0, 0))] + plant(.45, .02, 1.042, .15, .12, 0x66804f, 4, 7, 0x8a5b42, .08, .06)


def tu_m():
    """Kệ ti vi: tủ thấp, màn hình lớn, loa, sách, cây."""
    o = [bx(-.56, .56, -.155, .155, .14, .5, MWAL, bev=.008, no=''), posts([((sx * .46, sy * .1, .15), (sx * .5, sy * .12, 0), .045, .028) for sx in (-1, 1) for sy in (-1, 1)], shade(MWAL, .8), n=6), many([(-.535 + i * .36, -.185 + i * .36, -.165, -.15, .17, .47, (shade(MWAL, 1.2), 0xd6d1c4, shade(MWAL, 1.2))[i]) for i in range(3)], MWAL, no='b'), many([(-.5 + i * .05, -.485 + i * .05, -.17, -.163, .18, .46) for i in range(6)], shade(MWAL, 1.35), g=1)]
    o += [bx(-.52, .4, -.01, .025, .58, 1.14, INK, GLOSS, .006, no=''), bx(-.505, .385, -.0125, -.0095, .6, 1.125, 0x2f4552, SCREEN, 0, no='b', g=0), posts([((-.3, .01, .495), (-.26, .01, .6), .03, .03), ((.18, .01, .495), (.14, .01, .6), .03, .03)], INK, METAL), bx(-.38, .26, -.1, -.03, .497, .55, 0x3a3d42, CLOTH, .012)]
    return o + plant(.48, .02, .497, .34, .2, GREEN, 7, 8, WHITE, .12, .07) + book(.45, -.1, .5, .14, .1, .03, 0xad6c4c, 5)[:2]


def tu_n():
    """Kệ mở khung thép đen, ván sồi: sách nhiều màu, giỏ mây, cây rủ, khung ảnh."""
    o = [posts([((sx * .54, sy * .14, 0), (sx * .54, sy * .14, 1.75), .024, .024) for sx in (-1, 1) for sy in (-1, 1)] + [((s * .54, -.14, z), (s * .54, .14, z), .02, .02) for s in (-1, 1) for z in (.07, .5, .92, 1.34, 1.74)], INK, METAL)] + [bx(-.55, .55, -.15, .15, z - .03, z, LOAK, bev=.004, no='') for z in (.1, .53, .95, 1.37, 1.76)]
    o += [bx(-.5, -.14, -.12, .12, .097, .36, 0xb59c6c, STRAW, .02), bx(-.1, .24, -.12, .12, .097, .34, 0xb59c6c, STRAW, .02), books(.28, .52, -.1, .12, .097, .3, 3), books(-.5, .12, -.1, .12, .527, .3, 14), spin(.34, 0, [(.06, .527), (.1, .62), (.05, .76), (.06, .8)], 0x8fa3ab, 11, GLOSS, ang=60), books(-.16, .52, -.1, .12, .947, .28, 25)]
    o += plant(-.34, 0, .947, .16, .17, GREEN, 5, 9, WHITE, .11, .075) + [bx(-.48, -.2, -.02, .0, 1.367, 1.63, INK, PLAIN, .005, no='d', rot=(-9, 0, 0)), bx(-.46, -.22, -.026, -.018, 1.385, 1.61, 0xd9c9a8, PAPER, 0, no='b', rot=(-9, 0, 0)), books(.0, .34, -.1, .12, 1.367, .25, 30), spin(.44, 0, [(.05, 1.367), (.05, 1.5)], 0xb0895a, 9, GLOSS)]
    return o + plant(.3, 0, 1.757, .1, .24, GREEN, 8, 10, 0x8fa3ab, .1, .08) + [bx(-.45, -.1, -.1, .12, 1.757, 1.88, 0xc2b8a6, CLOTH, .012)]


def tu_f():
    """Tủ TV: hộc ngọc trai thấp mặt gỗ, màn hình mỏng trên chân giữa đang chiếu phong cảnh, cây, gốm, sách."""
    o = [bx(-.56, .56, -.15, .15, .05, .44, PEARL, GLOSS, .03, no='', seg=2), bx(-.5, .5, -.11, .13, 0, .07, DGREY, PLAIN, 0, no='du'), bx(-.57, .57, -.16, .155, .43, .47, ASH, WOOD, .012, no='', seg=2), bx(-.5, .5, -.156, -.148, .235, .245, 0x9fe6da, GLOW, 0, no='b')]
    o += [bx(-.14, .14, -.02, .09, .466, .482, PEARL, GLOSS, .005), posts([((0, .045, .47), (0, .045, .62), .035, .03)], PEARL, GLOSS, 8), bx(-.5, .5, .03, .052, .6, 1.2, PEARL, GLOSS, .008, no='', seg=2), bx(-.485, .485, .0265, .0315, .615, 1.185, 0x8fbfd0, GLOW, 0, no='b')]
    o += [many([(-.485, .485, .0245, .0275, .615, .74, 0x3f6f4c), (-.485, .1, .0235, .026, .74, .8, 0x5a8a62), (-.02, .485, .0235, .026, .72, .78, 0x4f7f6a), (-.485, .485, .0228, .025, .615, .66, 0x8a9a52)], 0, GLOW, no='b'), posts([((.22, .0245, .99), (.22, .028, .99), .15, .15)], 0xf6d9a0, GLOW, 14, cap=True)]
    return o + plant(.47, -.03, .467, .3, .17, GREEN, 3, 9, 0xc9a07c, .11, .075) + [spin(-.46, 0, [(.045, .468), (.075, .54), (.04, .63), (.045, .65)], 0xb98a68, 11, GLOSS, ang=60), books(-.37, -.2, -.1, .0, .467, .17, 9, pal=(0xa9b49c, 0xc9b394, 0x8fa3ab, 0xdcd8cb), gap=0)]


# ── tủ đầu giường bệnh ──
def thuoc_c():
    c = 0x7d5b3c
    return [bx(-.26, .26, -.21, .21, .66, .7, c, bev=.006, no=''), posts([((sx * .21, sy * .16, 0), (sx * .21, sy * .16, .67), .05, .05) for sx in (-1, 1) for sy in (-1, 1)], shade(c, .88)), bx(-.22, .22, -.17, .17, .2, .225, c, bev=0, no=''), spin(-.1, .02, [(.07, .697), (.12, .76), (.11, .76)], 0xc9bda2, 11, GLOSS, top=False, ang=60), spin(-.1, .02, [(.1, .74), (.05, .742)], 0x8fa9ae, 10, GLASS), spin(.13, .08, [(.05, .697), (.065, .78), (.04, .84), (.05, .87)], PEW, 9, METAL, ang=50), cush(-.16, .16, -.13, .13, .222, .32, LINEN, CLOTH, 0, .04, .01, 3, 3), bottle(.12, -.1, .7, .025, .14, 0x3c5a44), bottle(.19, -.06, .7, .022, .11, 0x7a4a26)]


def thuoc_s():
    W = 0xd6d3c6
    return [bx(-.25, .25, -.2, .2, .1, .74, W, GLOSS, .01, no=''), posts([((sx * .2, sy * .15, .11), (sx * .2, sy * .15, 0), .035, .03) for sx in (-1, 1) for sy in (-1, 1)], W, GLOSS, 6)] + pulls(-.23, .23, -.2, .56, .71, 1, shade(W, 1.05), STEEL, GLOSS) + doors(-.23, .23, -.2, .14, .53, 1, shade(W, 1.05), STEEL, GLOSS) + [bottle(-.14, .05, .74, .035, .2, 0x7a4a26), bottle(-.04, .1, .74, .03, .16, 0x4f6f8a), bx(.0, .2, -.14, .04, .737, .75, STEEL, METAL, .004), spin(.06, -.05, [(.03, .747), (.034, .83)], 0xc9ddd6, 8, GLASS), cush(.11, .19, -.12, .02, .747, .77, WHITE, CLOTH, 0, .02, .004, 3, 3)]


def thuoc_m():
    c = 0xdcdcd5
    return [bx(-.25, .25, -.2, .2, .08, .76, c, GLOSS, .015, no=''), bx(-.26, .26, -.215, .21, .75, .785, LOAK, WOOD, .008, no='')] + [spin(sx * .19, sy * .14, [(.02, 0), (.03, .03), (.02, .09)], INK, 6, PLAIN) for sx in (-1, 1) for sy in (-1, 1)] + pulls(-.235, .235, -.2, .54, .72, 1, 0x9fbab8, STEEL, GLOSS) + pulls(-.235, .235, -.2, .12, .5, 1, 0xe6e6e0, STEEL, GLOSS) + plant(-.12, .06, .782, .2, .12, 0x7f9a5c, 3, 6, 0x8fb0b4, .1, .045) + mug(.1, .08, .785, .034, .1, 0xc9ddd6, GLASS, 8, 0xbfd8dc) + [bx(.04, .2, -.16, -.06, .782, .8, 0xd9d2c0, PAPER, 0), ball(-.03, -.1, .82, .04, 0xc98a3a, GLOSS, 7)]


def thuoc_f():
    return [bx(-.25, .25, -.2, .2, .06, .74, PEARL, GLOSS, .05, no='', seg=2), bx(-.19, .19, -.15, .15, 0, .08, 0xb9b6ac, STONE, 0, no='du'), bx(-.22, .22, -.206, -.196, .5, .512, 0xbfeadf, GLOW, 0, no='b'), bx(-.24, .24, -.19, .19, .735, .76, ASH, WOOD, .008, no='')] + plant(-.1, .04, .757, .22, .14, GREEN, 4, 7, 0xc9a07c, .09, .065) + [spin(.12, -.02, [(.03, .757), (.036, .84)], 0x9fd8d0, 9, GLASS)]


# ── đèn ──
def soi():
    """Xa quay sợi: bánh lớn, guồng, len trên cọc. Nhà thuộc địa nào cũng có."""
    c = 0x7d5b3c
    o = [posts([((-.2, -.06, .36), (-.24, -.12, 0), .04, .034), ((-.2, .06, .36), (-.24, .12, 0), .04, .034), ((.22, 0, .46), (.26, 0, 0), .04, .034)], shade(c, .9), n=6), tag(mesh([(-.27, -.05, .32), (.27, -.05, .44), (.27, .05, .44), (-.27, .05, .32), (-.27, -.05, .37), (.27, -.05, .49), (.27, .05, .49), (-.27, .05, .37)], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], c, bevel=.006, angle=30, shade=S), WOOD, 0)]
    o += [posts([((-.1, s * .05, .38), (-.08, s * .05, .76), .028, .024) for s in (-1, 1)], c, n=6)] + wheel(-.08, 0, .74, .24, .025, c, WOOD, 16, 8, .022, 'y', .032)
    return o + [posts([((.2, -.05, .46), (.2, -.05, .7), .024, .02), ((.2, .05, .46), (.2, .05, .7), .024, .02), ((.2, -.07, .66), (.2, .07, .66), .05, .05)], shade(c, 1.15), n=6, cap=True), posts([((.24, .0, .48), (.25, 0, 1.0), .022, .016)], c, n=5), spin(.25, 0, [(.025, .84), (.07, .92), (.06, 1.04), (.015, 1.14)], 0xded4bb, 8, CLOTH, bot=True, ang=70), tag(sweep([(-.08, .0, .975), (.2, 0, .69)], .003, 0xc9bda2, 3), STRAW), tag(sweep([(-.06, .0, .505), (.2, 0, .64)], .003, 0xc9bda2, 3), STRAW)]


def den_c():
    """Cọc nến ba nhánh bằng sắt."""
    o = [posts([((0, 0, .04), (0, 0, 1.35), .026, .02)], IRON, METAL, 6)] + [tag(sweep([(0, 0, .12), (.1 * math.cos(a), .1 * math.sin(a), .12), (.19 * math.cos(a), .19 * math.sin(a), 0)], .012, IRON, 4), METAL) for a in (.5, 2.6, 4.7)] + [posts([((-.16, 0, 1.2), (.16, 0, 1.2), .018, .018)], IRON, METAL)]
    for x in (-.16, .16):
        o += [spin(x, 0, [(.02, 1.19), (.05, 1.21), (.05, 1.22)], IRON, 8, METAL), spin(x, 0, [(.013, 1.215), (.013, 1.36)], LINEN, 6, PLAIN), spin(x, 0, [(.005, 1.355), (.013, 1.375), (.001, 1.42)], 0xffc46a, 5, GLOW)]
    return o


def den_s():
    """Đèn dầu chao vải tua trên bàn nhỏ chân đế."""
    c = 0x5f3a29
    return [spin(0, 0, [(.2, .62), (.22, .63), (.22, .65), (.205, .66)], c, 14, WOOD, bot=True), spin(0, 0, [(.05, .1), (.03, .3), (.045, .5), (.03, .63)], c, 8, WOOD, top=False, ang=50)] + [tag(sweep([(.02 * math.cos(a), .02 * math.sin(a), .2), (.12 * math.cos(a), .12 * math.sin(a), .12), (.2 * math.cos(a), .2 * math.sin(a), .015)], .018, c, 5), WOOD) for a in (.5, 2.6, 4.7)] + [spin(0, 0, [(.07, .657), (.06, .68), (.02, .7), (.06, .76), (.07, .82), (.03, .88), (.03, .94)], BRASS, 10, METAL, ang=50), spin(0, 0, [(.17, .93), (.15, 1.05), (.08, 1.16), (.05, 1.18)], 0xe6c08a, 12, GLOW, ang=60), spin(0, 0, [(.172, .9), (.172, .935)], 0x8a4b45, 12, CLOTH, top=False), posts([((-.168, 0, .935), (.168, 0, .935), .01, .01)], BRASS, METAL)]


def den_d():
    """Đèn cây 1930: chân đồng, chao vải chuông."""
    return [spin(0, 0, [(.15, 0), (.14, .025), (.05, .045), (.018, .07), (.016, .7), (.03, .73), (.016, .76), (.014, 1.38)], BRASS, 10, METAL, ang=50), spin(0, 0, [(.22, 1.28), (.19, 1.4), (.11, 1.56), (.1, 1.58)], 0xefcf9a, 14, GLOW, ang=60), spin(0, 0, [(.223, 1.268), (.221, 1.29)], 0x9a7b4a, 14, CLOTH, top=False), spin(0, 0, [(.105, 1.57), (.1, 1.59)], 0x9a7b4a, 12, CLOTH), posts([((-.2, 0, 1.36), (.2, 0, 1.36), .01, .01)], BRASS, METAL)]


def den_m():
    """Đèn ba chân gỗ, chao trống vải."""
    return [posts([((.03 * math.cos(a), .03 * math.sin(a), 1.25), (.22 * math.cos(a), .22 * math.sin(a), 0), .028, .026) for a in (.5, 2.6, 4.7)], LOAK, n=6), spin(0, 0, [(.045, 1.2), (.045, 1.26), (.012, 1.27), (.012, 1.36)], DGREY, 8, METAL, bot=True), spin(0, 0, [(.2, 1.3), (.18, 1.56)], 0xf3dcb0, 16, GLOW), spin(0, 0, [(.202, 1.295), (.201, 1.312)], 0xd9d1bf, 16, CLOTH, top=False), posts([((-.198, 0, 1.33), (.198, 0, 1.33), .01, .01)], DGREY, METAL)]


def den_f():
    """Đèn cung gỗ uốn, cầu sáng mờ."""
    return [spin(0, 0, [(.16, 0), (.15, .02), (.03, .04)], PEARL, 14, GLOSS, ang=60), tag(sweep(_kit.curve([(0, 0, .02), (-.12, 0, .6), (-.08, 0, 1.25), (.06, 0, 1.5), (.13, 0, 1.44)], 2), .014, ASH, 6), WOOD), ball(.13, 0, 1.33, .12, 0xfff0d2, GLOW, 12)]


def build():
    K = {k: v for k, v in globals().items() if k.split('_')[0] in ('doi', 'don', 'benh', 'tang', 'ao', 'tu', 'thuoc', 'den') and '_' in k or k in ('vong', 'ruong', 'soi')}
    return {k: done(*K[k]()) for k in sorted(K) if callable(K[k])}
