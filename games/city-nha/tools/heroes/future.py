"""Vườn Thẳng Đứng và Cột Thang Trời. Mặt trước -Y."""
import math
import random
from _sky import beams, box, lathe, mesh, name

WHITE, PALE, PANE, SOIL, WOOD, STEEL, ORANGE = 0xf4f1e8, 0xd9dcd6, 0x35606a, 0x6b5138, 0xc99a62, 0x9aa7ae, 0xe08a4a
LEAF = (0x6f9a4a, 0x88ad55, 0x5a8a52, 0xa3b85c)
ON = {'chan': ['ground'], 'loi': ['chan'], 'nap': ['loi'], 'nap_san': ['ground'], 'ga': ['nap_san'], 'ga_mai': ['ga'], 'neo0': ['ground'], 'neo1': ['ground'], 'neo2': ['ground'], 'dai1': [], 'cap0': ['neo0'], 'cap1': ['neo1'], 'cap2': ['neo2']}
ON.update({f'dia{k}': ['loi'] for k in range(8)})


def blob(k, x, y, z, r, h, color):
    """bụi cây: khối tiện năm cạnh, méo mỗi cây một kiểu"""
    j = [0.8 + 0.4 * k.random() for _ in range(12)]
    return lathe([(r * 0.55, 0), (r, h * 0.35), (r * 0.8, h * 0.75), (0.05, h)], 6, color, at=(x, y, z), bumps=lambda i, q: j[(i * 3 + q) % 12], phase=k.random(), angle=50, shade=(0.75, 1.15))


def garden():
    o, pane, glow, k = [], [], [], random.Random(14)
    o += [name(lathe([(10.8, 0), (10.8, 0.35), (10.2, 0.35)], 32, PALE, angle=30), 'chan'), lathe([(8.6, 4.3), (9.6, 4.6), (9.6, 5.2), (5, 6)], 32, WHITE, bottom=True, angle=30)]
    pane.append(lathe([(8, 0.35), (8, 4.4)], 28, PANE, top=False, angle=60, shade=(1, 1)))
    o.append(beams([((8.9 * math.cos(a), 8.9 * math.sin(a), 0.3), (8.9 * math.cos(a), 8.9 * math.sin(a), 4.6)) for a in [2 * math.pi * i / 14 for i in range(14)]], 0.26, WHITE))
    glow.append(lathe([(9.64, 4.72), (9.64, 5.02)], 32, 0xffd69a, top=False, shade=(1, 1)))
    # lõi kính, sáu gân trắng xoắn nhẹ
    o.append(name(lathe([(2.6, 0.3), (2.6, 91)], 10, PALE, angle=30, shade=(1, 1)), 'loi'))
    pane.append(lathe([(3.5, 5.6), (3.5, 91)], 18, PANE, top=False, angle=60, shade=(1, 1)))
    rib = []
    for q in range(6):
        P = [(3.7 * math.cos(q * math.pi / 3 + z * 0.018), 3.7 * math.sin(q * math.pi / 3 + z * 0.018), z) for z in range(5, 92, 6)]
        rib += list(zip(P, P[1:]))
    o.append(beams(rib, 0.42, WHITE))
    for z in range(9, 90, 4):
        glow.append(lathe([(3.54, z), (3.54, z + 0.28)], 18, 0xffe2ae if z % 8 else 0xc9f0d0, top=False, shade=(1, 1)))
    # tám đĩa vườn so le
    for i in range(8):
        z, a, r, e = 13 + 10 * i, -math.pi / 2 + i * 2.4, 8.5 - 0.14 * i, 3.4
        x, y = e * math.cos(a), e * math.sin(a)
        o.append(name(lathe([(1.2, z - 2.6), (r * 0.55, z - 1.5), (r * 0.97, z - 0.3), (r, z), (r, z + 0.75), (r - 0.35, z + 0.75), (r - 0.35, z + 0.4)], 26, lambda q, c: WHITE, at=(x, y, 0), angle=30, shade=(0.84, 1.05)), f'dia{i}'))
        o[-1].name = f'dia{i}'
        o.append(lathe([(r - 0.36, z + 0.38), (r - 0.36, z + 0.46)], 26, SOIL if i % 3 == 1 else LEAF[1], at=(x, y, 0), shade=(1, 1)))
        glow.append(lathe([(r + 0.03, z + 0.1), (r + 0.03, z + 0.34)], 26, 0xffcf8a, at=(x, y, 0), top=False, shade=(1, 1)))
        if i % 3 == 1:  # luống rau
            for j in range(-3, 4):
                w = 2 * math.sqrt(max(0, (r - 1) ** 2 - (j * 1.7) ** 2))
                o.append(box((w, 0.9, 0.55), (x, y + j * 1.7, z + 0.7), LEAF[(j + 3) % 4], shade=(0.8, 1.1)))
        else:
            for j in range(19):
                b, q = 2 * math.pi * (j + k.random() * 0.6) / 19, (r - 1.5) * (0.62 + 0.38 * k.random())
                X, Y = x + q * math.cos(b), y + q * math.sin(b)
                if X * X + Y * Y < 20:
                    continue
                big = k.random() > 0.45
                if big:
                    o.append(lathe([(0.16, 0), (0.12, 1.6)], 4, WOOD, at=(X, Y, z + 0.4), angle=30))
                o.append(blob(k, X, Y, z + (1.4 if big else 0.4), 1.45 if big else 0.85, 2.9 if big else 1.0, LEAF[k.randrange(4)]))
        for j in range(16):  # dây leo rủ mép đĩa: chùm lá thuôn xuống, dài ngắn khác nhau
            b, h = 2 * math.pi * (j + 0.7 * k.random()) / 16, 0.9 + 2.6 * k.random() ** 2
            o.append(lathe([(0.05, 0), (0.42, h * 0.55), (0.62, h), (0.3, h + 0.35)], 5, LEAF[(i + j) % 4], at=(x + (r + 0.05) * math.cos(b), y + (r + 0.05) * math.sin(b), z + 0.72 - h), phase=k.random(), angle=50, shade=(0.7, 1.12)))
    o += [name(lathe([(4.3, 90.6), (4.6, 91), (4.6, 91.6), (3.6, 91.7)], 20, WHITE, bottom=True, angle=30), 'nap')]
    pane.append(lathe([(3.6, 91.6), (3.2, 93.6), (1.9, 95.2), (0.1, 95.9)], 18, PANE, angle=60, shade=(1, 1)))
    return o, pane, glow


def ladder():
    o, pane, glow = [], [], []
    J, TOP, R = 62.0, 230.0, 12.4
    # nhà ga tròn nằm giữa ba mố neo
    o += [name(lathe([(9.8, 0), (9.8, 0.4), (9.2, 0.4)], 36, PALE, angle=30), 'nap_san'), name(lathe([(3.4, 0.3), (3.4, 9.4)], 18, WHITE, angle=30), 'ga')]
    pane.append(lathe([(7.6, 0.4), (8.4, 6.2)], 32, PANE, top=False, angle=60, shade=(1, 1)))
    o.append(beams([((7.65 * math.cos(a), 7.65 * math.sin(a), 0.4), (8.5 * math.cos(a), 8.5 * math.sin(a), 6.3)) for a in [2 * math.pi * i / 16 for i in range(16)]], 0.24, WHITE))
    o.append(name(lathe([(9.4, 6.1), (9.8, 6.4), (9.8, 7.0), (6, 8.6), (3.2, 9.2)], 36, WHITE, bottom=True, angle=30), 'ga_mai'))
    glow.append(lathe([(9.84, 6.5), (9.84, 6.9)], 36, 0x9fe8ff, top=False, shade=(1, 1)))
    o += [box((4.4, 2.6, 0.35), (0, -9.4, 3.3), ORANGE), box((2.6, 0.3, 2.7), (0, -7.95, 1.6), STEEL)]
    n = 26
    for q in range(3):
        a = math.pi / 2 + q * 2 * math.pi / 3
        P = []
        for i in range(n + 1):  # chụm lại theo đường cong rồi đi thẳng lên trời
            z = 3.2 + (TOP - 3.2) * (i / n) ** 1.35
            r = 1.0 + (R - 1.0) * max(0.0, 1 - z / J) ** 2.1
            P.append((r * math.cos(a), r * math.sin(a), z))
        v, f = [], []
        for i, (x, y, z) in enumerate(P):
            w = 0.85 * (1 - 0.62 * i / n)
            v += [(x + w * math.cos(2 * math.pi * j / 5), y + w * math.sin(2 * math.pi * j / 5), z) for j in range(5)]
        f = [(5 * i + j, 5 * i + (j + 1) % 5, 5 * i + 5 + (j + 1) % 5, 5 * i + 5 + j) for i in range(n) for j in range(5)] + [tuple(range(5 * n, 5 * n + 5))]
        o.append(name(mesh(v, f, 0xb9c6cc, angle=60, shade=(0.95, 1.05)), f'cap{q}'))
        X, Y = R * math.cos(a), R * math.sin(a)
        o.append(name(lathe([(2.3, 0), (2.1, 0.8), (1.6, 3.4), (0.9, 4.2)], 6, PALE, at=(X, Y, 0), angle=30), f'neo{q}'))
        glow.append(lathe([(1.86, 2.3), (1.8, 2.6)], 6, ORANGE, at=(X, Y, 0), top=False, shade=(1, 1)))
    for i, z in enumerate((40, 62, 86, 112, 140, 170, 202)):  # vòng giằng có đèn
        r = 1.0 + (R - 1.0) * max(0.0, 1 - z / J) ** 2.1 + 0.55
        o.append(name(lathe([(r, z - 0.4), (r + 0.4, z), (r, z + 0.4), (r - 0.45, z + 0.4), (r - 0.45, z - 0.4), (r, z - 0.4)], 18, WHITE, top=False, angle=30), f'dai{i}'))
        glow.append(lathe([(r + 0.36, z - 0.14), (r + 0.36, z + 0.14)], 18, 0x9fe8ff, top=False, shade=(1, 1)))
    glow.append(lathe([(0.3, 0), (0.9, 0.9), (0.3, 1.8)], 8, 0xff6a4a, at=(0, 0, TOP - 1.5), shade=(1, 1)))
    # buồng thang: gốc ở tâm sàn buồng, chạy riêng dọc trục
    car = [lathe([(0.5, 0), (2.5, 0.8), (2.7, 1.4)], 16, WHITE, bottom=True, angle=30), lathe([(2.7, 4.4), (2.5, 5.0), (0.5, 5.9)], 16, WHITE, bottom=True, angle=30), beams([((2.66 * math.cos(a), 2.66 * math.sin(a), 1.3), (2.66 * math.cos(a), 2.66 * math.sin(a), 4.5)) for a in [2 * math.pi * i / 8 for i in range(8)]], 0.2, WHITE)]
    return o, pane, glow, car, [lathe([(2.55, 1.4), (2.55, 4.4)], 16, 0xffe6b0, top=False, shade=(1, 1))]


def build():
    a, pa, ga = garden()
    b, pb, gb, car, cg = ladder()
    return {'garden': a, 'gardenPane': pa, 'gardenGlow': ga, 'ladder': b, 'ladderPane': pb, 'ladderGlow': gb, 'ladderCar': car, 'ladderCarGlow': cg}
