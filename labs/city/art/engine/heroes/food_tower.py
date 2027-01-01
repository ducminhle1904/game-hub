"""Tháp rau: tháp trồng rau nhiều tầng, tầng trệt là quầy bán. Dải đèn nuôi cây là prop riêng `foodTowerGlow` cùng gốc.

Mẫu thật: tháp trồng rau xoay của Sky Greens ở Singapore (khung chữ A cao 9 m, nhiều máng) đặt vào khối tròn trắng của thời tương lai.
Khối lớn: bốn mâm trồng xếp chồng, lõi kính, mầm cây trên đỉnh. Khối vừa: quầy kính tầng trệt, mái hiên, sáu cột. Cụm nhỏ: cửa, thùng rau trước quầy.
Lý do của từng chi tiết: mâm càng lên càng nhỏ; sáu cột xuyên cả bốn mâm; các mâm lệch tâm nhau cho nắng lọt xuống; dải đèn chạy quanh mép mâm; lõi kính là thang hái rau.
Dấu nhận ra từ xa, không cần chữ: vành xanh nhiều sắc và cái mầm hai lá trên đỉnh.
"""
import math
import random
from _lib import box, circle, lathe, mesh, tube

N = 16                                               # số cạnh của khối tròn lớn
PAVE_R, PAVE_H = 4.7, 0.22
SHOP_R, SHOP_TOP = 3.05, 3.2                         # quầy kính tầng trệt, đúng một tầng 3,2 m
TRAYS = [(4.25, 3.2, 0, 0.0), (3.85, 5.8, 35, 0.55), (3.50, 8.4, 155, 0.6), (3.10, 11.0, 275, 0.5)]   # từng mâm: bán kính, cao độ đáy, lệch về hướng nào (độ), lệch bao nhiêu
TRAY_H, CORE_R = 0.6, 1.6
HOLE = 1.0                                           # lỗ giữa mâm nằm khuất trong lõi, kể cả khi mâm lệch
POST_R = 2.35                                        # sáu cột đứng trong lòng mâm nhỏ nhất
CROWN = TRAYS[-1][1] + TRAY_H                        # mặt mâm trên cùng; dải đèn cách mép mâm 12 mm nên lệnh soi báo RỜI giữa bốn dải, đúng ý
WHITE, RIM, GLASS, DEEP, PAVE, CORAL, STEM = 0xfbfaf8, 0xdfe3ef, 0x86d9e8, 0x4a9cc4, 0xe9ebf4, 0xffab98, 0x6fbf5a
CROPS = [(0x7cc850, 0x5aa83e), (0xa8d94e, 0x86bd3c), (0x4fa65a, 0xe2604a), (0x93d162, 0xf2c14a)]  # mỗi mâm một thứ: xà lách, cải non, cà chua, bí

ON = {'pave': ['ground'], 'shop': ['pave'], 'door': ['pave', 'shop'], 'hood': ['shop'], 'core': ['tray0', 'tray1', 'tray2', 'tray3'],
      'tray0': ['shop'], 'dome': ['tray3'], 'stem': ['dome'], 'leaf_l': ['stem'], 'leaf_r': ['stem'],
      **{f'tray{i}': [f'post{k}' for k in range(6)] + (['shop'] if not i else []) for i in range(4)}, **{f'crop{i}': [f'tray{i}'] for i in range(4)},
      **{f'post{k}': ['pave'] for k in range(6)}, **{f'crate{k}': ['pave'] for k in range(2)}}


def named(name, o):
    o.name = name
    return o


def leaf(side, z, size):
    """lá mầm: tấm dày cong ra một bên"""
    pts = []
    for k in range(5):
        t = k / 4
        w = math.sin(math.pi * min(1, t * 0.92 + 0.08)) * 0.42 * size
        x, h = side * (0.05 + 1.25 * size * t), z + size * (0.95 * t - 0.45 * t * t)
        pts += [(x, -w, h), (x, w, h), (x, 0, h - 0.16 * size * math.sin(math.pi * t) - 0.05)]
    f = []
    for k in range(4):
        a, b = k * 3, k * 3 + 3
        f += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1), (a + 2, a, b, b + 2)]
    f += [(0, 2, 1), (12, 13, 14)]
    if side < 0:
        f = [tuple(reversed(q)) for q in f]
    return mesh(pts, f, STEM, angle=50, shade=(0.9, 1.15))


def bushes(r, z, at, big, small, rng, m):
    """vành m bụi rau: chân ngoài và chân trong vùi trong đất, sống giữa nhấp nhô"""
    n, v = m * 2, []
    top = [(r - 0.34 + rng.uniform(-0.08, 0.1), rng.uniform(0.62, 0.92)) if k % 2 else (r - 0.5, 0.2) for k in range(n)]
    for ring in ([(r - 0.1, -0.06)] * n, top, [(r - 1.2, -0.06)] * n):
        v += [(at[0] + q * math.cos(math.pi * k / m), at[1] + q * math.sin(math.pi * k / m), z + h) for k, (q, h) in enumerate(ring)]
    f = [(a * n + k, a * n + (k + 1) % n, (a + 1) * n + (k + 1) % n, (a + 1) * n + k) for a in range(2) for k in range(n)]
    return mesh(v, f, lambda j, c: small if (j % n) // 2 % 3 == 1 else big, angle=50, shade=(0.6, 1.2))


def build():
    rng = random.Random(41)
    o = [
        named('pave', lathe([(PAVE_R, 0), (PAVE_R, PAVE_H - 0.07), (PAVE_R - 0.08, PAVE_H)], N, PAVE, angle=30)),
        named('shop', lathe([(SHOP_R, PAVE_H), (SHOP_R, 0.62), (SHOP_R, SHOP_TOP + 0.02)], N, lambda i, c: RIM if i < N else (GLASS if i % 4 else WHITE), top=False, shade=(0.86, 1.06), angle=30)),
        named('door', box((1.5, 0.34, 2.2), (0, -SHOP_R + 0.02, PAVE_H + 1.1), WHITE)),
        named('door_l', box((0.58, 0.08, 1.9), (-0.32, -SHOP_R - 0.17, PAVE_H + 0.97), DEEP)),
        named('door_r', box((0.58, 0.08, 1.9), (0.32, -SHOP_R - 0.17, PAVE_H + 0.97), DEEP)),
        named('hood', box((2.5, 1.35, 0.2), (0, -SHOP_R - 0.42, PAVE_H + 2.36), CORAL, bevel=0.07)),
        named('core', lathe([(CORE_R, SHOP_TOP), (CORE_R, CROWN)], 12, lambda i, c: GLASS if i % 2 else DEEP, top=False, shade=(0.92, 1.1), angle=30)),
    ]
    for k in range(6):
        a = 2 * math.pi * (k + 0.5) / 6
        x, y = POST_R * math.cos(a), POST_R * math.sin(a)
        o.append(named(f'post{k}', tube([(x, y, PAVE_H), (x, y, TRAYS[-1][1] + 0.1)], 0.13, 5, WHITE, cap=False)))
    glow = []
    for i, (r, z, to, off) in enumerate(TRAYS):
        at = (off * math.cos(math.radians(to)), off * math.sin(math.radians(to)), 0)
        # mâm: đáy thon, thành ngoài bo, lòng trũng để đất
        o.append(named(f'tray{i}', lathe([(HOLE, z), (r - 0.55, z), (r, z + 0.26), (r - 0.03, z + TRAY_H), (HOLE, z + TRAY_H - 0.04)], N, lambda j, c: RIM if j < N else (0x9c7a5a if j >= 3 * N else WHITE), at=at, top=False, shade=(0.8, 1.05), angle=32)))
        big, small = CROPS[i]
        # luống rau: 12 tới 9 bụi nối nhau, mỗi bụi một chóp cao thấp khác nhau, cứ ba bụi có một bụi khác sắc
        o.append(named(f'crop{i}', bushes(r, z + TRAY_H, at, big, small, rng, 12 - i)))
        glow.append(named(f'light{i}', lathe([(r + 0.012, z + 0.30), (r + 0.006, z + 0.42)], N, 0x8ffcf0, at=at, top=False, shade=(1.0, 1.0))))
    o.append(named('dome', lathe([(1.7, CROWN - 0.05), (1.55, CROWN + 0.7), (0.95, CROWN + 1.25), (0.25, CROWN + 1.5)], 10, lambda i, c: GLASS if (i // 12 + i) % 2 else DEEP, shade=(0.92, 1.12), angle=30)))
    top = CROWN + 1.46
    o.append(named('stem', tube([(0, 0, top), (0.05, 0, top + 0.6), (0, 0, top + 1.2)], 0.2, 6, STEM)))
    o.append(named('leaf_l', leaf(-1, top + 1.05, 1.9)))
    o.append(named('leaf_r', leaf(1, top + 0.98, 2.3)))
    for k, (x, c) in enumerate(((-1.75, 0xe2604a), (1.8, 0x7cc850))):   # hai sọt rau trước quầy
        y = -SHOP_R - 0.35
        o.append(named(f'crate{k}', box((1.0, 0.7, 0.5), (x, y, PAVE_H + 0.25), 0xe8d3a6)))
        o.append(named(f'heap{k}', lathe([(0.36, PAVE_H + 0.48), (0.22, PAVE_H + 0.76)], 6, c, at=(x, y, 0), angle=30)))
    return {'foodTower': o, 'foodTowerGlow': glow}
