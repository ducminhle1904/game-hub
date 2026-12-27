"""Khoang ngủ: khoang cứu sinh `podOut` đã đáp êm. Mẫu thật: khoang Soyuz sau khi đáp, cửa tàu lặn tròn.

Giữ kiểu của podOut: thân kem, dải cam, đáy chắn nhiệt sẫm, hai cụm đẩy xanh bên hông. Gốc ở tâm đáy, cửa nhìn ra -Y. Mét.
| Khối lớn   | cỡ                           | chạm vào      | màu               |
| thân cầu   | r 1,6, tâm z 1,6, mặt cửa dẹt| đáy chắn nhiệt| kem, dải cam      |
| đáy        | z 0,1 – 0,5                  | thân          | xám sẫm, loang nâu|
| bốn chân   | bàn chân r 0,17 chạm đất     | thân          | cam, thép         |
| vành cửa   | r 0,98, tâm z 1,45           | thân          | cam               |
| lòng buồng | r 0,82, sâu 0,9, sàn z 0,72   | sau vành      | kem ấm            |
| giường     | 1,1 × 0,6 trên hai hộc đỡ     | sàn           | gỗ, kem, chăn xanh|
| cánh cửa   | r 0,74, mở gập sang trái     | bản lề        | xanh, vành cam    |
| hai bậc    | rộng 0,8                     | thanh đỡ      | thép, mép cam     |
| nóc        | nắp dù, dây buộc, ăng ten    | thân          | xanh, đỏ          |
Dấu người dùng: tấm vá ở vai trái, khăn vắt trên tay vịn, đôi ủng cạnh bậc, số 04 to bên hông.
"""
from _kit import *
import bmesh

ORANGE, CREAM, NAVY, RED, TEAL = 0xe8833a, 0xefe2c4, 0x2b457a, 0xd9503f, 0x4fc3c0
BLUE, METAL, SHIELD, BURNT, BOOT = 0x3f74c4, 0x7c869c, 0x55505c, 0x8a5a3c, 0x9c5a34
R, CZ, N, FLAT, DZ = 1.6, 1.6, 32, 1.45, 1.45
HOLE, IN, FLOOR, BACK = 0.87, 0.82, 0.72, -0.55
WALL, WOOD = 0xffe3b8, 0xa8703f


def rad(z, off=0.0):
    return math.sqrt(R * R - (z - CZ) ** 2) + off


def sph(az, z, off=0.0):
    """Điểm trên thân: az độ tính từ mặt trước, dương là sang phải."""
    a, r = math.radians(az), rad(z, off)
    return Vector((r * math.sin(a), -r * math.cos(a), z))


def flatten(rings):
    def k(i, j):
        y = rings[j][0] * math.sin(math.tau * i / N)
        return FLAT / -y if y < -FLAT else 1.0
    return k


def tumble(o, at, direction):
    """Xoay khối dựng theo trục +Z cho trục đó chỉ theo direction."""
    o.matrix_basis = Matrix.Translation(at) @ Vector((0, 0, 1)).rotation_difference(Vector(direction)).to_matrix().to_4x4() @ o.matrix_basis
    return o


def cut(o):
    """Khoét lỗ tròn mặt trước: bỏ mặt nằm trọn trong lỗ, đỉnh lọt vào thì đẩy ra mép (vành cửa che mép)."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    inside = lambda v: v.co.y < 0 and math.hypot(v.co.x, v.co.z - DZ) < HOLE
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(inside(v) for v in f.verts)], context='FACES')
    for v in bm.verts:
        if inside(v):
            d = math.hypot(v.co.x, v.co.z - DZ)
            v.co.x, v.co.z = v.co.x * HOLE / d, DZ + (v.co.z - DZ) * HOLE / d
    bm.to_mesh(o.data)
    bm.free()
    return o


def seam(z):
    """Đường ghép vỏ, đứt ở chỗ lỗ cửa."""
    pts = [sph(360 * i / 48, z, 0.005) for i in range(48)]
    pts = [Vector((p.x, max(p.y, -FLAT), p.z)) for p in pts]
    hid = [p.y < 0 and math.hypot(p.x, p.z - DZ) < 0.9 for p in pts]
    if not any(hid):
        return sweep(pts[::2], 0.024, METAL, 4, closed=True)
    start = max(i for i in range(48) if hid[i]) + 1
    run = [pts[(start + i) % 48] for i in range(48) if not hid[(start + i) % 48]]
    return sweep(run[::2] + [run[-1]], 0.024, METAL, 4)


def hull():
    zs = [0.45, 0.6, 0.78, 1.14, 1.6, 2.2, 2.5, 2.75, 2.95, 3.08]
    rings = [(rad(z), z) for z in zs]
    o = [cut(lathe(rings, N, lambda k, c: ORANGE if k // N == 2 else CREAM, bumps=flatten(rings), angle=50, shade=(0.9, 1.08)))]
    under = [(0.55, 0.1), (0.95, 0.18), (1.2, 0.36), (1.22, 0.45), (1.1, 0.5)]
    rnd = random.Random(8)
    burnt = [rnd.random() < 0.3 for _ in range(N * 6)]
    o.append(lathe(under, N, lambda k, c: BURNT if burnt[k % len(burnt)] else SHIELD, bottom=True, angle=40))
    o += [seam(z) for z in (0.78, 2.2, 2.75)]
    for s in (-1, 1):
        o.append(rbox((0.24, 0.68, 0.6), (s * 1.52, 0.12, 1.08), NAVY, 0.08, 2))
        o += [tumble(lathe([(0.07, 0), (0.12, 0.14)], 10, METAL, top=False, bottom=True), (s * 1.52, 0.12 + d, 0.82), (s * 0.25, 0, -1)) for d in (-0.17, 0.17)]
    return o


def chamber():
    """Lòng khoang: vách cong, sàn phẳng, vách sau có kệ; mặt quay vào trong. Ống bọc ngoài nối vành với thân."""
    a0 = math.asin((FLOOR - DZ) / IN)
    arc = [(IN * math.cos(a), DZ + IN * math.sin(a)) for a in (a0 + (math.pi - 2 * a0) * i / 24 for i in range(25))]
    n, front = len(arc), -1.5
    v = [(x, front, z) for x, z in arc] + [(x, BACK, z) for x, z in arc]
    o = [mesh(v, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], WALL, angle=50, shade=(0.95, 1.08)),
         mesh(v, [tuple(n + i for i in range(n))], 0xf2cf9a, shade=(0.95, 1.08))]
    w = arc[0][0]
    o.append(mesh([(-w, -1.63, FLOOR), (w, -1.63, FLOOR), (w, BACK, FLOOR), (-w, BACK, FLOOR)], [(0, 1, 2, 3)], 0xc59a6a, shade=(1, 1)))
    ring = [(0.9 * math.cos(math.tau * i / 24), DZ + 0.9 * math.sin(math.tau * i / 24)) for i in range(24)]
    v = [(x, -1.44, z) for x, z in ring] + [(x, -0.95, z) for x, z in ring]
    o.append(mesh(v, [(i, 24 + i, 24 + (i + 1) % 24, (i + 1) % 24) for i in range(24)], CREAM, angle=50))
    # kệ: ba cuốn sách tựa nghiêng, cốc có quai; ảnh hành tinh viền trắng trên vách
    y = BACK - 0.09
    o.append(rbox((0.6, 0.18, 0.05), (-0.3, y, 1.48), WOOD, 0.012, 1))
    for x, h, col, lean in ((-0.5, 0.26, BLUE, 0.0), (-0.41, 0.23, RED, -0.28), (-0.31, 0.21, TEAL, -0.5)):
        o.append(box((0.07, 0.13, h), (x, y, 1.5 + h / 2), col, rot=(0, lean, 0)))
    o += [lathe([(0.065, 0), (0.075, 0.14)], 10, CREAM, at=(-0.12, y, 1.5)),
          sweep([(-0.05, y, 1.52 + 0.1 * j / 4 + 0.0) if j in (0, 4) else (-0.05 + 0.06 * math.sin(math.pi * j / 4), y, 1.52 + 0.1 * j / 4) for j in range(5)], 0.015, CREAM, 6)]
    o.append(rbox((0.4, 0.02, 0.38), (0.2, BACK - 0.01, 1.76), 0xffffff, 0.004, 1))
    o.append(rbox((0.32, 0.01, 0.3), (0.2, BACK - 0.025, 1.76), NAVY, 0.002, 1))
    o.append(turned([(0.085, 0), (0.085, 0.008), (0.06, 0.016)], ORANGE, 16, x=0.2, z=1.76, y=BACK - 0.028))
    o.append(sweep([(0.2 + 0.135 * math.cos(math.tau * i / 14), BACK - 0.05 + 0.012 * math.sin(math.tau * i / 14), 1.76 + 0.045 * math.sin(math.tau * i / 14) + 0.04 * math.cos(math.tau * i / 14)) for i in range(14)], 0.012, CREAM, 4, closed=True))
    # giá đèn ống trên trần, đế đèn vách sau
    o += [rbox((0.07, 0.09, 0.2), (x, -1.2, DZ + IN - 0.11), METAL, 0.012, 1) for x in (-0.36, 0.36)]
    o.append(turned([(0.13, 0), (0.13, 0.03)], METAL, 16, x=0.5, z=1.36, y=BACK))
    return o


def bunk():
    """Giường sát hai vách: hộc gỗ đặc chạm sàn có hai ngăn kéo, nệm dày, gối to, chăn xanh rủ hai nếp."""
    a0 = math.asin((FLOOR - DZ) / IN)
    a1 = math.asin((1.0 - DZ) / IN)
    right = [(IN * math.cos(a) - 0.004, DZ + IN * math.sin(a)) for a in (a0 + (a1 - a0) * i / 5 for i in range(6))]
    o = [extrude(right + [(-x, z) for x, z in reversed(right)], 0.68, WOOD, y=-0.57, back=False, shade=(0.95, 1.08))]
    for x in (-0.2, 0.2):
        o += [rbox((0.33, 0.03, 0.17), (x, -1.26, 0.83), 0xc88f52, 0.012, 1), rbox((0.13, 0.04, 0.04), (x, -1.29, 0.85), CREAM, 0.012, 1)]
    o += [rbox((1.4, 0.68, 0.14), (0, -0.91, 1.07), CREAM, 0.06, 1), rbox((0.46, 0.5, 0.2), (-0.44, -0.94, 1.2), 0xffffff, 0.095, 1),
          rbox((0.9, 0.7, 0.08), (0.24, -0.93, 1.16), BLUE, 0.035, 1), rbox((0.11, 0.72, 0.1), (-0.2, -0.93, 1.165), TEAL, 0.03, 1)]
    # tấm chăn rủ trước hộc, hai nếp to
    nx, x0, x1 = 16, 0.03, 0.69
    fold = lambda t: 0.075 * math.sin(math.tau * t) ** 2
    v = []
    for j, (z, k, back) in enumerate(((1.19, 0.0, -1.27), (1.1, 0.6, -1.3), (0.91, 1.0, -1.3))):
        for i in range(nx + 1):
            t = i / nx
            v.append((x0 + (x1 - x0) * t * (1 - 0.06 * j), back - k * fold(t), z + (0.04 * math.cos(2 * math.tau * t) if j == 2 else 0)))
    f = [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(2) for i in range(nx)]
    o.append(mesh(v, f, BLUE, angle=60, shade=(0.9, 1.1)))
    return o


def legs():
    o = []
    for az in (42, 135, 225, 318):
        a = math.radians(az)
        out = Vector((math.sin(a), -math.cos(a), 0))
        foot = out * 1.5 + Vector((0, 0, 0.14))
        top, low = sph(az, 1.12, -0.05), sph(az, 0.55, -0.08)
        mid = top.lerp(foot, 0.55)
        o += [sweep([top, mid], 0.145, ORANGE, 8), sweep([mid, foot], 0.09, STEEL, 8), sweep([low, mid], 0.075, STEEL, 6),
              sweep([top.lerp(foot, 0.5), top.lerp(foot, 0.62)], 0.175, NAVY, 8),
              lathe([(0.26, 0), (0.26, 0.08), (0.14, 0.18)], 12, ORANGE, at=(foot.x, foot.y, 0), bottom=True, angle=40)]
    return o


def door():
    # vành dày
    o = [turned([(0.98, 0), (0.98, 0.16), (0.93, 0.22), (0.84, 0.22), (0.8, 0.17), (0.8, 0.0)], ORANGE, N, z=DZ, y=-1.43, top=False, angle=40)]
    # cánh cửa mở gập về bên trái, mặt trong có tay quay
    az = -59
    a = math.radians(az)
    out = Vector((math.sin(a), -math.cos(a), 0))
    c = out * 1.64 + Vector((0, 0, DZ))
    leaf = [turned([(0.74, -0.06), (0.74, 0.05), (0.68, 0.09), (0.6, 0.06)], ORANGE, 24, angle=40), turned([(0.62, 0.02), (0.6, 0.09), (0.4, 0.12)], BLUE, 24)]
    leaf += [torus(0.27, 0.035, CREAM, 16, 4, y=-0.21), turned([(0.09, 0.1), (0.09, 0.22), (0.06, 0.25)], RED, 10)]
    leaf += [sweep([(0, -0.21, 0), (0.27 * math.cos(t), -0.21, 0.27 * math.sin(t))], 0.024, CREAM, 6) for t in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6)]
    turn = Matrix.Translation(c) @ Matrix.Rotation(a, 4, 'Z')
    for p in leaf:
        p.matrix_basis = turn @ p.matrix_basis
    o += leaf
    # bản lề to: hai tay nối vành với mép sau cánh
    for dz in (-0.42, 0.42):
        side = Vector((-out.y, out.x, 0))  # hướng về phía mép cánh gần cửa
        edge = c + side * 0.5 + Vector((0, 0, dz))
        pin = Vector((-0.9, -1.56, DZ + dz))
        o += [sweep([pin, edge - out * 0.03], 0.07, METAL, 6), sweep([pin - Vector((0, 0, 0.11)), pin + Vector((0, 0, 0.11))], 0.085, STEEL, 8, angle=40)]
    return o


def windows():
    o, g = [], []
    for az in (-47, 47):
        p = sph(az, 2.42)
        n = (p - Vector((0, 0, CZ))).normalized()
        for prof, col, keep in (([(0.33, -0.05), (0.33, 0.07), (0.28, 0.1), (0.23, 0.08), (0.23, 0.0)], NAVY, o), ([(0.24, 0.02), (0.24, 0.05)], 0xffffff, g)):
            x = lathe(prof, 16, col, top=keep is g, shade=(1, 1), angle=40)
            keep.append(tumble(x, p, n))
    return o, g


def cheek(x, t=0.07):
    """Má thang liền từ vành cửa xuống đất."""
    side = [(-1.86, 0.0), (-1.66, 0.0), (-1.3, 0.55), (-1.45, 0.72), (-1.64, 0.66)]
    n = len(side)
    v = [(x + dx, y, z) for dx in (-t / 2, t / 2) for y, z in side]
    f = [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh(v, f, METAL, angle=30)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    return o


def steps():
    o = [cheek(-0.43), cheek(0.43)]
    for y, z, d in ((-1.71, 0.19, 0.26), (-1.55, 0.43, 0.24)):
        o += [rbox((0.82, d, 0.08), (0, y, z), STEEL, 0.02, 1), rbox((0.82, 0.06, 0.1), (0, y - d / 2, z), ORANGE, 0.02, 1)]
    # tay vịn: bắt vào má thang, cong liền lên, cắm vào thân bằng mặt bích
    path = [(0.47, -1.68, 0.22), (0.7, -1.62, 0.55), (0.93, -1.54, 0.92), (1.06, -1.5, 1.09), (1.18, -1.5, 1.11), (1.3, -1.48, 1.13),
            (1.35, -1.34, 1.17), (1.29, -1.14, 1.24), (1.19, -0.99, 1.25)]
    o.append(pipe(path, 0.052, STEEL, 6, 3))
    o.append(sweep([(0.45, -1.68, 0.22), (0.52, -1.68, 0.22)], 0.115, NAVY, 10, angle=40))
    end = sph(50, 1.25)
    n = (end - Vector((0, 0, CZ))).normalized()
    o.append(sweep([end - n * 0.04, end + n * 0.07], 0.14, NAVY, 12, angle=40))
    y, z = -1.5, 1.1
    o.append(strap([(y + 0.11, z - 0.3), (y + 0.075, z), (y, z + 0.078), (y - 0.078, z), (y - 0.09, z - 0.5)], 0.18, RED, x=1.17, t=0.018))
    for dz in (0.34, 0.43):
        o.append(rbox((0.19, 0.02, 0.04), (1.17, y - 0.108, z - dz), CREAM, 0.005, 1))
    return o


def boots():
    o = []
    for x, y, yaw in ((-0.575, -1.66, -0.04), (-0.8, -1.62, -0.24)):
        parts = [rbox((0.22, 0.36, 0.07), (0, -0.04, 0.035), NAVY, 0.025, 1), rbox((0.2, 0.32, 0.15), (0, -0.035, 0.13), BOOT, 0.065, 1),
                 lathe([(0.1, 0.15), (0.11, 0.42)], 10, BOOT, at=(0, 0.04, 0), top=False, angle=40),
                 sweep([(0.11 * math.cos(math.tau * i / 10), 0.04 + 0.11 * math.sin(math.tau * i / 10), 0.42) for i in range(10)], 0.028, CREAM, 4, closed=True),
                 lathe([(0.1, 0.38), (0.001, 0.381)], 10, 0x2a2e3a, at=(0, 0.04, 0), top=False)]
        for p in parts:
            p.matrix_basis = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(yaw, 4, 'Z') @ p.matrix_basis
        o += parts
    return o


def number():
    """Số 04 uốn theo thân."""
    zero = [(-0.17 * math.sin(math.tau * i / 10), 0.27 * math.cos(math.tau * i / 10)) for i in range(11)]
    four = [[(0.08, -0.27), (0.08, 0.27), (-0.18, -0.09), (0.19, -0.09)]]
    o = []
    for dx, strokes in ((-0.25, [zero]), (0.26, four)):
        for s in strokes:
            pts = []
            for (x0, z0), (x1, z1) in zip(s, s[1:]):
                for j in range(1 if len(s) > 5 else 4):
                    u, v = dx + x0 + (x1 - x0) * j / (1 if len(s) > 5 else 4), z0 + (z1 - z0) * j / (1 if len(s) > 5 else 4)
                    pts.append(sph(66 + math.degrees(u / 1.6), 1.68 + v, 0.012))
            pts.append(sph(66 + math.degrees((dx + s[-1][0]) / 1.6), 1.68 + s[-1][1], 0.012))
            o.append(sweep(pts, 0.05, NAVY, 4))
    return o


def roof():
    # cửa nóc dày, tay nắm to
    o = [lathe([(0.66, 2.98), (0.64, 3.08), (0.5, 3.1)], 24, ORANGE, angle=40),
         lathe([(0.48, 3.08), (0.48, 3.23), (0.42, 3.28)], 24, BLUE, angle=40),
         pipe([(-0.25, 0, 3.26), (-0.21, 0, 3.35), (0, 0, 3.355), (0.21, 0, 3.35), (0.25, 0, 3.26)], 0.045, CREAM, 8, 3)]
    o += [sweep([(0.3, 0.2, 3.12), (0.3, 0.2, 3.33)], 0.028, STEEL, 6), lathe([(0.001, -0.08), (0.06, -0.05), (0.08, 0), (0.06, 0.05), (0.001, 0.07)], 10, RED, at=(0.3, 0.2, 3.33), top=False, angle=80)]
    return o


def shoulder_patch():
    """Tấm vá chữ nhật bo góc ôm vai trái, bốn đinh to."""
    ring = []
    for i in range(32):
        a = math.tau * (i + 0.5) / 32
        c, s = math.cos(a), math.sin(a)
        ring.append((math.copysign(abs(c) ** 0.4, c), math.copysign(abs(s) ** 0.4, s)))
    loops = [(0.34, 0.042), (0.68, 0.042), (0.93, 0.042), (1.0, 0.03), (1.02, -0.012)]
    at = lambda u, v, off: sph(-78 + 16 * u, 2.4 + 0.27 * v, off)
    n = len(ring)
    verts = [at(u * k, v * k, off) for k, off in loops for u, v in ring] + [at(0, 0, 0.042)]
    f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(len(loops) - 1) for i in range(n)]
    f += [(len(verts) - 1, (i + 1) % n, i) for i in range(n)]
    o = [mesh(verts, f, 0xd2b886, angle=50, shade=(1, 1))]
    bm = bmesh.new()
    bm.from_mesh(o[0].data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o[0].data)
    bm.free()
    for u in (-0.66, 0.66):
        for v in (-0.62, 0.62):
            q = at(u, v, 0.03)
            d = (q - Vector((0, 0, CZ))).normalized()
            o.append(sweep([q, q + d * 0.045], 0.05, NAVY, 8, angle=40))
    return o


def scorch():
    """Vệt cháy sém loang lên không đều tới khoảng z 0,9."""
    n, rnd = 32, random.Random(21)
    tops = [0.72 + 0.22 * rnd.random() if i % 2 else 0.56 + 0.08 * rnd.random() for i in range(n)]
    o, v, f = [], [], []
    for i in range(n + 1):
        az = 360 * i / n
        for t in (0, 0.5, 1):
            v.append(sph(az, 0.46 + (tops[i % n] - 0.46) * t, 0.014))
    for i in range(n):
        if 40 <= 360 * (i + 0.5) / n <= 320:
            f += [(3 * i + j, 3 * i + 3 + j, 3 * i + 4 + j, 3 * i + 1 + j) for j in range(2)]
    return [mesh(v, f, lambda k, c: 0x4a2e26 if c.z < 0.6 else 0x7a4a32, angle=60, shade=(1, 1))]


def plate_patch():
    """Tấm ốp vá ở hông trái, bốn đinh to."""
    v = [sph(-118 + 26 * i / 4, 1.48 + 0.5 * j / 3, 0.008) for j in range(4) for i in range(5)]
    f = [(j * 5 + i, j * 5 + i + 1, j * 5 + i + 6, j * 5 + i + 5) for j in range(3) for i in range(4)]
    o = [mesh(v, f, 0x8fc7c0, angle=50, shade=(1, 1))]
    edge = [v[i] for i in range(5)] + [v[j * 5 + 4] for j in (1, 2, 3)] + [v[15 + i] for i in (3, 2, 1, 0)] + [v[j * 5] for j in (2, 1)]
    o.append(sweep([Vector(q) for q in edge], 0.04, METAL, 6, closed=True))
    for az in (-114, -96):
        for z in (1.56, 1.9):
            q = sph(az, z, -0.004)
            n = (q - Vector((0, 0, CZ))).normalized()
            o.append(sweep([q, q + n * 0.04], 0.045, CREAM, 8, angle=40))
    return o


def build():
    win, glow = windows()
    o = flat(hull(), legs(), door(), win, steps(), boots(), number(), roof(), chamber(), bunk(), scorch(), plate_patch(), shoulder_patch())
    glow.append(sweep([(-0.36, -1.2, DZ + IN - 0.23), (0.36, -1.2, DZ + IN - 0.23)], 0.055, 0xffffff, 8))
    glow.append(turned([(0.09, 0.03), (0.07, 0.07), (0.001, 0.085)], 0xffffff, 14, x=0.5, z=1.36, y=BACK, shade=(1, 1)))
    return {'pod': finish(o, ground=True), 'podGlow': glow}
