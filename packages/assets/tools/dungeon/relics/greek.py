"""Di vật phép riêng của Heracles, Orpheus, Medusa: búa núi, khúc ngân, nọc đặc."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _shapes import grounded, ball, disc, gem
from _lib import box, lathe, tube
from _kit import GOLD, WOOD_D, named, prism

ON = {'wrap': ['grip'], 'head': ['grip']}


def maul():
    """Đầu chùy gỗ nứt, đá trồi ra."""
    out = [
        named('grip', lathe([(0.1, 0), (0.115, 0.06), (0.07, 0.1), (0.07, 0.36)], 8, WOOD_D, angle=40)),
        named('wrap', lathe([(0.088, 0.14), (0.088, 0.27)], 8, 0x7a4a30, bottom=True)),
        named('head', lathe([(0.09, 0.32), (0.2, 0.44), (0.28, 0.66), (0.27, 0.82), (0.15, 0.93)], 9, 0xb67a46, angle=35)),
        named('band', lathe([(0.215, 0.44), (0.235, 0.5)], 9, GOLD, bottom=True)),
    ]
    # đá trồi quanh đầu chùy
    for i, (a, z, r, h) in enumerate(((0.2, 0.74, 0.11, 0.36), (1.5, 0.62, 0.09, 0.3), (2.9, 0.78, 0.12, 0.34), (4.3, 0.64, 0.1, 0.32), (5.3, 0.86, 0.08, 0.26))):
        out.append(gem(f'rock{i}', r, h, (0.28 * math.cos(a), 0.28 * math.sin(a), z), 0xa8a4b8 if i % 2 else 0xc4c0d2, n=5, rot=(0, math.pi / 2, a)))
    out.append(gem('peak', 0.13, 0.34, (0.02, 0, 0.99), 0xc4c0d2, n=5))
    cracks = [[(0, 0.9), (0.05, 0.78), (-0.03, 0.7), (0.04, 0.54), (0.02, 0.71), (0.1, 0.79)], [(0.0, 0.72), (-0.12, 0.66), (-0.17, 0.56), (-0.09, 0.64)]]
    glow = [named(f'crack{i}', prism(p, 0.03, 0xffb030, at=(0, -0.268, 0), shade=(1, 1.1))) for i, p in enumerate(cracks)]
    return out, glow


def encore():
    """Đàn lia nhỏ, sóng âm hai bên."""
    out = [
        disc('body', 0.24, 0.16, (0, 0, 0.24), 0xc87838, n=14, bevel=0.045),
        disc('face', 0.13, 0.04, (0, -0.09, 0.24), GOLD, n=12, bevel=0.012),
        named('bar', tube([(-0.3, 0, 0.8), (0.3, 0, 0.8)], 0.032, 8, GOLD)),
    ]
    for s in (-1, 1):
        out.append(named(f'arm{s}', tube([(s * 0.16, 0, 0.36), (s * 0.31, 0, 0.52), (s * 0.24, 0, 0.72), (s * 0.23, 0, 0.84), (s * 0.34, 0, 0.94)], 0.042, 8, GOLD)))
        out.append(ball(f'knob{s}', 0.055, (s * 0.34, 0, 0.94), 0xffe080))
    for i in range(5):
        out.append(named(f'string{i}', tube([(-0.12 + i * 0.06, -0.06, 0.34), (-0.12 + i * 0.06, -0.01, 0.8)], 0.008, 4, 0xfff6d8)))
    glow = []
    for s in (-1, 1):
        for k, r in enumerate((0.46, 0.6)):
            span = 0.55 - k * 0.08
            pts = [(s * r * math.cos(-span + i * span / 3), 0, 0.55 + r * math.sin(-span + i * span / 3)) for i in range(7)]
            glow.append(named(f'wave{s}{k}', tube(pts, 0.026 - k * 0.006, 5, 0xff86c8)))
    return out, glow


def venom():
    """Lọ nọc xanh, rắn quấn quanh."""
    glass = [(0.14, 0), (0.27, 0.08), (0.29, 0.26), (0.23, 0.42), (0.1, 0.52), (0.1, 0.64)]
    out = [
        named('lip', lathe([(0.13, 0.62), (0.14, 0.68), (0.11, 0.69)], 10, GOLD, bottom=True)),
        named('cork', lathe([(0.085, 0.68), (0.1, 0.8), (0.06, 0.83)], 8, 0x9a6a40)),
        named('foot', lathe([(0.17, 0), (0.18, 0.04), (0.15, 0.065)], 10, GOLD, bottom=True)),
    ]
    liquid = [named('liquid', lathe(glass, 10, 0x86f030, angle=30, shade=(0.75, 1.2)))]
    # thân rắn: hai vòng quanh bình, đầu ngóc lên phía trước
    radius = lambda z: 0.33 if z < 0.3 else 0.33 - (z - 0.3) * 0.55
    path = []
    for i in range(29):
        t = i / 28
        a, z = -math.pi / 2 - 4 * math.pi * (1 - t), 0.08 + t * 0.46
        path.append((radius(z) * math.cos(a), radius(z) * math.sin(a), z))
    path += [(0.08, -0.25, 0.6), (0.14, -0.27, 0.68)]
    out.append(named('snake', tube(path, 0.048, 7, 0x3f9a4a)))
    out.append(ball('snakehead', 0.085, (0.16, -0.29, 0.71), 0x4fb458, scale=(1.25, 1.0, 0.75), n=8, rings=5))
    for s in (-1, 1):
        out.append(gem(f'eye{s}', 0.024, 0.045, (0.19 + s * 0.045, -0.36, 0.735), 0xffe04a, n=5))
        out.append(named(f'tongue{s}', tube([(0.18, -0.36, 0.69), (0.2 + s * 0.035, -0.46, 0.68)], 0.009, 4, 0xe8485a)))
    return out, liquid


def build():
    out = {}
    for name, (solid, glow) in (('maul', maul()), ('encore', encore()), ('venom', venom())):
        out[f'boon_{name}'], out[f'boon_{name}Glow'] = grounded(solid, glow)
    return out
