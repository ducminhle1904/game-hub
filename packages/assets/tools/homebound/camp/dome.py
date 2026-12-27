"""Nhà vòm bơm hơi, chỗ ở chung của cả đội. Mẫu thật: nhà bơm hơi Mars Dune Alpha, lều trạm Nam Cực.

Gốc ở tâm đáy, cửa quay ra -Y; người chơi nhìn từ sau vai, cách cửa 5 tới 6 m. Mét.
| Khối lớn | cỡ                  | chạm vào            | màu               |
| sàn tròn | r 3,5, mặt z 0,35   | sáu chân thấp       | thép, mép cam     |
| thân vải | r 3,3, đỉnh z 4,2   | sàn                 | kem, hai múi cam  |
| sườn     | tám ống r 0,09      | sàn, thân           | xanh đậm          |
| cửa      | 1,7 × 2,2, hai bậc  | thân, sàn           | cam, xanh         |
| mái hiên | 1,9 × 0,85          | thân, hai cột       | cam sọc kem       |
| cửa sổ   | bốn, r 0,42, z 2,0  | thân                | vành xanh         |
| nóc      | tới z 4,6           | thân                | thép, đỏ          |
| máy lạnh | 0,46 × 1,0 × 0,9    | sàn, ống gân vào vách | xám sáng, cam   |
Đỉnh thân hạ còn z 3,85 để tháp gió và cờ nhô lên. Dấu người dùng: miếng vá vải trên múi cam, dây phơi hai chiếc tất, chậu cây cạnh bậc.
"""
from _kit import *

ORANGE, CREAM, NAVY, RED, YELLOW, TEAL = 0xe8833a, 0xefe2c4, 0x2b457a, 0xd9503f, 0xf2c14e, 0x4fc3c0
BLUE, METAL, PALE, CLAY, LEAF = 0x3f7fd0, 0x7c869c, 0xb9c4d6, 0xc4673f, 0x63b84a
R, DECK, DZ, TOP = 3.3, 3.5, 0.35, 3.85
N, A0 = 32, -67.5  # cạnh quanh thân; sườn đầu tiên (độ)
RINGS = [(R * math.cos(math.radians(t)) ** 0.7, DZ + (TOP - DZ) * math.sin(math.radians(t))) for t in (0, 8, 17, 26, 35, 45, 55, 66, 77, 85)]


def bulge(i):
    return 1 + 0.055 * math.sin(math.pi * (i % 4) / 4)


def radius(z):
    for (r0, z0), (r1, z1) in zip(RINGS, RINGS[1:]):
        if z <= z1:
            return r0 + (r1 - r0) * max(z - z0, 0) / (z1 - z0)
    return RINGS[-1][0]


def surf(a, z, lift=0.0):
    """Điểm trên mặt vải ở góc a (độ), độ cao z: khớp đúng lưới của thân."""
    u = (a - A0) / (360 / N)
    i = math.floor(u)
    p, q = [Vector((math.cos(math.radians(A0 + j * 360 / N)), math.sin(math.radians(A0 + j * 360 / N)), 0)) * radius(z) * bulge(j) for j in (i, i + 1)]
    v = p.lerp(q, u - i)
    return v + v.normalized() * lift + Vector((0, 0, z))


def spin(parts, a):
    """Đem nhóm dựng ở mặt trước (-Y) tới góc a (độ)."""
    for o in flat(parts):
        o.matrix_basis = Matrix.Rotation(math.radians(a + 90), 4, 'Z') @ o.matrix_basis
    return flat(parts)


def polar(a, r, z):
    return Vector((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), z))


def base():
    o = [lathe([(DECK - 0.16, 0.17), (DECK - 0.02, 0.2), (DECK, 0.3), (DECK - 0.06, DZ)], N, METAL, bottom=True, shade=(1, 1.1)),
         sweep([polar(i * 360 / 24, DECK, 0.27) for i in range(24)], 0.075, ORANGE, 6, closed=True)]
    for i in range(6):
        a = 30 + i * 60
        o += [sweep([polar(a, 3.0, 0.03), polar(a, 2.95, 0.2)], 0.11, NAVY, 6), lathe([(0.24, 0), (0.17, 0.08)], 8, METAL, tuple(polar(a, 3.0, 0)), bottom=True)]
    return o


def shell():
    def color(_, c):
        a = math.degrees(math.atan2(c.y, c.x))
        return ORANGE if min(abs(a + 135), abs(a - 45)) < 22.5 else CREAM

    body = lathe(RINGS, N, color, phase=A0 / (360 / N), bumps=lambda i, j: bulge(i), angle=38, shade=(0.88, 1.08))
    body.location.z = 0
    zs = [z for _, z in RINGS]
    o = [body] + [sweep([surf(A0 + 45 * k, z, 0.035) for z in zs[:2] + zs[3:]], 0.09, NAVY, 5, cap=False) for k in range(8)]
    return o


def door():
    half, spring, f = 0.85, 1.7, -3.42
    arch = lambda r, k=8: [(r * math.cos(math.pi * i / k), spring + r * math.sin(math.pi * i / k)) for i in range(k + 1)]
    out = [(half, DZ - 0.02)] + arch(half) + [(-half, DZ - 0.02)]
    o = [extrude(out, -2.45 - f, ORANGE, -2.45),
         sweep([(x, f, z) for x, z in [(half, DZ)] + arch(half) + [(-half, DZ)]], 0.11, NAVY, 6)]
    glow = []
    for s in (-1, 1):
        inner = arch(0.66, 8)[:5]
        leaf = [(0.012, DZ), (0.66, DZ)] + inner[:-1] + [(0.012, spring + 0.66)]
        o.append(extrude([(s * x, z) for x, z in (leaf if s > 0 else leaf[::-1])], 0.07, BLUE, f + 0.02))
        o += on([frame(0.4, 0.56, 0.07, 0.06, CREAM, 0.19, 3)], (s * 0.33, f - 0.035, 1.68))
        glow.append(plate(0.3, 0.46, 0.02, 0xffffff, 0.14, 0, x=s * 0.33, z=1.68, y=f - 0.045, k=3, shade=(1, 1)))
        o.append(sweep([(s * 0.11, f - 0.03, 1.0), (s * 0.11, f - 0.12, 1.06), (s * 0.11, f - 0.12, 1.28), (s * 0.11, f - 0.03, 1.34)], 0.035, YELLOW, 5))
        o.append(plate(0.52, 0.24, 0.02, NAVY, 0.05, 0.005, x=s * 0.34, z=0.66, y=f - 0.035, k=2))
    # đèn trên cửa
    o += on(turned([(0.17, -0.02), (0.17, 0.05), (0.13, 0.08)], METAL, 12), (0, f - 0.01, 2.45))
    glow += on(turned([(0.11, 0.075), (0.09, 0.13), (0.04, 0.16), (0.001, 0.17)], 0xffffff, 12, shade=(1, 1)), (0, f - 0.04, 2.45))
    # nẹp giữa che kín khe hai cánh xuống tận ngưỡng
    o.append(rbox((0.06, 0.04, spring + 0.66 - DZ), (0, f - 0.055, (spring + 0.66 + DZ) / 2), NAVY, 0))
    o.append(rbox((1.4, 0.16, 0.05), (0, f - 0.04, DZ), METAL, 0))
    # hai bậc đặc, liền vành sàn, mép vàng
    for top, front in ((0.24, -3.73), (0.12, -3.94)):
        o.append(rbox((1.64, -3.3 - front, top), (0, (front - 3.3) / 2, top / 2), METAL, 0.0))
        o.append(rbox((1.66, 0.09, 0.05), (0, front + 0.035, top - 0.016), YELLOW, 0.0))
    return o, glow


def awning():
    o = []
    for i in range(5):
        o.append(strap([(-2.7, 3.08), (-3.2, 2.95), (-3.7, 2.78), (-3.73, 2.6)], 0.38, ORANGE if i % 2 == 0 else CREAM, (i - 2) * 0.38, 0.045))
    for s in (-1, 1):
        o += [sweep([(s * 1.2, -3.23, DZ - 0.05), (s * 0.95, -3.69, 2.76)], 0.068, METAL, 6), disc_up(0.15, 0.07, NAVY, (s * 1.2, -3.23, DZ)), disc(0.09, 0.05, NAVY, 8, s * 0.95, 2.76, -3.68)]
    o.append(sweep([(-0.96, -3.69, 2.77), (0.96, -3.69, 2.77)], 0.045, NAVY, 6))
    return o


def rails():
    """Tay vịn dọc hai bên bậc: một chân cắm đất, một chân cắm sàn; đoạn cầm trên cùng màu vàng."""
    o = []
    for s in (-1, 1):
        x = s * 0.92
        path = lambda pts: [(x, y, z) for y, z in pts]
        o.append(sweep(path(((-3.86, 0), (-3.86, 0.72), (-3.82, 0.8))), 0.044, METAL, 6))
        o.append(sweep(path(((-3.82, 0.8), (-3.73, 0.86), (-3.46, 1.07), (-3.39, 1.08))), 0.047, YELLOW, 6))
        o.append(sweep(path(((-3.39, 1.08), (-3.34, 1.0), (-3.34, DZ - 0.03))), 0.044, METAL, 6))
        o += [disc_up(0.1, 0.045, NAVY, (x, -3.86, 0)), disc_up(0.1, 0.045, NAVY, (x, -3.34, DZ - 0.01))]
    return o


def disc_up(r, h, color, at):
    return lathe([(r, 0), (r * 0.82, h)], 8, color, at)


def windows():
    o, glow = [], []
    z = 2.0
    for a in (-135, -45, 45, 135):
        at = (0, -(surf(a, z).xy.length + 0.02), z)
        ring = turned([(0.54, -0.2), (0.54, 0.08), (0.49, 0.14), (0.42, 0.11), (0.42, -0.02)], BLUE, 18, top=False)
        hood = sweep([(0.59 * math.cos(math.radians(d)), -0.14, 0.59 * math.sin(math.radians(d))) for d in range(5, 176, 34)], 0.075, NAVY, 5)
        bars = [rbox((0.94, 0.03, 0.05), (0, -0.075, 0), NAVY, 0), rbox((0.05, 0.03, 0.94), (0, -0.077, 0), NAVY, 0)]
        o += spin(on([ring, hood, bars], at, tilt=17), a)
        glow += spin(on(disc(0.43, 0.065, 0xffffff, 16, shade=(1, 1)), at, tilt=17), a)
    return o, glow


def roof():
    """Tháp thông gió có mũ, cờ hải âu cắm trên mũ."""
    z = RINGS[-1][1]
    o = [lathe([(0.52, z - 0.14), (0.44, z + 0.04), (0.27, z + 0.08), (0.25, 4.15)], 14, METAL),
         lathe([(0.2, 4.1), (0.52, 4.14), (0.48, 4.21), (0.2, 4.31), (0.05, 4.33)], 16, ORANGE, bottom=True, angle=40),
         sweep([(0.1, 0, 4.26), (0.1, 0, 4.58)], 0.035, METAL, 7), disc(0.05, 0.06, YELLOW, 10, 0.1, 4.55, 0.03)]
    o.append(extrude([(0.11, 4.25), (1.0, 4.3), (0.82, 4.42), (1.0, 4.56), (0.11, 4.56)], 0.024, RED, 0.012))
    o += emblem(0.46, CREAM, 0.46, 4.39, -0.012, 0.014)
    return o


def cooler():
    x, z = 3.68, DZ + 0.47
    o = [rbox((0.46, 1.0, 0.9), (x, 0, z), PALE, 0.09, 1), rbox((0.54, 1.04, DZ + 0.04), (x, 0, (DZ + 0.04) / 2), NAVY, 0.07, 1)]  # bệ đặc
    o.append(rbox((0.5, 0.09, 0.95), (x, 0.42, z), NAVY, 0))  # đai giữ
    blades = []
    for i in range(4):
        blade = extrude([(0.02, -0.02), (0.22, -0.11), (0.27, 0.03), (0.08, 0.08)], 0.02, YELLOW, -0.01)
        blades += on(blade, roll=90 * i + 20)
    fan = [disc(0.34, 0.012, DARK, 18), blades, turned([(0.08, 0.02), (0.08, 0.06), (0.04, 0.08)], ORANGE, 12), torus(0.35, 0.045, ORANGE, 18, 5, y=-0.03), torus(0.19, 0.016, NAVY, 12, 4, y=-0.085),
           [dash(-0.35, 0, 0.35, 0, 0.032, NAVY, -0.072, 0.02), dash(0, -0.35, 0, 0.35, 0.032, NAVY, -0.075, 0.02)]]
    o += on(fan, (x + 0.23, -0.02, z - 0.01), 'right')
    turn = Matrix.Rotation(math.radians(-22), 4, 'Z')
    for part in flat(o):  # xoay chếch ra trước cho thấy mặt quạt
        part.matrix_basis = turn @ part.matrix_basis
    # ống gân cong đều từ nóc hộp vào vách, có mặt bích
    a = turn @ Vector((x, 0.2, z + 0.42))
    angle = math.degrees(math.atan2(a.y, a.x))
    d = surf(angle, 2.05)
    n = Vector((d.x, d.y, 0)).normalized() * 0.94 + Vector((0, 0, 0.34))
    p1, p2 = a + Vector((0, 0, 0.75)), d + n * 0.6
    path = [a.lerp(p1, t).lerp(p1.lerp(p2, t), t).lerp(p1.lerp(p2, t).lerp(p2.lerp(d, t), t), t) for t in (i / 16 for i in range(17))]
    o.append(sweep(path, lambda t: 0.145 if round(t * 16) % 2 else 0.122, ORANGE, 6, angle=50))
    o.append(sweep([d - n * 0.08, d + n * 0.15], 0.29, NAVY, 10, angle=40))
    o.append(clamp((a.x, a.y, a.z + 0.06), 0.135, NAVY, 'z', 0.09, 10))
    return flat(o)


def patch():
    """Miếng vá chiếu từng đỉnh lên mặt vòm: cột và hàng trùng các đường gãy của thân nên nổi đều 0,02."""
    z0, z1 = 2.56, 3.34
    zs = sorted([z0 + (z1 - z0) * j / 4 for j in range(5)] + [z for _, z in RINGS if z0 < z < z1])
    cols = [(-144.0, -146.0), (-140.6, -140.6), (-135.0, -135.0), (-129.4, -129.4), (-125.0, -123.8)]  # (mép dưới, mép trên): cắt tay nên hai bên xiên

    def ang(i, z):
        v = (z - z0) / (z1 - z0)
        return cols[i][0] + (cols[i][1] - cols[i][0]) * v

    w = len(cols)
    f = [(j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i) for j in range(len(zs) - 1) for i in range(w - 1)]
    o = [mesh([surf(ang(i, z), z, 0.02) for z in zs for i in range(w)], f, CREAM, angle=40, shade=(1, 1.05))]
    edge = [(i, z0) for i in range(w)] + [(w - 1, z) for z in zs[1:]] + [(i, z1) for i in range(w - 2, -1, -1)] + [(0, z) for z in zs[-2:0:-1]]
    o.append(sweep([surf(ang(i, z), z, 0.022) for i, z in edge], 0.025, NAVY, 4, closed=True))
    for i, z in [(i, z) for i in (1, 3) for z in (z0, z1)]:
        o.append(sweep([surf(ang(i, z), z + d, 0.03) for d in (-0.085, 0.085)], 0.026, NAVY, 4))
    for i, z in [(i, z) for i in (0, w - 1) for z in (2.75, 3.1)]:
        o.append(sweep([surf(ang(i, z) + d, z, 0.03) for d in (-1.6, 1.6)], 0.026, NAVY, 4))
    return o


def stuff():
    """Cụm đồ thấp sát vách giữa cửa và máy lạnh: thùng gỗ, can nước, xẻng tựa vách."""
    wood, dark = 0xb87a45, 0x8a5230
    crate = [rbox((0.5, 0.42, 0.46), (0, 0, 0.23), wood, 0)] + [rbox((0.54, 0.46, 0.07), (0, 0, z), dark, 0) for z in (0.06, 0.41)]
    o = spin(on(crate, (0, -3.75, 0)), -55)
    can = [rbox((0.36, 0.22, 0.46), (0, 0, 0.23), BLUE, 0.06, 1), pipe([(-0.11, 0, 0.44), (-0.09, 0, 0.56), (0.06, 0, 0.56), (0.08, 0, 0.44)], 0.028, BLUE, 4, 2),
           sweep([(0.12, 0, 0.44), (0.13, 0, 0.54)], 0.045, YELLOW, 6)]
    o += spin(on(can, (0, -3.66, 0)), -44)
    a = -64.0
    low, high = polar(a, 3.92, 0.3), surf(a, 1.45, 0.03)
    d = (high - low).normalized()
    side = d.cross(polar(a, 1, 0)).normalized()
    o += [sweep([low, high], 0.033, wood, 5), sweep([high - side * 0.11, high + side * 0.11], 0.033, dark, 6)]
    v = []
    for p, k in ((low - d * 0.31, 0.11), (low - d * 0.2, 0.15), (low + d * 0.03, 0.13)):
        t = polar(a, 0.022, 0)
        v += [p - side * k - t, p + side * k - t, p + side * k + t, p - side * k + t]
    f = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(2) for j in range(4)]
    o.append(mesh(v, f + [(3, 2, 1, 0), (8, 9, 10, 11)], PALE, angle=40))
    return o


def laundry():
    x, ys = -3.82, (-1.55, 0.25)
    o = []
    for y in ys:
        o += [sweep([(x, y, 0), (x, y, 1.72)], 0.045, METAL, 6), disc(0.07, 0.05, ORANGE, 8, x, 1.72, y + 0.025),
              sweep([(x, y, 0.27), (-math.sqrt(DECK ** 2 - y * y), y, 0.27)], 0.04, METAL, 5)]
    line = [(x, ys[0], 1.66), (x, -0.65, 1.55), (x, ys[1], 1.66)]
    o.append(pipe(line, 0.018, CREAM, 4, 3))
    # tất: cổ ở trên, bàn chân chĩa sang một bên
    shape = [[(-0.13, 0), (0.13, 0), (0.13, -0.36), (-0.13, -0.36)], [(-0.13, -0.36), (0.13, -0.36), (0.13, -0.6), (-0.04, -0.6)], [(-0.3, -0.42), (-0.13, -0.36), (-0.04, -0.6), (-0.3, -0.62), (-0.36, -0.52)]]
    for y, color, roll in ((-1.05, RED, 6), (-0.32, BLUE, -8)):
        sock = [extrude(p[::-1], 0.06, color, 0.03) for p in shape] + [plate(0.3, 0.1, 0.08, CREAM, 0.03, 0, z=-0.03, y=0.04, k=2), plate(0.27, 0.07, 0.07, CREAM, 0.02, 0, z=-0.2, y=0.035, k=2),
                                                                      rbox((0.07, 0.09, 0.14), (0, 0, 0.04), YELLOW, 0)]
        o += on(sock, (x, y, 1.57), 'left', roll)
    return o


def pot():
    at = Vector((-1.55, -3.33, 0))
    o = [lathe([(0.17, 0), (0.25, 0.36), (0.29, 0.37), (0.29, 0.45), (0.22, 0.45)], 10, CLAY, tuple(at), bottom=True, angle=40),
         lathe([(0.23, 0.42), (0.1, 0.47)], 10, 0x6b4a34, tuple(at))]
    rnd = random.Random(5)
    for i in range(6):
        a = math.tau * i / 6 + rnd.random() * 0.4
        tip = at + Vector((math.cos(a) * 0.24, math.sin(a) * 0.24, 0.72 + rnd.random() * 0.3))
        stem = at + Vector((0, 0, 0.42))
        o.append(sweep(curve([stem, stem.lerp(tip, 0.55) + Vector((0, 0, 0.14)), tip], 3), lambda t: 0.018 + 0.085 * math.sin(math.pi * t) ** 2, LEAF if i % 2 else 0x8fd255, 5))
    return o


def dome():
    d, dg = door()
    w, wg = windows()
    o = flat(base(), shell(), d, awning(), rails(), w, roof(), cooler(), patch(), laundry(), pot(), stuff())
    return {'dome': finish(o, reach=0.4, dark=0.55, ground=True), 'domeGlow': flat(dg, wg)}


def build():
    return dome()
