"""Pha lê: vuốt đá ôm cụm pha lê nhiều mặt, vành sáng quay quanh."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


ON = {'plinth': ['ground'], 'pillar': ['plinth'], 'band': ['pillar'], **{f'claw{i}': ['pillar'] for i in range(4)}, **{f'bead{i}': ['hoop'] for i in range(4)}}


def gem(name, rings, at=(0, 0, 0), rot=(0, 0, 0)):
    o = lathe(rings, 6, WHITE, bottom=True, angle=20)
    o.location, o.rotation_euler = at, rot
    return glow(name, o)


def build():
    base = [named('plinth', square([(0.55, 0), (0.55, 0.2), (0.47, 0.28)], STONE_D)),
            named('pillar', cyl(0.44, 0.3, 0.28, 0.9, 8, STONE)),
            named('band', ring(0.34, 0.07, BRONZE, z=0.9, n=16))]
    for i in range(4):
        a = math.pi / 4 + math.pi / 2 * i
        p = lambda r, z: (r * math.cos(a), r * math.sin(a), z)
        base.append(named(f'claw{i}', cone([p(0.32, 0.6), p(0.56, 0.9), p(0.55, 1.17), p(0.4, 1.36)], [0.13, 0.11, 0.08, 0.01], 5, STONE_L)))
    crystal = [gem('main', [(0.02, -0.62), (0.3, -0.26), (0.33, 0.24), (0.02, 0.66)])]
    for i, (a, r, z, k) in enumerate([(0.3, 0.35, -0.22, 1), (2.4, 0.33, -0.3, 0.8), (4.3, 0.34, -0.12, 0.7)]):
        crystal.append(gem(f'shard{i}', [(0.01, -0.3 * k), (0.13 * k, -0.14 * k), (0.13 * k, 0.14 * k), (0.01, 0.34 * k)],
                           (r * math.cos(a), r * math.sin(a), z), (-0.35 * math.sin(a), 0.35 * math.cos(a), 0)))
    halo = [glow('hoop', ring(0.85, 0.03, WHITE, n=24))]
    for i in range(4):
        a = math.pi / 2 * i
        halo.append(glow(f'bead{i}', gem(f'bead{i}', [(0.01, -0.12), (0.08, 0), (0.01, 0.12)], (0.85 * math.cos(a), 0.85 * math.sin(a), 0))))
    return {'crystal_base': base, 'crystal': crystal, 'crystal_halo': halo}
