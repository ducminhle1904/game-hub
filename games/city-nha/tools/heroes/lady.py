"""Nữ Thần Bến Cảng: người phụ nữ bằng đồng xanh giơ đèn bão, tay kia dắt đứa trẻ. Bệ đá trên đế sao sáu cánh. Mặt trước -Y (nhìn ra biển)."""
import math
from _sky import beams, box, lathe, mesh, name, tube

COP, COP2, COP3, STONE, STONE2, DARK, GOLD = 0x86b8a4, 0x74a893, 0x9ac7b4, 0xd3c6ac, 0xc1b397, 0x6e6552, 0xe2b04a
TOP = 24.0
ON = {'sao': ['ground'], 'be1': ['sao'], 'go1': ['be1'], 'be2': ['go1'], 'go2': ['be2'], 'san': ['go2'], 'go3': ['san'], 'ao': ['go3'], 'nguc': ['ao'], 'co': ['nguc'], 'dau': ['co'], 'tay_den': ['nguc'], 'tay_dat': ['nguc'], 'den': ['tay_den'], 'be_ao': ['go3'], 'be_dau': ['be_ao'], 'be_tay': ['be_ao', 'tay_dat']}


def loft(rings, n, color, folds=0, **kw):
    """rings = [(x, y, z, rộng, dày, sâu nếp)]: thân áo có nếp gấp, nghiêng được"""
    v = []
    for x, y, z, rx, ry, k in rings:
        for i in range(n):
            a = 2 * math.pi * i / n
            q = 1 + k * math.cos(folds * a + z * 0.12) if folds else 1
            v.append((x + rx * q * math.cos(a), y + ry * q * math.sin(a), z))
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(rings) - 1) for i in range(n)]
    f += [tuple(range((len(rings) - 1) * n, len(rings) * n)), tuple(reversed(range(n)))]
    return mesh(v, f, color, angle=kw.pop('angle', 50), shade=kw.pop('shade', (0.86, 1.08)), **kw)


def ball(x, y, z, rx, ry, rz, color, n=12, m=7):
    return loft([(x, y, z - rz * math.cos(math.pi * (j + 0.35) / (m - 0.3)), rx * math.sin(math.pi * (j + 0.35) / (m - 0.3)), ry * math.sin(math.pi * (j + 0.35) / (m - 0.3)), 0) for j in range(m)], n, color, angle=70)


def sleeve(P, R, color, n=10):
    """ống tay thuôn theo đường gấp khúc"""
    rings = []
    for p, r in zip(P, R):
        rings.append(tube([p, (p[0], p[1], p[2] + 0.01)], r, n, color))
    for q in rings:
        import bpy
        bpy.data.objects.remove(q)
    from mathutils import Vector
    v, Q = [], [Vector(p) for p in P]
    for j, p in enumerate(Q):
        d = ((Q[j + 1] if j + 1 < len(Q) else p) - (Q[j - 1] if j else p)).normalized()
        s = d.cross(Vector((0, 1, 0))).normalized()
        u = s.cross(d)
        v += [p + (s * math.cos(2 * math.pi * i / n) + u * math.sin(2 * math.pi * i / n)) * R[j] for i in range(n)]
    f = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(len(P) - 1) for i in range(n)] + [tuple(range(n)), tuple(reversed(range((len(P) - 1) * n, len(P) * n)))]
    return mesh(v, [tuple(reversed(q)) for q in f], color, angle=60, shade=(0.92, 1.06))


def build():
    o, glow, pane = [], [], []
    # đế sao sáu cánh, tường nghiêng, gờ và lan can
    star = lambda R, r, z: [((R if i % 2 == 0 else r) * math.sin(math.pi * i / 6 + math.pi / 6), -(R if i % 2 == 0 else r) * math.cos(math.pi * i / 6 + math.pi / 6), z) for i in range(12)]
    v = star(11, 7.6, 0) + star(10.5, 7.2, 4.2) + star(10.8, 7.45, 4.3) + star(10.8, 7.45, 4.9) + star(10.3, 7.0, 4.9) + star(10.3, 7.0, 4.4)
    f = [(12 * j + i, 12 * j + (i + 1) % 12, 12 * (j + 1) + (i + 1) % 12, 12 * (j + 1) + i) for j in range(5) for i in range(12)] + [tuple(range(60, 72))]
    o.append(name(mesh(v, f, lambda i, c: STONE2 if i < 12 else STONE, angle=20, shade=(0.88, 1.05)), 'sao'))
    o += [box((2.6, 0.7, 3.2), (0, -7.55, 1.6), STONE), box((1.7, 0.2, 2.5), (0, -7.95, 1.25), 0x3a4a44)]
    # bệ đá hai khúc, hốc cột bốn mặt
    def block(w0, d0, w1, d1, z0, z1, c):
        a, b = (w0 / 2, d0 / 2, z0), (w1 / 2, d1 / 2, z1)
        v = [(s * p[0], t * p[1], p[2]) for p in (a, b) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return mesh(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], c, angle=20, shade=(0.88, 1.05))
    o += [name(block(15.4, 11.6, 14.6, 11, 4.4, 9.4, STONE), 'be1'), name(box((15.4, 11.8, 0.6), (0, 0, 9.6), STONE2), 'go1'), name(block(13.8, 10.2, 13, 9.6, 9.8, 22.6, STONE), 'be2'), name(box((14.4, 10.8, 0.7), (0, 0, 22.7), STONE2), 'go2'), name(box((13.4, 9.8, 0.9), (0, 0, 23.5), STONE), 'san'), name(box((13.9, 10.3, 0.35), (0, 0, 23.85), STONE2), 'go3')]
    for s, w, d in ((0, 13.2, 9.75), (1, 9.7, 13.2), (2, 13.2, 9.75), (3, 9.7, 13.2)):
        parts = [box((w * 0.62, 0.3, 7), (0, -d / 2 - 0.05, 16.2), DARK, shade=(1, 1)), box((w * 0.7, 0.55, 0.5), (0, -d / 2 - 0.15, 20), STONE2), box((w * 0.7, 0.55, 0.5), (0, -d / 2 - 0.2, 12.5), STONE2)]
        for i in range(4):
            parts.append(lathe([(0.42, 0), (0.36, 0.4), (0.32, 6.4), (0.46, 7)], 8, STONE, at=((i - 1.5) * w * 0.186, -d / 2 - 0.2, 12.8), angle=40))
        for q in parts:
            q.rotation_euler = (0, 0, s * math.pi / 2)
        o += parts
        g = box((w * 0.56, 0.08, 0.35), (0, -d / 2 - 0.3, 12.95), 0xffc070, shade=(1, 1))
        g.rotation_euler = (0, 0, s * math.pi / 2)
        glow.append(g)
    # người mẹ: trọng tâm dồn chân trái, thân hơi vặn
    m, T = -1.9, TOP
    o.append(name(loft([(m, 0.2, T, 3.9, 3.3, .07), (m, 0.15, T + 3, 3.55, 3.0, .085), (m + .1, 0.05, T + 7, 3.1, 2.7, .08), (m + .2, -0.05, T + 11, 2.75, 2.35, .06), (m + .25, 0, T + 14.5, 2.45, 2.0, .035), (m + .2, 0.05, T + 16.6, 1.9, 1.5, .02), (m + .15, 0.05, T + 17.6, 1.75, 1.4, .02)], 40, COP, folds=11), 'ao'))
    o.append(loft([(m + .2, 0.05, T + 16.5, 2.02, 1.62, 0), (m + .2, 0.05, T + 17.0, 2.0, 1.6, 0)], 20, COP3))
    o.append(name(loft([(m + .15, 0.05, T + 17.2, 1.75, 1.4, 0), (m + .1, -0.1, T + 19.2, 2.15, 1.75, 0), (m + .05, 0, T + 21, 2.45, 1.55, 0), (m, 0.1, T + 22, 2.2, 1.2, 0), (m, 0.1, T + 22.6, 1.0, 0.85, 0)], 20, COP), 'nguc'))
    # khăn choàng: phủ vai, buông sau lưng tới gối
    o.append(loft([(m + .5, 2.5, T + 5, 2.7, 1.25, .1), (m + .3, 2.0, T + 10, 2.5, 1.15, .09), (m + .1, 1.15, T + 16, 2.25, 1.0, .06), (m, 0.85, T + 20, 2.4, 1.05, .04), (m, 0.55, T + 21.9, 2.2, 1.05, .02), (m, 0.4, T + 23.0, 1.15, 0.95, 0), (m, 0.42, T + 24.6, 1.36, 1.3, 0), (m, 0.38, T + 25.8, 1.16, 1.12, 0), (m, 0.3, T + 26.5, 0.5, 0.5, 0)], 24, COP2, folds=9))
    o.append(name(loft([(m, 0.1, T + 22.2, 0.72, 0.7, 0), (m, 0.0, T + 23.6, 0.66, 0.66, 0)], 12, COP), 'co'))
    o.append(name(ball(m - .05, -0.15, T + 24.7, 1.02, 1.15, 1.5, COP3), 'dau'))
    o += [ball(m - .05, -1.3, T + 24.55, 0.16, 0.2, 0.3, COP3, 6, 5), beams([((m - .55, -1.16, T + 25.0), (m - .2, -1.27, T + 25.0)), ((m + .1, -1.27, T + 25.0), (m + .45, -1.16, T + 25.0)), ((m - .3, -1.2, T + 24.0), (m + .2, -1.2, T + 24.0))], 0.13, COP2)]
    for i in range(7):  # tóc viền trán
        a = math.pi * (0.08 + 0.84 * i / 6)
        o.append(ball(m - .05 + 1.02 * math.cos(a), -0.62, T + 24.9 + 1.05 * math.sin(a), 0.36, 0.5, 0.36, COP2, 6, 4))
    # tay giơ đèn
    o.append(name(sleeve([(m - 1.7, 0, T + 21.2), (m - 2.9, -0.5, T + 23.4), (m - 3.3, -0.9, T + 26), (m - 3.1, -1.1, T + 28.4), (m - 3.05, -1.1, T + 29.3)], [1.0, 0.95, 0.72, 0.5, 0.42], COP), 'tay_den'))
    o.append(sleeve([(m - 3.35, -0.8, T + 25.6), (m - 3.9, -0.5, T + 22.6), (m - 3.7, -0.3, T + 20.4)], [0.85, 0.75, 0.2], COP2, 8))
    lx, ly, lz = m - 3.05, -1.1, T + 29.2
    o.append(name(lathe([(0.3, 0), (0.5, 0.2), (1.15, 0.45), (1.2, 0.95), (0.85, 1.0)], 12, GOLD, at=(lx, ly, lz), bottom=True, angle=35), 'den'))
    glow.append(lathe([(0.72, 0), (0.9, 0.9), (0.62, 2.2)], 12, 0xffd27a, at=(lx, ly, lz + 1), shade=(1, 1)))
    o.append(beams([((lx + 0.98 * math.cos(a), ly + 0.98 * math.sin(a), lz + 0.9), (lx + 0.78 * math.cos(a), ly + 0.78 * math.sin(a), lz + 3.3)) for a in [math.pi * k / 3 for k in range(6)]], 0.13, GOLD))
    o.append(lathe([(1.05, 3.15), (1.05, 3.4), (0.5, 4.1), (0.5, 4.4), (0.1, 4.7)], 12, GOLD, at=(lx, ly, lz), bottom=True, angle=35))
    # đứa trẻ, tay với lên nắm tay mẹ, mặt ngước ra biển
    c = 4.2
    o.append(name(loft([(c, -0.2, T, 1.95, 1.75, .07), (c, -0.2, T + 3, 1.6, 1.4, .07), (c, -0.2, T + 6, 1.25, 1.05, .04), (c, -0.2, T + 7.6, 1.3, 1.0, .02), (c, -0.15, T + 9, 1.2, 0.8, 0), (c, -0.1, T + 9.5, 0.5, 0.45, 0), (c, -0.1, T + 10, 0.45, 0.42, 0)], 22, COP2, folds=8), 'be_ao'))
    o += [name(ball(c, -0.25, T + 10.9, 0.86, 0.92, 1.1, COP3), 'be_dau'), ball(c, 0.0, T + 11.35, 0.98, 0.98, 0.85, COP, 12, 6), beams([((c - .42, -1.1, T + 11.0), (c - .12, -1.18, T + 11.0)), ((c + .12, -1.18, T + 11.0), (c + .42, -1.1, T + 11.0))], 0.11, COP2)]
    o.append(name(sleeve([(m + 1.8, 0, T + 21), (m + 3.0, -0.4, T + 18), (m + 3.9, -0.8, T + 14.6), (m + 4.3, -0.9, T + 12.6)], [1.0, 0.82, 0.56, 0.4], COP), 'tay_dat'))
    o.append(name(sleeve([(c - .9, -0.3, T + 8.6), (c - 1.5, -0.7, T + 10.4), (m + 4.35, -0.9, T + 12.7)], [0.5, 0.42, 0.36], COP2, 8), 'be_tay'))
    o.append(sleeve([(c + 1.0, -0.3, T + 8.7), (c + 1.55, -0.9, T + 6.8), (c + 1.35, -1.6, T + 5.6)], [0.5, 0.42, 0.3], COP2, 8))
    return {'lady': o, 'ladyGlow': glow}
