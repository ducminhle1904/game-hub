"""Tre của tầng 3. Hai dãy khác nhau cả màu lẫn hình: ngà = đốt thưa, lá ở ngọn, một nẹp mảnh; lam = đốt dày và sáng, không lá, buộc hai dải vải ngang có nút.

| Node | Gốc | Ghi chú |
|---|---|---|
| bamboo_nga, bamboo_lam | giữa chân đoạn | vách đã mọc: dài 2 m theo X, dày 0,7 m, cao 2 m. Xếp nối đuôi được. Muốn trồi lên thì dời y từ -2,1 tới 0 |
| bamboo_nga_cut, bamboo_lam_cut | như trên | gốc còn lại khi rút, cao 0,28 m, đúng vị trí từng cây của đoạn đã mọc, mặt cắt sáng. Để nguyên tại chỗ cả lúc mọc |
| stalk_nga, stalk_lam | giữa chân | gốc gõ của mỗi dãy: ống tre to cao 1,15 m có khe mõ, dùi treo bên phải |
| stalk_nga_glow, stalk_lam_glow | như gốc gõ | lòng khe mõ, tự sáng khi gõ được |
| bamboo_tall_a, bamboo_tall_b | giữa chân bụi | bụi tre rìa sân cao 7 và 5,4 m, ngọn rủ. Không dùng trong sân |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c3 import *

IVORY, IVORY_L, IVORY_D, IVORY_CUT = 0xffeaaa, 0xfff4cc, 0xc7a75e, 0xfffbe8
LAM, LAM_L, LAM_CUT, CLOTH, CLOTH_D = 0x2062dc, 0x7cc4ff, 0xa8dcff, 0xc2e2ff, 0x94c4f0
LEAF, LEAF_L, LEAF_D = 0x7f9a4e, 0xa4b95f, 0x5b7442
TALL, TALL_L, TALL_D = 0x8fa060, 0xc0c48a, 0x5f6f42
INK, WOOD, RED = 0x2a2130, 0x8a5f3c, 0xa83240
HIGH, CUT = 2.0, 0.28

ON = {'base': ['ground'], 'mallet_head': ['mallet'], 'mallet': ['cord'], 'cord': ['base']}


def culm(x, y, h, r, lean, joints, n, tone, tone_j, tone_cut, tip=True):
    """Một cây: thân, mỗi đốt là một vòng khác màu loe lên, mặt cắt vát ở ngọn."""
    rows = [(0, r)]
    for z in joints:
        rows += [(z - 0.04, r * 0.88), (z + 0.04, r * 1.2)]
    rows = [q for q in rows if q[0] < h - 0.04] + [(h, r * 0.92)]
    v, f = [], []
    for z, k in rows:
        for i in range(n):
            a = 2 * math.pi * (i + 0.5) / n
            cut = 0.07 * math.sin(a + x * 9) * (1 if z == h and tip else 0)
            v.append((x + lean[0] * z + k * math.cos(a), y + lean[1] * z + k * math.sin(a), z + cut))
    for j in range(len(rows) - 1):
        f += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    f.append(tuple(range((len(rows) - 1) * n, len(rows) * n)))
    ring = {j for j in range(len(rows) - 1) for z in joints if abs((rows[j][0] + rows[j + 1][0]) / 2 - z) < 0.03}
    return mesh(v, f, lambda i, p: tone_cut if i == len(f) - 1 else tone_j if i // n in ring else tone(p), angle=50, shade=(0.86, 1.08))


def spray(rand, at, k, l, colors, pitch=(-0.5, 0.5)):
    return [leaf(at, rand.uniform(0, 6.28), rand.uniform(*pitch), l * rand.uniform(0.75, 1.2), l * 0.26, colors[i % len(colors)]) for i in range(k)]


# chỗ đứng của từng cây trong đoạn 2 m: (x, y, bán kính, cao)
def row_nga(rand):
    return [(-0.86 + i * 0.345, (-0.13 if i % 2 else 0.13) + rand.uniform(-0.02, 0.02), rand.uniform(0.118, 0.138), HIGH - (0 if i % 2 else 0.14) - rand.uniform(0, 0.05)) for i in range(6)]


def row_lam(rand):
    return [(-0.835 + i * 0.334, (-0.13 if i % 2 else 0.13) + rand.uniform(-0.02, 0.02), rand.uniform(0.115, 0.13), HIGH - 0.06 - 0.1 * (i % 2) + rand.uniform(0, 0.06)) for i in range(6)]


def wall(row, cut, rand, kind):
    nga, out = kind == 'nga', []
    base, j, c = (IVORY, IVORY_D, IVORY_CUT) if nga else (LAM, LAM_L, LAM_CUT)
    step, n = (0.66, 5) if nga else (0.34, 5)
    for i, (x, y, r, h) in enumerate(row):
        k = rand.uniform(0.92, 1.08)
        tone = lambda p, k=k: [a * k for a in lin(base if not nga or p.z < 1.5 else IVORY_L)]
        off = rand.uniform(-0.06, 0.06)
        zs = [step * (q + 0.62) + off for q in range(6)]
        lean = (0, 0) if cut else (rand.uniform(-0.02, 0.02), rand.uniform(-0.02, 0.02))
        out.append(named(f'culm{i}', culm(x, y, CUT if cut else h, r, lean, [] if cut else zs, n, tone, lin(j), lin(c))))
        if nga and not cut:
            out += spray(rand, (x + lean[0] * h, y + lean[1] * h, h - 0.1), 4, 0.42, (LEAF, LEAF_L, LEAF_D))
    if nga and not cut:
        out.append(limb([(-1, -0.02, 0.96), (0, 0.02, 1.0), (1, -0.02, 0.96)], [0.06] * 3, 4, IVORY_D))
    return out


def bands(row):
    """Hai dải vải quấn trước và sau dãy lam, hai đầu cùng độ cao nên nối liền sang đoạn kế; một nút thắt thả hai vạt."""
    out = []
    for z, sag in ((1.42, 0.05), (0.66, 0.04)):
        for side in (-1, 1):
            y = side * 0.27
            xs = [-1.0, -0.5, 0, 0.5, 1.0]
            lo = [z - sag * (1 - x * x) for x in xs]
            v, m = [(x, y + q, l + d) for q in (0, -side * 0.02) for d in (0, 0.12) for x, l in zip(xs, lo)], len(xs)
            f = [(i, i + 1, i + 1 + m, i + m) for i in range(m - 1)]
            f += [tuple(q + 2 * m for q in reversed(g)) for g in f]
            out.append(mesh(v, [tuple(reversed(g)) for g in f] if side > 0 else f, CLOTH, angle=30, shade=(0.92, 1.04)))
    for side in (-1, 1):
        x, y = side * 0.35, side * 0.27
        out.append(ball(0.1, (x, y, 1.45), CLOTH, s=(1, 0.7, 0.9), n=5, m=3))
        for dx, l in ((-0.1, 0.5), (0.1, 0.38)):
            out.append(sheet([(x - 0.04, y, 1.45), (x + 0.04, y, 1.45), (x + dx + 0.09, y + side * 0.06, 1.45 - l), (x + dx - 0.07, y + side * 0.06, 1.42 - l)], CLOTH_D))
    return out


def stalk(kind, rand):
    """Gốc gõ: ống to có khe mõ dài, dùi treo bên."""
    nga = kind == 'nga'
    c, d, cut, r = (IVORY, IVORY_D, IVORY_CUT, 0.3) if nga else (LAM, LAM_L, LAM_CUT, 0.26)
    H, n = 1.15, 10
    zs = (0.3, 0.98) if nga else (0.14, 0.3, 0.84, 0.98)
    rows = [(0, r * 1.12)] + [q for z in zs for q in ((z - 0.04, r), (z, r * 1.14), (z + 0.04, r))] + [(H, r * 0.96)]
    rings = [1 + 3 * k for k in range(len(zs))]
    body = lathe([(b, a) for a, b in rows], n, lambda i, p: lin(d) if i // n in rings or i // n - 1 in rings else lin(c), bottom=False, top=False, phase=0.5, angle=35, shade=(0.82, 1.1))
    out = [named('base', body)]
    # miệng ống: vành sáng và lòng tối
    out.append(lathe([(r * 0.96, H), (r * 0.72, H + 0.005), (r * 0.66, H - 0.12)], n, lambda i, p: lin(cut) if i < n else lin(d), phase=0.5, top=True, shade=(0.7, 1)))
    slit = (0.38, 0.9) if nga else (0.38, 0.76)
    w, y = 0.085, -r * 0.985
    out.append(prism([(-w - 0.04, slit[0] - 0.05), (w + 0.04, slit[0] - 0.05), (w + 0.04, slit[1] + 0.05), (-w - 0.04, slit[1] + 0.05)], 0.06, INK, at=(0, y, 0)))
    glow = [prism([(-w, slit[0]), (w, slit[0]), (w, slit[1]), (-w, slit[1])], 0.02, WHITE, at=(0, y - 0.03, 0), shade=(1, 1))]
    x = r + 0.1
    out += [named('cord', limb([(r * 0.9, 0, H - 0.1), (x + 0.02, -0.03, H - 0.16), (x + 0.02, -0.04, H - 0.34)], [0.018] * 3, 4, CLOTH if not nga else WOOD)),
            named('mallet', limb([(x + 0.02, -0.04, H - 0.3), (x + 0.03, -0.05, 0.36)], [0.035, 0.035], 6, WOOD)), named('mallet_head', ball(0.095, (x + 0.03, -0.05, 0.33), RED, s=(1, 1, 1.2), n=7, m=5))]
    if nga:
        out += spray(rand, (-r * 0.9, 0.05, 0.98), 5, 0.42, (LEAF, LEAF_L), (-0.2, 0.7))
    else:
        out.append(lathe([(r * 1.1, 0.9), (r * 1.13, 1.0)], n, CLOTH, phase=0.5, top=False, angle=35))
        for dx, l in ((-0.08, 0.42), (0.09, 0.3)):
            out.append(sheet([(-r - 0.02, dx * 0.5 - 0.05, 0.96), (-r - 0.02, dx * 0.5 + 0.05, 0.96), (-r - 0.09, dx + 0.07, 0.95 - l), (-r - 0.09, dx - 0.07, 0.92 - l)], CLOTH_D, 0.025))
    for k in range(5):
        a = k * 1.25 + 0.5
        out.append(rock(rand, ((r + 0.05) * math.cos(a), (r + 0.05) * math.sin(a), -0.05), (0.22, 0.2, 0.18), 0x6d6a66, n=5, m=3))
    return out, glow


def tall(rand, H, n):
    """Bụi tre cao: mỗi cây vươn lên rồi rủ ngọn ra ngoài, lá mọc thành chùm ở nửa trên."""
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n + rand.uniform(-0.3, 0.3)
        d, h = (math.cos(a), math.sin(a)), H * (1 if i == 0 else rand.uniform(0.72, 0.95))
        r0, reach = rand.uniform(0.25, 0.6), rand.uniform(0.5, 1.1)
        path = [(d[0] * r0, d[1] * r0, 0), (d[0] * (r0 + 0.1), d[1] * (r0 + 0.1), h * 0.36), (d[0] * (r0 + 0.28 * reach), d[1] * (r0 + 0.28 * reach), h * 0.68), (d[0] * (r0 + 0.75 * reach), d[1] * (r0 + 0.75 * reach), h * 0.92), (d[0] * (r0 + 1.3 * reach), d[1] * (r0 + 1.3 * reach), h)]
        r = rand.uniform(0.07, 0.1)
        tone = rand.choice((TALL, TALL, TALL_L))
        out.append(limb(path, [r, r * 0.95, r * 0.8, r * 0.5, 0], 5, tone, cap=(False, False), angle=60, shade=(0.7, 1.1)))
        P = [Vector(p) for p in path]
        for t in (0.12, 0.3, 0.5, 0.72, 0.9):
            q = P[0].lerp(P[1], t * 1.0) if t < 0.36 else None
            if q:
                out.append(limb([(q.x, q.y, q.z - 0.03), (q.x, q.y, q.z + 0.03)], [r * 1.25, r * 1.25], 5, TALL_D, cap=(True, True)))
        for p, k, l in ((P[2], 4, 0.95), (P[2].lerp(P[3], 0.5), 5, 1.1), (P[3], 5, 1.1), (P[3].lerp(P[4], 0.6), 5, 0.9)):
            out += spray(rand, p, k, l, (LEAF_D, LEAF, LEAF, LEAF_L), (-0.75, 0.25))
    return out


def build():
    res = {}
    for kind, row, seed in (('nga', row_nga, 51), ('lam', row_lam, 52)):
        r = row(random.Random(seed))
        up = wall(r, False, random.Random(seed + 10), kind)
        res[f'bamboo_{kind}'] = up + (bands(r) if kind == 'lam' else [])
        res[f'bamboo_{kind}_cut'] = wall(r, True, random.Random(seed + 20), kind)
        res[f'stalk_{kind}'], res[f'stalk_{kind}_glow'] = stalk(kind, random.Random(seed + 30))
    for k, (h, n) in {'a': (7, 5), 'b': (5.4, 5)}.items():
        res[f'bamboo_tall_{k}'] = tall(random.Random(ord(k)), h, n)
    return res
