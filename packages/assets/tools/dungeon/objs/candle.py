"""Nến tim: cụm nến chảy sáp trên đế đá, lửa, trái tim và khói."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


# (x, z trong game, cao) như stage-objs
SPOTS = [(0, 0, 1.25), (-0.42, 0.18, 0.85), (0.4, 0.22, 0.95), (-0.22, -0.34, 0.7), (0.28, -0.3, 0.55), (0.62, -0.08, 0.45), (-0.62, -0.1, 0.6)]


ON = {'dais': ['ground'], 'band': ['dais'], **{f'wax{i}': ['dais'] for i in range(7)}, **{f'pool{i}': ['dais', f'wax{i}'] for i in range(7)},
      **{f'wick{i}': [f'wax{i}'] for i in range(7)}, **{f'drip{i}': [f'wax{i}'] for i in range(7)}}


def build():
    out = [named('dais', lathe([(0.96, 0), (0.93, 0.08), (0.84, 0.14)], 10, STONE_D, angle=40)),
           named('band', ring(0.8, 0.03, BRONZE, z=0.14, n=20, k=3))]
    fire, rand = [], random.Random(3)
    for i, (x, z, h) in enumerate(SPOTS):
        y, top = -z, 0.14 + h
        out += [named(f'wax{i}', lathe([(0.145, 0.14), (0.12, 0.3), (0.115, top - 0.05), (0.135, top), (0.08, top + 0.005)], 8, WAX, at=(x, y, 0), angle=50, shade=(0.75, 1.1))),
                named(f'pool{i}', lathe([(0.21, 0.13), (0.17, 0.19), (0.1, 0.21)], 8, 0xd9c494, at=(x, y, 0), angle=50, bumps=lambda k, j, p=rand.random(): 1 + 0.15 * math.sin(k * 2.4 + p * 6))),
                named(f'wick{i}', cyl(0.014, 0.014, top, top + 0.09, 4, DARK, (x, y)))]
        a = rand.random() * 6.3
        out.append(named(f'drip{i}', cone([(x + 0.12 * math.cos(a), y + 0.12 * math.sin(a), top - 0.02), (x + 0.135 * math.cos(a), y + 0.135 * math.sin(a), top - 0.2 - rand.random() * 0.15)], [0.035, 0.045], 4, WAX)))
        fire.append(glow(f'fire{i}', lathe([(0.02, -0.11), (0.075, -0.05), (0.06, 0.03), (0.004, 0.16)], 6, WHITE, at=(x, y, 0.3 + h), bottom=True, angle=60)))
    right = [(0, -0.46), (0.2, -0.28), (0.4, -0.06), (0.46, 0.14), (0.4, 0.31), (0.25, 0.38), (0.1, 0.33), (0, 0.2)]
    heart = prism(right + [(-x, z) for x, z in right[-2:0:-1]], 0.34, WHITE, bevel=0.11)
    puff = ball(0.11, (0, 0, 0), WHITE, n=7, m=5)
    return {'candle': out, 'candle_fire': fire, 'candle_heart': [glow('heart', heart)], 'candle_smoke': [glow('puff', puff)]}
