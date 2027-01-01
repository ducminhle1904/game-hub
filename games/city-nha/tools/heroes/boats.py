"""Hai thuyền ở cầu tàu: thuyền câu tôm hùm 11 m, thuyền buồm hai cột 26 m. Mũi quay về -Y, z = 0 là mặt nước."""
import math
from _sky import beams, box, lathe, mesh, name, tube

WHITE, CREAM, NAVY, RED, WOOD, WOOD2, IRON, PANE, SAIL = 0xf1eee6, 0xe2d8c2, 0x2c3f58, 0xa03c34, 0xa87f55, 0x7a5638, 0x3a3f46, 0x34505e, 0xe9e0cb
ON = {'buong_lai': ['san'], 'cot_lai': ['buong_lai'], 'mai_lai': ['cot_lai'], 'cot_cau': ['mai_lai'], 'long1': ['san'], 'long2': ['san'], 'cot0': ['san_buom'], 'cot1': ['san_buom'], 'nha0': ['san_buom'], 'nha1': ['san_buom'], 'sao_mui': ['vo_buom']}


def hull(st, color, band, deck, drop, n=5):
    """st = [(y, nửa rộng mạn, cao mạn, đáy)] từ đuôi (+Y) về mũi (-Y). drop: sàn thấp hơn mạn bao nhiêu."""
    v, f, m = [], [], 2 * n + 1
    for y, w, h, k in st:
        for i in range(m):
            t = abs(i - n) / n
            x = w * (1 - (1 - t) ** 2.4)
            v.append((x if i > n else -x, y, k + (h - k) * t ** 1.7))
    for j in range(len(st) - 1):
        a = j * m
        f += [(a + i, a + m + i, a + m + i + 1, a + i + 1) for i in range(m - 1)]
    back = len(f)
    f.append(tuple(range(m)))
    shell = mesh(v, f, lambda i, c: color if i == back or (i % (m - 1)) not in (0, m - 2) else band, angle=50, shade=(0.8, 1.05))
    d = []
    for y, w, h, k in st:
        d += [(-w * 0.93, y, h - drop), (w * 0.93, y, h - drop), (-w * 0.93, y, h), (w * 0.93, y, h), (-w, y, h), (w, y, h)]
    g = []
    for j in range(len(st) - 1):
        a, b = j * 6, j * 6 + 6
        g += [(a, a + 1, b + 1, b), (a, b, b + 2, a + 2), (a + 1, a + 3, b + 3, b + 1), (a + 2, b + 2, b + 4, a + 4), (a + 3, a + 5, b + 5, b + 3)]
    g = [q[::-1] for q in g]
    return shell, mesh(d, g, lambda i, c: deck if i % 5 == 0 else WHITE, angle=20, shade=(0.96, 1.02))


def trap(x, y, z, turn=0.0):
    c, s = math.cos(turn), math.sin(turn)
    at = lambda a, b, h: (x + a * c - b * s, y + a * s + b * c, z + h)
    w, d, h = 0.45, 0.28, 0.42
    e = [(at(i * w, j * d, 0), at(i * w, j * d, h)) for i in (-1, 1) for j in (-1, 1)] + [(at(-w, j * d, q), at(w, j * d, q)) for j in (-1, 1) for q in (0.03, h)] + [(at(i * w, -d, q), at(i * w, d, q)) for i in (-1, 0, 1) for q in (0.03, h)]
    return beams(e, 0.06, 0xc79a3c)


def lobster():
    st = [(5.2, 1.5, 1.05, -0.35), (3.6, 1.68, 1.02, -0.5), (1.6, 1.75, 1.05, -0.6), (-0.4, 1.74, 1.14, -0.65), (-2.2, 1.55, 1.3, -0.6), (-3.8, 1.12, 1.52, -0.45), (-5, 0.58, 1.74, -0.2), (-5.7, 0.14, 1.92, 0.25), (-5.85, 0.02, 1.96, 0.6)]
    shell, deck = hull(st, NAVY, WHITE, 0xb9b2a2, 0.5)
    o, pane = [name(shell, 'vo'), name(deck, 'san')], []
    o.append(name(box((2.2, 2.5, 1.0), (0, -1.6, 1.15), WHITE), 'buong_lai'))
    o.append(name(beams([((sx * 1.05, y, 1.6), (sx * 1.05, y + (0.12 if y < -2 else 0), 2.65)) for sx in (-1, 1) for y in (-2.8, -1.6, -0.4)] + [((0, -2.8, 1.6), (0, -2.68, 2.65))], 0.13, WHITE), 'cot_lai'))
    pane.append(box((2.0, 0.06, 0.95), (0, -2.7, 2.12), PANE, rot=(-0.1, 0, 0)))
    pane.append(box((0.06, 2.2, 0.95), (1.02, -1.6, 2.12), PANE))
    pane.append(box((0.06, 2.2, 0.95), (-1.02, -1.6, 2.12), PANE))
    o.append(name(box((2.6, 3.3, 0.14), (0, -1.45, 2.7), WHITE, bevel=0.04), 'mai_lai'))
    o.append(box((1.7, 1.5, 0.45), (0, -3.6, 1.25), CREAM, bevel=0.06))
    o.append(name(tube([(0.5, -0.6, 2.7), (0.5, -0.6, 5.2)], 0.07, 6, WHITE), 'cot_cau'))
    o.append(beams([((0.5, -0.6, 4.6), (1.5, 1.4, 3.4)), ((0.5, -0.6, 5.1), (1.5, 1.4, 3.4)), ((-0.6, -1.6, 2.7), (-0.6, -1.6, 4.2))], 0.05, IRON))
    o.append(lathe([(0.32, 0), (0.32, 0.1)], 10, WHITE, at=(-0.5, -1.2, 2.77), bottom=True))
    for k, (x, y, z, t) in enumerate([(-0.75, 3.9, 0.56, 0.05), (0.35, 4.0, 0.56, -0.06), (-0.7, 3.95, 1.0, -0.08), (0.4, 3.95, 1.0, 0.1), (-0.72, 3.2, 0.56, 0), (-0.15, 3.95, 1.45, 0.2)]):
        o.append(name(trap(x, y, z, t), f'long{k + 1}'))
    for k, c in enumerate((0xd8482f, 0xf0c23a, 0xf4f1ea)):
        o.append(lathe([(0.02, 0), (0.14, 0.1), (0.14, 0.34), (0.04, 0.5)], 7, c, at=(1.1, 2.0 + k * 0.45, 0.56), shade=(1, 1)))
    o.append(box((0.5, 0.5, 0.65), (0.9, 0.9, 0.9), 0x3f6e9a, bevel=0.05))
    return o, pane


def schooner():
    st = [(11.2, 1.5, 2.5, 1.1), (10, 2.2, 2.3, 0.2), (7.5, 2.75, 2.05, -0.8), (4, 3.0, 1.88, -1.4), (0, 3.0, 1.82, -1.5), (-4, 2.75, 1.98, -1.3), (-7, 2.15, 2.25, -0.9), (-9.4, 1.3, 2.55, -0.2), (-11, 0.5, 2.8, 0.9), (-11.8, 0.05, 2.95, 1.9)]
    shell, deck = hull(st, 0x26313c, WHITE, 0xb08a5c, 0.42, 6)
    o, pane = [name(shell, 'vo_buom'), name(deck, 'san_buom')], []
    masts = [(-4.2, 21.0, 7.4, 1.5), (3.0, 23.0, 9.2, 1.45)]
    for i, (y, h, boom, z) in enumerate(masts):
        o.append(name(lathe([(0.24, z - 0.1), (0.2, h * 0.6), (0.1, h)], 8, WOOD, at=(0, y, 0), shade=(0.9, 1.1)), f'cot{i}'))
        o.append(tube([(0, y + 0.2, z + 2.2), (0, y + boom, z + 2.7)], 0.13, 6, WOOD2))
        o.append(tube([(0, y + 0.3, z + 2.45), (0, y + boom * 0.3, z + 2.72), (0, y + boom * 0.7, z + 2.88), (0, y + boom - 0.3, z + 2.9)], 0.3, 7, SAIL, angle=60, shade=(0.8, 1.05)))
        o.append(tube([(0, y + 0.2, z + 3.4), (0, y + boom * 0.6, z + 4.6)], 0.1, 5, WOOD2))
        for s in (-1, 1):
            o.append(beams([((s * 2.75, y + d, 1.9), (s * 0.12, y, h * 0.74)) for d in (-0.6, 0.2, 1.0)] + [((s * 2.2, y - 0.34 + 0.2 * 0, z + 2.1), (s * 2.2, y + 0.75, z + 2.1))], 0.045, IRON))
    o.append(name(tube([(0, -10.4, 2.7), (0, -17, 4.2)], 0.14, 6, WOOD), 'sao_mui'))
    o.append(beams([((0, -17, 4.2), (0, -4.2, 20.4)), ((0, -14, 3.55), (0, -4.2, 15.6)), ((0, -4.2, 20.6), (0, 3, 22.6)), ((0, 3, 22.6), (0, 11.2, 2.6)), ((0, -17, 4.2), (0, -11.6, 1.6))], 0.05, IRON))
    for i, (y, l) in enumerate(((-0.8, 3.0), (6.8, 3.4))):
        o.append(name(box((2.1, l, 1.15), (0, y, 1.95), CREAM, bevel=0.05), f'nha{i}'))
        o.append(box((2.35, l + 0.25, 0.12), (0, y, 2.56), WOOD2))
        for s in (-1, 1):
            for q in (-0.8, 0, 0.8):
                pane.append(box((0.06, 0.42, 0.32), (s * 1.06, y + q, 2.1), PANE))
    o.append(lathe([(0.42, 0), (0.42, 0.08)], 10, WOOD2, at=(0, 9.6, 2.5), bottom=True))
    o.append(box((0.3, 0.3, 0.7), (0, 9.6, 2.15), WOOD))
    return o, pane


def build():
    a, ap = lobster()
    b, bp = schooner()
    return {'lobster': a, 'lobsterPane': ap, 'schooner': b, 'schoonerPane': bp}
