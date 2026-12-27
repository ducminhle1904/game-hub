"""Tủ đồ bay mở cửa, treo sẵn bộ đồ phi hành gia. Mẫu thật: tủ treo đồ bay của phi công (mũ trên kệ, đồ treo giữa, ủng dưới đáy).

Gốc ở sàn, tâm tủ; người chơi đứng thẳng trước, cách 2,9 m, mắt cao 1,7 m. Mét.
| Khối lớn   | rộng × cao × sâu     | chạm vào            | màu            |
| vỏ         | 1,08 × 2,02 × 0,47   | đế, nắp             | xanh           |
| nắp, đế    | cao 0,10 và 0,14     | vỏ                  | cam, xám sáng  |
| hai cánh   | 0,50 × 1,98          | ba bản lề ở mép vỏ  | xanh           |
| bộ đồ      | 0,78 × 1,17, dáng và màu như phi hành đoàn | móc trên thanh treo, ống quần chui vào ủng | trắng, đai sẫm, sọc cam |
| mũ, hộp    | bán kính 0,21        | kệ z 1,72           | trắng, xanh lơ |
| túi trống  | 0,58 × 0,22          | nóc                 | xanh lơ        |
Cánh trái mở 146 độ, cánh phải 150 độ (bên phải là tường).
Chi tiết: đai, dây kéo, hộp ngực, ống thở, sọc phản quang, đệm gối, găng, ủng quai cài, bình khí đai vào hông,
gương, ảnh dán băng keo, thẻ tên, túi cắm đèn pin và cờ lê, danh sách việc, khe gió trên, khoá.
Dấu người dùng: băng keo viết tên chủ tủ trên nắp, ảnh và thẻ dán lệch.
"""
import bpy
import _kit
from _kit import *

ORANGE, CREAM, NAVY, NAVY_L, RED, YELLOW, TEAL = 0xe8833a, 0xefe2c4, 0x2b457a, 0x34548c, 0xd9503f, 0xf2c14e, 0x4fc3c0
METAL, RUBBER, INNER, VISOR, HOLE = 0x5a6276, 0x363c4c, 0x8a9cc8, 0x2f6796, 0x14161f
SHELL, PAD = 0x8e98ad, 0x9aa3b8  # kim loại mảng lớn, đệm gối
SUIT, STRAP, GLOVE = 0xe6e0d4, 0x4c4640, 0x5e554c  # đồng phục: vải trắng, đai và dây kéo sẫm, găng ủng nâu sẫm
SX = -0.08  # tâm bộ đồ
HX, HY, HZ, HR, HV = -0.14, -0.06, 1.905, 0.212, 0.195  # tâm mũ, bán kính ngang và đứng
# ống quần: (z, lệch khỏi tâm, y, bán kính); bắt đầu trong thân, dồn nếp trên cổ ủng, đầu chui vào ủng
LEG = ((0.93, 0.1, 0, 0.095), (0.84, 0.112, 0, 0.108), (0.75, 0.119, -0.004, 0.106), (0.705, 0.121, -0.008, 0.113), (0.665, 0.122, -0.01, 0.098),
       (0.62, 0.123, -0.01, 0.112), (0.58, 0.123, -0.006, 0.099), (0.545, 0.123, 0, 0.1), (0.5, 0.123, 0, 0.1), (0.475, 0.123, 0.004, 0.107),
       (0.445, 0.123, 0.004, 0.078), (0.4, 0.123, 0.004, 0.064))
# thân áo: (z, nửa rộng, nửa sâu); bụng là chỗ rộng nhất
TORSO = ((0.79, 0.1, 0.07), (0.81, 0.185, 0.118), (0.9, 0.222, 0.14), (1.02, 0.238, 0.148), (1.16, 0.232, 0.146),
         (1.3, 0.212, 0.134), (1.41, 0.185, 0.116), (1.48, 0.142, 0.1), (1.525, 0.108, 0.09), (1.54, 0.1, 0.086))


# tấm và khung của kho, bớt cạnh bo theo cỡ để vừa ngân sách; tấm nhỏ bỏ bo mép
def plate(w, h, d, color, r=0.02, bevel=0.006, seg=1, k=0, **kw):
    big = max(w, h) > 0.16
    return _kit.plate(w, h, d, color, r, bevel if max(w, h) > 0.09 else 0, 1, k or (3 if big else 2 if min(w, h) > 0.03 else 1), **kw)


def frame(w, h, t, d, color, r=0.03, k=0, x=0.0, z=0.0, y=0.0, **kw):
    return _kit.frame(w, h, t, d, color, r, k or (3 if max(w, h) > 0.16 else 1), x, z, y, **kw)


def disc(r, d, color, n=20, x=0.0, z=0.0, y=0.0, **kw):
    return _kit.disc(r, d, color, n if r > 0.03 else 8, x, z, y, **kw)


def depth(z):
    """Mặt trước thân áo ở độ cao z."""
    for (z0, _, d0), (z1, _, d1) in zip(TORSO, TORSO[1:]):
        if z <= z1:
            return -(d0 + (d1 - d0) * (z - z0) / (z1 - z0))
    return -TORSO[-1][2]


def ring(cx, cy, cz, rx, ry, n=24):
    return [(cx + rx * math.cos(math.tau * i / n), cy + ry * math.sin(math.tau * i / n), cz) for i in range(n)]


def loft(rings, color, **kw):
    """Vỏ nối các vòng cùng số đỉnh, bịt hai đầu."""
    n = len(rings[0])
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rings) - 1) for i in range(n)]
    f += [tuple(reversed(range(n))), tuple(range((len(rings) - 1) * n, len(rings) * n))]
    return mesh([p for r in rings for p in r], f, color, **kw)


def limb(points, r0, r1, joint=0.5, color=SUIT):
    """Tay hay chân áo: thon dần, ba nếp gấp ở khớp (lấy mẫu dày ở khớp, thưa chỗ thẳng). Trả (object, hàm điểm, hàm bán kính)."""
    fine = curve(points, 30)
    def at(t):
        return fine[round(t * (len(fine) - 1))]
    def r(t):
        k = (t - joint) / 0.0433
        fold = (0.12 if round(k) % 2 == 0 else -0.08) if abs(k) < 2.5 else 0.0
        return (r0 + (r1 - r0) * t) * (1 + fold)
    ts = sorted([0, 0.12, 0.25, 0.86, 1] + [joint + i * 0.0433 for i in range(-3, 4)])
    return sweep([at(t) for t in ts], lambda u: r(ts[round(u * (len(ts) - 1))]), color, 10, angle=50), at, r


def band(at, r, t, color, w=0.035):
    """Sọc ôm quanh tay chân tại vị trí t."""
    d = (at(t + 0.04) - at(t - 0.04)).normalized() * (w / 2)
    return sweep([at(t) - d, at(t) + d], r(t) + 0.008, color, 10, angle=40)


def shell_point(lon, lat, k=1.0):
    """Điểm trên mũ: lon 0 là chính diện, lat 0 là xích đạo (độ)."""
    a, b = math.radians(lon), math.radians(lat)
    return (HX + HR * k * math.cos(b) * math.sin(a), HY - HR * k * math.cos(b) * math.cos(a), HZ + HV * k * math.sin(b))


def slots(w, n, gap, x, z, y, t, lip):
    """Khe gió: mỗi khe một vạch tối và gờ sáng bên dưới (nhẹ hơn vents của kho)."""
    out = []
    for i in range(n):
        pz = z + (i - (n - 1) / 2) * gap
        out += [dash(x - w / 2, pz, x + w / 2, pz, t, HOLE, y), dash(x - w / 2, pz - t * 0.7, x + w / 2, pz - t * 0.7, t * 0.42, lip, y, 0.008)]
    return out


def butt(x, z, y):
    """Bản lề ba đốt, trục đứng."""
    return [sweep([(x, y, z + i * 0.057 - 0.025), (x, y, z + i * 0.057 + 0.025)], 0.016, STEEL, 6, angle=40) for i in (-1, 0, 1)] + [sweep([(x, y, z - 0.08), (x, y, z + 0.08)], 0.011, METAL, 4)]


def signature(z, y):
    """Tên viết tay trên băng keo: hai chữ nối nét, chữ đầu viết hoa cao, chừa khoảng trống ở giữa."""
    words = (((-0.135, -0.015), (-0.118, 0.022), (-0.104, -0.014), (-0.092, 0.018), (-0.08, -0.012), (-0.062, 0.004), (-0.05, -0.011), (-0.036, 0.006), (-0.022, -0.008)),
             ((0.016, -0.013), (0.034, 0.021), (0.05, -0.006), (0.038, -0.012), (0.064, 0.002), (0.074, -0.012), (0.09, 0.006), (0.1, -0.011), (0.135, 0.0)))
    return [sweep(curve([(u, y, z + v + u * 0.026) for u, v in w], 3), 0.0042, NAVY, 4) for w in words]


def helmet():
    n = 24
    rings = [ring(HX, HY, HZ + HV * math.sin(math.radians(b)), HR * math.cos(math.radians(b)), HR * math.cos(math.radians(b)), n)
             for b in (-48, -28, -7, 14, 35, 56, 82)]
    shell = loft(rings, WHITE, angle=60, shade=(0.88, 1.08))
    # kính: chỏm nổi hẳn ngoài vỏ, mép chui vào trong và có vành cam che
    edge = []
    for i in range(24):
        a = math.tau * i / 24
        c, s = math.cos(a), math.sin(a)
        edge.append((52 * math.copysign(abs(c) ** 0.7, c), 2 + 30 * math.copysign(abs(s) ** 0.8, s)))
    glass = [[shell_point(u * f, 2 + (v - 2) * f, k) for u, v in edge] for f, k in ((1, 0.98), (1, 1.045), (0.55, 1.064), (0.02, 1.068))]
    out = [shell, loft(glass, VISOR, angle=50, shade=(0.9, 1.2))]
    out.append(sweep([shell_point(u, v, 1.05) for u, v in edge], 0.017, ORANGE, 6, closed=True))
    for a, b, r in (((-34, 17), (-8, 23), 0.011), ((-37, 3), (-30, 8), 0.008)):
        out.append(sweep([shell_point(a[0] + (b[0] - a[0]) * i / 5, a[1] + (b[1] - a[1]) * i / 5, 1.08) for i in range(4)], r, 0xd4f1ff, 4))
    # sọc đỉnh mũ, hai chụp tai, vành cổ
    out.append(sweep([shell_point(0 if b <= 90 else 180, b if b <= 90 else 180 - b, 1.0) for b in range(40, 151, 22)], 0.016, RED, 8))
    for s, face in ((1, 'right'), (-1, 'left')):
        at = (HX + s * HR * 0.97, HY, HZ - 0.005)
        out += on([turned([(0.07, -0.012), (0.07, 0.016), (0.056, 0.032)], ORANGE, 14), turned([(0.034, 0.028), (0.034, 0.042), (0.022, 0.05)], METAL, 10)], at, face)
    low = HZ - HV * math.sin(math.radians(48))
    r = HR * math.cos(math.radians(48))
    out.append(loft([ring(HX, HY, z, r * k, r * k, 18) for z, k in ((1.738, 1.06), (1.752, 1.14), (low + 0.006, 1.14), (low + 0.022, 1.02))], STEEL, angle=40))
    return out, shell


def medkit():
    at = (0.31, -0.06, 1.822)
    out = [rbox((0.27, 0.17, 0.17), at, TEAL, 0.035, 1)]
    out += [plate(0.11, 0.036, 0.006, WHITE, 0.006, 0.002, x=0.31, z=1.815, y=-0.143), plate(0.036, 0.11, 0.009, WHITE, 0.006, 0.002, x=0.31, z=1.815, y=-0.143)]
    out.append(plate(0.274, 0.012, 0.004, tint(TEAL, 0.55), 0.003, 0, x=0.31, z=1.878, y=-0.144))
    out.append(sweep([(0.24, -0.06, 1.9), (0.245, -0.06, 1.95), (0.28, -0.06, 1.965), (0.34, -0.06, 1.965), (0.375, -0.06, 1.95), (0.38, -0.06, 1.9)], 0.014, METAL, 6))
    return out


def suit():
    o = [loft([ring(SX, 0, z, w, d, 16) for z, w, d in TORSO], SUIT, angle=60)]
    # cổ: vành dày quanh lỗ tối, móc treo vắt qua thanh
    o.append(loft([ring(SX, 0, z, r, r * 0.88, 14) for z, r in ((1.53, 0.1), (1.55, 0.098))], HOLE))
    o.append(sweep(ring(SX, 0, 1.543, 0.114, 0.1, 18), 0.026, SHELL, 8, closed=True))
    hook = [(SX, 0.03, 1.54), (SX, 0.03, 1.595), (SX, 0.012, 1.625), (SX, 0.02, 1.65), (SX, 0.045, 1.645), (SX, 0.055, 1.62)]
    o.append(pipe(hook, 0.011, STEEL, 6, 2))
    for s in (-1, 1):
        x = lambda u: SX + s * u
        arm, path, r = limb([(x(0.13), 0, 1.415), (x(0.232), -0.004, 1.36), (x(0.288), -0.02, 1.2), (x(0.312), -0.045, 1.05)], 0.098, 0.068)
        o += [arm, band(path, r, 0.22, ORANGE, 0.045), band(path, r, 0.8, STRAP, 0.034)]
        # cổ tay, găng to có ngón cái
        o.append(sweep([(x(0.311), -0.044, 1.062), (x(0.314), -0.049, 1.012)], 0.081, SHELL, 12, angle=40))
        o.append(loft([ring(x(u), -0.053, z, w, d, 12) for z, u, w, d in ((1.02, 0.313, 0.054, 0.046), (0.965, 0.316, 0.072, 0.056), (0.9, 0.318, 0.07, 0.054), (0.858, 0.317, 0.052, 0.042), (0.838, 0.316, 0.026, 0.022))], GLOVE, angle=70))
        o.append(sweep([(x(0.292), -0.078, 0.99), (x(0.25), -0.1, 0.955), (x(0.243), -0.103, 0.905)], 0.026, GLOVE, 8))
        o += [dash(x(0.318 + k), 0.915, x(0.318 + k), 0.868, 0.009, HOLE, -0.103) for k in (-0.022, 0.022)]
        o.append(sweep([(x(u), y, z) for z, u, y, _ in LEG], lambda t: LEG[round(t * (len(LEG) - 1))][3], SUIT, 14, angle=50))
        o.append(sweep([(x(0.123), 0, 0.542), (x(0.123), 0, 0.503)], 0.109, ORANGE, 14, angle=40))
        o.append(plate(0.125, 0.14, 0.05, PAD, 0.045, 0.014, 1, x=x(0.123), z=0.668, y=-0.085))
    # đai lưng có khoá
    o.append(sweep(ring(SX, 0, 1.0, 0.232, 0.145, 20), 0.026, STRAP, 6, closed=True))
    o += [frame(0.1, 0.078, 0.018, 0.018, STEEL, 0.016, x=SX, z=1.0, y=-0.164), plate(0.058, 0.04, 0.014, YELLOW, 0.006, 0.003, x=SX, z=1.0, y=-0.164)]
    # dây kéo
    zs = [1.03 + i * 0.03 for i in range(16)]
    o.append(sweep([(SX, depth(z) - 0.002, z) for z in zs], 0.011, STRAP, 6))
    o.append(plate(0.028, 0.048, 0.016, STEEL, 0.009, 0.003, x=SX, z=1.45, y=depth(1.45) - 0.006))
    # hộp điều khiển ngực
    y = -0.195
    o.append(plate(0.23, 0.155, 0.08, CREAM, 0.032, 0.014, 1, x=SX, z=1.24, y=-0.115))
    o += knob(SX - 0.054, 1.24, 0.038, 0.034, NAVY, y, ribs=6) + knob(SX + 0.054, 1.24, 0.038, 0.034, RED, y, angle=-30, ribs=6)
    # ống thở gợn: từ hông hộp vòng ra sau vai
    hose = curve([(SX + 0.105, -0.158, 1.24), (SX + 0.19, -0.19, 1.235), (SX + 0.228, -0.158, 1.33), (SX + 0.195, -0.105, 1.44), (SX + 0.13, -0.01, 1.48)], 5)
    o.append(sweep(hose, lambda t: 0.025 if round(t * (len(hose) - 1)) % 2 else 0.0195, METAL, 6))
    o.append(sweep([hose[0], hose[2]], 0.032, STEEL, 8, angle=40))
    return o


def boot(x, yaw):
    """Một chiếc ủng đứng trên sàn tủ, mũi quay ra trước."""
    o = [rbox((0.15, 0.245, 0.045), (0, -0.02, 0.022), RUBBER, 0.016, 1)]
    o.append(loft([ring(0, cy, z, w, d, 10) for z, cy, w, d in ((0.04, -0.022, 0.068, 0.115), (0.085, -0.018, 0.067, 0.108), (0.125, 0.005, 0.062, 0.082), (0.17, 0.025, 0.06, 0.063), (0.25, 0.028, 0.068, 0.07))], GLOVE, angle=60))
    o.append(sweep(ring(0, 0.028, 0.252, 0.066, 0.068, 10), 0.017, RUBBER, 5, closed=True))
    o.append(loft([ring(0, 0.028, z, 0.055, 0.057, 10) for z in (0.245, 0.256)], HOLE))
    o.append(sweep(ring(0, 0.022, 0.17, 0.064, 0.069, 10), 0.012, RUBBER, 4, closed=True))
    o.append(plate(0.042, 0.038, 0.016, STEEL, 0.008, 0.003, x=0, z=0.17, y=-0.052))
    o.append(rbox((0.1, 0.05, 0.035), (0, -0.115, 0.055), RUBBER, 0.014, 1))
    m = Matrix.Translation((x, -0.03, 0.168)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Diagonal((1.25, 1.18, 1.1, 1))
    for p in o:
        p.matrix_basis = m @ p.matrix_basis
    return o


def tank():
    x, y = 0.372, -0.12
    o = [lathe([(0.06, 0.168), (0.082, 0.19), (0.082, 0.76), (0.07, 0.805), (0.04, 0.835), (0.028, 0.845)], 14, RED, (x, y, 0), angle=50)]
    o.append(lathe([(0.03, 0.84), (0.03, 0.885), (0.018, 0.9)], 10, STEEL, (x, y, 0)))
    o += [sweep([(x, y, 0.87), (x, y - 0.065, 0.87)], 0.014, STEEL, 8), sweep(ring(x, y, 0.925, 0.038, 0.038, 10), 0.01, YELLOW, 4, closed=True),
          sweep([(x, y, 0.89), (x, y, 0.93)], 0.008, STEEL, 6), sweep([(x - 0.038, y, 0.925), (x + 0.038, y, 0.925)], 0.007, YELLOW, 6)]
    for z in (0.36, 0.68):
        o.append(sweep([(x, y, z - 0.022), (x, y, z + 0.022)], 0.09, METAL, 14, angle=40))
        o.append(rbox((0.075, 0.07, 0.06), (0.457, y, z), STEEL, 0.008, 1))
    return o


def bag():
    n, x0, x1 = 10, -0.5, 0.06
    rows = ((0, 0.45), (0.03, 0.8), (0.1, 1.0), (0.3, 0.95), (0.5, 0.9), (0.7, 0.96), (0.9, 1.0), (0.97, 0.8), (1, 0.45))
    body = loft([[(x0 + (x1 - x0) * t, -0.045 + 0.135 * k * math.cos(math.tau * i / n), 2.355 + max(0.108 * k * math.sin(math.tau * i / n), -0.096)) for i in range(n)]
                 for t, k in rows], TEAL, angle=60)
    o = [body]
    for x in (-0.37, -0.07):
        o.append(sweep([(x, -0.045 + 0.14 * math.cos(math.tau * i / n), 2.355 + max(0.113 * math.sin(math.tau * i / n), -0.093)) for i in range(n)], 0.012, NAVY, 6, closed=True))
        o.append(plate(0.04, 0.04, 0.014, YELLOW, 0.008, 0.003, x=x, z=2.36, y=-0.187))
    o.append(pipe([(-0.37, -0.045, 2.465), (-0.32, -0.045, 2.515), (-0.22, -0.045, 2.527), (-0.12, -0.045, 2.515), (-0.07, -0.045, 2.465)], 0.015, NAVY, 6, 2))
    o.append(sweep([(-0.46, -0.178, 2.375), (-0.22, -0.18, 2.385), (0.02, -0.178, 2.375)], 0.008, METAL, 6))
    return o, body


def door(side, angle):
    """Một cánh mở angle độ. Dựng mặt trong trên tường y = 0: x từ bản lề (0) ra mép ngoài (side × 0,5)."""
    cx = side * 0.256
    panel = plate(0.49, 1.98, 0.03, NAVY_L, 0.045, 0.01, 1, x=cx, z=1.145, y=0.03)
    o = [panel, frame(0.45, 1.93, 0.024, 0.012, tint(NAVY_L, 1.3), 0.04, x=cx, z=1.145)]
    o += slots(0.24, 4, 0.036, cx, 1.98, 0.0, 0.015, tint(NAVY_L, 1.5))
    # khoá gài ở mép ngoài
    o += [plate(0.045, 0.09, 0.012, METAL, 0.012, x=side * 0.462, z=1.3), plate(0.026, 0.06, 0.02, STEEL, 0.01, x=side * 0.462, z=1.29, y=-0.011)]
    if side < 0:
        # gương
        o += [frame(0.3, 0.39, 0.032, 0.028, ORANGE, 0.09, 3, cx, 1.6), plate(0.25, 0.34, 0.008, 0xa9d4e6, 0.062, 0.002, x=cx, z=1.6, shade=(0.8, 1.2))]
        o += [dash(cx - 0.07, 1.62, cx - 0.01, 1.71, 0.016, WHITE, -0.008), dash(cx - 0.035, 1.6, cx - 0.01, 1.64, 0.008, WHITE, -0.008)]
        # ảnh lấy ngay dán lệch bằng băng keo
        photo = [plate(0.19, 0.22, 0.006, CREAM, 0.008, 0.002), plate(0.16, 0.15, 0.003, 0x7cc6e8, 0.004, 0, z=0.022, y=-0.006),
                 extrude([(-0.078, -0.051), (0.078, -0.051), (0.078, -0.02), (0.02, 0.035), (-0.03, -0.005), (-0.078, 0.01)][:4], 0.002, 0x5aa85a, -0.009),
                 disc(0.022, 0.004, YELLOW, 14, -0.038, 0.058, -0.009), plate(0.026, 0.05, 0.003, ORANGE, 0.012, 0, x=0.025, z=-0.012, y=-0.012),
                 disc(0.016, 0.004, WHITE, 12, 0.025, 0.028, -0.014), plate(0.09, 0.042, 0.006, YELLOW, 0.003, 0, z=0.112, y=-0.006)]
        o += on(photo, (cx + 0.045, -0.001, 1.19), roll=-9)
        # móc và thẻ tên có dây đeo, lệch sang bên kia tấm ảnh
        tx = cx - 0.055
        o += [disc(0.022, 0.012, STEEL, 12, tx, 0.945), sweep([(tx, -0.01, 0.945), (tx, -0.035, 0.945), (tx, -0.04, 0.965)], 0.008, STEEL, 8)]
        for s in (-1, 1):
            o.append(sweep([(tx, -0.026, 0.95), (tx + s * 0.038, -0.018, 0.86), (tx + s * 0.008, -0.016, 0.765)], 0.008, RED, 6))
        o += [plate(0.034, 0.035, 0.018, STEEL, 0.006, 0.003, x=tx, z=0.755, y=-0.006), plate(0.13, 0.17, 0.012, CREAM, 0.016, 0.004, x=tx, z=0.66, y=-0.008),
              plate(0.055, 0.065, 0.004, NAVY, 0.012, 0, x=tx - 0.027, z=0.685, y=-0.02), disc(0.017, 0.004, CREAM, 12, tx - 0.027, 0.692, -0.023),
              plate(0.11, 0.022, 0.004, ORANGE, 0.004, 0, x=tx, z=0.727, y=-0.02)]
        o += lines(0.038, (1, 0.7, 0.9), NAVY, tx + 0.03, 0.705, -0.02, 0.018) + lines(0.09, (1,), NAVY, tx, 0.615, -0.02)
    else:
        # danh sách việc có ô tích
        o += [plate(0.3, 0.36, 0.008, CREAM, 0.012, 0.002, x=cx, z=1.55), plate(0.2, 0.03, 0.003, NAVY, 0.006, 0, x=cx, z=1.695, y=-0.008)]
        for i, k in enumerate((1, 0.7, 0.9, 0.55, 0.8)):
            z = 1.635 - i * 0.052
            o.append(frame(0.032, 0.032, 0.006, 0.004, NAVY, 0.005, 2, cx - 0.105, z, -0.008))
            o.append(dash(cx - 0.07, z, cx - 0.07 + 0.19 * k, z, 0.009, METAL, -0.008))
            if i < 3:
                o += [dash(cx - 0.114, z, cx - 0.104, z - 0.01, 0.008, RED, -0.012), dash(cx - 0.104, z - 0.01, cx - 0.086, z + 0.019, 0.008, RED, -0.012)]
        o += on(plate(0.1, 0.04, 0.004, YELLOW, 0.003, 0), (cx + 0.11, -0.008, 1.72), roll=-38)
        # đèn pin và cờ lê ló khỏi túi
        o += [sweep([(cx - 0.07, -0.042, 0.93), (cx - 0.07, -0.042, 1.22)], 0.032, RED, 8, angle=40),
              sweep([(cx - 0.07, -0.042, 1.215), (cx - 0.07, -0.042, 1.245), (cx - 0.07, -0.042, 1.3)], lambda t: (0.036, 0.05, 0.05)[round(t * 2)], STEEL, 10, angle=40),
              disc(0.012, 0.012, YELLOW, 10, cx - 0.07, 1.17, -0.07)]
        o += [sweep([(cx + 0.04, -0.035, 0.93), (cx + 0.085, -0.035, 1.235)], 0.019, STEEL, 8),
              sweep([(cx + 0.085 + 0.045 * math.cos(math.radians(a)), -0.035, 1.272 + 0.045 * math.sin(math.radians(a))) for a in range(125, 416, 48)], 0.019, STEEL, 8)]
        o += [plate(0.34, 0.26, 0.075, NAVY, 0.035, 0.016, 1, x=cx, z=0.965), plate(0.352, 0.05, 0.083, ORANGE, 0.014, 0.006, x=cx, z=1.08)]
    m = Matrix.Translation((side * 0.52, -0.272, 0)) @ Matrix.Rotation(math.radians(-side * (180 - angle)), 4, 'Z')
    # khối để vẽ viền: hụt vào ở phía bản lề, kẻo viền phình ra cắt mép vỏ tủ thành nét đứt
    hull = plate(0.44, 1.98, 0.03, NAVY_L, 0.045, 0.01, 1, x=side * 0.281, z=1.145, y=0.03)
    for p in o + [hull]:
        p.matrix_basis = m @ p.matrix_basis
    return o, hull


def locker():
    sides = [rbox((0.05, 0.468, 2.05), (s * 0.515, -0.026, 1.145), NAVY_L, 0.012, 1) for s in (-1, 1)]
    base = rbox((1.1, 0.478, 0.14), (0, -0.033, 0.07), SHELL, 0.022, 1)
    cap = rbox((1.14, 0.5, 0.1), (0, -0.04, 2.21), ORANGE, 0.02, 1)
    o = sides + [base, cap, box((0.99, 0.05, 2.02), (0, 0.185, 1.135), INNER), box((0.99, 0.425, 0.05), (0, -0.038, 2.137), NAVY_L),
                 box((0.984, 0.42, 0.034), (0, -0.046, 0.151), NAVY, bevel=0.006)]
    # băng keo viết tên chủ tủ
    o += tape(0.36, 0.062, 0, 2.21, -0.289, roll=1.5, seed=3, note=False) + signature(2.21, -0.2945)
    # kệ, mép cuộn, hai ke đỡ, thanh treo
    o.append(rbox((0.99, 0.37, 0.036), (0, -0.02, 1.72), SHELL, 0.006, 1))
    o.append(sweep([(-0.492, -0.208, 1.718), (0.492, -0.208, 1.718)], 0.024, STEEL, 8))
    for s in (-1, 1):
        o.append(sweep([(s * 0.482, -0.14, 1.71), (s * 0.482, 0.155, 1.53)], 0.016, STEEL, 8))
        o.append(rbox((0.022, 0.035, 0.24), (s * 0.482, 0.15, 1.61), STEEL, 0.006, 1))
        o.append(sweep([(s * 0.466, 0.03, 1.625), (s * 0.494, 0.03, 1.625)], 0.028, METAL, 8, angle=40))
    o.append(sweep([(-0.492, 0.03, 1.625), (0.492, 0.03, 1.625)], 0.013, STEEL, 8))
    for x in (0.22,):
        o.append(pipe([(x, 0.03, 1.638), (x, 0.012, 1.625), (x, 0.03, 1.605), (x, 0.03, 1.55), (x, 0.0, 1.53), (x, -0.012, 1.56)], 0.009, STEEL, 5, 2))
    for s in (-1, 1):
        for z in (0.45, 1.15, 1.9):
            o += butt(s * 0.52, z, -0.272)
    hat, shell = helmet()
    top, sack = bag()
    left, lp = door(-1, 146)
    right, rp = door(1, 150)
    o += hat + medkit() + suit() + boot(SX - 0.123, -4) + boot(SX + 0.123, 9) + tank() + top + left + right
    done = finish(o)
    # viền của vỏ tủ là một hộp tạm phủ cả vỏ: hai tấm hông phình riêng thì viền lọt vào mép lòng tủ
    hull = box((1.08, 0.44, 2.05), (0, -0.012, 1.125), NAVY_L)  # thụt vào để viền không lòi qua mặt đế thành nét đứt
    rim = outline(hull, base, cap, lp, rp, sack)
    for p in (hull, lp, rp):
        bpy.data.objects.remove(p)
    return {'locker': done, 'lockerEdge': rim}


def build():
    return locker()
