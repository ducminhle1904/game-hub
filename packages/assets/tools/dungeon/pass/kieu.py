"""Kiệu hoa của tầng 2. Mặt trước (cửa rèm) quay ra +Z của game; gốc ở giữa đáy, game tự nâng kiệu lên cho bay.

| Node | Gốc | Ghi chú |
|---|---|---|
| kieu | giữa đáy kiệu | sàn, bốn cột, vách hoa văn, mái cong, hai đòn khiêng dọc theo Z; rộng 3,0, dài 4,8, cao 3,3 m |
| kieu_glow | như kiệu | bốn đèn treo góc mái |
| kieu_curtain | mép trên của rèm, sát cột: (0,86; 2,0; 0,9) | MỘT cánh rèm phải, rủ vào giữa (về -X). Cánh trái: đặt ở x = -0,86 và scale.x = -1. Mở: thu scale.x còn 0,22 (vải dồn về cột, nếp dày lên). Bung: tách ra cho bay, xoay quanh gốc |
| kieu_tail | như kiệu | chóp đuôi cọp thò dưới rèm phía trước, nhánh `saved`; ẩn khi không có cọp |
Lòng kiệu sơn tối, rộng 1,6 x 1,6 x 1,7 m: rèm mở là thấy khoảng đen, đủ chỗ cho cọp nằm hay lễ vật.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c4 import *

DARK, DARK_D, ROSE, TEAL, FUR = 0x2a1824, 0x180d16, 0xf07f96, 0x2f8f88, 0xe8923a
W, D, H0, H1 = 0.92, 0.9, 0.3, 2.08  # nửa rộng, nửa sâu, mặt sàn, đầu cột
ON = {'sole': ['ground', 'deck'], 'king': ['plate', 'cap', 'finial'], **{f'kpost{i}': ['deck', 'plate'] for i in range(4)}, 'pole0': ['grip0'], 'pole1': ['grip1'], 'grip0': ['deck'], 'grip1': ['deck'], 'rail': ['kpost0', 'kpost1'], **{f'klamp{i}': ['cap'] for i in range(4)}}


def petal(at, r, color):
    """Hoa năm cánh dẹt quay ra trước."""
    x, y, z = at
    q = [(x + r * k * math.sin(a), y, z + r * k * math.cos(a)) for i in range(5) for k, a in ((1, -2 * math.pi * i / 5 + 0.3), (1, -2 * math.pi * i / 5 - 0.3), (0.45, -2 * math.pi * (i + 0.5) / 5))]
    return [mesh(q, [tuple(reversed(range(15)))], color), disc(r * 0.3, (x, y - 0.005, z), GOLD, 0.04, 5)]


def kieu():
    out, glow = [], []
    out += [named('deck', box((2 * W + 0.24, 2 * D + 0.24, 0.16), (0, 0, 0.22), RED)), named('sole', box((2 * W + 0.06, 2 * D + 0.06, 0.15), (0, 0, 0.075), GOLD_D)), named('king', limb([(0, 0, 2.15), (0, 0, 2.8)], [0.13, 0.13], 5, RED_D)), box((2 * W + 0.3, 2 * D + 0.3, 0.05), (0, 0, 0.31), GOLD)]
    for i, (sx, sy) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))):
        out.append(named(f'kpost{i}', box((0.13, 0.13, H1 - H0), (sx * W, sy * D, (H0 + H1) / 2), RED_D)))
        for z in (0.42, 1.98):
            out.append(box((0.18, 0.18, 0.07), (sx * W, sy * D, z), GOLD))
    # lòng kiệu tối, mặt quay vào trong
    inner = [(-0.86, -0.84), (-0.86, 0.84), (0.86, 0.84), (0.86, -0.84)]
    v = [(x, y, z) for z in (0.34, 2.07) for x, y in inner]
    out.append(mesh(v, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 2, 1, 0), (4, 5, 6, 7)], lambda i, p: DARK_D if i in (1, 3) else DARK, angle=10))
    # vách ba mặt: nền đỏ, khung vàng, hoa văn lứa đôi
    for a, half, off in ((math.pi / 2, D, W), (-math.pi / 2, D, W), (math.pi, W, D)):
        side = [box((2 * half - 0.12, 0.05, 1.66), (0, 0, 1.18), RED), box((2 * half - 0.12, 0.08, 0.46), (0, -0.01, 0.58), RED_D), stroke([(-half + 0.16, 0.9), (half - 0.16, 0.9), (half - 0.16, 1.92), (-half + 0.16, 1.92)], 0.06, GOLD, at=(0, -0.035, 0), closed=True), *knot((0, -0.04, 1.41), 0.48, GOLD, 0.04)]
        side += petal((-half * 0.5, -0.054, 0.58), 0.17, ROSE) + petal((half * 0.5, -0.054, 0.58), 0.17, ROSE)
        put(side, (off * math.sin(a), -off * math.cos(a), 0), (0, 0, a))
        out += side
    out += [named('plate', box((2 * W + 0.3, 2 * D + 0.3, 0.14), (0, 0, 2.13), RED)), named('rail', box((2 * W - 0.1, 0.08, 0.14), (0, -D, 1.99), GOLD_D))]
    # diềm trước: vải đào vỏ sò
    for i in range(5):
        x0, x1 = -0.84 + i * 0.336, -0.504 + i * 0.336
        out.append(sheet([(x0, -D - 0.06, 2.07), (x0, -D - 0.07, 1.9), ((x0 + x1) / 2, -D - 0.07, 1.8), (x1, -D - 0.07, 1.9), (x1, -D - 0.06, 2.07)], (GOLD, ROSE)[i % 2]))
    # mái cong bốn góc hất, chóp vàng hình nụ sen
    n = 4
    def roof(u, v):
        k, q = (u * 4) % 1, int(u * 4 + 1e-6) % 4
        c = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        a, b = c[q], c[(q + 1) % 4]
        x, y = a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k
        corner = (abs(2 * k - 1)) ** 3
        r = 1.36 * (1 - v) ** 1.15 + 0.12 * v
        return (x * r, y * r, 2.14 + 0.62 * v + 0.26 * corner * (1 - v) ** 2)
    out.append(named('cap', grid(16, 3, roof, lambda i, p: RED_D if i // 16 == 0 else RED if (i % 16) % 2 else 0xd84848, wrap=True, back=0x5a1826, angle=28, shade=(0.9, 1.1))))
    rim = [roof(i / 16, 0) for i in range(16)]
    out.append(tube(rim, 0.05, 4, GOLD, closed=True, angle=40))
    for q in range(4):
        out.append(limb([Vector(roof(q / 4, v)) + Vector((0, 0, 0.03)) for v in (0, 0.33, 0.67, 1)], [0.055, 0.05, 0.05, 0.05], 4, GOLD))
        e = Vector(roof(q / 4, 0))
        out.append(limb([e, e + Vector((e.x * 0.08, e.y * 0.08, 0.13)), e + Vector((e.x * 0.07, e.y * 0.07, 0.32))], [0.06, 0.045, 0], 4, GOLD))
        l = lantern((e.x * 0.97, e.y * 0.97, e.z + 0.02), 0.17, 0.34, glow, shell=(RED, ROSE)[q % 2], name=f'klamp{q}')
        out += l
    out.append(named('finial', lathe([(0.24, 2.72), (0.28, 2.8), (0.14, 2.86), (0.2, 2.98), (0.12, 3.12), (0.0001, 3.3)], 8, lambda i, p: GOLD if p.z < 2.88 else ROSE, bottom=True, top=False, angle=40)))
    # đòn khiêng sơn then, đầu rồng giản lược mạ vàng
    for k, s in enumerate((-1, 1)):
        x = s * (W + 0.2)
        out.append(named(f'pole{k}', limb([(x, -2.1, 0.44), (x, 2.1, 0.44)], [0.075, 0.075], 6, INK)))
        for t in (-1, 1):
            out += [limb([(x, t * 2.05, 0.44), (x, t * 2.24, 0.47), (x, t * 2.4, 0.6)], [0.1, 0.11, 0.05], 5, GOLD), limb([(x, t * 1.7, 0.44), (x, t * 1.82, 0.44)], [0.095, 0.095], 6, RED)]
        out += [named(f'grip{k}', box((0.3, 0.16, 0.24), (x - s * 0.1, y, 0.4), GOLD_D)) for y in (-0.7, 0.7)]
    return out, glow


def curtain():
    """Cánh rèm phải: nếp xếp ly, mép vàng, hai hoa; kéo vào là thành búi vải."""
    n, w, h = 9, 0.88, 1.66
    def f(u, v):
        return (-w * (1 - u), (0.045 if round(u * n) % 2 else -0.045) * (1.15 - 0.4 * v), -h * (1 - v) + (0.05 if round(u * n) % 2 and v == 0 else 0))
    col = lambda i, p: GOLD if i % n == 0 or i < n else (RED if i % n % 2 else RED_L)
    out = [named('veil', grid(n, 3, f, col, back=RED_D, angle=25, shade=(0.85, 1.1)))]
    half = knot((-0.42, -0.06, -0.72), 0.3, GOLD, 0.06)
    out += half + [named('rod', limb([(0.02, 0, 0.0), (-0.88, 0, 0.0)], [0.03, 0.03], 4, GOLD_D))]
    return out


def tail():
    """Chóp đuôi cọp vắt qua ngưỡng cửa."""
    path = [(-0.1, -0.5, 0.45), (-0.12, -0.95, 0.47), (-0.16, -1.16, 0.36), (-0.22, -1.24, 0.16), (-0.38, -1.34, 0.08), (-0.58, -1.36, 0.16), (-0.68, -1.34, 0.32)]
    return [named('tail', limb(path, [0.1, 0.1, 0.105, 0.11, 0.115, 0.12, 0.03], 7, lambda i, p: INK if i // 7 in (1, 3) or i // 7 >= 5 and i < 42 else FUR, angle=60))]


def build():
    k, g = kieu()
    return {'kieu': k, 'kieu_glow': g, 'kieu_curtain': curtain(), 'kieu_tail': tail()}
