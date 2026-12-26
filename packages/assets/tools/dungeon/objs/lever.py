"""Cần gạt: hộp bánh răng, tay sắt, núm đầu lâu."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


ON = {'box': ['ground'], 'lid': ['box'], 'slot': ['lid'], 'cheekl': ['lid'], 'cheekr': ['lid'], 'gearl': ['cheekl'], 'gearr': ['cheekr'], 'hubl': ['gearl'], 'hubr': ['gearr'],
      'axle': ['cheekl', 'cheekr'], 'rod': ['axle'], 'collar': ['rod'], 'knob0': ['rod'], 'knob1': ['knob0'], 'socket-1': ['knob0'], 'socket1': ['knob0'], 'nose': ['knob0']}


def build():
    base = [named('box', box((0.92, 0.72, 0.3), (0, 0, 0.15), STONE, bevel=0.06)),
            named('lid', box((0.78, 0.62, 0.07), (0, 0, 0.32), STONE_L, bevel=0.025))]
    for s in (-1, 1):
        t = 'l' if s < 0 else 'r'
        base += [named(f'cheek{t}', prism([(-0.25, 0.33), (0.25, 0.33), (0.16, 0.6), (-0.16, 0.6)], 0.16, BRONZE_D, at=(s * 0.23, 0, 0), rot=(0, 0, math.pi / 2), bevel=0.03))]
        g = lathe([(0.2, -0.04), (0.2, 0.04)], 28, BRONZE, bottom=True, angle=35, bumps=lambda i, j: 1 if i % 4 < 2 else 0.8)
        g.location, g.rotation_euler = (s * 0.35, 0, 0.5), (0, math.pi / 2, 0)
        base += [named(f'gear{t}', g), named(f'hub{t}', ball(0.07, (s * 0.41, 0, 0.5), GOLD))]
    base.append(named('slot', box((0.14, 0.6, 0.02), (0, 0, 0.36), DARK)))
    # tay gạt: gốc ở trục quay (cao 0,5)
    axle = cyl(0.085, 0.085, -0.17, 0.17, 10, BRONZE)
    axle.rotation_euler = (0, math.pi / 2, 0)
    arm = [named('axle', axle),
           named('rod', cyl(0.075, 0.06, 0, 1.02, 8, IRON)),
           named('collar', cyl(0.1, 0.1, 0.9, 0.99, 8, GOLD))]
    # hốc mắt tối đi theo tay, nằm ngoài núm sáng
    arm += [named(f'socket{s}', ball(0.058, (s * 0.075, -0.175, 1.15), DARK, s=(1, 0.5, 1.1), n=6, m=4)) for s in (-1, 1)]
    arm.append(named('nose', prism([(-0.032, 1.055), (0.032, 1.055), (0, 1.11)], 0.04, DARK, at=(0, -0.156, 0))))
    knob = skull((0, 0, 1.17), 0.185, WHITE, None)
    return {'lever_base': base, 'lever_arm': arm, 'lever_knob': [glow(f'knob{i}', o) for i, o in enumerate(knob)]}
