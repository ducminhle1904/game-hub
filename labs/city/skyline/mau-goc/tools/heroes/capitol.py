"""Toà Nghị Viện Mái Vòm: khối giữa có hiên cột, hai cánh, trống cột và vòm đồng xanh. Mặt trước -Y."""
import math
from _sky import arched, box, lathe, mesh, name, spin

WHITE, STONE, SHADE, COPPER, COPPER2, GOLD, ROOF, DOOR, PANE = 0xf1ecdf, 0xe2dac8, 0xc9bfac, 0x74b5a0, 0x5c9a88, 0xe2b04a, 0x8f8a80, 0x7a4a30, 0x2c3b47
B = 1.5             # mặt bệ
MID, WING = 16.5, 13.0   # đỉnh khối giữa, đỉnh cánh
DRUM = 19.2

ON = {'be': ['ground'], 'giua': ['be'], 'canh_t': ['be', 'giua'], 'canh_p': ['be', 'giua'], 'tran': ['giua', 'cot0', 'cot5'], 'san_hien': ['be'], 'cot0': ['san_hien'], 'cot5': ['san_hien'], 'trong': ['de_vom'], 'de_vom': ['giua'], 'vom': ['co'], 'co': ['vanh'], 'vanh': ['trong'], 'long': ['vom']}


def column(x, y, z, h, r, n=10):
    if r < 0.5:  # cột nhỏ quanh trống vòm: ba khúc là đủ
        return lathe([(r * 1.3, 0), (r, r), (r * 0.86, h - r), (r * 1.3, h)], n, WHITE, at=(x, y, z), angle=50, shade=(0.94, 1.04), top=False)
    return lathe([(r * 1.35, 0), (r * 1.35, r * 0.5), (r, r * 0.8), (r * 0.98, h * 0.4), (r * 0.84, h - r * 1.1), (r * 1.3, h - r * 0.5), (r * 1.3, h)], n, WHITE, at=(x, y, z), angle=35, shade=(0.94, 1.04))


def block(w, d, z0, z1, x, y, n):
    """khối tường: chân đá, thân, gờ mái, lan can"""
    o = [name(box((w, d, z1 - z0), (x, y, (z0 + z1) / 2), WHITE, shade=(0.9, 1.04)), n)]
    o.append(box((w + 0.5, d + 0.5, 3.4), (x, y, z0 + 1.7), STONE, bevel=0.12))
    o.append(box((w + 0.7, d + 0.7, 0.35), (x, y, z0 + 3.5), WHITE))
    o.append(box((w + 0.5, d + 0.5, 0.9), (x, y, z1 - 0.9), STONE))
    o.append(box((w + 1.6, d + 1.6, 0.45), (x, y, z1 - 0.2), WHITE, bevel=0.08))
    for s in (-1, 1):  # lan can mái
        o += [box((w + 0.6, 0.35, 0.9), (x, y + s * (d / 2 + 0.1), z1 + 0.4), STONE), box((0.35, d - 0.2, 0.9), (x + s * (w / 2 + 0.1), y, z1 + 0.4), STONE)]
    o.append(box((w - 0.4, d - 0.4, 0.2), (x, y, z1 + 0.1), ROOF))
    return o


def build():
    o, pane, glow = [], [], []
    for i in range(3):
        o.append(box((50 - i * 1.6, 31 - i * 1.6, 0.5), (0, 0, 0.25 + i * 0.5), STONE, bevel=0.06))
    o[0].name = 'be_duoi'
    o[2].name = 'be'
    o[0].name = 'be0'
    ON['be0'] = ['ground']
    ON['be'] = []
    o += block(20, 24, B, MID, 0, 0, 'giua')
    o += block(13.4, 19, B, WING, -16.4, 0, 'canh_t')
    o += block(13.4, 19, B, WING, 16.4, 0, 'canh_p')
    # trụ áp tường và cửa sổ, hai mặt trước sau, hai đầu hồi
    def bay(x, y, yaw, z1, w, last=False):
        c, s = math.cos(yaw), math.sin(yaw)
        out = [arched(1.9, z1 - 7.2, 0, -0.1, 5.5, SHADE), arched(1.35, z1 - 7.9, 0, -0.2, 5.75, PANE), box((2.3, 0.45, 0.25), (0, -0.2, 5.35), STONE), box((1.3, 0.3, 1.7), (0, -0.16, 3.2), PANE)]
        for q in out:
            spin(q, yaw, (x, y, 0))
        o.extend([out[0], out[2]])
        pane.extend([out[1], out[3]])
        for t in (-1, 1) if last else (-1,):
            p = box((0.62, 0.45, z1 - 6.4), (t * w / 2, -0.12, 5 + (z1 - 6.4) / 2), WHITE)
            o.append(spin(p, yaw, (x, y, 0)))
    for s in (-1, 1):
        for i in range(4):
            x = s * 16.3 - 4.8 + 3.2 * i
            bay(x, -9.5, 0, WING, 3.2, i == 3)
            bay(-x, 9.5, math.pi, WING, 3.2, i == 3)
        for i in range(5):
            bay(s * 23.1, s * (-6.8 + 3.4 * i), s * math.pi / 2, WING, 3.4, i == 4)
    for i in range(5):
        bay(7.2 - 3.6 * i, 12, math.pi, MID, 3.6, i == 4)
    # hiên cột, trán tường, thềm
    py = -15.2
    o.append(name(box((16.4, 5, 0.52), (0, -14, B + 0.24), STONE), 'san_hien'))
    for i in range(6):
        o.append(name(column(-6.9 + 2.76 * i, py, B, 10.4, 0.62), f'cot{i}'))
    for i in range(5):
        o.append(arched(1.75, 6.6, -5.52 + 2.76 * i, -12.12, B + 0.5, SHADE))
        pane.append(arched(1.3, 6.1, -5.52 + 2.76 * i, -12.2, B + 0.5, DOOR if i == 2 else PANE))
    o.append(name(box((16.2, 5.2, 1.5), (0, -13.9, B + 11.1), WHITE, bevel=0.06), 'tran'))
    o.append(box((17.2, 6, 0.4), (0, -14, B + 12), STONE))
    a, z = 8.6, B + 12.2
    v = [(-a, -17, z), (a, -17, z), (0, -17, z + 3.5), (-a, -10, z), (a, -10, z), (0, -10, z + 3.5)]
    o.append(mesh(v, [(1, 4, 5, 2), (3, 0, 2, 5), (0, 1, 4, 3)], COPPER, angle=30, shade=(0.95, 1.05)))
    v = [(-a + 1.4, -16.7, z + 0.1), (a - 1.4, -16.7, z + 0.1), (0, -16.7, z + 2.85)]
    o.append(mesh(v, [(0, 1, 2)], SHADE, shade=(1, 1)))
    v = [(-a, -17, z), (a, -17, z), (0, -17, z + 3.5), (-a + 1.5, -17, z + 0.35), (a - 1.5, -17, z + 0.35), (0, -17, z + 2.9)]
    o.append(mesh(v, [(0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], WHITE, shade=(1, 1)))
    o.append(lathe([(0.9, 0), (0.9, 0.12)], 14, GOLD, shade=(1, 1)))
    o[-1].rotation_euler, o[-1].location = (math.pi / 2, 0, 0), (0, -16.7, z + 1.15)
    for i in range(9):
        o.append(box((15.6, 0.66 * (9 - i), B * 1.33 / 9 + 0.02), (0, -16.5 - 0.33 * (9 - i), (i + 0.5) * B * 1.33 / 9), STONE if i % 2 else WHITE))
    for s in (-1, 1):
        o += [box((1.6, 6.6, 1.9), (s * 8.6, -19.6, 0.95), STONE, bevel=0.1), box((0.9, 0.9, 2.4), (s * 8.6, -21.6, 3), COPPER2, bevel=0.2)]
        glow.append(lathe([(0.3, 0), (0.55, 0.5), (0.3, 1)], 8, 0xffdda6, at=(s * 8.6, -21.6, 4.2), shade=(1, 1)))
    # đế vuông, trống cột, vòm
    o.append(name(box((17, 17, DRUM - MID), (0, 0, (DRUM + MID) / 2), WHITE, bevel=0.15), 'de_vom'))
    o.append(box((18, 18, 0.5), (0, 0, DRUM - 0.3), STONE))
    o.append(name(lathe([(8, DRUM - 0.1), (8, DRUM + 0.8), (5.7, DRUM + 0.8), (5.7, DRUM + 7)], 32, WHITE, angle=30), 'trong'))
    for i in range(20):
        a = 2 * math.pi * (i + 0.5) / 20
        o.append(column(6.9 * math.cos(a), 6.9 * math.sin(a), DRUM + 0.8, 5.6, 0.36, 6))
        w = 2 * math.pi * i / 20
        g = arched(0.95, 4, 0, -5.8, DRUM + 1.5, PANE)
        pane.append(spin(g, w))
    o.append(name(lathe([(5.7, DRUM + 6.3), (7.5, DRUM + 6.4), (7.6, DRUM + 7.1), (7.9, DRUM + 7.3), (7.9, DRUM + 7.6), (6.4, DRUM + 7.7)], 32, STONE, angle=30), 'vanh'))
    o.append(name(lathe([(6.3, DRUM + 7.6), (6.3, DRUM + 9.6), (6.7, DRUM + 9.7), (6.7, DRUM + 10.1), (6.1, DRUM + 10.2)], 32, WHITE, angle=30), 'co'))
    for i in range(16):
        g = box((0.9, 0.2, 1.1), (0, -6.3, DRUM + 8.6), PANE)
        pane.append(spin(g, 2 * math.pi * i / 16))
    z0, R, H = DRUM + 10.1, 6.15, 8.0
    prof = [(R * math.cos(t) ** 0.92, z0 + H * math.sin(t)) for t in [math.pi / 2 * k / 9 for k in range(9)]] + [(1.25, z0 + H - 0.05)]
    prof = [p for p in prof if p[0] >= 1.25]
    o.append(name(lathe(prof, 32, COPPER, angle=60, shade=(0.86, 1.1)), 'vom'))
    for i in range(16):
        a = 2 * math.pi * i / 16
        v, f = [], []
        for r, zz in prof:
            for t in (-0.16, 0.16):
                v += [(r - 0.1, t, zz - 0.05), (r + 0.16, t, zz + 0.05)]
        for k in range(len(prof) - 1):
            p, q = 4 * k, 4 * k + 4
            f += [(p + 1, p + 3, q + 3, q + 1), (p, p + 1, q + 1, q), (p + 3, p + 2, q + 2, q + 3)]
        o.append(spin(mesh(v, f, COPPER2, angle=40, shade=(0.9, 1.1)), a))
    zt = z0 + H - 0.1
    o.append(name(lathe([(1.9, zt - 0.3), (1.9, zt + 0.2), (1.1, zt + 0.25), (1.1, zt + 0.4)], 12, WHITE, angle=30), 'long'))
    for i in range(8):
        a = 2 * math.pi * i / 8
        o.append(box((0.22, 0.22, 2.3), (1.05 * math.cos(a), 1.05 * math.sin(a), zt + 1.5), WHITE, rot=(0, 0, a)))
    glow.append(lathe([(0.75, zt + 0.4), (0.75, zt + 2.6)], 8, 0xffd894, shade=(1, 1)))
    o.append(lathe([(1.5, zt + 2.6), (1.5, zt + 2.85), (1.1, zt + 3.2), (0.4, zt + 4), (0.12, zt + 5.2), (0.1, zt + 7.4)], 12, COPPER, bottom=True, angle=50))
    o.append(lathe([(0.02, 0), (0.32, 0.32), (0.02, 0.64)], 8, GOLD, at=(0, 0, zt + 7.2), angle=80))
    return {'capitol': o, 'capitolPane': pane, 'capitolGlow': glow}
