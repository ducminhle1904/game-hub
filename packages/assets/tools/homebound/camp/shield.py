"""Máy phát khiên ở trại, cao quá đầu người. Mẫu thật: cuộn Tesla trên chân máy trắc địa, chồng sứ cách điện ở trạm điện.

Gốc ở tâm đáy, z = 0 là mặt đất, mặt trước -Y. Người chơi nhìn từ sau vai, cách 3,5..5 m. Mét.
| Khối lớn    | cỡ và chỗ                          | chạm vào             | màu            |
| đế          | bát giác hai tầng r 0,42, cao 0,16 | đất                  | xám            |
| ba chân     | ống r 0,063, ba thanh giằng vào trụ| vòng kẹp r 0,27 z 1,1| kem, cọc thép  |
| cột         | r 0,1, z 0,16..1,95                | đế, đầu              | xanh đậm       |
| cuộn dây    | r 0,14, z 1,16..1,50, trên vòng kẹp | cột                 | đồng           |
| chồng sứ    | một đĩa r 0,2; trụ sáng 1,5..1,94  | cột                  | kem, thép sáng |
| hộp điện    | 0,36 × 0,18 × 0,42, tâm z 0,73     | cột                  | xanh, mặt kem  |
| dây đỏ      | x .. z 0,56..1,1, hông phải         | hộp, vòng             | đỏ             |
| đầu         | chén, ba càng, vòng R 0,45 z 2,25  | cột                  | thép, cam      |
| ba gọng     | cong ôm cầu tới z 2,5, núm cam     | vành, cầu            | thép xanh xám  |
| vây toả     | ba cái, cao 0,22                   | chén                 | thép sáng      |
Dấu người dùng: băng keo quấn một chân, cuộn dây thừa (trái), bùa sao may (phải), miếng vá bốn đinh trên nắp hộp.
shieldGlow: cầu r 0,19 tâm z 2,41 và vòng mảnh ôm ngoài vòng cam.
"""
from _kit import *
from _lib import circle

ORANGE, CREAM, NAVY, BLUE, RED, YELLOW = 0xef7d2d, 0xf1e3c0, 0x2b457a, 0x3679c9, 0xd9503f, 0xf7c531
ROPE, PALE = 0xdcb878, 0xa9bfdf
GREY, METAL, LIGHT, COPPER, GLOW = 0x7c869c, 0x8e98ad, 0xc3ccdb, 0xd98048, 0xffffff
LEGS, FINS = (90, 210, 330), (30, 150, 270)
FOOT_R, HEAD_R, CLAMP_Z, RING_R, RING_Z, BALL_Z, BALL_R = {90: 0.48, 210: 0.55, 330: 0.55}, 0.27, 1.1, 0.45, 2.25, 2.41, 0.19


def polar(r, deg, z):
    return Vector((r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)), z))


def base():
    o = [lathe([(0.39, 0), (0.42, 0.03), (0.42, 0.085), (0.39, 0.1)], 8, GREY, phase=0.5, bottom=True, angle=30),
         lathe([(0.32, 0.095), (0.32, 0.14), (0.29, 0.165)], 8, LIGHT, phase=0.5, angle=30)]
    for d in (45, 135, 225, 315):
        p = polar(0.23, d, 0)
        o.append(lathe([(0.062, 0.155), (0.062, 0.21), (0.042, 0.235)], 6, NAVY, at=(p.x, p.y, 0), angle=30))
    return o


def legs():
    o = []
    for d in LEGS:
        foot, head = polar(FOOT_R[d], d, 0.05), polar(HEAD_R, d, CLAMP_Z)
        o.append(sweep([foot, head], 0.0625, CREAM, 8))
        # thanh giằng vào cổ kẹp ở trụ
        mid = foot.lerp(head, 0.25)
        o.append(sweep([mid, polar(0.11, d, mid.z)], 0.03, METAL, 6))
        o.append(sweep([foot.lerp(head, 0.225), foot.lerp(head, 0.275)], 0.076, NAVY, 8, angle=40))
        o.append(lathe([(0.092, 0.015), (0.092, 0.06), (0.066, 0.115)], 8, NAVY, at=(foot.x, foot.y, 0), bottom=True, angle=30))
        # cọc ghim cắm qua bàn chân
        o.append(sweep([(foot.x, foot.y, 0), (foot.x, foot.y, 0.15)], 0.022, METAL, 6))
        # khớp ở giữa chân
        o.append(sweep([foot.lerp(head, 0.34), foot.lerp(head, 0.43)], 0.078, ORANGE, 8, angle=40))
    # vòng kẹp chân: vành rộng để hai chân trước đi ngoài hộp điện, ba nan bắt vào cổ cột
    o.append(sweep(circle(HEAD_R, CLAMP_Z, 20), 0.042, METAL, 6, closed=True))
    o.append(lathe([(0.12, CLAMP_Z - 0.05), (0.15, CLAMP_Z - 0.03), (0.15, CLAMP_Z + 0.03), (0.12, CLAMP_Z + 0.05)], 16, METAL, bottom=True, angle=30))
    for d in LEGS:
        o.append(sweep([polar(0.12, d, CLAMP_Z), polar(HEAD_R, d, CLAMP_Z)], 0.035, METAL, 6))
        o.append(sweep([polar(HEAD_R, d - 9, CLAMP_Z), polar(HEAD_R, d + 9, CLAMP_Z)], 0.062, NAVY, 6, angle=40))
    a, b = polar(FOOT_R[210], 210, 0.05), polar(HEAD_R, 210, CLAMP_Z)
    o.append(sweep([a.lerp(b, 0.56), a.lerp(b, 0.66)], 0.073, 0x4fc3c0, 8, angle=40))
    z = 0.05 + 0.25 * (CLAMP_Z - 0.05)
    o.append(lathe([(0.11, z - 0.05), (0.14, z - 0.032), (0.14, z + 0.032), (0.11, z + 0.05)], 16, METAL, bottom=True, angle=30))
    return o


def column():
    o = [sweep([(0, 0, 0.15), (0, 0, 1.97)], 0.098, NAVY, 16),
         lathe([(0.15, 0.16), (0.12, 0.25)], 16, METAL, angle=30)]
    # cuộn đồng trên vòng kẹp: năm vòng tách nhau, hai vành giữ
    turns, k, z0, z1 = 5, 10, 1.19, 1.47
    path = [polar(0.14, 360 * i / k, z0 + (z1 - z0) * i / (turns * k)) for i in range(turns * k + 1)]
    o.append(sweep(path, 0.025, COPPER, 5))
    for z in (z0 - 0.028, z1 + 0.028):
        o.append(lathe([(0.15, z - 0.016), (0.172, z - 0.006), (0.172, z + 0.006), (0.15, z + 0.016)], 16, NAVY, bottom=True, angle=30))
    # trụ trơn dài, một mối nối, một đĩa sứ to
    o.append(lathe([(0.108, 1.505), (0.108, 1.94)], 16, PALE, angle=30))
    o.append(lathe([(0.108, 1.585), (0.132, 1.6), (0.132, 1.64), (0.108, 1.655)], 16, METAL, angle=30))
    o.append(lathe([(0.1, 1.735), (0.188, 1.755), (0.2, 1.775), (0.125, 1.845), (0.1, 1.862)], 24, CREAM, angle=40))
    return o


def console():
    z = 0.73
    o = [rbox((0.36, 0.18, 0.42), (0, -0.17, z), BLUE, 0.055, 1)]
    face = [plate(0.29, 0.37, 0.016, CREAM, 0.035, 0.005, 1, 3)]
    face += on(gauge(r=0.088, needle=50, ticks=5, rim=NAVY), (0, -0.014, 0.075))
    bolt = [(0.016, 0.075), (-0.048, -0.008), (-0.01, -0.008), (-0.026, -0.075), (0.048, 0.016), (0.008, 0.016), (0.04, 0.075)]
    face += [disc(0.069, 0.01, NAVY, 24, -0.066, -0.098, -0.014), extrude([(-0.066 + x * 0.82, -0.098 + h * 0.82) for x, h in bolt], 0.01, YELLOW, -0.022)]
    # cần gạt trong rãnh
    face += [plate(0.05, 0.13, 0.012, NAVY, 0.022, 0.003, x=0.07, z=-0.098, y=-0.014),
             sweep([(0.07, -0.02, -0.11), (0.07, -0.085, -0.06)], 0.014, METAL, 8),
             grip((0.035, -0.09, -0.056), (0.112, -0.09, -0.056), 0.025, RED, 2, 8)]
    for part in flat(face):
        part.matrix_basis = Matrix.Scale(1.06, 4, (1, 0, 0)) @ part.matrix_basis
    o += on(face, (0, -0.26, z))
    return o


def extras():
    z = CLAMP_Z
    # một dây to: từ hông phải hộp võng xuống rồi vòng lên đầu nối ở vòng đai
    plug = polar(0.345, 315, z - 0.035)
    o = [sweep([polar(0.27, 315, z), plug], 0.052, NAVY, 8, angle=40),
         sweep([(0.17, -0.19, 0.66), (0.215, -0.196, 0.657)], 0.05, METAL, 8, angle=40),
         pipe([(0.2, -0.195, 0.658), (0.27, -0.27, 0.56), (0.38, -0.31, 0.6), (0.39, -0.31, 0.82), (0.31, -0.29, 0.99), plug], 0.034, RED, 6, 3)]
    # cuộn dây thừa treo bên trái
    for i, (dx, dz, k) in enumerate(((0.022, 0.008, 0.98), (-0.004, -0.016, 1.02), (-0.028, -0.042, 0.96))):
        o.append(torus(0.105 * k, 0.017, tint(ROPE, 1 - 0.13 * i), 14, 4, -0.39 + dx, 0.965 + dz, -0.1 + 0.024 * (i - 1)))
    o.append(pipe([(-0.25, -0.145, 1.0), (-0.31, -0.11, 1.095), (-0.385, -0.1, 1.108), (-0.39, -0.155, 1.08), (-0.39, -0.158, 1.015)], 0.026, STEEL, 6, 3))
    o.append(sweep([(-0.262, -0.149, 0.965), (-0.247, -0.14, 1.04)], 0.08, STEEL, 8, angle=40))
    # bùa sao may treo bên phải
    at = Vector((0.45, -0.09, 0.905))
    a, b = polar(0.3, 350, z - 0.01), at + Vector((0, 0, 0.088))
    u = (b - a).normalized()
    side = u.cross(Vector((0, 1, 0))).normalized()
    for i in range(3):
        c = a.lerp(b, (i + 0.5) / 3)
        w = side if i % 2 == 0 else u.cross(side)
        o.append(sweep([c + u * 0.035 * math.cos(math.tau * j / 8) + w * 0.025 * math.sin(math.tau * j / 8) for j in range(8)], 0.012, STEEL, 4, closed=True))
    pts = [(1.7 * k * math.sin(math.radians(36 * n)), 1.7 * k * math.cos(math.radians(36 * n))) for n, k in ((-m, 0.058 if m % 2 == 0 else 0.028) for m in range(10))]
    o += on(extrude(pts, 0.032, YELLOW, 0.016), at)
    # miếng vá bốn đinh trên nắp hộp
    patch = [plate(0.18, 0.1, 0.01, ORANGE, 0.018, 0, k=2)]
    patch += [turned([(0.018, 0.008), (0.012, 0.024)], LIGHT, 6, x, h) for x in (-0.062, 0.062) for h in (-0.027, 0.027)]
    o += on(patch, (-0.07, -0.19, 0.94), 'top')
    return o


def head():
    o = [lathe([(0.11, 1.93), (0.17, 1.99), (0.17, 2.04), (0.12, 2.07)], 16, METAL, bottom=True, angle=30),
         lathe([(0.09, 2.06), (0.1, 2.13), (0.16, 2.21), (0.175, 2.245), (0.14, 2.25)], 16, LIGHT, angle=40),
         sweep(circle(RING_R, RING_Z, 32), 0.06, ORANGE, 6, closed=True)]
    for d in LEGS:
        o.append(pipe([polar(0.13, d, 2.01), polar(0.3, d, 2.03), polar(0.42, d, 2.12), polar(RING_R, d, RING_Z)], 0.035, METAL, 6, 3))
        o.append(sweep([polar(RING_R, d - 6, RING_Z), polar(RING_R, d + 6, RING_Z)], 0.076, NAVY, 8, angle=40))
    # vây toả nhiệt: tấm nghiêng ra ngoài, gốc cắm vào chén
    for d in FINS:
        side = polar(0.022, d + 90, 0)
        quad = [polar(0.1, d, 2.0), polar(0.25, d, 2.07), polar(0.36, d, 2.24), polar(0.3, d, 2.25), polar(0.11, d, 2.12)]
        n = len(quad)
        v = [p - side for p in quad] + [p + side for p in quad]
        f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
        o.append(mesh(v, f, LIGHT))
    # ba gọng ôm dưới quả cầu
    for d in LEGS:
        o.append(pipe([polar(RING_R, d, RING_Z + 0.02), polar(0.34, d, 2.32), polar(0.255, d, 2.37), polar(0.228, d, 2.44), polar(0.2, d, 2.5)], 0.04, 0x7c8aa6, 6, 2))
        tip = polar(0.2, d, 0)
        o.append(lathe([(0.03, 2.47), (0.056, 2.505), (0.03, 2.55)], 8, ORANGE, at=(tip.x, tip.y, 0), bottom=True, angle=60))
    return o


def shield():
    body = base() + legs() + column() + console() + extras() + head()
    ball = [(BALL_R * math.sin(math.pi * j / 7), BALL_Z - BALL_R * math.cos(math.pi * j / 7)) for j in range(8)]
    ball[0], ball[-1] = (0.012, ball[0][1]), (0.012, ball[-1][1])
    glow = [lathe(ball, 12, GLOW, bottom=True, angle=80, shade=(1, 1)),
            sweep(circle(RING_R + 0.078, RING_Z, 32), 0.022, GLOW, 4, closed=True, shade=(1, 1))]
    return {'shield': finish(body, ground=True), 'shieldGlow': glow}


def build():
    return shield()
