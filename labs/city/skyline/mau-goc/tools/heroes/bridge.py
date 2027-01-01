"""Cầu Hai Tháp: cầu treo tháp đá hai cửa vòm nhọn, dây xiên, lối đi bộ giữa. Dài 186 m dọc theo Y; số đo ở bo-phan.md."""
import math
from _sky import beams, box, lathe, mesh, name, spandrel, tube

HALF, TOWER, BANK, WIDE = 93.0, 47.0, 71.0, 15.0
TOP, SAG = 40.0, 3.4
STONE, STONE2, STEEL, CABLE, WOOD, ROAD, LINE = 0xcdb79a, 0xb39c80, 0x5f7f86, 0xd9d4c6, 0xb08a5e, 0x565b66, 0xf0ede4
OUT, IN = 7.3, 2.2


def deck(y):
    t = min(1.0, max(0.0, (HALF - abs(y)) / 60))
    return 0.15 + 5.95 * t * t * (3 - 2 * t)


def cable(y):
    """độ cao cáp: võng giữa hai tháp, từ tháp thẳng xuống mố"""
    if abs(y) <= TOWER:
        return deck(0) + SAG + (TOP - deck(0) - SAG) * (y / TOWER) ** 2
    k = (abs(y) - TOWER) / (HALF - 6 - TOWER)
    return TOP + (deck(HALF - 6) + 0.4 - TOP) * k + 4 * k * (k - 1) * 3.2


def strip(x0, x1, up, color, n=36, thick=0.0):
    """dải theo mặt cầu, thick > 0 thì có mặt bên và mặt dưới"""
    ys = [-HALF + 2 * HALF * i / n for i in range(n + 1)]
    v = [(x, y, deck(y) + up) for y in ys for x in (x0, x1)]
    f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)]
    if thick:
        k = len(v)
        v += [(x, y, deck(y) + up - thick) for y in ys for x in (x0, x1)]
        f += [(k + 2 * i + 2, k + 2 * i + 3, k + 2 * i + 1, k + 2 * i) for i in range(n)]
        f += [(k + 2 * i + 1, k + 2 * i + 3, 2 * i + 3, 2 * i + 1) for i in range(n)] + [(k + 2 * i + 2, k + 2 * i, 2 * i, 2 * i + 2) for i in range(n)]
    return mesh(v, f, color, angle=30, shade=(1.0, 1.0))


ON = {'mat': ['mo_n', 'mo_b', 'tru_n0', 'tru_b0'], 'mu_n': ['tru_n0', 'tru_n1', 'tru_n2', 'vom_n'], 'mu_b': ['tru_b0', 'tru_b1', 'tru_b2', 'vom_b'], 'neo': ['mo_n'], 'cap_a': ['mu_n', 'mu_b', 'neo'], 'treo': ['cap_a', 'mat'], 'gian': ['mat'], 'loi': ['mat']}


def build():
    o = [name(strip(-WIDE / 2, WIDE / 2, 0, ROAD, thick=0.9), 'mat')]
    o.append(strip(-WIDE / 2 - 0.15, -WIDE / 2 + 0.5, 0.18, STONE2, thick=1.2))
    o.append(strip(WIDE / 2 - 0.5, WIDE / 2 + 0.15, 0.18, STONE2, thick=1.2))
    for x in (-4.6, 4.6):
        o.append(strip(x - 0.09, x + 0.09, 0.03, LINE))
    # lối đi bộ giữa, nâng cao
    o.append(name(strip(-1.7, 1.7, 1.3, WOOD, thick=1.35), 'loi'))
    # mố đá hai đầu
    for s, k in ((-1, 'n'), (1, 'b')):
        ys = [s * (BANK + (HALF - BANK) * i / 6) for i in range(7)]
        w = WIDE / 2 + 0.35
        v = [(x, y, z) for y in ys for x in (-w, w) for z in (-3, deck(y) - 0.05)]
        f = []
        for i in range(6):
            a, b = 4 * i, 4 * i + 4
            q = [(a, a + 1, b + 1, b), (a + 2, b + 2, b + 3, a + 3)]
            f += q if s > 0 else [tuple(reversed(t)) for t in q]
        end = (0, 2, 3, 1)
        f.append(end if s > 0 else tuple(reversed(end)))
        m = name(mesh(v, f, STONE, angle=30, shade=(0.75, 1.05)), 'mo_' + k)
        o.append(m)
        for x in (-w, w):  # trụ đầu cầu
            y = s * (HALF - 1.2)
            o += [box((1.5, 1.8, 3.6), (x, y, 1.5), STONE, bevel=0.12), box((1.9, 2.2, 0.4), (x, y, 3.4), STONE2)]
            o.append(box((1.5, 2.6, 5.2), (x, s * (BANK + 0.6), 0.6), STONE, bevel=0.12))
    for s, k in ((-1, 'n'), (1, 'b')):
        y, d = s * TOWER, 6.0
        # chân đá trong nước, rộng dần xuống
        o.append(box((22, 10.5, 3.2), (0, y, -1.6), STONE2))
        o.append(box((20.6, 8.6, 2.4), (0, y, 1.0), STONE, bevel=0.25))
        for i, (x0, x1) in enumerate(((-9.25, -6.55), (-1.35, 1.35), (6.55, 9.25))):
            o.append(name(box((x1 - x0, d, 34.5), ((x0 + x1) / 2, y, 19.2), STONE, bevel=0.14, shade=(0.82, 1.06)), f'tru_{k}{i}'))
            for t in (-1, 1):  # trụ ốp nhô, thu nhỏ dần theo tầng
                o.append(box((x1 - x0 - 0.7, 0.9, 27.5), ((x0 + x1) / 2, y + t * (d / 2 + 0.3), 15.7), STONE, shade=(0.8, 1.04)))
        o.append(name(spandrel(-6.55, -1.35, 24.5, 36.4, y - d / 2 + 0.4, y + d / 2 - 0.4, STONE, point=1.55, shade=(0.95, 1.04)), 'vom_' + k))
        o.append(spandrel(1.35, 6.55, 24.5, 36.4, y - d / 2 + 0.4, y + d / 2 - 0.4, STONE, point=1.55, shade=(0.95, 1.04)))
        o.append(box((19.3, d + 0.9, 0.7), (0, y, 24.2), STONE2, bevel=0.1))
        for x in (-3.95, 3.95):  # khoét lại gờ ở lòng cửa: hai tấm tối làm bóng
            o.append(box((5.1, d - 1.2, 0.5), (x, y, 24.2), STONE2))
        o.append(name(box((19.6, d + 1.2, 1.6), (0, y, 37.1), STONE2, bevel=0.16), 'mu_' + k))
        o.append(box((20.6, d + 2.2, 0.8), (0, y, 38.3), STONE, bevel=0.14))
        o.append(box((18.4, d + 0.4, 1.7), (0, y, 39.5), STONE, bevel=0.2))
        for x in (-OUT, -IN, IN, OUT):
            o.append(box((1.5, d + 0.8, 0.7), (x, y, 40.5), STONE2))
        for i in range(7):  # răng dưới gờ
            for t in (-1, 1):
                o.append(box((0.8, 0.7, 0.8), (-8.6 + i * 2.867, y + t * (d / 2 + 0.75), 37.6), STONE))
    for s, q in ((-1, 'neo'), (1, 'neo_b')):
        for i, x in enumerate((-OUT, OUT, -IN, IN)):
            o.append(name(box((1.1, 3.4, 2.2), (x, s * (HALF - 5.6), deck(HALF - 6) + 0.1), STONE2), q if i == 0 else f'{q}{i}'))
    n = 32
    ys = [-(HALF - 6) + 2 * (HALF - 6) * i / n for i in range(n + 1)]
    ys = sorted(set([round(y, 3) for y in ys] + [-TOWER, TOWER]))
    for i, x in enumerate((-OUT, OUT, -IN, IN)):
        o.append(name(tube([(x, y, cable(y)) for y in ys], 0.3 if i < 2 else 0.24, 5 if i < 2 else 3, CABLE, angle=80, shade=(1, 1)), ('cap_a', 'cap_b', 'cap_c', 'cap_d')[i]))
    hang, stay = [], []
    for x in (-OUT, OUT, -IN, IN):
        up = 1.2 if abs(x) < 1.8 else -0.2
        for i in range(-20, 21):
            y = i * 4.0
            if abs(abs(y) - TOWER) < 3.6 or cable(y) - deck(y) < 1.9:
                continue
            hang.append(((x, y, deck(y) + up), (x, y, cable(y))))
        for s in (-1, 1):
            for i in range(1, 7):
                for t in (-1, 1):
                    y = s * TOWER + t * (3 + i * 4.4)
                    stay.append(((x, s * TOWER + t * 3, 38.6), (x, y, deck(y) + up)))
    o.append(name(beams(hang, 0.13, CABLE), 'treo'))
    o.append(beams(stay, 0.1, CABLE))
    truss = []
    N = 40
    for x in (-OUT, OUT):
        P = [(-80 + 4 * i) for i in range(N + 1)]
        for a, b in zip(P, P[1:]):
            m = (a + b) / 2
            truss += [((x, a, deck(a) + 2.3), (x, b, deck(b) + 2.3)), ((x, a, deck(a) - 0.1), (x, m, deck(m) + 2.3)), ((x, m, deck(m) + 2.3), (x, b, deck(b) - 0.1))]
    o.append(name(beams(truss, 0.24, STEEL), 'gian'))
    o.append(beams([((x, a, deck(a) + 2.3), (x, a + 4, deck(a + 4) + 2.3)) for x in (-1.65, 1.65) for a in range(-84, 84, 4)], 0.1, STEEL))
    glow = []
    for x in (-OUT, OUT):
        for y in range(-84, 85, 4):
            if abs(abs(y) - TOWER) > 3:
                glow.append(lathe([(0.02, -0.34), (0.34, 0), (0.02, 0.34)], 4, 0xffd79a, at=(x, y, cable(y) + 0.5), top=False, shade=(1, 1)))
    for s in (-1, 1):
        for x in (-3.95, 3.95):
            for t in (-1, 1):
                glow.append(box((1.1, 0.2, 0.9), (x, s * TOWER + t * 2.9, 23.3), 0xffc987, shade=(1, 1)))
    return {'bridge': o, 'bridgeGlow': glow}
