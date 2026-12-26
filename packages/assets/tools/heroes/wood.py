"""Hòm, thùng, ván cầu, cọc cầu."""
import math
import random
from _lib import box, circle, lathe, mesh, tube

WOOD, WOOD_L, WOOD_D, GAP, IRON, ROPE = 0xb9804a, 0xcd955a, 0x80502f, 0x4a2e22, 0x5e5666, 0xd9b878


def bar(length, w, axis, at, color, caps=True, rot=(0, 0, 0)):
    """Nẹp vát bốn cạnh (tiết diện 8 góc): rẻ hơn khối hộp bo."""
    h, c = w / 2, w * 0.24
    section = [(-h + c, -h), (h - c, -h), (h, -h + c), (h, h - c), (h - c, h), (-h + c, h), (-h, h - c), (-h, -h + c)]
    put = {'x': lambda a, b, l: (l, a, b), 'y': lambda a, b, l: (b, l, a), 'z': lambda a, b, l: (a, b, l)}[axis]
    v = [put(a, b, s * length / 2) for s in (-1, 1) for a, b in section]
    f = [(i, (i + 1) % 8, (i + 1) % 8 + 8, i + 8) for i in range(8)]
    if caps:
        f += [tuple(reversed(range(8))), tuple(range(8, 16))]
    from _lib import move
    return mesh(move(v, at, rot), f, color, angle=50, shade=(0.88, 1.1))


def panel(pts, color, shade=(0.8, 1.1)):
    return mesh(pts, [(0, 1, 2, 3)], color, shade=shade)


def crate():
    e, t = 0.352, 0.096
    o = [bar(0.8, t, 'z', (x, y, 0.4), WOOD_D) for x in (-e, e) for y in (-e, e)]
    for z in (t / 2, 0.8 - t / 2):
        o += [bar(0.69, t, 'x', (0, y, z), WOOD_D, caps=False) for y in (-e, e)]
        o += [bar(0.69, t, 'y', (x, 0, z), WOOD_D, caps=False) for x in (-e, e)]
    # lòng tối phía sau để khe ván nhìn sâu
    o.append(box((0.68, 0.68, 0.7), (0, 0, 0.4), GAP))
    for side in range(4):
        a = side * math.pi / 2
        turn = lambda x, y, z: (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z)
        for i, x in enumerate((-0.21, 0, 0.21)):
            o.append(panel([turn(x - 0.097, -0.36, 0.08), turn(x + 0.097, -0.36, 0.08), turn(x + 0.097, -0.36, 0.72), turn(x - 0.097, -0.36, 0.72)], WOOD_L if i == 1 else WOOD))
        o.append(bar(0.91, 0.075, 'x', turn(0, -0.368, 0.4), WOOD_D, caps=False, rot=(0, (-1) ** side * math.radians(44), a)))
    for i, y in enumerate((-0.21, 0, 0.21)):
        o.append(panel([(-0.35, y - 0.097, 0.765), (0.35, y - 0.097, 0.765), (0.35, y + 0.097, 0.765), (-0.35, y + 0.097, 0.765)], WOOD_L if i == 1 else WOOD, shade=(1, 1)))
    return o


def barrel():
    n = 20
    rings = [(0.3, 0), (0.365, 0.2), (0.39, 0.5), (0.365, 0.8), (0.3, 0.988)]

    def radius(z):
        for (r0, z0), (r1, z1) in zip(rings, rings[1:]):
            if z <= z1:
                return r0 + (r1 - r0) * (z - z0) / (z1 - z0)

    # thân một màu, mượt liền quanh trục; khe ván là dải mảnh ôm sát chứ không tô xen kẽ (xen kẽ đọc thành mặt phẳng)
    o = [lathe(rings, n, WOOD, top=False, angle=40, shade=(0.78, 1.12))]
    for i in range(0, n, 2):
        a = 2 * math.pi * i / n
        side = (-math.sin(a) * 0.006, math.cos(a) * 0.006)
        v = [((r + 0.0015) * math.cos(a) + k * side[0], (r + 0.0015) * math.sin(a) + k * side[1], z) for r, z in rings for k in (-1, 1)]
        o.append(mesh(v, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(len(rings) - 1)], WOOD_D, angle=60, shade=(0.9, 1.1)))
    # miệng thùng: vành bo rồi mặt đáy nắp tụt vào
    o.append(lathe([(0.3, 0.988), (0.292, 1.0), (0.264, 1.0), (0.255, 0.943)], n, WOOD_L, top=False, angle=60, shade=(1, 1)))
    o.append(mesh([(0.255 * math.cos(2 * math.pi * i / n), 0.255 * math.sin(2 * math.pi * i / n), 0.943) for i in range(n)], [tuple(range(n))], WOOD, shade=(1, 1)))
    # đai thép: mép trong chìm vào thân, cùng số cạnh nên không hở
    for z0, z1 in ((0.09, 0.185), (0.815, 0.91)):
        hoop = [(radius(z0) - 0.008, z0 - 0.004), (radius(z0) + 0.018, z0 + 0.012), (radius(z1) + 0.018, z1 - 0.012), (radius(z1) - 0.008, z1 + 0.004)]
        o.append(lathe(hoop, n, IRON, top=False, angle=60))
    return o


def plank(seed):
    """Ván 1 x 0,4 x 0,11 m: đường bao 8 điểm sứt nhẹ, mép trên vát, hai đinh."""
    r = random.Random(seed)
    j = lambda a=0.022: r.uniform(0, a)
    out = [(-0.5 + j(), -0.2 + j()), (-0.17 + j(0.1), -0.2 + j()), (0.2 + j(0.1), -0.2 + j(0.014)), (0.5 - j(), -0.2 + j()),
           (0.5 - j(0.035), -0.02 + j(0.06)), (0.5 - j(), 0.2 - j()), (0.05 - j(0.1), 0.2 - j()), (-0.5 + j(), 0.2 - j())]
    n = len(out)
    v = [(x, y, 0) for x, y in out] + [(x, y, 0.09) for x, y in out] + [(x * 0.97, y * 0.91, 0.11) for x, y in out]
    f = [tuple(reversed(range(n))), tuple(range(2 * n, 3 * n))]
    f += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in (0, 1) for i in range(n)]
    tone = (WOOD, 0xad7442, WOOD_L)[seed % 3]
    o = [mesh(v, f, tone, angle=25, shade=(0.8, 1.06))]
    for x in (-0.4, 0.4):
        q = [(x - 0.022, -0.022, 0.11), (x + 0.022, -0.022, 0.11), (x + 0.022, 0.022, 0.11), (x - 0.022, 0.022, 0.11), (x, 0, 0.124)]
        o.append(mesh(q, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], IRON, angle=60))
    return o


def post():
    n = 12
    rings = [(0.11, 0), (0.11, 0.95), (0.098, 0.985), (0.072, 1)]
    o = [lathe(rings, n, lambda i, c: WOOD_L if i >= n else WOOD_D, bottom=True, angle=50, shade=(0.8, 1.15))]
    turns, per = 2, 9
    path = [(0.122 * math.cos(2 * math.pi * i / per), 0.122 * math.sin(2 * math.pi * i / per), 0.72 + 0.17 * i / (turns * per)) for i in range(turns * per + 1)]
    o.append(tube(path, 0.031, 5, ROPE, shade=(0.9, 1.1)))
    return o


def bench():
    """Ghế dài 1,7 m. Tựa lưng ở phía -Y, mặt ngồi cao 0,42 m; ván tựa và tay vịn gác lên cọc."""
    kw = dict(bevel=0.012, shade=(0.85, 1.1))
    o = []
    for x in (-0.79, 0.79):
        o.append(box((0.09, 0.09, 0.81), (x, -0.26, 0.405), WOOD_D, **kw))  # cọc sau, đỡ ván tựa
        o.append(box((0.09, 0.09, 0.51), (x, 0.215, 0.255), WOOD_D, **kw))  # cọc trước
        o.append(box((0.07, 0.42, 0.07), (x, -0.02, 0.34), WOOD_D, **kw))  # xà đỡ mặt ngồi
        o.append(box((0.12, 0.62, 0.05), (x, 0, 0.53), WOOD, **kw))  # tay vịn
    for i, y in enumerate((-0.155, 0.02, 0.195)):
        o.append(box((1.6, 0.165, 0.055), (0, y, 0.4), (WOOD, WOOD_L, WOOD)[i], **kw))
    for z, c in ((0.6, WOOD), (0.75, WOOD_L)):
        o.append(box((1.68, 0.055, 0.12), (0, -0.2, z), c, **kw))
    return o


def bucket():
    """Xô gỗ cao 0,28 m, quai sắt lên tới 0,42 m. Thân chia nhiều vòng thẳng hàng: kit rút còn 40% tam giác
    thì ăn vào các vòng thừa đó trước, quai không gãy."""
    n, k = 12, 8
    at = lambda t, r0, r1, z0, z1: (r0 + (r1 - r0) * t, z0 + (z1 - z0) * t)
    o = [lathe([at(i / k, 0.116, 0.15, 0, 0.28) for i in range(k + 1)], n, WOOD, top=False, angle=35, shade=(0.8, 1.12))]
    o.append(lathe([(0.15, 0.28), (0.128, 0.28)], n, WOOD_L, top=False, angle=35, shade=(1, 1)))
    o.append(lathe([at(i / 3, 0.128, 0.107, 0.28, 0.05) for i in range(4)], n, WOOD_D, top=False, angle=35, shade=(1, 1)))
    o.append(mesh(circle(0.107, 0.05, n), [tuple(range(n))], WOOD_D, shade=(1, 1)))
    for z in (0.06, 0.22):
        r = 0.116 + 0.034 * z / 0.28
        o.append(lathe([(r - 0.002, z - 0.022), (r + 0.008, z), (r - 0.002, z + 0.022)], n, IRON, top=False, angle=60))
    path = [(0, 0.146 * math.cos(math.pi * i / 6), 0.25 + 0.155 * math.sin(math.pi * i / 6)) for i in range(7)]
    o.append(tube(path, 0.015, 4, IRON))
    return o


def build():
    return {'crate2': crate(), 'barrel3': barrel(), 'plankA': plank(1), 'plankB': plank(2), 'plankC': plank(3), 'dockPost': post(), 'bench': bench(), 'bucket': bucket()}
