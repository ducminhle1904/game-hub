"""Lán thợ săn, bếp tiều phu, hang cọp. Mặt trước (chỗ người chơi đứng) là -Y.

hut: lán mái tranh, 4,2 x 3 x 3 m. kitchen: bếp đá, nồi treo, thớt chẻ củi, đống củi; kitchen_glow: lửa và than.
den: hang đá 6,4 x 4,4 x 3,4 m, miệng hang rộng 2,6 m; den_glow: đôi mắt trong hang (hiện lúc cọp nấp).
"""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _wood import *

ON = {**{f'post{i}': ['ground'] for i in range(4)}, 'beamF': ['post0', 'post1'], 'beamB': ['post2', 'post3'], 'roof0': ['rafter0', 'rafter1'], 'rafter0': ['beamF', 'beamB'], 'rafter1': ['beamF', 'beamB'],
      'bench': ['legA', 'legB'], 'legA': ['ground'], 'legB': ['ground'], 'hide': ['slat3'], 'tripod0': ['ground'], 'tripod1': ['ground'], 'tripod2': ['ground'], 'chain': ['tripod0', 'bail'], 'bail': ['pot'], 'block': ['ground'], 'axe': ['block'], 'haft': ['axe'],
      'mouth': ['rockL', 'rockR', 'rockT'], 'rockT': ['rockL', 'rockR']}


def hut():
    out = []
    F, B_, W = -1.15, 1.15, 1.75
    for i, (x, y, h) in enumerate(((-W, F, 2.7), (W, F, 2.7), (-W, B_, 1.75), (W, B_, 1.75))):
        out.append(taper(f'post{i}', [(x, y, 0), (x + 0.04, y, h * 0.5), (x, y, h)], [0.13, 0.11, 0.10], 6, BARK))
    out.append(log('beamF', (-2.1, F, 2.68), (2.1, F, 2.68), 0.10, 6))
    out.append(log('beamB', (-2.1, B_, 1.73), (2.1, B_, 1.73), 0.10, 6))
    for i, x in enumerate((-1.6, 1.6)):
        out.append(log(f'rafter{i}', (x, F - 0.5, 3.0), (x, B_ + 0.5, 1.62), 0.07, 5))
    at = lambda y: 2.98 - (y - F + 0.5) * 0.44
    edges = [(-1.75, -0.75), (-0.95, 0.15), (-0.05, 1.05), (0.8, 1.75)]
    out += thatch('roof', 4.2, [(a, at(a) + 0.16 + 0.03 * (3 - i), b, at(b) + 0.13) for i, (a, b) in enumerate(edges)], seed=3)
    # vách sau bằng phên, tấm da thú căng, giáo dựng, sừng treo, ghế
    for i in range(7):
        x = -1.5 + i * 0.5
        out.append(taper(f'slat{i}', [(x, B_ - 0.02, 0), (x + 0.03, B_ - 0.02, 1.68)], [0.1, 0.085], 5, (BARK_L, BARK, BARK_D)[i % 3]))
    hide = [(0.35, 1.62), (0.62, 1.5), (0.5, 1.15), (0.68, 0.72), (0.34, 0.62), (0, 0.42), (-0.34, 0.62), (-0.68, 0.72), (-0.5, 1.15), (-0.62, 1.5), (-0.35, 1.62), (0, 1.72)]
    out.append(named('hide', prism(hide, 0.05, 0xd9b27c, at=(0.55, B_ - 0.112, 0.06), shade=(0.85, 1.1))))
    for i, z in enumerate((0.9, 1.15, 1.4)):
        out.append(named(f'mark{i}', prism([(-0.3, 0), (0, 0.05), (0.3, 0), (0, -0.05)], 0.03, DARK, at=(0.55, B_ - 0.142, z))))
    out += [named('bench', box((1.5, 0.42, 0.1), (-0.75, 0.45, 0.47), BARK_L, bevel=0.025)), log('legA', (-1.3, 0.45, 0.0), (-1.3, 0.45, 0.44), 0.12, 6), log('legB', (-0.2, 0.45, 0.0), (-0.2, 0.45, 0.44), 0.12, 6)]
    for i, (x, t) in enumerate(((1.98, 0.1), (2.16, -0.02))):
        out.append(taper(f'spear{i}', [(x + 0.18, -0.55 - i * 0.25, 0), (x - 0.16 + t * 0.2, -0.95 - i * 0.1, 2.45)], [0.035, 0.03], 5, BARK_L))
        out.append(taper(f'head{i}', [(x - 0.155 + t * 0.2, -0.945 - i * 0.1, 2.40), (x - 0.19 + t * 0.2, -0.99 - i * 0.1, 2.58), (x - 0.24 + t * 0.2, -1.05 - i * 0.1, 2.88)], [0.045, 0.10, 0], 4, STONE_L, cap=True))
    for s in (-1, 1):
        out.append(taper(f'antler{s}', [(-0.9 + s * 0.05, F - 0.1, 2.68), (-0.9 + s * 0.38, F - 0.28, 2.86), (-0.9 + s * 0.42, F - 0.3, 3.22)], [0.06, 0.05, 0], 5, BONE, cap=False))
        out.append(taper(f'tine{s}', [(-0.9 + s * 0.33, F - 0.26, 2.83), (-0.9 + s * 0.68, F - 0.42, 3.0)], [0.045, 0], 4, BONE, cap=False))
    out.append(lump('skullA', (-0.9, F - 0.2, 2.56), (0.15, 0.17, 0.2), (BONE, BONE, BONE), 5, sub=0, rough=0.05))
    return out


def kitchen():
    out, r = [], random.Random(9)
    for i in range(9):
        a = 2 * math.pi * i / 9
        out.append(rock(f'stone{i}', (0.72 * math.cos(a), 0.72 * math.sin(a), 0), (0.24, 0.2, 0.2), 100 + i))
    for i in range(3):
        a = 2 * math.pi * i / 3 + 0.5
        c, s = math.cos(a), math.sin(a)
        out.append(taper(f'tripod{i}', [(1.05 * c, 1.05 * s, 0), (-0.06 * c, -0.06 * s, 2.15)], [0.065, 0.05], 5, BARK_D))
        out.append(log(f'fuel{i}', (0.5 * c, 0.5 * s, 0.1), (-0.28 * c, -0.28 * s, 0.24), 0.10, 6))
    out.append(taper('chain', [(0, 0, 2.06), (0, 0, 1.37)], [0.028, 0.028], 4, IRON))
    out.append(named('pot', lathe([(0.0001, 0.68), (0.24, 0.70), (0.37, 0.86), (0.38, 1.04), (0.31, 1.16), (0.35, 1.22), (0.29, 1.22), (0.27, 1.14), (0.0001, 1.13)], 10, lambda i, c: 0xd7b46a if i >= 70 else IRON, top=False, angle=40)))
    out.append(named('bail', tube([(0.35 * math.cos(a), 0, 1.18 + 0.2 * math.sin(a)) for a in [math.pi * i / 6 for i in range(7)]], 0.024, 4, IRON)))
    # thớt và rìu
    out.append(named('block', lathe([(0.40, 0), (0.36, 0.1), (0.35, 0.52), (0.33, 0.55), (0.0001, 0.56)], 10, lambda i, c: BARK if i < 20 else CUT, at=(1.85, -0.35, 0), top=False, angle=35)))
    out.append(named('axe', prism([(-0.02, -0.11), (0.16, -0.12), (0.34, -0.22), (0.36, 0.14), (0.16, 0.07), (-0.02, 0.07)], 0.08, STONE_L, at=(1.72, -0.35, 0.69), rot=(0, math.radians(68), 0), bevel=0.012)))
    out.append(taper('haft', [(1.64, -0.35, 0.70), (2.02, -0.35, 1.0), (2.45, -0.38, 1.26)], [0.045, 0.042, 0.05], 6, BARK_L))
    # đống củi ba tầng
    for j, n in enumerate((4, 3, 2)):
        for i in range(n):
            y = 0.55 + (i - (n - 1) / 2) * 0.31
            k = r.uniform(-0.06, 0.06)
            out.append(log(f'wood{j}{i}', (-2.35 + k, y, 0.16 + j * 0.27), (-1.2 + k, y, 0.16 + j * 0.27), 0.155, 7, bark=(BARK, BARK_D, BARK_L)[(i + j) % 3]))
    for i, x in enumerate((-2.2, -1.35)):
        for s in (-1, 1):
            out.append(taper(f'stake{i}{s}', [(x, 0.55 + s * 0.68, 0), (x, 0.55 + s * 0.66, 0.85)], [0.06, 0.05], 5, BARK_D))
    for i, (x, y, a) in enumerate(((1.35, 0.5, 0.4), (1.75, 0.55, 1.9), (2.35, 0.25, 0.9))):
        c, s = math.cos(a) * 0.3, math.sin(a) * 0.3
        out.append(log(f'split{i}', (x - c, y - s, 0.1), (x + c, y + s, 0.1), 0.10, 5))
    glow = [lump('coals', (0, 0, 0.14), (0.44, 0.44, 0.12), (0xff6a18, 0xff6a18, 0xffa030), 6, sub=0)]
    for i in range(5):
        a = 2 * math.pi * i / 5 + 0.3
        d = 0.0 if i == 4 else 0.22
        glow.append(taper(f'flame{i}', [(d * math.cos(a), d * math.sin(a), 0.16), (d * 1.1 * math.cos(a), d * 1.1 * math.sin(a), 0.36), (d * 0.6 * math.cos(a) + 0.03, d * 0.6 * math.sin(a), 0.66 if i < 4 else 0.62)], [0.10, 0.11, 0], 5, 0xffb040 if i % 2 else 0xff8a24, cap=False))
    return out, glow


def den():
    out = [
        rock('rockL', (-2.1, 0.2, 0), (1.25, 1.5, 1.55), 201, sub=1), rock('rockR', (2.15, 0.3, 0), (1.2, 1.45, 1.4), 202, sub=1),
        rock('rockB', (0.1, 1.5, 0), (2.5, 1.2, 1.95), 203, sub=1), lump('rockT', (0.05, 0.25, 2.48), (2.25, 1.45, 0.8), (STONE_D, STONE, MOSS), 204, sub=1),
        rock('bouldA', (-3.1, -0.9, 0), (0.55, 0.5, 0.45), 205, colors=(STONE_D, STONE, MOSS)), rock('bouldB', (2.9, -1.0, 0), (0.7, 0.55, 0.5), 206), rock('bouldC', (3.45, -0.3, 0), (0.4, 0.4, 0.3), 207, colors=(STONE_D, STONE, MOSS)),
    ]
    arc = [(1.28 * math.cos(a), 1.0 + 1.05 * math.sin(a)) for a in [math.pi * i / 8 for i in range(9)]]
    out.append(named('mouth', prism([(1.34, 0), *arc, (-1.34, 0)], 1.1, DARK, at=(0, -0.28, 0), shade=(1, 1))))
    # răng đá trên miệng hang, vết cào, cỏ rủ
    for i, (x, l) in enumerate(((-0.85, 0.5), (-0.45, 0.32), (0.5, 0.38), (0.9, 0.55))):
        z = 1.0 + 1.05 * math.sqrt(max(0, 1 - (x / 1.28) ** 2)) + 0.16
        out.append(taper(f'fang{i}', [(x, -0.72, z + 0.22), (x * 0.97, -1.0, z - l * 0.5), (x * 0.95, -0.98, z - l)], [0.16, 0.10, 0], 5, STONE_L, cap=True))
    for i in range(3):
        out.append(taper(f'claw{i}', [(-2.0 + i * 0.24, -1.06 + i * 0.05, 1.55 - i * 0.05), (-2.12 + i * 0.24, -1.20 + i * 0.05 - 0.06 * (i == 0), 1.05), (-2.02 + i * 0.24, -1.20 + i * 0.05, 0.60)], [0.0301, 0.075, 0], 4, DARK, cap=False))
    for i, (x, y, z) in enumerate(((-1.5, -0.75, 2.75), (1.4, -0.7, 2.8), (0.1, -1.05, 2.95))):
        out.append(lump(f'moss{i}', (x, y, z), (0.7, 0.5, 0.3), (LEAF_D, MOSS, LEAF_L), 210 + i, sub=0))
    # xương rải trước cửa
    for i, (x, y, a, l) in enumerate(((-0.9, -1.75, 0.5, 0.6), (0.7, -1.6, 2.3, 0.5), (0.2, -2.15, 1.1, 0.42))):
        c, s = math.cos(a) * l / 2, math.sin(a) * l / 2
        out.append(taper(f'bone{i}', [(x - c, y - s, 0.07), (x + c, y + s, 0.07)], [0.05, 0.05], 5, BONE))
        out += [lump(f'knob{i}{k}', (x + k * c * 1.05, y + k * s * 1.05, 0.085), (0.09, 0.09, 0.085), (BONE, BONE, BONE), 3, sub=0, rough=0.05) for k in (-1, 1)]
    for i in range(4):
        out.append(taper(f'rib{i}', [(-1.75 + i * 0.2, -1.55, 0), (-1.85 + i * 0.2, -1.62, 0.36), (-1.66 + i * 0.2, -1.88, 0.52)], [0.045, 0.04, 0], 4, BONE, cap=False))
    eyes = [named(f'eye{s}', prism([(-0.16, 0.03), (0, -0.05), (0.13, 0.02), (0.02, 0.07)] if s > 0 else [(-0.13, 0.02), (0, -0.05), (0.16, 0.03), (-0.02, 0.07)], 0.03, 0xffffff, at=(s * 0.3, -0.86, 0.95))) for s in (-1, 1)]
    return out, eyes


def build():
    k, kg = kitchen()
    d, dg = den()
    return {'hut': hut(), 'kitchen': k, 'kitchen_glow': kg, 'den': d, 'den_glow': dg}
