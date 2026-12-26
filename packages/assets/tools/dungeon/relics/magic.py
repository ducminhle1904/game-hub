"""Tim đai sắt, lọ hồn, than hồng, đũa phép, hoa nước, mây giông, bình lửa, khế ước."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _shapes import grounded, ball, disc, frame, gem
from _lib import box, circle, lathe, mesh, tube
from _kit import BONE, DARK, GOLD, IRON, WOOD, named, prism

ON = {'heart': ['ground'], 'band': ['heart'], 'foot': ['ground'], 'cork': ['neck'],
      'leg0': ['ground'], 'leg1': ['ground'], 'leg2': ['ground'], 'bowl': ['leg0', 'leg1', 'leg2'], 'coal': ['bowl'],
      'knob0': ['ground', 'wand0'], 'knob1': ['ground', 'wand1'], 'tie': ['wand0', 'wand1'], 'pad': ['ground'], 'cup': ['pad'],
      'bottle': ['ground'], 'mouth': ['bottle'], 'rag': ['mouth'], 'roll': ['ground'], 'jaw': ['roll'], 'skull': ['jaw']}


def heart():
    half = [(0, 0), (0.17, 0.14), (0.34, 0.33), (0.42, 0.53), (0.4, 0.71), (0.29, 0.83), (0.15, 0.85), (0.05, 0.79), (0, 0.69)]
    pts = half + [(-x, z) for x, z in reversed(half[1:-1])]
    out = [
        named('heart', prism(pts, 0.34, 0xe8354f, bevel=0.11, shade=(0.75, 1.15))),
        named('band', box((0.8, 0.4, 0.15), (0, 0, 0.45), IRON, bevel=0.035)),
        ball('shine', 0.075, (-0.23, -0.17, 0.69), 0xff9aa8, scale=(1, 0.4, 1.2), n=8, rings=4),
    ]
    out += [disc(f'rivet{i}', 0.04, 0.04, (x, -0.21, 0.45), GOLD, n=8, bevel=0.01) for i, x in enumerate((-0.3, 0.3))]
    return out, [gem('jewel', 0.11, 0.24, (0, -0.21, 0.45), 0xffd070)]


def jar():
    out = [
        named('neck', lathe([(0.17, 0.62), (0.15, 0.68), (0.19, 0.71), (0.19, 0.75)], 12, GOLD, angle=40, bottom=True)),
        named('cork', lathe([(0.12, 0.74), (0.14, 0.86), (0.11, 0.89)], 10, WOOD, angle=40)),
        named('foot', lathe([(0.27, 0), (0.29, 0.05), (0.24, 0.09)], 12, IRON, angle=40)),
    ]
    out += [ball(f'eye{i}', 0.075, (x, -0.29, 0.43), DARK, scale=(0.85, 0.5, 1.2), n=8, rings=4) for i, x in enumerate((-0.115, 0.115))]
    out.append(ball('maw', 0.07, (0, -0.3, 0.23), DARK, scale=(0.9, 0.5, 1.25), n=8, rings=4))
    body = named('jar', lathe([(0.22, 0.05), (0.31, 0.16), (0.33, 0.34), (0.31, 0.49), (0.22, 0.59), (0.15, 0.65)], 14, 0x7ff5c8, angle=60, shade=(0.75, 1.2)))
    return out, [body]


def ember():
    out = []
    for i in range(3):
        a = -math.pi / 2 + i * 2 * math.pi / 3 + math.pi / 3
        c, s = math.cos(a), math.sin(a)
        out.append(named(f'leg{i}', tube([(0.34 * c, 0.34 * s, 0.035), (0.25 * c, 0.25 * s, 0.14), (0.2 * c, 0.2 * s, 0.32)], 0.045, 5, IRON)))
    out.append(named('bowl', lathe([(0.2, 0.27), (0.35, 0.37), (0.38, 0.45), (0.33, 0.45)], 10, IRON, angle=40, bottom=True)))
    bumps = lambda i, j: 1 + 0.16 * math.sin(i * 2.7 + j * 4.1)
    out.append(named('coal', lathe([(0.3, 0.42), (0.3, 0.55), (0.2, 0.66), (0.07, 0.7)], 9, 0x3a2430, angle=20, bumps=bumps)))
    glow = [gem(f'hot{i}', r, r * 2.2, at, 0xff7a20, n=5, rot=(0.3 * i, 0.5, i)) for i, (r, at) in enumerate((
        (0.1, (-0.16, -0.24, 0.52)), (0.085, (0.17, -0.22, 0.57)), (0.07, (0.02, -0.21, 0.65)), (0.08, (0.27, 0.06, 0.52)), (0.08, (-0.25, 0.1, 0.55))))]
    flame = [(-0.1, 0.66), (0, 0.62), (0.11, 0.68), (0.08, 0.79), (0.05, 0.76), (0.01, 0.92), (-0.07, 0.8)]
    glow.append(named('flame', prism(flame, 0.09, 0xffc030, bevel=0.025, shade=(0.9, 1.15))))
    return out, glow


def wands():
    out, tips = [], []
    for i, (s, col) in enumerate(((-1, 0xc070ff), (1, 0x50e0ff))):
        a, b = (-s * 0.27, s * 0.03, 0.04), (s * 0.27, s * 0.03, 0.68)
        out.append(named(f'wand{i}', tube([a, b], 0.052, 7, 0x7a4a34)))
        out.append(ball(f'knob{i}', 0.07, a, GOLD, n=8, rings=4))
        out.append(ball(f'claw{i}', 0.085, b, GOLD, scale=(1, 1, 0.6), n=8, rings=4))
        tip = (b[0] + s * 0.04, b[1], 0.77)
        tips.append(gem(f'orb{i}', 0.13, 0.28, tip, col, n=8, rot=(0, s * 0.4, 0)))
    out.append(disc('tie', 0.09, 0.2, (0, 0, 0.36), GOLD, n=10, bevel=0.025))
    return out, tips


def petal(name, ang, tilt, r0, length, wide, z, color):
    """Cánh hoa nhọn: gốc ở quanh tâm, ngả ra ngoài `tilt` so với phương đứng."""
    pts = [(0, 0), (wide * 0.8, length * 0.3), (wide, length * 0.58), (wide * 0.75, length * 0.87), (wide * 0.25, length), (-wide * 0.25, length), (-wide * 0.75, length * 0.87), (-wide, length * 0.58), (-wide * 0.8, length * 0.3)]
    o = named(name, prism(pts, 0.055, color, shade=(0.8, 1.2)))
    o.location = (r0 * math.sin(ang), -r0 * math.cos(ang), z)
    o.rotation_euler = (tilt, 0, ang)
    return o


def bloom():
    out = [
        named('pad', lathe([(0.3, 0), (0.42, 0.04), (0.4, 0.09)], 12, 0x3f9e6a, angle=40, bottom=True)),
        named('cup', lathe([(0.11, 0.08), (0.17, 0.2), (0.12, 0.3)], 10, 0x2f8ad0, angle=40)),
    ]
    out += [petal(f'outer{i}', i * math.pi / 3, 1.2, 0.09, 0.43, 0.19, 0.2, 0x3fb8f0) for i in range(6)]
    out += [petal(f'inner{i}', (i + 0.5) * math.pi / 3, 0.55, 0.08, 0.4, 0.15, 0.25, 0x9fe8ff) for i in range(6)]
    drop = named('drop', lathe([(0.02, 0.33), (0.11, 0.4), (0.13, 0.48), (0.09, 0.57), (0.04, 0.68), (0.005, 0.86)], 10, 0xe8ffff, angle=60, shade=(0.9, 1.15)))
    return out, [drop]


def storm():
    puffs = ((-0.24, 0, 0.6, 0.19), (0.02, -0.02, 0.68, 0.25), (0.27, 0.01, 0.58, 0.17), (-0.06, 0.08, 0.55, 0.2), (0.12, -0.08, 0.53, 0.17))
    out = [ball(f'puff{i}', r, (x, y, z), 0x8290c4, n=10, rings=5, angle=50, shade=(0.6, 1.25)) for i, (x, y, z, r) in enumerate(puffs)]
    bolt = [(-0.02, 0.5), (0.19, 0.5), (0.07, 0.3), (0.19, 0.3), (-0.12, 0), (-0.03, 0.22), (-0.15, 0.22)]
    return out, [named('bolt', prism(bolt, 0.11, 0xffe640, at=(0, -0.07, 0), bevel=0.012, shade=(1, 1.1)))]


def firebomb():
    out = [
        named('bottle', lathe([(0.23, 0), (0.29, 0.06), (0.3, 0.3), (0.22, 0.43), (0.1, 0.5), (0.1, 0.58)], 12, 0x3f8a5c, angle=50, shade=(0.75, 1.25))),
        named('label', lathe([(0.305, 0.11), (0.312, 0.27)], 12, 0xe8c890, top=False)),
        named('mouth', lathe([(0.13, 0.56), (0.13, 0.62)], 10, GOLD, bottom=True)),
        named('rag', tube([(0, 0, 0.6), (0.06, 0, 0.68), (0.2, -0.04, 0.66), (0.27, -0.06, 0.52)], 0.055, 5, 0xf0e3c4)),
        disc('mark', 0.075, 0.03, (0, -0.31, 0.19), 0xd8404c, n=8),
    ]
    outer = [(-0.14, 0.7), (-0.02, 0.63), (0.13, 0.69), (0.15, 0.79), (0.08, 0.77), (0.06, 0.91), (-0.03, 0.84), (-0.09, 0.9), (-0.16, 0.79)]
    inner = [(-0.06, 0.7), (0.01, 0.66), (0.07, 0.72), (0.03, 0.83), (-0.06, 0.77)]
    return out, [named('flame', prism(outer, 0.1, 0xff7a20, bevel=0.02, shade=(1, 1.1))), named('heartFlame', prism(inner, 0.13, 0xffdc50, bevel=0.01, shade=(1, 1.1)))]


def pact():
    paper = 0xe8cf9a
    out = [
        named('roll', tube([(-0.4, 0, 0.11), (0.4, 0, 0.11)], 0.115, 10, paper, angle=50)),
        named('sheet', box((0.62, 0.34, 0.04), (0, -0.13, 0.03), paper, bevel=0.012)),
        disc('seal', 0.1, 0.05, (0.26, -0.3, 0.1), 0xc02838, n=9, bevel=0.015),
        ball('skull', 0.3, (0, 0.01, 0.6), BONE, scale=(1, 0.9, 0.97), n=12, rings=7, angle=60, shade=(0.75, 1.1)),
        named('jaw', box((0.32, 0.27, 0.23), (0, -0.09, 0.31), BONE, bevel=0.06)),
        named('nose', prism([(-0.045, 0.45), (0.045, 0.45), (0, 0.53)], 0.06, DARK, at=(0, -0.265, 0))),
    ]
    out += [named(f'tooth{i}', box((0.022, 0.02, 0.11), (x, -0.228, 0.3), DARK)) for i, x in enumerate((-0.07, 0, 0.07))]
    out += [ball(f'socket{i}', 0.095, (x, -0.225, 0.6), DARK, scale=(1, 0.6, 0.95), n=10, rings=4) for i, x in enumerate((-0.12, 0.12))]
    return out, [ball(f'eye{i}', 0.05, (x, -0.285, 0.595), 0xff3030, n=8, rings=4) for i, x in enumerate((-0.11, 0.11))]


def build():
    out = {}
    for name, (solid, glow) in (('vigor', heart()), ('leech', jar()), ('ember', ember()), ('twin', wands()), ('bloom', bloom()), ('duoStorm', storm()), ('duoOil', firebomb()), ('pact', pact())):
        out[f'boon_{name}'], out[f'boon_{name}Glow'] = grounded(solid, glow)
    return out
