"""Bù nhìn tập đánh: đế gỗ, cọc, thân rơm bó dây, tay ngang, đầu bao bố mặt khâu."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _lib import box, circle, lathe, tube
from _kit import DARK, WOOD, WOOD_D, named

ON = {'disc': ['ground'], 'post': ['disc'], 'torso': ['post'], 'rope0': ['torso'], 'rope1': ['torso'], 'arm': ['torso'], 'hand0': ['arm'], 'hand1': ['arm'],
      'head': ['torso'], 'collar': ['head'], 'brace0': ['disc', 'post'], 'brace1': ['disc', 'post']}
STRAW, STRAW_D, SACK, ROPE = 0xe8b84a, 0xc9902f, 0xd8b98a, 0x8a5a32

HEAD = [(0.14, 1.45), (0.26, 1.56), (0.29, 1.71), (0.25, 1.87), (0.13, 1.96), (0.02, 1.99)]


def build():
    rnd = random.Random(7)
    jag = [1 + rnd.uniform(-0.07, 0.07) for _ in range(20)]
    straw = lambda i, c: STRAW if i % 3 else STRAW_D
    out = [
        named('disc', lathe([(0.48, 0), (0.48, 0.09), (0.43, 0.12)], 14, WOOD_D, angle=40)),
        named('post', lathe([(0.1, 0.11), (0.09, 1.2)], 8, WOOD, angle=50)),
        named('brace0', box((0.42, 0.09, 0.09), (-0.15, 0, 0.23), WOOD, rot=(0, math.radians(-40), 0), bevel=0.015)),
        named('brace1', box((0.42, 0.09, 0.09), (0.15, 0, 0.23), WOOD, rot=(0, math.radians(40), 0), bevel=0.015)),
        named('torso', lathe([(0.3, 0.66), (0.36, 0.75), (0.3, 0.96), (0.36, 1.2), (0.34, 1.38), (0.2, 1.49)], 20, straw, bumps=lambda i, j: jag[(i + j * 7) % 20], bottom=True, angle=30)),
        named('rope0', tube(circle(0.315, 0.93, 20), 0.035, 6, ROPE, closed=True)),
        named('rope1', tube(circle(0.355, 1.23, 20), 0.035, 6, ROPE, closed=True)),
        named('arm', tube([(-0.68, 0, 1.33), (0.68, 0, 1.33)], 0.065, 8, WOOD)),
        named('head', lathe(HEAD, 14, SACK, angle=60)),
        named('collar', tube(circle(0.17, 1.49, 14), 0.035, 6, ROPE, closed=True)),
    ]
    for k, s in enumerate((-1, 1)):
        rings = [(0.05, 0), (0.1, 0.07), (0.15, 0.26)]
        o = lathe(rings, 10, straw, bumps=lambda i, j: 1.3 if j == 2 and i % 2 else 1, angle=30)
        o.data.transform(__import__('mathutils').Matrix.Translation((s * 0.52, 0, 1.33)) @ __import__('mathutils').Matrix.Rotation(s * math.pi / 2, 4, 'Y'))
        out.append(named(f'hand{k}', o))
    # mặt khâu: hai mắt chữ X và miệng ngoằn ngoèo, nằm sát mặt bao bố
    def y(x, z):
        for (r0, z0), (r1, z1) in zip(HEAD, HEAD[1:]):
            if z <= z1:
                break
        r = (r0 + (r1 - r0) * (z - z0) / (z1 - z0)) * math.cos(math.pi / 14)
        return -math.sqrt(max(r * r - (x * 0.6) ** 2, 0.01)) - 0.004

    def stitch(a, b):
        return tube([(a[0], y(*a), a[1]), (b[0], y(*b), b[1])], 0.016, 4, DARK)

    for cx in (-0.1, 0.1):
        out += [stitch((cx - 0.045, 1.73), (cx + 0.045, 1.82)), stitch((cx - 0.045, 1.82), (cx + 0.045, 1.73))]
    mouth = [(-0.13, 1.63), (-0.065, 1.59), (0, 1.63), (0.065, 1.59), (0.13, 1.63)]
    out += [stitch(a, b) for a, b in zip(mouth, mouth[1:])]
    return {'dummy': out}
