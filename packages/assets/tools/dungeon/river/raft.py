"""Bè của tầng 2. Dài theo hướng trôi: mũi bè ở +Y của Blender (-Z trong game), mặt ván đúng y = 0, lòng bè 19 x 15 m.

| Node | Gốc | Ghi chú |
|---|---|---|
| raft | tâm lòng bè, trên mặt ván | gỗ xám lam (gỗ nâu nuốt sọc cam của vùng báo đòn); khúc 13 m giữa gỗ dọc, hai dải 3 m ở hai mạn ván ngang sáng hơn. Mọi thứ nổi trên ván đều thấp hơn 0,05 m |
| raft_glowL, raft_glowR | như raft | phần tự sáng của ván lái mạn x < 0 và x > 0: viền trong và mũi tên chỉ ra mạn |
| raft_prow | như raft | giàn ba cọc lim bịt sắt chĩa ra trước mũi, bắt đầu từ ngoài lòng bè |
| raft_rail | giữa chân đoạn | lan can dây 3 m chạy theo X, xếp nối đuôi; đứng trên phao mạn thì đặt ở x = ±9,9 |
| stake | chân cọc | cọc lim bịt sắt đứng một mình, cao 2,4 m |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c3 import *

W, L, BOARD = 19, 15, 3          # lòng bè và bề rộng ván lái
LOG, GAP, THICK = 0.65, 0.05, 0.34
DECK, DECK2, DECK3 = 0x56678a, 0x607195, 0x4d5d82
PLANK, PLANK2 = 0x8496b2, 0x788ba8
ROPE, LIM, LIM2, IRON, IRON_L = 0xa9aca0, 0x4c4550, 0x655b66, 0x8e9aab, 0xc3ccd6

ON = {'bearer0': ['log0', 'log19', 'sill-1', 'sill1'], 'prow_beam': ['prow_0', 'prow_1', 'prow_2'], 'arm0': ['prow_beam'], 'arm1': ['prow_beam'], 'prow_0': ['tip_0'], 'prow_1': ['tip_1'], 'prow_2': ['tip_2'],
      'post_l': ['ground'], 'post_r': ['ground'], 'rope_hi': ['post_l', 'post_r'], 'rope_lo': ['post_l', 'post_r'], 'stake': ['stake_tip', 'stake_ring']}


def slab(x0, x1, y0, y1, color, t=THICK, edge=0.055, z=0.0):
    """Thanh gỗ mặt trên phẳng, hai mép vát xuống thành rãnh tối."""
    v = []
    along = (y1 - y0) >= (x1 - x0)
    a0, a1, b0, b1 = (x0, x1, y0, y1) if along else (y0, y1, x0, x1)
    for b in (b0, b1):
        for a, h in ((a0, -t), (a0, -edge), (a0 + edge, 0), (a1 - edge, 0), (a1, -edge), (a1, -t)):
            v.append((a, b, h + z) if along else (b, a, h + z))
    f = [(i, i + 1, i + 7, i + 6) for i in range(5)] + [(5, 4, 3, 2, 1, 0), (6, 7, 8, 9, 10, 11)]
    if not along:
        f = [tuple(reversed(q)) for q in f]
    c = [lin(color), [k * 0.55 for k in lin(color)]]
    return mesh(v, f, lambda i, p: c[0] if p.z > z - 0.01 else c[1], angle=25, shade=(1, 1))


def deck(rand):
    out, half = [], W / 2 - BOARD
    n = round(2 * half / LOG)
    for i in range(n):
        x0 = -half + i * LOG
        ys = [-L / 2 - rand.uniform(0.15, 0.8), *sorted(rand.sample([-3.6, -2.2, -0.6, 1.2, 2.8, 4.1], 1 + i % 2)), L / 2 + rand.uniform(0.15, 0.8)]
        for j, (a, b) in enumerate(zip(ys, ys[1:])):
            o = slab(x0 + GAP / 2, x0 + LOG - GAP / 2, a, b, rand.choice((DECK, DECK, DECK2, DECK3)))
            out.append(named(f'log{i}' if not j else f'log{i}_{j}', o))
    # dây buộc ba hàng, mỗi cây một vòng
    for y in (-5.2, 0.15, 5.2):
        for i in range(n):
            x = -half + (i + 0.5) * LOG
            v = [(x + sx * 0.26, y + sy * 0.07, z) for z in (-0.01, 0.03) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            out.append(mesh(v, [(4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6)], ROPE, shade=(0.8, 1)))
    step = L / 20
    for s in (-1, 1):
        for i in range(20):
            y0, over = -L / 2 + i * step, rand.uniform(0.0, 0.1)
            x0, x1 = (half + GAP, W / 2 + over) if s > 0 else (-W / 2 - over, -half - GAP)
            out.append(slab(x0, x1, y0 + GAP / 2, y0 + step - GAP / 2, PLANK if (i + (s > 0)) % 3 else PLANK2))
    # đà ngang dưới bụng bè, thò ra hai mạn
    for k, y in enumerate((-6, 0, 6)):
        out.append(named(f'bearer{k}', limb([(-W / 2 - 0.3, y, -0.5), (W / 2 + 0.3, y, -0.5)], [0.24, 0.24], 7, DECK3)))
    # xà dọc đỡ ván lái
    for s in (-1, 1):
        out.append(named(f'sill{s}', limb([(s * 8, -L / 2 + 0.05, -0.5), (s * 8, L / 2 - 0.05, -0.5)], [0.22, 0.22], 6, DECK3)))
        # phao gỗ tròn ôm ngoài mạn, lan can đứng trên nó
        x = s * (W / 2 + 0.42)
        out.append(named(f'float{s}', limb([(x, -L / 2 - 0.9, -0.34), (x, 0, -0.34), (x, L / 2 + 0.7, -0.34)], [0.3, 0.34, 0.3], 8, DECK2, angle=50)))
    return out


def glow(s):
    """Mũi tên và vạch viền khảm trên ván lái, mạn s."""
    half, z, out = W / 2 - BOARD, 0.03, []
    def flat(pts):
        v = [(s * x, y, z) for x, y in pts]
        out.append(mesh(v, [tuple(range(len(v))) if s > 0 else tuple(reversed(range(len(v))))], WHITE, shade=(1, 1)))
    flat([(half + 0.14, -L / 2 + 0.2), (half + 0.26, -L / 2 + 0.2), (half + 0.26, L / 2 - 0.2), (half + 0.14, L / 2 - 0.2)])
    for i in range(5):
        y = (i - 2) * 3.0
        for x in (half + 0.95, half + 1.65):
            w, h, t = 0.55, 0.72, 0.26
            flat([(x, y - h), (x + t, y - h), (x + w + t, y), (x + w, y)])
            flat([(x + w, y), (x + w + t, y), (x + t, y + h), (x, y + h)])
    return out


def spike(a, b, r, tip, names, rand):
    """Cọc lim từ a tới b, đầu bịt sắt dài `tip`, hai đai sắt."""
    A, B = Vector(a), Vector(b)
    d = (B - A).normalized()
    neck = B - d * tip
    at = lambda k: A + (neck - A) * k
    return [named(names[0], limb([A, at(0.5), neck], [r, r * 0.96, r * 0.86], 7, vary(LIM, rand, 0.14), angle=25)),
            named(names[1], limb([neck - d * tip * 0.35, neck, B], [r * 0.98, r * 1.04, 0], 7, IRON_L, angle=25)),
            named(names[2], limb([at(0.62), at(0.68)], [r * 1.12, r * 1.12], 7, IRON, angle=25)),
            limb([at(0.2), at(0.25)], [r * 1.12, r * 1.12], 7, IRON, angle=25)]


def prow(rand):
    y0, out = L / 2, []
    for i, x in enumerate((-1.5, 0, 1.5)):
        out += spike((x * 0.7, y0 + 0.15, 0.1), (x * 1.5, y0 + 4.1 + (0.7 if i == 1 else 0), 0.85), 0.24, 1.15, (f'prow_{i}', f'tip_{i}', f'ring_{i}'), rand)
    out.append(named('prow_beam', limb([(-2.1, y0 + 1.1, 0.02), (2.1, y0 + 1.1, 0.02)], [0.19, 0.19], 7, LIM2)))
    # hai đòn từ gầm bè đỡ giàn cọc
    for k, x in enumerate((-1.5, 1.5)):
        out.append(named(f'arm{k}', limb([(x, y0 - 1.0, -0.5), (x, y0 + 0.5, -0.42), (x, y0 + 1.5, -0.1)], [0.17, 0.17, 0.15], 6, DECK2)))
    out.append(limb([(-1.9, y0 + 0.35, 0.34), (1.9, y0 + 0.35, 0.34)], [0.13, 0.13], 6, LIM2))
    return out


def rail():
    out = [named(n, cyl(0.1, 0.085, 0, 0.62, 6, DECK2, at=(x, 0))) for n, x in (('post_l', -1.4), ('post_r', 1.4))]
    for n, z in (('rope_hi', 0.5), ('rope_lo', 0.24)):
        pts = [(-1.5, 0, z), (-0.7, 0, z - 0.07), (0, 0, z - 0.1), (0.7, 0, z - 0.07), (1.5, 0, z)]
        out.append(named(n, limb(pts, [0.035] * 5, 4, ROPE)))
    return out


def build():
    return {'raft': deck(random.Random(31)), 'raft_glowL': glow(-1), 'raft_glowR': glow(1), 'raft_prow': prow(random.Random(5)), 'raft_rail': rail(),
            'stake': spike((0, 0, -0.5), (0.12, 0, 2.4), 0.2, 0.8, ('stake', 'stake_tip', 'stake_ring'), random.Random(6))}
