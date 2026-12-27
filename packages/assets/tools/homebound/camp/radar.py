"""Ra đa của trại. Mẫu thật: ăng ten chảo dã chiến Cassegrain trên chân đế tròn.

Gốc ở tâm đáy, chảo nhìn ra -Y, ngửa 35 độ. Mét. Có điện thì game quay `radarDish` (càng, chảo, đầu thu) quanh trục đứng
qua gốc; `radar` (đế, trụ, hộp máy, cáp) đứng yên, nên không gì nối cứng hai phần.
| Khối lớn  | cỡ                        | chạm vào            | màu                    |
| đế tròn   | r 0,75 + 0,55, cao 0,5    | đất                 | xanh đậm, vành cam     |
| mâm, trụ  | răng r 0,34, z 0,5 – 1,5  | đế                  | thép sáng, kem         |
| càng chữ U| rộng 0,76, trục z 2,26    | trụ, moay ơ sau chảo| cam, mô tơ ngang       |
| chảo      | r 1,055, sâu 0,26, dày 0,04| moay ơ              | trong kem, sau xanh    |
| đầu thu   | cách đáy chảo 0,75        | ba thanh chống      | đỏ                     |
| hộp máy   | 0,34 × 0,2 × 0,4          | sau trụ             | kem, màn sóng xanh ngọc|
Lưng chảo có bốn gân và một vòng đỡ. Dấu người dùng: tấm vá đóng đinh trên mặt chảo.
"""
from _kit import *

ORANGE, CREAM, NAVY, RED, TEAL = 0xe8833a, 0xefe2c4, 0x2b457a, 0xd9503f, 0x4fc3c0
BLUE, LIGHT, PATCH, SCREEN = 0x3f74c4, 0xbcc6d8, 0x8fc7c0, 0x1f7a72
TILT, DEEP, R, N = 35, 0.264, 1.055, 32
D = Vector((0, -math.cos(math.radians(TILT)), math.sin(math.radians(TILT))))
U = Vector((0, math.sin(math.radians(TILT)), math.cos(math.radians(TILT))))
PIVOT = Vector((0, 0.04, 2.26))
LIFT = PIVOT.z - 1.9
VERTEX = PIVOT + D * 0.22
DISH = Matrix.Translation(VERTEX) @ Matrix.Rotation(math.radians(90 - TILT), 4, 'X')


def sag(r):
    return DEEP * (r / R) ** 2


def at(r, deg, off):
    """Điểm trên chảo (toạ độ model): bán kính r, góc deg (90 là đỉnh), off: dịch theo trục chảo."""
    a = math.radians(deg)
    return DISH @ Vector((r * math.cos(a), r * math.sin(a), sag(r) + off))


def dish():
    steps = [R * k for k in (0.001, 0.2, 0.4, 0.6, 0.76, 0.9, 1.0)]
    rings = [(r, sag(r) - 0.02) for r in steps] + [(r, sag(r) + 0.02) for r in reversed(steps)]
    back = len(steps) - 1

    def color(k, c):
        return BLUE if k // N < back else CREAM

    o = lathe(rings, N, color, top=False, angle=50, shade=(1, 1))
    o.matrix_basis = DISH
    out = [o, sweep([at(R, 360 * i / N, 0) for i in range(N)], 0.042, ORANGE, 5, closed=True)]
    for i in range(8):
        out.append(sweep([at(R * r, 45 * i, 0.022) for r in (0.14, 0.4, 0.6, 0.98)], 0.011, 0xd2c09a, 4))
    # khung đỡ lưng chảo: bốn gân thuôn dần, chìm vào mặt sau vành; một vòng nằm trong
    for i in range(4):
        path = [at(R * (0.14 + 0.85 * j / 7), 45 + 90 * i, -0.062 + 0.042 * max(0, j - 4) / 3) for j in range(8)]
        out.append(sweep(path, lambda t: 0.063 if t < 0.55 else 0.063 - 0.086 * (t - 0.55), LIGHT, 6))
    out.append(sweep([at(R * 0.6, 360 * i / 16, -0.05) for i in range(16)], 0.035, LIGHT, 4, closed=True))
    return out + patch()


def patch():
    """Tấm vá trong một múi, nổi 0,015, viền tối, bốn đinh."""
    r0, r1, a0, a1 = 0.5, 0.82, 276, 309
    lerp = lambda a, b, t: a + (b - a) * t
    v = [at(lerp(r0, r1, i / 4), lerp(a0, a1, j / 4), 0.035) for i in range(5) for j in range(5)]
    f = [(i * 5 + j, (i + 1) * 5 + j, (i + 1) * 5 + j + 1, i * 5 + j + 1) for i in range(4) for j in range(4)]
    o = [mesh(v, f, PATCH, angle=60, shade=(1, 1))]
    edge = [at(r0, lerp(a0, a1, j / 4), 0.033) for j in range(4)] + [at(lerp(r0, r1, i / 4), a1, 0.033) for i in range(4)]
    edge += [at(r1, lerp(a1, a0, j / 4), 0.033) for j in range(4)] + [at(lerp(r1, r0, i / 4), a0, 0.033) for i in range(4)]
    o.append(sweep(edge, 0.017, NAVY, 4, closed=True))
    o += [along(at(r, a, 0.025), at(r, a, 0.065), 0.032, STEEL, 6, 0.012) for r in (r0 + 0.055, r1 - 0.055) for a in (a0 + 6, a1 - 6)]
    return o


def along(a, b, r, color, n=12, soft=0.02):
    """Trụ tròn từ a tới b, mép bo."""
    a, b = Vector(a), Vector(b)
    h = (b - a).length
    o = lathe([(r - soft, 0), (r, soft), (r, h - soft), (r - soft, h)] if soft else [(r, 0), (r, h)], n, color, bottom=True, angle=50, shade=(1, 1))
    o.matrix_basis = Matrix.Translation(a) @ Vector((0, 0, 1)).rotation_difference(b - a).to_matrix().to_4x4()
    return o


def stand():
    o = [lathe([(0.72, 0), (0.75, 0.05), (0.75, 0.2), (0.69, 0.28)], 24, NAVY, bottom=True, angle=50),
         lathe([(0.6, 0.27), (0.61, 0.31), (0.61, 0.36), (0.57, 0.38)], 24, ORANGE, angle=50),
         lathe([(0.55, 0.37), (0.55, 0.54), (0.48, 0.58)], 24, NAVY, angle=50)]
    # mâm xoay răng to
    o.append(lathe([(0.34, 0.57), (0.34, 0.69), (0.31, 0.72)], 32, LIGHT, bumps=lambda i, j: 1.0 if i % 4 < 2 else 0.84, angle=30))
    o.append(lathe([(0.31, 0.71), (0.27, 0.8), (0.23, 1.36 + LIFT), (0.28, 1.46 + LIFT)], 24, CREAM, angle=40))
    o.append(lathe([(0.272, 0.92), (0.268, 1.0)], 24, ORANGE, angle=40))
    # mặt bích giữa cột, sáu ốc
    o.append(lathe([(0.34, 1.47), (0.36, 1.5), (0.36, 1.57), (0.34, 1.6)], 24, NAVY, bottom=True, angle=40))
    for i in range(6):
        a = math.tau * (i + 0.5) / 6
        o.append(lathe([(0.048, 1.59), (0.048, 1.64), (0.03, 1.66)], 6, LIGHT, at=(0.3 * math.cos(a), 0.3 * math.sin(a), 0), angle=30))
    # cáp đỏ: cổ nối hai đầu, đi sát cột, kẹp vào mặt bích rồi cắm vào trụ, dưới chỗ quay
    path = [(0.18, 0.33, 1.2), (0.27, 0.31, 1.22), (0.31, 0.26, 1.34), (0.33, 0.235, 1.535), (0.3, 0.214, 1.63), (0.18, 0.128, 1.66)]
    o.append(pipe(path, 0.058, RED, 6, 2))
    o += [along((0.17, 0.33, 1.2), (0.25, 0.318, 1.215), 0.085, NAVY, 10, 0), along((0.19, 0.135, 1.655), (0.265, 0.189, 1.65), 0.075, NAVY, 10, 0)]
    clip = box((0.14, 0.18, 0.07), (0, 0, 0), LIGHT)
    clip.matrix_basis = Matrix.Translation((0.335, 0.238, 1.535)) @ Matrix.Rotation(math.atan2(0.238, 0.335), 4, 'Z')
    o.append(clip)
    # bốn tai bu lông tròn, thấp
    for i in range(4):
        a = math.tau * (i + 0.5) / 4
        x, y = 0.735 * math.cos(a), 0.735 * math.sin(a)
        o += [lathe([(0.115, 0.0), (0.115, 0.07), (0.085, 0.115)], 10, NAVY, at=(x, y, 0), angle=50),
              lathe([(0.05, 0.11), (0.045, 0.14), (0.02, 0.155)], 6, LIGHT, at=(x * 1.02, y * 1.02, 0), angle=50)]
    # băng quấn xanh ngọc ngay dưới mặt bích, có đuôi băng thò ra
    o.append(lathe([(0.232, 1.33), (0.252, 1.34), (0.25, 1.46), (0.23, 1.47)], 24, TEAL, angle=50))
    tail = box((0.035, 0.11, 0.09), (0, 0, 0), tint(TEAL, 0.85), rot=(0.35, 0, 0))
    tail.matrix_basis = Matrix.Rotation(math.radians(200), 4, 'Z') @ Matrix.Translation((0.258, 0.04, 1.36))
    o.append(tail)
    return o + number()


def yoke():
    """Càng chữ U, hai ổ trục, trục ngang, mô tơ, moay ơ nối chảo."""
    z = PIVOT.z
    y = PIVOT.y
    o = [sweep([(-0.38, y, z), (-0.38, y, 1.6 + LIFT), (-0.34, y, 1.5 + LIFT), (-0.24, y, 1.45 + LIFT), (0.24, y, 1.45 + LIFT), (0.34, y, 1.5 + LIFT), (0.38, y, 1.6 + LIFT), (0.38, y, z)], 0.08, ORANGE, 8)]
    for s in (-1, 1):
        o += [along((s * 0.29, y, z), (s * 0.47, y, z), 0.14, ORANGE, 12), along((s * 0.46, y, z), (s * 0.5, y, z), 0.07, LIGHT, 10, 0)]
    o.append(along((-0.32, y, z), (0.32, y, z), 0.055, STEEL, 12))
    o += [along((0.49, y, z), (0.7, y, z), 0.11, TEAL, 10), along((0.68, y, z), (0.75, y, z), 0.075, NAVY, 10, 0)]
    o += [along(PIVOT - D * 0.09, PIVOT + D * 0.21, 0.13, LIGHT, 10), along(PIVOT + D * 0.12, PIVOT + D * 0.21, 0.27, NAVY, 16)]
    return o


def number():
    """Số 03 màu kem trên hông tầng trên."""
    o = []
    zero = [(0.045 * math.cos(math.tau * i / 8), 0.064 * math.sin(math.tau * i / 8)) for i in range(9)]
    three = [(-0.045, 0.064), (0.02, 0.064), (0.045, 0.036), (0.012, 0.0), (-0.015, 0.0), (0.012, 0.0), (0.045, -0.036), (0.02, -0.064), (-0.045, -0.064)]
    for dx, stroke in ((-0.065, zero), (0.065, three)):
        pts = []
        for u, z in stroke:
            a = math.radians(170) + (dx + u) / 0.56
            pts.append((0.558 * math.cos(a), 0.558 * math.sin(a), 0.462 + z))
        o.append(sweep(pts, 0.017, CREAM, 4))
    return o


def feed():
    tip = VERTEX + D * 0.79
    o = [sweep([at(R, deg, 0.03), tip + D * 0.02], 0.031, STEEL, 6) for deg in (90, 210, 330)]
    o += [along(at(R, deg, -0.046), at(R, deg, 0.059), 0.052, NAVY, 8, 0) for deg in (90, 210, 330)]
    o.append(along(VERTEX, VERTEX + D * 0.16, 0.08, LIGHT, 16))
    cone = lathe([(0.06, 0), (0.14, 0.17), (0.12, 0.2)], 16, RED, bottom=True, angle=40)
    cone.matrix_basis = Matrix.Translation(tip - D * 0.1) @ Matrix.Rotation(math.radians(90 - TILT), 4, 'X')
    return o + [cone]


def machine():
    o = [rbox((0.36, 0.22, 0.42), (0, 0.33, 1.14), CREAM, 0.05, 2)]
    face = on(turned([(0.105, 0), (0.105, 0.015), (0.09, 0.03), (0.078, 0.012)], NAVY, 24, top=False), (0, 0, 0.065))
    face.append(turned([(0.085, 0), (0.085, 0.012)], SCREEN, 24, z=0.065))
    face += [torus(0.048, 0.008, TEAL, 16, 4, z=0.065, y=-0.012), dash(0, 0.065, 0.055, 0.11, 0.016, 0x9ff5d8, -0.012, 0.006)]
    for x in (-0.085, 0.085):
        face += button(x, -0.11, 0.05, NAVY if x < 0 else ORANGE)
    # mặt cười vẽ tay trên hông hộp, nền xanh cho nổi
    smile = [plate(0.17, 0.19, 0.008, NAVY, 0.03, 0, k=2)]
    ring = [(0.064 * math.cos(math.tau * i / 10 + 0.4), 0.068 * math.sin(math.tau * i / 10 + 0.4) * (1.06 if i < 4 else 1)) for i in range(12)]
    smile += [ink(ring, 0.014, CREAM, -0.008), ink([(-0.022, 0.012), (-0.02, 0.032)], 0.016, CREAM, -0.008), ink([(0.022, 0.014), (0.025, 0.034)], 0.016, CREAM, -0.008),
              ink([(-0.034, -0.012), (-0.014, -0.033), (0.012, -0.034), (0.036, -0.008)], 0.014, CREAM, -0.008)]
    return o + on(face, (0, 0.44, 1.14), 'back') + on(smile, (-0.18, 0.33, 1.15), 'left', roll=8)


def build():
    base, head = flat(stand(), machine()), flat(yoke(), dish(), feed())
    finish(base + head, ground=True)
    lamp = lambda p: lathe([(0.001, -0.06), (0.042, -0.042), (0.06, 0), (0.042, 0.042), (0.001, 0.06)], 16, 0xffffff, at=p, top=False, shade=(1, 1), angle=80)
    return {'radar': base, 'radarGlow': [lamp((0, 0.33, 1.39))], 'radarDish': head, 'radarDishGlow': [lamp(VERTEX + D * 0.94)]}
