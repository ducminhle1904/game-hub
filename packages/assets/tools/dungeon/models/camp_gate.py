"""Cổng hầm: vòm đá dày, lỗ cửa rỗng 3,4 × 4,2, đầu lâu sừng trên đỉnh, hai trụ chậu than, bậc đá; song sắt tách riêng.
Gốc ở tâm lỗ cửa: campGrille đặt cùng chỗ với campGate."""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _lib import box, lathe, mesh, tube
from _kit import BONE, DARK, IRON, STONE, STONE_D, STONE_L, named, prism

HALF, TOP, DEPTH = 1.7, 4.2, 1.6   # nửa rộng và đỉnh lỗ cửa, bề dày vòm
SPRING = TOP - HALF                # chân cung tròn
OUT = 2.5                          # mép ngoài vòm và trụ cửa
PILLAR = 3.0                       # tâm trụ chậu than
SKULL_Z = 5.2
BARS = 0x857d96                     # song sáng hơn sắt thường để nổi trên lòng hầm tối

ON = {'jamb_l0': ['ground'], 'jamb_r0': ['ground'], 'jamb_l1': ['jamb_l0'], 'jamb_r1': ['jamb_r0'], 'jamb_l2': ['jamb_l1'], 'jamb_r2': ['jamb_r1'],
      'vous0': ['jamb_r2'], 'vous8': ['jamb_l2'], 'cranium': ['vous4'], 'horn_l': ['cranium'], 'horn_r': ['cranium'],
      'base_l': ['ground'], 'base_r': ['ground'], 'shaft_l': ['base_l'], 'shaft_r': ['base_r'], 'cap_l': ['shaft_l'], 'cap_r': ['shaft_r'],
      'bowl_l': ['cap_l'], 'bowl_r': ['cap_r'], 'coal_l': ['bowl_l'], 'coal_r': ['bowl_r'], 'step0': ['ground'], 'step1': ['ground'], 'step2': ['ground']}


def arc(r, a, y=0.0):
    return (r * math.cos(a), y, SPRING + r * math.sin(a))


def gate():
    rnd = random.Random(11)
    tone = lambda: rnd.choice((STONE, STONE, STONE_D, STONE_L))
    out = []
    for side, s in (('l', -1), ('r', 1)):
        h = SPRING / 3
        for i in range(3):
            w = OUT - HALF + (0.12 if i != 1 else 0)
            out.append(named(f'jamb_{side}{i}', box((w, DEPTH + (0.14 if i == 0 else 0), h), (s * (HALF + w / 2), 0, h * (i + 0.5)), tone(), bevel=0.09)))
        # trụ chậu than
        out += [
            named(f'base_{side}', box((1.0, 1.25, 0.55), (s * PILLAR, -0.45, 0.275), STONE_D, bevel=0.09)),
            named(f'shaft_{side}', box((0.78, 0.95, 2.65), (s * PILLAR, -0.45, 1.87), STONE, bevel=0.1)),
            named(f'cap_{side}', box((1.0, 1.2, 0.36), (s * PILLAR, -0.45, 3.37), STONE_L, bevel=0.09)),
            named(f'bowl_{side}', lathe([(0.2, 3.54), (0.26, 3.66), (0.5, 3.92), (0.52, 4.02), (0.42, 4.02), (0.36, 3.92)], 12, IRON, at=(s * PILLAR, -0.45, 0), angle=40)),
            named(f'coal_{side}', lathe([(0.39, 3.9), (0.28, 4.08), (0.06, 4.16)], 9, lambda i, c: 0xff7a22 if i % 3 else 0xffc23d, at=(s * PILLAR, -0.45, 0),
                                        bumps=lambda i, j: 1.18 if i % 2 else 0.85, angle=20)),
        ]
        for k, z in enumerate((1.1, 2.35)):
            out.append(box((0.84, 1.01, 0.16), (s * PILLAR, -0.45, z), STONE_D, bevel=0.05))
        # cờ đỏ viền vàng treo trước trụ
        out += [prism([(-0.27, 1.55), (0, 1.8), (0.27, 1.55), (0.27, 2.95), (-0.27, 2.95)], 0.07, 0xd9364a, at=(s * PILLAR, -0.95, 0), bevel=0.015),
                prism([(0, 2.15), (0.13, 2.4), (0, 2.65), (-0.13, 2.4)], 0.05, 0xf2bc45, at=(s * PILLAR, -1.0, 0), bevel=0.012),
                box((0.7, 0.12, 0.1), (s * PILLAR, -0.96, 2.98), 0xf2bc45, bevel=0.025)]
    # tường sau vòm: một khối liền, mép trên giật cấp
    r = HALF + 0.2
    edge = [(3.2, SPRING - 0.4), (3.2, 3.9), (2.75, 3.9), (2.75, 4.55), (2.05, 4.55), (2.05, 5.05), (1.2, 5.05), (1.2, 5.4)]
    wall = [(r, SPRING - 0.4), *edge, *[(-x, z) for x, z in reversed(edge)], (-r, SPRING - 0.4)]
    wall += [(r * math.cos(math.pi * i / 12), SPRING + r * math.sin(math.pi * i / 12)) for i in range(12, -1, -1)]
    out.append(named('wall', prism(wall, 0.9, STONE_D, at=(0, 0.2, 0), bevel=0.09)))
    for s in (-1, 1):
        out += [box((0.55, 1.04, 0.3), (s * 2.97, 0.2, 4.03), STONE, bevel=0.07), box((0.65, 1.04, 0.3), (s * 2.38, 0.2, 4.68), STONE, bevel=0.07),
                box((0.7, 1.04, 0.3), (s * 1.62, 0.2, 5.18), STONE, bevel=0.07)]
    # chín viên đá vòm
    n = 9
    for i in range(n):
        a0, a1 = math.pi * i / n, math.pi * (i + 1) / n
        r1 = OUT + (0.14 if i % 2 == 0 else 0)
        am = (a0 + a1) / 2
        pts = [arc(HALF, a0), arc(r1, a0), arc(r1, am), arc(r1, a1), arc(HALF, a1), arc(HALF, am)]
        out.append(named(f'vous{i}', prism([(p[0], p[2]) for p in pts], DEPTH + (0.1 if i % 2 == 0 else 0), tone(), bevel=0.07)))
    # bậc đá, thấp để song sắt vẫn chạm đất
    for i, (w, z) in enumerate(((3.9, 0.24), (4.6, 0.16), (5.3, 0.08))):
        d = 0.55 + 0.5 * i
        out.append(named(f'step{i}', box((w, d, z), (0, -0.55 - d / 2, z / 2), (STONE_L, STONE, STONE_D)[i], bevel=0.03)))
    return out + skull()


def blob(name, rings, color, at, squash=0.8, n=16, angle=50):
    o = lathe(rings, n, color, angle=angle, bottom=True)
    for v in o.data.vertices:
        v.co.y *= squash
        v.co.x += at[0]
        v.co.y += at[1]
        v.co.z += at[2]
    return named(name, o)


def skull():
    y = -0.55
    out = [
        blob('cranium', [(0.55, -0.55), (0.98, -0.2), (1.08, 0.25), (0.92, 0.72), (0.55, 1.0), (0.1, 1.1)], BONE, (0, y, SKULL_Z), angle=35),
        named('jaw', prism([(-0.55, 4.34), (0.55, 4.34), (0.72, 4.85), (-0.72, 4.85)], 0.75, BONE, at=(0, -0.95, 0), bevel=0.14)),
        named('nose', prism([(0, 5.18), (-0.17, 4.88), (0.17, 4.88)], 0.2, DARK, at=(0, -1.36, 0), bevel=0.02)),
    ]
    for s in (-1, 1):
        eye = [(s * x, z) for x, z in ((0.14, 5.24), (0.68, 5.32), (0.72, 5.7), (0.46, 5.82), (0.16, 5.58))]
        if s < 0:
            eye.reverse()
        out.append(prism(eye, 0.3, DARK, at=(0, -1.33, 0), bevel=0.07, shade=(1, 1)))
        brow = [(s * x, z) for x, z in ((0.05, 5.55), (0.85, 5.85), (0.82, 6.06), (0.05, 5.8))]
        if s < 0:
            brow.reverse()
        out.append(prism(brow, 0.4, BONE, at=(0, -1.33, 0), bevel=0.09))
        out.append(named(f'horn_{"l" if s < 0 else "r"}', horn(s)))
    # răng trên mép cằm, nhọn chúc xuống nhưng không thấp quá đỉnh lỗ cửa
    for i in range(6):
        x = -0.45 + i * 0.18
        out.append(prism([(x - 0.075, 4.42), (x, 4.2), (x + 0.075, 4.42)], 0.16, 0xfff6dc, at=(0, -1.27, 0), bevel=0.015))
    return out


def horn(s):
    """Sừng thuôn cong ra ngoài rồi vểnh lên, có đốt."""
    path = [(0.75, 5.75), (1.45, 5.75), (2.05, 5.95), (2.45, 6.35), (2.55, 6.8), (2.4, 7.15)]
    radius = [0.36, 0.33, 0.27, 0.2, 0.12, 0.015]
    n, v = 9, []
    for j, ((x, z), r) in enumerate(zip(path, radius)):
        ax, az = path[max(j - 1, 0)]
        bx, bz = path[min(j + 1, len(path) - 1)]
        d = math.atan2(bz - az, bx - ax)
        for i in range(n):
            a = 2 * math.pi * i / n
            v.append((s * (x - math.sin(d) * math.cos(a) * r), -0.55 + math.sin(a) * r, z + math.cos(d) * math.cos(a) * r))
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(path) - 1) for i in range(n)]
    f += [tuple(reversed(range(n))), tuple(range((len(path) - 1) * n, len(path) * n))]
    if s < 0:
        f = [tuple(reversed(q)) for q in f]
    return mesh(v, f, lambda i, c: 0x8b6a55 if (i // n) % 2 else 0x6d5046, angle=40, shade=(0.9, 1.15))


def grille():
    out = []
    xs = [-1.5 + 0.5 * i for i in range(7)]
    for i, x in enumerate(xs):
        top = SPRING + math.sqrt(HALF * HALF - x * x) - 0.02
        out.append(named(f'pale{i}', box((0.11, 0.11, top - 0.3), (x, 0, (top + 0.3) / 2), BARS, bevel=0.015)))
        tip = lathe([(0.008, 0), (0.12, 0.29), (0.07, 0.34)], 4, 0xc4bdd4, at=(x, 0, 0), phase=0.5, angle=20, bottom=True)
        out.append(named(f'tip{i}', tip))
        ON[f'tip{i}'] = [f'pale{i}', 'ground']
        ON[f'pale{i}'] = ['rail1']
    for i, (z, w) in enumerate(((0.75, 3.36), (1.9, 3.36), (3.05, 3.26))):
        out.append(named(f'rail{i}', box((w, 0.15, 0.14), (0, 0, z), BARS, bevel=0.02)))
    out.append(named('arch', tube([arc(HALF - 0.07, 0.42 + (math.pi - 0.84) * i / 12) for i in range(13)], 0.055, 6, BARS)))
    return out


def build():
    return {'campGate': gate(), 'campGrille': grille()}
