"""Kho chi tiết cho model nhìn gần: tấm bo góc, viền, núm, ốc, đồng hồ, công tắc, lưới, khe gió, dây mềm, quai, bản lề.

Mỗi hàm trả list object, dựng quanh gốc trên mặt tường y = 0, quay mặt ra -Y: x sang phải, z lên trên, nhô ra là y âm.
Gắn lên chỗ khác bằng on(list, at, face). Dây, ống (sweep, pipe, coil) và rbox nhận thẳng toạ độ của model.
"""
import bpy
import math
import random
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree
from _lib import box, lathe, lin, mesh, tube

STEEL, DARK, WHITE = 0x8b93a3, 0x2a2e3a, 0xf4eee0
FACE = {'front': (0, 0, 0), 'right': (0, 0, 90), 'back': (0, 0, 180), 'left': (0, 0, -90), 'top': (-90, 0, 0), 'bottom': (90, 0, 0)}


def flat(*parts):
    """Gộp object lẻ và list lồng nhau thành một list."""
    out = []
    for p in parts:
        out += flat(*p) if isinstance(p, (list, tuple)) else [p]
    return out


def on(parts, at=(0, 0, 0), face='front', roll=0.0, tilt=0.0):
    """Đặt nhóm lên một mặt. face: mặt nhìn ra hướng nào; roll: xoay trong mặt phẳng tường (độ, dương là ngược kim đồng hồ khi nhìn từ trước);
    tilt: ngửa mặt lên trời (độ)."""
    parts = flat(parts)
    m = Matrix.Translation(at) @ Euler([math.radians(a) for a in FACE[face]]).to_matrix().to_4x4()
    m = m @ Matrix.Rotation(math.radians(-tilt), 4, 'X') @ Matrix.Rotation(math.radians(-roll), 4, 'Y')
    for o in parts:
        o.matrix_basis = m @ o.matrix_basis
    return parts


def tint(c, k):
    """Sáng lên (k > 1) hoặc sẫm đi (k < 1) một mã màu sRGB."""
    return sum(min(255, round(((c >> s) & 255) * k)) << s for s in (16, 8, 0))


# ---------- khối nền ----------

def rrect(w, h, r, k=4, x=0.0, z=0.0):
    """Đường viền chữ nhật bo góc, ngược kim đồng hồ khi nhìn từ trước."""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    out = []
    for sx, sz, a0 in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        for i in range(k + 1):
            a = math.radians(a0 + 90 * i / k)
            out.append((x + sx * (w / 2 - r) + r * math.cos(a), z + sz * (h / 2 - r) + r * math.sin(a)))
    return out


def extrude(outline, d, color, y=0.0, bevel=0.0, seg=1, back=True, **kw):
    """Đùn đường viền kín (lồi, ngược kim đồng hồ) từ y ra tới y - d."""
    n = len(outline)
    v = [(x, y, z) for x, z in outline] + [(x, y - d, z) for x, z in outline]
    f = [tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    if back:
        f.append(tuple(reversed(range(n))))
    return mesh(v, f, color, bevel=bevel, seg=seg, **kw)


def plate(w, h, d, color, r=0.02, bevel=0.006, seg=1, k=4, x=0.0, z=0.0, y=0.0, **kw):
    """Tấm bo góc dày d, tâm (x, z), nhô ra từ y."""
    return extrude(rrect(w, h, r, k, x, z), d, color, y, bevel, seg, **kw)


def frame(w, h, t, d, color, r=0.03, k=4, x=0.0, z=0.0, y=0.0, lip=0.35, **kw):
    """Khung viền rỗng ruột: rộng phủ bì w × h, bản rộng t, nhô d; mép trong vát (lip: phần bản rộng dành cho mép vát)."""
    rings = []
    for inset, depth in ((0, 0), (0, d * 0.75), (t * 0.18, d), (t * (1 - lip), d), (t, d * 0.35), (t, 0)):
        rings.append([(px, y - depth, pz) for px, pz in rrect(w - 2 * inset, h - 2 * inset, max(r - inset, 0.002), k, x, z)])
    n = len(rings[0])
    f = [(a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i) for a in range(len(rings) - 1) for i in range(n)]
    return mesh([p for ring in rings for p in ring], f, color, angle=30, **kw)


def rbox(size, at, color, r=0.05, seg=3, **kw):
    """Hộp bo tròn mọi cạnh (toạ độ model)."""
    return box(size, at, color, bevel=r, seg=seg, **kw)


def turned(profile, color, n=20, x=0.0, z=0.0, y=0.0, angle=35, **kw):
    """Khối tiện trục -Y: profile = [(bán kính, nhô ra)] từ gốc ra ngoài. Đỉnh nhọn: bán kính cuối 0.001. Vành vát mảnh tự sáng hơn."""
    big = max(r for r, _ in profile)
    thin = [r1 != r0 and d1 != d0 and math.hypot(r1 - r0, d1 - d0) < big * 0.3 for (r0, d0), (r1, d1) in zip(profile, profile[1:])] + [False, False]
    o = lathe(profile, n, (lambda i, c: tint(color, 1.16) if thin[min(i // n, len(thin) - 1)] else color) if isinstance(color, int) else color, angle=angle, **kw)
    o.matrix_basis = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(90), 4, 'X') @ o.matrix_basis
    return o


def disc(r, d, color, n=20, x=0.0, z=0.0, y=0.0, soft=0.25, **kw):
    """Đĩa dày d, mép vát theo tỉ lệ soft của bề dày."""
    c = min(d * soft, r * 0.4)
    return turned([(r, 0), (r, d - c), (r - c, d)], color, n, x, z, y, **kw)


def torus(r, t, color, n=24, m=6, x=0.0, z=0.0, y=0.0, **kw):
    """Vòng tròn đứng, tâm ống nằm tại y."""
    return sweep([(x + r * math.cos(math.tau * i / n), y, z + r * math.sin(math.tau * i / n)) for i in range(n)], t, color, m, closed=True, **kw)


# ---------- dây và ống ----------

def curve(points, k=4):
    """Đường cong mềm đi qua đủ các điểm (Catmull-Rom), k đoạn giữa hai điểm."""
    P = [Vector(p) for p in points]
    if len(P) < 3 or k < 2:
        return P
    out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for j in range(k):
            t = j / k
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-1]]


def sweep(path, r, color, n=6, closed=False, cap=True, angle=60, **kw):
    """Ống theo đường bất kỳ, không xoắn, không thắt ở khúc cua. r: số, hoặc hàm(0..1) trả bán kính."""
    P = [Vector(p) for p in path]
    m = len(P)
    T = [((P[(i + 1) % m] if closed or i + 1 < m else P[i]) - (P[i - 1] if closed or i else P[i])).normalized() for i in range(m)]
    side = T[0].orthogonal().normalized()
    S = [side]
    for i in range(1, m):
        side = T[i - 1].rotation_difference(T[i]) @ side
        side = (side - T[i] * side.dot(T[i])).normalized()
        S.append(side)
    # vòng kín: chia đều phần lệch góc giữa đầu và cuối
    slip = 0.0
    if closed:
        end = T[-1].rotation_difference(T[0]) @ S[-1]
        slip = math.atan2(S[0].cross(end).dot(T[0]), S[0].dot(end))
    v = []
    for i, p in enumerate(P):
        u, rr = S[i], r(i / max(m - 1, 1)) if callable(r) else r
        w = T[i].cross(u)
        for j in range(n):
            a = math.tau * (j + 0.5) / n - slip * i / m
            v.append(p + (u * math.cos(a) + w * math.sin(a)) * rr)
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) % m * n + (j + 1) % n, (i + 1) % m * n + j) for i in range(m if closed else m - 1) for j in range(n)]
    if cap and not closed:
        f += [tuple(reversed(range(n))), tuple(range((m - 1) * n, m * n))]
    return mesh(v, f, color, angle=angle, **kw)


def pipe(points, r, color, n=6, k=4, **kw):
    """Dây hay ống mềm đi qua các điểm."""
    return sweep(curve(points, k), r, color, n, **kw)


def coil(a, b, color, r=0.02, wire=0.0065, turns=8, k=7, n=4, sag=0.0):
    """Dây xoắn lò xo từ a tới b, võng xuống sag ở giữa."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    s = d.orthogonal().normalized()
    w = d.cross(s)
    path = [a]
    for i in range(turns * k + 1):
        t = i / (turns * k)
        q = a.lerp(b, 0.06 + 0.88 * t) - Vector((0, 0, sag * math.sin(math.pi * t)))
        path.append(q + (s * math.cos(math.tau * i / k) + w * math.sin(math.tau * i / k)) * r)
    return sweep(path + [b], wire, color, n)


def clamp(at, r, color=STEEL, axis='z', w=0.03, n=10):
    """Đai ôm quanh ống bán kính r."""
    d = {'x': (w / 2, 0, 0), 'y': (0, w / 2, 0), 'z': (0, 0, w / 2)}[axis]
    return sweep([Vector(at) - Vector(d), Vector(at) + Vector(d)], r * 1.28, color, n, angle=40)


# ---------- chi tiết nhỏ ----------

def screw(x=0.0, z=0.0, r=0.015, color=STEEL, y=0.0, turn=35):
    """Ốc đầu chỏm có rãnh."""
    a = math.radians(turn)
    head = turned([(r, 0), (r, r * 0.35), (r * 0.62, r * 0.7)], color, 10, x, z, y)
    slot = box((r * 1.35, r * 0.12, r * 0.3), (0, 0, 0), DARK)
    slot.matrix_basis = Matrix.Translation((x, y - r * 0.7, z)) @ Matrix.Rotation(a, 4, 'Y')
    return [head, slot]


def screws(points, r=0.015, color=STEEL, y=0.0):
    """Nhiều ốc, mỗi con xoay một góc khác nhau."""
    return flat(*[screw(x, z, r, color, y, 20 + 47 * i) for i, (x, z) in enumerate(points)])


def emblem(w, color, x=0.0, z=0.0, y=0.0, d=0.006):
    """Hải âu nhìn từ trước: hai cánh giương, đầu cánh thuôn, đầu và đuôi ở giữa. w: sải cánh, d: bề dày."""
    low = curve([(0, 0, -0.26), (0.07, 0, -0.2), (0.22, 0, -0.04), (0.46, 0, 0.16), (0.72, 0, 0.25), (1.0, 0, 0.2)], 2)
    top = curve([(1.0, 0, 0.2), (0.72, 0, 0.42), (0.44, 0, 0.36), (0.16, 0, 0.1), (0.08, 0, 0.13), (0, 0, 0.19)], 2)
    half = [(p.x, p.z) for p in low + top[1:]]
    return [extrude([(x + u * w / 2, z + v * w / 2) for u, v in half + [(-u, v) for u, v in reversed(half[1:-1])]], d, color, y)]


def corners(w, h, inset):
    """Bốn góc của tấm w × h, thụt vào inset."""
    return [(sx * (w / 2 - inset), sz * (h / 2 - inset)) for sx in (-1, 1) for sz in (-1, 1)]


def dash(x0, z0, x1, z1, w, color, y=0.0, d=0.004):
    """Vạch mảnh nổi trên mặt, từ điểm này tới điểm kia."""
    o = box((math.hypot(x1 - x0, z1 - z0), d, w), (0, -d / 2, 0), color)
    o.matrix_basis = Matrix.Translation(((x0 + x1) / 2, y, (z0 + z1) / 2)) @ Matrix.Rotation(-math.atan2(z1 - z0, x1 - x0), 4, 'Y')
    return o


def scale_h(w, n, color, x=0.0, z=0.0, y=0.0, long=0.04, short=0.022, every=3, t=0.005):
    """Thước vạch ngang: n vạch rủ xuống từ z, cứ `every` vạch có một vạch dài."""
    out = []
    for i in range(n):
        px = x - w / 2 + w * i / (n - 1)
        out.append(dash(px, z, px, z - (long if i % every == 0 else short), t, color, y))
    return out


def scale_v(h, n, color, x=0.0, z=0.0, y=0.0, long=0.035, short=0.02, every=2, t=0.005):
    """Thước vạch dọc: n vạch chạy sang phải từ x."""
    out = []
    for i in range(n):
        pz = z - h / 2 + h * i / (n - 1)
        out.append(dash(x, pz, x + (long if i % every == 0 else short), pz, t, color, y))
    return out


def lines(w, rows, color, x=0.0, z=0.0, y=0.0, gap=0.018, t=0.006):
    """Chữ giả: các vạch dài ngắn khác nhau, canh trái."""
    return [dash(x - w / 2, z - i * gap, x - w / 2 + w * k, z - i * gap, t, color, y) for i, k in enumerate(rows)]


def label(w, h, color, ink, rows=(1, 0.6), x=0.0, z=0.0, y=0.0, d=0.006, r=0.012):
    """Nhãn dán có chữ giả."""
    gap = h / (len(rows) + 1)
    return [plate(w, h, d, color, r, 0.002, x=x, z=z, y=y, k=3)] + lines(w * 0.74, rows, ink, x, z + h / 2 - gap, y - d, gap, min(0.008, gap * 0.4))


def led(x=0.0, z=0.0, r=0.012, color=0x7dff8a, y=0.0, rim=DARK):
    """Đèn báo tròn có vành."""
    return [turned([(r * 1.6, 0), (r * 1.6, r * 0.5), (r * 1.15, r * 0.9)], rim, 12, x, z, y),
            turned([(r, r * 0.7), (r * 0.8, r * 1.4), (r * 0.3, r * 1.75)], color, 10, x, z, y, shade=(1.0, 1.15))]


def button(x=0.0, z=0.0, r=0.03, color=0xd9503f, y=0.0, rim=STEEL, square=False):
    """Nút bấm có vành: tròn hoặc vuông bo góc."""
    if square:
        return [frame(r * 2.7, r * 2.7, r * 0.42, r * 0.4, rim, r * 0.6, 3, x, z, y), plate(r * 1.9, r * 1.9, r * 0.8, color, r * 0.45, r * 0.22, 2, 3, x, z, y)]
    return [turned([(r * 1.38, 0), (r * 1.38, r * 0.3), (r * 1.1, r * 0.45)], rim, 16, x, z, y),
            turned([(r, r * 0.3), (r, r * 0.7), (r * 0.78, r * 0.92), (r * 0.3, r)], color, 16, x, z, y)]


def knob(x=0.0, z=0.0, r=0.06, d=0.05, color=0x243a66, y=0.0, skirt=STEEL, mark=WHITE, angle=40, ribs=12):
    """Núm xoay: vành đế, thân có gờ bám, mặt trên và vạch chỉ (angle: độ, 0 là lên trên, dương là sang trái)."""
    out = [turned([(r * 1.24, 0), (r * 1.24, d * 0.14), (r * 1.12, d * 0.24)], skirt, 24, x, z, y)]
    rib = lambda i, j: 1.0 if i % 2 else 0.9
    out.append(turned([(r, d * 0.2), (r, d * 0.78), (r * 0.9, d * 0.92)], color, ribs * 2, x, z, y, bumps=rib, angle=25))
    out.append(turned([(r * 0.76, d * 0.9), (r * 0.76, d), (r * 0.7, d * 1.06)], tint(color, 1.35), 20, x, z, y))
    a = math.radians(90 + angle)
    out.append(dash(x + r * 0.2 * math.cos(a), z + r * 0.2 * math.sin(a), x + r * 0.68 * math.cos(a), z + r * 0.68 * math.sin(a), r * 0.17, mark, y - d * 1.06, 0.004))
    return out


def gauge(x=0.0, z=0.0, r=0.09, needle=30, y=0.0, face=WHITE, rim=STEEL, ink=DARK, hot=0xd9503f, ticks=9, zone=True):
    """Đồng hồ kim: vành, mặt, vạch chia quanh cung trên, vùng đỏ ở cuối cung, kim và nắp trục. needle: độ, 0 là lên trên."""
    top = r * 0.2
    out = [turned([(r * 1.16, 0), (r * 1.16, r * 0.24), (r * 1.06, r * 0.34), (r * 0.96, r * 0.3), (r * 0.94, r * 0.18)], rim, 24, x, z, y, top=False),
           turned([(r * 0.97, r * 0.02), (r * 0.97, top)], face, 24, x, z, y)]
    ray = lambda deg, k: (x + r * k * math.sin(math.radians(deg)), z + r * k * math.cos(math.radians(deg)))
    for i in range(ticks):
        deg = -120 + 240 * i / (ticks - 1)
        last = zone and i >= ticks - 3
        out.append(dash(*ray(deg, 0.68 if i % 2 == 0 else 0.76), *ray(deg, 0.9), r * (0.075 if last else 0.055), hot if last else ink, y - top, 0.003))
    out.append(dash(*ray(needle, -0.2), *ray(needle, 0.74), r * 0.08, hot, y - top - 0.004, 0.005))
    out.append(turned([(r * 0.15, top), (r * 0.15, top + 0.012), (r * 0.09, top + 0.016)], ink, 12, x, z, y))
    return out


def toggle(x=0.0, z=0.0, h=0.07, up=True, y=0.0, base=STEEL, tip=0xd9503f):
    """Công tắc gạt: đai ốc, chỏm, cần nghiêng lên hoặc xuống, đầu bọc màu."""
    s = 1 if up else -1
    a, b = Vector((x, y - h * 0.14, z)), Vector((x, y - h * 0.8, z + s * h * 0.62))
    m = a.lerp(b, 0.62)
    return [turned([(h * 0.3, 0), (h * 0.3, h * 0.1)], base, 6, x, z, y), turned([(h * 0.2, h * 0.1), (h * 0.16, h * 0.22), (h * 0.06, h * 0.28)], tint(base, 0.8), 10, x, z, y),
            sweep([a, b], h * 0.075, base, 8), sweep([m, a.lerp(b, 0.7), b, b + (b - a) * 0.05], lambda t: h * (0.12, 0.15, 0.15, 0.1)[round(t * 3)], tip, 8)]


def slider(h=0.36, pos=0.5, x=0.0, z=0.0, color=0xd9503f, y=0.0, w=0.055, rim=STEEL, grip=(0.17, 0.085, 0.075), ink=WHITE):
    """Thanh trượt dọc: rãnh có viền, vạch chia hai bên, tay nắm có gờ. pos: 0 đáy, 1 đỉnh. grip: rộng, cao, dày."""
    out = [frame(w, h, w * 0.24, 0.014, rim, w * 0.45, 4, x, z, y), plate(w * 0.62, h - w * 0.4, 0.003, 0x14161f, w * 0.3, 0, x=x, z=z, y=y)]
    for s in (-1, 1):
        for i in range(7):
            pz, long = z - h * 0.42 + h * 0.84 * i / 6, 0.03 if i % 3 == 0 else 0.017
            out.append(dash(x + s * w * 0.72, pz, x + s * (w * 0.72 + long), pz, 0.0055, ink, y, 0.003))
    gw, gh, gd = grip
    gz = z - h * 0.42 + h * 0.84 * pos
    out += [plate(w * 0.34, gh * 0.7, 0.03, rim, 0.004, 0, x=x, z=gz, y=y), plate(gw, gh, gd * 0.72, color, gh * 0.36, gh * 0.16, 2, 4, x, gz, y - 0.02)]
    out += [dash(x - gw * 0.3, gz + i * gh * 0.2, x + gw * 0.3, gz + i * gh * 0.2, gh * 0.075, tint(color, 0.6), y - 0.02 - gd * 0.72, 0.003) for i in (-1, 0, 1)]
    return out


def grille(r=0.16, n=7, x=0.0, z=0.0, y=0.0, rim=STEEL, bar=0x4a5061, hub=None):
    """Lưới loa tròn: hốc tối, thanh ngang cắt theo vòng tròn, vành ống và nắp giữa."""
    out = [turned([(r, 0), (r, 0.006)], 0x14161f, 28, x, z, y)]
    for i in range(n):
        dz = r * (-0.8 + 1.6 * i / (n - 1))
        half = math.sqrt(max((r * 0.97) ** 2 - dz ** 2, 0))
        out.append(box((half * 2, 0.018, r * 0.105), (x, y - 0.014, z + dz), bar, bevel=0.004))
    out.append(turned([(r * 1.14, 0), (r * 1.14, 0.016), (r * 1.07, 0.027), (r * 0.98, 0.022), (r * 0.95, 0.004)], rim, 32, x, z, y, top=False, angle=50))
    if hub is not None:
        out.append(turned([(r * 0.22, 0.01), (r * 0.22, 0.028), (r * 0.16, 0.034)], hub, 18, x, z, y))
    return out


def vents(w=0.16, n=5, gap=0.034, x=0.0, z=0.0, y=0.0, t=0.014, hole=0x14161f, lip=None):
    """Hàng khe gió ngang, tâm (x, z); lip: màu gờ sáng dưới mỗi khe."""
    out = []
    for i in range(n):
        pz = z + (i - (n - 1) / 2) * gap
        out.append(plate(w, t, 0.0035, hole, t / 2, 0, k=3, x=x, z=pz, y=y))
        if lip is not None:
            out.append(plate(w, t * 0.42, 0.0075, lip, t * 0.2, 0, k=2, x=x, z=pz - t * 0.7, y=y))
    return out


def chip(w, h, x=0.0, z=0.0, y=0.0, seed=1, color=0xb2bac9, paint=None):
    """Chỗ mòn sơn lộ kim loại: vệt bo mềm hơi méo và một đốm nhỏ bên cạnh; đặt sát mép nơi hay bị va, mỗi cảnh một hai chỗ thôi.
    paint: màu lớp sơn, để mép trên có bóng nên trông lõm. seed: mỗi vệt một dáng."""
    rnd, n = random.Random(seed), 14
    def flake(cx, cz, fw, fh):
        k = [0.8 + 0.2 * rnd.random() for _ in range(n)]
        ring = lambda dz: [(cx + fw / 2 * k[i] * math.cos(math.tau * i / n), cz + dz + fh / 2 * k[i] * math.sin(math.tau * i / n)) for i in range(n)]
        return ([extrude(ring(min(fh * 0.16, 0.007)), 0.0012, tint(paint, 0.55), y)] if paint is not None else []) + [extrude(ring(0), 0.0024, color, y)]
    side = rnd.choice((-1, 1))
    return flake(x, z, w, h) + flake(x + side * w * 0.66, z - h * 0.1, w * 0.16, h * 0.34)


def ink(path, t, color, y=0.0, d=0.002):
    """Nét bút phẳng dày t đi qua các điểm (x, z), nổi lên d."""
    v, m = [], len(path)
    for i, (px, pz) in enumerate(path):
        a, b = path[max(i - 1, 0)], path[min(i + 1, m - 1)]
        u = Vector((b[0] - a[0], b[1] - a[1])).normalized() * (t / 2)
        v += [(px + u.y, y - d, pz - u.x), (px - u.y, y - d, pz + u.x)]
    v += [(v[k][0], y, v[k][2]) for k in (0, 1)]
    return mesh(v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(m - 1)] + [(1, 2 * m + 1, 2 * m, 0)], color, shade=(1, 1))


def scribble(w, h, color, x=0.0, z=0.0, y=0.0, seed=1):
    """Chữ viết tay giả: hai ba chữ nối nét, vòng ở đỉnh, thỉnh thoảng có nét cao."""
    rnd, step, out, i = random.Random(seed), h * 0.5, [], 0
    total = max(4, round(w / step))
    while i < total:
        n = min(rnd.randint(3, 5), total - i)
        if total - i - n == 1:
            n += 1
        tall = [1.0 if j in (0, n - 2) and rnd.random() < 0.75 else 0.46 + 0.1 * rnd.random() for j in range(n)]
        pts = []
        for k in range(n * 8 + 1):
            j, f = min(k // 8, n - 1), math.tau * k / 8
            pts.append((x - w / 2 + step * (i + 0.8 * k / 8 + 0.3 * math.sin(f)), z - h / 2 + h * tall[j] * (0.5 - 0.5 * math.cos(f))))
        out.append(ink(pts, h * 0.13, color, y))
        i += n
    return out


def tape(w, h, x=0.0, z=0.0, y=0.0, color=0xe9dfc4, ink=0x2b457a, seed=1, roll=0.0, note=True):
    """Băng keo giấy xé hai đầu, có dòng chữ viết tay: dấu vết người dùng, thay cho nhãn in."""
    rnd = random.Random(seed)
    torn = lambda s: [(s * (w / 2 - rnd.random() * h * 0.22), -s * h / 2 + s * h * i / 5) for i in range(6)]
    out = [extrude(torn(1) + torn(-1), 0.003, color, 0)]
    if note:
        out += scribble(w * 0.76, h * 0.62, ink, 0, 0, -0.003, seed)
    return on(out, (x, y, z), roll=roll)


def strap(path, w, color, x=0.0, t=0.003, lift=0.0, **kw):
    """Dải băng hay dây vải rộng w theo trục x, ôm theo các điểm (y, z). Đi từ sau ra trước rồi xuống thì mặt phải hướng ra ngoài.
    lift: nổi lên khỏi đường đi bao nhiêu."""
    v, m = [], len(path)
    for i, (py, pz) in enumerate(path):
        a, b = path[max(i - 1, 0)], path[min(i + 1, m - 1)]
        d = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        for dx, k in ((-w / 2, lift), (w / 2, lift), (w / 2, lift + t), (-w / 2, lift + t)):
            v.append((x + dx, py + d.y * k, pz - d.x * k))
    f = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(m - 1) for j in range(4)]
    return mesh(v, f + [(3, 2, 1, 0), tuple(range((m - 1) * 4, m * 4))], color, angle=50, **{'shade': (0.95, 1.08), **kw})


def hazard(w, h, d=0.004, n=6, a=0xf2c14e, b=DARK, x=0.0, z=0.0, y=0.0):
    """Dải sọc cảnh báo chéo 45 độ, cắt gọn trong khung w × h."""
    out = [plate(w, h, d, a, 0.004, 0, k=2, x=x, z=z, y=y)]
    step = (w + h) / n
    for i in range(n):
        x0 = -w / 2 - h + step * (i + 0.25)
        q = [(x0, -h / 2), (x0 + step / 2, -h / 2), (x0 + step / 2 + h, h / 2), (x0 + h, h / 2)]
        for edge, keep in ((-w / 2, 1), (w / 2, -1)):
            cut = []
            for (px, pz), (qx, qz) in zip(q, q[1:] + q[:1]):
                pin, qin = (px - edge) * keep >= 0, (qx - edge) * keep >= 0
                if pin:
                    cut.append((px, pz))
                if pin != qin:
                    t = (edge - px) / (qx - px)
                    cut.append((edge, pz + (qz - pz) * t))
            q = cut
            if len(q) < 3:
                break
        if len(q) >= 3:
            out.append(extrude([(x + px, z + pz) for px, pz in q], 0.002, b, y - d))
    return out


def screen(w, h, color, x=0.0, z=0.0, y=0.0, rim=DARK, t=0.022, d=0.026, r=0.03):
    """Màn hình: khung dày và mặt kính hơi phồng. Hình vẽ trên kính đặt ở y - 0.55 * d."""
    return [frame(w, h, t, d, rim, r, 4, x, z, y), plate(w - t * 1.7, h - t * 1.7, d * 0.5, color, r * 0.6, d * 0.16, 1, 3, x, z, y, shade=(0.95, 1.12))]


def hinge(h=0.16, r=0.014, x=0.0, z=0.0, y=0.0, color=STEEL):
    """Bản lề ba đốt đứng."""
    out = [sweep([(x, y - r * 0.7, z - h / 2), (x, y - r * 0.7, z + h / 2)], r * 0.8, tint(color, 0.6), 8)]
    for i in (-1, 0, 1):
        c = z + i * h / 3
        out.append(sweep([(x, y - r * 0.7, c - h * 0.15), (x, y - r * 0.7, c + h * 0.15)], r, color, 10, angle=40))
    return out


def latch(w=0.07, h=0.11, x=0.0, z=0.0, y=0.0, color=STEEL, base=DARK):
    """Khoá gài: đế, cần gập và chốt."""
    return [plate(w, h, 0.012, base, 0.012, 0.003, x=x, z=z, y=y, k=3), plate(w * 0.62, h * 0.66, 0.02, color, 0.012, 0.005, 2, 3, x, z - h * 0.08, y - 0.012),
            sweep([(x - w * 0.36, y - 0.022, z + h * 0.3), (x + w * 0.36, y - 0.022, z + h * 0.3)], 0.009, tint(color, 1.2), 8)]


def grip(a, b, r, color, ribs=8, n=12, rib=1.13):
    """Tay nắm bọc cao su có gờ từ a tới b, hai đầu bo."""
    prof = [(0, 0.7), (0.025, 1.0)]
    for i in range(ribs):
        c, w = 0.1 + 0.8 * (i + 0.5) / ribs, 0.8 / ribs
        prof += [(c - w * 0.36, 1.0), (c - w * 0.2, rib), (c + w * 0.2, rib), (c + w * 0.36, 1.0)]
    prof += [(0.975, 1.0), (1, 0.7)]
    a, b = Vector(a), Vector(b)
    k = [q[1] for q in prof]
    return sweep([a.lerp(b, q[0]) for q in prof], lambda t: r * k[round(t * (len(k) - 1))], color, n, angle=50)


def handle(w, h, r=0.02, x=0.0, y=0.0, z=0.0, color=0x4a5061, soft=DARK, lug=STEEL, ribs=8):
    """Quai xách trên mặt phẳng ngang z: hai chân có tai bắt ốc, thân cong, giữa bọc cao su. Chạy theo trục x."""
    c = h * 0.55
    arc = [(x - w / 2 + c * (1 - math.cos(math.radians(a))), y, z + h - c + c * math.sin(math.radians(a))) for a in range(0, 91, 15)]
    out = [sweep([(x - w / 2, y, z)] + arc + [(2 * x - px, py, pz) for px, py, pz in reversed(arc)] + [(x + w / 2, y, z)], r, color, 8)]
    out.append(grip((x - w / 2 + c, y, z + h), (x + w / 2 - c, y, z + h), r * 1.55, soft, ribs))
    for s in (-1, 1):
        out += [rbox((r * 4.2, r * 5, r * 2.2), (x + s * w / 2, y, z + r * 0.9), color, r * 0.6, 2), sweep([(x + s * w / 2, y - r * 2.9, z + r * 2.1), (x + s * w / 2, y + r * 2.9, z + r * 2.1)], r * 1.25, lug, 12, angle=40)]
    return out


def bellows(rings, r0, r1, a, b, color, n=14):
    """Ống xếp cao su từ a tới b, bán kính r0 thu về r1."""
    a, b = Vector(a), Vector(b)
    m = rings * 2
    return sweep([a.lerp(b, i / m) for i in range(m + 1)], lambda t: (r0 + (r1 - r0) * t) * (1.0 if round(t * m) % 2 else 0.84), color, n, angle=50)


# ---------- bước cuối ----------

def outline(*parts):
    """Bản sao trơn của vài khối lớn, trả làm prop `<tên>Edge`: game phình khối này ra để vẽ viền sáng, nên viền chỉ ôm dáng ngoài."""
    out = []
    for o in flat(*parts):
        c = o.copy()
        c.data = o.data.copy()
        c.data.set_sharp_from_angle(angle=math.pi)  # còn cạnh sắc thì phình ra bị nứt
        bpy.context.collection.objects.link(c)
        out.append(c)
    return out


def finish(parts, reach=0.14, dark=0.62, edge=1.2, rays=96, shadow=(0.34, 0.27, 0.45), ground=False):
    """Nướng bóng khe và mép sáng vào `Col`. Gọi một lần, sau cùng, với toàn bộ object của một prop; trả lại chính danh sách đó.
    reach: tầm che (m); dark: khe kín tối đi bao nhiêu (0..1), ngả về màu shadow; edge: mặt bo mép sáng lên mấy lần; ground: sàn z = 0 cũng che."""
    parts = flat(parts)
    for o in parts:
        for m in o.modifiers:
            if m.type == 'BEVEL' and m.width <= 0.03:
                m.material = 1  # đánh dấu mặt bo mép; bo lớn là mặt cong thật, tô sáng sẽ lộ vệt
        while len(o.data.materials) < 2:
            o.data.materials.append(None)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    done, verts, tris = [], [], []
    for o in parts:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        me.calc_loop_triangles()
        at = [o.matrix_world @ v.co for v in me.vertices]
        tris += [tuple(i + len(verts) for i in t.vertices) for t in me.loop_triangles]
        verts += at
        done.append((o, me, at))
    if ground:
        tris += [(len(verts), len(verts) + 1, len(verts) + 2), (len(verts), len(verts) + 2, len(verts) + 3)]
        verts += [Vector(p) for p in ((-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0))]
    bvh = BVHTree.FromPolygons(verts, tris)
    # mọi đỉnh bắn cùng một bó tia rải đều trên mặt cầu: đỉnh kề nhau ra bóng gần nhau, mặt cong không bị vằn
    ball = []
    for i in range(rays):
        h = 1 - (2 * i + 1) / rays
        ball.append(Vector((math.sqrt(1 - h * h) * math.cos(i * 2.399963), math.sqrt(1 - h * h) * math.sin(i * 2.399963), h)))
    for o, me, at in done:
        rot = o.matrix_world.to_3x3().inverted().transposed()
        col, group = me.color_attributes['Col'].data, {}
        for p in me.polygons:
            for l in p.loop_indices:
                n = (rot @ Vector(me.corner_normals[l].vector)).normalized()
                _, loops, mids = group.setdefault((me.loops[l].vertex_index, *(round(x, 2) for x in n)), (n, [], []))
                loops.append(l)
                mids.append(o.matrix_world @ p.center)
        lit = {l for p in me.polygons if p.material_index == 1 for l in p.loop_indices}
        for (i, *_), (n, loops, mids) in group.items():
            # lùi về phía tâm mặt; mặt lớn ít đỉnh thì lấy chỗ thoáng nhất, kẻo một góc nằm trong khe làm tối cả mảng
            mid, k = sum(mids, Vector()) / len(mids), 1.0
            for back in (0.08, 0.3, 0.6) if (mid - at[i]).length > 0.12 else (0.3,):
                q, hit, full = at[i].lerp(mid, back) + n * 0.002, 0.0, 0.0
                for d in ball:
                    w = d.dot(n)
                    if w > 0.02:
                        full += w
                        far = bvh.ray_cast(q, d, reach)[3]
                        if far is not None:
                            hit += w * (1 - far / reach)
                k = min(k, dark * min(1.0, 1.5 * hit / full))
            for l in loops:
                c, up = col[l].color, edge if l in lit else 1.0
                col[l].color = (*[min(1.0, c[j] * up * (1 - k + k * shadow[j])) for j in range(3)], 1)
        o.modifiers.clear()
        o.data = me
    return parts


def build():
    """Bày cả kho lên một tấm để chọn món: hero.sh packages/assets/tools/heroes/_kit.py --mode final."""
    o = [plate(2.5, 1.36, 0.05, 0x8d97ab, 0.06, 0.012, 2, z=0.17, y=0.05)]
    rows = [
        [screws(corners(0.2, 0.2, 0.03), 0.02), knob(r=0.08, d=0.07), gauge(r=0.11), [toggle(-0.06, 0, 0.09), toggle(0.06, 0, 0.09, False)], grille(0.13, 7, hub=0xe8833a), vents(0.2, 5, lip=0xb7c0d0), hazard(0.26, 0.09)],
        [[led(-0.07), led(0, color=0xffd23f), led(0.07, color=0xff5a4a)], [button(-0.06), button(0.07, square=True, color=0x4fc3c0)], slider(0.28, 0.7), screen(0.28, 0.2, 0x2f8f86), hinge(0.2, 0.018), latch(0.1, 0.15), label(0.22, 0.13, WHITE, DARK, (1, 0.6, 0.8))],
        [frame(0.24, 0.2, 0.04, 0.03, STEEL), scale_h(0.24, 13, DARK, z=0.03), scale_v(0.22, 9, DARK, x=-0.02), torus(0.09, 0.02, 0xe8833a, 24, 8, y=-0.018), tape(0.26, 0.07, roll=4), chip(0.18, 0.08, paint=0x8d97ab), emblem(0.22, DARK)],
    ]
    for j, row in enumerate(rows):
        for i, parts in enumerate(row):
            o += on(parts, (-1.05 + i * 0.35, 0, 0.62 - j * 0.32))
    o += handle(0.5, 0.2, 0.022, x=-0.6, y=0.025, z=0.85) + [bellows(5, 0.08, 0.04, (0.3, 0.025, 0.84), (0.3, 0.025, 1.04), 0x3a4152)]
    o += [grip((-1.1, -0.03, -0.32), (-0.65, -0.03, -0.32), 0.04, 0xd9503f), coil((-0.5, -0.03, -0.26), (0.1, -0.03, -0.32), DARK, 0.026, 0.008, 9, sag=0.05),
          pipe([(0.5, 0, -0.22), (0.7, -0.05, -0.4), (0.9, -0.05, -0.28), (1.12, 0, -0.42)], 0.022, 0xd9503f), clamp((0.52, -0.005, -0.23), 0.022, axis='x')]
    o += on(strap([(0, 0.09), (-0.03, 0.085), (-0.045, 0.06), (-0.045, -0.04), (0, -0.05)], 0.07, 0xd9503f), (0.3, 0, -0.32))
    return {'kit': finish(o)}
