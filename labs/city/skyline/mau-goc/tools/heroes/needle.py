"""Mũi Kim: ba trụ bê tông tròn cao thấp khác nhau, mỗi trụ đội đĩa phẳng, trụ cao nhất có nhà hàng quay và cột kim.
Gốc cảm hứng: cụm tháp ngắm của hội chợ New York 1964. Số trụ, cỡ, đĩa hai tầng, cột kim là của ta."""
import math
from _sky import beams, box, lathe, name

STONE, CREAM, RED, TEAL, STEEL, PANE = 0xd8cebc, 0xf2ebdc, 0xd9603c, 0x3f8a86, 0x8b9aa2, 0x34505e
A, B, C = (0.0, 0.0), (7.6 * math.cos(3.6), 7.6 * math.sin(3.6)), (7.0 * math.cos(5.75), 7.0 * math.sin(5.75))
MID = (sum(p[0] for p in (A, B, C)) / 3, sum(p[1] for p in (A, B, C)) / 3)
ON = {'tru_a': ['ground', 'dia_a'], 'tru_b': ['ground', 'dia_b'], 'tru_c': ['ground', 'dia_c'], 'dia_b': ['tru_a'], 'dia_c': ['tru_a'], 'buong': ['dia_a'], 'mai': ['buong'], 'kim': ['mai'], 'ray': ['tru_a', 'dia_a'], 'thang': ['ray'], 'sanh': ['ground']}


def shaft(p, r, top, n):
    """trụ loe chân, thon dần, gờ dọc như ván khuôn"""
    o = [lathe([(r * 1.5, 0), (r * 1.16, 5), (r, 13), (r * 0.94, top)], n, STONE, at=(*p, 0), angle=40, shade=(0.86, 1.05))]
    rib = [(p[0] + math.cos(a) * r * 0.97, p[1] + math.sin(a) * r * 0.97) for a in [2 * math.pi * (k + 0.5) / 8 for k in range(8)]]
    return o + [beams([((x, y, 10), (x, y, top - 1)) for x, y in rib], 0.34, CREAM)]


def plate(p, r, R, z, rim):
    """đĩa đài ngắm: nấm loe bên dưới, mép dày sơn màu, mặt đi lại"""
    return lathe([(r * 0.94, z - 5), (r * 1.3, z - 2.6), (R * 0.55, z - 1), (R * 0.97, z - 0.35), (R, z), (R, z + 0.75), (R - 0.35, z + 0.75), (R - 0.35, z + 0.45), (r * 0.9, z + 0.45)], 32, rim, at=(*p, 0), angle=30, shade=(0.8, 1.05))


def rail(p, R, z, n):
    pts = [(p[0] + R * math.cos(2 * math.pi * k / n), p[1] + R * math.sin(2 * math.pi * k / n)) for k in range(n)]
    seg = [((x, y, z), (x, y, z + 1.2)) for x, y in pts[::2]] + [((*pts[k], z + h), (*pts[(k + 1) % n], z + h)) for k in range(n) for h in (1.2,)]
    return beams(seg, 0.11, CREAM)


def build():
    o, pane, glow = [], [], []
    for key, p, r, top, n in (('a', A, 2.6, 85, 16), ('b', B, 2.0, 61.4, 14), ('c', C, 1.8, 39.4, 14)):
        s = shaft(p, r, top, n)
        name(s[0], f'tru_{key}')
        o += s
    # hai đĩa thấp ôm luôn trụ chính
    for key, p, r, R, z, rim in (('b', B, 2.0, 7.4, 61, TEAL), ('c', C, 1.8, 6.0, 39, RED)):
        o += [name(plate(p, r, R, z, rim), f'dia_{key}'), rail(p, R - 0.2, z + 0.7, 16)]
        o.append(lathe([(1.5, z + 0.4), (1.5, z + 3), (2.3, z + 3.1), (2.3, z + 3.4), (0.2, z + 3.9)], 14, CREAM, at=(*p, 0), angle=30))  # chòi thang
        glow.append(lathe([(R + 0.03, z + 0.12), (R + 0.03, z + 0.5)], 32, 0xffc070, at=(*p, 0), top=False, angle=60, shade=(1, 1)))
    # nhà hàng quay: kính nghiêng ra, mép đỏ, trên là đài ngắm
    o.append(name(plate(A, 2.6, 10.4, 84, CREAM), 'dia_a'))
    pane.append(lathe([(9.2, 84.4), (9.9, 87.7)], 32, PANE, top=False, angle=60, shade=(1, 1)))
    o.append(beams([((9.25 * math.cos(a), 9.25 * math.sin(a), 84.4), (9.95 * math.cos(a), 9.95 * math.sin(a), 87.7)) for a in [2 * math.pi * k / 16 for k in range(16)]], 0.18, CREAM))
    o.append(name(lathe([(2, 84.3), (3.2, 84.4), (3.2, 87.6), (10.3, 87.6), (10.6, 87.9), (10.6, 88.6), (10.2, 88.6), (10.2, 88.3), (2, 88.3)], 32, RED, angle=30, shade=(0.88, 1.05)), 'buong'))
    o.append(rail(A, 10.35, 88.5, 24))
    pane.append(lathe([(4.7, 88.3), (4.9, 91.4)], 24, PANE, top=False, angle=60, shade=(1, 1)))
    o.append(name(lathe([(1.6, 88.2), (1.6, 91.3), (6.5, 91.35), (6.8, 91.6), (6.8, 92.1), (3.2, 92.7), (1.5, 94.4), (1.1, 97)], 32, CREAM, angle=30, shade=(0.88, 1.06)), 'mai'))
    o.append(name(lathe([(1.0, 96.4), (0.8, 105), (0.42, 105.4), (0.36, 114), (0.16, 114.3), (0.05, 124)], 8, RED, bottom=True, angle=30), 'kim'))
    o.append(beams([((-1.6 * math.cos(a), -1.6 * math.sin(a), 105.2), (1.6 * math.cos(a), 1.6 * math.sin(a), 105.2)) for a in (0, math.pi / 2)], 0.14, STEEL))
    for r, z, h, c in ((10.43, 84.12, 0.5, 0x9fe8ff), (10.63, 88.02, 0.45, 0xffc070), (6.83, 91.68, 0.34, 0x9fe8ff)):
        glow.append(lathe([(r, z), (r, z + h)], 32, c, top=False, angle=60, shade=(1, 1)))
    glow.append(lathe([(0.02, 0), (0.5, 0.5), (0.02, 1)], 6, 0xff5a40, at=(0, 0, 123.6), shade=(1, 1)))
    # thang kính chạy ngoài trụ chính, nhìn ra sông
    o.append(name(beams([((x, -2.72, 4), (x, -2.72, 81.4)) for x in (-0.75, 0.75)] + [((-0.75, -2.72, z), (0.75, -2.72, z)) for z in range(8, 81, 6)], 0.2, STEEL), 'ray'))
    o.append(name(box((1.9, 1.5, 0.3), (0, -3.5, 50.2), RED), 'thang'))
    o.append(box((1.9, 1.5, 0.3), (0, -3.5, 53), RED))
    pane.append(box((1.7, 1.3, 2.6), (0, -3.5, 51.6), 0xbfd8dc, shade=(1, 1)))
    # sảnh tròn dưới chân
    m = (*MID, 0)
    o.append(name(lathe([(13, 0), (13, 0.25), (12.6, 0.25), (12.6, 0.5), (12.2, 0.5)], 36, CREAM, at=m, angle=30), 'sanh'))
    pane.append(lathe([(9.6, 0.5), (9.6, 4.2)], 32, PANE, at=m, top=False, angle=60, shade=(1, 1)))
    o.append(beams([((m[0] + 11 * math.cos(a), m[1] + 11 * math.sin(a), 0.4), (m[0] + 11 * math.cos(a), m[1] + 11 * math.sin(a), 4.3)) for a in [2 * math.pi * k / 16 for k in range(16)]], 0.32, CREAM))
    o.append(lathe([(9.4, 4.1), (12, 4.15), (12.3, 4.4), (12.3, 4.95), (11.8, 5.1), (2, 5.9)], 36, TEAL, at=m, bottom=True, angle=30, shade=(0.85, 1.05)))
    glow.append(lathe([(12.33, 4.5), (12.33, 4.85)], 36, 0xffc070, at=m, top=False, angle=60, shade=(1, 1)))
    return {'needle': o, 'needlePane': pane, 'needleGlow': glow}
