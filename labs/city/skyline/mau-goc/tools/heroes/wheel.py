"""Vòng Quay Bến Tàu: cầu tàu gỗ, chân chữ A, bánh hai vành và buồng lồng đèn. Gốc ở mép bờ, cầu tàu chạy ra -Y."""
import math
from _sky import beams, box, lathe, mesh, name, tube

WOOD, WOOD2, PILE, WHITE, TEAL, RED, CREAM, GOLD, DARK = 0xb8946a, 0x9c7a55, 0x6f5a48, 0xf3eee2, 0x2f8f8a, 0xd2502f, 0xf4e6c4, 0xe8b04a, 0x3b4048
W, L, DECK, HUB, R, N, HALF = 24.0, 60.0, 1.2, 24.4, 20.0, 20, 1.7
WY = -30.0   # bánh đứng giữa cầu tàu
ON = {'san': ['coc0'], 'chan_t': ['san', 'truc'], 'chan_p': ['san', 'truc'], 'quay': ['san'], 've': ['san'], 'leu': ['san']}


def build():
    o, glow = [], []
    o.append(name(box((W, L, 0.5), (0, -L / 2, DECK - 0.25), WOOD, shade=(0.85, 1)), 'san'))
    for i in range(20):
        o.append(box((W, 0.9, 0.05), (0, -1.5 - i * 3, DECK + 0.015), WOOD2, shade=(1, 1)))
    k = 0
    for i in range(8):
        for x in (-11, -3.7, 3.7, 11):
            o.append(name(lathe([(0.38, -3.6), (0.34, DECK - 0.4)], 6, PILE, at=(x, -2 - i * 8, 0), top=False), f'coc{k}'))
            k += 1
        o.append(box((W - 0.6, 0.5, 0.5), (0, -2 - i * 8, DECK - 0.7), PILE))
    # lan can trắng quanh ba mặt
    rail = [((-W / 2 + 0.2, 0, DECK + 1.05), (-W / 2 + 0.2, -L + 0.2, DECK + 1.05)), ((W / 2 - 0.2, 0, DECK + 1.05), (W / 2 - 0.2, -L + 0.2, DECK + 1.05)), ((-W / 2 + 0.2, -L + 0.2, DECK + 1.05), (W / 2 - 0.2, -L + 0.2, DECK + 1.05))]
    rail += [((a[0], a[1], DECK + 0.55), (b[0], b[1], DECK + 0.55)) for a, b in list(rail)]
    posts = [(s * (W / 2 - 0.2), -i * 3) for s in (-1, 1) for i in range(21)] + [(-W / 2 + 3 * i, -L + 0.2) for i in range(1, 8)]
    o.append(beams(rail, 0.1, WHITE))
    o.append(beams([((x, y, DECK), (x, y, DECK + 1.1)) for x, y in posts], 0.12, WHITE))
    # chân chữ A hai bên bánh, giằng ngang
    for s, n in ((-1, 'chan_t'), (1, 'chan_p')):
        y = WY + s * (HALF + 1.5)
        o.append(name(beams([((-10.5, y + s * 2.4, DECK), (0, y, HUB)), ((10.5, y + s * 2.4, DECK), (0, y, HUB))], 0.85, WHITE), n))
        o.append(beams([((-6.3, y + s * 1.45, 10.5), (6.3, y + s * 1.45, 10.5)), ((-6.3, y + s * 1.45, 10.5), (3.6, y + s * 0.8, 16.5)), ((6.3, y + s * 1.45, 10.5), (-3.6, y + s * 0.8, 16.5)), ((-3.6, y + s * 0.8, 16.5), (3.6, y + s * 0.8, 16.5))], 0.38, TEAL))
        for x in (-10.5, 10.5):
            o.append(box((2.2, 2.2, 0.8), (x, y + s * 2.4, DECK + 0.4), CREAM, bevel=0.12))
    ax = lathe([(1.2, -HALF - 2.2), (1.2, HALF + 2.2)], 12, DARK, bottom=True)
    ax.rotation_euler, ax.location = (math.pi / 2, 0, 0), (0, WY, HUB)
    o.append(name(ax, 'truc'))
    # nhà vé mái xanh, lều đu quay sọc
    o += [name(box((5, 4, 3), (-7, -7, DECK + 1.5), CREAM, bevel=0.08), 've'), box((5.8, 4.8, 0.3), (-7, -7, DECK + 3.1), WHITE)]
    o.append(mesh([(-9.9, -9.4, DECK + 3.2), (-4.1, -9.4, DECK + 3.2), (-4.1, -4.6, DECK + 3.2), (-9.9, -4.6, DECK + 3.2), (-7, -7, DECK + 5.4)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], TEAL, angle=20))
    glow.append(box((3.4, 0.1, 1.1), (-7, -9.05, DECK + 1.9), 0xffd08a, shade=(1, 1)))
    n = 16
    cx, cy = 6.4, -8.4
    o.append(name(lathe([(5, DECK), (5, DECK + 0.5)], n, CREAM, at=(cx, cy, 0)), 'quay'))
    o.append(lathe([(1, DECK + 0.4), (1, DECK + 4.4)], 10, GOLD, at=(cx, cy, 0)))
    o.append(beams([((cx + 4.5 * math.cos(a), cy + 4.5 * math.sin(a), DECK + 0.4), (cx + 4.5 * math.cos(a), cy + 4.5 * math.sin(a), DECK + 4.2)) for a in [2 * math.pi * i / 8 for i in range(8)]], 0.16, GOLD))
    tent = lathe([(5.4, DECK + 3.7), (5.4, DECK + 4.4), (3, DECK + 5.7), (0.3, DECK + 7.6)], n, lambda i, c: RED if i % 2 else CREAM, at=(cx, cy, 0), angle=20, shade=(0.92, 1.06))
    o.append(name(tent, 'leu'))
    ON['leu'] = ['quay'] if False else []
    glow.append(lathe([(5.45, DECK + 3.75), (5.45, DECK + 4)], n, 0xffd08a, at=(cx, cy, 0), top=False, shade=(1, 1)))
    # đèn dây dọc hai mép
    lamps = [(s * (W / 2 - 0.2), -3 - i * 6) for s in (-1, 1) for i in range(10)]
    o.append(beams([((x, y, DECK), (x, y, DECK + 4.4)) for x, y in lamps], 0.14, DARK))
    for x, y in lamps:
        glow.append(lathe([(0.05, 0), (0.32, 0.3), (0.05, 0.6)], 5, 0xffcf8f, at=(x, y, DECK + 4.3), shade=(1, 1)))
    # ---- bánh: gốc ở trục, nằm trong mặt phẳng XZ
    ring, light = [], []
    P = lambda r, i, y, m=N: (r * math.cos(2 * math.pi * i / m), y, r * math.sin(2 * math.pi * i / m))
    for y in (-HALF, HALF):
        ring.append(tube([P(R, i, y, 40) for i in range(40)], 0.3, 4, WHITE, closed=True, shade=(1, 1)))
        ring.append(tube([P(R - 2.6, i, y, 40) for i in range(40)], 0.18, 4, WHITE, closed=True, shade=(1, 1)))
        ring.append(beams([(P(1.3, i, y * 1.4), P(R, i, y)) for i in range(N)], 0.17, WHITE))
        ring.append(beams([(P(R - 2.6, i, y), P(R, i + 0.5, y)) for i in range(N)] + [(P(R - 2.6, i + 1, y), P(R, i + 0.5, y)) for i in range(N)], 0.13, TEAL))
        for i in range(40):
            light.append(lathe([(0.02, -0.26), (0.26, 0), (0.02, 0.26)], 4, 0xffe2a8 if i % 2 else 0xff9a6a, at=tuple(a + b for a, b in zip(P(R + 0.05, i, y, 40), (0, math.copysign(0.32, y), 0))), top=False, shade=(1, 1)))
    ring.append(beams([(P(R, i, -HALF), P(R, i, HALF)) for i in range(N)], 0.26, WHITE))
    hub = lathe([(1.9, -HALF * 1.4 - 0.3), (2.3, -HALF * 1.4 + 0.1), (2.3, HALF * 1.4 - 0.1), (1.9, HALF * 1.4 + 0.3)], 16, TEAL, bottom=True)
    hub.rotation_euler = (math.pi / 2, 0, 0)
    ring.append(hub)
    # ---- buồng lồng đèn: gốc ở chốt treo
    cab = [lathe([(0.12, -0.6), (0.12, 0)], 5, DARK), lathe([(1.35, -1.1), (0.75, -0.65), (0.1, -0.5)], 8, RED, bottom=True, angle=30), lathe([(0.7, -3.3), (1.15, -3.05), (1.3, -2.55), (1.3, -2.25)], 8, RED, bottom=True, angle=30)]
    cab.append(beams([((1.22 * math.cos(a), 1.22 * math.sin(a), -2.3), (1.22 * math.cos(a), 1.22 * math.sin(a), -1.05)) for a in [2 * math.pi * i / 8 for i in range(8)]], 0.12, CREAM))
    cg = [lathe([(1.08, -2.25), (1.08, -1.1)], 8, 0xffd894, top=False, shade=(1, 1))]
    return {'wheel': o, 'wheelGlow': glow, 'wheelRing': ring, 'wheelRingGlow': light, 'wheelCabin': cab, 'wheelCabinGlow': cg}
