"""Bàn chế tạo dã chiến của trại. Mẫu thật: bàn nguội gấp của thợ máy, bảng treo đồ nghề Snap-on, ê tô đỏ.

Khối lớn: mặt bàn kem viền cam; hai khung chân chữ A; tủ ba ngăn xanh bên trái (ngăn trên hé lộ cờ lê); kệ có thùng đồ cam;
bảng treo xanh đậm với búa, cờ lê, cưa và một hình viền trắng (ai đó đang mượn); ê tô đỏ; đèn bàn hai khớp; mũi khoan đang làm trên bản vẽ.
Gốc ở tâm đáy, mặt trước -Y, mặt bàn z 0,95.
"""
from _kit import *

ORANGE, CREAM, NAVY, RED, YELLOW, BLUE = 0xe8833a, 0xefe2c4, 0x2b457a, 0xd9402f, 0xf2c14e, 0x3f7fd0
METAL, SILVER, RUBBER, WOOD, PAPER = 0x8e98ad, 0xc9d1de, 0x3a4152, 0xb4713c, 0x8fd0ee
TOP = 0.95
LEG, FOOT_Y, HEAD_Y, R = 0.82, 0.35, 0.22, 0.032
RAIL = 0.27
CAB_X, CAB_W, CAB_Z, CAB_H, CAB_FRONT = -0.47, 0.58, 0.15, 0.55, -0.27
BOARD_Y, BOARD_Z0, BOARD_Z1 = 0.37, 1.28, 1.9
POST_X, POST_Y = 0.91, 0.39


def aim(parts, at, d):
    """Quay trục -Y của nhóm theo hướng d rồi dời tới at."""
    m = Matrix.Translation(at) @ Vector((0, -1, 0)).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4()
    parts = flat(parts)
    for o in parts:
        o.matrix_basis = m @ o.matrix_basis
    return parts


def arc(cx, cz, r0, r1, a0, a1, n, color, d, y=0.0):
    """Cung dẹt (vòng, hàm cờ lê, tay cưa): ghép từ các miếng lồi."""
    p = lambda r, a: (cx + r * math.cos(math.radians(a)), cz + r * math.sin(math.radians(a)))
    out = []
    for i in range(n):
        u, v = a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n
        out.append(extrude([p(r0, u), p(r1, u), p(r1, v), p(r0, v)], d, color, y))
    return out


def spanner(length, color, d=0.04):
    """Cờ lê một đầu hở một đầu vòng, dựng đứng, tâm ở giữa."""
    h = length / 2
    return flat(plate(0.062, length - 0.14, d * 0.8, color, 0.012, 0.006),
                arc(0, h - 0.07, 0.036, 0.085, 125, 415, 10, color, d),
                arc(0, -h + 0.055, 0.025, 0.062, 0, 360, 12, color, d))


def rag(x, rim, face):
    """Giẻ lau vắt từ khe ngăn rủ xuống mặt trước, hai nếp gấp dọc to. face: y mặt trước ngăn."""
    rows = ((face + 0.045, rim - 0.008, 0.095), (face + 0.004, rim + 0.014, 0.11), (face - 0.008, rim - 0.012, 0.115),
            (face - 0.006, rim - 0.085, 0.135), (face - 0.001, rim - 0.17, 0.15))
    folds = (0.0, -0.028, 0.002, -0.022, 0.0)
    v = []
    for k, (y, z, w) in enumerate(rows):
        deep = 0.25 if k < 2 else 1.0
        for i, f in enumerate(folds):
            drop = (0.0, 0.0, 0.004, -0.02, 0.012)[i] if k == len(rows) - 1 else 0.0
            px, py = x - w / 2 + w * i / 4, y + f * deep
            v += [(px, py, z + drop), (px, py + 0.008, z + drop)]
    n, q = len(folds), []
    at = lambda k, i, b: (k * n + i) * 2 + b
    for k in range(len(rows) - 1):
        for i in range(n - 1):
            q.append((at(k, i, 0), at(k + 1, i, 0), at(k + 1, i + 1, 0), at(k, i + 1, 0)))
            q.append((at(k, i, 1), at(k, i + 1, 1), at(k + 1, i + 1, 1), at(k + 1, i, 1)))
        q.append((at(k, 0, 0), at(k, 0, 1), at(k + 1, 0, 1), at(k + 1, 0, 0)))
        q.append((at(k, n - 1, 0), at(k + 1, n - 1, 0), at(k + 1, n - 1, 1), at(k, n - 1, 1)))
    for i in range(n - 1):
        q.append((at(0, i, 0), at(0, i + 1, 0), at(0, i + 1, 1), at(0, i, 1)))
        e = len(rows) - 1
        q.append((at(e, i, 0), at(e, i, 1), at(e, i + 1, 1), at(e, i + 1, 0)))
    return mesh(v, q, RED, angle=50)


def legs():
    out = []
    for s in (-1, 1):
        x = s * LEG
        for t in (-1, 1):
            out.append(sweep([(x, t * FOOT_Y, 0.08), (x, t * HEAD_Y, 0.9)], R * 1.2, METAL, 8))
            out.append(rbox((0.144, 0.156, 0.125), (x, t * (FOOT_Y - 0.005), 0.0625), RUBBER, 0.012, 1))
        y = FOOT_Y - (FOOT_Y - HEAD_Y) * (RAIL - 0.03) / 0.87
        out.append(sweep([(x, -y, RAIL), (x, y, RAIL)], R * 0.9, METAL, 8))
    for y in (-0.22, 0.22):
        out.append(sweep([(-LEG, y * 0.95, RAIL), (LEG, y * 0.95, RAIL)], R * 0.85, METAL, 8))
    # giằng chéo sau lưng
    for s in (-1, 1):
        out.append(sweep([(-s * LEG, 0.3, RAIL), (s * LEG, 0.25, 0.86)], 0.022, METAL, 6))
    return out


def table():
    return flat(on(plate(1.92, 0.872, 0.042, ORANGE, 0.07, 0.012, 1, 4), (0, 0, TOP - 0.07), 'top'),
                on(plate(1.89, 0.842, 0.032, CREAM, 0.06, 0.01, 1, 4), (0, 0, TOP - 0.032), 'top'))


def cabinet():
    back = 0.29
    out = [rbox((CAB_W, back - CAB_FRONT, CAB_H), (CAB_X, (back + CAB_FRONT) / 2, CAB_Z + CAB_H / 2), BLUE, 0.035, 1)]
    for s in (-1, 1):  # tai treo lên mặt bàn
        out.append(rbox((0.06, 0.4, 0.2), (CAB_X + s * 0.22, 0, 0.785), METAL, 0.012, 1))
    for i in range(3):
        z = CAB_Z + 0.096 + i * 0.178
        pull = 0.03 if i == 2 else 0.0
        y = CAB_FRONT - pull
        out.append(plate(0.53, 0.162, 0.028, tint(BLUE, 1.14), 0.025, 0.008, 1, 2, CAB_X, z, y))
        out.append(sweep([(CAB_X - 0.15, y - 0.055, z + 0.012), (CAB_X + 0.15, y - 0.055, z + 0.012)], 0.021, SILVER, 8))
        for s in (-1, 1):
            out.append(rbox((0.035, 0.04, 0.035), (CAB_X + s * 0.13, y - 0.042, z + 0.012), SILVER, 0, 1))
        if pull:
            out.append(rbox((0.49, pull, 0.13), (CAB_X, CAB_FRONT - pull / 2, z - 0.008), NAVY, 0.005, 1))
            out.append(rag(CAB_X - 0.2, z + 0.081, CAB_FRONT - pull - 0.028))
    return out


def shelf():
    out = [rbox((0.95, 0.56, 0.035), (0.31, 0, RAIL + 0.038), METAL, 0.012, 1)]
    x, z = 0.36, RAIL + 0.052
    out.append(rbox((0.5, 0.32, 0.25), (x, -0.04, z + 0.125), ORANGE, 0.045, 2))
    out.append(rbox((0.515, 0.335, 0.035), (x, -0.04, z + 0.17), tint(ORANGE, 0.68), 0.008, 1))
    for s in (-1, 1):
        out.append(rbox((0.06, 0.03, 0.1), (x + s * 0.15, -0.21, z + 0.16), SILVER, 0.01, 1))
    top = z + 0.245
    out.append(sweep([(x - 0.14, -0.04, top), (x - 0.13, -0.04, top + 0.075), (x - 0.1, -0.04, top + 0.095), (x + 0.1, -0.04, top + 0.095), (x + 0.13, -0.04, top + 0.075), (x + 0.14, -0.04, top)], 0.018, SILVER, 6))
    out.append(sweep([(x - 0.085, -0.04, top + 0.095), (x + 0.085, -0.04, top + 0.095)], 0.032, RUBBER, 8))
    return out


def board():
    mid, h = (BOARD_Z0 + BOARD_Z1) / 2, BOARD_Z1 - BOARD_Z0
    out = [plate(1.8, h, 0.04, NAVY, 0.03, 0.01, 1, 3, 0, mid, BOARD_Y + 0.04)]
    for s in (-1, 1):
        out.append(sweep([(s * POST_X, POST_Y, TOP - 0.06), (s * POST_X, POST_Y, BOARD_Z1 + 0.035)], R, METAL, 8))
        out.append(rbox((0.085, 0.085, 0.05), (s * POST_X, POST_Y, BOARD_Z1 + 0.045), ORANGE, 0.02, 1))
    for z in (BOARD_Z0, BOARD_Z1):
        out.append(sweep([(-POST_X, POST_Y - 0.01, z), (POST_X, POST_Y - 0.01, z)], 0.026, METAL, 8))
    return out


RAIL_Y, RAIL_Z = BOARD_Y - 0.03, 1.815


def rail():
    out = [sweep([(-0.87, RAIL_Y, RAIL_Z), (0.87, RAIL_Y, RAIL_Z)], 0.017, SILVER, 8)]
    for x in (-0.84, 0.03, 0.84):
        out.append(rbox((0.05, 0.045, 0.06), (x, BOARD_Y - 0.018, RAIL_Z), METAL, 0.01, 1))
    return out


def hook(x, z):
    """Móc to vắt qua ray, đỡ món treo ở độ cao z."""
    return [sweep([(x, BOARD_Y - 0.004, RAIL_Z), (x, RAIL_Y, RAIL_Z + 0.027), (x, RAIL_Y - 0.027, RAIL_Z), (x, RAIL_Y - 0.035, z),
                   (x, RAIL_Y - 0.1, z), (x, RAIL_Y - 0.115, z + 0.04)], 0.018, SILVER, 6)]


def grow(parts, x, z, k=1.14):
    """Phóng to một món treo quanh tâm (x, z), lưng vẫn áp bảng."""
    c = Vector((x, BOARD_Y, z))
    parts = flat(parts)
    bpy.context.view_layer.update()
    for o in parts:
        o.matrix_basis = Matrix.Translation(c) @ Matrix.Scale(k, 4) @ Matrix.Translation(-c) @ o.matrix_basis
    return parts


def d_grip(cx, cz, color, d, n=20):
    """Tay cưa chữ D nghiêng: lưng tròn, cạnh giáp lưỡi phẳng, lỗ tròn dài."""
    lean = math.radians(-14)
    turn = lambda x, z: (cx + x * math.cos(lean) - z * math.sin(lean), cz + x * math.sin(lean) + z * math.cos(lean))
    def ring(i):
        c, s = math.cos(math.tau * i / n), math.sin(math.tau * i / n)
        flat_side = c > 0
        outer = (0.1 * (min(1.0, c * 1.9) if flat_side else c), 0.118 * (max(-1.0, min(1.0, s * 1.35)) if flat_side else s))
        inner = (0.034 * c, 0.032 * s + (0.032 if s > 1e-6 else -0.032 if s < -1e-6 else 0))
        return turn(*inner), turn(*outer)
    out = []
    for i in range(n):
        (a, b), (c, e) = ring(i), ring(i + 1)
        out.append(extrude([a, b, e, c], d, color))
    return out


def tools():
    y = RAIL_Y - 0.018
    # búa
    x = -0.62
    out = [sweep([(x, y - 0.03, 1.34), (x, y - 0.03, 1.76)], 0.03, WOOD, 8),
           grip((x, y - 0.03, 1.33), (x, y - 0.03, 1.49), 0.036, RED, 2, 8),
           rbox((0.22, 0.085, 0.125), (x + 0.02, y - 0.038, 1.775), SILVER, 0.02, 1),
           rbox((0.07, 0.1, 0.15), (x - 0.11, y - 0.045, 1.775), METAL, 0.018, 1)]
    out = grow(out, x, 1.56, 1.12) + hook(x - 0.075, 1.715) + hook(x + 0.075, 1.715)
    # cờ lê
    out += on(spanner(0.36, SILVER, 0.042), (-0.3, y, 1.64), roll=-8) + hook(-0.285, 1.732)
    # cưa tay: lưỡi, răng, tay cầm
    blade = [extrude([(-0.14, -0.075), (0.27, -0.035), (0.27, 0.04), (-0.14, 0.085)], 0.016, SILVER)]
    for i in range(8):
        u = -0.11 + i * 0.047
        z = -0.075 + (u + 0.14) * 0.0975
        blade.append(extrude([(u, z + 0.004), (u + 0.023, z - 0.036), (u + 0.047, z + 0.008)], 0.012, SILVER, -0.002))
    blade += d_grip(-0.195, 0.005, ORANGE, 0.05)
    out += on(blade, (0.1, y, 1.56), roll=-18) + hook(-0.085, 1.655)
    # cuộn băng keo vàng
    out += arc(0.41, 1.69, 0.045, 0.095, 0, 360, 14, YELLOW, 0.055, y) + arc(0.41, 1.69, 0.04, 0.052, 0, 360, 14, WOOD, 0.062, y) + hook(0.41, 1.717)
    # bóng đặc trên bảng: chỗ của cái cờ lê đang bị mượn
    shape = [[(-0.035, -0.19), (0.035, -0.19), (0.035, 0.07), (-0.035, 0.07)],
             [(-0.035, 0.07), (0.035, 0.07), (0.1, 0.11), (0.1, 0.15), (-0.1, 0.15), (-0.1, 0.11)],
             [(0.035, 0.15), (0.1, 0.15), (0.1, 0.2), (0.045, 0.22)], [(-0.1, 0.15), (-0.035, 0.15), (-0.045, 0.22), (-0.1, 0.2)]]
    out += on([extrude(q, 0.006, 0x6f9fe0, shade=(1, 1)) for q in shape], (0.745, BOARD_Y + 0.002, 1.555), roll=12)
    return out


def vise():
    x = 0.64
    out = [rbox((0.2, 0.2, 0.05), (x, -0.28, TOP + 0.022), RED, 0.015, 1),
           rbox((0.14, 0.2, 0.08), (x, -0.29, TOP + 0.08), RED, 0.025, 1)]
    for y, s in ((-0.215, -1), (-0.355, 1)):
        out.append(rbox((0.25, 0.07, 0.14), (x, y, TOP + 0.14), RED, 0.022, 1))
        out.append(rbox((0.26, 0.03, 0.045), (x, y + s * 0.028, TOP + 0.222), SILVER, 0.008, 1))
    out.append(sweep([(x, -0.3, TOP + 0.11), (x, -0.215, TOP + 0.11)], 0.026, SILVER, 8))
    out += on(turned([(0.048, 0), (0.048, 0.035), (0.032, 0.05)], METAL, 14), (x, -0.385, TOP + 0.11))
    a, b = Vector((x - 0.16, -0.425, TOP + 0.11)), Vector((x + 0.16, -0.425, TOP + 0.11))
    out.append(sweep([a, b], 0.016, SILVER, 8))
    for p in (a, b):
        out.append(rbox((0.04, 0.045, 0.045), p, SILVER, 0.012, 1))
    # má kẹp chữ C ôm mép bàn, trục vít dọc, tay vặn ngang
    out += [rbox((0.075, 0.022, 0.15), (x, -0.439, TOP - 0.05), RED, 0.007, 1),
            rbox((0.075, 0.1, 0.03), (x, -0.4, TOP + 0.01), RED, 0.008, 1),
            rbox((0.075, 0.11, 0.03), (x, -0.395, TOP - 0.11), RED, 0.008, 1),
            sweep([(x, -0.375, TOP - 0.16), (x, -0.375, TOP - 0.075)], 0.017, SILVER, 8),
            sweep([(x, -0.375, TOP - 0.09), (x, -0.375, TOP - 0.068)], 0.033, METAL, 10),
            sweep([(x - 0.045, -0.375, TOP - 0.148), (x + 0.045, -0.375, TOP - 0.148)], 0.012, SILVER, 6)]
    for s in (-1, 1):
        out.append(rbox((0.028, 0.032, 0.032), (x + s * 0.045, -0.375, TOP - 0.148), SILVER, 0.008, 1))
    return out


HEAD, DIR = Vector((-0.63, -0.21, 1.235)), Vector((0.3, -0.32, -0.9)).normalized()
SHADE = 1.5


def lamp():
    base, elbow, neck = Vector((-0.89, 0.07, TOP + 0.05)), Vector((-0.925, 0.09, 1.43)), HEAD - DIR * 0.07
    out = [rbox((0.11, 0.11, 0.07), (base.x, base.y, TOP + 0.03), ORANGE, 0.02, 1), rbox((0.035, 0.09, 0.14), (-0.956, 0.06, TOP - 0.03), METAL, 0.01, 1),
           sweep([base, elbow], 0.026, METAL, 8), sweep([elbow, neck], 0.026, METAL, 8), sweep([neck, HEAD], 0.026, METAL, 8)]
    for p in (elbow, neck):
        out += on(disc(0.05, 0.07, ORANGE, 16), (p.x, p.y + 0.035, p.z))
    shade = [(0.028, -0.028), (0.046, -0.008), (0.052, 0.028), (0.104, 0.112), (0.092, 0.118), (0.04, 0.044), (0.001, 0.04)]
    bulb = [(0.022, 0.038), (0.046, 0.068), (0.05, 0.092), (0.036, 0.116), (0.001, 0.13)]
    big = lambda profile: [(a * SHADE, b * SHADE) for a, b in profile]
    out += aim(turned(big(shade), ORANGE, 24, angle=45), HEAD, DIR)
    glow = aim(turned(big(bulb), 0xffffff, 14, angle=60, shade=(1, 1)), HEAD, DIR)
    return out, glow


def work():
    """Bản vẽ xanh dán băng keo và mũi khoan đang lắp dở."""
    w = 0xf4f8ff
    sheet = [plate(0.55, 0.36, 0.005, PAPER, 0.006, 0, k=2),
             ink([(-0.22, -0.11), (0.02, -0.11), (0.02, 0.1), (-0.22, 0.1), (-0.22, -0.11), (-0.19, -0.11)], 0.016, w, -0.005),
             ink([(0.07, -0.02), (0.22, 0.04), (0.07, 0.11), (0.07, -0.02), (0.1, -0.01)], 0.016, w, -0.005),
             dash(0.06, -0.09, 0.23, -0.09, 0.016, w, -0.005)]
    sheet += tape(0.12, 0.05, -0.25, 0.155, -0.006, CREAM, roll=42, note=False) + tape(0.12, 0.05, 0.25, -0.155, -0.006, CREAM, seed=3, roll=38, note=False)
    out = on(sheet, (-0.14, -0.15, TOP - 0.001), 'top', roll=7)
    # mũi khoan nằm ngang: chuôi, vòng vàng, nón có rãnh xoắn
    at, d = Vector((-0.27, -0.14, TOP + 0.152)), Vector((1, -0.42, 0)).normalized()
    bit = [turned([(0.04, -0.075), (0.04, 0.0)], METAL, 12), turned([(0.085, 0.0), (0.085, 0.07), (0.07, 0.085)], YELLOW, 20, bottom=True),
           turned([(0.072, 0.08), (0.001, 0.34)], SILVER, 20)]
    helix = []
    for i in range(31):
        t = i / 30
        r, a = 0.072 * (1 - t) + 0.004, t * math.tau * 2.5
        helix.append((r * math.cos(a), -(0.085 + 0.24 * t), r * math.sin(a)))
    bit.append(sweep(helix, lambda t: 0.017 * (1 - t) + 0.006, METAL, 6))
    bit = aim(bit, (0, 0, 0), d)
    for o in bit:
        o.matrix_basis = Matrix.Translation(at + Vector((0, 0, 0.018))) @ Matrix.Scale(1.2, 4) @ o.matrix_basis
    for along, radius in ((0.045, 0.102), (0.235, 0.05)):
        h, w, low = 0.17, radius + 0.012, 0.17 - 1.414 * radius
        side = [extrude([(k * a, b) for a, b in ((0, 0), (w, 0), (w, low + w), (0, low))][::k], 0.045, ORANGE, 0.0225) for k in (1, -1)]
        out += aim(side, Vector((at.x, at.y, TOP + 0.003)) + d * along, d)
    return out + bit


def bolt(at, turn, stand=False):
    """Ốc to: mũ sáu cạnh và thân."""
    if stand:
        return on([turned([(0.052, 0), (0.052, 0.04)], METAL, 6), turned([(0.026, 0.037), (0.026, 0.13), (0.015, 0.14)], SILVER, 8)], (at[0], at[1], TOP - 0.001), 'top')
    d = Vector((math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0))
    return aim([turned([(0.048, 0), (0.048, 0.042)], METAL, 6), turned([(0.025, 0.038), (0.025, 0.145), (0.015, 0.155)], SILVER, 8)],
               Vector((at[0], at[1], TOP + 0.041)), d)


def mug(x, y):
    """Cốc men trắng viền xanh, quai quay ra trước bên trái."""
    white = 0xf4f6f2
    body = on(turned([(0.052, 0), (0.062, 0.012), (0.062, 0.125), (0.05, 0.125), (0.048, 0.04), (0.001, 0.04)], white, 16), (x, y, TOP - 0.001), 'top')
    rim = sweep([(x + 0.058 * math.cos(math.tau * i / 16), y + 0.058 * math.sin(math.tau * i / 16), TOP + 0.126) for i in range(16)], 0.01, BLUE, 6, closed=True)
    u = Vector((-0.8, -0.6, 0))
    ear = pipe([Vector((x, y, TOP + z)) + u * r for r, z in ((0.058, 0.102), (0.1, 0.095), (0.104, 0.05), (0.058, 0.034))], 0.012, BLUE, 6, 2)
    return body + [rim, ear]


def bench():
    light, glow = lamp()
    return {'bench': finish([table(), legs(), cabinet(), shelf(), board(), rail(), tools(), vise(), light, work(),
                             bolt((0.41, -0.27), 200), bolt((0.45, -0.04), 120), bolt((0.27, -0.09), 0, True), mug(-0.77, -0.27)]), 'benchGlow': glow}


def build():
    return bench()
