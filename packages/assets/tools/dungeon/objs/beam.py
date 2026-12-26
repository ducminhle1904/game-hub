"""Nguồn sáng: trụ đá đội đầu gargoyle ngậm thấu kính."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


SKIN, HORN = 0x9a93b4, 0xe8d8b0


ON = {'plinth': ['ground'], 'pillar': ['plinth'], 'band': ['pillar'], 'cap': ['pillar'], 'skull': ['cap'], 'jaw': ['skull'], 'brow': ['skull'], 'snout': ['skull'],
      'rim': ['jaw'], 'core': ['rim'], **{k + t: ['skull'] for k in ('eye', 'horn', 'wing') for t in 'lr'}, 'fangl': ['jaw'], 'fangr': ['jaw']}


def build():
    base = [named('plinth', square([(0.5, 0), (0.5, 0.22), (0.43, 0.3)], STONE_D)),
            named('pillar', cyl(0.4, 0.28, 0.3, 1.1, 8, STONE)),
            named('band', ring(0.34, 0.055, BRONZE, z=0.66, n=8)),
            named('cap', square([(0.3, 1.04), (0.38, 1.1), (0.38, 1.2), (0.33, 1.21)], STONE_L))]
    # đầu quay quanh gốc (đặt ở cao 1,45), lõi sáng nằm ở y = -0,18
    lens = [named('skull', ball(0.36, (0, 0.15, 0.07), SKIN, s=(1.08, 0.95, 0.88), n=10, m=6)),
            named('jaw', box((0.46, 0.42, 0.11), (0, -0.04, -0.2), STONE, bevel=0.045)),
            named('brow', box((0.6, 0.16, 0.11), (0, -0.1, 0.3), STONE_D, rot=(0.25, 0, 0), bevel=0.04)),
            named('snout', box((0.18, 0.18, 0.14), (0, -0.2, 0.27), SKIN, bevel=0.05)),
            named('rim', hoop(0.27, 0.065, BRONZE, y=-0.17, n=14, k=5))]
    for s in (-1, 1):
        t = 'l' if s < 0 else 'r'
        lens += [named(f'eye{t}', ball(0.085, (s * 0.31, -0.07, 0.15), DARK, n=6, m=4)),
                 named(f'horn{t}', cone([(s * 0.24, 0.1, 0.28), (s * 0.44, 0.14, 0.46), (s * 0.5, 0.26, 0.66)], [0.1, 0.07, 0.012], 6, HORN)),
                 named(f'wing{t}', prism([(s * x, z) for x, z in (((0.28, 0.0), (0.68, 0.24), (0.52, 0.02), (0.64, -0.14), (0.3, -0.16))[::s])], 0.08, STONE_D, at=(0, 0.2, 0), bevel=0.02)),
                 named(f'fang{t}', cone([(s * 0.17, -0.23, -0.15), (s * 0.17, -0.25, -0.02)], [0.05, 0.008], 5, HORN))]
    core = ball(0.23, (0, -0.19, 0), WHITE, s=(1, 0.6, 1), n=10, m=6)
    return {'beam_base': base, 'beam_lens': lens, 'beam_core': [glow('core', core)]}
