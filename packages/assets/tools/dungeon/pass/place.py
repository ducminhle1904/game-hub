"""Công trình ở đèo, tầng 2. Mặt trước quay ra +Z của game.

| Node | Gốc | Ghi chú |
|---|---|---|
| tea_stall, tea_stall_glow | giữa nền quán | quán trà bên đường: mái tranh một dốc có rèm noren, cây dù giấy đỏ che nửa kia, chõng trải nỉ đỏ bày ấm giỏ, bát, chuối, chum nước; rộng 3,4, sâu 2,4, cao 2,7 m; glow là bếp than và ngọn đèn dầu |
| wayside, wayside_glow | chân bệ | miếu nhỏ hokora trên trụ đá cao 2,4 m: thân đỏ son, mái đồng xanh có sừng chéo hai đầu, dây thiêng, bát hương; glow là đèn trong lòng miếu |
| cave_mouth, cave_mouth_glow | giữa ngưỡng hang | cửa hang hình mõm cáo: rộng 12, cao 8,6, sâu 5,5 m; miệng rộng 4,6, cao 4 m, nanh đá hai bên; glow là đôi mắt xếch |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c4 import *
from forest._wood import lump, thatch
from village.place import roof

COPPER, COPPER_L = 0x4a8078, 0x66a396
ROCK, ROCK_D, ROCK_L, CAVE = 0x7d8798, 0x5e677b, 0x9aa5b6, 0x141522
SNOUT, PALE_ROCK = 0xa08f98, 0xd3d8e2
ON = {**{f'tpost{i}': ['ground'] for i in range(4)}, 'tbar0': ['tpost0', 'tpost1'], 'tbar1': ['tpost2', 'tpost3'], 'rafter0': ['tbar0', 'tbar1', 'thatch0', 'thatch1', 'thatch2'], 'bed': ['bleg0', 'bleg1', 'bleg2', 'bleg3'], **{f'bleg{i}': ['ground'] for i in range(4)}, 'basket': ['bed'], 'jar': ['ground'],
      'brolly': ['dome'], 'pil': ['ground', 'tray'], 'tray': ['nook_l', 'nook_r'], 'eave': ['nook_l', 'nook_r', 'wayside_roof_under'], 'muzzle': ['brow'], 'nose': ['muzzle']}


def tea_stall():
    out, W = [], 1.45
    E = 0.42  # mái tranh che nửa trái tới đây, nửa phải là cây dù
    for i, (x, y, h) in enumerate(((-W, -0.75, 2.35), (E, -0.75, 2.35), (-W, 1.0, 1.85), (E, 1.0, 1.85))):
        out += bamboo((x, y, 0), (x, y, h), 0.07, name=f'tpost{i}', step=1.1)
    for i, (y, z) in enumerate(((-0.75, 2.32), (1.0, 1.82))):
        out.append(named(f'tbar{i}', limb([(-W - 0.2, y, z), (E + 0.2, y, z)], [0.06, 0.06], 5, BAM_D)))
    at = lambda y: 2.34 - (y + 0.75) * 0.286
    roof_ = thatch('thatch', 2.45, [(a, at(a) + 0.13 + 0.03 * (3 - i), b, at(b) + 0.1) for i, (a, b) in enumerate(((0.35, 1.3), (-0.35, 0.6), (-0.98, -0.1)))][::1], seed=9, n=6)
    for o in roof_:
        o.location.x = -0.525
    out += roof_
    for i, x in enumerate((-1.25, 0.25)):
        out.append(named(f'rafter{i}', limb([(x, -1.0, at(-1.0) + 0.03), (x, 1.25, at(1.25) + 0.03)], [0.065, 0.065], 5, BAM_D)))
    out += noren(-1.36, 0.34, -0.755, 2.3, 0.38, 4, (NAVY,), CREAM)
    # dù giấy đỏ: nón thấp, vành ngà
    cx, cy, rr, m = 0.95, -0.2, 0.82, 10
    dome = lambda u, v: (cx + rr * (1 - v) * math.cos(2 * math.pi * u), cy + rr * (1 - v) * math.sin(2 * math.pi * u), 2.16 + 0.42 * v)
    out += [named('brolly', limb([(cx, cy, 0), (cx, cy, 2.6)], [0.045, 0.035], 5, LACQ)), named('dome', grid(m, 3, dome, lambda i, p: (SON, PAPER, SON)[i // m] if i % 2 else (SON_L, PAPER, SON_L)[i // m], wrap=True, back=0x8a4a3a, angle=12)), lathe([(0.1, 2.5), (0.04, 2.63)], 6, LACQ, at=(cx, cy, 0), angle=30)]
    # chõng tre
    out.append(named('bed', box((2.3, 0.95, 0.07), (-0.2, -0.35, 0.56), BAM)))
    out += [box((1.9, 0.98, 0.02), (-0.2, -0.35, 0.602), SON), box((1.9, 0.02, 0.2), (-0.2, -0.835, 0.51), SON_D)]  # nỉ đỏ
    for i, (x, y) in enumerate(((-1.25, -0.74), (0.85, -0.74), (-1.25, 0.04), (0.85, 0.04))):
        out.append(named(f'bleg{i}', limb([(x, y, 0), (x, y, 0.55)], [0.05, 0.05], 5, BAM_D)))
    # ấm giỏ: giỏ tre ủ ấm sứ
    out += [named('basket', lathe([(0.2, 0.59), (0.27, 0.68), (0.27, 0.9), (0.22, 0.95)], 8, lambda i, p: WOOD_L if (i // 8 + i) % 2 else WOOD, at=(-0.85, -0.3, 0), bottom=True, angle=30)), ball(0.16, (-0.85, -0.3, 0.97), CREAM, s=(1, 1, 0.7), n=7, m=4), ball(0.05, (-0.85, -0.3, 1.1), 0x3c5a9c, n=5, m=3), limb([(-0.68, -0.34, 0.96), (-0.5, -0.38, 1.08)], [0.045, 0.03], 5, CREAM)]
    for i, (x, y) in enumerate(((-0.4, -0.6), (-0.12, -0.5), (0.14, -0.64))):
        out.append(lathe([(0.055, 0.594), (0.1, 0.68)], 7, CREAM if i != 1 else 0x8fb0d8, at=(x, y, 0), bottom=True, angle=30))
    for i in range(5):  # nải chuối
        a = -0.6 + i * 0.3
        out.append(limb([(0.45, -0.12, 0.61), (0.45 + 0.12 * math.cos(a), -0.12 + 0.12 * math.sin(a), 0.7), (0.45 + 0.17 * math.cos(a), -0.12 + 0.17 * math.sin(a), 0.83)], [0.03, 0.045, 0.012], 4, 0xe3d05c))
    out += [named('jar', lathe([(0.22, 0), (0.36, 0.22), (0.38, 0.46), (0.25, 0.66), (0.29, 0.72)], 9, 0x8a5a48, at=(1.05, 0.5, 0), bottom=True, top=False, angle=45)), lathe([(0.24, 0.66), (0.001, 0.66)], 9, 0x3a6a8a, at=(1.05, 0.5, 0), top=False), limb([(1.05, 0.5, 0.68), (1.3, 0.35, 0.95)], [0.03, 0.025], 4, WOOD_L)]
    out += [lathe([(0.2, 0), (0.24, 0.3), (0.18, 0.34)], 7, 0xa8583e, at=(1.1, -0.45, 0), bottom=True, angle=30), ball(0.17, (1.1, -0.45, 0.44), 0x4c4a58, s=(1, 1, 0.8), n=7, m=4), limb([(1.24, -0.48, 0.46), (1.36, -0.5, 0.56)], [0.035, 0.022], 4, 0x4c4a58)]
    out += [limb([(1.0, -0.75, 2.3), (1.0, -0.75, 2.1)], [0.014, 0.014], 3, INK), lathe([(0.1, 2.06), (0.12, 2.1), (0.05, 2.14)], 6, BRONZE, at=(1.0, -0.75, 0), bottom=True, angle=30), lathe([(0.1, 1.86), (0.1, 1.9)], 6, BRONZE, at=(1.0, -0.75, 0), bottom=True, angle=30)]
    glow = [lathe([(0.07, 1.9), (0.095, 1.98), (0.07, 2.06)], 6, WHITE, at=(1.0, -0.75, 0), shade=FLAT), prism([(-0.09, 0), (0.09, 0), (0.05, 0.1), (0, 0.05), (-0.04, 0.12)], 0.03, WHITE, at=(1.1, -0.67, 0.08), shade=FLAT)]
    return out, glow


def wayside(rand):
    out = [named('pil', lathe([(0.5, 0), (0.46, 0.2), (0.24, 0.3), (0.22, 0.9), (0.4, 1.0)], 4, lambda i, p: STONE_D if p.z < 0.25 else STONE, phase=0.5, bottom=True, angle=25)), named('tray', box((1.0, 0.86, 0.12), (0, 0, 1.05), STONE_L)),
           named('nook_l', box((0.1, 0.6, 0.56), (-0.38, 0.06, 1.38), SON)), named('nook_r', box((0.1, 0.6, 0.56), (0.38, 0.06, 1.38), SON)), box((0.8, 0.08, 0.56), (0, 0.34, 1.38), SON_D), named('eave', box((0.9, 0.66, 0.12), (0, 0.06, 1.7), SON_D)), box((0.16, 0.16, 0.16), (0, -0.26, 1.19), BRONZE)]
    r = roof(0.72, 0.6, 0.42, 0.18, 0.04, 'wayside_roof', rand, rows=2, cols=4)
    for i, o in enumerate(r):  # mái đồng lên rỉ xanh
        paint(o, lambda p: lin(COPPER_L if p.index % 3 == 0 else COPPER))
    out += put(r, (0, 0.04, 1.66))
    for s in (-1, 1):
        for t in (-1, 1):
            out.append(box((0.05, 0.06, 0.42), (s * 0.27, 0.04 + t * 0.06, 2.2), SON, rot=(t * 0.6, 0, 0)))
        out.append(limb([(s * 0.1, -0.1, 2.16), (s * 0.1, 0.18, 2.16)], [0.045, 0.045], 5, GOLD))
    out += [rope([(-0.4, -0.27, 1.62), (-0.2, -0.29, 1.56), (0, -0.3, 1.54), (0.2, -0.29, 1.56), (0.4, -0.27, 1.62)], [0.03, 0.045, 0.055, 0.045, 0.03])] + [shide((x + 0.01, -0.31, 1.54), 0.3) for x in (-0.15, 0.15)]
    for dx in (-0.04, 0.04):
        out.append(limb([(dx * 0.5, -0.26, 1.25), (dx * 1.6, -0.27, 1.5)], [0.012, 0.01], 3, RED))
    for s in (-1, 1):
        out.append(rock(rand, (s * 0.5, -0.14 * s, -0.04), (0.56, 0.42, 0.32), ROCK, n=6, m=3, top=MOSS))
    glow = [prism([(-0.26, 1.14), (0.26, 1.14), (0.26, 1.52), (0, 1.6), (-0.26, 1.52)], 0.03, WHITE, at=(0, 0.285, 0), shade=FLAT)] + [ball(0.026, (dx * 1.6, -0.27, 1.51), WHITE, n=4, m=3, shade=FLAT) for dx in (-0.04, 0.04)]
    return out, glow


def prism_face(tri, s, color):
    """Mảng tam giác dán lên mặt tai, dày 6 cm."""
    return sheet(tri if s > 0 else tri[::-1], color, 0.08)


def cave_mouth():
    """Đầu cáo bằng đá: cửa hang là miệng há, mõm ngắn hất lên làm mái, tai là hai mỏm đá. Camera chúc 50 độ nên mõm không được nhô quá xa, không thì che mất miệng hang."""
    G = (ROCK_D, ROCK, ROCK_L)
    out = []
    sym = lambda pts: pts + [(-x, y, z) for x, y, z in pts]
    v = sym([(2.35, -0.5, 0), (4.3, 0.5, 0), (4.7, 0.6, 3.0), (3.9, 0.1, 5.4), (1.5, -0.5, 6.1), (0.0, -0.55, 6.0), (2.45, -0.9, 3.7), (1.1, -1.2, 4.2), (4.4, 3.0, 0), (4.5, 3.0, 3.4), (3.4, 3.0, 5.8), (0.0, 3.0, 6.3), (2.35, 2.7, 0), (2.35, 2.7, 3.9)])
    k = 14
    half = [(0, 1, 2, 6), (6, 2, 3), (6, 3, 4), (7, 6, 4), (7, 4, 5), (1, 8, 9, 2), (2, 9, 10, 3), (3, 10, 11, 4), (4, 11, 5), (12, 0, 6, 13)]
    tone = [PALE_ROCK, ROCK_L, ROCK_L, ROCK_L, ROCK_L, ROCK_D, ROCK_D, ROCK, ROCK, CAVE] * 2
    out.append(named('brow', mesh(v, half + [tuple(reversed([q + k for q in t])) for t in half], lambda i, p: tone[i], angle=12, shade=(0.8, 1.12))))
    # mõm: nêm thon, sống mũi sẫm, hai bên mép trắng, chóp mũi đen
    m = [(0.55, -1.0, 5.9), (-0.55, -1.0, 5.9), (1.5, -0.8, 4.1), (-1.5, -0.8, 4.1), (0.34, -2.5, 4.55), (-0.34, -2.5, 4.55), (0.42, -2.4, 4.05), (-0.42, -2.4, 4.05), (0.6, -0.1, 6.05), (-0.6, -0.1, 6.05), (1.55, 0.4, 4.0), (-1.55, 0.4, 4.0)]
    out.append(named('muzzle', mesh(m, [(1, 5, 4, 0), (0, 4, 6, 2), (3, 7, 5, 1), (5, 7, 6, 4), (7, 3, 2, 6), (8, 9, 1, 0), (8, 0, 2, 10), (9, 11, 3, 1), (3, 11, 10, 2)], lambda i, p: (SNOUT, PALE_ROCK, PALE_ROCK, INK, CAVE, SNOUT, ROCK_L, ROCK_L, CAVE)[i], angle=12, shade=(0.85, 1.12))))
    out.append(lump('nose', (0, -2.45, 4.5), (0.48, 0.34, 0.32), (INK, 0x34303e, 0x4a4656), 5, sub=0, rough=0.06))
    # lòng hang: vách sau và sàn tối chạy ra tận mép miệng
    out.append(mesh([(-2.4, 2.7, 0.02), (2.4, 2.7, 0.02), (2.4, 2.7, 4.3), (-2.4, 2.7, 4.3), (-2.4, 0.0, 4.15), (2.4, 0.0, 4.15), (-2.3, -0.55, 0.02), (2.3, -0.55, 0.02), (1.2, -1.15, 0.02), (-1.2, -1.15, 0.02)], [(0, 1, 2, 3), (3, 2, 5, 4), (6, 9, 8, 7, 1, 0)], lambda i, p: CAVE if i < 2 else 0x232436, angle=10))
    for s, t in ((-1, 'l'), (1, 'r')):
        side = lambda f: f if s > 0 else [tuple(reversed(q)) for q in f]
        # tai: mỏm đá nhọn dày, lòng tai sẫm
        e = [(s * x, y, z) for x, y, z in ((1.3, 0.1, 5.7), (3.8, 0.6, 5.1), (3.6, 0.5, 8.6), (2.6, 1.9, 5.7))]
        out.append(named(f'ear_{t}', mesh(e, side([(0, 1, 2), (1, 3, 2), (3, 0, 2)]), lambda i, p: ROCK_L if i == 0 else ROCK, angle=10, shade=(0.8, 1.12))))
        on = lambda a, b: [e[0][i] + (e[1][i] - e[0][i]) * a + (e[2][i] - e[0][i]) * b - 0.03 * (i == 1) for i in range(3)]
        out.append(prism_face([on(0.22, 0.08), on(0.74, 0.06), on(0.17, 0.66)], s, 0x6c5a78))
        # má xù: ba mảng đá nhọn trắng chĩa ra ngoài
        for j, (x0, z0, x1, z1) in enumerate(((3.2, 3.9, 5.9, 3.5), (3.3, 2.9, 5.7, 2.0), (3.3, 1.8, 5.2, 0.5))):
            p = [(s * x, y, z) for x, y, z in ((x0, -0.9, z0 + 0.5), (x0, -0.9, z0 - 0.7), (x1, 0.3, z1), (x0, 0.6, z0))]
            out.append(mesh(p, side([(0, 1, 2), (0, 2, 3), (1, 3, 2)]), (PALE_ROCK, ROCK_L, PALE_ROCK)[j], angle=10, shade=(0.85, 1.1)))
        out.append(lump(f'jaw_{t}', (s * 3.1, -0.45, 0.55), (0.95, 0.8, 1.1), G, 60 + s, sub=0, rough=0.14, flat=0.5))
        out.append(lump(f'cheek_{t}', (s * 4.9, 1.6, 0.8), (1.0, 1.3, 1.6), G, 64 + s, sub=0, rough=0.2, flat=0.5))
        out += [limb([(s * 1.25, -1.05, 4.2), (s * 1.24, -1.25, 3.5), (s * 1.1, -1.2, 2.7)], [0.3, 0.2, 0], 5, CREAM), limb([(s * 2.3, -0.75, 0), (s * 2.15, -0.9, 0.75), (s * 1.95, -0.85, 1.5)], [0.32, 0.22, 0], 5, CREAM), limb([(s * 1.45, -1.1, 0), (s * 1.4, -1.15, 0.7)], [0.2, 0], 4, CREAM)]
    eyes = []
    for s in (-1, 1):
        q = [(s * x, y, z) for x, y, z in ((1.3, -0.92, 4.95), (2.1, -0.72, 4.75), (3.35, -0.12, 5.45), (2.2, -0.44, 5.45))]
        eyes.append(sheet(q if s > 0 else q[::-1], WHITE, 0.14, shade=FLAT))
    return out, eyes


def build():
    a, ag = tea_stall()
    b, bg = wayside(random.Random(81))
    c, cg = cave_mouth()
    return {'tea_stall': a, 'tea_stall_glow': ag, 'wayside': b, 'wayside_glow': bg, 'cave_mouth': c, 'cave_mouth_glow': cg}
