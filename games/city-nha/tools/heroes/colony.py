"""Nhà nguyện Tháp Trắng và Cối xay Gió Đông: hai công trình gỗ thời thuộc địa New England. Mặt trước -Y."""
import math
from _sky import arched, beams, box, lathe, mesh, name

WHITE, TRIM, SHADE, SLATE, GREEN, PANE, GOLD, BRONZE = 0xf3efe4, 0xfaf7ee, 0xd9d4c6, 0x5a6169, 0x2f4a40, 0x2c3b47, 0xe2b04a, 0x9a6b3a
GREY, GREY2, BRICK, STONE, CLOTH = 0x9a9184, 0x857b6d, 0xa8614f, 0xa9a294, 0xefe6d0
ON = {
    'sanh': ['mong'], 'mong': ['ground'], 'mai': ['sanh'], 'thap1': ['mong_thap'], 'mong_thap': ['ground'], 'go_thap': ['thap1'], 'thap2': ['go_thap'], 'gac_mai': ['tru_c0', 'tru_c3'], 'tru_c0': ['thap2'], 'tru_c3': ['thap2'], 'thap3': ['gac_mai'], 'chop': ['thap3'], 'kim_gio': ['chop'], 'ca': ['kim_gio'], 'chuong': ['xa_chuong'], 'xa_chuong': ['vom1', 'vom3'], 'vom1': ['tru_c1', 'tru_c2'], 'vom3': ['tru_c0', 'tru_c3'],
    'nha_tron': ['ground'], 'mai_tron': ['nha_tron'], 'than': ['mai_tron'], 'mai_than': ['than'], 'truc': ['than'],
    'canh0': ['bau'], 'canh1': ['bau'],
}


def boards(x0, x1, y0, y1, z0, z1, color, step=0.42):
    """ván ốp ngang: mỗi hàng một gờ mỏng ôm bốn mặt"""
    v, f, t, z = [], [], 0.035, z0 + step
    while z < z1 - 0.05:
        k = len(v)
        v += [(x0 - t, y0 - t, z - 0.07), (x1 + t, y0 - t, z - 0.07), (x1 + t, y1 + t, z - 0.07), (x0 - t, y1 + t, z - 0.07), (x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
        f += [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)] + [(k + 3, k + 2, k + 1, k)]
        z += step
    return mesh(v, f, color, angle=20, shade=(0.95, 1.0))


def gable(x0, x1, y0, y1, z, h, roof, wall, o=0.35, along='y'):
    """mái dốc hai bên; nóc chạy theo y"""
    m, s = (x0 + x1) / 2, h / ((x1 - x0) / 2)
    a = [(x0 - o, y0 - o, z - s * o), (m, y0 - o, z + h), (x1 + o, y0 - o, z - s * o)]
    b = [(p[0], y1 + o, p[2]) for p in a]
    lo = [(p[0], p[1], p[2] - 0.28) for p in a + b]
    v, f = a + b + lo, [(0, 1, 4, 3), (1, 2, 5, 4), (6, 7, 1, 0), (7, 8, 2, 1), (3, 4, 10, 9), (4, 5, 11, 10), (6, 0, 3, 9), (2, 8, 11, 5), (9, 10, 7, 6), (10, 11, 8, 7)]
    r = mesh([tuple(p) for p in v], f, lambda i, c: roof if i < 2 else TRIM, angle=20, shade=(0.92, 1.05))
    return r, mesh([(x0, y0, z), (x1, y0, z), (m, y0, z + h - 0.1), (x0, y1, z), (x1, y1, z), (m, y1, z + h - 0.1)], [(0, 1, 2), (4, 3, 5)], wall, shade=(1, 1))


def tall(x, y, z, w, h, side, o, pane):
    """cửa sổ vòm nan chia ô; side: 0 mặt trước, 1 mặt phải, -1 mặt trái"""
    a, b = arched(w + 0.42, h + 0.3, 0, -0.07, -0.12, TRIM, n=6), arched(w, h, 0, -0.12, 0, PANE, n=6)
    bars = beams([((x_, -0.13, 0), (x_, -0.13, h - 0.25)) for x_ in (-w / 6, w / 6)] + [((-w / 2, -0.13, z_), (w / 2, -0.13, z_)) for z_ in [h * k / 6 for k in range(1, 5)]], 0.05, TRIM)
    sill = box((w + 0.6, 0.28, 0.14), (0, -0.1, -0.16), TRIM)
    for q in (a, b, bars, sill):
        q.rotation_euler, q.location = (0, 0, side * math.pi / 2), (x, y, z)
    o += [a, bars, sill]
    pane.append(b)


def steeple():
    o, pane, glow = [], [], []
    X0, X1, Y0, Y1 = -4.9, 5.2, -7.9, 8.6
    o += [name(box((X1 - X0 + 0.3, Y1 - Y0 + 0.3, 0.7), ((X0 + X1) / 2, (Y0 + Y1) / 2, 0.35), STONE), 'mong'), name(box((X1 - X0, Y1 - Y0, 6.6), ((X0 + X1) / 2, (Y0 + Y1) / 2, 3.95), WHITE, shade=(0.93, 1.02)), 'sanh'), boards(X0, X1, Y0, Y1, 0.7, 6.9, SHADE)]
    for x in (X0, X1):
        for y in (Y0, Y1):
            o.append(box((0.5, 0.5, 6.6), (x, y, 3.95), TRIM))
    o.append(box((X1 - X0 + 0.5, Y1 - Y0 + 0.5, 0.45), ((X0 + X1) / 2, (Y0 + Y1) / 2, 7.05), TRIM))
    r, g = gable(X0, X1, Y0, Y1, 7.25, 4.9, SLATE, WHITE, 0.45)
    o += [name(r, 'mai'), g]
    for i in range(4):
        for s, x in ((1, X1), (-1, X0)):
            tall(x, -4.4 + 3.7 * i + (0.6 if s < 0 else 0), 1.9, 1.25, 4.1, s, o, pane)
    # cửa đôi giữa mặt trước, khung cột và trán tường
    o += [box((2.6, 0.3, 3.3), (0.35, Y0 - 0.1, 2.0), TRIM), box((3.2, 0.5, 0.3), (0.35, Y0 - 0.2, 3.75), TRIM), box((0.9, 0.1, 2.3), (-0.12, Y0 - 0.27, 1.75), GREEN), box((0.9, 0.1, 2.3), (0.82, Y0 - 0.27, 1.75), GREEN)]
    o.append(mesh([(-1.35, Y0 - 0.45, 3.9), (2.05, Y0 - 0.45, 3.9), (0.35, Y0 - 0.45, 4.8), (-1.35, Y0, 3.9), (2.05, Y0, 3.9), (0.35, Y0, 4.8)], [(0, 1, 2), (1, 4, 5, 2), (3, 0, 2, 5)], TRIM, shade=(1, 1)))
    glow.append(arched(1.7, 0.5, 0.35, Y0 - 0.28, 3.05, 0xffd79a, n=6))
    for i in range(3):
        o.append(box((3.4 - i * 0.3, 0.36 * (3 - i), 0.2), (0.35, Y0 - 0.18 * (3 - i), 0.1 + 0.2 * i), STONE))
    tall(3.4, Y0, 1.9, 1.2, 3.6, 0, o, pane)
    # tháp vuông ba nấc, lệch trái
    tx, ty = -3.2, -6.4
    o += [name(box((4.4, 4.4, 0.7), (tx, ty, 0.35), STONE), 'mong_thap'), name(box((4.1, 4.1, 12.4), (tx, ty, 6.9), WHITE, shade=(0.93, 1.02)), 'thap1'), boards(tx - 2.05, tx + 2.05, ty - 2.05, ty + 2.05, 0.7, 13, SHADE)]
    for a in (-1, 1):
        for b in (-1, 1):
            o.append(box((0.45, 0.45, 12.4), (tx + a * 2.05, ty + b * 2.05, 6.9), TRIM))
    tall(tx, ty - 2.05, 2.2, 1.1, 3.4, 0, o, pane)
    tall(tx - 2.05, ty, 2.2, 1.1, 3.4, -1, o, pane)
    clock = [(tx, ty - 2.07, 0), (tx - 2.07, ty, -1), (tx + 2.07, ty, 1)]
    for x, y, s in clock:  # mặt đồng hồ
        for rr, c, d in ((1.05, TRIM, 0.05), (0.88, 0xfdf6df, 0.1)):
            q = lathe([(rr, 0), (rr, d)], 20, c, shade=(1, 1))
            q.rotation_euler, q.location = (math.pi / 2, 0, s * math.pi / 2), (x, y, 11)
            (glow if d > 0.06 else o).append(q)
        q = beams([((0, -0.13, 0), (0, -0.13, 0.72)), ((0, -0.13, 0), (0.42, -0.13, -0.2))], 0.07, 0x2a2f36)
        q.rotation_euler, q.location = (0, 0, s * math.pi / 2), (x, y, 11)
        o.append(q)
    o += [name(box((4.9, 4.9, 0.4), (tx, ty, 13.2), TRIM), 'go_thap'), name(box((3.7, 3.7, 0.9), (tx, ty, 13.8), WHITE), 'thap2')]
    for k, (a, b) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        o.append(name(box((0.62, 0.62, 3.6), (tx + a * 1.45, ty + b * 1.45, 16), TRIM), f'tru_c{k}'))
    from _sky import spandrel, spin
    for k in range(4):
        q = spandrel(-1.15, 1.15, 16.1, 17.8, -1.7, -1.4, WHITE, n=5)
        o.append(name(spin(q, k * math.pi / 2, (tx, ty, 0)), f'vom{k}'))
    o += [name(box((3.6, 0.2, 0.25), (tx, ty, 17.5), GREY), 'xa_chuong'), name(lathe([(0.78, 0), (0.7, 0.25), (0.5, 0.7), (0.42, 1.1), (0.12, 1.35), (0.1, 1.75)], 14, BRONZE, at=(tx, ty, 15.75), angle=40, bottom=True), 'chuong')]
    o += [name(box((4.3, 4.3, 0.45), (tx, ty, 18), TRIM), 'gac_mai')]
    for a in (-1, 1):
        for b in (-1, 1):
            o.append(lathe([(0.18, 0), (0.24, 0.3), (0.1, 0.6), (0.16, 0.8), (0.02, 1.3)], 6, TRIM, at=(tx + a * 1.85, ty + b * 1.85, 18.2)))
    o.append(name(lathe([(1.5, 18.2), (1.5, 21.6), (1.85, 21.7), (1.85, 22.05)], 8, WHITE, at=(tx, ty, 0), phase=0.5, angle=30), 'thap3'))
    for k in range(4):
        q = arched(0.72, 2.1, 0, -1.44, 18.8, 0x3a4a52, n=4)
        pane.append(spin(q, k * math.pi / 2, (tx, ty, 0)))
    o += [name(lathe([(1.75, 22), (1.2, 23.4), (0.1, 29.8)], 8, SLATE, at=(tx, ty, 0), phase=0.5, angle=30), 'chop'), name(lathe([(0.12, 29.4), (0.26, 29.9), (0.05, 30.2), (0.04, 31)], 6, GOLD, at=(tx, ty, 0)), 'kim_gio')]
    o.append(name(mesh([(tx - 0.95, ty, 30.65), (tx - 0.3, ty, 30.95), (tx + 0.35, ty, 30.66), (tx + 0.8, ty, 30.98), (tx + 0.8, ty, 30.3), (tx + 0.35, ty, 30.62), (tx - 0.3, ty, 30.36), (tx - 0.3, ty + 0.07, 30.65), (tx - 0.3, ty - 0.07, 30.65)], [(0, 6, 8), (8, 6, 5), (8, 5, 2), (8, 2, 1), (8, 1, 0), (6, 0, 7), (5, 6, 7), (2, 5, 7), (1, 2, 7), (0, 1, 7), (2, 4, 3), (3, 4, 2)], GOLD, shade=(1, 1)), 'ca'))
    return o, pane, glow


def mill():
    o, pane = [], []
    # nhà tròn bằng gạch: cửa vào ở đây, đầu người không chạm cánh quạt
    o += [name(lathe([(4.25, 0), (4.25, 0.5), (4.05, 0.55), (4.0, 3.0)], 20, lambda i, c: STONE if c[2] < 0.52 else BRICK, angle=30), 'nha_tron'), name(lathe([(4.5, 2.85), (4.5, 3.05), (1.5, 4.7), (1.5, 5.0)], 20, SLATE, angle=30, bottom=True), 'mai_tron')]
    o += [box((1.5, 0.5, 2.5), (0, -4.0, 1.25), TRIM), box((1.05, 0.12, 2.15), (0, -4.28, 1.08), GREEN)]
    for a in (0.95, -0.95, 2.3, -2.3):
        q = box((0.8, 0.3, 0.9), (0, -3.98, 1.8), PANE)
        q.rotation_euler = (0, 0, a)
        pane.append(q)
        q = box((1.05, 0.26, 1.15), (0, -3.96, 1.8), TRIM)
        q.rotation_euler = (0, 0, a)
        o.append(q)
    # thân gỗ xoay trên trụ
    W, D = 3.7, 4.6
    o += [name(box((W, D, 7.4), (0, 0.4, 8.4), GREY, shade=(0.88, 1.05)), 'than'), boards(-W / 2, W / 2, 0.4 - D / 2, 0.4 + D / 2, 4.8, 12.1, GREY2, 0.36)]
    for x in (-W / 2, W / 2):
        for y in (0.4 - D / 2, 0.4 + D / 2):
            o.append(box((0.28, 0.28, 7.5), (x, y, 8.45), TRIM))
    r, g = gable(-W / 2, W / 2, 0.4 - D / 2, 0.4 + D / 2, 12.1, 2.3, SLATE, GREY, 0.3)
    o += [name(r, 'mai_than'), g]
    for x, y, s in ((W / 2, 0.8, 1), (-W / 2, 0.8, -1), (W / 2, 0.8, 1)):
        q = box((0.8, 0.2, 1), (0, -0.05, 0), PANE)
        q.rotation_euler, q.location = (0, 0, s * math.pi / 2), (x, y, 9.4)
        pane.append(q)
    o.append(name(lathe([(0.28, 0), (0.28, 2.2)], 8, GREY2, angle=30), 'truc'))
    o[-1].rotation_euler, o[-1].location = (math.pi / 2, 0, 0), (0, -1.5, 10)
    # đuôi lái và thang sau
    o += [beams([((0, 2.6, 6), (0, 4.3, 3.6))], 0.26, GREY2), beams([((s * 0.5, 2.7, 5.6), (s * 0.5, 4.2, 3.2)) for s in (-1, 1)] + [((-0.5, 2.7 + 0.3 * k, 5.6 - 0.48 * k), (0.5, 2.7 + 0.3 * k, 5.6 - 0.48 * k)) for k in range(6)], 0.1, GREY)]
    # cánh: gốc ở trục, quay quanh Y
    arm = [name(lathe([(0.42, -0.25), (0.5, 0), (0.42, 0.3), (0.1, 0.5)], 8, GREY2, bottom=True), 'bau')]
    arm[0].rotation_euler = (math.pi / 2, 0, 0)
    for k in range(4):
        a = k * math.pi / 2 + 0.35
        c, s = math.cos(a), math.sin(a)
        P = lambda u, w, y=0.0: (u * c - w * s, y, u * s + w * c)
        lat = [(P(0, 0, -0.12), P(5.6, 0, -0.12))] + [(P(1.3 + 0.62 * i, 0.05, -0.1), P(1.3 + 0.62 * i, 1.35, -0.02)) for i in range(8)] + [(P(1.3, w, -0.06), P(5.6, w, -0.03)) for w in (0.7, 1.35)]
        arm.append(name(beams(lat, 0.1, GREY2), f'canh{k}'))
        cloth = [P(1.45, 0.12, -0.17), P(5.5, 0.12, -0.17), P(5.5, 1.25, -0.08), P(1.45, 1.25, -0.08)]
        arm.append(mesh(cloth + [(x, y + 0.03, z) for x, y, z in cloth], [(0, 1, 2, 3), (7, 6, 5, 4)], CLOTH, shade=(1, 1)))
    return o, pane, arm


def build():
    a, pa, ga = steeple()
    b, pb, arm = mill()
    return {'steeple': a, 'steeplePane': pa, 'steepleGlow': ga, 'mill': b, 'millPane': pb, 'millArm': arm}
