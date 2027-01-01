"""Cổng Đôi và Sân Bóng Bờ Đông: thép của nửa sau thế kỷ 20. Mặt trước -Y."""
import math
from mathutils import Vector
from _sky import beams, box, lathe, mesh, name

STEEL, WHITE, CONC, CONC2, PANE, RED, NAVY, CREAM, GRASS, GRASS2, LINE = 0xc4ccd2, 0xf2efe6, 0xcfc8ba, 0xb3ab9c, 0x2c3b47, 0xb8483c, 0x2f4a6b, 0xe9e2d0, 0x5f8f4a, 0x6b9c52, 0xf4f2ea
ON = {'de0': ['ground'], 'de1': ['ground'], 'de2': ['ground'], 'de3': ['ground'], 'dai': [], 'san': ['ground'], 'nha_ve': ['san'], 'co': ['khan_dai'], 'khan_dai': ['ground'], 'vanh': ['ground'], 'suon': ['vanh'], 'mai_che': ['suon'], 'den0': ['ground'], 'den1': ['ground'], 'den2': ['ground'], 'den3': ['ground'], 'bang': ['chan_bang'], 'chan_bang': ['ground'], 'cong': ['ground']}
S, TOP = 26.0, 74.0      # chân ở (±26, ±26); đỉnh trục vòm


def arch(yaw, n=22):
    """vòm parabol tiết diện tam giác, một đỉnh quay vào trong"""
    L, P = S * math.sqrt(2), []
    for i in range(n + 1):
        t = math.sin(math.pi / 2 * (2 * i / n - 1))
        P.append(Vector((L * t, 0, TOP * (1 - t * t))))
    v = []
    for j, p in enumerate(P):
        d = (P[min(j + 1, n)] - P[max(j - 1, 0)]).normalized()
        up, side = Vector((-d.z, 0, d.x)), Vector((0, 1, 0))
        w = 1.05 + 1.75 * abs(p.x / L) ** 1.6
        v += [p - up * w * 1.15, p + up * w * 0.6 + side * w, p + up * w * 0.6 - side * w]
    f = []
    for j in range(n):
        a, b = 3 * j, 3 * j + 3
        f += [(a + i, b + i, b + (i + 1) % 3, a + (i + 1) % 3) for i in range(3)]
    c, s = math.cos(yaw), math.sin(yaw)
    return mesh([(x * c - y * s, x * s + y * c, max(z, 0.0)) for x, y, z in v], [tuple(reversed(q)) for q in f], STEEL, angle=30, shade=(0.96, 1.04))


def arches():
    o, metal, pane, glow = [], [arch(math.pi / 4), arch(-math.pi / 4)], [], []
    for k in range(4):
        x, y = (S, -S, -S, S)[k], (S, S, -S, -S)[k]
        o += [name(lathe([(3.4, 0), (3.2, 0.9), (2.9, 1.1)], 6, CONC, at=(x, y, 0), angle=30), f'de{k}')]
        glow.append(lathe([(3.45, 0.15), (3.45, 0.4)], 6, 0xffd9a0, at=(x, y, 0), top=False, shade=(1, 1)))
    # đài ngắm nối hai đỉnh
    o += [name(lathe([(2.2, TOP - 1.6), (4.6, TOP - 0.4), (4.8, TOP - 0.1), (4.8, TOP + 0.5)], 24, WHITE, bottom=True, angle=30), 'dai'), lathe([(4.9, TOP + 2.6), (4.9, TOP + 3.0), (2, TOP + 3.7), (0.4, TOP + 3.8)], 24, WHITE, bottom=True, angle=30)]
    pane.append(lathe([(4.6, TOP + 0.5), (4.75, TOP + 2.6)], 24, PANE, top=False, angle=60, shade=(1, 1)))
    o.append(beams([((4.72 * math.cos(a), 4.72 * math.sin(a), TOP + 0.4), (4.85 * math.cos(a), 4.85 * math.sin(a), TOP + 2.7)) for a in [math.pi * i / 6 for i in range(12)]], 0.16, WHITE))
    glow.append(lathe([(4.83, TOP + 0.05), (4.83, TOP + 0.38)], 24, 0x9fe0ff, top=False, shade=(1, 1)))
    # quảng trường tròn, nhà vé kính thấp, lối đi bốn phía, bồn cây
    o.append(name(lathe([(13, 0), (13, 0.12)], 36, CONC, angle=30), 'san'))
    o += [lathe([(8.2, 0.12), (8.2, 0.16)], 36, CONC2, angle=30), box((5, 17.5, 0.1), (0, -21.2, 0.05), CONC)]
    for yaw in (0, math.pi / 2, math.pi / 4 * 3):
        pass
    o += [name(lathe([(5.4, 0.1), (5.4, 0.35), (5.0, 0.35)], 28, CONC2, angle=30), 'nha_ve'), lathe([(6.6, 3.5), (6.8, 3.7), (6.8, 4.1), (3, 4.7), (1, 4.8)], 28, WHITE, bottom=True, angle=30)]
    pane.append(lathe([(5.0, 0.35), (5.0, 3.6)], 28, PANE, top=False, angle=60, shade=(1, 1)))
    o.append(beams([((6.2 * math.cos(a), 6.2 * math.sin(a), 0.1), (6.2 * math.cos(a), 6.2 * math.sin(a), 3.7)) for a in [math.pi * i / 7 for i in range(14)]], 0.22, WHITE))
    glow.append(lathe([(6.83, 3.78), (6.83, 4.0)], 28, 0xffcf8a, top=False, shade=(1, 1)))
    for i in range(8):
        a = math.pi * (i + 0.5) / 4
        x, y = 10.6 * math.cos(a), 10.6 * math.sin(a)
        q = box((3.2, 0.7, 0.5), (0, 0, 0.35), CONC2)
        q.rotation_euler, q.location = (0, 0, a + math.pi / 2), (x, y, 0)
        o.append(q)
    return o, metal, pane, glow


def oval(a, b, z, n, p=2.6):
    """bầu dục hơi vuông"""
    out = []
    for i in range(n):
        t = 2 * math.pi * (i + 0.5) / n
        c, s = math.cos(t), math.sin(t)
        out.append((a * math.copysign(abs(c) ** (2 / p), c), b * math.copysign(abs(s) ** (2 / p), s), z))
    return out


def bands(rings, color, flip=False, **kw):
    n, v = len(rings[0]), [q for r in rings for q in r]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rings) - 1) for i in range(n)]
    return mesh(v, [tuple(reversed(q)) for q in f] if flip else f, color, angle=kw.pop('angle', 25), **kw)  # flip: mặt quay vào trong


def stadium():
    o, pane, glow, N = [], [], [], 56
    o.append(name(mesh(oval(26, 18.6, 0.1, N), [tuple(range(N))], GRASS, shade=(1, 1)), 'co'))
    o += [box((2.75, 26, 0.02), (-19.25 + 5.5 * i, 0, 0.115), GRASS2, shade=(1, 1)) for i in range(8)]
    ln = [((-22, s * 13, 0.15), (22, s * 13, 0.15)) for s in (-1, 1)] + [((x, -13, 0.15), (x, 13, 0.15)) for x in (-22, -17, 0, 17, 22)]
    ln += [((4 * math.cos(a), 4 * math.sin(a), 0.15), (4 * math.cos(a + 0.4), 4 * math.sin(a + 0.4), 0.15)) for a in [math.pi * k / 8 for k in range(16)]]
    o.append(beams(ln, 0.22, LINE, 0.03))
    for s in (-1, 1):
        o.append(beams([((s * 22, -3.2, 0.1), (s * 22, -3.2, 2.5)), ((s * 22, 3.2, 0.1), (s * 22, 3.2, 2.5)), ((s * 22, -3.2, 2.5), (s * 22, 3.2, 2.5))], 0.16, WHITE))
    # khán đài tám bậc, khối ghế đổi màu, lối lên trắng
    R = [oval(26, 18.6, 0, N), oval(26, 18.6, 1.4, N)]
    for i in range(8):
        a, b, z = 27 + 1.05 * i, 19.2 + 1.0 * i, 1.4 + 1.25 * i
        R += [oval(a, b, z, N), oval(a, b, z + 1.25, N)]
    R += [oval(37.2, 28.6, 11.4, N)]
    def seat(i, c):
        j, k = divmod(i, N)
        if j < 1:
            return CREAM
        if k % 7 == 0:
            return CONC
        return (NAVY if (k // 7) % 2 else RED) if j % 2 else CONC2
    o.append(name(bands(R, seat, flip=True, shade=(0.92, 1.04)), 'khan_dai'))
    # vành ngoài: tường, dải kính, sườn thép răng lược nghiêng ra
    o.append(name(bands([oval(37.0, 29.6, 0, N), oval(37.0, 29.6, 4.2, N), oval(37.3, 29.9, 4.3, N), oval(37.3, 29.9, 5.0, N), oval(37.0, 29.6, 5.1, N), oval(37.0, 29.6, 12.4, N), oval(37.6, 30.2, 12.5, N), oval(37.6, 30.2, 13.2, N), oval(36.4, 28.2, 13.2, N), oval(36.4, 28.2, 11.3, N)], lambda i, c: CREAM if 6 <= c[2] <= 12 else CONC, shade=(0.9, 1.04)), 'vanh'))
    pane.append(bands([oval(37.05, 29.65, 6.4, N), oval(37.05, 29.65, 8.2, N)], PANE, shade=(1, 1)))
    pane.append(bands([oval(37.05, 29.65, 9.6, N), oval(37.05, 29.65, 11.4, N)], PANE, shade=(1, 1)))
    a, b, c = oval(37.1, 29.7, 0.05, N), oval(38.6, 31.2, 13.6, N), oval(33.0, 24.6, 16.2, N)
    o.append(name(beams([(p, q) for p, q in zip(a, b)] + [(p, q) for p, q in zip(b, c)], 0.42, WHITE), 'suon'))
    d, e = oval(38.6, 31.2, 13.7, N), oval(33, 24.6, 16.3, N)
    roof = [p for p in d + e]
    o.append(name(mesh(roof + [(x, y, z - 0.25) for x, y, z in roof], [(i, (i + 1) % N, N + (i + 1) % N, N + i) for i in range(N)] + [(3 * N + i, 3 * N + (i + 1) % N, 2 * N + (i + 1) % N, 2 * N + i) for i in range(N)] + [(N + i, N + (i + 1) % N, 3 * N + (i + 1) % N, 3 * N + i) for i in range(N)], CREAM, angle=25, shade=(0.96, 1.04)), 'mai_che'))
    glow.append(bands([oval(32.95, 24.55, 16.05, N), oval(32.95, 24.55, 16.28, N)][::-1], 0xfff0cc, shade=(1, 1)))
    # bốn giàn đèn
    for k, (x, y) in enumerate(((33.4, 26.6), (-33.4, 26.6), (-33.4, -26.6), (33.4, -26.6))):
        t = math.atan2(-y, -x) + math.pi / 2
        o.append(name(beams([((x - 0.7, y, 0), (x - 0.35, y, 19.4)), ((x + 0.7, y, 0), (x + 0.35, y, 19.4))] + [((x - 0.6, y, z), (x + 0.6, y, z + 2)) for z in range(2, 18, 3)], 0.3, WHITE), f'den{k}'))
        q = box((5, 0.4, 2.6), (0, 0, 0), NAVY)
        q.rotation_euler, q.location = (0.25, 0, t), (x, y, 20.4)
        o.append(q)
        for i in range(4):
            for j in range(2):
                g = box((0.9, 0.1, 0.9), (-1.8 + 1.2 * i, -0.26, -0.6 + 1.2 * j), 0xfff4d8, shade=(1, 1))
                g.rotation_euler, g.location = (0.25, 0, t), (0, 0, 0)
                r = g.rotation_euler.to_matrix() @ Vector((0, 0, 0))
                g.location = (x + r.x, y + r.y, 20.4 + r.z)
                glow.append(g)
    # bảng điểm đầu sân
    o += [name(beams([((31.4, s * 5, 9.4), (31.4, s * 5, 15.6)) for s in (-1, 1)] + [((31.4, s * 5, 0), (31.4, s * 5, 9.4)) for s in (-1, 1)], 0.5, WHITE), 'chan_bang'), name(box((0.9, 13, 5.4), (31.2, 0, 16.6), NAVY), 'bang')]
    glow += [box((0.1, 3.6, 2.2), (30.7, s * 3.4, 16.9), 0xffb84a, shade=(1, 1)) for s in (-1, 1)] + [box((0.1, 11, 0.5), (30.7, 0, 14.8), 0x8fd0ff, shade=(1, 1))]
    # cổng chính giữa mặt trước
    o += [name(box((13, 3.2, 8.4), (0, -30.2, 4.2), CREAM, shade=(0.92, 1.03)), 'cong'), box((14, 3.8, 0.7), (0, -30.2, 8.7), RED), box((9.5, 0.3, 1.5), (0, -31.9, 7.2), NAVY)]
    for i in range(4):
        pane.append(box((2.2, 0.2, 3.4), (-4.2 + 2.8 * i, -31.85, 1.7), PANE))
        o.append(box((0.36, 0.5, 5.8), (-5.6 + 2.8 * i, -31.9, 2.9), RED))
    o.append(box((0.36, 0.5, 5.8), (5.6, -31.9, 2.9), RED))
    glow.append(box((8.6, 0.1, 0.7), (0, -32.06, 7.2), 0xffe0a8, shade=(1, 1)))
    return o, pane, glow


def build():
    a, m, pa, ga = arches()
    b, pb, gb = stadium()
    return {'arches': a, 'archesMetal': m, 'archesPane': pa, 'archesGlow': ga, 'stadium': b, 'stadiumPane': pb, 'stadiumGlow': gb}
