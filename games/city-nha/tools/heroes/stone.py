"""Bồn Nước Lâu Đài và Ga Trung Tâm: đá của thời hơi nước và thời điện. Mặt trước -Y."""
import math
from _sky import arched, beams, box, lathe, mesh, name, spandrel, spin

LIME, LIME2, LIME3, SLATE, PANE, DARK = 0xe6dbc2, 0xd2c5a8, 0xf0e8d5, 0x6a6e70, 0x2c3b47, 0x453c33
STONE, STONE2, STONE3, COPPER, COPPER2, GOLD, IRON = 0xe0d3b8, 0xcfc1a3, 0xeee5d0, 0x74b5a0, 0x5c9a88, 0xe2b04a, 0x3a4046
ON = {'nen': ['ground'], 'de': ['nen'], 'than': ['de'], 'vuong': ['than'], 'choi': ['vuong'], 'non': ['choi'],
      'bac0': ['ground'], 'bac1': ['bac0'], 'bac2': ['bac1'], 'khoi': ['bac2'], 'go_a': ['khoi'], 'go': ['go_a'], 'go_b': ['go'], 'mai': ['go_b'], 'thap_dh': ['mai'], 'go_dh': ['thap_dh'], 'chop_dh': ['go_dh'], 'dh_lon': ['go']}


def crown(o, w, z, x=0.0, y=0.0, h=0.9, t=0.45, n=5, color=LIME3):
    """lan can răng cưa quanh nền vuông rộng w"""
    s = w / (2 * n - 1)
    for k in range(4):
        for i in range(n):
            q = box((s, t, h), (-w / 2 + s * (2 * i + 0.5), -w / 2 + t / 2, z + 0.3 + h / 2), color)
            o.append(spin(q, k * math.pi / 2, (x, y, 0)))
        o.append(spin(box((w, t, 0.4), (0, -w / 2 + t / 2, z + 0.2), color), k * math.pi / 2, (x, y, 0)))


def slit(o, pane, w, h, r, z, a, x=0.0, y=0.0):
    for q, l in ((arched(w + 0.4, h + 0.3, 0, -r - 0.1, z - 0.12, LIME3, n=4), o), (arched(w, h, 0, -r - 0.16, z, PANE, n=4), pane)):
        l.append(spin(q, a, (x, y, 0)))


def tank():
    o, pane, glow = [], [], []
    o += [name(box((7.9, 7.9, 0.8), (0, 0, 0.4), LIME2), 'nen'), name(box((7.0, 7.0, 6.4), (0, 0, 3.4), LIME, shade=(0.88, 1.04)), 'de'), box((7.5, 7.5, 0.4), (0, 0, 6.5), LIME3)]
    crown(o, 7.5, 6.6, n=5)
    for a in (-1, 1):
        for b in (-1, 1):
            o += [lathe([(0.75, 0), (0.75, 7), (0.98, 7.5), (0.98, 8.6)], 8, LIME3, at=(a * 3.05, b * 3.05, 0), angle=30, phase=0.5), lathe([(0.9, 8.6), (0.05, 10.4)], 8, SLATE, at=(a * 3.05, b * 3.05, 0), angle=30, phase=0.5)]
    for k in range(4):
        for x in (-1.75, 1.75):
            slit_ = [arched(0.95, 2.9, x, -3.62, 2.2, LIME3, n=4), arched(0.6, 2.55, x, -3.7, 2.35, PANE, n=4)]
            o.append(spin(slit_[0], k * math.pi / 2)); pane.append(spin(slit_[1], k * math.pi / 2))
    o += [arched(1.9, 3.1, 0, -3.75, 0, LIME3, n=6, d=0.3), arched(1.3, 2.6, 0, -3.85, 0, 0x6b3a24, n=6, d=0.12)]
    glow.append(box((0.3, 0.3, 0.45), (1.15, -3.95, 2.5), 0xffd08a, shade=(1, 1)))
    o.append(name(lathe([(2.7, 6.4), (2.7, 9), (2.45, 9.4), (2.3, 18), (2.5, 18.2), (2.5, 18.7), (2.25, 18.9), (2.12, 29.2), (2.5, 30), (3.05, 31.2), (3.05, 32.2)], 8, lambda i, c: LIME3 if 18 < c[2] < 18.8 else LIME, angle=25, phase=0.5, shade=(0.9, 1.05)), 'than'))
    for k in range(8):  # gân góc
        a = 2 * math.pi * (k + 0.5) / 8
        o.append(beams([((2.62 * math.cos(a), 2.62 * math.sin(a), 9), (2.2 * math.cos(a), 2.2 * math.sin(a), 29.4))], 0.34, LIME3))
        o.append(spin(box((1.15, 0.45, 1.0), (0, -2.75, 32.7), LIME3), k * math.pi / 4))
        o.append(spin(box((0.4, 0.75, 1.1), (0, -2.55, 30.6), LIME3), (k + 0.5) * math.pi / 4))
    for k in range(4):
        for z, r in ((11.5, 2.32), (15, 2.24), (21, 2.12), (25.4, 2.04)):
            slit(o, pane, 0.5, 1.8, r, z, k * math.pi / 2)
    o.append(name(lathe([(3.0, 32.1), (3.0, 32.3), (1.5, 32.4)], 8, LIME2, angle=30, phase=0.5), 'vuong'))
    o += [name(lathe([(1.5, 32.2), (1.4, 35), (1.7, 35.2), (1.7, 35.5)], 8, LIME, angle=30, phase=0.5), 'choi'), name(lathe([(1.62, 35.5), (0.06, 38)], 8, COPPER, angle=30, phase=0.5), 'non')]
    for k in range(4):
        slit(o, glow, 0.5, 1.5, 1.32, 33, k * math.pi / 2)
    return o, pane, glow


def clock(o, glow, r, x, y, z, yaw, d=0.1):
    for rr, dd, c, l in ((r * 1.18, d, GOLD, o), (r, d + 0.06, 0xfff0cf, glow)):
        q = lathe([(rr, 0), (rr, dd)], 24, c, shade=(1, 1))
        q.rotation_euler, q.location = (math.pi / 2, 0, yaw), (x, y, z)
        l.append(q)
    e = -d - 0.09
    q = beams([((0, e, 0), (0, e, r * 0.8)), ((0, e, 0), (r * 0.5, e, r * 0.22))] + [((r * 0.8 * math.sin(a), e, r * 0.8 * math.cos(a)), (r * 0.93 * math.sin(a), e, r * 0.93 * math.cos(a))) for a in [math.pi * k / 6 for k in range(12)]], r * 0.07, IRON)
    q.rotation_euler, q.location = (0, 0, yaw), (x, y, z)
    o.append(q)


def bigarch(o, pane, w, h, x, y, yaw, z0=1.0, bars=5):
    """cửa vòm lớn: khung đá, kính chia ô, cửa đi ở chân"""
    r = w / 2
    out = [spandrel(-r - 0.9, r + 0.9, h - r - 0.0, h + 0.95, -0.45, -0.1, STONE3, n=8), box((0.9, 0.5, h - r - z0), (-r - 0.45, -0.25, (h - r + z0) / 2), STONE3), box((0.9, 0.5, h - r - z0), (r + 0.45, -0.25, (h - r + z0) / 2), STONE3), box((1.1, 0.7, 1.3), (0, -0.5, h + 0.35), STONE3)]
    arc = lambda q, k: [((r - q) * math.cos(math.pi * i / k), -0.16, h - r + (r - q) * math.sin(math.pi * i / k)) for i in range(k + 1)]
    seg = [((-r + w * i / bars, -0.16, z0), (-r + w * i / bars, -0.16, h - r + math.sqrt(max(0, r * r - (-r + w * i / bars) ** 2)))) for i in range(1, bars)] + [((-r, -0.16, zz), (r, -0.16, zz)) for zz in (z0 + 3.2, z0 + 5.6, h - r)]
    A = arc(r * 0.45, 8)
    seg += list(zip(A, A[1:]))
    out.append(beams(seg, 0.2, IRON))
    g = arched(w, h - z0, 0, -0.06, z0, PANE, n=12, d=0.05)
    for q in out:
        o.append(spin(q, yaw, (x, y, 0)))
    pane.append(spin(g, yaw, (x, y, 0)))


def station():
    o, pane, glow = [], [], []
    W, D, Y, H = 50.0, 25.0, 1.2, 15.0   # Y: tâm khối lùi sau, chừa bậc thềm
    f = Y - D / 2
    for i in range(3):
        o.append(name(box((W + 1.6 - i * 0.5, D + 3.2 - i * 1.0, 0.34), (0, Y - 0.6 + i * 0.1, 0.17 + 0.33 * i), STONE2), f'bac{i}'))
    o += [name(box((W, D, H - 1), (0, Y, (H + 1) / 2), STONE, shade=(0.88, 1.03)), 'khoi'), box((W + 0.5, D + 0.5, 1.6), (0, Y, 1.7), STONE2)]
    for x in (-15.2, 0, 15.2):
        bigarch(o, pane, 9.2, 12.4, x, f, 0)
        for k in (-2.3, 0, 2.3):  # cửa ra vào dưới chân vòm
            o += [box((1.9, 0.35, 2.7), (x + k, f - 0.25, 2.35), 0x5a4632), box((0.06, 0.1, 2.3), (x + k, f - 0.46, 2.2), GOLD)]
            pane += [box((0.72, 0.1, 1.9), (x + k + s * 0.43, f - 0.42, 2.45), PANE) for s in (-1, 1)]
        o.append(box((9, 2.4, 0.3), (x, f - 1.2, 4.15), COPPER2))
        o.append(beams([((x + s * 4, f - 2.2, 4.25), (x + s * 4, f - 0.2, 7)) for s in (-1, 1)], 0.09, IRON))
        glow.append(box((8.4, 0.08, 0.16), (x, f - 2.42, 4.15), 0xffcf8a, shade=(1, 1)))
    for x in (-23.4, -21.6, -8.5, -6.7, 6.7, 8.5, 21.6, 23.4):  # cột đôi giữa các vòm
        o += [lathe([(0.78, 0), (0.78, 0.6), (0.6, 0.9), (0.6, 4), (0.5, 9.4), (0.78, 10), (0.78, 10.4)], 12, STONE3, at=(x, f - 0.75, 2.2), angle=35), box((1.6, 1.3, 1.3), (x, f - 0.7, 1.75), STONE2)]
    o += [box((W + 0.6, 1.9, 1.5), (0, f - 0.6, 13.4), STONE3), box((W + 1.6, D + 2.4, 0.6), (0, Y, 14.4), STONE3), name(box((W + 1.0, D + 1.4, 0.45), (0, Y, 14.9), STONE2), 'go_a')]
    for i in range(41):  # răng cưa dưới gờ
        o.append(box((0.55, 0.5, 0.45), (-24.8 + 1.24 * i, f - 1.35, 13.95), STONE3))
    o.append(name(box((W - 0.4, D - 0.4, 2.2), (0, Y, 16), STONE, shade=(0.95, 1.03)), 'go'))
    o.append(name(box((W + 0.2, D + 0.2, 0.4), (0, Y, 17.1), STONE3), 'go_b'))
    for s in (1, -1):
        for i in range(3):
            bigarch(o, pane, 5.2, 10.4, s * W / 2, Y - 8 + 8 * i, s * math.pi / 2, z0=3.2, bars=4)
    for i in range(5):
        bigarch(o, pane, 5.6, 10.4, -20 + 10 * i, Y + D / 2, math.pi, z0=3.2, bars=4)
    # nhóm đồng hồ giữa mặt tiền
    o += [name(box((9, 1.6, 3.6), (0, f + 0.3, 18.4), STONE3), 'dh_lon'), box((10.2, 2, 0.5), (0, f + 0.2, 20.2), STONE3)]
    for s in (-1, 1):
        o += [mesh([(s * 4.5, f - 0.5, 16.8), (s * 7.6, f - 0.5, 16.8), (s * 4.5, f - 0.5, 20), (s * 4.5, f + 1.1, 16.8), (s * 7.6, f + 1.1, 16.8), (s * 4.5, f + 1.1, 20)], [(0, 1, 2) if s > 0 else (2, 1, 0), (1, 4, 5, 2) if s > 0 else (2, 5, 4, 1), (5, 4, 3) if s > 0 else (3, 4, 5)], STONE3, shade=(0.95, 1.05)), lathe([(0.5, 0), (0.8, 0.5), (0.4, 1.1), (0.55, 1.5), (0.05, 2.3)], 8, COPPER, at=(s * 4.4, f + 0.2, 20.4))]
    clock(o, glow, 1.55, 0, f - 0.5, 18.4, 0)
    # mái đồng bốn dốc, dải kính nóc, tháp đồng hồ bốn mặt
    a, b, z, h, R = W / 2 - 0.8, D / 2 - 0.8, 17.2, 4.0, W / 2 - 11
    v = [(-a, Y - b, z), (a, Y - b, z), (a, Y + b, z), (-a, Y + b, z), (-R, Y, z + h), (R, Y, z + h)]
    o.append(name(mesh(v, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4)], COPPER, angle=20, shade=(0.88, 1.06)), 'mai'))
    o.append(beams([((x, Y + s * b, z + 0.06), (max(-R, min(R, x)), Y, z + h + 0.06)) for s in (-1, 1) for x in [-a + 2 * a * i / 16 for i in range(17)]] + [((-R, Y, z + h), (R, Y, z + h))], 0.16, COPPER2))
    for s in (-1, 1):
        q = mesh([(-9, 0, 0), (-4, 0, 0), (-4, 3.4, 0), (-9, 3.4, 0)], [(0, 1, 2, 3)], PANE, shade=(1, 1))
        for dx in (-3.6, 9.6 - 0.0):
            p = mesh([(dx - 3 + x, Y + s * (b - 3.2 - y) * 1.0, z + h * (3.2 + y) / b + 0.12) for x, y in ((0, 0), (5, 0), (5, 4), (0, 4))], [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)], PANE, shade=(1, 1))
            pane.append(p)
        import bpy
        bpy.data.objects.remove(q)
    o += [name(box((3.6, 3.6, 3.2), (0, Y, 21.6), STONE3, shade=(0.95, 1.03)), 'thap_dh'), name(box((4.2, 4.2, 0.35), (0, Y, 23.3), STONE2), 'go_dh'), name(lathe([(2.5, 23.4), (1.7, 24.3), (0.5, 25), (0.1, 25.3), (0.04, 26)], 4, COPPER, at=(0, Y, 0), phase=0.5, angle=30), 'chop_dh')]
    for k in range(4):
        clock(o, glow, 1.15, 1.82 * math.sin(k * math.pi / 2), Y - 1.82 * math.cos(k * math.pi / 2), 21.7, k * math.pi / 2, 0.06)
    return o, pane, glow


def build():
    a, pa, ga = tank()
    b, pb, gb = station()
    return {'tank': a, 'tankPane': pa, 'tankGlow': ga, 'station': b, 'stationPane': pb, 'stationGlow': gb}
