"""Vòng Quay Bến Tàu: chân chữ A, bánh hai vành, buồng lồng đèn, nhà vé và đu quay hai bên. Đứng trên đầu cầu tàu dài của bản đồ, mặt trước -Y."""
import math
from _sky import beams, box, lathe, mesh, name, tube

WOOD, WOOD2, PILE, WHITE, TEAL, RED, CREAM, GOLD, DARK = 0xb8946a, 0x9c7a55, 0x6f5a48, 0xf3eee2, 0x2f8f8a, 0xd2502f, 0xf4e6c4, 0xe8b04a, 0x3b4048
DECK, HUB, R, N, HALF = 0.0, 23.2, 20.0, 20, 1.7
WY = 0.0
ON = {'chan_t': ['de_chan', 'truc'], 'chan_p': ['de_chan1', 'truc'], 'de_chan': ['ground'], 'de_chan1': ['ground'], 'quay': ['ground'], 've': ['ground'], 'leu': ['truc_leu'], 'truc_leu': ['quay']}


def build():
    o, glow = [], []
    # chân chữ A hai bên bánh, giằng ngang
    for s, n in ((-1, 'chan_t'), (1, 'chan_p')):
        y = WY + s * (HALF + 1.5)
        o.append(name(beams([((-10.5, y + s * 2.4, DECK + 0.2), (0, y, HUB)), ((10.5, y + s * 2.4, DECK + 0.2), (0, y, HUB))], 0.85, WHITE), n))
        o.append(beams([((-6.3, y + s * 1.45, 10.5), (6.3, y + s * 1.45, 10.5)), ((-6.3, y + s * 1.45, 10.5), (3.6, y + s * 0.8, 16.5)), ((6.3, y + s * 1.45, 10.5), (-3.6, y + s * 0.8, 16.5)), ((-3.6, y + s * 0.8, 16.5), (3.6, y + s * 0.8, 16.5))], 0.38, TEAL))
        for x in (-10.5, 10.5):
            o.append(name(box((2.2, 2.2, 0.8), (x, y + s * 2.4, DECK + 0.4), CREAM), ('de_chan' if s < 0 else 'de_chan1') if x > 0 else 'de_'))
    ax = lathe([(1.2, -HALF - 2.2), (1.2, HALF + 2.2)], 12, DARK, bottom=True)
    ax.rotation_euler, ax.location = (math.pi / 2, 0, 0), (0, WY, HUB)
    o.append(name(ax, 'truc'))
    # nhà vé mái xanh, lều đu quay sọc
    o += [name(box((5, 4, 3), (-17.4, 0, DECK + 1.5), CREAM, bevel=0.08), 've'), box((5.8, 4.8, 0.3), (-17.4, 0, DECK + 3.1), WHITE)]
    o.append(mesh([(-20.3, -2.4, DECK + 3.2), (-14.5, -2.4, DECK + 3.2), (-14.5, 2.4, DECK + 3.2), (-20.3, 2.4, DECK + 3.2), (-17.4, 0, DECK + 5.4)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], TEAL, angle=20))
    glow.append(box((3.4, 0.1, 1.1), (-17.4, -2.05, DECK + 1.9), 0xffd08a, shade=(1, 1)))
    n = 16
    cx, cy = 16.6, 0
    o.append(name(lathe([(5, DECK), (5, DECK + 0.5)], n, CREAM, at=(cx, cy, 0)), 'quay'))
    o.append(name(lathe([(0.9, DECK + 0.4), (0.9, DECK + 5.2), (0.35, DECK + 7.7)], 10, GOLD, at=(cx, cy, 0)), 'truc_leu'))
    o.append(beams([((cx + 4.5 * math.cos(a), cy + 4.5 * math.sin(a), DECK + 0.4), (cx + 4.5 * math.cos(a), cy + 4.5 * math.sin(a), DECK + 4.2)) for a in [2 * math.pi * i / 8 for i in range(8)]], 0.16, GOLD))
    tent = lathe([(5.4, DECK + 3.7), (5.4, DECK + 4.4), (3, DECK + 5.7), (0.3, DECK + 7.6)], n, lambda i, c: RED if i % 2 else CREAM, at=(cx, cy, 0), angle=20, shade=(0.92, 1.06))
    o.append(name(tent, 'leu'))
    glow.append(lathe([(5.45, DECK + 3.75), (5.45, DECK + 4)], n, 0xffd08a, at=(cx, cy, 0), top=False, shade=(1, 1)))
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
