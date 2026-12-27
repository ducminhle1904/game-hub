"""Trạm oxy ở trại, người chơi tới để thở. Mẫu thật: xe đẩy bình hàn hơi, máy nén khí thợ lặn.

Gốc ở tâm đáy (z = 0 là mặt đất), mặt trước -Y; người chơi nhìn từ sau vai, cách 3,5..5 m. Mét.
| Khối lớn   | cỡ                       | chạm vào            | màu               |
| xe đẩy     | đỡ 1,04 × 0,66, bánh r 0,31| đất                 | thép, cao su      |
| hai bình   | r 0,24, cao 0,3..1,8     | đế                  | kem               |
| đai, khoá  | z 0,5 và 1,4             | bình                | cam, thép         |
| van, ống   | tay vặn r 0,1, đỉnh 2,14 | cổ bình             | đỏ, xanh, đồng    |
| hộp máy    | 0,52 × 0,26 × 0,62       | hai bình            | xanh, mặt kem     |
| ống mức    | r 0,06, z 1,15..1,6      | hộp máy, đai trên   | lõi trắng (Glow)  |
| mặt nạ     | 0,24 × 0,2, ống gân      | móc ở đai, hộp máy  | cao su, viền cam  |
Dấu người dùng: miếng vá trên bình trái, hình dán ngôi sao trên bình phải.
"""
from _kit import *

ORANGE, CREAM, NAVY, RED, BLUE = 0xe8833a, 0xefe2c4, 0x2b457a, 0xd9503f, 0x2f6fc4
TEAL, METAL, RUBBER, COPPER = 0x2fb3ad, 0x7c869c, 0x3c4356, 0xc4673a
TX, TY, TR = 0.27, 0.06, 0.24     # tâm và bán kính bình
BOX_Y, BOX_Z = -0.25, 0.78
FACE_Y = BOX_Y - 0.13
GY = -0.14                        # trục ống mức


def around(s, deg, r, z):
    """Điểm trên mặt bình bên s, deg = 0 là chính diện, dương là về phía +x."""
    a = math.radians(deg)
    return Vector((s * TX + r * math.sin(a), TY - r * math.cos(a), z))


def wrap(s, deg, width, z, h, color, t=0.012):
    """Mảnh mỏng ôm theo mặt bình."""
    n = 6
    v = [around(s, deg - width / 2 + width * i / n, r, z + dz) for r in (TR - 0.006, TR + t) for dz in (-h / 2, h / 2) for i in range(n + 1)]
    m = n + 1
    f = []
    for i in range(n):
        f += [(2 * m + i, 2 * m + i + 1, 3 * m + i + 1, 3 * m + i), (i, 2 * m + i, 2 * m + i + 1, i + 1)[::-1], (m + i, m + i + 1, 3 * m + i + 1, 3 * m + i)[::-1]]
    f += [(0, 2 * m, 3 * m, m)[::-1], (n, m + n, 3 * m + n, 2 * m + n)[::-1]]
    return mesh(v, f, color, angle=50)


def up(profile, color, n, at, bottom=False, **kw):
    """Khối tiện trục đứng: profile = [(bán kính, cao)] tính từ at."""
    o = lathe(profile, n, color, bottom=bottom, angle=50, **kw)
    o.matrix_basis = Matrix.Translation(at) @ o.matrix_basis
    return o


def cart():
    # tấm đỡ thép dày, mép trước thành lưỡi xe
    o = [rbox((1.04, 0.66, 0.13), (0, 0.03, 0.235), STEEL, 0.025, 1), rbox((0.96, 0.05, 0.05), (0, -0.305, 0.215), METAL, 0.012, 1)]
    for s in (-1, 1):
        o.append(rbox((0.16, 0.14, 0.18), (s * 0.38, -0.22, 0.09), RUBBER, 0.02, 1))
        # bánh sau to, nằm ngoài bề ngang bình
        wheel = [turned([(0.22, -0.055), (0.31, -0.03), (0.31, 0.03), (0.22, 0.05)], RUBBER, 24),
                 turned([(0.185, 0.04), (0.185, 0.06), (0.08, 0.065)], ORANGE, 24)]
        o += on(wheel, (s * 0.585, 0.14, 0.31), 'right' if s > 0 else 'left')
        o.append(sweep([(s * 0.48, 0.14, 0.26), (s * 0.57, 0.14, 0.31)], 0.035, METAL, 6))
    # tay đẩy thấp hơn vai bình, ngả ra sau 0,2 m
    half = [(-0.585, 0.19, 0.31), (-0.585, 0.19, 1.25), (-0.58, 0.26, 1.42), (-0.54, 0.36, 1.5), (-0.42, 0.39, 1.52)]
    path = half + [(-x, y, z) for x, y, z in reversed(half)]
    o.append(pipe(path, 0.038, STEEL, 6, 2))
    o.append(sweep([(-0.26, 0.39, 1.52), (0.26, 0.39, 1.52)], 0.052, RUBBER, 6))
    o.append(sweep([(-0.585, 0.19, 0.5), (-0.45, 0.31, 0.5), (0.45, 0.31, 0.5), (0.585, 0.19, 0.5)], 0.028, METAL, 6))
    return o


def tanks():
    o = []
    dome = [(0.17, 0.3), (TR, 0.39), (TR, 1.56), (0.22, 1.675), (0.157, 1.758), (0.055, 1.8)]
    for s in (-1, 1):
        at = (s * TX, TY, 0)
        o.append(up(dome, CREAM, 28, at))
        for z in (0.5, 1.4):
            o.append(up([(TR + 0.022, -0.05), (TR + 0.022, 0.04), (TR - 0.004, 0.055)], ORANGE, 24, (s * TX, TY, z)))
            buckle = [plate(0.1, 0.13, 0.03, METAL, 0.02, 0, k=2, back=False), plate(0.055, 0.09, 0.022, STEEL, 0.014, 0, k=2, y=-0.028, back=False)]
            o += turn(buckle, s, s * 24, TR + 0.012, z)
        # cổ van trụ ngắn trên đỉnh bình, tay van quay ra trước
        o.append(up([(0.082, 1.775), (0.082, 1.815), (0.055, 1.825), (0.055, 1.97), (0.04, 1.985)], METAL, 12, at, top=True))
        color = RED if s < 0 else BLUE
        c = Vector((s * TX, TY - 0.12, 1.895))
        o.append(sweep([(s * TX, TY, 1.895), c], 0.026, STEEL, 8))
        o.append(torus(0.08, 0.021, color, 14, 5, c.x, c.z, c.y))
        for a in (30, 150, 270):
            d = Vector((math.cos(math.radians(a)), 0, math.sin(math.radians(a))))
            o.append(sweep([c, c + d * 0.078], 0.014, color, 4, cap=False))
        o.append(turned([(0.034, -0.02), (0.034, 0.022), (0.02, 0.034)], color, 8, c.x, c.z, c.y))
    # ống góp đồng: cung duy nhất trên đỉnh
    o.append(pipe([(-TX, TY, 1.95), (-0.21, TY, 2.045), (-0.1, TY, 2.09), (0, TY, 2.1), (0.1, TY, 2.09), (0.21, TY, 2.045), (TX, TY, 1.95)], 0.038, COPPER, 8, 3))
    o.append(clamp((0, TY, 2.1), 0.042, STEEL, 'x', 0.07, 8))
    return o


def turn(parts, s, deg, r, z):
    """Đặt nhóm dựng kiểu treo tường lên mặt bình, quay theo góc."""
    parts = flat(parts)
    m = Matrix.Translation(around(s, deg, r, z)) @ Matrix.Rotation(math.radians(deg), 4, 'Z')
    for p in parts:
        p.matrix_basis = m @ p.matrix_basis
    return parts


def machine():
    o = [rbox((0.52, 0.26, 0.62), (0, BOX_Y, BOX_Z), BLUE, 0.06, 2)]
    face = [plate(0.46, 0.56, 0.016, CREAM, 0.05, 0, z=0, y=0.004)]
    face += on(gauge(r=0.165, needle=40, rim=ORANGE, ink=NAVY, ticks=5), (0, -0.012, 0.075))
    for x, c in ((-0.15, 0x6be57a), (0.15, RED)):
        face.append(turned([(0.05, 0), (0.05, 0.014), (0.036, 0.016), (0.02, 0.038)], lambda i, p, c=c: NAVY if i < 16 else c, 8, x, -0.195, -0.012))
    # giọt oxy
    drop = [(0.052 * math.cos(math.radians(a)), -0.215 + 0.052 * math.sin(math.radians(a))) for a in range(150, 391, 30)] + [(0, -0.12)]
    face.append(extrude(drop, 0.012, TEAL, -0.012))
    o += on(face, (0, FACE_Y, BOX_Z))
    # ống mức: hai đầu thép, hai thanh chắn
    for z0, z1 in ((1.08, 1.155), (1.595, 1.665)):
        o.append(up([(0.082, 0), (0.082, z1 - z0 - 0.015), (0.06, z1 - z0)], STEEL, 12, (0, GY, z0), top=True, bottom=True))
    o += [sweep([(s * 0.073, GY, 1.14), (s * 0.073, GY, 1.61)], 0.011, METAL, 6) for s in (-1, 1)]
    o.append(sweep([(0, GY, 1.63), (0, 0.06, 1.63), (-0.08, 0.06, 1.63)], 0.022, METAL, 6))
    return o


def mask():
    x, y, z = 0.435, -0.245, 1.1
    rim = [(0.135 * math.sin(a) * (1 - 0.3 * max(0, math.cos(a))), 0.125 * math.cos(a)) for a in (-math.tau * i / 14 for i in range(14))]
    parts = [extrude(rim, 0.045, ORANGE, 0.012, back=False),
             turned([(0.096, 0.02), (0.084, 0.082), (0.052, 0.115), (0.02, 0.122)], 0xbfeaf2, 12, 0, -0.008),
             turned([(0.048, 0.1), (0.048, 0.14), (0.032, 0.15)], RUBBER, 8, 0, -0.045)]
    o = on(parts, (x, y, z))
    # móc chữ U trên đai trên
    u = [(x - 0.07, y + 0.015, z + 0.09), (x - 0.07, y + 0.015, 1.33), (x - 0.045, y + 0.02, 1.385), (x, y + 0.025, 1.4), (x + 0.045, y + 0.02, 1.385), (x + 0.07, y + 0.015, 1.33), (x + 0.07, y + 0.015, z + 0.09)]
    o.append(pipe(u, 0.022, STEEL, 8, 2))
    o.append(sweep([(x, y + 0.025, 1.4), (x, -0.12, 1.4)], 0.03, METAL, 8))
    # ống thở gân dây, võng ra ngoài hông phải
    path = curve([(x, -0.28, 1.0), (0.53, -0.31, 0.87), (0.565, -0.32, 0.73), (0.52, -0.32, 0.62), (0.43, -0.32, 0.6), (0.35, -0.3, 0.66), (0.29, -0.27, 0.73)], 4)
    n = len(path) - 1
    o.append(sweep(path, lambda t: 0.059 if round(t * n) % 2 else 0.048, 0xa4bdd0, 8, angle=50))
    o.append(sweep([(x, -0.265, 1.035), (x + 0.02, -0.29, 0.96)], 0.066, STEEL, 10, angle=40))
    o += on(turned([(0.072, -0.02), (0.072, 0.03), (0.05, 0.045)], STEEL, 12), (0.265, -0.27, 0.74), 'right')
    return o


def marks():
    o = [wrap(-1, -34, 42, 0.92, 0.2, TEAL)]
    for dz in (-0.07, 0.07):
        for deg in (-49, -17):
            o.append(sweep([around(-1, deg - 6, TR + 0.014, 0.92 + dz), around(-1, deg + 6, TR + 0.014, 0.92 + dz)], 0.011, CREAM, 6))
    star = [(0.062 * k * math.sin(math.radians(36 * i)), 0.062 * k * math.cos(math.radians(36 * i))) for i, k in ((-i, 1 if i % 2 == 0 else 0.46) for i in range(10))]
    sticker = [disc(0.082, 0.014, NAVY, 14, soft=0.2), extrude(star, 0.006, 0xf2c14e, -0.013)]
    o += turn(sticker, -1, -30, TR - 0.004, 1.2)
    return o


def build():
    glass = up([(0.06, 1.15), (0.06, 1.6)], 0xffffff, 12, (0, GY, 0), top=True)
    return {'pump': finish([cart(), tanks(), machine(), mask(), marks()]), 'pumpGlow': [glass]}
