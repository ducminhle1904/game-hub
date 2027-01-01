"""Hải Đăng Mũi Đá: tháp đá tám cạnh ba khoang đỏ sẫm, nhà người gác bằng ván trắng dính liền mặt trước."""
import math
from _sky import beams, box, lathe, mesh, name

STONE, STONE2, BRICK, WHITE, SLATE = 0xcfc8b8, 0xa9a294, 0x8a3a34, 0xf1eee6, 0x59616c
COPPER, IRON, DOOR, PANE, CHIM = 0x5f9c8a, 0x2f343b, 0x2f5a4a, 0x34505e, 0x96584a
CY, Z0, Z1, R0, R1 = 2.0, 1.2, 17.0, 3.0, 2.0     # tâm tháp, chân và đỉnh thân, bán kính hai đầu
HW, HD, HY, WALL, RIDGE = 7.4, 5.6, -3.0, 3.1, 5.6     # nhà người gác
ON = {'be': ['ground'], 'than': ['be'], 'san_den': ['than'], 'buong_den': ['san_den'], 'nep': ['buong_den'], 'mai_den': ['nep'], 'nha': ['ground', 'be'], 'mai': ['nha'], 'ong_khoi': ['mai']}
EIGHT = dict(phase=0.5, angle=30)


def r(z):
    return R0 + (R1 - R0) * (z - Z0) / (Z1 - Z0)


def build():
    o, pane, glow, at = [], [], [], (0, CY, 0)
    o.append(name(lathe([(3.9, 0), (3.9, 0.55), (3.5, 0.6), (3.5, Z0)], 8, STONE2, at=at, shade=(0.8, 1), **EIGHT), 'be'))
    n = 7
    zs = [Z0 + (Z1 - Z0) * i / n for i in range(n + 1)]
    o.append(name(lathe([(r(z), z) for z in zs], 8, lambda i, c: BRICK if i < 8 * n and (i // 8) in (1, 3, 5) else STONE, at=at, shade=(0.92, 1.04), **EIGHT), 'than'))
    for z in zs[1:-1]:
        o.append(lathe([(r(z) + 0.1, z - 0.1), (r(z) + 0.1, z + 0.1)], 8, WHITE, at=at, bottom=True, **EIGHT))
    for k, z in ((0, 5.6), (2, 10.2), (0, 14.4), (3, 7.4), (3, 12.2)):     # cửa sổ hẹp có khung đá
        a = -math.pi / 2 + k * math.pi / 2
        d = r(z) * math.cos(math.pi / 8)
        x, y = math.cos(a), math.sin(a)
        o.append(box((0.3, 0.95, 1.6), (x * d, CY + y * d, z), WHITE, rot=(0, 0, a)))
        pane.append(box((0.12, 0.55, 1.15), (x * (d + 0.14), CY + y * (d + 0.14), z), PANE, rot=(0, 0, a)))
    o.append(name(lathe([(2.0, 16.6), (2.95, 17.0), (2.95, 17.3)], 16, WHITE, at=at, bottom=True, angle=30), 'san_den'))
    ring = [(2.85 * math.cos(2 * math.pi * k / 16), CY + 2.85 * math.sin(2 * math.pi * k / 16)) for k in range(16)]
    o.append(beams([((x, y, 17.3), (x, y, 18.35)) for x, y in ring], 0.07, IRON))
    o.append(beams([((*ring[k], h), (*ring[(k + 1) % 16], h)) for k in range(16) for h in (17.8, 18.35)], 0.07, IRON))
    o.append(name(lathe([(1.5, 17.3), (1.5, 17.95)], 8, WHITE, at=at, **EIGHT), 'buong_den'))
    rib = [(1.45 * math.cos(2 * math.pi * (k + 0.5) / 8), CY + 1.45 * math.sin(2 * math.pi * (k + 0.5) / 8)) for k in range(8)]
    o.append(name(beams([((x, y, 17.9), (x, y, 20.05)) for x, y in rib], 0.13, IRON), 'nep'))
    o.append(name(lathe([(1.4, 19.95), (1.85, 20), (1.8, 20.2), (1.35, 21.1), (0.6, 21.8), (0.3, 22), (0.34, 22.5), (0.1, 22.8), (0.05, 24)], 16, COPPER, at=at, bottom=True, angle=40), 'mai_den'))
    glow.append(lathe([(0.1, 18), (0.42, 18.3), (0.42, 19.5), (0.1, 19.8)], 8, 0xffe2a0, at=at, bottom=True, shade=(1, 1)))
    # nhà người gác
    x, y0, y1 = HW / 2, HY - HD / 2, HY + HD / 2
    o.append(box((HW + 0.3, HD + 0.3, 0.5), (0, HY, 0.25), STONE2))
    o.append(name(mesh([(-x, y0, 0), (x, y0, 0), (x, y1, 0), (-x, y1, 0), (-x, y0, WALL), (x, y0, WALL), (x, y1, WALL), (-x, y1, WALL), (-x, HY, RIDGE), (x, HY, RIDGE)],
                       [(0, 1, 5, 4), (1, 2, 6, 9, 5), (2, 3, 7, 6), (3, 0, 4, 8, 7), (4, 5, 9, 8), (6, 7, 8, 9)], WHITE, shade=(0.92, 1.02)), 'nha'))
    s = (RIDGE - WALL) / (HD / 2)
    e, X, t = 0.45, x + 0.35, 0.2
    v = []
    for q in (-X, X):
        v += [(q, y0 - e, WALL - e * s), (q, HY, RIDGE), (q, y1 + e, WALL - e * s), (q, y1 + e, WALL - e * s + t), (q, HY, RIDGE + t), (q, y0 - e, WALL - e * s + t)]
    o.append(name(mesh(v, [(5, 11, 10, 4), (4, 10, 9, 3), (0, 1, 7, 6), (1, 2, 8, 7), (0, 6, 11, 5), (2, 3, 9, 8), (0, 5, 4, 1), (1, 4, 3, 2), (6, 7, 10, 11), (7, 8, 9, 10)], SLATE, angle=20, shade=(0.88, 1.05)), 'mai'))
    o.append(name(box((0.8, 0.8, 2.4), (-2.3, HY + 0.6, 5.9), CHIM), 'ong_khoi'))
    o.append(box((1, 1, 0.16), (-2.3, HY + 0.6, 7.1), STONE2))
    o.append(box((1.35, 0.16, 2.45), (0, y0 - 0.05, 1.6), WHITE))
    o.append(box((1, 0.14, 2.15), (0, y0 - 0.12, 1.5), DOOR))
    o.append(box((1.8, 1, 0.24), (0, y0 - 0.6, 0.12), STONE))
    o.append(box((1.7, 0.9, 0.12), (0, y0 - 0.45, 3.0), SLATE, rot=(0.3, 0, 0)))
    for wx in (-2.35, 2.35):
        o.append(box((1.3, 0.14, 1.6), (wx, y0 - 0.02, 1.85), WHITE))
        pane.append(box((1.02, 0.1, 1.32), (wx, y0 - 0.07, 1.85), PANE))
        for sx in (-0.86, 0.86):
            o.append(box((0.4, 0.08, 1.5), (wx + sx, y0 - 0.04, 1.85), DOOR))
    for sx in (-1, 1):
        for wy in (HY - 1.2, HY + 1.2):
            o.append(box((0.14, 1.2, 1.5), (sx * x, wy, 1.85), WHITE))
            pane.append(box((0.1, 0.94, 1.24), (sx * (x + 0.05), wy, 1.85), PANE))
    return {'light': o, 'lightPane': pane, 'lightGlow': glow}
