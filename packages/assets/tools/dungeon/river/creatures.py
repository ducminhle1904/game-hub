"""Hạc, ếch, đồ cầm tay và đèn lồng giả của tầng 2. Mọi con quay mặt ra trước (+Z trong game).

| Node | Gốc | Gắn ở đâu (toạ độ game so với gốc con vật) |
|---|---|---|
| crane_body | giữa thân, đang bay: cổ vươn trước, chân duỗi sau | |
| crane_wing | vai, sải về +X; xoay quanh Z để vỗ | (0,13; 0,1; 0,05), cánh trái lật gương x |
| crane_stand | dưới chân, đậu, cao 1,75 m | |
| lantern | chân cọc | cọc tre cao 2,9 m treo đèn; hai mắt rạch cho biết là đèn giả |
| lantern_glow | như lantern | giấy đèn, tự sáng |
| paddle | chỗ tay cầm | mái chèo lái dài 3,4 m, lưỡi ở dưới |
| pole | chỗ tay cầm | sào tre dài 4 m |
| frog_body | giữa bốn chân, sát đất | đã có mắt, miệng; rộng 1,5 m, cao 1,2 m |
| frog_throat | cuống họng, phồng bằng scale 1 đến 2 | (0; 0,4; 0,42) |
| frog_arm | vai, chân trước phải (+X) | (0,42; 0,42; 0,34), bên kia lật gương x |
| frog_leg | hông, chân sau phải (+X), gập; xoay quanh X để duỗi khi nhảy | (0,5; 0,42; -0,4), bên kia lật gương x |
| poler_pole | khe tay phải (`handslot.r`), dọc theo Y của xương | sào dài 3,3 m có đầu sắt chẻ |
| poler_scarf | xương `head` | khăn vấn đỏ có hai vạt |
| poler_cape | xương `chest` | áo tơi lá hai tầng |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c3 import *

FEATHER, FEATHER_D, INK, RED, BEAK, LEG = 0xf2f4f2, 0xc9d4da, 0x2c313d, 0xc8383c, 0x8d9a78, 0x4b4f55
BAMBOO, BAMBOO_D, WOOD, WOOD_D, WOOD_L, IRON, IRON_L = 0xb9b27a, 0x847e52, 0x86807a, 0x5d5854, 0xb3aa9c, 0x7f8b9b, 0xb9c3ce
SKIN, SKIN_L, SKIN_D, BELLY, EYE, LIP = 0xb6d445, 0xd6ea6c, 0x6d9430, 0xf4f0c4, 0xfff3b0, 0x3d5a24
STRAW, STRAW_D, STRAW_L, CLOTH, CLOTH_L = 0x9d8c5c, 0x6f6241, 0xc4b27a, 0x9c3b44, 0xf0dcc0

ON = {'crane_trunk': ['crane_neck', 'crane_tail'], 'crane_neck': ['crane_head'], 'stand_trunk': ['stand_neck', 'stand_leg0', 'stand_leg1'],
      'hang': ['arm', 'cap'], 'arm': ['arm_pole'], 'rib0': ['cap', 'frame_base'], 'blade': ['shaft'], 'grip': ['shaft'],
      'frog': ['eye0', 'eye1', 'mouth'], 'thigh': ['shin'], 'shin': ['foot'], 'upper': ['hand'], 'fork0': ['pole_shaft'], 'fork1': ['pole_shaft'], 'knot': ['scarf']}


def head(at, yaw_down, name):
    """Đầu hạc nhìn -Y: chỏm đỏ, má đen, mỏ dài."""
    x, y, z = at
    d = yaw_down
    return [named(name, ball(0.085, at, FEATHER, s=(0.9, 1.2, 0.95), n=6, m=4)),
            ball(0.06, (x, y - 0.005, z + 0.06), RED, s=(0.9, 1.2, 0.7), n=6, m=4),
            limb([(x, y - 0.07, z), (x, y - 0.36 * math.cos(d), z - 0.36 * math.sin(d))], [0.045, 0], 5, BEAK)]


def crane():
    body = [named('crane_trunk', limb([(0, -0.42, 0.03), (0, -0.28, 0.0), (0, 0.0, -0.02), (0, 0.3, 0.02), (0, 0.46, 0.05)], [0.08, 0.17, 0.2, 0.13, 0.05], 8, FEATHER, angle=60)),
            named('crane_neck', limb([(0, -0.36, 0.03), (0, -0.7, 0.12), (0, -1.02, 0.1)], [0.1, 0.055, 0.05], 6, lambda i, p: lin(INK if p.y < -0.5 else FEATHER), angle=60)),
            named('crane_tail', sheet([(-0.07, 0.3, 0.05), (0.07, 0.3, 0.05), (0.2, 0.72, 0.03), (0, 0.8, 0.05), (-0.2, 0.72, 0.03)], INK, 0.03))]
    for s in (-1, 1):
        body.append(limb([(s * 0.05, 0.3, -0.03), (s * 0.06, 0.8, -0.06), (s * 0.06, 1.2, -0.02)], [0.03, 0.02, 0.012], 4, LEG))
    return body + head((0, -1.08, 0.11), 0.1, 'crane_head')


def wing():
    """Cánh: nửa trong trắng, hàng lông ngoài đen xoè như ngón tay."""
    out = [sheet([(0, -0.2, 0), (0.55, -0.3, 0.1), (1.05, -0.2, 0.13), (1.0, 0.16, 0.1), (0.5, 0.28, 0.05), (0, 0.24, 0)], FEATHER, 0.045),
           sheet([(0, 0.18, -0.01), (0.5, 0.22, 0.04), (1.0, 0.1, 0.09), (0.95, 0.34, 0.08), (0.5, 0.48, 0.03), (0.02, 0.38, -0.01)], INK, 0.03)]
    for k, (x, y) in enumerate(((1.62, -0.2), (1.56, 0.02), (1.4, 0.22), (1.18, 0.36))):
        out.append(sheet([(0.97, -0.19 + k * 0.08, 0.125), (x - 0.1, y - 0.06, 0.13), (x, y, 0.1), (x - 0.18, y + 0.05, 0.12), (0.94, -0.06 + k * 0.08, 0.115)], INK if k else FEATHER_D, 0.025))
    return out


def stand():
    out = [named('stand_trunk', limb([(0, -0.28, 1.06), (0, -0.14, 1.0), (0, 0.14, 0.93), (0, 0.4, 0.84)], [0.07, 0.2, 0.2, 0.06], 8, FEATHER, angle=60)),
           named('stand_neck', limb([(0, -0.2, 1.06), (0, -0.36, 1.22), (0, -0.3, 1.42), (0, -0.28, 1.62)], [0.1, 0.06, 0.05, 0.05], 6, lambda i, p: lin(INK if p.z > 1.18 else FEATHER), angle=60)),
           limb([(0, 0.24, 0.96), (0, 0.5, 0.82), (0, 0.66, 0.62)], [0.14, 0.15, 0.0], 6, INK)]
    for k, s in enumerate((-1, 1)):
        out.append(named(f'stand_leg{k}', limb([(s * 0.07, 0.06, 0.88), (s * 0.08, 0.1, 0.45), (s * 0.08, 0.03, 0.0)], [0.035, 0.024, 0.02], 4, LEG)))
        out.append(sheet([(s * 0.08, 0.05, 0.015), (s * 0.08 + 0.07, -0.12, 0.01), (s * 0.08, -0.17, 0.01), (s * 0.08 - 0.07, -0.12, 0.01)], LEG))
        out.append(sheet([(s * 0.17, -0.16, 1.08), (s * 0.2, 0.2, 1.0), (s * 0.12, 0.5, 0.82), (s * 0.19, 0.1, 0.82)], FEATHER_D, 0.03))
    return out + head((0, -0.31, 1.67), 0.35, 'stand_head')


def lantern():
    """Cọc tre cắm bờ, cần vươn ra trước, đèn sáu cạnh."""
    y, z, out = -0.62, 1.95, []
    out.append(named('arm_pole', limb([(0, 0, 0), (0, 0.04, 1.2), (0, 0.02, 2.5), (0, -0.06, 2.9)], [0.075, 0.065, 0.055, 0.05], 6, BAMBOO)))
    out += [limb([(0, 0.035, h), (0, 0.035, h + 0.05)], [0.085, 0.085], 6, BAMBOO_D) for h in (0.7, 1.45, 2.2)]
    out.append(named('arm', limb([(0, 0.05, 2.6), (0, -0.35, 2.84), (0, y - 0.08, 2.74)], [0.045, 0.04, 0.03], 5, BAMBOO_D)))
    out.append(named('hang', limb([(0, y, 2.78), (0, y, 2.42)], [0.014, 0.014], 4, INK)))
    out.append(named('cap', lathe([(0.34, 2.28), (0.3, 2.36), (0.06, 2.46)], 6, 0x8c2f38, at=(0, y, 0), bottom=True, angle=25)))
    out.append(named('frame_base', lathe([(0.2, 1.6), (0.26, 1.67), (0.24, 1.72)], 6, 0x8c2f38, at=(0, y, 0), bottom=True, angle=25)))
    for i in range(6):
        a = math.pi * 2 * i / 6
        out.append(named(f'rib{i}', limb([(0.245 * math.cos(a), y + 0.245 * math.sin(a), 1.68), (0.385 * math.cos(a), y + 0.385 * math.sin(a), 2.0), (0.31 * math.cos(a), y + 0.31 * math.sin(a), 2.31)], [0.02, 0.02, 0.02], 3, 0x5c2028)))
    # mắt rạch xếch và miệng
    f = y - 0.345
    for s in (-1, 1):
        out.append(sheet([(s * 0.05, f, 2.02), (s * 0.19, f, 2.13), (s * 0.17, f, 2.0)][::s], INK, 0.03))
    out.append(sheet([(-0.13, f + 0.06, 1.87), (0, f + 0.06, 1.82), (0.13, f + 0.06, 1.87), (0, f + 0.06, 1.9)], INK, 0.05))
    out.append(limb([(0, y, 1.61), (0, y, 1.3)], [0.05, 0.0], 5, 0x8c2f38))
    return out, [lathe([(0.23, 1.68), (0.37, 2.0), (0.29, 2.31)], 6, WHITE, at=(0, y, 0), top=False, shade=(1, 1))]


def paddle():
    return [named('shaft', limb([(0, 0, 0.9), (0, 0, -1.5)], [0.05, 0.055], 6, WOOD_L)), named('grip', limb([(-0.17, 0, 0.9), (0.17, 0, 0.9)], [0.05, 0.05], 6, WOOD_D)),
            named('blade', prism([(-0.08, -1.3), (-0.2, -1.6), (-0.19, -2.3), (0, -2.5), (0.19, -2.3), (0.2, -1.6), (0.08, -1.3)], 0.06, WOOD_L)),
            prism([(-0.17, -1.95), (-0.165, -2.12), (0.165, -2.12), (0.17, -1.95)], 0.075, CLOTH)]


def bamboo_pole(z0, z1, r, name):
    n = 5
    out = [named(name, limb([(0, 0, z0), (0, 0.02, (z0 + z1) / 2), (0, 0, z1)], [r, r * 0.95, r * 0.8], 6, BAMBOO))]
    for i in range(1, n):
        z = z0 + (z1 - z0) * i / n
        out.append(limb([(0, 0.012, z - 0.03), (0, 0.012, z + 0.03)], [r * 1.25, r * 1.25], 6, BAMBOO_D))
    return out


def skin(rand):
    """Lưng vàng chanh có đốm sẫm, bụng kem."""
    def tone(i, p):
        c = BELLY if p.z < 0.36 and p.y < 0.3 else SKIN_L if p.z > 0.82 else SKIN
        return [x * rand.uniform(0.94, 1.06) for x in lin(c)]
    return tone


def frog(rand):
    out = [named('frog', ball(0.5, (0, 0, 0.5), skin(rand), s=(1.12, 1.24, 0.78), n=12, m=7, rot=(-0.22, 0, 0), angle=35, shade=(0.9, 1.08)))]
    for k, s in enumerate((-1, 1)):
        out.append(named(f'eye{k}', ball(0.19, (s * 0.31, -0.3, 0.93), SKIN, n=7, m=4)))
        out.append(ball(0.15, (s * 0.335, -0.375, 0.965), EYE, n=7, m=4))
        out.append(ball(0.085, (s * 0.35, -0.49, 0.985), INK, s=(1.25, 0.5, 0.8), n=6, m=4))
    mouth = [(0.545 * math.sin(a), -0.03 - 0.6 * math.cos(a), 0.56 + 0.06 * abs(a)) for a in (-1.15, -0.75, -0.35, 0, 0.35, 0.75, 1.15)]
    out.append(named('mouth', limb(mouth, [0.02, 0.035, 0.04, 0.04, 0.04, 0.035, 0.02], 4, LIP)))
    for x, y, r in ((0, 0.08, 0.13), (-0.24, 0.24, 0.1), (0.25, 0.3, 0.11), (0.02, 0.42, 0.09), (-0.16, -0.08, 0.07), (0.2, 0.02, 0.07)):
        z = 0.5 + 0.39 * math.sqrt(max(0, 1 - (x / 0.56) ** 2 - (y / 0.62) ** 2)) - 0.22 * y
        out.append(ball(r, (x, y, z), SKIN_D, s=(1, 1, 0.45), n=6, m=3))
    return out


def toes(at, l, spread, color):
    """Bàn chân màng ba ngón, mũi ra -Y."""
    x, y, z = at
    return sheet([(x - 0.05, y + 0.06, z), (x - spread, y - l * 0.8, z - 0.01), (x - spread * 0.4, y - l * 0.62, z), (x, y - l, z - 0.01), (x + spread * 0.4, y - l * 0.62, z), (x + spread, y - l * 0.8, z - 0.01), (x + 0.05, y + 0.06, z)], color, 0.05)


def frog_arm(rand):
    return [named('upper', limb([(-0.06, 0.03, 0.02), (0.13, -0.05, -0.12), (0.12, -0.14, -0.36)], [0.13, 0.11, 0.075], 6, SKIN)), named('hand', toes((0.12, -0.12, -0.385), 0.26, 0.17, SKIN_D))]


def frog_leg(rand):
    return [named('thigh', ball(0.26, (0.12, 0.02, -0.11), SKIN, s=(0.8, 1.35, 0.74), n=8, m=5, rot=(0.35, 0, 0))), ball(0.1, (0.3, 0.05, -0.08), SKIN_D, s=(0.35, 1.3, 1), n=6, m=4),
            named('shin', limb([(0.16, -0.24, 0.02), (0.24, 0.08, -0.24), (0.22, 0.14, -0.34)], [0.11, 0.09, 0.07], 6, SKIN)), named('foot', toes((0.22, 0.14, -0.385), 0.48, 0.2, SKIN_D))]


def poler():
    pole = bamboo_pole(-1.1, 1.95, 0.062, 'pole_shaft') + [limb([(0, 0, 1.86), (0, 0, 2.02)], [0.075, 0.075], 6, IRON)]
    for k, s in enumerate((-1, 1)):
        pole.append(named(f'fork{k}', limb([(0, 0, 1.95), (s * 0.13, 0, 2.05), (s * 0.12, 0, 2.32)], [0.05, 0.045, 0], 5, IRON_L)))
    scarf = [named('scarf', lathe([(0.43, 0.42), (0.53, 0.47), (0.55, 0.6), (0.5, 0.76), (0.36, 0.9), (0.14, 0.97)], 12, lambda i, p: lin(CLOTH_L if i >= 36 and i % 2 else CLOTH), angle=40))]
    for i in range(3):
        a = 0.5 + i * 0.25
        scarf.append(limb([(0.53 * math.cos(t), 0.53 * math.sin(t), 0.5 + 0.07 * i + 0.04 * math.sin(t * 2)) for t in [2 * math.pi * k / 10 + a for k in range(5)]], [0.05] * 5, 4, CLOTH_L if i == 1 else CLOTH))
    scarf.append(named('knot', ball(0.13, (0.24, 0.48, 0.58), CLOTH_L, n=6, m=4)))
    for dx, l in ((0.12, 0.62), (0.36, 0.46)):
        scarf.append(sheet([(dx, 0.49, 0.6), (dx + 0.12, 0.51, 0.56), (dx + 0.18, 0.83, 0.6 - l), (dx - 0.04, 0.85, 0.62 - l)], CLOTH, 0.03))
    cape, n = [], 11
    for r0, r1, z0, z1, c in ((0.64, 0.4, -0.42, 0.02, STRAW_D), (0.56, 0.24, -0.16, 0.22, STRAW), (0.34, 0.2, 0.1, 0.3, STRAW_L)):
        v, f = [], []
        for i in range(n * 2):
            a = math.pi * 2 * i / (n * 2)
            v.append((r0 * math.cos(a), r0 * 0.92 * math.sin(a), z0 + (0.1 if i % 2 else 0)))
        v += [(r1 * math.cos(math.pi * 2 * i / (n * 2)), r1 * math.sin(math.pi * 2 * i / (n * 2)), z1) for i in range(n * 2)]
        m = n * 2
        f = [(i, (i + 1) % m, (i + 1) % m + m, i + m) for i in range(m)]
        f += [tuple(reversed(q)) for q in f]
        cape.append(mesh(v, f, c, angle=25))
    return pole, scarf, cape


def build():
    r = random.Random(41)
    lamp, paper = lantern()
    pole, scarf, cape = poler()
    return {'crane_body': crane(), 'crane_wing': wing(), 'crane_stand': stand(), 'lantern': lamp, 'lantern_glow': paper, 'paddle': paddle(), 'pole': bamboo_pole(-1.4, 2.6, 0.06, 'pole'),
            'frog_body': frog(r), 'frog_throat': [ball(0.27, (0, -0.06, -0.02), BELLY, s=(1.2, 0.9, 0.8), n=10, m=5)], 'frog_arm': frog_arm(r), 'frog_leg': frog_leg(r),
            'poler_pole': pole, 'poler_scarf': scarf, 'poler_cape': cape}
