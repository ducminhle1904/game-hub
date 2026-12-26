"""Gương xoay: chân đá có bánh răng đồng, khung mặt trời, mặt gương dày hai phía."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _cq import *


Z = 1.45


ON = {'foot': ['ground'], 'step': ['foot'], 'post': ['step'], 'collar': ['post'], 'gearA': ['foot'], 'gearB': ['foot'], 'gearC': ['foot'],
      'mount': ['post', 'rim'], 'back': ['rim'], 'gem': ['rim'], **{f'ray{i}': ['rim'] for i in range(6)},
      'face-1': ['back'], 'face1': ['back'], 'shine0': ['face1'], 'shine1': ['face1']}


def gear(name, r, z0, z1, teeth, at):
    o = lathe([(r, z0), (r, z1)], teeth * 4, BRONZE, at=(at[0], at[1], 0), bottom=True, angle=35, bumps=lambda i, j: 1 if i % 4 < 2 else 0.8)
    return named(name, o)


def build():
    base = [named('foot', cyl(0.68, 0.56, 0, 0.22, 12, STONE_D)),
            named('step', cyl(0.48, 0.38, 0.22, 0.42, 12, STONE_L)),
            named('post', cyl(0.15, 0.11, 0.42, 0.9, 8, BRONZE)),
            named('collar', ring(0.15, 0.05, BRONZE_D, z=0.52, n=10)),
            gear('gearA', 0.23, 0.2, 0.3, 8, (0.46, -0.3)),
            gear('gearB', 0.17, 0.2, 0.29, 7, (-0.5, -0.24)),
            gear('gearC', 0.2, 0.2, 0.29, 8, (-0.1, 0.53))]
    frame = [named('mount', box((0.26, 0.2, 0.18), (0, 0, 0.9), BRONZE_D, bevel=0.03)),
             named('rim', hoop(0.6, 0.1, BRONZE, z=Z, n=20, k=6)),
             named('back', lathe([(0.56, -0.045), (0.56, 0.045)], 20, 0x6a4a28, bottom=True, angle=35))]
    back = frame[-1]
    back.rotation_euler, back.location = (math.pi / 2, 0, 0), (0, 0, Z)
    # tia mặt trời: bỏ phía dưới cho gọn chân
    for i, a in enumerate(range(-20, 201, 44)):
        a = math.radians(a)
        big = i % 2 == 0 or i == 2
        tip = 0.98 if i in (1, 4) else 1.02 if i in (0, 5) else 0.9
        d, s = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        w_ = 0.15 if big else 0.11
        pts = [(d[0] * 0.64 - s[0] * w_, Z + d[1] * 0.64 - s[1] * w_), (d[0] * tip, Z + d[1] * tip),
               (d[0] * 0.64 + s[0] * w_, Z + d[1] * 0.64 + s[1] * w_)]
        frame.append(named(f'ray{i}', prism(pts, 0.1, GOLD, bevel=0.02)))
    frame.append(named('gem', ball(0.12, (0, 0, 2.15), GOLD)))
    face, shine = [], []
    for s in (-1, 1):
        o = lathe([(0.52, 0.045), (0.5, 0.058), (0.3, 0.07)], 20, WHITE, bottom=True, angle=50)
        o.rotation_euler, o.location = (s * math.pi / 2, 0, 0), (0, 0, Z)
        face.append(glow(f'face{s}', o))
    for x, z, w_, h in ((-0.14, 1.52, 0.08, 0.56), (0.1, 1.38, 0.045, 0.32)):
        shine.append(glow(f'shine{len(shine)}', box((w_, 0.012, h), (x, -0.075, z), WHITE, rot=(0, 0.5, 0))))
    return {'mirror_base': base, 'mirror_frame': frame, 'mirror_face': face, 'mirror_shine': shine}
