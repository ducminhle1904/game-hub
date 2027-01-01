"""Di vật phép riêng: búa núi, khúc ngân, nọc đặc (đợt 2); khiên Athena, mười hai rìu, bầy đông (đợt 3)."""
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


def aegis():
    """Khiên Athena: khiên tròn viền vàng, mặt gương nứt sáng, cú mèo nhỏ trên đỉnh."""
    out = [
        disc('rim', 0.4, 0.1, (0, 0, 0.4), GOLD, n=14, bevel=0.025),
        disc('mirror', 0.31, 0.05, (0, -0.05, 0.4), 0xbfd6ea, n=12, bevel=0.012),
        ball('owl', 0.11, (0, 0, 0.88), 0xa87444, scale=(1, 0.85, 1.15), n=9, rings=5),
        ball('belly', 0.07, (0, -0.06, 0.86), 0xf2dcb0, scale=(1, 0.6, 1.1), n=8, rings=4),
        gem('beak', 0.028, 0.07, (0, -0.11, 0.9), 0xffb030, n=4),
    ]
    for s in (-1, 1):
        out.append(gem(f'ear{s}', 0.035, 0.11, (s * 0.075, 0, 1.005), 0x8a5a30, n=4, rot=(0, s * 0.4, 0)))
        out.append(ball(f'eyering{s}', 0.042, (s * 0.044, -0.082, 0.925), 0xfff0c8, scale=(1, 0.45, 1), n=8, rings=4))
        out.append(ball(f'pupil{s}', 0.02, (s * 0.044, -0.103, 0.925), 0x2a1a10, n=6, rings=4))
    for i in range(6):
        a = math.pi * 2 * i / 6
        out.append(gem(f'stud{i}', 0.03, 0.06, (0.355 * math.cos(a), -0.055, 0.4 + 0.355 * math.sin(a)), 0xffe080, n=5, rot=(math.pi / 2, 0, 0)))
    cracks = [[(-0.2, 0.18), (-0.05, 0.05), (-0.08, -0.02), (0.05, -0.12), (0.03, -0.25), (0.0, -0.11), (-0.13, -0.01), (-0.09, 0.06)], [(-0.04, 0.05), (0.1, 0.09), (0.22, 0.17), (0.11, 0.05), (-0.03, 0.0)]]
    glow = [named(f'crack{i}', prism([(x, z + 0.4) for x, z in p], 0.015, 0xbff4ff, at=(0, -0.082, 0))) for i, p in enumerate(cracks)]
    return out, glow


def axes():
    """Mười hai rìu: ba lưỡi rìu hai mặt xếp hàng, một mũi tên xuyên qua lỗ cán."""
    out, glow = [], []
    blade = [(0.05, -0.07), (0.17, -0.17), (0.22, 0.0), (0.17, 0.17), (0.05, 0.07)]
    for k, x in enumerate((-0.34, 0.0, 0.34)):
        out.append(named(f'haft{k}', box((0.055, 0.07, 0.48), (x, 0, 0.26), WOOD_D, bevel=0.012)))
        out.append(named(f'foot{k}', box((0.17, 0.2, 0.06), (x, 0, 0.03), 0x8a5a36, bevel=0.015)))
        # lỗ cán: vòng tròn quay theo trục X để tên xuyên qua
        hole = [(x, 0.085 * math.cos(math.pi * 2 * i / 8), 0.58 + 0.085 * math.sin(math.pi * 2 * i / 8)) for i in range(9)]
        out.append(named(f'eye{k}', tube(hole, 0.03, 5, GOLD)))
        for s in (-1, 1):
            # lưỡi hướng ra trước và sau, vát theo mặt nhìn để đọc được từ trên
            o = named(f'blade{k}{s}', prism([(s * a, b) for a, b in (blade if s > 0 else blade[::-1])], 0.05, 0xd8e2ee, at=(0, 0, 0.58), bevel=0.012))
            o.rotation_euler.z, o.location = math.pi / 2 - 0.45, (x, 0, o.location.z)
            out.append(o)
    glow.append(named('shaft', tube([(-0.55, 0, 0.58), (0.52, 0, 0.58)], 0.022, 6, 0xffd060)))
    glow.append(gem('head', 0.065, 0.2, (0.59, 0, 0.58), 0xfff0a0, n=4, rot=(0, math.pi / 2, 0)))
    for i, a in enumerate((0, math.pi / 2)):
        o = named(f'fletch{i}', prism([(-0.58, 0.58), (-0.5, 0.66), (-0.4, 0.58), (-0.5, 0.5)], 0.012, 0xff7a50))
        glow.append(o)
    return out, glow


def herd():
    """Bầy đông: chuông vàng treo vòng cổ da có răng sói."""
    collar = [(0.34 * math.cos(math.pi * 2 * i / 20), 0.2 * math.sin(math.pi * 2 * i / 20), 0.66 + 0.1 * math.sin(math.pi * 2 * i / 20)) for i in range(21)]
    out = [
        named('collar', tube(collar, 0.06, 8, 0x8a4a28)),
        named('loop', tube([(0, -0.22, 0.55), (0.05, -0.23, 0.48), (0, -0.23, 0.43), (-0.05, -0.23, 0.48), (0, -0.22, 0.55)], 0.016, 6, GOLD)),
        named('bell', lathe([(0.22, 0.0), (0.2, 0.05), (0.15, 0.1), (0.13, 0.24), (0.09, 0.33), (0.02, 0.36)], 12, GOLD, bottom=True)),
        named('lip', lathe([(0.225, 0.02), (0.235, 0.05), (0.205, 0.07)], 12, 0xffe080)),
        ball('clapper', 0.05, (0, -0.2, -0.0), 0xb9822c, n=8, rings=4),
    ]
    out[2].location, out[3].location = (0, -0.23, 0.08), (0, -0.23, 0.08)
    for i, a in enumerate((-2.55, -2.1, -1.04, -0.6)):
        x, y = 0.34 * math.cos(a), 0.2 * math.sin(a)
        out.append(gem(f'fang{i}', 0.045, 0.2, (x * 1.08, y * 1.1 - 0.02, 0.55 + y * 0.5), 0xfff4e0, n=5, rot=(0, -x * 0.5, 0)))
    for i, a in enumerate((0.3, 1.57, 2.85)):
        out.append(ball(f'stud{i}', 0.03, (0.4 * math.cos(a), 0.24 * math.sin(a), 0.66 + 0.1 * math.sin(a)), 0xffe080, n=6, rings=4))
    glow = [gem('gem', 0.055, 0.1, (0, -0.37, 0.26), 0xff86c8, n=6)]
    return out, glow


def build():
    out = {}
    for name, (solid, glow) in (('maul', maul()), ('encore', encore()), ('venom', venom()), ('aegis', aegis()), ('axes', axes()), ('herd', herd())):
        out[f'boon_{name}'], out[f'boon_{name}Glow'] = grounded(solid, glow)
    return out
