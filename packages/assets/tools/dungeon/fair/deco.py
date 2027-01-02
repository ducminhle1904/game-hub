"""Quán hàng và trang trí của hội đêm, tầng 1. Mặt trước quay ra +Z của game.

| Node | Gốc | Ghi chú |
|---|---|---|
| stall_toy, stall_toy_glow | giữa chân quầy | quán yatai bán đồ chơi: mái bạt sọc đỏ ngà dốc ra trước, rèm noren chàm có huy hiệu cáo, chong chóng và dango trên quầy, vách sau treo mặt nạ, quạt; rộng 3,4, sâu 2,5, cao 3 m |
| stall_food, stall_food_glow | giữa chân quầy | quán yatai bán bánh: mái chàm ngà hai dốc, rèm noren đỏ son, chồng xửng hấp, nồi trên bếp lò; cùng cỡ |
| stall_lamp, stall_lamp_glow | chân cột giữa | quán đèn: dù giấy đỏ son có vành ngà, treo đèn giấy tròn, đèn mặt cáo, đèn cá vàng; rộng 3,4, cao 3,5 m |
| lanterns, lanterns_glow | giữa dây, ngang hai đầu móc | dây năm đèn giấy tròn, xen giấy shide trắng, dài 6 m theo trục X, võng 0,7 m; hai đầu ở (±3; 0; 0), treo ở y từ 3,6 |
| flagpole | chân cột | cột cờ đỏ son cao 5,5 m, đế đá, chóp vàng có chong chóng tên; móc cờ ở (0,06; 5,0; 0) |
| flag | mép trên bên cột | ba cờ cá chép (đen, đỏ, hồng) dài 1,7 m xếp dọc, bay về +X; xoay quanh Y cho phất |
| pennant | chân cột | cờ dọc nobori: cột đen cao 4,6 m, xà ngắn trên đỉnh, dải vải dài có huy hiệu cáo và sóng chàm ở chân |
| fair_gate, fair_gate_glow | giữa chân cổng | cổng torii đỏ son của hội: lọt lòng 4,8 m, xà dưới cao 3,4 m, cao 5,2 m, dây thiêng và bốn đèn giấy |
| mask_rack | giữa chân giá | giá tre treo bốn mặt nạ, rộng 2,3, cao 2,5 m |
| hide_rack | giữa chân giá | giá căng da, rộng 2,8, cao 2,9 m, ngả ra sau 14 độ |
| sakura, sakura_top | gốc cây | anh đào cao 5,6 m: thân cong sẫm, tán hồng rộng 5 m từ độ cao 2,4 m. Đã tô màu thật, nhân trắng; khác `*_top` của forest.glb |
| hide | như hide_rack | tấm da cọp có đầu, ẩn đi khi người áo trắng lấy mất |
"""
import sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parents[1] / 'beasts')]
from _masks import *
from _pelt import racked
from forest._wood import lump, taper

INDIGO, INDIGO_L, ORANGE = 0x3c5a9c, 0x6f93d0, 0xf08a3c

ON = {**{f'toy_post{i}': ['ground'] for i in range(4)}, 'toy_roof': ['toy_bar0', 'toy_bar1'], 'toy_bar0': ['toy_post0', 'toy_post1'], 'toy_bar1': ['toy_post2', 'toy_post3'], 'toy_top': ['toy_box'], 'toy_box': ['ground'],
      **{f'food_post{i}': ['ground'] for i in range(4)}, 'food_ridge': ['food_king0', 'food_king1'], 'food_box': ['ground'], 'food_top': ['food_box'], 'steamer0': ['food_top'], 'steamer1': ['steamer0'], 'steamer2': ['steamer1'], 'stove': ['ground'], 'pot': ['stove'],
      'mast': ['ground', 'dome'], 'lamp_top': ['mast'], 'string': ['hang0', 'hang1', 'hang2', 'hang3', 'hang4'], 'flag_base': ['ground'], 'flag_pole': ['flag_base'], 'rod': ['pen_base'], 'pen_base': ['ground'],
      'gate_l': ['ground', 'gate_nuki', 'gate_shimaki'], 'gate_r': ['ground', 'gate_nuki', 'gate_shimaki'], 'gate_kasagi': ['gate_shimaki'], 'gate_plaque': ['gate_nuki', 'gate_shimaki'], 'gate_rope': ['gate_l', 'gate_r'], 'bole': ['ground'], 'rack_l': ['ground', 'rack_hi', 'rack_lo'], 'rack_r': ['ground', 'rack_hi', 'rack_lo'],
      'frame_l': ['ground', 'frame_hi', 'frame_lo'], 'frame_r': ['ground', 'frame_hi', 'frame_lo']}


def cloth_roof(name, w, a, b, colors, cols=8, sag=0.1):
    """Tấm bạt sọc dốc từ cạnh b (cao, sau) xuống a (thấp, trước): a, b = (y, z)."""
    def f(u, v):
        return (-w / 2 + w * u, a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v - sag * math.sin(math.pi * v))
    F = f if a[0] < b[0] else (lambda u, v: f(1 - u, v))  # mặt ngoài phải quay lên dù mái dốc về phía nào
    tone = lambda i: colors[i % cols % 2]
    return [named(name, grid(cols, 3, F, lambda i, p: tone(i), back=lambda i, p: [c * 0.62 for c in lin(tone(i))], angle=30, shade=(0.95, 1.08)))]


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
        out.append(named(f'toy_post{i}', box((0.12, 0.12, h), (x, y, h / 2), WOOD_D)))
    for i, (y, z) in enumerate(((F, 2.44), (B, 2.92))):
        out.append(named(f'toy_bar{i}', limb([(-W - 0.12, y, z), (W + 0.12, y, z)], [0.055, 0.055], 5, BAM_D)))
    out += cloth_roof('toy_roof', 3.4, (-1.02, 2.42), (1.28, 3.02), (SON, CREAM), 8)
    out += noren(-1.62, 1.62, -1.02, 2.43, 0.46, 6, (INDIGO,), CREAM)
    out += counter('toy', 2.8, 0.8, 0.95, WOOD, SON)
    for i, x in enumerate((-0.9, 0, 0.9)):
        out.append(crest((x, -1.185, 0.45), 0.42, CREAM, SON))
    for i, (x, c) in enumerate(((-1.15, (RED, GOLD)), (-0.62, (INDIGO_L, CREAM)), (-0.1, (0xf08ab0, GOLD)))):
        out += pinwheel((x, -0.7 - 0.1 * (i % 2), 1.62 + 0.1 * (i % 2)), 0.27, c, 0.8)
    # dango ba viên và kẹo táo cắm trên khay
    out.append(box((0.95, 0.42, 0.12), (0.78, -0.8, 1.0), LACQ))
    for i in range(4):
        x, y = 0.45 + i * 0.22, -0.8 + 0.12 * (-1) ** i
        out.append(limb([(x, y, 1.02), (x, y, 1.3)], [0.016, 0.016], 3, WOOD_L))
        out += [ball(0.07, (x, y, 1.24 + 0.115 * k), c, n=5, m=3) for k, c in enumerate((0x9ccf7a, 0xfff6ea, SAKURA))] if i % 2 else [ball(0.12, (x, y, 1.36), SON, n=6, m=4)]
    out.append(box((3.06, 0.06, 1.3), (0, 1.12, 1.5), 0x8e5a50))
    out += put(KINDS['fox'](), (0, 1.05, 1.78), (-0.1, 0, 0), 0.6)
    for x, c in ((-0.85, GOLD), (0.85, NAVY_L)):  # quạt giấy
        out += [prism([(0, 0)] + [(0.42 * math.cos(math.pi * i / 6), 0.42 * math.sin(math.pi * i / 6)) for i in range(7)], 0.04, lambda i, p, c=c: c if i < 2 else RED, at=(x, 1.075, 1.6)), prism([(0, 0)] + [(0.2 * math.cos(math.pi * i / 4), 0.2 * math.sin(math.pi * i / 4)) for i in range(5)], 0.04, CREAM, at=(x, 1.045, 1.6))]
    for x in (-1.5, 1.5):
        out += lantern((x, -1.0, 2.34), 0.2, 0.42, glow)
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
        out += cloth_roof(f'food_roof{s}', 3.3, (0.22 + s * 1.28, 2.26), (0.22, 3.0), (INDIGO, CREAM), 6, 0.08)
    out += noren(-1.55, 1.55, -1.06, 2.27, 0.44, 6, (SON,), CREAM)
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
        out.append(sheet([(x - 0.24, 1.13, 1.95), (x - 0.24, 1.13, 1.25), (x, 1.13, 1.12), (x + 0.24, 1.13, 1.25), (x + 0.24, 1.13, 1.95)], (SON, CREAM)[i % 2], 0.02))
    out += lantern((-1.5, -1.03, 2.16), 0.2, 0.42, glow) + lantern((1.5, -1.03, 2.16), 0.2, 0.42, glow)
    return out, glow


def foxlamp(at, r, glow):
    """Đèn mặt cáo: giấy sáng trên khung tre, mắt và má vẽ đỏ."""
    x, y, z = at
    half = [(0.3, -0.5), (0.72, 0.05), (0.66, 1.0), (0.24, 0.5)]
    face = [(0, -0.9)] + half + [(-a, b) for a, b in reversed(half)]
    glow.append(prism([(a * r, b * r) for a, b in face], 0.14, WHITE, at=at, shade=FLAT))
    out = [stroke([(a * r * 1.03, b * r * 1.03) for a, b in face], 0.05, SON, at=(x, y - 0.06, z), depth=0.05, closed=True), ball(0.05, (x, y - 0.1, z - 0.62 * r), INK, n=5, m=3)]
    for s in (1, -1):
        out.append(prism([(s * a * r, b * r) for a, b in ([(0.14, -0.1), (0.5, 0.2), (0.24, 0.14)][::s])], 0.03, INK, at=(x, y - 0.085, z)))
    return out


def goldfish(at, k, glow):
    """Đèn cá vàng nhìn nghiêng: bụng giấy sáng, đầu, vây, đuôi đỏ."""
    x, y, z = at
    glow.append(ball(0.2 * k, (x, y, z), WHITE, s=(1.5, 0.8, 1.1), n=8, m=5, shade=FLAT))
    out = [ball(0.2 * k, (x - 0.2 * k, y, z), SON, s=(0.85, 0.9, 1.05), n=7, m=4), ball(0.05 * k, (x - 0.27 * k, y - 0.16 * k, z + 0.06 * k), INK, n=5, m=3), prism([(-0.12, 0.15), (0.16, 0.15), (0.1, 0.36), (-0.08, 0.3)], 0.05, SON, at=at)]
    for s in (-1, 1):
        out.append(prism([(0.22, 0.0), (0.7, s * 0.34), (0.48, 0.0)][::s], 0.05, SON_L, at=at))
    return out


def stall_lamp():
    out, glow, n, R = [], [], 12, 1.7
    out += [named('mast', limb([(0, 0.1, 0), (0, 0.1, 3.3)], [0.09, 0.07], 7, LACQ)), lathe([(0.21, 3.14), (0.17, 3.36), (0.05, 3.52)], 8, LACQ, at=(0, 0.1, 0), angle=30)]
    # dù giấy: nón thấp, vành ngà giữa hai khoảng đỏ
    def f(u, v):
        a = 2 * math.pi * u
        return (R * (1 - v) * math.cos(a), 0.1 + R * (1 - v) * 0.86 * math.sin(a), 2.36 + 0.9 * v)
    out.append(named('dome', grid(n, 4, f, lambda i, p: (SON, CREAM, SON, SON_D)[i // n] if i % 2 else (SON_L, CREAM, SON_L, SON)[i // n], wrap=True, back=0x8a4a3a, angle=12, shade=(0.92, 1.1))))
    out += [named('lamp_top', lathe([(0.95, 0.78), (1.02, 0.82), (1.0, 0.9)], 10, WOOD_L, at=(0, 0.1, 0), bottom=True, angle=30)), lathe([(0.5, 0), (0.4, 0.2), (0.36, 0.8)], 8, INDIGO, at=(0, 0.1, 0), bottom=True, top=False, angle=30)]
    # đèn treo ngay dưới mép dù
    for i, (x, kind) in enumerate(((-1.25, 'l'), (-0.42, 's'), (0.45, 'c'), (1.25, 'l'))):
        y = 0.1 - math.sqrt(max(0, 1 - (x / R) ** 2)) * R * 0.86 + 0.12
        z = 2.4
        if kind == 'l':
            out += lantern((x, y, z), 0.23, 0.46, glow, shell=(SON, INDIGO)[i > 0])
        else:
            out.append(limb([(x, y, z + 0.02), (x, y, z - 0.38)], [0.015, 0.015], 4, INK))
            out += foxlamp((x, y, z - 0.52), 0.34, glow) if kind == 's' else goldfish((x, y, z - 0.46), 0.95, glow)
    # đèn bày trên bàn
    for i, (x, y, c) in enumerate(((-0.55, -0.3, SON), (0.1, -0.55, INDIGO), (0.62, -0.25, SAKURA_D))):
        out += lantern((x, y, 1.365), 0.2, 0.36, glow, shell=c)
    return out, glow


def lanterns():
    out, glow, L, n = [], [], 6.0, 8
    z = lambda x: -0.7 * (1 - (2 * x / L) ** 2)
    out.append(named('string', limb([(-L / 2 + L * i / n, 0, z(-L / 2 + L * i / n)) for i in range(n + 1)], [0.028] * (n + 1), 3, INK, angle=80)))
    for i, x in enumerate((-2.25, -1.12, 0, 1.12, 2.25)):
        big = i % 2 == 0
        out += lantern((x, 0, z(x)), 0.34 if big else 0.25, 0.8 if big else 0.56, glow, n=8, shell=(SON, INDIGO)[i % 2], name=f'hang{i}')
    for i in range(6):
        x = -2.7 + i * 1.08
        out.append(shide((x + 0.02, -0.012, z(x) + 0.016), 0.55))
    return out, glow


def flagpole():
    out = [named('flag_base', lathe([(0.55, 0), (0.55, 0.16), (0.38, 0.22), (0.34, 0.42), (0.2, 0.46)], 8, lambda i, p: STONE_D if p.z < 0.2 else STONE, bottom=True, angle=30)), named('flag_pole', limb([(0, 0, 0.4), (0, 0, 5.2)], [0.085, 0.055], 7, SON)), ball(0.11, (0, 0, 5.36), GOLD, s=(1, 1, 1.3), n=6, m=4), lathe([(0.12, 0.42), (0.11, 0.9)], 7, LACQ, angle=30)]
    for i in range(3):  # chong chóng tên trên đỉnh cột
        out.append(box((0.62, 0.03, 0.05), (0, -0.05, 5.14), GOLD if i else SON_L, rot=(0, math.pi * i / 3, 0)))
    for z in (5.0, 3.36):
        out.append(tube([(0.01 + 0.06 * math.cos(a), 0, z + 0.06 * math.sin(a)) for a in [2 * math.pi * i / 6 for i in range(6)]], 0.02, 4, GOLD_D, closed=True))
    return out


def flag():
    """Ba cờ cá chép: ống vải dẹt miệng tròn bắt gió, vảy xen màu, đuôi chẻ; con dưới nhỏ hơn con trên."""
    out = []
    for z0, L, r, tone in ((-0.09, 1.74, 0.28, (0x3a3f58, 0x6a7290)), (-0.77, 1.5, 0.24, (SON, SON_L)), (-1.38, 1.26, 0.2, (SAKURA_D, SAKURA))):
        rows = ((0, 0.92), (0.14, 1.0), (0.34, 1.0), (0.54, 0.86), (0.72, 0.56), (0.82, 0.38))
        m, v = 6, []
        for t, k in rows:
            for i in range(m):
                a = 2 * math.pi * i / m + math.pi / 6
                v.append((0.06 + L * t, 0.3 * r * k * math.cos(a) + 0.02 * math.sin(t * 7), z0 + r * k * math.sin(a) - 0.05 * t))
        f = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i)[::-1] for j in range(len(rows) - 1) for i in range(m)]
        out.append(mesh(v, f, lambda i, p, tone=tone: CREAM if i // m == 0 else tone[(i + i // m) % 2] if i // m < 4 else tone[0], angle=50, shade=(0.9, 1.1)))
        out.append(sheet([(0.063 + 0.0, v[i][1] * 0.98, v[i][2]) for i in range(m)], 0x8a2f26))
        e, w = 0.06 + L * 0.81, r * 0.42
        zz = z0 - 0.05
        out.append(sheet([(e, 0, zz - w), (0.06 + L, 0.03, zz - r * 1.02), (0.06 + L * 0.93, 0.02, zz), (0.06 + L, 0.03, zz + r * 1.02), (e, 0, zz + w)], tone[1], 0.02))
        for s in (-1, 1):
            out.append(disc(r * 0.3, (0.06 + L * 0.11, s * 0.245 * r, z0 + r * 0.3), WHITE, 0.02, 6, rot=(0, 0, 0 if s < 0 else math.pi)))
            out.append(disc(r * 0.15, (0.06 + L * 0.11, s * (0.245 * r + 0.006), z0 + r * 0.3), INK, 0.02, 5, rot=(0, 0, 0 if s < 0 else math.pi)))
    return out


def pennant():
    """Cờ dọc nobori."""
    out = [named('pen_base', lathe([(0.32, 0), (0.3, 0.14), (0.16, 0.26)], 7, STONE, bottom=True, angle=30)), named('rod', limb([(0, 0, 0.1), (0, 0, 4.56)], [0.055, 0.04], 6, LACQ)), ball(0.06, (0, 0, 4.56), GOLD, n=5, m=3), limb([(-0.06, 0, 4.42), (1.0, 0, 4.42)], [0.03, 0.025], 4, LACQ)]
    top, H, n = 4.4, 3.3, 9
    f = lambda u, v: (0.13 + 0.8 * u, 0.03 * math.sin((1 - v) * 8 + u * 1.5) * (1 - v), top - H * (1 - v))
    col = lambda i, p: (NAVY, NAVY_L, PAPER, PAPER, PAPER, PAPER, PAPER, SON, SON)[i // 2]
    out.append(named('strip', grid(2, n, f, col, back=col, angle=60, shade=(0.94, 1.05))))
    for s in (-1, 1):  # huy hiệu và ba chấm son ở cả hai mặt
        out.append(crest((0.53, s * 0.008 - 0.004, top - 1.2), 0.66, SON, PAPER, rot=(0, 0, 0 if s < 0 else math.pi)))
        out += [named('crest', mesh(move([(0.13 * math.cos(a), 0, 0.13 * math.sin(a)) for a in [2 * math.pi * i / 6 for i in range(6)]], (0.53, s * 0.016 - 0.008, top - 1.78 - 0.36 * k), (0, 0, 0 if s < 0 else math.pi)), [tuple(range(6))], (GOLD, SON)[k % 2], shade=FLAT)) for k in range(2)]
    for z in (4.0, 3.2, 2.4, 1.6):
        out.append(box((0.16, 0.02, 0.05), (0.08, 0.03 * math.sin((top - z) / H * 8) * (top - z) / H, z), SON_D))
    return out


def gate():
    """Torii của hội: thêm đế đá, dây thiêng, bốn đèn giấy treo ở xà dưới."""
    out, glow = torii(2.72, 5.1, 0.2, 'gate'), []
    for s in (-1, 1):
        out.append(lathe([(0.5, 0), (0.46, 0.16), (0.36, 0.22)], 8, STONE, at=(s * 2.84, 0.06, 0), bottom=True, angle=30))
        out += lantern((s * 1.5, 0, 3.44), 0.3, 0.6, glow) + lantern((s * 3.14, 0, 3.44), 0.26, 0.5, glow, shell=INDIGO)
    sag = lambda x: 3.3 - 0.34 * (1 - (x / 2.6) ** 2)
    out.append(rope([(x, -0.16, sag(x)) for x in (-2.66, -1.9, -1.0, 0, 1.0, 1.9, 2.66)], [0.05, 0.075, 0.1, 0.12, 0.1, 0.075, 0.05], 'gate_rope'))
    out += [shide((x, -0.17, sag(x) - 0.03), 0.85) for x in (-2.1, -0.72, 0.72, 2.1)]
    return out, glow


def sakura():
    """Anh đào đêm hội: thân nghiêng, tán là mấy mảng mây hồng nhiều sắc, mảng dưới sẫm."""
    BARK, BARK_L = 0x6a5358, 0x8a6e70
    bole = [taper('bole', [(0, 0, 0), (0.05, 0, 0.35), (0.3, 0.05, 1.3), (0.12, 0.0, 2.2), (-0.1, 0.05, 3.3)], [0.46, 0.3, 0.24, 0.2, 0.08], 7, lambda i, p: BARK_L if i % 3 == 0 else BARK)]
    for a, b, c in (((0.2, 0.03, 1.75), (1.0, -0.2, 2.5), (1.6, -0.3, 3.1)), ((0.12, 0.0, 2.1), (-0.8, 0.2, 2.8), (-1.5, 0.2, 3.3)), ((0.1, 0.02, 2.3), (0.3, 0.8, 3.0), (0.4, 1.3, 3.4))):
        bole.append(limb([a, b, c], [0.15, 0.1, 0.05], 5, BARK))
    for a in (0.5, 2.5, 4.4):
        bole.append(limb([(0.15 * math.cos(a), 0.15 * math.sin(a), 0.3), (0.66 * math.cos(a), 0.66 * math.sin(a), -0.03)], [0.13, 0], 4, BARK))
    G, top = (SAKURA_D, SAKURA, SAKURA_L), []
    for i, (x, y, z, r, k, sub) in enumerate(((0.0, 0.1, 4.45, 1.5, 0.75, 1), (1.55, -0.35, 3.6, 1.12, 0.68, 1), (-1.5, 0.15, 3.75, 1.2, 0.68, 1), (0.35, 1.35, 3.8, 1.1, 0.68, 1), (0.1, -1.15, 3.5, 1.05, 0.66, 1), (2.15, 0.5, 3.1, 0.62, 0.7, 0), (-2.1, -0.65, 3.2, 0.62, 0.7, 0), (0.75, 0.2, 5.15, 0.75, 0.7, 0), (-0.9, -0.9, 3.0, 0.5, 0.75, 0))):
        top.append(lump(f'bloom{i}', (x, y, z), (r, r * 0.95, r * k), G, 90 + i, sub=sub, rough=0.12, angle=20))
    return bole, top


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
    """Da của chính con cọp ở beasts/tiger.py, căng trên giá."""
    return put(racked(), (0, -0.14, 1.52), (-0.25, 0, 0))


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
    k, kt = sakura()
    return {'stall_toy': a, 'stall_toy_glow': ag, 'stall_food': b, 'stall_food_glow': bg, 'stall_lamp': c, 'stall_lamp_glow': cg, 'lanterns': l, 'lanterns_glow': lg, 'flagpole': flagpole(), 'flag': flag(), 'pennant': pennant(),
            'fair_gate': g, 'fair_gate_glow': gg, 'mask_rack': mask_rack(), 'hide_rack': hide_rack(), 'hide': tiger_hide(), 'sakura': k, 'sakura_top': kt}
