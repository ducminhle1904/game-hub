"""Cầu Hai Tháp: phần trên của cầu treo cho đoạn cầu 66 m. Tháp đá một cửa lớn cho xe, hai cửa vòm nhọn phía trên; cáp, dây treo, dây xiên, dàn thép.
Dọc theo Y, gốc giữa cầu, mặt đường z = 0. Mặt cầu, lan can, vỉa hè do game vẽ. Số đo ở skyline/nha/cau-treo.md."""
import math
from _sky import beams, box, lathe, mesh, name, spandrel, tube

LEN = 66.0
TOWER, ANCHOR, IN, OUT, DEEP = 15.0, 26.4, 9.6, 12.6, 4.4
TOP, SAG, LINE = 25.6, 3.4, 10.3
STONE, STONE2, STEEL, CABLE = 0xcdb79a, 0xb39c80, 0x5f7f86, 0xd9d4c6

# bệ đứng ở đáy sông z = -4 nên không khai chạm 'ground' (z = 0)
ON = {'mu_n': ['tru_n0', 'tru_n1', 'tren_n0', 'tren_n1'], 'mu_b': ['tru_b0', 'tru_b1', 'tren_b0', 'tren_b1'],
      'tru_n0': ['be_n'], 'tru_n1': ['be_n'], 'tru_b0': ['be_b'], 'tru_b1': ['be_b'], 'vom_n': ['tru_n0', 'tru_n1'], 'vom_b': ['tru_b0', 'tru_b1'], 'giua_n': ['vom_n', 'mu_n'], 'giua_b': ['vom_b', 'mu_b'],
      'cap_0': ['mu_n', 'mu_b', 'neo_n0', 'neo_b0'], 'cap_1': ['mu_n', 'mu_b', 'neo_n1', 'neo_b1'], 'treo': ['cap_0', 'cap_1', 'dan'], 'dan': ['ngang', 'tru_n0', 'tru_b0']}


def cable(y):
    """độ cao cáp: võng giữa hai tháp, từ tháp xuống neo hơi chùng"""
    a = abs(y)
    if a <= TOWER:
        return SAG + (TOP - SAG) * (y / TOWER) ** 2
    k = (a - TOWER) / (ANCHOR - TOWER)
    return TOP + (1.9 - TOP) * k - 5.0 * k * (1 - k)


def gothic(x0, x1, spring, top, y0, y1, n=6):
    """tường trên một cửa vòm nhọn: hai cung tròn bán kính 1,5 lần nửa cửa gặp nhau ở đỉnh"""
    r, m = (x1 - x0) / 2, (x0 + x1) / 2
    R, end = 1.5 * r, math.acos(1 / 3)
    half = [(R * math.cos(end * i / n) - 0.5 * r, spring + R * math.sin(end * i / n)) for i in range(n + 1)]
    arc = [(m - x, z) for x, z in half] + [(m + x, z) for x, z in reversed(half[:-1])]
    k, f = len(arc), []
    v = [(x, y0, z) for x, z in arc] + [(x, y0, top) for x, _ in arc] + [(x, y1, z) for x, z in arc] + [(x, y1, top) for x, _ in arc]
    for i in range(k - 1):
        f += [(i, i + 1, k + i + 1, k + i), (3 * k + i, 3 * k + i + 1, 2 * k + i + 1, 2 * k + i), (2 * k + i, 2 * k + i + 1, i + 1, i)]
    return mesh(v, f, STONE, angle=40, shade=(0.96, 1.04))


def build():
    o, glow = [], []
    for s, k in ((-1, 'n'), (1, 'b')):
        y, d = s * TOWER, DEEP / 2
        o.append(name(box((27.4, 8.4, 2.2), (0, y, -2.9), STONE2, bevel=0.2, shade=(0.7, 1.0)), 'be_' + k))
        for i, x in enumerate((-1, 1)):
            c = x * (IN + OUT) / 2
            o.append(box((OUT - IN + 1.1, DEEP + 1.4, 2.0), (c + x * 0.75, y, -0.9), STONE, bevel=0.2))
            o.append(name(box((OUT - IN, DEEP, 24.8), (c, y, 10.6), STONE, bevel=0.12, shade=(0.8, 1.06)), f'tru_{k}{i}'))
            for t in (-1, 1):  # trụ ốp nhô mặt trước, mặt sau
                o.append(box((OUT - IN - 0.9, 0.7, 20.4), (c, y + t * (d + 0.25), 10.4), STONE, shade=(0.82, 1.04)))
            o.append(box((0.7, DEEP - 1.0, 20.4), (x * (OUT + 0.25), y, 10.4), STONE, shade=(0.82, 1.04)))
            o.append(box((OUT - IN + 0.5, DEEP + 0.9, 0.55), (c, y, 7.2), STONE2, bevel=0.08))  # gờ chân vòm
        # cửa lớn cho xe: vòm nhọn hết bề ngang cầu
        o.append(name(spandrel(-IN, IN, 7.4, 14.6, y - d + 0.35, y + d - 0.35, STONE, n=8, point=0.66, shade=(0.92, 1.03)), 'vom_' + k))
        for t in (-1, 1):  # vành vòm nổi
            P = [(-IN + IN * (1 - math.cos(math.pi * j / 16)), 7.4 + IN * 0.66 * math.sin(math.pi * j / 16)) for j in range(17)]
            o.append(beams([((a[0], y + t * (d - 0.3), a[1] + 0.3), (b[0], y + t * (d - 0.3), b[1] + 0.3)) for a, b in zip(P, P[1:])], 0.42, STONE2, 0.62))
        o.append(box((2 * IN + 0.2, DEEP + 0.5, 0.6), (0, y, 14.6), STONE2, bevel=0.08))
        o.append(name(box((2.2, DEEP - 0.7, 9.0), (0, y, 18.8), STONE, shade=(0.92, 1.04)), 'giua_' + k))
        for i, (a, b) in enumerate(((-IN, -1.1), (1.1, IN))):  # hai cửa vòm nhọn phía trên
            o.append(name(gothic(a, b, 16.4, 23.2, y - d + 0.35, y + d - 0.35), f'tren_{k}{i}'))
        o.append(name(box((2 * OUT + 0.7, DEEP + 0.9, 1.1), (0, y, 23.5), STONE2, bevel=0.12), 'mu_' + k))
        o.append(box((2 * OUT + 1.5, DEEP + 1.7, 0.6), (0, y, 24.3), STONE, bevel=0.1))
        o.append(box((2 * OUT - 0.3, DEEP + 0.2, 0.9), (0, y, 25.0), STONE, bevel=0.14))
        for j in range(9):  # răng dưới gờ
            for t in (-1, 1):
                o.append(box((0.7, 0.6, 0.6), (-11.4 + j * 2.85, y + t * (d + 0.55), 23.75), STONE))
        for i, x in enumerate((-LINE, LINE)):
            o.append(box((1.3, DEEP + 0.6, 0.55), (x, y, 25.5), STONE2))  # yên cáp
            q = s * (ANCHOR - 0.45)
            o.append(name(box((1.8, 2.1, 6.0), (x + (0.1 if x > 0 else -0.1), q, -1.0), STONE, bevel=0.12), f'neo_{k}{i}'))
            o.append(box((2.1, 2.4, 0.35), (x + (0.25 if x > 0 else -0.25), q, 2.05), STONE2, bevel=0.06))
            for t in (-1, 1):  # đèn đồng ở chân vòm
                glow.append(box((0.5, 0.3, 0.8), ((IN + 1.5) * (1 if x > 0 else -1), y + t * (d + 0.75), 5.2), 0xffc987, shade=(1, 1)))
    ys = sorted({round(-ANCHOR + 2 * ANCHOR * i / 28, 3) for i in range(29)} | {-TOWER, TOWER})
    for i, x in enumerate((-LINE, LINE)):
        o.append(name(tube([(x, y, cable(y)) for y in ys], 0.24, 6, CABLE, angle=80, shade=(1, 1)), f'cap_{i}'))
    hang, stay, truss, cross = [], [], [], []
    for x in (-LINE, LINE):
        for i in range(-13, 14):
            y = i * 1.9
            if abs(abs(y) - TOWER) > 2.6 and cable(y) > 2.2:
                hang.append(((x, y, 1.45), (x, y, cable(y))))
        for s in (-1, 1):
            for t, m in ((-1, 5), (1, 3)):
                for i in range(1, m + 1):
                    stay.append(((x, s * (TOWER + t * 2), 24.0), (x, s * (TOWER + t * (2.4 + i * 2.2)), 1.45)))
        P = [-26 + 2.6 * i for i in range(21)]
        truss += [((x, -26.9, z), (x, 26.9, z)) for z in (-0.6, 1.45)]
        for a, b in zip(P, P[1:]):
            m = (a + b) / 2
            truss += [((x, a, -0.6), (x, m, 1.45)), ((x, m, 1.45), (x, b, -0.6))]
        for y in range(-24, 25, 4):
            if abs(abs(y) - TOWER) > 2.6:
                glow.append(lathe([(0.02, -0.26), (0.26, 0), (0.02, 0.26)], 4, 0xffd79a, at=(x, y, cable(y) + 0.42), top=False, shade=(1, 1)))
    for i in range(-10, 11):
        if abs(abs(i * 2.6) - TOWER) > 2.4:
            cross.append(((-LINE - 0.2, i * 2.6, -0.95), (LINE + 0.2, i * 2.6, -0.95)))
    o.append(name(beams(hang, 0.09, CABLE), 'treo'))
    o.append(beams(stay, 0.075, CABLE))
    o.append(name(beams(truss, 0.2, STEEL), 'dan'))
    o.append(name(beams(cross, 0.3, STEEL, 0.6), 'ngang'))
    return {'bridge': o, 'bridgeGlow': glow}
