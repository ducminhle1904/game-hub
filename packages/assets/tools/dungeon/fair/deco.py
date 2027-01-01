"""Quán hàng và trang trí của hội đêm, tầng 1. Mặt trước quay ra +Z của game.

| Node | Gốc | Ghi chú |
|---|---|---|
| stall_toy, stall_toy_glow | giữa chân quầy | quán đồ chơi: mái bạt sọc đỏ ngà dốc ra trước, chong chóng và tò he trên quầy; rộng 3,4, sâu 2,2, cao 3,1 m |
| stall_food, stall_food_glow | giữa chân quầy | quán bánh: mái lam hai dốc, chồng xửng hấp, nồi trên bếp lò; cùng cỡ |
| stall_lamp, stall_lamp_glow | chân cột giữa | quán đèn: dù tám cánh màu lục, treo đèn lồng, đèn ông sao, đèn cá chép; rộng 3,4, cao 3,4 m |
| lanterns, lanterns_glow | giữa dây, ngang hai đầu móc | dây năm đèn dài 6 m theo trục X, võng 0,7 m; hai đầu ở (±3; 0; 0), treo ở y từ 3,6 |
| flagpole | chân cột | cột cờ hội cao 5,4 m, đế đá, chóp vàng; móc cờ ở (0,06; 5,0; 0) |
| flag | mép trên bên cột | cờ hội vuông 1,7 m nhiều màu, rìa răng cưa, bay về +X; xoay quanh Y cho phất |
| pennant | chân cột | cờ phướn: cần tre cong cao 4,6 m, dải vải dài đuôi én |
| fair_gate, fair_gate_glow | giữa chân cổng | cổng hội: lọt lòng 4,8 m, cao 5 m, mặt trời giữa xà, bốn đèn lồng |
| mask_rack | giữa chân giá | giá tre treo bốn mặt nạ, rộng 2,3, cao 2,5 m |
| hide_rack | giữa chân giá | giá căng da, rộng 2,8, cao 2,9 m, ngả ra sau 14 độ |
| hide | như hide_rack | tấm da cọp có đầu, ẩn đi khi người áo trắng lấy mất |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _masks import *

INDIGO, INDIGO_L, TEAL, TEAL_L, ORANGE, TIGER, TIGER_L = 0x3c5a9c, 0x6f93d0, 0x2f8f88, 0x66c4b0, 0xf08a3c, 0xe8923a, 0xf8e6c4

ON = {**{f'toy_post{i}': ['ground'] for i in range(4)}, 'toy_roof': ['toy_bar0', 'toy_bar1'], 'toy_bar0': ['toy_post0', 'toy_post1'], 'toy_bar1': ['toy_post2', 'toy_post3'], 'toy_top': ['toy_box'], 'toy_box': ['ground'],
      **{f'food_post{i}': ['ground'] for i in range(4)}, 'food_ridge': ['food_king0', 'food_king1'], 'food_box': ['ground'], 'food_top': ['food_box'], 'steamer0': ['food_top'], 'steamer1': ['steamer0'], 'steamer2': ['steamer1'], 'stove': ['ground'], 'pot': ['stove'],
      'mast': ['ground', 'dome'], 'lamp_top': ['mast'], 'string': ['hang0', 'hang1', 'hang2', 'hang3', 'hang4'], 'flag_base': ['ground'], 'flag_pole': ['flag_base'], 'rod': ['pen_base'], 'pen_base': ['ground'],
      'gate_l': ['ground', 'gate_beam'], 'gate_r': ['ground', 'gate_beam'], 'sun': ['gate_beam'], 'rack_l': ['ground', 'rack_hi', 'rack_lo'], 'rack_r': ['ground', 'rack_hi', 'rack_lo'],
      'frame_l': ['ground', 'frame_hi', 'frame_lo'], 'frame_r': ['ground', 'frame_hi', 'frame_lo']}


def cloth_roof(name, w, a, b, colors, cols=8, sag=0.1, lip=0.28):
    """Tấm bạt sọc dốc từ cạnh b (cao, sau) xuống a (thấp, trước): a, b = (y, z). Mép trước rủ diềm vỏ sò."""
    def f(u, v):
        t = v
        return (-w / 2 + w * u, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * math.sin(math.pi * t))
    side = 1 if a[0] < b[0] else -1  # mặt ngoài phải quay lên dù mái dốc về phía nào
    F = f if side > 0 else (lambda u, v: f(1 - u, v))
    col = lambda i, p: colors[i % cols % 2]
    out = [named(name, grid(cols, 3, F, col, back=lambda i, p: [c * 0.62 for c in lin(colors[i % cols % 2])], angle=30, shade=(0.95, 1.08)))]
    for i in range(cols):
        x0, x1 = -w / 2 + w * i / cols, -w / 2 + w * (i + 1) / cols
        k = i if side > 0 else cols - 1 - i
        y, z = a[0], a[1] + 0.01
        pts = [(x0, y, z), (x0, y, z - lip * 0.6), ((x0 + x1) / 2, y, z - lip), (x1, y, z - lip * 0.6), (x1, y, z)]
        out.append(sheet(pts, colors[k % 2]))
    return out


def counter(tag, w, d, h, color, trim, front=-0.75):
    out = [named(f'{tag}_box', box((w, d, h - 0.08), (0, front, (h - 0.08) / 2), color)), named(f'{tag}_top', box((w + 0.16, d + 0.16, 0.09), (0, front, h - 0.04), WOOD_L)), box((w - 0.24, 0.04, h * 0.55), (0, front - d / 2 - 0.015, h * 0.46), trim)]
    return out


def pinwheel(at, r, colors, stick=0.5):
    """Chong chóng bốn cánh quay mặt ra trước."""
    x, y, z = at
    out = [limb([(x, y + 0.02, z - stick), (x, y + 0.02, z)], [0.02, 0.018], 4, WOOD_D)]
    for i in range(6):
        a = 2 * math.pi * i / 6 + 0.2
        P = lambda q, k: (x + k * r * math.cos(a + q), y - 0.03 - 0.05 * (q > 0.3), z + k * r * math.sin(a + q))
        out.append(sheet([P(0, 0.05), P(0, 1), P(0.75, 0.8)], colors[i % len(colors)]))
    out.append(box((0.07, 0.09, 0.07), (x, y - 0.02, z), GOLD))
    return out


def stall_toy():
    out, glow = [], []
    F, B, W = -0.72, 1.12, 1.55
    for i, (x, y, h) in enumerate(((-W, F, 2.45), (W, F, 2.45), (-W, B, 2.95), (W, B, 2.95))):
        out += bamboo((x, y, 0), (x, y, h), 0.07, name=f'toy_post{i}')
    for i, (y, z) in enumerate(((F, 2.44), (B, 2.92))):
        out.append(named(f'toy_bar{i}', limb([(-W - 0.12, y, z), (W + 0.12, y, z)], [0.055, 0.055], 5, BAM_D)))
    out += cloth_roof('toy_roof', 3.4, (-1.02, 2.42), (1.28, 3.02), (RED, CREAM), 8)
    out += counter('toy', 2.8, 0.8, 0.95, WOOD, RED)
    for i, x in enumerate((-0.9, 0, 0.9)):
        out.append(disc(0.2, (x, -1.175, 0.45), GOLD, 0.03, 8))
    for i, (x, c) in enumerate(((-1.15, (RED, GOLD)), (-0.62, (INDIGO_L, CREAM)), (-0.1, (0xf08ab0, GOLD)))):
        out += pinwheel((x, -0.7 - 0.1 * (i % 2), 1.62 + 0.1 * (i % 2)), 0.27, c, 0.8)
    # tò he cắm trên khay: thú bột nhiều màu
    out.append(box((0.95, 0.42, 0.12), (0.78, -0.8, 1.0), WOOD_D))
    for i, c in enumerate((0xf0d040, 0x62b860, 0xe85a8a, 0x58a8e0)):
        x, y = 0.45 + i * 0.22, -0.8 + 0.12 * (-1) ** i
        out += [limb([(x, y, 1.02), (x, y, 1.34)], [0.016, 0.016], 3, WOOD_L), ball(0.085, (x, y, 1.36), c, s=(1, 0.8, 1.15), n=5, m=3), ball(0.06, (x, y - 0.03, 1.47), c, n=4, m=3)]
    out.append(box((3.06, 0.06, 1.3), (0, 1.12, 1.5), 0x8e5a50))
    out += put(KINDS['fox'](), (0, 1.05, 1.78), (-0.1, 0, 0), 0.6)
    for x, c in ((-0.85, GOLD), (0.85, 0x66b88a)):  # quạt giấy
        out += [prism([(0, 0)] + [(0.42 * math.cos(math.pi * i / 6), 0.42 * math.sin(math.pi * i / 6)) for i in range(7)], 0.04, lambda i, p, c=c: c if i < 2 else RED, at=(x, 1.075, 1.6)), prism([(0, 0)] + [(0.2 * math.cos(math.pi * i / 4), 0.2 * math.sin(math.pi * i / 4)) for i in range(5)], 0.04, CREAM, at=(x, 1.045, 1.6))]
    for x in (-1.5, 1.5):
        out += lantern((x, -1.0, 2.34), 0.2, 0.42, glow, tassel=False)
    return out, glow


def stall_food():
    out, glow = [], []
    W = 1.5
    for i, (x, y) in enumerate(((-W, -0.73), (W, -0.73), (-W, 1.17), (W, 1.17))):
        out.append(named(f'food_post{i}', box((0.13, 0.13, 2.3), (x, y, 1.15), WOOD_D)))
    for i, x in enumerate((-W, W)):
        out += [box((0.12, 2.1, 0.12), (x, 0.22, 2.28), WOOD_D), named(f'food_king{i}', box((0.11, 0.11, 0.7), (x, 0.22, 2.6), WOOD_D))]
    out.append(named('food_ridge', limb([(-1.75, 0.22, 2.98), (1.75, 0.22, 2.98)], [0.07, 0.07], 5, GOLD_D)))
    for s in (-1, 1):
        out += cloth_roof(f'food_roof{s}', 3.3, (0.22 + s * 1.28, 2.26), (0.22, 3.0), (INDIGO, INDIGO_L), 6, 0.08, 0.24)
    out += counter('food', 1.75, 0.8, 0.95, WOOD, INDIGO)
    for o in out[-3:]:
        o.location.x = -0.5
    # chồng xửng tre
    for i in range(3):
        out.append(named(f'steamer{i}', lathe([(0.34, 0), (0.36, 0.03), (0.36, 0.17), (0.33, 0.2)], 8, lambda k, p: BAM if p.z < 0.14 else BAM_D, at=(-0.95, -0.7, 0.948 + i * 0.2), bottom=True, angle=30)))
    for i, (x, y) in enumerate(((-0.12, 0.02), (0.1, 0.1), (0.05, -0.13))):
        out.append(ball(0.13, (-0.95 + x, -0.7 + y, 1.57), 0xfff6e8, s=(1, 1, 0.8), n=7, m=4))
    for i, x in enumerate((-0.3, 0.02, 0.28)):
        out += [lathe([(0.06, 0), (0.13, 0.09)], 7, (INDIGO_L, CREAM, INDIGO_L)[i], at=(x, -0.84 + 0.12 * (i % 2), 0.945), bottom=True, angle=30), ball(0.085, (x, -0.84 + 0.12 * (i % 2), 1.03), (0xf4d890, 0x9ccf6a, ORANGE)[i], s=(1, 1, 0.6), n=6, m=3)]
    # lò đất và nồi
    out += [named('stove', lathe([(0.36, 0), (0.42, 0.1), (0.4, 0.5), (0.32, 0.62)], 9, 0xb0583e, at=(1.0, -0.7, 0), bottom=True, angle=35)), named('pot', lathe([(0.24, 0.6), (0.4, 0.74), (0.42, 0.92), (0.36, 1.02), (0.3, 1.0)], 8, lambda i, p: 0xf0dca8 if i >= 32 else 0x4c4a58, at=(1.0, -0.7, 0), bottom=True, angle=35)),
            box((0.3, 0.1, 0.2), (1.0, -1.085, 0.26), INK)]
    glow.append(prism([(-0.11, 0), (0.11, 0), (0.07, 0.11), (0.02, 0.07), (-0.04, 0.13)], 0.03, WHITE, at=(1.0, -1.145, 0.18), shade=FLAT))
    out.append(box((3.0, 0.06, 1.1), (0, 1.17, 1.4), 0x5a6a92))
    for i, x in enumerate((-1.0, -0.35, 0.3, 0.95)):
        out.append(sheet([(x - 0.24, 1.13, 1.95), (x - 0.24, 1.13, 1.25), (x, 1.13, 1.12), (x + 0.24, 1.13, 1.25), (x + 0.24, 1.13, 1.95)], (RED, CREAM)[i % 2], 0.02))
    out += lantern((-1.5, -1.03, 2.16), 0.2, 0.42, glow, tassel=False) + lantern((1.5, -1.03, 2.16), 0.2, 0.42, glow, tassel=False)
    return out, glow


def star(at, r, glow):
    """Đèn ông sao: sao năm cánh trong vòng tre."""
    x, y, z = at
    pts = [((r if i % 2 == 0 else r * 0.42) * math.sin(math.pi * i / 5), (r if i % 2 == 0 else r * 0.42) * math.cos(math.pi * i / 5)) for i in range(10)][::-1]
    glow.append(prism(pts, 0.1, WHITE, at=(x, y, z), shade=FLAT))
    return [tube([(x + r * 1.06 * math.cos(2 * math.pi * i / 12), y, z + r * 1.06 * math.sin(2 * math.pi * i / 12)) for i in range(12)], 0.03, 4, ORANGE, closed=True), stroke([(px * 1.02, pz * 1.02) for px, pz in pts], 0.035, RED, at=(x, y - 0.06, z), depth=0.03, closed=True)]


def carp(at, k, glow):
    """Đèn cá chép nhìn nghiêng."""
    x, y, z = at
    glow.append(ball(0.2 * k, (x, y, z), WHITE, s=(1.7, 0.8, 1), n=8, m=5, shade=FLAT))
    out = [ball(0.2 * k, (x - 0.24 * k, y, z), ORANGE, s=(0.85, 0.9, 0.98), n=7, m=4), ball(0.05 * k, (x - 0.3 * k, y - 0.16 * k, z + 0.06 * k), INK, n=5, m=3), prism([(-0.12, 0.15), (0.16, 0.15), (0.1, 0.36), (-0.08, 0.3)], 0.05, RED, at=(x, y, z))]
    for s in (-1, 1):
        out.append(prism([(0.26, 0.0), (0.66, s * 0.28), (0.5, 0.0)][::s], 0.05, RED, at=(x, y, z)))
    return out


def stall_lamp():
    out, glow, n, R = [], [], 8, 1.7
    out += [named('mast', limb([(0, 0.1, 0), (0, 0.1, 3.3)], [0.09, 0.07], 7, WOOD_D)), ball(0.12, (0, 0.1, 3.36), GOLD, s=(1, 1, 1.3), n=6, m=4)]
    # dù: mép giữa hai nan võng lên
    def f(u, v):
        a = 2 * math.pi * u
        return (R * (1 - v) * math.cos(a), 0.1 + R * (1 - v) * 0.86 * math.sin(a), 2.42 + 0.82 * v ** 0.8)
    out.append(named('dome', grid(n, 3, f, lambda i, p: (TEAL, TEAL_L)[i % n % 2], wrap=True, back=0x1f5a58, angle=25, shade=(0.92, 1.1))))
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        P = lambda a, z: (R * math.cos(a), 0.1 + R * 0.86 * math.sin(a), z)
        am = (a0 + a1) / 2
        q = R * math.cos(math.pi / n)
        out.append(sheet([P(a0, 2.43), P(a0, 2.25), (q * math.cos(am), 0.1 + q * 0.86 * math.sin(am), 2.1), P(a1, 2.25), P(a1, 2.43)][::-1], CREAM if i % 2 else GOLD))
    out += [named('lamp_top', lathe([(0.95, 0.78), (1.02, 0.82), (1.0, 0.9)], 10, WOOD_L, at=(0, 0.1, 0), bottom=True, angle=30)), lathe([(0.5, 0), (0.4, 0.2), (0.36, 0.8)], 8, TEAL, at=(0, 0.1, 0), bottom=True, top=False, angle=30)]
    # khung treo đèn ngay dưới mép dù
    for i, (x, kind) in enumerate(((-1.25, 'l'), (-0.42, 's'), (0.45, 'c'), (1.25, 'l'))):
        y = 0.1 - math.sqrt(max(0, 1 - (x / R) ** 2)) * R * 0.86 + 0.12
        z = 2.34
        if kind == 'l':
            out += lantern((x, y, z), 0.23, 0.46, glow, shell=(RED, INDIGO)[i > 0], tassel=False)
        else:
            out.append(limb([(x, y, z + 0.02), (x, y, z - 0.22)], [0.015, 0.015], 4, INK))
            out += star((x, y, z - 0.54), 0.3, glow) if kind == 's' else carp((x, y, z - 0.44), 0.95, glow)
    # đèn bày trên bàn
    for i, (x, y, c) in enumerate(((-0.55, -0.3, RED), (0.1, -0.55, GOLD), (0.62, -0.25, 0xe86a98))):
        out += lantern((x, y, 1.365), 0.2, 0.36, glow, shell=c, tassel=False)
    return out, glow


def lanterns():
    out, glow, L, n = [], [], 6.0, 8
    z = lambda x: -0.7 * (1 - (2 * x / L) ** 2)
    out.append(named('string', limb([(-L / 2 + L * i / n, 0, z(-L / 2 + L * i / n)) for i in range(n + 1)], [0.028] * (n + 1), 3, INK, angle=80)))
    for i, x in enumerate((-2.25, -1.12, 0, 1.12, 2.25)):
        big = i % 2 == 0
        out += lantern((x, 0, z(x)), 0.3 if big else 0.23, 0.6 if big else 0.44, glow, n=8, shell=(RED, ORANGE)[i % 2], name=f'hang{i}')
    for i in range(6):
        x = -2.7 + i * 1.08
        out.append(sheet([(x - 0.15, 0, z(x - 0.15) + 0.01), (x + 0.15, 0, z(x + 0.15) + 0.01), (x, 0, z(x) - 0.34)][::-1], (GOLD, 0x66b88a, 0xf08ab0)[i % 3]))
    return out, glow


def flagpole():
    out = [named('flag_base', lathe([(0.55, 0), (0.55, 0.16), (0.38, 0.22), (0.34, 0.42), (0.2, 0.46)], 8, lambda i, p: STONE_D if p.z < 0.2 else STONE, bottom=True, angle=30)), named('flag_pole', limb([(0, 0, 0.4), (0, 0, 5.2)], [0.085, 0.055], 7, RED)), ball(0.13, (0, 0, 5.3), GOLD, s=(1, 1, 1.5), n=6, m=5)]
    for z in (0.7, 2.6):
        out.append(lathe([(0.1, z), (0.1, z + 0.1)], 6, GOLD, bottom=True, angle=30))
    for z in (5.0, 3.36):
        out.append(tube([(0.01 + 0.06 * math.cos(a), 0, z + 0.06 * math.sin(a)) for a in [2 * math.pi * i / 6 for i in range(6)]], 0.02, 4, GOLD_D, closed=True))
    return out


def flag():
    """Cờ hội: bốn lớp vuông lồng nhau, rìa răng cưa ba phía. Gợn nhẹ để không phẳng lì."""
    n, S = 7, 1.5
    wave = lambda x, z: 0.09 * math.sin(x * 3.4 + z * 0.8) * min(1, x)
    P = lambda x, z: (x, wave(x, z), z)
    tone = (RED, GOLD, INDIGO, CREAM)
    f = lambda u, v: P(0.06 + S * u, -S * (1 - v))
    col = lambda i, p: tone[3 - min(i % n, n - 1 - i % n, i // n, n - 1 - i // n)]
    out = [named('cloth', grid(n, n, f, col, back=col, angle=60, shade=(0.95, 1.05)))]
    for i in range(6):
        a, b = S * i / 6, S * (i + 1) / 6
        m = (a + b) / 2
        for q in ([P(0.06 + a, 0), P(0.06 + b, 0), P(0.06 + m + 0.04, 0.2)], [P(0.06 + b, -S), P(0.06 + a, -S), P(0.06 + m + 0.04, -S - 0.2)], [P(0.06 + S, -b), P(0.06 + S + 0.24, -m), P(0.06 + S, -a)]):
            out.append(sheet(q, RED if i % 2 else 0xf08a86))
    return out


def pennant():
    out = [named('pen_base', lathe([(0.32, 0), (0.3, 0.14), (0.16, 0.26)], 7, STONE, bottom=True, angle=30)), named('rod', limb([(0, 0, 0.1), (0, 0, 2.6), (0.03, 0, 3.9), (0.2, 0, 4.45), (0.55, 0, 4.6), (0.95, 0, 4.42)], [0.06, 0.055, 0.045, 0.036, 0.028, 0.016], 6, BAM))]
    def f(u, v):
        z = 4.48 - 3.3 * (1 - v)
        return (0.28 + 0.62 * u + 0.1 * math.sin(v * 4), 0.1 * math.sin((1 - v) * 7 + u), z + 0.02 * u)
    col = lambda i, p: GOLD if i % 3 != 1 else RED if (i // 3) % 3 else CREAM
    out.append(named('strip', grid(3, 9, f, col, back=col, angle=60, shade=(0.9, 1.08))))
    b0, b1 = Vector(f(0, 0)), Vector(f(1, 0))
    for a, b, d in ((b0, b0.lerp(b1, 0.5), -0.06), (b0.lerp(b1, 0.5), b1, 0.06)):
        out.append(sheet([b + Vector((0, 0, 0.005)), a + Vector((0, 0, 0.005)), (a + b) / 2 + Vector((d, 0, -0.5))], RED))
    out.append(limb([(0.24, 0, 4.47), (0.94, 0, 4.47)], [0.025, 0.025], 4, WOOD_D))
    return out


def gate():
    out, glow = [], []
    for s, t in ((-1, 'l'), (1, 'r')):
        x = s * 2.7
        out += bamboo((x, 0, 0), (x, 0, 4.1), 0.13, step=1.3, n=6, name=f'gate_{t}') + [limb([(x + s * 0.3, 0.12, 0), (x + s * 0.24, 0.12, 4.5)], [0.1, 0.09], 5, BAM_D, angle=50)]
        out += [lathe([(0.5, 0), (0.46, 0.34), (0.34, 0.4)], 8, STONE, at=(x + s * 0.14, 0.06, 0), bottom=True, angle=30), lathe([(0.19, 1.2), (0.19, 1.5)], 8, RED, at=(x, 0, 0), bottom=False, angle=30), lathe([(0.19, 2.6), (0.19, 2.9)], 8, RED, at=(x, 0, 0), bottom=True, angle=30)]
        # dải phướn hai bên cột
        g = lambda u, v, x=x, s=s: (x + s * 0.32 + 0.5 * (u - 0.5), -0.24 + 0.05 * math.sin(v * 9), 1.1 + 2.5 * v)
        col = lambda i, p: GOLD if i % 3 != 1 else (RED if (i // 3) % 2 else RED_D)
        out += [grid(3, 5, g, col, back=RED_D, angle=60), box((0.62, 0.06, 0.06), (x + s * 0.32, -0.22, 3.62), WOOD_D), limb([(x + s * 0.28, 0.1, 3.62), (x + s * 0.3, -0.24, 3.62)], [0.03, 0.03], 4, WOOD_D)]
        out += lantern((s * 1.5, 0, 3.42), 0.28, 0.56, glow) + lantern((s * 3.35, -0.05, 3.95), 0.24, 0.48, glow, tassel=False)
    out += [named('gate_beam', box((7.2, 0.22, 0.24), (0, 0, 4.06), RED)), box((5.9, 0.16, 0.14), (0, 0, 3.48), RED_D)]
    for i in range(4):
        x = -2.1 + i * 1.4
        out.append(box((0.09, 0.1, 0.4), (x, 0, 3.75), GOLD_D))
    # vòm vải cong hai tầng trên xà và vầng mặt trời
    arc = lambda r0, r1, k: [(r0 * math.cos(a), k * r0 * math.sin(a)) for a in [math.pi * i / 10 for i in range(11)]] + [(r1 * math.cos(a), k * r1 * math.sin(a)) for a in [math.pi * (10 - i) / 10 for i in range(11)]]
    for r0, r1, c, y in ((2.5, 2.1, INDIGO, 0.0), (2.1, 1.7, GOLD, -0.02), (1.7, 1.2, RED, -0.04)):
        q = arc(r0, r1, 0.42)
        v = [(x, yy + y, 4.14 + z) for yy in (-0.08, 0.08) for x, z in q]
        f = []
        for i in range(10):
            a, b, c1, d = i, i + 1, 20 - i, 21 - i
            f += [(b, a, d, c1)[::-1], (b + 22, a + 22, d + 22, c1 + 22), (a, b, b + 22, a + 22)[::1]]
        out.append(mesh(v, [tuple(reversed(t)) if j % 3 != 2 else t for j, t in enumerate(f)], c, angle=25))
    out += [named('sun', disc(0.78, (0, -0.05, 4.5), CREAM, 0.16, 14)), disc(0.58, (0, -0.15, 4.5), RED, 0.06, 14), disc(0.2, (0, -0.2, 4.5), GOLD, 0.06, 8)]
    for i in range(8):
        a = math.pi * 2 * i / 8
        out.append(prism([(-0.07, 0.27), (0.07, 0.27), (0, 0.52)], 0.05, GOLD, at=(0, -0.19, 4.5), rot=(0, a, 0)))
    for i, x in enumerate((-2.9, -1.9, 1.9, 2.9)):
        out += [limb([(x, 0, 4.15), (x, 0, 5.1)], [0.03, 0.025], 4, WOOD_D), sheet([(x, 0, 5.05), (x, 0, 4.62), (x + 0.6, 0.05, 4.84)], (GOLD, 0x66b88a, 0xf08ab0, INDIGO_L)[i])]
    return out, glow


def mask_rack():
    out = []
    for s, t in ((-1, 'l'), (1, 'r')):
        out += bamboo((s * 1.05, 0.1, 0.0015), (s * 1.0, 0.1, 2.5), 0.06, name=f'rack_{t}')
        out.append(limb([(s * 1.02, 0.1, 1.5), (s * 1.1, 0.75, 0.03)], [0.045, 0.05], 5, BAM_D))
    for t, z in (('hi', 2.28), ('lo', 1.3)):
        out.append(named(f'rack_{t}', limb([(-1.2, 0.1, z), (1.2, 0.1, z)], [0.05, 0.05], 5, BAM_D)))
    order = (('fox', {}), ('ogre', {}), ('jolly', {}), ('fox', {'body': 0xf0a04a}))
    for i, (k, o) in enumerate(order):
        x, z = (-0.5, 0.5)[i % 2], (1.98, 0.98)[i // 2]
        out += put(KINDS[k](**o), (x, 0.0, z), (-0.16, 0, 0), 0.74)
        out.append(limb([(x, 0.1, z + 0.3), (x, 0.08, z - 0.05)], [0.02, 0.02], 4, INK))
    return out


def tiger_hide():
    tilt_ = 0.25
    half = [(0, -1.05), (0.3, -1.0), (0.52, -1.28), (0.9, -1.42), (1.02, -1.2), (0.78, -0.98), (0.66, -0.55), (0.7, 0.0), (0.68, 0.38), (1.12, 0.5), (1.3, 0.74), (1.14, 0.98), (0.72, 0.92), (0.4, 0.98), (0, 1.0)]
    ring = half + [(-x, z) for x, z in reversed(half[1:-1])]
    out = [named('pelt', prism([(x * 1.06, z * 1.04) for x, z in ring], 0.05, TIGER_L, at=(0, 0.0, 0))), prism(ring, 0.05, TIGER, at=(0, -0.03, 0))]
    for z, w in ((-0.78, 0.5), (-0.45, 0.56), (-0.12, 0.6), (0.2, 0.58), (0.5, 0.62)):
        for s in (-1, 1):
            p = [(0.1, z + 0.02), (w, z - 0.13), (w * 0.72, z + 0.06), (0.14, z + 0.1)]
            out.append(prism([(s * x, q) for x, q in (p if s > 0 else reversed(p))], 0.03, INK, at=(0, -0.06, 0)))
    for s in (-1, 1):
        for p in ([(0.84, 0.62), (1.1, 0.66), (0.98, 0.84)], [(0.66, -1.2), (0.86, -1.22), (0.72, -1.1)]):
            out.append(prism([(s * x, q) for x, q in (p if s > 0 else reversed(p))], 0.03, INK, at=(0, -0.06, 0)))
    out.append(limb([(0, -0.03, -1.02), (0.06, -0.08, -1.4), (-0.08, -0.06, -1.75)], [0.09, 0.08, 0.05], 5, lambda i, p: INK if p.z < -1.6 or -1.35 < p.z < -1.2 else TIGER))
    # đầu cọp bẹt treo trên cùng
    head = [ball(0.42, (0, -0.12, 0), TIGER, s=(1.1, 0.62, 0.95), n=8, m=5), ball(0.22, (0, -0.36, -0.14), TIGER_L, s=(1.25, 0.8, 0.8), n=7, m=4), ball(0.07, (0, -0.53, -0.06), 0xd0607a, n=5, m=3)]
    for s in (-1, 1):
        head += [ball(0.15, (s * 0.36, -0.06, 0.32), TIGER, s=(1, 0.6, 1), n=5, m=3), ball(0.08, (s * 0.36, -0.14, 0.31), TIGER_L, s=(1, 0.6, 1), n=4, m=3), limb([(s * 0.1, -0.37, 0.07), (s * 0.3, -0.31, 0.12)], [0.035, 0.03], 4, INK), limb([(s * 0.13, -0.45, -0.26), (s * 0.13, -0.47, -0.42)], [0.045, 0], 4, CREAM)]
        for p in ([(0.26, 0.02), (0.46, -0.06), (0.44, 0.04)], [(0.06, 0.24), (0.16, 0.24), (0.1, 0.4)]):
            head.append(prism([(s * x, q) for x, q in (p if s > 0 else reversed(p))], 0.14, INK, at=(0, -0.3 if p[0][0] < 0.2 else -0.16, 0)))
    out += put(head, (0, -0.02, 1.12), (0.1, 0, 0), 1.0)
    return put(out, (0, -0.14, 1.52), (-tilt_, 0, 0))


def hide_rack():
    out = []
    at = lambda x, z: (x, -0.1 + (z - 1.52) * math.tan(0.25) * 1.0 + 0.03, z)
    for s, t in ((-1, 'l'), (1, 'r')):
        a, b = at(s * 1.42, 0.0208), at(s * 1.38, 2.95)
        out.append(named(f'frame_{t}', limb([a, b], [0.085, 0.07], 6, WOOD)))
        out.append(limb([at(s * 1.4, 2.0), (s * 1.45, 1.15, 0)], [0.05, 0.055], 5, WOOD_D))
        out.append(ball(0.1, b, CREAM, n=6, m=4))
        for z0, z1, x1 in ((2.55, 2.28, 1.12), (0.55, 0.3, 0.9), (1.75, 1.52, 0.66)):
            p, q = at(s * 1.4, z0), at(s * x1, z1)
            out.append(limb([p, (q[0], q[1] - 0.03, q[2])], [0.022, 0.022], 4, CREAM))
    out += [named('frame_hi', limb([at(-1.55, 2.78), at(1.55, 2.78)], [0.07, 0.07], 6, WOOD)), named('frame_lo', limb([at(-1.5, 0.16), at(1.5, 0.16)], [0.06, 0.06], 6, WOOD))]
    return out


def build():
    a, ag = stall_toy()
    b, bg = stall_food()
    c, cg = stall_lamp()
    l, lg = lanterns()
    g, gg = gate()
    return {'stall_toy': a, 'stall_toy_glow': ag, 'stall_food': b, 'stall_food_glow': bg, 'stall_lamp': c, 'stall_lamp_glow': cg, 'lanterns': l, 'lanterns_glow': lg, 'flagpole': flagpole(), 'flag': flag(), 'pennant': pennant(),
            'fair_gate': g, 'fair_gate_glow': gg, 'mask_rack': mask_rack(), 'hide_rack': hide_rack(), 'hide': tiger_hide()}
