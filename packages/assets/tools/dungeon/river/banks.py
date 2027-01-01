"""Vật trên sông của tầng 2. Gốc ở mặt nước (z = 0), phần dưới nước chìm sẵn 0,5 đến 0,9 m.

| Node | Gốc | Ghi chú |
|---|---|---|
| reef_a, reef_b, reef_c | giữa, mặt nước | đá ngầm: nanh nhọn cao 2,7 m, tảng bè 1,3 m, cụm đôi 2 m; chân sẫm là ngấn ướt, bọt nước do game vẽ |
| bank_a, bank_b | giữa đoạn, mép nước | bờ sông 8 m chạy theo X, mặt trước (+Z trong game) quay ra nước, đất lùi 4 m ra sau ở độ cao 0,7 m. Hai đầu cùng một mặt cắt nên nối đuôi được, a và b trộn nhau |
| sandbar | giữa, mặt nước | bãi bồi 11 x 7 m, cao 0,45 m |
| dock | giữa mép sau, trên mặt ván | bến ván 4 x 5 m, mặt ván y = 0, vươn ra trước (+Z) |
| drift_log | giữa, mặt nước | cây trôi dài 5,4 m theo X |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c3 import *

STONE, STONE_D, STONE_L, WET = 0x6d7f8c, 0x4f5f6c, 0x93a5ae, 0x3a4854
MUD, SAND, SAND_D, GRASS, GRASS_L, REED, REED_L = 0x56503f, 0xb5ab8c, 0x8a836b, 0x5f7f4c, 0x7c9a58, 0x8c9a52, 0xb9b56c
WOOD, WOOD_D, WOOD_L, MOSS, PALE = 0x86807a, 0x5d5854, 0xa39c92, 0x6b8a52, 0xcdbf9c

ON = {'dock_post0': ['dock_deck'], 'dock_post1': ['dock_deck'], 'dock_post2': ['dock_deck'], 'dock_post3': ['dock_deck'], 'dock_beam': ['dock_deck'], 'twig0': ['trunk'], 'twig1': ['trunk'], 'twig2': ['trunk']}


def fang(rand, at, r, h, lean, n=8):
    """Nanh đá: vòng thuôn lệch dần, chân sẫm vì ướt."""
    zs = [(-0.7, 1.15), (-0.06, 1.08), (0.14, 1.0), (h * 0.38, 0.82), (h * 0.72, 0.5), (h, 0.14)]
    v, f = [], []
    for z, k in zs:
        t = max(0, z) / h
        for i in range(n):
            a = 2 * math.pi * i / n
            j = k * r * rand.uniform(0.84, 1.16)
            v.append((at[0] + lean[0] * t + j * math.cos(a), at[1] + lean[1] * t + j * math.sin(a), z + (rand.uniform(-0.1, 0.1) if z > 0.5 else 0)))
    for j in range(len(zs) - 1):
        for i in range(n):
            a, b, c, d = j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i
            f += [(a, b, c), (a, c, d)] if (i + j) % 2 else [(a, b, d), (b, c, d)]
    f.append(tuple(range((len(zs) - 1) * n, len(zs) * n)))
    shades = [lin(c) for c in (STONE, STONE, STONE_D, STONE_L)]
    return mesh(v, f, lambda i, p: lin(WET) if p.z < 0.1 else shades[rand.randrange(4)], angle=18, shade=(0.85, 1.15))


def bank(rand, seed):
    """Lưới mặt cắt: lòng nước, mép bùn, dốc cát, gờ cỏ, mặt đất."""
    prof = [(-0.9, -0.8), (-0.25, -0.12), (0.25, 0.1), (0.9, 0.34), (1.25, 0.66), (2.5, 0.74), (4.0, 0.7)]
    nx, v, f = 9, [], []
    for i in range(nx):
        end = i in (0, nx - 1)
        bay = 0 if end else 0.45 * math.sin(i * 2.1 + seed * 1.7)
        for j, (y, z) in enumerate(prof):
            k = 0 if end else 1
            v.append((i - 4, y + (bay if j < 5 else bay * 0.3) * k + k * rand.uniform(-0.1, 0.1), z + k * rand.uniform(-0.05, 0.05)))
    m = len(prof)
    for i in range(nx - 1):
        for j in range(m - 1):
            a, b, c, d = i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1
            f += [(a, b, c), (a, c, d)] if (i + j) % 2 else [(a, b, d), (b, c, d)]
    row = [MUD, MUD, SAND_D, SAND, GRASS, GRASS]
    def tone(i, p):
        c = row[min(5, i // 2 % (m - 1))]
        return [x * rand.uniform(0.9, 1.1) for x in lin(GRASS_L if c == GRASS and rand.random() < 0.3 else c)]
    out = [mesh(v, f, tone, angle=18, shade=(1, 1))]
    for x, y, s in ((-2.6, 0.15, 1.1), (0.7, -0.1, 0.8), (1.6, 0.35, 1.35)) if seed else ((-1.4, 0.0, 1.4), (-0.4, 0.3, 0.75), (2.7, 0.1, 1.0)):
        out.append(rock(rand, (x, y, -0.35), (s, s * 0.85, s * 0.95), vary(STONE, rand), n=7, top=MOSS if s > 1 else None))
    for x, y in ((-3.1, 1.0), (2.8, 0.9), (0.2, 1.1)) if seed else ((-2.8, 0.7), (1.2, 0.95), (3.2, 1.0)):
        for k in range(6):
            out.append(leaf((x + rand.uniform(-0.3, 0.3), y + rand.uniform(-0.2, 0.2), 0.02), rand.uniform(0, 6.28), rand.uniform(1.0, 1.4), rand.uniform(1.0, 1.55), 0.13, REED if k % 2 else REED_L))
    return out


def sandbar(rand):
    rings, n = [(1.0, -0.5), (0.97, -0.05), (0.86, 0.12), (0.6, 0.36), (0.3, 0.45)], 16
    wob = [rand.uniform(0.88, 1.1) for _ in range(n)]
    o = lathe(rings, n, lambda i, p: [x * rand.uniform(0.94, 1.06) for x in lin(SAND_D if p.z < 0.1 else SAND)], bumps=lambda i, j: wob[i], angle=15, shade=(1, 1))
    o.scale = (5.5, 3.5, 1)
    out = [o]
    for x, y, s in ((-2.6, 0.9, 0.7), (-2.0, 1.3, 0.45), (2.9, -0.8, 0.85), (1.2, 1.4, 0.4)):
        out.append(rock(rand, (x, y, 0.08), (s, s, s * 0.8), vary(STONE, rand), n=6))
    for x, y in ((3.2, 0.9), (-3.4, -0.5)):
        for k in range(7):
            out.append(leaf((x + rand.uniform(-0.3, 0.3), y + rand.uniform(-0.3, 0.3), 0.12), rand.uniform(0, 6.28), rand.uniform(0.9, 1.4), rand.uniform(0.7, 1.2), 0.13, REED if k % 2 else REED_L))
    return out


def dock(rand):
    out = []
    n = 9
    for i in range(n):
        y1 = -i * 5 / n
        w = 2 + rand.uniform(-0.02, 0.16)
        o = box((2 * w, 5 / n - 0.06, 0.12), (rand.uniform(-0.05, 0.05), y1 - 2.5 / n, -0.06), [x * rand.uniform(0.86, 1.1) for x in lin(WOOD)], shade=(0.8, 1))
        out.append(o)
    out.append(named('dock_deck', box((3.7, 4.9, 0.14), (0, -2.5, -0.17), WOOD_D)))
    for k, (x, y) in enumerate(((-1.95, -0.5), (1.95, -0.5), (-1.95, -4.7), (1.95, -4.7))):
        h = 0.95 if k > 1 else 0.55
        out.append(named(f'dock_post{k}', limb([(x, y, -1.4), (x, y, h - 0.16), (x, y, h)], [0.17, 0.15, 0.145], 7, lambda i, p, h=h: lin(PALE if p.z > h - 0.12 else WOOD_L))))
    out.append(named('dock_beam', limb([(-2.1, -4.7, -0.3), (2.1, -4.7, -0.3)], [0.12, 0.12], 6, WOOD_D)))
    return out


def drift(rand):
    bark = vary(0x6f6258, rand, 0.15)
    out = [named('trunk', limb([(-2.7, 0.1, 0.02), (-1.3, -0.05, 0.05), (0.3, 0.05, 0.02), (1.6, -0.03, 0.06), (2.5, 0.05, 0.1)], [0.24, 0.32, 0.36, 0.4, 0.5], 8, bark, angle=25)),
           limb([(-2.7, 0.1, 0.02), (-2.74, 0.1, 0.02)], [0.19, 0.19], 8, PALE)]
    for k, (a, b, c, r) in enumerate((((-1.5, 0, 0.2), (-1.7, 0.5, 0.75), (-2.1, 0.7, 1.15), 0.13), ((-0.2, 0, 0.1), (-0.3, -0.7, 0.45), (-0.8, -1.2, 0.5), 0.12), ((0.9, 0, 0.3), (0.8, 0.25, 0.85), (0.5, 0.2, 1.2), 0.1))):
        out.append(named(f'twig{k}', limb([a, b, c], [r, r * 0.7, 0.02], 5, bark, angle=25)))
    for i in range(6):
        a = i * 1.05 + 0.3
        out.append(limb([(2.3, 0.3 * math.cos(a), 0.1 + 0.3 * math.sin(a)), (2.8, 0.55 * math.cos(a), 0.1 + 0.55 * math.sin(a)), (3.0, 0.95 * math.cos(a + 0.2), 0.1 + 0.9 * math.sin(a + 0.2))], [0.19, 0.12, 0.02], 5, bark, angle=25))
    for x, s in ((-0.6, 0.5), (1.5, 0.6)):
        out.append(ball(0.4, (x, 0.05, 0.28), MOSS, s=(1.5 * s, 0.75, 0.42), n=7, m=4, jag=0.1, rand=rand))
    return out


def build():
    r = random.Random(12)
    return {'reef_a': [fang(r, (0, 0), 1.25, 2.7, (0.35, -0.1)), fang(r, (1.25, -0.5), 0.55, 0.95, (0.1, 0), 7)],
            'reef_b': [fang(r, (0, 0), 1.75, 1.3, (-0.3, 0.1), 9), fang(r, (-1.5, 0.5), 0.6, 0.7, (-0.1, 0), 6)],
            'reef_c': [fang(r, (-0.75, 0.1), 0.95, 2.0, (-0.35, 0.1)), fang(r, (0.85, -0.15), 0.8, 1.5, (0.4, -0.1), 7)],
            'bank_a': bank(random.Random(21), 0), 'bank_b': bank(random.Random(22), 1), 'sandbar': sandbar(random.Random(23)), 'dock': dock(random.Random(24)), 'drift_log': drift(random.Random(25))}
