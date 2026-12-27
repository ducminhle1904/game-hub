"""Kho đồ của trại: ba thùng dã chiến chồng nhau, bình nước và túi ngủ. Mẫu thật: thùng Pelican, thùng nhôm Zarges, can nước.

Gốc ở tâm đáy, z = 0 là mặt đất, người chơi nhìn từ trước và sau vai, cách 3,5 tới 5 m. Mét.
| Khối lớn      | rộng × sâu × cao       | chạm vào                    | màu            |
| thùng trái    | 0,95 × 0,76 × 0,62     | đất, thùng phải qua quai    | cam            |
| thùng phải    | 0,90 × 0,74 × 0,60     | đất, xoay 6 độ              | xanh, số 02 kem|
| thùng trên    | 0,82 × 0,66 × 0,45     | nóc thùng trái, xoay 8 độ   | kem, mở nắp    |
| nắp dựng      | 0,82 × 0,09 × 0,66     | mép sau thùng trên, ngả 24  | kem, mút sẫm   |
| bình nước     | r 0,19, cao 0,48       | nóc thùng phải              | xám sáng, cam  |
| túi ngủ cuộn  | r 0,12, dài 0,44 (sâu) | mép phải nóc thùng phải     | ngọc, đai da   |
Đồ trong mút: tinh thể ngọc, cục quặng cam, ống bản đồ. Dấu người dùng: băng keo vẽ ba món trong nắp, thẻ số 01 ở quai trái.
"""
from _kit import *

ORANGE, CREAM, BLUE, TEAL = 0xe8833a, 0xefe2c4, 0x2f74c8, 0x3fc8c0
METAL, RUBBER, FOAM, JUG, LEATHER = 0x8e98ad, 0x4a5268, 0x3b3552, 0xc9d3e0, 0x9c5a34
LINING = 0x746a96
LW, LD, LH = 0.95, 0.76, 0.62
RW, RD, RH = 0.90, 0.74, 0.60
TW, TD, TH = 0.82, 0.66, 0.45
LX, RX = -0.49, 0.51
TX, TY = -0.45, -0.02
TILT = 24


def turn(parts, deg, x, y):
    """Xoay cả nhóm quanh trục đứng đi qua (x, y)."""
    parts = flat(parts)
    m = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(deg), 4, 'Z') @ Matrix.Translation((-x, -y, 0))
    for o in parts:
        o.matrix_basis = m @ o.matrix_basis
    return parts


def band(w, d, z, h, color, x, y, r=0.1):
    """Đai ngang ôm quanh thân thùng, đáy ở z."""
    return on(extrude(rrect(w, d, r, 3), h, color, bevel=0.006), (x, y, z), 'top')


def upright(profile, color, at, n=24, **kw):
    """Khối tiện đứng, đáy ở at."""
    return on(turned(profile, color, n, **kw), at, 'top')


def shell(w, d, h, x, color, seam):
    """Thùng đóng: thân, đường ghép nắp, đệm góc cao su, hai khoá bấm, bản lề sau."""
    o = [rbox((w, d, h), (x, 0, h / 2), color, 0.1, 2), band(w + 0.018, d + 0.018, seam, 0.03, tint(color, 0.62), x, 0)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            o.append(rbox((0.17, 0.17, 0.13), (x + sx * (w / 2 - 0.072), sy * (d / 2 - 0.072), 0.065), RUBBER, 0.055, 1))
        o += on(latch(0.11, 0.15, color=0xc3ccdb, base=RUBBER), (x + sx * 0.27, -d / 2 - 0.006, seam + 0.01))
        o += on(hinge(0.14, 0.02, color=METAL), (x + sx * 0.27, d / 2 - 0.004, seam + 0.015), 'back')
    return o


def left():
    o = shell(LW, LD, LH, LX, ORANGE, 0.45)
    for s in (-1, 1):
        o.append(rbox((0.085, 0.05, 0.34), (LX + s * 0.27, -LD / 2 - 0.004, 0.22), tint(ORANGE, 1.1), 0.022, 1))
        # quai gập áp vào hông
        x = LX + s * (LW / 2)
        o += [pipe([(x - s * 0.01, -0.15, 0.37), (x + s * 0.035, -0.15, 0.35), (x + s * 0.04, -0.12, 0.29), (x + s * 0.04, 0.12, 0.29), (x + s * 0.035, 0.15, 0.35), (x - s * 0.01, 0.15, 0.37)], 0.022, RUBBER, 6, 2)]
    # thẻ treo ở quai trái, dây vòng qua góc thùng ra mặt trước
    x = LX - LW / 2
    o.append(pipe([(x - 0.038, -0.11, 0.29), (x - 0.03, -0.3, 0.36), (x + 0.015, -0.405, 0.34), (x + 0.085, -0.41, 0.275)], 0.009, LEATHER, 6, 3))
    o += on([plate(0.14, 0.18, 0.018, CREAM, 0.03, 0.005, k=2), disc(0.016, 0.006, LEATHER, 8, 0, 0.055, -0.0175), number(-0.0175, ONE, BLUE, 0.34, 0.046, 0.002, -0.015)], (x + 0.09, -0.4, 0.2), roll=-9)
    return o


TWO = [(0.045, 0.045), (0.06, 0.085), (0.11, 0.102), (0.16, 0.085), (0.172, 0.045), (0.155, 0.01), (0.05, -0.098), (0.182, -0.098)]
ONE = [(0.065, 0.05), (0.125, 0.1), (0.125, -0.098)]


def number(y, digit=TWO, color=CREAM, k=1.0, t=0.042, d=0.008, z=0.0):
    """Số sơn 0x: số 0 và chữ số `digit`, k: cỡ so với số trên thùng."""
    ring = [(-0.11 + 0.07 * math.cos(math.tau * i / 14), 0.1 * math.sin(math.tau * i / 14)) for i in range(16)]
    return [ink([(u * k, z + v * k) for u, v in path], t * k if k == 1 else t * k * 1.1, color, y, d) for path in (ring, digit)]


def icons(y):
    """Ba hình trên băng keo, đúng thứ đang đựng trong thùng: tinh thể, cục quặng, ống."""
    crystal = [(0, -0.062), (0.036, -0.03), (0.036, 0.026), (0, 0.066), (-0.036, 0.026), (-0.036, -0.03)]
    ore = [(-0.062, -0.045), (0.045, -0.052), (0.068, -0.005), (0.032, 0.046), (-0.02, 0.054), (-0.064, 0.012)]
    c, n = math.cos(math.radians(-32)), math.sin(math.radians(-32))
    tube = [[(u * c - v * n, u * n + v * c) for u, v in ((-w, z - h), (w, z - h), (w, z + h), (-w, z + h))] for w, z, h in ((0.025, 0, 0.068), (0.04, -0.008, 0.01), (0.04, 0.052, 0.01))]
    shapes = [(crystal, -0.15), (ore, 0)] + [(q, 0.15) for q in tube]
    # mỗi mảnh ống nhô thêm một chút để mặt trước không trùng nhau
    return [extrude([(1.25 * (x + u), 1.25 * v) for u, v in q], 0.003 + 0.0022 * max(i - 2, 0), BLUE, y) for i, (q, x) in enumerate(shapes)]


def right():
    o = shell(RW, RD, RH, RX, BLUE, 0.43)
    o += on(number(0), (RX, -RD / 2 + 0.001, 0.225))
    return turn(o, 6, RX, 0)


def top():
    z0, z1 = LH - 0.004, LH + TH - 0.07
    o = [rbox((TW, TD, z1 - z0), (TX, TY, (z0 + z1) / 2), CREAM, 0.075, 2), band(TW + 0.016, TD + 0.016, z0 + 0.22, 0.03, METAL, TX, TY, 0.08)]
    o += on(frame(TW, TD, 0.07, 0.072, CREAM, 0.075, 3), (TX, TY, z1 - 0.004), 'top')
    o += on(plate(TW - 0.12, TD - 0.12, 0.03, FOAM, 0.04, 0.008), (TX, TY, z1 - 0.006), 'top')
    for s in (-1, 1):
        o += on(latch(0.11, 0.15, color=0xc3ccdb, base=RUBBER), (TX + s * 0.24, TY - TD / 2 - 0.006, z0 + 0.25))
    # đồ ló ra khỏi mút
    z = z1 + 0.02
    o += upright([(0.07, 0), (0.092, 0.19), (0.001, 0.31)], TEAL, (TX - 0.19, TY - 0.08, z), 6, angle=20)
    o += upright([(0.045, 0), (0.055, 0.1), (0.001, 0.17)], tint(TEAL, 1.2), (TX - 0.08, TY - 0.14, z), 6, angle=20)
    rnd = random.Random(7)
    k = [[0.75 + 0.4 * rnd.random() for _ in range(7)] for _ in range(4)]
    o += upright([(0.085, 0), (0.12, 0.08), (0.095, 0.16), (0.03, 0.21)], ORANGE, (TX + 0.08, TY - 0.07, z), 7, bumps=lambda i, j: k[j][i], angle=20)
    a, b = Vector((TX + 0.2, TY + 0.1, z)), Vector((TX + 0.31, TY + 0.15, z + 0.3))
    o += [sweep([a, b], 0.058, JUG, 10)] + [sweep([a.lerp(b, u), a.lerp(b, u + 0.14)], 0.068, ORANGE, 10, angle=40) for u in (0.42, 0.86)]
    # nắp dựng ngả ra sau quanh mép sau
    hy, hz = TY + TD / 2 - 0.02, z1 + 0.06
    lid = [rbox((TW, 0.09, TD), (0, 0, TD / 2), CREAM, 0.04, 2), plate(TW - 0.11, TD - 0.11, 0.02, LINING, 0.05, 0.006, y=-0.04, z=TD / 2),
           tape(0.58, 0.21, 0.03, TD * 0.7, -0.06, 0xf2c14e, BLUE, 5, roll=-5, note=False),
           on(icons(-0.002), (0.03, -0.06, TD * 0.7), roll=-5)]
    m = Matrix.Translation((TX, hy, hz)) @ Matrix.Rotation(math.radians(-TILT), 4, 'X')
    for p in flat(lid):
        p.matrix_basis = m @ p.matrix_basis
    o += lid
    for s in (-1, 1):
        x = TX + s * (TW / 2 + 0.004)
        a, b = Vector((x, TY - 0.02, z1 + 0.04)), m @ Vector((s * (TW / 2 + 0.004), 0, 0.34))
        o += [sweep([a, b], 0.016, METAL, 8)] + [sweep([(p.x - 0.022, p.y, p.z), (p.x + 0.022, p.y, p.z)], 0.028, RUBBER, 10) for p in (a, b)]
    return turn(o, 8, TX, TY)


def jug():
    x, y, z, r = 0.4, 0.14, RH - 0.004, 0.19
    o = upright([(r - 0.03, 0), (r, 0.035), (r, 0.39), (r - 0.04, 0.45), (0.08, 0.48)], JUG, (x, y, z))
    o += upright([(r + 0.012, 0), (r + 0.012, 0.045)], ORANGE, (x, y, z + 0.33))
    o += upright([(0.085, 0), (0.085, 0.07), (0.065, 0.085)], ORANGE, (x, y, z + 0.475), 16)
    o += [pipe([(x + 0.1, y - 0.05, z + 0.42), (x + 0.18, y - 0.08, z + 0.5), (x + 0.235, y - 0.1, z + 0.49)], 0.028, METAL, 8, 4)]
    # hình giọt nước và vạch mức
    drop = [(0.062 * math.cos(math.radians(a)), 0.062 * math.sin(math.radians(a))) for a in range(150, 391, 20)] + [(0, 0.125)]
    o.append(extrude([(x + u, z + 0.19 + v) for u, v in drop], 0.025, BLUE, y - r + 0.016))
    marks = [dash(x - 0.03, z + 0.12 + i * 0.07, x + (0.035 if i == 1 else 0.015), z + 0.12 + i * 0.07, 0.018, RUBBER, y - r + 0.01, 0.018) for i in range(3)]
    return o + turn(marks, 36, x, y)


def bag():
    """Nằm dọc theo chiều sâu ở mép phải thùng xanh, đầu có nét xoắn quay ra trước."""
    x, y, r = 0.8, 0.14, 0.12
    z = RH + r - 0.006
    o = on(turned([(r - 0.035, 0), (r, 0.035), (r, 0.405), (r - 0.035, 0.44)], TEAL, 20), (x, y, z))
    o += [clamp((x, y - 0.22 + s * 0.12, z), (r + 0.008) / 1.28, LEATHER, 'y', 0.05, 20) for s in (-1, 1)]
    # đầu cuộn: nét xoắn
    spiral = [((0.012 + 0.065 * i / 26) * math.cos(i * 0.65), (0.012 + 0.065 * i / 26) * math.sin(i * 0.65)) for i in range(27)]
    o += on(ink(spiral, 0.016, tint(TEAL, 0.55)), (x, y - 0.439, z))
    return o


def build():
    return {'store': finish([left(), right(), top(), jug(), bag()], ground=True)}
