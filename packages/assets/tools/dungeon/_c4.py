"""Hình dùng chung cho model chương 4 (fair, pass, den), nối thêm vào _c3.py. Toạ độ Blender: Z lên, mặt trước -Y; trong game (x, y, z) = (x, z, -y)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _c3 import *
from _lib import circle, tube
from mathutils import Euler, Matrix

RED, RED_D, RED_L, GOLD, GOLD_D, CREAM, INK = 0xc8323a, 0x8a1f30, 0xe8584a, 0xf2bc45, 0xb27a2c, 0xf7ead0, 0x2a2130
WOOD, WOOD_D, WOOD_L, BAM, BAM_D = 0x8d6244, 0x5f4133, 0xb48a5e, 0xc2ac62, 0x8b7840
STONE, STONE_D, STONE_L, MOSS = 0x8a90a0, 0x626878, 0xaeb4c0, 0x6f8a62
PURPLE, PURPLE_D, PURPLE_L, BRONZE, BRONZE_D, BRONZE_L = 0x7d4cc0, 0x47297a, 0xb28ae6, 0xb98642, 0x76502e, 0xe0b468
SON, SON_D, SON_L, LACQ, LACQ_L, PAPER = 0xd8422e, 0x9c2c28, 0xee6448, 0x37323f, 0x554e62, 0xfaf0da  # đỏ son, sơn đen, giấy ngà
SAKURA, SAKURA_D, SAKURA_L, NAVY, NAVY_L, STRAW, STRAW_D = 0xf6a8c6, 0xd97ba2, 0xffdce8, 0x35508f, 0x6f93d0, 0xdcc07c, 0xa9874a
FLAT = (1, 1)
FOXFACE = [(0, -0.5), (0.2, -0.24), (0.46, 0.02), (0.42, 0.5), (0.17, 0.25), (-0.17, 0.25), (-0.42, 0.5), (-0.46, 0.02), (-0.2, -0.24)]  # mặt cáo nhìn từ trước


def put(parts, at=(0, 0, 0), rot=(0, 0, 0), s=1.0):
    """Xoay, phóng rồi dời cả cụm, giữ vị trí tương đối."""
    m = Matrix.Translation(at) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ Matrix.Diagonal((s, s, s, 1))
    for o in parts:
        o.matrix_world = m @ o.matrix_basis
    return parts


def grid(nu, nv, f, color, wrap=False, back=None, **kw):
    """Mặt cong f(u, v) -> điểm; nhìn từ mặt ngoài thì u sang phải, v lên trên. back: màu mặt sau cho vải mỏng."""
    w = nu if wrap else nu + 1
    v = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(w)]
    q = [(j * w + i, j * w + (i + 1) % w, (j + 1) * w + (i + 1) % w, (j + 1) * w + i) for j in range(nv) for i in range(nu)]
    kw.setdefault('angle', 50)
    if back is None:
        return mesh(v, q, color, **kw)
    n, k = len(v), len(q)
    pick = lambda c, i, p: c(i, p) if callable(c) else c
    return mesh(v + v, q + [tuple(n + a for a in reversed(t)) for t in q], lambda i, p: pick(color, i, p) if i < k else pick(back, i - k, p), **kw)


def disc(r, at, color, depth=0.04, n=12, rot=(0, 0, 0), **kw):
    """Đĩa tròn quay mặt ra trước."""
    return prism([(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)], depth, color, at=at, rot=rot, **kw)


def stroke(pts, w, color, at=(0, 0, 0), depth=0.03, rot=(0, 0, 0), closed=False, **kw):
    """Nét gấp khúc bề rộng w trên mặt phẳng trước [(x, z)], góc nối vát liền nhau: hoa văn chạm, viền."""
    P = [Vector((x, 0, z)) for x, z in pts]
    n, v = len(P), []
    for i, p in enumerate(P):
        a = (p - P[i - 1]).normalized() if i or closed else None
        b = (P[(i + 1) % n] - p).normalized() if i < n - 1 or closed else None
        d = ((a or b) + (b or a)).normalized()
        k = w / 2 / max(0.35, d.dot(a or b))
        side = Vector((-d.z, 0, d.x)) * k
        v += [p + side + Vector((0, y, 0)) for y in (-depth / 2, depth / 2)] + [p - side + Vector((0, y, 0)) for y in (-depth / 2, depth / 2)]
    f = []
    for i in range(n if closed else n - 1):
        a, b = i * 4, (i + 1) % n * 4
        f += [(a + 2, b + 2, b, a), (a, b, b + 1, a + 1), (a + 3, b + 3, b + 2, a + 2)]
    if not closed:
        f += [(0, 1, 3, 2), ((n - 1) * 4 + 2, (n - 1) * 4 + 3, (n - 1) * 4 + 1, (n - 1) * 4)]
    return mesh(move(v, at, rot), f, color, angle=20, **kw)


def knot(at, s, color, depth=0.03, w=0.16, rot=(0, 0, 0), **kw):
    """Hoa văn song hỷ: hai hình thoi lồng vào nhau (dấu hiệu lứa đôi), không phải chữ."""
    dia = lambda x: [(x, -0.62), (x + 0.62, 0), (x, 0.62), (x - 0.62, 0)]
    return [stroke([(x * s, z * s) for x, z in dia(dx)], w * s, color, at, depth, rot, closed=True, **kw) for dx in (-0.36, 0.36)]


def lantern(at, r, h, glow, n=6, shell=SON, rib=INK, name=None):
    """Đèn giấy tròn kiểu hội Nhật: `at` là đỉnh dây treo. Vành đen hai đầu, hai đai màu, bụng giấy thuộc phần tự sáng."""
    x, y, z = at
    top = z - r * 0.55
    ring = lambda k: r * math.sin(math.pi * (0.14 + 0.72 * k))
    z_ = lambda k: top - h * (1 - k)
    lip = lambda a, b: ring(a) + (ring(b) - ring(a)) * 0.02 / 0.22  # vành ôm sát mép giấy
    at = (x, y, 0)
    out = [lathe([(ring(0) * 0.96, z_(-0.08)), (lip(0.05, 0.27), z_(0.07))], n, rib, at=at, bottom=True, top=False, angle=30),
           lathe([(ring(0.05), z_(0.05)), (ring(0.27), z_(0.27))], n, shell, at=at, top=False, angle=60),
           lathe([(ring(0.73), z_(0.73)), (ring(0.95), z_(0.95))], n, shell, at=at, top=False, angle=60),
           lathe([(lip(0.95, 0.73), z_(0.93)), (ring(1) * 0.96, z_(1.08))], n, rib, at=at, angle=30),
           limb([(x, y, z_(1.04)), (x, y, z + 0.012)], [0.022, 0.022], 3, INK, cap=(False, True))]
    if name:
        named(name, out[-1])
    glow.append(lathe([(ring(0.27) * 0.995, z_(0.265)), (ring(0.5), z_(0.5)), (ring(0.73) * 0.995, z_(0.735))], n, WHITE, at=at, top=False, angle=60, shade=FLAT))
    return out


# ── Đền và hội kiểu Nhật. Không chữ: chỗ cần dấu hiệu thì dùng huy hiệu mặt cáo ──
def crest(at, s, color=GOLD, eye=LACQ, rot=(0, 0, 0)):
    """Huy hiệu mặt cáo dán lên mặt phẳng đi qua `at`, nhìn từ trước, cao và rộng chừng s mét."""
    slit = [(0.09, -0.07), (0.34, 0.11), (0.15, 0.06)]
    v = [(x * s, -0.008, z * s) for x, z in FOXFACE] + [(k * x * s, -0.016, z * s) for k in (1, -1) for x, z in slit]
    return named('crest', mesh(move(v, at, rot), [tuple(range(9)), (9, 10, 11), (14, 13, 12)], lambda i, p: eye if i else color, angle=10, shade=FLAT))


def noren(x0, x1, y, z, h, n, colors, mark=None, every=2):
    """Rèm noren: n vạt thẳng xẻ từ trên xuống, treo ở cao z; mark: màu huy hiệu cáo, cứ `every` vạt một cái."""
    out, w = [], (x1 - x0) / n
    for i in range(n):
        a, b, d = x0 + i * w + 0.02, x0 + (i + 1) * w - 0.02, 0.035 * (-1) ** i
        out.append(sheet([(a, y, z), (a, y + d, z - h), (b, y + d, z - h), (b, y, z)], colors[i % len(colors)]))
        if mark is not None and i % every == (n // 2) % every:
            out.append(crest(((a + b) / 2, y + d * 0.55, z - h * 0.55), min(w * 0.72, h * 0.66), mark, colors[i % len(colors)], (math.atan2(d, h), 0, 0)))
    return out


def waves(x0, x1, y, z, r, rows=2, colors=(NAVY, PAPER, NAVY_L)):
    """Sóng seigaiha: các vòm đồng tâm xếp so le thành hàng, hàng dưới đè hàng trên; dán trước mặt phẳng y."""
    out, n = [], max(1, round((x1 - x0) / (2 * r)))
    r = (x1 - x0) / (2 * n)
    for j in range(rows):
        odd = (rows - 1 - j) % 2
        for i in range(n - odd):
            cx, v, f = x0 + r * (2 * i + 1 + odd), [], []
            for k, q in enumerate((1, 0.72, 0.44)):
                v += [(cx + q * r * math.cos(math.pi * t / 6), y - 0.004 - 0.004 * (3 * (rows - j) + k), z + r * 0.5 * (j - 0) + q * r * math.sin(math.pi * t / 6)) for t in range(7)]
                f.append(tuple(range(7 * k, 7 * k + 7)))
            out.append(named('crest', mesh(v, f, lambda i, p: colors[i], angle=10, shade=FLAT)))
    return out


def shide(at, s, rot=(0, 0, 0)):
    """Giấy trắng gấp chữ chi treo ở dây thiêng; `at` là mép trên."""
    v, f = [], []
    for i, x in enumerate((-0.1, 0.0, -0.1)):
        k, z = len(v), -0.24 * i
        v += [(x * s, 0.01 * i, z * s), (x * s + 0.02 * s, 0.01 * i, (z - 0.28) * s), ((x + 0.2) * s, 0.01 * i, (z - 0.28) * s), ((x + 0.18) * s, 0.01 * i, z * s)]
        f += [(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 1, k)]
    return mesh(move(v, at, rot), f, WHITE, angle=10, shade=(0.9, 1.05))


def rope(path, radii, name=None, n=5):
    """Dây rơm bện: hai sắc xoắn nhau."""
    o = limb(path, radii, n, lambda i, p: STRAW if (i + i // n) % n < 3 else STRAW_D, angle=60)
    return named(name, o) if name else o


def kasagi(name, L, z, up, dy, h, color, n=8, out=0.1):
    """Xà ngang vểnh hai đầu (xà trên của torii, khung trống): nửa dài L, mặt dưới ở z, đầu vểnh thêm `up`, hai mút vát ra ngoài."""
    v, f = [], []
    for i in range(n + 1):
        u = -1 + 2 * i / n
        zz, k = z + up * abs(u) ** 2.4, out * ((i == n) - (i == 0))
        v += [(L * u, -dy / 2, zz), (L * u, dy / 2, zz), (L * u + k, dy * 0.56, zz + h), (L * u + k, -dy * 0.56, zz + h)]
    for a in range(0, n * 4, 4):
        b = a + 4
        f += [(a, a + 1, b + 1, b), (a, b, b + 3, a + 3), (a + 3, b + 3, b + 2, a + 2), (b + 1, a + 1, a + 2, b + 2)]
    e = n * 4
    return named(name, mesh(v, f + [(1, 0, 3, 2), (e, e + 1, e + 2, e + 3)], color, angle=30))


def torii(W, H, r, tag='torii', n=8, plaque=True):
    """Cổng đền đỏ son: nửa lòng cổng W (tới tim cột), cao H, cột bán kính r. Chân cột đen, hai xà, xà trên cùng đen vểnh đầu."""
    out = []
    for s, t in ((-1, 'l'), (1, 'r')):
        at = lambda k: (s * W * (1.05 - 0.07 * k), 0, H * k)
        out += [named(f'{tag}_{t}', limb([at(0.0), at(0.87)], [r * 1.08, r * 0.92], n, SON, angle=50)), limb([at(0.0), at(0.13)], [r * 1.5, r * 1.3], n, LACQ, angle=40)]
        out.append(box((r * 0.5, r * 1.7, H * 0.045), (at(0.7)[0] + s * r * 1.2, 0, H * 0.745), SON_D))  # nêm giữ xà dưới
    for o in out:  # cột nghiêng nhẹ: gọt đế cho bằng đất
        for q in o.data.vertices:
            q.co.z = 0 if q.co.z < 0.03 else q.co.z
    out += [named(f'{tag}_nuki', box((2 * W + r * 5, r * 1.1, H * 0.065), (0, 0, H * 0.705), SON)), kasagi(f'{tag}_shimaki', W * 1.27, H * 0.84, H * 0.05, r * 1.9, H * 0.05, SON_L, n), kasagi(f'{tag}_kasagi', W * 1.33, H * 0.888, H * 0.055, r * 2.5, H * 0.055, LACQ, n)]
    if plaque:
        w = H * 0.1
        out += [named(f'{tag}_plaque', box((w * 1.1, r * 1.2, H * 0.14), (0, 0, H * 0.79), LACQ)), box((w * 0.9, 0.03, H * 0.105), (0, -r * 0.61, H * 0.79), PAPER), crest((0, -r * 0.61 - 0.015, H * 0.79), w * 0.72, SON, PAPER)]
    return out


def bamboo(a, b, r, color=BAM, joint=BAM_D, step=0.95, n=5, name=None):
    """Cây tre thẳng có mắt."""
    A, B = Vector(a), Vector(b)
    L = (B - A).length
    out = [limb([A, B], [r, r * 0.92], n, color, angle=50)]
    for i in range(1, int(L / step) + 1):
        p = A + (B - A) * ((i - 0.5) * step / L)
        d = (B - A).normalized() * 0.025
        out.append(limb([p - d * 1.6, p, p + d * 1.6], [r * 0.9, r * 1.3, r * 0.85], n, joint, cap=(False, False), angle=30))
    if name:
        named(name, out[0])
    return out


def wrap(rows, n, color, a0=-math.pi, a1=math.pi, fold=0.0, folds=8, **kw):
    """Vải hay thân quấn quanh trục đứng. rows = [(z, nửa rộng, nửa dày, dời y)] từ dưới lên; góc 0 là phía trước, a0..a1 là phần có vải; fold: nếp gấp, sâu dần xuống dưới."""
    full = a1 - a0 > 2 * math.pi - 0.01
    def f(u, v):
        z, rx, ry, cy = rows[round(v * (len(rows) - 1))]
        a = a0 + (a1 - a0) * u
        k = 1 + fold * (1 - v) * math.cos(a * folds)
        return (rx * k * math.sin(a), cy - ry * k * math.cos(a), z)
    return grid(n, len(rows) - 1, f, color, wrap=full, **kw)


def on_skull(az, el, k=0.0):
    """Điểm trên khối sọ của foe_bones trong hệ xương `head`, nhô ra k mét. az: 0 = trước mặt, dương sang +X; el: góc ngẩng."""
    c = math.cos(el)
    return ((0.45 + k) * math.sin(az) * c, -(0.46 + k) * math.cos(az) * c, 0.53 + (0.47 + k) * math.sin(el))
