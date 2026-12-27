"""Tàu Hải Âu nhìn từ trong: sáu phòng khớp shared/ship.ts (tường, cửa, chỗ cháy, chỗ thủng, chỗ thùng), trần, đèn ấm, dải báo động.

Đồ sát tường nhô tối đa 0,5 m khỏi mặt tường. Lò tròn (-5,6; 5) và bàn lái, khoang cứu sinh là vật cản đã có trong luật."""
import math, random, sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[2] / 'dungeon' / 'models')]
from haiau_lib import *

ROOMS = {'bridge': (-5, 5, -20, -12), 'hall': (-1.7, 1.7, -12, 10), 'lab': (-9.4, -1.7, -9, -1), 'cargo': (1.7, 10, -9, 1), 'engine': (-9.4, -1.7, 1, 9), 'bay': (-5.5, 5.5, 10, 19)}
DOORS = [(0, -12, 1.4, 'x'), (-1.7, -5, 1.3, 'z'), (1.7, -4, 1.3, 'z'), (-1.7, 5, 1.3, 'z'), (0, 10, 1.4, 'x')]
CEIL, IN = 3.4, 0.15
FLOOR = {'bridge': (0x3a4357, 0x424c62), 'hall': (0x565d6e, 0x4a5061), 'lab': (0x8f9c98, 0x7f8d8a), 'cargo': (0x6e5a48, 0x625041), 'engine': (0x3d404a, 0x474a55), 'bay': (0x4c5266, 0x565d72)}
# tường: (phòng, trục, đường, đầu, cuối, hướng vào phòng)
SIDES = [(n, *s) for n, (x0, x1, z0, z1) in ROOMS.items() for s in (('x', z0, x0, x1, 1), ('x', z1, x0, x1, -1), ('z', x0, z0, z1, 1), ('z', x1, z0, z1, -1))]


def P(axis, c, u, y, off, into):
    """Điểm trên tường: u dọc tường, off nhô vào phòng tính từ mặt tường."""
    d = c + into * (IN + off)
    return (u, y, d) if axis == 'x' else (d, y, u)


def W(axis, c, into, u, y, off, w, h, d, color, r=0.0):
    x, yy, z = P(axis, c, u, y, off + d / 2, into)
    return B(x, yy, z, w if axis == 'x' else d, h, d if axis == 'x' else w, color, r)


def spans(axis, c, a, b):
    """Đoạn tường đặc giữa a và b, chừa cửa."""
    holes = sorted((x - w, x + w) if axis == 'x' else (z - w, z + w) for x, z, w, al in DOORS if al == axis and abs((z if axis == 'x' else x) - c) < 0.01)
    out, s = [], a
    for p, q in [h for h in holes if h[1] > a and h[0] < b] + [(b, b)]:
        if p - s > 0.05:
            out.append((s, p))
        s = q
    return out


def shell(room):
    x0, x1, z0, z1 = ROOMS[room]
    a, b = FLOOR[room]
    o = []
    # sàn ghép tấm
    nx, nz = max(1, round((x1 - x0) / 2)), max(1, round((z1 - z0) / 2))
    for i in range(nx):
        for j in range(nz):
            w, d = (x1 - x0) / nx, (z1 - z0) / nz
            o.append(B(x0 + w * (i + 0.5), -0.06, z0 + d * (j + 0.5), w - 0.03, 0.12, d - 0.03, a if (i + j) % 2 else b, shade=(1, 1)))
    o.append(B((x0 + x1) / 2, -0.13, (z0 + z1) / 2, x1 - x0, 0.04, z1 - z0, DARK))
    for _, axis, c, s0, s1, into in (s for s in SIDES if s[0] == room):
        window = room == 'bridge' and axis == 'x' and c == z0
        for u0, u1 in spans(axis, c, s0, s1):
            u, w = (u0 + u1) / 2, u1 - u0
            seg = lambda y0, y1, color, off=0.0, d=IN, r=0.0: o.append(W(axis, c, into, u, (y0 + y1) / 2, off - IN, w, y1 - y0, d, color, r))
            seg(0, 1.05, NAVY)
            if window:
                seg(2.95, CEIL, CREAM)
            else:
                seg(1.05, CEIL, CREAM)
                seg(2.62, 2.74, ORANGE, off=IN, d=0.03)
            seg(1.05, 1.16, ORANGE, off=IN, d=0.06)
            seg(0, 0.14, DARK, off=IN, d=0.04)
            if window:
                continue
            n = max(1, round(w / 2.2))
            for i in range(n + 1):
                v = u0 + 0.14 + (w - 0.28) * i / n
                o.append(W(axis, c, into, v, CEIL / 2, 0, 0.16, CEIL, 0.07, CREAM_D))
            for i in range(n):
                v = u0 + w * (i + 0.5) / n
                o.append(W(axis, c, into, v, 0.6, 0, min(1.5, w / n - 0.4), 0.62, 0.04, NAVY_L))
    return o


def doorframe(room):
    o = []
    x0, x1, z0, z1 = ROOMS[room]
    for x, z, w, al in DOORS:
        for _, axis, c, s0, s1, into in (s for s in SIDES if s[0] == room):
            u, line = (x, z) if al == 'x' else (z, x)
            if axis != al or abs(line - c) > 0.01 or not s0 < u < s1:
                continue
            q = lambda v, y: P(axis, c, v, y, 0.02, into)
            a, b = max(s0 + 0.12, u - w), min(s1 - 0.12, u + w)
            o.append(T([q(a, 0), q(a, 2.3), q(a + 0.35, 2.68), q(b - 0.35, 2.68), q(b, 2.3), q(b, 0)], 0.09, ORANGE, 6))
            o.append(W(axis, c, into, u, (2.72 + CEIL) / 2, -IN, b - a + 0.1, CEIL - 2.72, IN, CREAM))
    return o


def porthole(axis, c, into, u, y=1.85, r=0.55):
    x, yy, z = P(axis, c, u, y, 0.04, into)
    face = 'z' if axis == 'x' else 'x'
    sky = [disc(x, yy, z, r, 0.05, 0x0d1430, 12, face, shade=(1, 1)), ring(x, yy, z, r + 0.03, 0.07, METAL, 12, 4, face)]
    rnd = random.Random(int(u * 10) + 77)
    stars = []
    for _ in range(5):
        a, k = rnd.random() * 6.28, rnd.random() * r * 0.8
        sx, sy, sz = P(axis, c, u + math.cos(a) * k, y + math.sin(a) * k, 0.075, into)
        stars.append(B(sx, sy, sz, 0.035, 0.035, 0.035, 0xdfeaff))
    return sky, stars


def plant(x, y, z, k, rnd, leaves=3):
    o = [L(x, y, z, [(0.13 * k, 0), (0.18 * k, 0.22 * k)], 6, ORANGE, bottom=False)]
    for i in range(leaves):
        a = i * 2.1 + rnd.random()
        o.append(ball(x + math.cos(a) * 0.08 * k, y + (0.34 + 0.12 * i) * k, z + math.sin(a) * 0.08 * k, (0.19 - 0.025 * i) * k, LEAF if i % 2 else LEAF_D, 5, 3))
    return o


def bridge():
    o, g = shell('bridge') + doorframe('bridge'), []
    # khung kính mũi
    for x in (-4.85, -2.5, 2.5, 4.85):
        o.append(T([(x, 1.05, -19.82), (x * 0.96, 2.98, -19.82)], 0.09, METAL, 6))
    for y in (1.12, 2.93):
        o.append(T([(-4.85, y, -19.8), (4.85, y, -19.8)], 0.08, ORANGE, 6))
    # kệ của radio
    o += [B(-2.2, 0.42, -19.65, 1.2, 0.84, 0.4, NAVY_L, 0.06), B(-2.2, 0.87, -19.63, 1.32, 0.08, 0.46, CREAM, 0.02)]
    # bàn phụ sát tường hai bên, chừa chỗ thủng bên trái (z = -16,5)
    for x, z in ((-4.62, -13.6), (4.62, -14.4), (4.62, -16.6)):
        o += [B(x, 0.5, z, 0.46, 1.0, 1.5, METAL, 0.06), B(x, 1.03, z, 0.5, 0.08, 1.6, CREAM, 0.02)]
        for i in range(3):
            g.append(B(x * 0.985, 1.085, z - 0.45 + i * 0.45, 0.22, 0.025, 0.28, COOL if i % 2 else WARM))
    # ghế phi công hai bên bàn lái
    for x in (-1.55, 1.55):
        o += turn([cyl(0, 0, 0, 0.3, 0.06, 10, DARK), cyl(0, 0.05, 0, 0.09, 0.4, 8, STEEL), B(0, 0.52, 0, 0.7, 0.16, 0.62, NAVY, 0.07),
                   B(0, 0.82, 0.3, 0.6, 0.48, 0.14, NAVY, 0.07), B(0, 1.11, 0.31, 0.36, 0.14, 0.16, ORANGE, 0.05)], x * 0.84, -18.3, 0)
    for x in (-3.4, 3.4):
        g.append(B(x, 3.3, -17, 0.9, 0.06, 0.5, WARM))
    g.append(B(0, 3.3, -15, 1.4, 0.06, 0.6, WARM))
    # vũ trụ ngoài kính: sao và một hành tinh có vành
    rnd = random.Random(3)
    for i in range(36):
        s = 0.035 + rnd.random() * 0.05
        g.append(B(rnd.uniform(-9, 9), rnd.uniform(0.6, 4.8), -22.5 - rnd.random(), s, s, s, 0xdfeaff if i % 4 else 0xffd9a0))
    g.append(ball(-4.4, 2.5, -23, 0.75, 0x3f8f78, 12, 7))
    o += [T([(-4.4 + math.cos(a) * 1.3, 2.5 + math.cos(a) * 0.35, -23 + math.sin(a) * 0.9) for a in (math.pi * i / 10 for i in range(20))], 0.06, ORANGE, 3, closed=True)]
    return o, g


def hall():
    o, g = shell('hall') + doorframe('hall'), []
    for _, axis, c, s0, s1, into in (s for s in SIDES if s[0] == 'hall' and s[1] == 'z'):
        for u0, u1 in spans(axis, c, s0, s1):
            a, b = u0 + 0.35, u1 - 0.35
            if b - a < 0.8:
                continue
            o.append(T([P(axis, c, a, 1.3, 0.13, into), P(axis, c, b, 1.3, 0.13, into)], 0.035, STEEL, 6))
            for i in range(3):
                u = a + (b - a) * i / 2
                o.append(T([P(axis, c, u, 1.18, 0, into), P(axis, c, u, 1.3, 0.13, into)], 0.025, METAL, 4))
        for y, col in ((3.05, TEAL), (3.18, ORANGE)):
            o.append(T([P(axis, c, s0 + 0.1, y, 0.09, into), P(axis, c, s1 - 0.1, y, 0.09, into)], 0.055, col, 6))
    # cửa sổ tròn, tủ cứu hoả, áp phích
    for c, into, u in ((-1.7, 1, -9.6), (1.7, -1, -9.6), (1.7, -1, 3.2), (-1.7, 1, -1.5)):
        a, s = porthole('z', c, into, u, 1.85, 0.42)
        o += a
        g += s
    for c, into, u in ((-1.7, 1, 1.0), (1.7, -1, -0.8)):
        o += [W('z', c, into, u, 1.75, 0, 0.6, 0.75, 0.14, RED, 0.04), W('z', c, into, u, 1.75, 0.14, 0.38, 0.1, 0.03, WHITE), W('z', c, into, u, 1.75, 0.14, 0.1, 0.38, 0.03, WHITE)]
    for c, into, u, col in ((-1.7, 1, 8, TEAL), (1.7, -1, -7.2, YELLOW)):
        o += [W('z', c, into, u, 1.95, 0, 0.9, 0.7, 0.05, col, 0.02), W('z', c, into, u, 1.9, 0.05, 0.6, 0.12, 0.02, NAVY), W('z', c, into, u, 2.12, 0.05, 0.3, 0.14, 0.02, WHITE)]
    for z in (-9, -4.5, 0, 4.5, 8):
        g.append(B(0, 3.32, z, 0.5, 0.05, 1.1, WARM))
        o.append(T([(-1.5, 0.0, z + 1.6), (-1.5, 0.02, z + 1.6)], 0.03, ORANGE, 4))
    return o, g


def lab():
    o, g = shell('lab') + doorframe('lab'), []
    rnd = random.Random(31)
    # bàn trồng cây dọc tường sau và trái, chừa chỗ thủng (z = -5)
    for x, z, w, d, n in ((-6, -8.6, 2.6, 0.46, 3), (-9.08, -7.0, 0.34, 1.3, 2), (-9.08, -3.0, 0.34, 1.3, 2), (-6.4, -1.4, 3.0, 0.46, 3)):
        o += [B(x, 0.42, z, w, 0.84, d, CREAM, 0.05), B(x, 0.88, z, w + 0.06, 0.08, d + 0.04, METAL)]
        for i in range(n):
            t = (i + 0.5) / n - 0.5
            o += plant(x + (t * w if w > d else 0), 0.92, z + (t * d if d > w else 0), 0.9 + rnd.random() * 0.25, rnd, 2)
    # hai tủ kính ươm sát tường trước
    for x in (-3.0,):
        o += [B(x, 0.3, -1.4, 1.1, 0.6, 0.45, NAVY, 0.05), B(x, 2.25, -1.4, 1.1, 0.14, 0.45, NAVY, 0.04)]
        for sx in (-0.52, 0.52):
            o += [T([(x + sx, 0.6, -1.2), (x + sx, 2.2, -1.2)], 0.03, STEEL, 4), T([(x + sx, 0.6, -1.6), (x + sx, 2.2, -1.6)], 0.03, STEEL, 4)]
        o += [B(x, 1.4, -1.4, 1.0, 0.04, 0.4, COOL)] + plant(x - 0.25, 0.6, -1.4, 0.8, rnd, 2) + plant(x + 0.25, 1.42, -1.4, 0.7, rnd, 2)
        g.append(B(x, 2.16, -1.4, 0.9, 0.04, 0.3, 0xd9a0ff))
    for u in (-7.6, -2.4):
        a, s = porthole('z', -9.4, 1, u, 2.05, 0.5)
        o += a
        g += s
    for x in (-7.2, -5.4):
        a, s = porthole('x', -9, 1, x, 2.0, 0.45)
        o += a
        g += s
    for axis, c, into, u in (('x', -9, 1, -8.4), ('x', -9, 1, -3.0), ('z', -9.4, 1, -6.3), ('x', -1, -1, -8.2)):
        o.append(W(axis, c, into, u, 2.3, 0, 1.0, 0.06, 0.3, WOOD))
        for k in (-0.28, 0.28):
            x, y, z = P(axis, c, u + k, 2.33, 0.17, into)
            o += plant(x, y, z, 0.66, rnd, 1)
            o.append(T([P(axis, c, u + k, 2.3, 0.31, into), P(axis, c, u + k + 0.1, 1.95, 0.33, into), P(axis, c, u + k, 1.6 + rnd.random() * 0.2, 0.3, into)], 0.022, LEAF, 3))
    for x, z in ((-9.0, -8.6), (-9.0, -1.4)):
        o += [cyl(x, 0, z, 0.26, 0.45, 8, METAL), cyl(x, 2.0, z, 0.27, 0.18, 8, ORANGE)]
        for a in (0.6, 2.7, 4.8):
            o.append(T([(x + math.cos(a) * 0.23, 0.45, z + math.sin(a) * 0.23), (x + math.cos(a) * 0.23, 2.0, z + math.sin(a) * 0.23)], 0.02, STEEL, 3))
        o += [T([(x, 0.45, z), (x + 0.06, 1.0, z), (x - 0.04, 1.5, z)], 0.03, LEAF_D, 4), ball(x - 0.04, 1.55, z, 0.18, LEAF, 5, 3)]
    # tấm thoát nước giữa sàn
    for i in range(1):
        o.append(B(-5.55, 0.006, -5.0, 2.0, 0.012, 0.14, METAL))
        g.append(cyl(x, 0.46, z, 0.2, 0.03, 8, 0x8affc0))
    for x, z in ((-6.8, -5), (-4, -5)):
        g.append(B(x, 3.32, z, 1.2, 0.05, 0.6, 0xf3ffd8))
    return o, g


def cargo():
    o, g = shell('cargo') + doorframe('cargo'), []
    rnd = random.Random(5)
    cols = (WOOD, TEAL, ORANGE, CREAM_D, NAVY_L, 0x8a9a5b)

    def shelf(x, z, w, along):
        for k in (-1, 1):
            for j in (-0.2, 0.2):
                a, b = (k * w / 2, j) if along == 'x' else (j, k * w / 2)
                o.append(B(x + a, 1.3, z + b, 0.07, 2.6, 0.07, ORANGE))
        for y in (0.35, 1.25, 2.15):
            o.append(B(x, y, z, w if along == 'x' else 0.46, 0.06, 0.46 if along == 'x' else w, METAL))
            u = -w / 2 + 0.35
            while u < w / 2 - 0.25:
                s, h = 0.36 + rnd.random() * 0.18, 0.28 + rnd.random() * 0.3
                px, pz = (x + u, z) if along == 'x' else (x, z + u)
                o.append(B(px, y + 0.03 + h / 2, pz, s if along == 'x' else 0.38, h, 0.38 if along == 'x' else s, rnd.choice(cols), 0.035 if y < 0.5 else 0.0))
                u += s + 0.14

    shelf(3.8, -8.6, 2.6, 'x')
    shelf(7.0, -8.6, 2.4, 'x')
    shelf(9.6, -2.4, 2.4, 'z')
    shelf(6.4, 0.6, 3.0, 'x')
    # lưới giữ hàng trên tường phải, quanh chỗ thủng thì để trống
    for u0, u1 in ((-8.0, -6.6), (-1.0, 0.6)):
        o.append(B(9.72, 0.6, (u0 + u1) / 2, 0.24, 1.1, u1 - u0 - 0.2, WOOD, 0.05))
        for i in range(5):
            u = u0 + (u1 - u0) * i / 4
            o += [T([(9.55, 0.1, u), (9.55, 2.3, u)], 0.018, YELLOW, 4)]
        for y in (0.5, 1.1, 1.7, 2.3):
            o.append(T([(9.55, y, u0), (9.55, y, u1)], 0.018, YELLOW, 4))
    # ray cẩu trên trần
    o += [T([(2.1, 3.15, -4), (9.7, 3.15, -4)], 0.08, METAL, 6), B(6, 3.0, -4, 0.5, 0.22, 0.4, YELLOW, 0.05), T([(6, 2.9, -4), (6, 2.45, -4), (6.14, 2.38, -4)], 0.025, DARK, 4)]
    for x, z in ((4, -4), (8, -4), (6, -7)):
        g.append(B(x, 3.32, z, 0.6, 0.05, 0.6, WARM))
    return o, g


def engine():
    o, g = shell('engine') + doorframe('engine'), []
    fx, fz = -5.6, 5
    o += [cyl(fx, 0, fz, 1.3, 0.3, 20, METAL), L(fx, 0.3, fz, [(1.12, 0), (1.22, 0.15), (1.22, 0.4)], 20, NAVY),
          L(fx, 1.75, fz, [(1.22, 0), (1.22, 0.3), (0.95, 0.62), (0.5, 0.85)], 20, NAVY), cyl(fx, 2.55, fz, 0.42, 0.85, 12, METAL)]
    for y in (0.7, 1.75):
        o.append(ring(fx, y, fz, 1.2, 0.09, ORANGE, 20, 6))
    for i in range(8):
        a = math.pi / 4 * (i + 0.5)
        o.append(T([(fx + math.cos(a) * 1.18, 0.7, fz + math.sin(a) * 1.18), (fx + math.cos(a) * 1.18, 1.75, fz + math.sin(a) * 1.18)], 0.09, STEEL, 6))
    g += [L(fx, 0.72, fz, [(0.8, 0), (1.04, 0.3), (1.04, 0.72), (0.8, 1.0)], 16, 0xffa040, shade=(1, 1))]
    # ống chạy quanh tường
    for y, r, col, off in ((2.95, 0.13, ORANGE, 0.16), (2.6, 0.09, STEEL, 0.12), (0.35, 0.11, TEAL, 0.14)):
        o.append(T([(-9.25 + off, y, 1.3), (-9.25 + off, y, 8.7)], r, col, 7))
        o.append(T([(-9.1, y, 8.85 - off), (-2.0, y, 8.85 - off)], r, col, 7))
        o.append(T([(-9.1, y, 1.15 + off), (-2.0, y, 1.15 + off)], r, col, 7))
    for x, z in ((-7.4, 8.8), (-3.0, 8.8), (-7, 1.2), (-4, 1.2)):
        o.append(T([(x, 0, z), (x, 3.4, z)], 0.08, METAL, 6))
        o.append(ring(x, 1.6, z + (-0.1 if z > 5 else 0.1), 0.17, 0.035, RED, 10, 4, 'z'))
    for x in (-6.4, -5.2, -4.0):
        o += [B(x, 0.7, 8.62, 1.0, 1.4, 0.44, CREAM, 0.06), disc(x - 0.2, 1.1, 8.38, 0.17, 0.05, WHITE, 10), disc(x + 0.22, 1.1, 8.38, 0.14, 0.05, DARK, 10)]
        g.append(B(x, 0.62, 8.38, 0.6, 0.08, 0.02, 0x7dff8a))
    for y in (1.0, 1.8):
        o.append(T([(fx, y + 1.0, fz - 1.0), (fx, 3.1, fz - 2.2), (fx, 3.1, 1.3)], 0.09, TEAL if y > 1 else ORANGE, 6))
    for x, z in ((-8, 3), (-3.4, 7)):
        g.append(B(x, 3.32, z, 0.7, 0.05, 0.5, 0xffc27a))
    return o, g


def bay():
    o, g = shell('bay') + doorframe('bay'), []
    # đường ray đưa khoang ra ngoài và vạch cảnh báo quanh cửa khoang
    for x in (-0.95, 0.95):
        o.append(B(x, 0.04, 16.3, 0.14, 0.08, 5.0, STEEL, 0.02))
    for i in range(9):
        o.append(B(0, 0.025, 14.0 + i * 0.6, 2.3, 0.05, 0.14, METAL))
    for i in range(24):
        a = 2 * math.pi * i / 24
        x, z = math.cos(a) * 2.6, 15.6 + math.sin(a) * 2.6
        if z < 17.6:
            o.append(B(x, 0.008, z, 0.34, 0.016, 0.12, YELLOW if i % 2 else DARK, yaw=-a - math.pi / 2))
    # vòm cửa phóng phía đuôi
    o.append(T([(-2.3, 0, 18.75), (-2.3, 2.2, 18.75), (-1.3, 3.15, 18.75), (1.3, 3.15, 18.75), (2.3, 2.2, 18.75), (2.3, 0, 18.75)], 0.14, ORANGE, 7))
    for x in (-3.9, 3.9):
        for i in range(3):
            o += [B(x + (i - 1) * 0.6, 1.15, 18.68, 0.5, 2.3, 0.34, CREAM_D, 0.06), B(x + (i - 1) * 0.6, 1.75, 18.5, 0.26, 0.4, 0.03, DARK)]
    # ghế băng và bình khí
    for x, z in ((-5.1, 12.2), (-5.1, 16.4), (5.1, 16.6)):
        o += [B(x, 0.45, z, 0.46, 0.16, 1.7, NAVY, 0.05), B(x * 1.035, 0.95, z, 0.14, 0.6, 1.7, NAVY, 0.05), B(x, 0.2, z, 0.3, 0.4, 1.5, METAL)]
    for z in (10.6, 11.0, 14.3):
        o += [cyl(-5.1, 0, z, 0.17, 1.1, 8, TEAL), L(-5.1, 1.1, z, [(0.17, 0), (0.07, 0.13)], 8, STEEL)]
    for c, into, u in ((-5.5, 1, 14.3), (5.5, -1, 11.6)):
        a, s = porthole('z', c, into, u, 2.0, 0.55)
        o += a
        g += s
    for x, z in ((-3, 13), (3, 13), (0, 17.5)):
        g.append(B(x, 3.32, z, 0.9, 0.05, 0.5, WARM))
    return o, g


def ceil():
    o = []
    for x0, x1, z0, z1 in ROOMS.values():
        o.append(B((x0 + x1) / 2, CEIL + 0.08, (z0 + z1) / 2, x1 - x0, 0.14, z1 - z0, CREAM_D, shade=(1, 1)))
        along = x1 - x0 > z1 - z0
        n = max(2, round((max(x1 - x0, z1 - z0)) / 2.4))
        for i in range(1, n):
            if along:
                x = x0 + (x1 - x0) * i / n
                o.append(B(x, CEIL - 0.03, (z0 + z1) / 2, 0.18, 0.1, z1 - z0 - 0.3, METAL))
            else:
                z = z0 + (z1 - z0) * i / n
                o.append(B((x0 + x1) / 2, CEIL - 0.03, z, x1 - x0 - 0.3, 0.1, 0.18, METAL))
    return o


def alarm():
    o = []
    for room, axis, c, s0, s1, into in SIDES:
        if room == 'bridge' and c == -20:
            continue
        for u0, u1 in spans(axis, c, s0, s1):
            if u1 - u0 > 0.8:
                o.append(W(axis, c, into, (u0 + u1) / 2, 2.86, 0, u1 - u0 - 0.5, 0.06, 0.04, ALARM))
    return o


def build():
    out = {}
    for f in (bridge, hall, lab, cargo, engine, bay):
        out[f.__name__], out[f.__name__ + 'Glow'] = f()
    out['ceil'], out['alarm'] = ceil(), alarm()
    return out
