"""Găng sắt, búa phá giáp, búa băng, khiên tháp, khiên cắm tên, bó tên."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _shapes import grounded, ball, disc, frame, gem
from _lib import box, lathe, tube
from _kit import GOLD, IRON, WOOD, WOOD_D, named, prism

ON = {'cuff': ['ground'], 'wrist': ['cuff'], 'palm': ['wrist'], 'thumb': ['palm'], 'finger0': ['palm'], 'finger1': ['palm'], 'finger2': ['palm'], 'finger3': ['palm'],
      'grip': ['ground'], 'head': ['grip'], 'haft': ['ground'], 'ice': ['haft'],
      'boss': ['shield'], 'rim': ['ground', 'buckler'], 'fletch00': ['ground', 'shaft0'], 'band': ['shaft0', 'shaft1', 'shaft2']}

STEEL, STEEL_L, BLUE, RED, WHITE = 0x8b93ad, 0xc3cbe0, 0x3f78d8, 0xd8404c, 0xf7f4ff


def gauntlet():
    out = [
        named('cuff', lathe([(0.27, 0), (0.28, 0.07), (0.19, 0.3)], 10, STEEL, angle=40)),
        named('trim', lathe([(0.29, 0.02), (0.3, 0.09), (0.27, 0.11)], 10, GOLD, angle=40, bottom=True)),
        named('wrist', lathe([(0.17, 0.27), (0.17, 0.38)], 10, IRON)),
        named('palm', box((0.58, 0.3, 0.36), (0, 0.06, 0.52), IRON, bevel=0.09, seg=2)),
        named('thumb', box((0.48, 0.19, 0.18), (-0.07, -0.18, 0.52), STEEL_L, rot=(0, -0.1, 0), bevel=0.085, seg=2)),
    ]
    for i in range(4):
        x = -0.222 + i * 0.148
        out.append(named(f'finger{i}', box((0.14, 0.42, 0.29), (x, -0.02, 0.74 - abs(i - 1.2) * 0.012), STEEL, bevel=0.068, seg=2)))
    studs = [gem(f'stud{i}', 0.03, 0.06, (-0.222 + i * 0.148, -0.23, 0.76 - abs(i - 1.2) * 0.012), 0xffd060, rot=(math.pi / 2, 0, 0)) for i in range(4)]
    return out, studs


def breaker():
    head = [(-0.44, 0.52), (-0.33, 0.46), (0.3, 0.46), (0.4, 0.55), (0.4, 0.8), (0.3, 0.89), (-0.33, 0.89), (-0.44, 0.83)]
    out = [
        named('grip', lathe([(0.11, 0), (0.12, 0.06), (0.07, 0.1), (0.065, 0.48)], 8, WOOD_D, angle=40)),
        named('wrap', lathe([(0.085, 0.14), (0.085, 0.3)], 8, 0xc0622f, bottom=True)),
        named('head', prism(head, 0.34, STEEL, bevel=0.045)),
        named('collar', box((0.2, 0.39, 0.47), (0, 0, 0.675), IRON, bevel=0.03)),
        named('spike', prism([(0.39, 0.56), (0.55, 0.675), (0.39, 0.79)], 0.16, STEEL_L, bevel=0.02)),
    ]
    # vết nứt chạy trên mặt búa
    cracks = [[(-0.44, 0.7), (-0.33, 0.66), (-0.27, 0.73), (-0.14, 0.62), (-0.2, 0.71), (-0.27, 0.79), (-0.33, 0.72), (-0.44, 0.76)],
              [(-0.3, 0.68), (-0.24, 0.56), (-0.28, 0.46), (-0.21, 0.46), (-0.18, 0.56), (-0.22, 0.7)]]
    return out, [named(f'crack{i}', prism(p, 0.362, 0xffa030, shade=(1, 1.1))) for i, p in enumerate(cracks)]


def icehammer():
    out = [
        named('haft', lathe([(0.1, 0), (0.11, 0.06), (0.065, 0.1), (0.065, 0.5)], 8, WOOD, angle=40)),
        named('wrap', lathe([(0.085, 0.14), (0.085, 0.3)], 8, 0x3f5fa8, bottom=True)),
        named('ice', box((0.6, 0.36, 0.4), (0, 0, 0.66), 0x8fd4ff, bevel=0.09, shade=(0.8, 1.2))),
        named('strap', box((0.15, 0.4, 0.44), (0, 0, 0.66), GOLD, bevel=0.03)),
    ]
    tips = [gem(f'tip{s}{i}', r, h, (s * x, y, z), 0xd8f8ff, rot=(0, s * tilt, 0))
            for s in (-1, 1) for i, (x, y, z, r, h, tilt) in enumerate(((0.31, 0, 0.66, 0.13, 0.36, math.pi / 2), (0.24, -0.06, 0.85, 0.08, 0.24, 0.6), (0.27, 0.05, 0.49, 0.07, 0.2, 2.4)))]
    return out, tips


TOWER = [(0, 0), (0.22, 0.08), (0.31, 0.24), (0.33, 0.82), (0.19, 0.89), (0, 0.91), (-0.19, 0.89), (-0.33, 0.82), (-0.31, 0.24), (-0.22, 0.08)]


def tower():
    out = [
        named('shield', prism(TOWER, 0.14, BLUE, bevel=0.035)),
        named('spine', box((0.09, 0.06, 0.78), (0, -0.075, 0.47), STEEL_L, bevel=0.02)),
        named('cross', box((0.56, 0.055, 0.09), (0, -0.075, 0.56), STEEL_L, bevel=0.02)),
        disc('boss', 0.14, 0.09, (0, -0.11, 0.56), GOLD, n=10, bevel=0.035),
    ]
    return out, [frame('edge', TOWER, 0.07, 0.17, 0x9ff0ff, bevel=0.015, shade=(1, 1.05))]


def hunt():
    cz, ring = 0.43, lambda r: [(r * math.cos(2 * math.pi * i / 14), 0.43 + r * math.sin(2 * math.pi * i / 14)) for i in range(14)]
    out = [
        disc('buckler', 0.41, 0.13, (0, 0.04, cz), 0x4f9e54, n=14, bevel=0.03),
        frame('rim', ring(0.43), 0.08, 0.17, GOLD, at=(0, 0.04, 0), bevel=0.02),
        frame('mid', ring(0.23), 0.07, 0.035, WHITE, at=(0, -0.035, 0)),
    ]
    # tên cắm chéo từ trên phải xuống giữa tâm
    a, b = (0.02, -0.03, cz), (0.29, -0.4, 0.8)
    d = [(q - p) for p, q in zip(a, b)]
    out.append(named('arrow', tube([a, b], 0.035, 6, WOOD)))
    for i, (dx, dz) in enumerate(((0.11, -0.08), (-0.11, 0.08))):
        p0, p1 = [a[k] + d[k] * 0.68 for k in range(3)], [a[k] + d[k] * 1.02 for k in range(3)]
        out.append(named(f'fletch{i}', tube([p0, (p0[0] + dx, p0[1], p0[2] + dz), (p1[0] + dx, p1[1], p1[2] + dz), p1], 0.03, 4, RED)))
    return out, [disc('dot', 0.09, 0.05, (0, -0.045, cz), 0xffe060, n=10)]


def arrows():
    out, tips = [], []
    for i, (lean, y) in enumerate(((-0.36, 0.02), (0, -0.04), (0.36, 0.02))):
        top, tall = (math.sin(lean) * 0.66, y, 0.02 + math.cos(lean) * 0.66), lean
        base = (-math.sin(lean) * 0.04, y, 0.015)
        out.append(named(f'shaft{i}', tube([base, top], 0.033, 6, WOOD)))
        head = [(-0.11, -0.02), (0, -0.0), (0.11, -0.02), (0, 0.24)]
        tips.append(named(f'point{i}', prism(head, 0.08, 0x9ff6ff, at=top, rot=(0, tall, 0), bevel=0.015)))
        for s in (-1, 1):
            fl = [(0, 0.02), (s * 0.11, -0.02), (s * 0.11, 0.17), (0, 0.24)]
            out.append(named(f'fletch{i}{(s + 1) // 2}', prism(fl if s > 0 else fl[::-1], 0.035, RED, at=base, rot=(0, tall, 0))))
    out.append(named('band', box((0.25, 0.17, 0.11), (0, -0.01, 0.34), GOLD, bevel=0.035)))
    return out, tips


def build():
    out = {}
    for name, (solid, glow) in (('might', gauntlet()), ('breaker', breaker()), ('duoHammer', icehammer()), ('wall', tower()), ('duoHunt', hunt()), ('pierce', arrows())):
        out[f'boon_{name}'], out[f'boon_{name}Glow'] = grounded(solid, glow)
    return out
