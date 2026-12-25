"""Hải đăng cao khoảng 10 m. Tim đèn là prop riêng cùng gốc toạ độ để game vẽ bằng vật liệu tự sáng."""
import math
import random
from _lib import box, circle, lathe, mesh, tube

STONE, STONE2, RED, CREAM = 0xb9a594, 0x9f8b80, 0xd9493a, 0xfbead2
WOOD, WOOD_D, IRON, DARK, GOLD = 0xa8683c, 0x6e4330, 0x54404f, 0x35283c, 0xffc94a
TOWER0, TOWER1 = 0.85, 7.35   # chân và đỉnh thân
R0, R1 = 1.55, 0.9


def radius(z):
    return R0 + (R1 - R0) * (z - TOWER0) / (TOWER1 - TOWER0)


def facade(w, z0, h, out, depth, color, arch=0, **kw):
    """Tấm đứng ở mặt trước, ôm theo độ thuôn của thân; arch > 0 thì đỉnh vòm."""
    outline = [(-w / 2, z0), (w / 2, z0)]
    if arch:
        outline += [(w / 2 * math.cos(math.pi * i / arch), z0 + h - w / 2 + w / 2 * math.sin(math.pi * i / arch)) for i in range(arch + 1)]
    else:
        outline += [(w / 2, z0 + h), (-w / 2, z0 + h)]
    n = len(outline)
    front = [(x, -radius(z) - out, z) for x, z in outline]
    back = [(x, y + depth, z) for x, y, z in front]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    faces += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    return mesh(front + back, faces, color, **kw)


def build():
    rng = random.Random(7)
    o = []
    # bệ đá: hai hàng khối bo tròn so le, lõi bịt kín bên trong
    o.append(lathe([(1.85, 0), (1.75, 0.8)], 14, STONE2))
    for row, (r, z, h, n) in enumerate([(2.08, 0.26, 0.52, 13), (1.86, 0.69, 0.4, 12)]):
        for i in range(n):
            a = 2 * math.pi * (i + row * 0.5) / n
            size = (0.55, 2 * math.pi * r / n * rng.uniform(0.9, 0.99), h * rng.uniform(0.9, 1.08))
            o.append(box(size, (r * math.cos(a), r * math.sin(a), z), STONE if (i + row) % 3 else STONE2, rot=(0, 0, a), bevel=0.11))
    # thân: 5 khoang đỏ kem, giữa hai khoang có gờ nhỏ
    step = (TOWER1 - TOWER0) / 5
    for i in range(5):
        a, b = TOWER0 + i * step, TOWER0 + (i + 1) * step
        o.append(lathe([(radius(a), a), (radius(b), b)], 22, CREAM if i % 2 else RED, top=False, shade=(0.9, 1.08), angle=50))
    # cửa gỗ vòm: khung đá, ba ván, núm vàng, bậc thềm
    o.append(facade(1.02, TOWER0, 1.72, 0.07, 0.25, STONE, arch=8))
    o.append(facade(0.74, TOWER0, 1.5, 0.12, 0.1, WOOD, arch=8))
    for x in (-0.13, 0.13):
        o.append(box((0.025, 0.03, 1.1), (x, -radius(1.45) - 0.125, 1.45), WOOD_D, rot=(-0.1, 0, 0)))
    o.append(box((0.08, 0.08, 0.08), (0.22, -radius(1.55) - 0.15, 1.55), GOLD, bevel=0.025))
    o.append(box((1.2, 0.5, 0.22), (0, -2.3, 0.11), STONE, bevel=0.07))
    o.append(box((1.0, 0.45, 0.22), (0, -1.95, 0.42), STONE, bevel=0.07))
    # hai cửa sổ có khung và bệ
    for z in (3.6, 5.7):
        o.append(facade(0.56, z - 0.34, 0.74, 0.07, 0.2, WOOD_D, arch=6))
        o.append(facade(0.36, z - 0.24, 0.54, 0.09, 0.06, DARK, arch=6))
        o.append(box((0.045, 0.05, 0.5), (0, -radius(z) - 0.095, z), WOOD))
        o.append(box((0.66, 0.2, 0.09), (0, -radius(z - 0.36) - 0.08, z - 0.38), WOOD, bevel=0.025))
    # hành lang gỗ: sàn, con sơn, lan can
    o.append(lathe([(1.0, 7.2), (1.42, 7.42), (1.42, 7.58)], 16, lambda i, c: WOOD_D if i < 16 else WOOD, shade=(0.9, 1.05)))
    for i in range(8):
        a = 2 * math.pi * (i + 0.5) / 8
        o.append(box((0.5, 0.1, 0.12), (1.06 * math.cos(a), 1.06 * math.sin(a), 7.12), WOOD_D, rot=(0, -0.7, a)))
    for i in range(12):
        a = 2 * math.pi * i / 12
        o.append(box((0.09, 0.09, 0.56), (1.3 * math.cos(a), 1.3 * math.sin(a), 7.84), WOOD, rot=(0, 0, a)))
    o.append(tube(circle(1.3, 8.14, 24), 0.065, 6, WOOD_D, closed=True))
    # buồng đèn: chân sắt, 8 trụ, đai trên
    o.append(lathe([(0.82, 7.58), (0.78, 7.76)], 16, IRON))
    for i in range(8):
        a = 2 * math.pi * (i + 0.5) / 8
        o.append(box((0.09, 0.09, 0.96), (0.68 * math.cos(a), 0.68 * math.sin(a), 8.22), IRON, rot=(0, 0, a)))
    o.append(lathe([(0.8, 8.66), (0.92, 8.74), (0.92, 8.84)], 16, IRON, bottom=True, shade=(0.95, 1.1)))
    # mái chóp đỏ cong, cổ và quả cầu vàng
    o.append(lathe([(1.14, 8.8), (1.1, 8.88), (0.8, 9.05), (0.5, 9.3), (0.27, 9.6), (0.09, 9.88)], 16, RED, bottom=True, angle=55, shade=(0.85, 1.15)))
    o.append(lathe([(0.08, 9.85), (0.07, 10.0)], 8, IRON))
    ball = [(0.2 * math.sin(math.pi * k / 6), 10.14 - 0.2 * math.cos(math.pi * k / 6)) for k in range(1, 6)]
    o.append(lathe(ball, 10, GOLD, bottom=True, angle=80))
    glow = [lathe([(0.46, 7.76), (0.58, 7.98), (0.58, 8.44), (0.46, 8.66)], 12, 0xffd27a, angle=60, shade=(0.95, 1.1))]
    return {'lighthouse': o, 'lighthouseGlow': glow}
