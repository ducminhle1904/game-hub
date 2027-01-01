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
FLAT = (1, 1)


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


def lantern(at, r, h, glow, n=6, shell=RED, rib=GOLD, tassel=True, name=None):
    """Đèn lồng treo: `at` là đỉnh dây treo. Chỏm và đáy tô màu, bụng đèn thuộc phần tự sáng."""
    x, y, z = at
    top = z - r * 0.55
    ring = lambda k: r * math.sin(math.pi * (0.14 + 0.72 * k))
    z_ = lambda k: top - h * (1 - k)
    out = [lathe([(ring(0), z_(0)), (ring(0.14), z_(0.14)), (ring(0.34), z_(0.34))], n, shell, at=(x, y, 0), bottom=True, top=False, angle=60),
           lathe([(ring(0.66), z_(0.66)), (ring(0.86), z_(0.86)), (ring(1), z_(1))], n, shell, at=(x, y, 0), top=True, angle=60),
           lathe([(r * 0.52, z_(1) - 0.01), (r * 0.44, z_(1) + r * 0.2)], 4, rib, at=(x, y, 0), angle=30),
           limb([(x, y, z_(1) + r * 0.1), (x, y, z + 0.012)], [0.022, 0.022], 3, INK, cap=(False, True))]
    if name:
        named(name, out[3])
    if tassel:
        out.append(lathe([(r * 0.26, z_(0) - r * 1.05), (r * 0.16, z_(0) - r * 0.3), (r * 0.34, z_(0) + 0.01)], 4, rib, at=(x, y, 0), bottom=True, top=False, angle=30))
    glow.append(lathe([(ring(0.34) * 0.99, z_(0.335)), (ring(0.5), z_(0.5)), (ring(0.66) * 0.99, z_(0.665))], n, WHITE, at=(x, y, 0), top=False, angle=60, shade=FLAT))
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
