"""Bệ anh hùng (viền sáng là prop …Glow, trắng để game tô theo class) và bệ di vật."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _lib import circle, lathe, mesh, tube
from _kit import GOLD, STONE, STONE_D, STONE_L, named, prism

ON = {'base': ['ground'], 'step': ['base'], 'crest': ['base', 'step'], 'boss': ['crest'],
      'foot': ['ground'], 'stem': ['foot'], 'dish': ['stem'], 'band': ['stem']}


def ring(r0, r1, z0, z1, n, color):
    """Vành khăn đặc."""
    v = [p for r, z in ((r1, z0), (r1, z1), (r0, z1), (r0, z0)) for p in circle(r, z, n)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) % 4 * n + (i + 1) % n, (j + 1) % 4 * n + i) for j in range(4) for i in range(n)]
    return mesh(v, f, color, angle=40, shade=(1, 1))


def build():
    hero = [
        named('base', lathe([(1.3, 0), (1.3, 0.16), (1.23, 0.22)], 24, STONE_D, angle=40)),
        named('step', lathe([(1.07, 0.22), (1.07, 0.36), (1.02, 0.4)], 24, STONE, angle=40)),
        named('crest', prism([(0, 0.2), (0.22, 0.27), (0.24, 0.43), (-0.24, 0.43), (-0.22, 0.27)], 0.14, GOLD, at=(0, -1.09, 0), bevel=0.02)),
        named('boss', prism([(0, 0.26), (0.11, 0.33), (0.11, 0.38), (-0.11, 0.38), (-0.11, 0.33)], 0.05, STONE_D, at=(0, -1.17, 0), bevel=0.01)),
    ]
    glow = [named('rim', ring(0.83, 0.98, 0.4, 0.43, 32, 0xffffff))]
    relic = [
        named('foot', lathe([(0.55, 0), (0.55, 0.1), (0.48, 0.15)], 16, STONE_D, angle=40)),
        named('stem', lathe([(0.37, 0.15), (0.3, 0.26), (0.27, 0.8), (0.36, 0.9)], 8, STONE, angle=30)),
        named('dish', lathe([(0.36, 0.9), (0.5, 0.96), (0.5, 1.02), (0.45, 1.05)], 16, STONE_L, angle=40)),
        named('band', tube(circle(0.31, 0.56, 16), 0.04, 6, GOLD, closed=True)),
    ]
    return {'heroPlinth': hero, 'heroPlinthGlow': glow, 'relicPlinth': relic}
