"""Giày cánh, đồng hồ cát, cụm băng. Phần sáng là prop …Glow cùng gốc."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _shapes import gem
from _lib import circle, lathe, mesh, move, tube
from _kit import GOLD, STONE, STONE_D, WOOD, WOOD_D, named, prism

ON = {'sole': ['ground'], 'shoe': ['sole'], 'shaft': ['shoe'], 'cuff': ['shaft'], 'strap': ['shaft'],
      'wing0': ['shaft'], 'wing1': ['wing0'], 'wing2': ['wing1'], 'wing3': ['shaft'], 'wing4': ['wing3'], 'wing5': ['wing4'],
      'floor': ['ground'], 'lid': ['post0', 'post1', 'post2', 'post3'], 'post0': ['floor'], 'post1': ['floor'], 'post2': ['floor'], 'post3': ['floor'],
      'neck': ['rib0', 'rib1', 'rib2', 'rib3'], 'rib0': ['floor', 'lid'], 'rib1': ['floor', 'lid'], 'rib2': ['floor', 'lid'], 'rib3': ['floor', 'lid'],
      'stream': ['pile', 'upper'],
      'rock': ['ground'], 'shard0': ['rock'], 'shard1': ['rock'], 'shard2': ['rock'], 'shard3': ['rock'], 'shard4': ['rock']}

LEATHER, LEATHER_D, WHITE, ICE, ICE_D, SAND = 0xc0622f, 0x6b3524, 0xf7f4ff, 0x8fd4ff, 0x5aa6e8, 0xffc94a


def boot():
    # nhìn nghiêng từ phía trước: mũi giày quay sang -X
    out = [
        named('sole', prism([(-0.36, 0), (0.22, 0), (0.24, 0.09), (-0.37, 0.09)], 0.34, LEATHER_D, bevel=0.03)),
        named('shoe', prism([(-0.35, 0.08), (0.22, 0.08), (0.23, 0.33), (-0.06, 0.34), (-0.24, 0.28), (-0.35, 0.19)], 0.31, LEATHER, bevel=0.07)),
        named('shaft', prism([(-0.09, 0.27), (0.22, 0.27), (0.24, 0.8), (-0.12, 0.8)], 0.29, LEATHER, bevel=0.06)),
        named('cuff', prism([(-0.16, 0.74), (0.27, 0.74), (0.29, 0.9), (-0.18, 0.9)], 0.36, GOLD, bevel=0.035)),
        named('strap', prism([(-0.12, 0.42), (0.24, 0.42), (0.24, 0.5), (-0.12, 0.5)], 0.33, GOLD, bevel=0.015)),
    ]
    feathers = [((0.62, 0.86), (0.56, 0.95)), ((0.6, 0.66), (0.62, 0.76)), ((0.5, 0.48), (0.56, 0.56))]
    for side, y in ((0, -0.175), (1, 0.175)):
        for i, (low, tip) in enumerate(feathers):
            root = 0.62 - i * 0.11
            pts = [(0.06, root - 0.08), (0.3, root - 0.08), (low[0], low[1] - 0.02), (tip[0] + 0.08, tip[1]), (0.34, root + 0.1), (0.08, root + 0.07)]
            out.append(named(f'wing{side * 3 + i}', prism(pts, 0.07, WHITE, at=(0, y * (1 + i * 0.12), 0), bevel=0.022, shade=(0.92, 1.1))))
    return out


def hourglass():
    out = [
        named('floor', lathe([(0.33, 0), (0.33, 0.09), (0.28, 0.12)], 12, WOOD, angle=40)),
        named('lid', lathe([(0.28, 0.78), (0.33, 0.81), (0.33, 0.87), (0.24, 0.9)], 12, WOOD, angle=40, bottom=True)),
        named('neck', tube(circle(0.065, 0.45, 8), 0.028, 4, GOLD, closed=True)),
    ]
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        c, s = math.cos(a), math.sin(a)
        out.append(named(f'post{i}', lathe([(0.035, 0.11), (0.05, 0.3), (0.03, 0.45), (0.05, 0.6), (0.035, 0.8)], 6, GOLD, at=(0.27 * c, 0.27 * s, 0), angle=50)))
        b = i * math.pi / 2
        # dải phẳng theo dáng bầu kính (ống đi gần thẳng đứng bị xoắn)
        profile = [(0.16, 0.11), (0.21, 0.19), (0.2, 0.28), (0.14, 0.37), (0.078, 0.45), (0.14, 0.53), (0.2, 0.62), (0.21, 0.71), (0.16, 0.8)]
        band = [(r + 0.028, z) for r, z in profile] + [(r - 0.004, z) for r, z in reversed(profile)]
        out.append(named(f'rib{i}', prism(band, 0.03, 0xd5f0ff, rot=(0, 0, b))))
    sand = [
        named('pile', lathe([(0.17, 0.11), (0.15, 0.18), (0.01, 0.32)], 12, SAND, angle=50, shade=(1, 1))),
        named('stream', lathe([(0.018, 0.3), (0.018, 0.48)], 6, SAND, shade=(1, 1))),
        named('upper', lathe([(0.012, 0.44), (0.07, 0.49), (0.15, 0.58), (0.16, 0.64)], 12, SAND, angle=50, shade=(1, 1))),
    ]
    return out, sand


def crystal(name, r, h, at, lean, color, shade=(0.8, 1.2)):
    """Lăng trụ sáu cạnh đầu nhọn, nghiêng quanh gốc."""
    n = 6
    v = [(k * r * math.cos(2 * math.pi * i / n), k * r * math.sin(2 * math.pi * i / n), z) for z, k in ((0, 0.75), (h * 0.7, 1)) for i in range(n)] + [(0, 0, h)]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)] + [tuple(reversed(range(n)))]
    return named(name, mesh(move(v, at, (lean[0], lean[1], 0)), f, lambda i, c: color if i % 2 else (color - 0x101000 if color > 0x101000 else color), angle=20, shade=shade))


def ice():
    rock = named('rock', lathe([(0.34, 0), (0.37, 0.07), (0.27, 0.17), (0.14, 0.2)], 9, STONE_D, angle=30))
    shards = [crystal(f'shard{i}', r, h, at, lean, col) for i, (r, h, at, lean, col) in enumerate((
        (0.09, 0.5, (-0.17, -0.04, 0.13), (0.1, -0.5), ICE),
        (0.085, 0.44, (0.18, 0.02, 0.13), (-0.05, 0.55), ICE_D),
        (0.075, 0.36, (0.04, -0.18, 0.13), (0.55, 0.15), ICE),
        (0.085, 0.46, (-0.02, 0.17, 0.13), (-0.45, -0.1), ICE_D),
        (0.055, 0.25, (-0.16, -0.17, 0.12), (0.55, -0.55), ICE_D)))]
    core = crystal('core', 0.14, 0.72, (0, 0, 0.17), (0, 0.04), 0xc9f4ff, shade=(1, 1.05))
    return [rock, *shards], [core]


def build():
    sand_frame, sand = hourglass()
    frozen, core = ice()
    return {'boon_swift': boot(), 'boon_swiftGlow': [gem('jewel', 0.075, 0.17, (0.05, -0.2, 0.6), 0x7ff0ff)],
            'boon_haste': sand_frame, 'boon_hasteGlow': sand, 'boon_deepfreeze': frozen, 'boon_deepfreezeGlow': core}
