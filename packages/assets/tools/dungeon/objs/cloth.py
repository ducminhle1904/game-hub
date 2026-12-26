"""Khăn bịt mắt: bệ có đầu tượng đeo khăn."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


SKIN = 0xb9b4c9
CLOTH = 0x2a1d3d


ON = {'plinth': ['ground'], 'pillar': ['plinth'], 'top': ['pillar'], 'neck': ['top', 'head'], 'head': ['neck'], 'nose': ['head'], 'mouth': ['head'],
      'wrap': ['head'], 'knot': ['wrap'], 'taill': ['knot'], 'tailr': ['knot'], 'lid': ['wrap'], 'pupil': ['wrap']}


def build():
    stand = [named('plinth', box((1.3, 0.9, 0.2), (0, 0, 0.1), STONE_D, bevel=0.05)),
             named('pillar', box((0.85, 0.55, 0.4), (0, 0, 0.4), STONE, bevel=0.05)),
             named('top', box((1.15, 0.75, 0.14), (0, 0, 0.66), STONE_L, bevel=0.04)),
             named('neck', cyl(0.2, 0.16, 0.72, 0.92, 10, STONE)),
             named('head', ball(0.36, (0, 0, 1.18), SKIN, s=(0.95, 0.95, 1.08), n=12, m=8)),
             named('nose', cone([(0, -0.32, 1.12), (0, -0.38, 1.0)], [0.035, 0.065], 6, SKIN)),
             named('mouth', box((0.16, 0.05, 0.035), (0, -0.235, 0.9), STONE_D))]
    band = [named('wrap', lathe([(0.336, 1.08), (0.352, 1.2), (0.322, 1.33)], 14, CLOTH, top=False, angle=50)),
            named('knot', ball(0.11, (0, 0.38, 1.2), CLOTH))]
    for s in (-1, 1):
        t = 'l' if s < 0 else 'r'
        band.append(named(f'tail{t}', cone([(s * 0.05, 0.4, 1.18), (s * 0.34, 0.45, 0.95), (s * 0.44, 0.34, 0.73)], [0.06, 0.085, 0.11], 4, CLOTH)))
    # mắt phù chú trước khăn
    eye = [glow('lid', tube([(x, -math.sqrt(0.357**2 - x * x), z) for x, z in ((-0.19, 1.2), (-0.08, 1.29), (0.08, 1.29), (0.19, 1.2), (0.08, 1.11), (-0.08, 1.11))], 0.022, 4, WHITE, closed=True)),
           glow('pupil', ball(0.058, (0, -0.357, 1.2), WHITE))]
    return {'cloth_stand': stand, 'cloth_band': band, 'cloth_eye': eye}
