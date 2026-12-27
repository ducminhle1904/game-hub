"""Nhà vườn khung vòm trắc địa, để rỗng nhìn thấu vào cây. Mẫu thật: nhà kính geodesic của dự án Eden, nhà vườn sau nhà.

Gốc ở tâm đáy, cửa quay ra -Y. Mét.
| Khối lớn  | cỡ                        | chạm vào            | màu              |
| tường đế  | r 2,2, cao 0,5            | đất                 | kem, vành cam    |
| khung vòm | 2V, r 2,2, đỉnh z 2,9     | tường đế            | kem, nút xanh    |
| ô kính    | bảy ô liền ở mái sau      | khung               | xanh nhạt        |
| cửa       | 1,1 × 1,9, mái cong, cánh cửa vườn | khung, đất, hai nút vòm | cam, kem, xanh ngọc |
| luống     | ba luống, cây cao tới 1,8 | đất                 | xanh, đỏ, cam    |
| đèn trồng | hai thanh 1,6             | dây treo lên đỉnh   | thép             |
| hông      | thùng nước, bình tưới, chồng chậu | đất, máng vào khung | xanh, thép, đất nung |
Dấu người dùng: bình tưới để quên, chồng chậu xếp lệch, dây leo bò ra ngoài.
"""
from _kit import *

ORANGE, CREAM, NAVY, RED, YELLOW, TEAL = 0xe8833a, 0xefe2c4, 0x2b457a, 0xd9503f, 0xf2c14e, 0x4fc3c0
BLUE, METAL, CLAY, GLASS, WOOD, SOIL = 0x3f7fd0, 0x7c869c, 0xc4673f, 0xbfeee0, 0xa86a3c, 0x6b4a34
DARKWOOD, LEAF, LIME, DEEP = 0x8a5230, 0x4fae45, 0x9ad94a, 0x2f8a55
R, RZ, BASE, WALL = 2.2, 2.4, 0.5, 2.19  # WALL: mặt ngoài tường; đồ hông nằm giữa tường và vòng va chạm r 2,5
DOOR, DY = 0.55, -2.2  # nửa bề ngang cửa, mặt cửa
RIM = 0xe6bd7e


def polar(a, r, z):
    return Vector((r * math.cos(math.radians(a)), r * math.sin(math.radians(a)), z))


def geodesic():
    """Đỉnh, cạnh, mặt của nửa khối hai mươi mặt chia đôi (toạ độ thế giới)."""
    lat = math.degrees(math.atan(0.5))
    unit = lambda la, az: Vector((math.cos(math.radians(la)) * math.cos(math.radians(az)), math.cos(math.radians(la)) * math.sin(math.radians(az)), math.sin(math.radians(la))))
    top = Vector((0, 0, 1))
    U = [unit(lat, -90 + 72 * k) for k in range(5)]
    L = [unit(-lat, -54 + 72 * k) for k in range(5)]
    big = []
    for k in range(5):
        j = (k + 1) % 5
        big += [(top, U[k], U[j]), (U[k], L[k], U[j]), (U[j], L[k], L[j])]
    V, faces, at = [], [], {}

    def idx(p):
        key = tuple(round(c, 4) for c in p)
        if key not in at:
            at[key] = len(V)
            V.append(Vector((p.x * R, p.y * R, BASE + p.z * RZ)))
        return at[key]

    for a, b, c in big:
        ab, bc, ca = [(p + q).normalized() for p, q in ((a, b), (b, c), (c, a))]
        for f in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)):
            if min(p.z for p in f) > -0.01:
                faces.append(tuple(idx(p) for p in f))
    edges = sorted({tuple(sorted((f[i], f[(i + 1) % 3]))) for f in faces for i in range(3)})
    return V, edges, faces


def node(p, r=0.1, color=NAVY):
    return lathe([(0.001, -r), (r * 0.9, -r * 0.45), (r * 0.9, r * 0.45), (0.001, r)], 6, color, tuple(p), top=False, angle=50)


def frame_dome():
    V, edges, faces = geodesic()
    inside = lambda p: p.y < -0.9 and abs(p.x) < DOOR + 0.04 and p.z < 2.0  # ô cửa
    keep = [(a, b) for a, b in edges if not any(inside(V[a].lerp(V[b], t / 8)) for t in range(9))]
    waist = lambda a, b: all(1.5 < V[i].z < 1.8 for i in (a, b))  # vành ngang giữa vòm
    o = [sweep([V[a], V[b]], 0.075 if waist(a, b) else 0.05, CREAM, 4, cap=False, shade=(1, 1.08)) for a, b in keep]
    o += [node(V[i]) for i in sorted({i for e in keep for i in e})]
    # ô kính đục: một mảng liền ở mái sau
    mid = lambda f: sum((V[i] for i in f), Vector()) / 3
    order = sorted(faces, key=lambda f: (mid(f) - Vector((0, 1.5, 2.45))).length)
    for f in order[:7]:
        c = mid(f)
        out = [c.lerp(V[i], 0.97) for i in f]
        n = (out[1] - out[0]).cross(out[2] - out[0]).normalized()
        if n.dot(c - Vector((0, 0, BASE))) < 0:
            out, n = out[::-1], -n
        v = [p - n * 0.015 for p in out] + [p + n * 0.015 for p in out]
        o.append(mesh(v, [(2, 1, 0), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], GLASS, angle=20, shade=(1, 1.1)))
    return o, V, keep


def near(V, x, y, z):
    return min(V, key=lambda p: (p - Vector((x, y, z))).length)


def door(V):
    h = 1.96
    path = [(-DOOR, DY, 0)] + [(x, DY, z) for x, z in ((-DOOR, h - 0.2), (-DOOR + 0.06, h - 0.06), (-DOOR + 0.2, h), (DOOR - 0.2, h), (DOOR - 0.06, h - 0.06), (DOOR, h - 0.2))] + [(DOOR, DY, 0)]
    o = [sweep(path, 0.066, ORANGE, 8), rbox((DOOR * 2, 0.24, 0.07), (0, DY + 0.02, 0.035), METAL, 0.015, 1)]
    return o + canopy(V, h) + door_leaf()


def canopy(V, h):
    """Mái cửa ngắn: tấm cong mỏng từ xà cửa vào đúng hai nút vòm gần nhất."""
    a, b = near(V, -1.2, -1.45, 1.75), near(V, 1.2, -1.45, 1.75)
    nu, nv = 10, 4

    def at(u, v):
        front = Vector(((2 * u - 1) * DOOR, DY, h - 0.05 + 0.1 * math.sin(math.pi * u)))
        back = a.lerp(b, u) + Vector((0, 0, 0.46 * math.sin(math.pi * u)))
        return front.lerp(back, v)

    top = [at(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    w, n = nu + 1, len(top)
    f = []
    for j in range(nv):
        for i in range(nu):
            q = (j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i)
            f += [q, tuple(n + k for k in q[::-1])]
    ring = [i for i in range(w)] + [j * w + nu for j in range(1, nv + 1)] + [nv * w + i for i in range(nu - 1, -1, -1)] + [j * w for j in range(nv - 1, 0, -1)]
    f += [(p, n + p, n + q, q) for p, q in zip(ring, ring[1:] + ring[:1])]
    o = [mesh(top + [p - Vector((0, 0, 0.03)) for p in top], f, ORANGE, angle=40, shade=(1, 1.12))]
    o += [sweep([at(u, j / nv) for j in range(nv + 1)], 0.038, ORANGE, 6) for u in (0, 1)]
    return o + [node(a, 0.11), node(b, 0.11)]


def door_leaf():
    """Cửa vườn: khung kem mảnh, ván xanh ngọc ở dưới, trên trống có đố chữ thập, mở vào trong."""
    w, z0, mid, z1 = 2 * DOOR - 0.13, 0.1, 0.7, 1.84
    leaf = [sweep([(0, 0, z0), (w, 0, z0), (w, 0, z1), (0, 0, z1)], 0.038, CREAM, 6, closed=True),
            sweep([(0, 0, mid), (w, 0, mid)], 0.038, CREAM, 6, cap=False),
            sweep([(w / 2, 0, mid), (w / 2, 0, z1)], 0.022, CREAM, 5, cap=False),
            sweep([(0, 0, (mid + z1) / 2), (w, 0, (mid + z1) / 2)], 0.022, CREAM, 5, cap=False)]
    leaf += [rbox((w / 3 - 0.008, 0.045, mid - z0), (w * (k + 0.5) / 3, 0, (z0 + mid) / 2), TEAL, 0.012, 1) for k in range(3)]
    leaf += [ball((w - 0.12, -0.07, 0.94), 0.06, YELLOW, 8), sweep([(w - 0.12, 0, 0.94), (w - 0.12, -0.07, 0.94)], 0.02, YELLOW, 5),
             rbox((0.16, 0.03, 0.14), (w - 0.09, 0, 0.94), CREAM, 0.01, 1)]
    m = Matrix.Translation((-DOOR + 0.065, DY + 0.03, 0)) @ Matrix.Rotation(math.radians(72), 4, 'Z')
    for p in leaf:
        p.matrix_basis = m @ p.matrix_basis
    return leaf


def arc(r0, r1, z0, z1, color, gap=14.5, n=36):
    """Vành tường hở ở cửa."""
    v = []
    for i in range(n + 1):
        a = -90 + gap + (360 - 2 * gap) * i / n
        v += [polar(a, r0, z0), polar(a, r1, z0), polar(a, r1, z1), polar(a, r0, z1)]
    f = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(n) for j in range(4)]
    f = [q[::-1] for q in f]
    return mesh(v, f + [(0, 1, 2, 3), (n * 4 + 3, n * 4 + 2, n * 4 + 1, n * 4)], color, angle=40, shade=(0.85, 1.08))


def base():
    return [arc(WALL - 0.19, WALL - 0.02, 0, 0.44, CREAM), arc(WALL - 0.22, WALL + 0.02, 0.4, 0.53, ORANGE), arc(WALL - 0.21, WALL + 0.01, 0, 0.1, NAVY),
            lathe([(WALL - 0.17, 0), (WALL - 0.17, 0.04)], 28, 0x8a6a4c, shade=(1, 1))]


def leaf(a, b, width, color, lift=0.25):
    """Một phiến lá dày, cong, từ cuống a tới ngọn b."""
    a, b = Vector(a), Vector(b)
    m = a.lerp(b, 0.5) + Vector((0, 0, lift))
    P = curve([a, m, b], 2)
    d = b - a
    side = d.cross(Vector((0, 0, 1)))
    side = (side if side.length > 1e-3 else Vector((1, 0, 0))).normalized()
    W = [0.15, 0.85, 1, 0.65, 0.04]
    v = []
    for i, p in enumerate(P):
        w = width / 2 * W[i]
        v += [p - side * w + Vector((0, 0, w * 0.35)), p + Vector((0, 0, 0.022)), p + side * w + Vector((0, 0, w * 0.35))]
    f = [(i * 3 + j, i * 3 + (j + 1) % 3, i * 3 + 3 + (j + 1) % 3, i * 3 + 3 + j) for i in range(len(P) - 1) for j in range(3)]
    return mesh(v, f, color, angle=50, shade=(0.9, 1.15))


def ball(at, r, color, n=8, squash=1.0, ribs=False):
    prof = [(0.001, -r), (r * 0.72, -r * 0.7), (r, 0), (r * 0.72, r * 0.7), (0.001, r * 0.82)]
    return lathe([(a, z * squash) for a, z in prof], n, color, tuple(at), top=False, angle=60, bumps=(lambda i, j: 1.0 if i % 2 else 0.84) if ribs else None, shade=(0.85, 1.2))


def bed(x, y, w, d):
    return [rbox((w, d, 0.6), (x, y, 0.32), DARKWOOD, 0.05, 1), rbox((w - 0.12, d - 0.12, 0.08), (x, y, 0.63), SOIL, 0.02, 1)] + [
        rbox((w + 0.04, 0.09, 0.08), (x, y + s * (d / 2 - 0.035), 0.64), RIM, 0) for s in (-1, 1)] + [
        rbox((0.09, d - 0.1, 0.08), (x + s * (w / 2 - 0.035), y, 0.64), RIM, 0) for s in (-1, 1)]


def blade(a, b, width, color, bow=0.1):
    """Phiến lá lớn quay mặt ra trước (-Y): cuống a, ngọn b."""
    a, b = Vector(a), Vector(b)
    d = b - a
    side = Vector((-d.z, 0, d.x)).normalized()
    up = side if side.z > 0 else -side
    P = curve([a, a.lerp(b, 0.5) + up * bow, b], 3)
    W = [0.16, 0.6, 0.94, 1, 0.88, 0.58, 0.05]
    v = []
    for i, p in enumerate(P):
        s = side * width / 2 * W[i]
        v += [p - s, p + Vector((0, -0.03, 0)), p + s, p + Vector((0, 0.012, 0))]
    f = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(len(P) - 1) for j in range(4)]
    return mesh(v, f, color, angle=50, shade=(0.9, 1.15))


def broad(at):
    """Cây như cây chuối: thân mập, bảy lá to xoè quạt, cao nhất, gọn trong ô cửa."""
    at = Vector(at)
    top = at + Vector((0, 0, 0.36))
    o = [sweep([at, top], lambda t: 0.19 - 0.06 * t, DEEP, 8)]
    for i, (deg, long) in enumerate(((0, 0.66), (-28, 0.66), (30, 0.68), (-58, 0.7), (60, 0.7), (-92, 0.6), (90, 0.62))):
        a = math.radians(deg)
        tip = top + Vector((math.sin(a) * long, -0.05 - 0.03 * (i % 3), math.cos(a) * long))
        o.append(blade(top + Vector((0, -0.04 * (i % 3), -0.03)), tip, 0.33, (LIME, LEAF, DEEP)[(0, 1, 1, 0, 0, 2, 2)[i]], 0.1))
    return o


def tomato(at):
    """Một cọc cao, ba quả cà chua to, ít lá."""
    at = Vector(at)
    o = [sweep([at, at + Vector((0, 0, 1.02))], 0.04, DEEP, 6), sweep([at + Vector((0.09, 0.05, 0)), at + Vector((0.09, 0.05, 1.1))], 0.045, RIM, 6)]
    for x, y, z in ((-0.17, -0.12, 0.27), (0.14, -0.19, 0.58), (-0.13, -0.11, 0.89)):
        p = at + Vector((x, y, z))
        o += [ball(p, 0.22, RED, 10), sweep([at + Vector((0, 0, z + 0.2)), p + Vector((0, 0, 0.16))], 0.028, DEEP, 5, cap=False)]
        o += [blade(p + Vector((0, 0, 0.17)), p + Vector((s * 0.13, -0.05, 0.22)), 0.09, DEEP, 0.02) for s in (-1, 1)]
    o += [blade(at + Vector((0, 0.02, z)), at + Vector((dx, 0.02, z + 0.12)), 0.36, LEAF, 0.1) for dx, z in ((0.5, 0.35), (-0.45, 0.62), (0.3, 0.98))]
    return o


def pumpkin(at, r):
    at = Vector(at)
    return [ball(at + Vector((0, 0, r * 0.68)), r, ORANGE, 14, 0.75, True), sweep([at + Vector((0, 0, r * 1.2)), at + Vector((0.03, 0, r * 1.55))], 0.035, DEEP, 5)]


def vine():
    """Dây leo ở góc sau trái, bò ra ngoài khung."""
    path = curve([polar(150, 1.75, 0.05), polar(135, 1.78, 0.85), polar(153, 1.74, 1.5), polar(142, 1.95, 1.95), polar(146, 2.28, 1.55), polar(152, 2.3, 0.9), polar(158, 2.28, 0.45)], 4)
    o = [sweep(path, 0.035, DEEP, 4)]
    for i, p in enumerate(path[5::6]):
        a = 147 + (80 if i % 2 else -80)
        o.append(leaf(p, p + polar(a, 0.24, -0.05), 0.3, LEAF if i % 2 else LIME, 0.1))
    return o


def plants():
    o = bed(-1.2, 0.0, 0.7, 2.3) + bed(1.2, 0.0, 0.7, 2.3) + bed(0, 1.3, 1.4, 0.65)
    o += broad((0.08, 1.08, 0.64))
    o += tomato((1.08, -0.45, 0.65))
    o += pumpkin((-1.04, -0.72, 0.65), 0.42) + pumpkin((-1.08, 0.04, 0.65), 0.34)
    for a, b in (((-1.3, -0.4, 0.66), (-1.75, -0.6, 1.12)), ((-1.25, 0.35, 0.66), (-1.5, 0.15, 1.38)), ((-1.15, 0.5, 0.66), (-0.7, 0.5, 1.22))):
        o.append(blade(a, b, 0.55, LEAF, 0.16))
    return o + vine()


def lights():
    o, glow = [], []
    apex = Vector((0, 0, BASE + RZ))
    for x in (-0.55, 0.55):
        o.append(rbox((0.2, 1.66, 0.08), (x, 0, 2.17), NAVY, 0.025, 1))
        o += [sweep([(x, y, 2.19), apex], 0.024, METAL, 4, cap=False) for y in (-0.6, 0.6)]
        glow.append(rbox((0.14, 1.6, 0.06), (x, 0, 2.102), 0xffffff, 0.02, 1, shade=(1, 1)))
    return o, glow


def barrel(V):
    at = polar(-38, 2.3, 0)
    x, y = at.x, at.y
    o = [lathe([(0.125, 0.06), (0.165, 0.22), (0.182, 0.44), (0.165, 0.66), (0.13, 0.82)], 12, BLUE, (x, y, 0), bottom=True, angle=40),
         lathe([(0.14, 0), (0.14, 0.1)], 12, NAVY, (x, y, 0), bottom=True)]
    o += [sweep([(x + 0.172 * math.cos(math.tau * i / 12), y + 0.172 * math.sin(math.tau * i / 12), z) for i in range(12)], 0.016, METAL, 4, closed=True) for z in (0.23, 0.65)]
    # vòi quay ngang theo tiếp tuyến để không lấn ra ngoài vòng va chạm
    t = Vector((y, -x, 0)).normalized()
    a = Vector((x, y, 0.32))
    o += [sweep([a + t * 0.13, a + t * 0.25, a + t * 0.26 - Vector((0, 0, 0.08))], 0.03, YELLOW, 6), sweep([a + t * 0.2, a + t * 0.2 + Vector((0, 0, 0.09))], 0.02, YELLOW, 5),
          sweep([a + t * 0.15 + Vector((0, 0, 0.09)), a + t * 0.25 + Vector((0, 0, 0.09))], 0.02, RED, 5)]
    top = near(V, x * 0.8, y * 0.8, 1.6)
    o.append(pipe([top, top.lerp(Vector((x, y, 1.45)), 0.6), (x, y, 1.1), (x, y, 0.78)], 0.05, METAL, 6, 3))
    return o


def can():
    at = polar(-56, 2.33, 0)
    o = [lathe([(0.14, 0), (0.15, 0.3), (0.11, 0.34)], 12, TEAL, tuple(at), bottom=True, angle=40)]
    d = polar(-146, 1, 0)  # vòi chĩa dọc theo tường
    o += [sweep([at + d * 0.11 + Vector((0, 0, 0.08)), at + d * 0.34 + Vector((0, 0, 0.34))], 0.032, TEAL, 6),
          sweep([at + d * 0.32 + Vector((0, 0, 0.32)), at + d * 0.38 + Vector((0, 0, 0.39))], lambda t: 0.035 + 0.03 * t, YELLOW, 8),
          pipe([at - d * 0.12 + Vector((0, 0, 0.1)), at - d * 0.24 + Vector((0, 0, 0.25)), at - d * 0.12 + Vector((0, 0, 0.45)), at + d * 0.05 + Vector((0, 0, 0.33))], 0.025, YELLOW, 5, 3)]
    return o


def pots():
    at, o = polar(-121, 2.32, 0), []
    for i, (dx, z) in enumerate(((0, 0), (0.012, 0.11), (-0.008, 0.22))):
        o.append(lathe([(0.1, 0), (0.135, 0.2), (0.165, 0.2), (0.165, 0.25), (0.13, 0.25)], 10, CLAY if i != 1 else tint(CLAY, 1.15), (at.x + dx, at.y, z), bottom=True, angle=40))
    o.append(lathe([(0.09, 0), (0.125, 0.2), (0.15, 0.2), (0.15, 0.24)], 10, CLAY, tuple(polar(-128.5, 2.3, 0)), bottom=True, angle=40))
    return o


def garden():
    dome, V, _ = frame_dome()
    l, glow = lights()
    o = flat(base(), dome, door(V), plants(), l, barrel(V), can(), pots())
    return {'garden': finish(o, reach=0.3, dark=0.5, ground=True), 'gardenGlow': glow}


def build():
    return garden()
