"""Cáo của chương 4, bốn lưới trên cùng bộ xương fox.json, clip ở clips-fox.mjs:
fox: Hồ Tinh chín đuôi · cub: con cáo nhỏ nó co lại thành · vixen: Cáo Con màu hung · hide: tấm da cọp khoác lưng, mặc ngoài fox.
Đuôi: tail1..tail9, mỗi cái ba xương a, b, c; lúc nghỉ xoè hình nón quanh trục lưng (STEP, LEAN), render/fox.ts xoay tiếp từ đó và thu xương a về 0 để tắt đuôi. Con một đuôi dùng tail5.
"""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _beast import Tube, V, blob, chain, grow, mirror, skeleton, smooth, solid, spike, spline, striped
from _lib import lin
from _pelt import flap, hide, mask
from mathutils import Matrix

B = skeleton('fox')
NAPE = (0, 2.20, 1.16)
# số đo của đuôi: trùng REST ở render/fox.ts và các xương tail* trong fox.json
STEP, LEAN, LEN = 21, 35, 2.5
ON = {'skull': ['body'], 'jaw': ['skull'], 'nose': ['skull'], 'earL': ['skull'], 'earR': ['skull'], 'armL': ['body'], 'armR': ['body'], 'legL': ['body'], 'legR': ['body'],
      'pawFL': ['armL', 'ground'], 'pawFR': ['armR', 'ground'], 'pawBL': ['legL', 'ground'], 'pawBR': ['legR', 'ground'], **{f'tail{i}': ['body'] for i in range(1, 10)},
      'mask': ['pelt'], 'masksnout': ['mask'], 'masknose': ['masksnout'], 'peltarmL': ['pelt'], 'peltarmR': ['pelt'], 'peltlegL': ['pelt'], 'peltlegR': ['pelt'], 'pelttail': ['pelt']}


class Look:
    """Màu và độ mập của một con. leg: màu từ cổ chân xuống; tip: màu chót đuôi; fat: nhân bề ngang thân, chân; head: nhân cỡ đầu."""
    def __init__(self, **k):
        self.__dict__.update(k)


FOX = Look(fur=0xece6f4, pale=0xfbf8ff, dark=0x6a4f9a, leg=0x6a4f9a, tip=0x5a3f8e, inner=0xb892d8, line=0x2c1c40, nose=0x2c1c40, fat=1.0, head=1.22, ruff=True, tail=1.0)
CUB = Look(fur=0xf2edf4, pale=0xffffff, dark=0xc9bcd8, leg=0xd8cce4, tip=0xc4b4d8, inner=0xe8a8b4, line=0x4a3a58, nose=0x3a2a40, fat=0.84, head=1.46, ruff=False, tail=0.85)
VIX = Look(fur=0xd8703a, pale=0xfff0dc, dark=0x3a2432, leg=0x3a2432, tip=0xfff0dc, inner=0x6a3a3c, line=0x241620, nose=0x241620, fat=1.12, head=1.46, ruff=False, tail=1.45)


def toward(a, b):
    """Hệ số nhân từng kênh đưa màu a tới màu b: dùng làm `shade` cho màu chuyển dần."""
    return [y / max(x, 1e-4) for x, y in zip(lin(a), lin(b))]


def blend(m, k):
    return tuple(1 + (x - 1) * k for x in m)


def nearest(pts, v):
    """Chỉ số (có phần lẻ) của chỗ gần v nhất trên đường gấp khúc."""
    best = (9e9, 0)
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        d = b - a
        k = min(1, max(0, (v - a).dot(d) / d.dot(d)))
        best = min(best, ((a + d * k - v).length, i + k))
    return best[1]


SPINE = [('hips', 0, 0), ('spine1', -0.22, 0.24), ('spine2', 0.20, 0.24), ('chest', 0.56, 0.24), ('neck', 1.00, 0.16), ('head', 1.27, 0.09)]


def trunk(k, grown=0.0):
    w = lambda *r: tuple(x * k.fat + grown for x in r)
    return [(0, 1.74, -1.02, *w(0.07, 0.07)), (0, 1.68, -0.91, *w(0.24, 0.25)), (0, 1.62, -0.60, *w(0.36, 0.36)), (0, 1.63, -0.20, *w(0.30, 0.30, 0.29)), (0, 1.60, 0.20, *w(0.33, 0.33, 0.37)),
            (0, 1.58, 0.60, *w(0.39, 0.42, 0.50)), (0, 1.68, 0.90, *w(0.35, 0.44, 0.46)), (0, 1.95, 1.10, *w(0.26, 0.28, 0.30)), (0, 2.22, 1.24, *w(0.21, 0.20))]


def body(k):
    bones = chain(SPINE, lambda v: v.z)
    return striped('body', Tube(trunk(k)), 12, k.fur, [], k.line, bones, belly=lambda a, s: k.pale if abs(a) > 2.1 else None, extra=(0.13, 0.32, 0.55, 0.80, 1.06, 1.32, 1.56, 1.78, 2.00, 2.22), shade=lambda v: 0.80 + 0.2 * smooth(1.1, 1.8, v.y))


def plume(k, i):
    """Một cái đuôi xù thon hai đầu, màu lông chuyển dần sang màu chót."""
    t, lean = math.radians((5 - i) * STEP), math.radians(LEAN)
    q = Matrix.Rotation(t, 3, 'Z') @ Matrix.Rotation(-lean, 3, 'X')
    root = V((-math.sin(t) * 0.10, 1.68 + math.cos(t) * 0.08, -0.92))
    at = lambda s: root + q @ V((0, LEN * s, 0.10 * math.sin(math.pi * s) - 0.25 * s ** 3))
    shape = [(-0.03, 0.06), (0.10, 0.085), (0.26, 0.15), (0.44, 0.215), (0.62, 0.235), (0.78, 0.185), (0.90, 0.105), (1.0, 0.012)]
    f = k.tail if k is FOX else k.tail * 1.25
    tube = Tube([(*at(s), r * f, r * f * 0.86) for s, r in shape], ref=q @ V((0, 0, 1)))
    joints = [B[f'tail{i}{c}'] for c in 'abc'] + [at(1)]
    bones = chain([(f'tail{i}a', 0, 0), (f'tail{i}b', 1, 0.5), (f'tail{i}c', 2, 0.5)], lambda v: nearest(joints, v))
    m, hard = toward(k.fur, k.tip), k is VIX
    along = lambda v: (q.transposed() @ (v - root)).y / LEN
    L = tube.length
    return striped(f'tail{i}', tube, 8, k.fur, [], k.line, bones, extra=[L * x for x in (0.13, 0.28, 0.43, 0.56, 0.67, 0.78, 0.87, 0.94)], shade=lambda v: blend(m, smooth(0.66, 0.72, along(v)) if hard else smooth(0.48, 0.88, along(v))))


def limb(k, front):
    f = 0.92 * k.fat
    if front:
        a, e, w = B['armL'], B['foreL'], B['handL']
        t = Tube([(a.x - 0.08, a.y + 0.20, a.z - 0.06, 0.12 * f, 0.18 * f), (a.x, a.y - 0.02, a.z - 0.06, 0.17 * f, 0.25 * f), (e.x, e.y + 0.10, e.z + 0.03, 0.125 * f, 0.15 * f), (e.x, e.y - 0.16, e.z + 0.02, 0.10 * f, 0.11 * f),
                  (w.x, w.y + 0.12, w.z - 0.01, 0.09 * f, 0.095 * f), (w.x, w.y - 0.05, w.z, 0.095 * f, 0.10 * f)], ref=(0, 0, 1))
        pts, names = [a + V((0, 0.16, 0)), e, w, w + V((0, -0.25, 0))], [('chest', 0, 0), ('armL', 0.12, 0.14), ('foreL', 1, 0.36), ('handL', 2, 0.14)]
    else:
        h, n, c, o = B['thighL'], B['shinL'], B['hockL'], B['footL']
        t = Tube([(h.x - 0.08, h.y + 0.20, h.z + 0.04, 0.12 * f, 0.22 * f), (h.x, h.y - 0.02, h.z + 0.08, 0.19 * f, 0.34 * f), (n.x, n.y + 0.10, n.z - 0.07, 0.165 * f, 0.24 * f), (n.x, n.y - 0.14, n.z - 0.30, 0.115 * f, 0.15 * f),
                  (c.x, c.y + 0.01, c.z + 0.04, 0.09 * f, 0.11 * f), (c.x, c.y - 0.20, c.z + 0.06, 0.085 * f, 0.09 * f), (o.x, o.y - 0.03, o.z, 0.095 * f, 0.10 * f)], ref=(0, 0, 1))
        pts, names = [h + V((0, 0.16, 0)), n, c, o, o + V((0, -0.25, 0))], [('hips', 0, 0), ('thighL', 0.12, 0.14), ('shinL', 1, 0.38), ('hockL', 2, 0.2), ('footL', 3, 0.14)]
    m = toward(k.fur, k.leg)
    L = t.length
    return striped('armL' if front else 'legL', t, 8, k.fur, [], k.line, chain(names, lambda v: nearest(pts, v)), extra=[L * x for x in (0.18, 0.36, 0.46, 0.57, 0.78)], shade=lambda v: blend(m, 1 - smooth(0.34, 0.74, v.y)))


def paw(k, name, at, bone):
    x, z, f = at.x, at.z, 0.94 * k.fat
    t = Tube([(x, 0.10, z - 0.15, 0.05, 0.05), (x, 0.105, z - 0.08, 0.115 * f, 0.10, 0.10), (x, 0.108, z + 0.06, 0.14 * f, 0.115, 0.108), (x, 0.095, z + 0.20, 0.13 * f, 0.085, 0.095), (x, 0.08, z + 0.28, 0.06, 0.04, 0.05)])
    return striped(name, t, 8, k.leg, [], k.line, bone, extra=(0.07, 0.22, 0.35))


def head(k):
    """Đầu cáo: má rộng, mõm nhọn dài, tai đứng to."""
    out, left = [], []
    t = Tube([(0, 2.24, 1.06, 0.15, 0.15), (0, 2.33, 1.17, 0.31, 0.27, 0.26), (0, 2.36, 1.38, 0.385, 0.30, 0.29), (0, 2.31, 1.60, 0.30, 0.235, 0.23), (0, 2.235, 1.78, 0.165, 0.145, 0.13), (0, 2.19, 2.00, 0.11, 0.10, 0.08), (0, 2.18, 2.12, 0.05, 0.05, 0.04)])
    # hai bên mõm, má và cằm màu nhạt
    out.append(striped('skull', t, 12, k.fur, [], k.line, 'head', belly=lambda a, s: k.pale if abs(a) > (1.25 if s > 0.55 else 1.7) else None, extra=(0.14, 0.30, 0.46, 0.60, 0.72, 0.84, 0.98)))
    out.append(striped('jaw', Tube([(0, 2.13, 1.50, 0.13, 0.03, 0.05), (0, 2.10, 1.70, 0.12, 0.03, 0.055), (0, 2.095, 1.90, 0.075, 0.02, 0.045), (0, 2.10, 2.01, 0.03, 0.012, 0.02)]), 6, k.pale, [], k.line, 'jaw', belly=lambda a, s: 0x7a2c44 if abs(a) < 1.2 else None, extra=(0.2, 0.4)))
    out.append(blob('nose', (0, 2.215, 2.12), (0.062, 0.050, 0.055), k.nose, 'head', n=6, rings=4, glow=0.06))
    # mắt
    if k is CUB:
        p, face = t.stuck(0.50, 0.98, 6)
        left.append(blob('lidL', p, (0.085, 0.095, 0.03), k.line, 'head', n=8, rings=4, rot=face, glow=0.06))
        left.append(blob('glintL', p + face @ V((0.02, 0.035, 0.024)), (0.030, 0.032, 0.015), 0xffffff, 'head', n=5, rings=3, rot=face, glow=0.5))
        p, face = t.stuck(0.44, 0.60, -24)  # mày xếch ngược: mặt tội nghiệp
        left.append(blob('browL', p, (0.075, 0.022, 0.02), k.dark, 'head', n=6, rings=3, rot=face))
    else:
        p, face = t.stuck(0.50, 0.86, 30)
        side, up, out_ = (face @ V(c) for c in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
        left.append(blob('lidL', p + up * 0.006 - out_ * 0.006 + side * 0.02, (0.135, 0.058, 0.036), k.line, 'head', n=8, rings=4, rot=face, glow=0.06))
        left.append(blob('eyeL', p - up * 0.006 + out_ * 0.016, (0.080, 0.032, 0.026), 0xffffff, 'head', n=8, rings=4, rot=face, glow=1))
    # tai
    e = B['earL']
    left.append(spike('earL', (e + V((-0.055, -0.15, 0.0)), e + V((0.0, 0.06, -0.01)), e + V((0.075, 0.28, -0.03)), e + V((0.12, 0.44, -0.04))), ((0.155, 0.075), (0.145, 0.06), (0.082, 0.036), 0), k.fur, 'earL', n=6, ref=(0, 0, 1), shade=lambda v, m=toward(k.fur, k.dark): blend(m, smooth(0.02, 0.24, v.y - e.y))))
    left.append(spike('innerL', (e + V((-0.04, -0.09, 0.055)), e + V((0.01, 0.07, 0.040)), e + V((0.085, 0.30, -0.006))), ((0.098, 0.030), (0.088, 0.026), 0), k.inner, 'earL', n=5, ref=(0, 0, 1)))
    # lông má xoè ra sau
    for i, (a, b, c, w) in enumerate((((0.26, 2.34, 1.42), (0.42, 2.27, 1.30), (0.60, 2.21, 1.12), 0.13), ((0.22, 2.22, 1.44), (0.36, 2.10, 1.34), (0.47, 1.96, 1.18), 0.12))):
        left.append(spike(f'cheek{i}L', (a, b, c), ((0.07, w), (0.055, w * 0.82), 0), k.pale, 'head', n=5))
    if k is FOX:
        # ấn lửa đỏ giữa trán và vệt đuôi mắt: nét riêng của Hồ Tinh, thấy được từ trên
        for i, (a, l) in enumerate(((0, 0.15), (0.34, 0.11))):
            p, face = t.stuck(0.40, a, -18 if a else 0)
            (left if a else out).append(blob('mark1L' if a else 'mark', p + face @ V((0, 0.02, -0.008 if a else 0.004)), (0.030, l, 0.018), 0xd23048, 'head', n=6, rings=4, rot=face, glow=0.12))
        p, face = t.stuck(0.40, 1.12, 52)
        left.append(blob('slashL', p + face @ V((0, 0, -0.010)), (0.085, 0.018, 0.016), 0xd23048, 'head', n=5, rings=3, rot=face, glow=0.12))
    left = left + [mirror(o, o.name[:-1] + 'R') for o in left]
    return grow(out + left, k.head, NAPE)


def ruff(k):
    """Cổ áo lông: chỏm dẹt chồng hai lớp từ gáy vòng xuống ngực."""
    out = []
    for row, (n, r, y, z, l, w) in enumerate(((7, 0.25, 1.96, 1.10, 0.46, 0.17), (5, 0.27, 1.74, 1.02, 0.44, 0.17))):
        for i in range(n):
            a = math.pi * (i / (n - 1) * 1.7 - 0.85)  # 0 = giữa ngực
            d = V((math.sin(a), 0, math.cos(a)))
            base = V((0, y, z)) + V((d.x * r, -0.30 * d.z * r + 0.10 * (1 - d.z), d.z * r * 0.9))
            fall = V((d.x * 0.42, -0.86, d.z * 0.40 - 0.10))
            bones = {'chest': 0.55 + 0.25 * row, 'neck': 0.45 - 0.25 * row}
            out.append(spike(f'ruff{row}{i}', (base - d * 0.06, base + fall * l * 0.5 + d * 0.06, base + fall * l), ((w, 0.07), (w * 0.82, 0.06), 0), k.pale, lambda v, b=bones: b, n=5, ref=d, shade=lambda v: 0.86 + 0.14 * smooth(1.3, 1.9, v.y)))
    return out


def animal(k, tails):
    out = [body(k), *(plume(k, i) for i in tails), *head(k), *(ruff(k) if k.ruff else ())]
    if not k.ruff:  # yếm ngực
        out.append(spike('bib', ((0, 2.02, 1.26), (0, 1.74, 1.26), (0, 1.36, 1.02)), ((0.17, 0.10), (0.20, 0.12), 0), k.pale, lambda v: {'chest': 0.6, 'neck': 0.4}, n=6, ref=(0, 0, 1)))
    for o in (limb(k, True), limb(k, False)):
        out += [o, mirror(o, o.name[:-1] + 'R')]
    for name, bone in (('pawF', 'hand'), ('pawB', 'foot')):
        o = paw(k, f'{name}L', B[f'{bone}L'], f'{bone}L')
        out += [o, mirror(o, f'{name}R')]
    return out


def cloak():
    """Tấm da cọp phủ lưng Hồ Tinh: đầu cọp đội lùi sau gáy, ngửa lên cho lộ cả mặt cáo, hai tay vắt qua vai trước ngực, hai chân và đuôi buông bên hông."""
    t = Tube(trunk(FOX, 0.055))
    L = t.length
    chest = chain(SPINE, lambda v: v.z)

    def place(k, q):
        s, a = L * (0.10 + 0.895 * k), q * 2.7
        p = t.at(s, a)
        return p, (p - V(spline(t.rings, t.t(s))[:3])).normalized()
    out = [hide(place, L * 0.895, chest, n=12)]
    o = flap('peltarmL', ((0.38, 1.74, 0.66), (0.49, 1.52, 0.94), (0.40, 1.20, 1.16), (0.33, 0.92, 1.20)), (0.21, 0.18, 0.15, 0.17), 'chest', (0.8, 0.2, 0.6), ((0.30, 0.06), (0.52, 0.055)))
    out += [o, mirror(o, 'peltarmR')]
    o = flap('peltlegL', ((0.30, 1.90, -0.46), (0.45, 1.66, -0.56), (0.54, 1.30, -0.62), (0.55, 0.98, -0.66)), (0.20, 0.19, 0.15, 0.17), 'hips', (1, 0.1, 0), ((0.36, 0.07), (0.58, 0.06)))
    out += [o, mirror(o, 'peltlegR'), flap('pelttail', ((0.04, 1.98, -0.66), (0.26, 1.96, -0.98), (0.47, 1.50, -1.16), (0.48, 1.06, -1.16)), (0.08, 0.08, 0.07, 0.055), 'hips', (0.6, 0.6, -0.4), ((0.28, 0.08), (0.55, 0.08)), n=6, thick=0.05, paw=False)]
    return out + mask((0, 2.66, 0.94), 1.02, 'head', 26)


def build():
    return {'hide': cloak(), 'fox': animal(FOX, range(1, 10)), 'cub': animal(CUB, (5,)), 'vixen': animal(VIX, (5,))}
