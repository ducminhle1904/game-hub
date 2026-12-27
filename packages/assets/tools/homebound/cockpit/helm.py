"""Bàn lái chính giữa buồng lái tàu Hải Âu. Mẫu thật: bàn điều khiển máy bay chở khách thập niên 70 (cần lái hai tay, cần ga đôi), pha bàn máy trò chơi thùng.

Gốc ở sàn, tâm bàn; người chơi nhìn từ -Y và từ trên xuống khoảng 30 độ. Mét.
| Khối lớn     | rộng × cao × sâu    | chạm vào         | màu             |
| gờ chân      | 1,26 × 0,09 × 0,64  | sàn              | xám             |
| chân         | 1,30 × 0,61 × 0,56  | gờ chân          | xanh            |
| mặt bàn      | 1,84 × 0,13 × 0,80  | chân             | kem, cản cam    |
| hộp màn hình | 1,72 × 0,29 × 0,33  | nửa sau mặt bàn  | xám sáng        |
| khối giữa    | 0,62 × 0,39         | hộp màn hình     | xám sáng        |
| ba mái bo    | giữa cao hơn hai bên | nóc hộp         | kem             |
| hai vành lái | ⌀0,34, x ±0,56, khuyết đỉnh | ống xếp trên bàn | xanh, tâm cam |
Mặt ngửa: ra đa, bản đồ sao lớn ở khối giữa, biểu đồ cột; cụm nút chỉ ở dưới màn giữa, hai bên để trống vì vành lái che. Giữa bàn: cần ga đôi, bàn phím 3 × 3.
Dấu người dùng: vịt cao su, cốc cà phê và vệt cốc, băng keo ôm mái.
Chỉ tấm trước và tấm lưng có khe gió; lưng có hai ống dây xuống sàn.
"""
from _kit import *

ORANGE, CREAM, NAVY, NAVY_L, RED, YELLOW, TEAL = 0xe8833a, 0xefe2c4, 0x2b457a, 0x34548c, 0xd9503f, 0xf2c14e, 0x4fc3c0
METAL, SHELL, RUBBER, HOLE, TAPE = 0x5a6276, 0x8e98ad, 0x363c4c, 0x14161f, 0xd8d3c4
TOP = 0.79  # mặt trên bàn
TILT = math.degrees(math.atan2(0.14, 0.29))  # mặt màn hình ngửa
FACE_AT = (0, 0.0648, TOP)  # mép dưới mặt ngửa


def prism(profile, x0, x1, color, **kw):
    """Đùn đường viền (y, z), ngược kim đồng hồ khi nhìn từ +X, dọc trục x."""
    n = len(profile)
    v = [(x, y, z) for x in (x0, x1) for y, z in profile]
    f = [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)] + [tuple(range(n, 2 * n)), tuple(reversed(range(n)))]
    return mesh(v, f, color, **kw)


# bản ít tam giác của ốc và khe gió trong kho
def screws(points, r=0.015, color=STEEL, y=0.0):
    out = []
    for i, (x, z) in enumerate(points):
        out += [turned([(r, 0), (r, r * 0.35), (r * 0.6, r * 0.7)], color, 8, x, z, y),
                dash(x - r * 0.65 * math.cos(i * 0.8), z - r * 0.65 * math.sin(i * 0.8), x + r * 0.65 * math.cos(i * 0.8), z + r * 0.65 * math.sin(i * 0.8), r * 0.3, HOLE, y - r * 0.66, 0.002)]
    return out


def vents(w=0.16, n=5, gap=0.034, x=0.0, z=0.0, y=0.0, t=0.014):
    return [plate(w, t, 0.0035, HOLE, t / 2, 0, k=1, x=x, z=z + (i - (n - 1) / 2) * gap, y=y) for i in range(n)]


def base():
    # chân thuôn: đáy hẹp hơn nóc
    v = [(sx * w / 2, sy * 0.28, z) for w, z in ((1.14, 0.05), (1.30, 0.675)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    o = [mesh(v, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], tint(NAVY_L, 1.2), bevel=0.06, seg=2),
         rbox((1.26, 0.64, 0.09), (0, 0, 0.045), SHELL, 0.03, 2)]
    # tấm che trước: hai cụm khe gió và hải âu
    front = [plate(0.86, 0.4, 0.016, SHELL, 0.05, 0.006, 1)]
    front += [vents(0.2, 5, 0.046, x=s * 0.27, y=-0.016, t=0.02) for s in (-1, 1)]
    front += [emblem(0.24, CREAM, 0, -0.01, -0.016, 0.008)]
    o += on(front, (0, -0.28, 0.375))
    # hông: nắp tròn bắt ốc
    for s, f in ((1, 'right'), (-1, 'left')):
        lid = [disc(0.11, 0.05, SHELL, 18), screws([(0.075, 0), (-0.075, 0)], 0.016, y=-0.05), disc(0.04, 0.066, ORANGE, 12)]
        o += on(lid, (s * 0.589, 0, 0.36), f)
    # lưng: tấm khe gió, hai ống dây xuống sàn
    back = [plate(0.62, 0.36, 0.016, SHELL, 0.04, 0.006), vents(0.4, 6, 0.045, y=-0.016, t=0.018)]
    o += on(back, (0, 0.28, 0.37), 'back')
    for s, c in ((-1, RUBBER), (1, ORANGE)):
        x = s * 0.43
        o += [pipe([(x, 0.26, 0.52), (x, 0.36, 0.5), (x, 0.4, 0.36), (x, 0.405, 0.12), (x, 0.405, 0.01)], 0.034, c, 6, 3),
              sweep([(x, 0.27, 0.52), (x, 0.305, 0.517)], 0.054, STEEL, 12, angle=40),
              sweep([(x, 0.405, 0.0), (x, 0.405, 0.035)], 0.052, STEEL, 12, angle=40), clamp((x, 0.403, 0.22), 0.034, n=8)]
    return o


def table():
    o = [rbox((1.84, 0.8, 0.13), (0, 0, 0.725), CREAM, 0.05, 2)]
    # ống cản trên ba ke thép, đầu bịt cao su
    o += [sweep([(-0.87, -0.43, 0.72), (0.87, -0.43, 0.72)], 0.025, ORANGE, 10)]
    o += [rbox((0.06, 0.05, 0.06), (x, -0.41, 0.72), STEEL, 0.008, 1) for x in (-0.76, 0, 0.76)]
    o += [sweep([(s * 0.85, -0.43, 0.72), (s * 0.89, -0.43, 0.72)], 0.03, RUBBER, 10) for s in (-1, 1)]
    # tấm lót xanh chia mảng cho cụm giữa
    o += on(plate(0.49, 0.4, 0.008, NAVY, 0.04, 0.003), (-0.04, -0.17, TOP - 0.001), 'top')
    return o


def housing():
    o = [prism([(0.06, 0.78), (0.392, 0.78), (0.382, 1.075), (0.2028, 1.075)], -0.86, 0.86, SHELL, bevel=0.018, seg=1)]
    # khối giữa cao hơn, mặt trước nhô 5 mm để không trùng mặt hai bên
    o += [prism([(0.0544, 0.78), (0.388, 0.78), (0.378, 1.17), (0.2432, 1.17)], -0.31, 0.31, SHELL, bevel=0.018, seg=1)]
    o += [rbox((0.58, 0.25, 0.046), (s * 0.595, 0.275, 1.091), CREAM, 0.022, 3) for s in (-1, 1)]
    o += [rbox((0.67, 0.205, 0.058), (0, 0.299, 1.19), CREAM, 0.028, 3)]
    return o


def radar():
    c, ink = 0.19, 0x9ee8d8
    o = screen(0.42, 0.2, 0x2f8f86, -0.56, c, rim=RUBBER)
    o += [torus(r, 0.0055, ink, 20, 4, -0.56, c, -0.012) for r in (0.038, 0.072)]
    o += [dash(-0.56, c, -0.505, c + 0.052, 0.012, YELLOW, -0.012, 0.007), disc(0.01, 0.009, ink, 8, -0.56, c, -0.012)]
    o += [disc(0.013, 0.009, col, 10, x, z, -0.012) for x, z, col in ((-0.68, c + 0.035, YELLOW), (-0.45, c - 0.035, RED), (-0.61, c - 0.045, YELLOW))]
    return o


def starmap():
    c, x0 = 0.235, 0.0
    frame_ = screen(0.54, 0.28, 0x2a5590, x0, c, rim=RUBBER)
    o = [disc(0.043, 0.012, ORANGE, 20, -0.07, c, -0.012)]
    a = math.radians(18)
    ell = lambda cx, cz, rx, rz, t: (cx + rx * math.cos(t) * math.cos(a) - rz * math.sin(t) * math.sin(a), cz + rx * math.cos(t) * math.sin(a) + rz * math.sin(t) * math.cos(a))
    ring = [ell(-0.07, c, 0.074, 0.02, math.tau * i / 18) for i in range(18)]
    o += [sweep([(x, -0.026, z) for x, z in ring], 0.0055, CREAM, 4, closed=True)]
    for i in range(18):
        p, q = [ell(-0.012, c - 0.005, 0.172, 0.064, math.tau * (i + k) / 18) for k in (0, 0.55)]
        o.append(dash(*p, *q, 0.007, TEAL, -0.012, 0.005))
    o += [extrude([(0.12, c - 0.005), (0.185, c + 0.012), (0.135, c + 0.048)], 0.008, YELLOW, -0.012)]
    o += [disc(0.0065, 0.007, CREAM, 8, x, z, -0.012) for x, z in ((-0.172, c + 0.058), (0.175, c - 0.052), (0.06, c + 0.065), (-0.15, c - 0.062))]
    # hình trên kính phóng 1,25 lần quanh tâm màn
    big = Matrix.Translation((0, 0, c)) @ Matrix.Diagonal((1.25, 1, 1.25, 1)) @ Matrix.Translation((0, 0, -c))
    for part in flat(o):
        part.matrix_basis = big @ part.matrix_basis
    return on(frame_ + flat(o), (0, -0.005, 0))


def chart():
    c = 0.19
    o = screen(0.42, 0.2, 0x2f8f86, 0.56, c, rim=RUBBER)
    for i, (h, col) in enumerate(((0.05, YELLOW), (0.09, ORANGE), (0.065, YELLOW), (0.12, RED), (0.08, ORANGE), (0.1, YELLOW))):
        o.append(plate(0.038, h, 0.007, col, 0.006, 0, k=1, x=0.56 - 0.13 + i * 0.052, z=c - 0.062 + h / 2, y=-0.012))
    o.append(dash(0.4, c - 0.067, 0.72, c - 0.067, 0.008, CREAM, -0.012, 0.008))
    return o


def controls():
    z = 0.047
    o = [plate(0.5, 0.072, 0.008, NAVY, 0.018, 0.003, z=z)]
    o += [disc(0.021, 0.026, col, 12, -0.17 + i * 0.075, z, -0.008) for i, col in enumerate((0x7dff8a, 0xff5a4a))]
    return o + [plate(0.056, 0.052, 0.024, col, 0.013, 0.005, k=1, x=0.02 + i * 0.08, z=z, y=-0.008) for i, col in enumerate((CREAM, ORANGE, RED))]


def face():
    return on([radar(), starmap(), chart(), controls()], FACE_AT, tilt=TILT)


def yoke(s):
    """Vành lái khuyết phía trên, liền một khối: hai tay nắm phình ra từ vành, ba nan, tâm cam. Ngửa về người ngồi, thấp để không che màn hình."""
    x, R = s * 0.56, 0.148
    hub, foot = Vector((x, -0.262, 0.942)), Vector((x, -0.1, TOP))
    o = [sweep([foot - Vector((0, 0, 0.002)), foot + Vector((0, 0, 0.018))], 0.088, STEEL, 14, angle=40),
         bellows(3, 0.07, 0.05, foot + Vector((0, 0, 0.012)), foot.lerp(hub, 0.6), RUBBER, 12),
         sweep([foot.lerp(hub, 0.45), hub], 0.032, STEEL, 10)]
    at = lambda deg, y=0.0: (R * math.cos(math.radians(deg)), y, R * math.sin(math.radians(deg)))
    wheel = [sweep([at(-180 + 9 * i) for i in range(21)], 0.021, NAVY_L, 10)]
    fat = (0.7, 1, 1, 1, 1, 1, 0.72)
    for t in (0, 1):
        side = [at((180 - d) if t else d) for d in (-24, -20, -8, 6, 20, 32, 37)]
        wheel += [sweep(side, lambda u: 0.031 * fat[round(u * 6)], NAVY_L, 12), turned([(0.015, 0), (0.015, 0.011), (0.009, 0.015)], RED, 12, side[4][0], side[4][2], -0.026)]
        wheel.append(sweep([(0.05 * (-1 if t else 1), 0, -0.008), at(192 if t else -12)], 0.016, STEEL, 8))
    wheel += [sweep([(0, 0, -0.03), at(-90)], 0.016, STEEL, 8), plate(0.15, 0.11, 0.05, ORANGE, 0.045, 0.014, 2, y=0.012), emblem(0.125, CREAM, 0, -0.004, -0.038, 0.007)]
    return o + on(wheel, hub, tilt=35)


def middle():
    # hộp cần ga đôi: hai khe, hai cần đầu tròn
    o = [rbox((0.19, 0.24, 0.06), (-0.14, -0.17, TOP + 0.03), SHELL, 0.022, 2)]
    z = TOP + 0.06
    for x, col, y in ((-0.18, RED, -0.23), (-0.1, YELLOW, -0.13)):
        o += [rbox((0.024, 0.18, 0.006), (x, -0.17, z + 0.001), HOLE, 0.002, 1),
              sweep([(x, -0.17, z - 0.01), (x, y, z + 0.1)], 0.014, STEEL, 8),
              lathe([(0.018, -0.036), (0.033, -0.022), (0.039, 0), (0.033, 0.022), (0.018, 0.036)], 14, col, (x, y, z + 0.12), bottom=True, angle=80)]
    # bàn phím 3 × 3
    pad = [plate(0.2, 0.25, 0.028, RUBBER, 0.02, 0.008)]
    for i, col in enumerate((CREAM, CREAM, TEAL, CREAM, CREAM, YELLOW, CREAM, CREAM, RED)):
        pad.append(plate(0.05, 0.062, 0.02, col, 0.011, 0, x=(i % 3 - 1) * 0.061, z=0.077 - (i // 3) * 0.077, y=-0.027, k=2))
    o += on(pad, (0.095, -0.17, TOP + 0.005), 'top')
    return o


def mug():
    x, y, z = 0.29, -0.268, TOP
    o = [lathe([(0.04, 0), (0.047, 0.012), (0.05, 0.108), (0.047, 0.114), (0.041, 0.11), (0.039, 0.086)], 16, CREAM, (x, y, z - 0.001), top=False, bottom=True, angle=50),
         lathe([(0.043, 0.084), (0.043, 0.093)], 16, 0x7a4a2b, (x, y, z)),
         lathe([(0.047, 0.04), (0.0525, 0.043), (0.0535, 0.068), (0.048, 0.071)], 16, ORANGE, (x, y, z), top=False)]
    o += [pipe([(x + 0.042, y, z + 0.09), (x + 0.08, y, z + 0.085), (x + 0.086, y, z + 0.055), (x + 0.072, y, z + 0.03), (x + 0.042, y, z + 0.026)], 0.01, CREAM, 6, 2)]
    return o


def duck():
    x, y, z = 0.62, 0.27, 1.112
    body = lathe([(0.04, 0), (0.064, 0.018), (0.066, 0.042), (0.05, 0.068), (0.022, 0.08)], 14, YELLOW, (x, y, z), bottom=True, angle=80)
    head = lathe([(0.022, -0.038), (0.039, -0.022), (0.045, 0.002), (0.038, 0.026), (0.018, 0.041)], 14, YELLOW, (x, y - 0.025, z + 0.107), bottom=True, angle=80)
    o = [body, head, sweep([(x, y + 0.035, z + 0.045), (x, y + 0.075, z + 0.062), (x, y + 0.092, z + 0.088)], lambda t: 0.034 - 0.028 * t, YELLOW, 10),
         sweep([(x, y - 0.06, z + 0.102), (x, y - 0.085, z + 0.098), (x, y - 0.104, z + 0.097)], lambda t: 0.021 - 0.008 * t, ORANGE, 10)]
    for s in (-1, 1):
        o += [disc(0.0085, 0.008, HOLE, 10, x + s * 0.022, z + 0.123, y - 0.061),
              sweep([(x + s * 0.06, y - 0.025, z + 0.042), (x + s * 0.066, y + 0.02, z + 0.045), (x + s * 0.052, y + 0.055, z + 0.058)], lambda t: 0.018 - 0.01 * t, tint(YELLOW, 0.88), 8)]
    return o


def patches():
    # băng keo ôm mái trái: trên, bo góc trước, rồi xuống
    arc = [(0.172 - 0.022 * math.sin(math.radians(a)), 1.092 + 0.022 * math.cos(math.radians(a))) for a in range(0, 91, 30)]
    o = [strap([(0.37, 1.114), (0.27, 1.114)] + arc + [(0.15, 1.074)], 0.06, TAPE, x=-0.5, t=0.002, lift=0.0004)]
    # vệt đáy cốc trên mặt bàn
    arc = lambda a, b: [(0.047 * math.cos(math.radians(d)), 0.047 * math.sin(math.radians(d))) for d in range(a, b + 1, 15)]
    return o + on([ink(arc(150, 345), 0.009, 0xc39a68, d=0.0012), ink(arc(15, 75), 0.006, 0xc39a68, d=0.0012)], (0.256, -0.322, TOP - 0.0004), 'top')


def helm():
    o = flat(base(), table(), housing(), face(), yoke(-1), yoke(1), middle(), mug(), duck(), patches())
    return {'helm': finish(o, ground=True)}


def build():
    return helm()
