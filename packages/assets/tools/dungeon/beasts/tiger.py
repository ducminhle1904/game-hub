"""Ông Ba Mươi: cọp vàng nhạt sọc đen. Xương ở tiger.json; clip ở clips-tiger.mjs (chuyển từ Wolf CC0 và tự làm)."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _beast import Tube, V, blob, chain, grow, mirror, skeleton, solid, spike, stripe, striped
from mathutils import Matrix

FUR, PALE, INK, NOSE, PINK, MOUTH, TOOTH = 0xf0d8a2, 0xfdf6e6, 0x1d1820, 0xb0605c, 0xd99a8c, 0x5c1f28, 0xfff6dc
B = skeleton('tiger')
# đầu phóng to quanh gáy cho hợp dáng mập của nhân vật; đổi HEAD thì dời jaw, ear trong tiger.json theo
HEAD, NAPE = 1.24, (0, 1.80, 1.58)
# chân, đầu, đuôi đâm vào thân; khai để công cụ báo khi chỉnh số làm hở
ON = {'skull': ['body'], 'tail': ['body'], 'armL': ['body'], 'armR': ['body'], 'legL': ['body'], 'legR': ['body'],
      'pawFL': ['armL', 'ground'], 'pawFR': ['armR', 'ground'], 'pawBL': ['legL', 'ground'], 'pawBR': ['legR', 'ground'],
      'muzzle': ['skull'], 'mouth': ['skull', 'muzzle'], 'jaw': ['mouth'], 'nose': ['muzzle'], 'earL': ['skull'], 'earR': ['skull']}


def body():
    t = Tube([(0, 1.62, -1.30, 0.10, 0.12), (0, 1.58, -1.18, 0.33, 0.33), (0, 1.54, -0.86, 0.50, 0.48), (0, 1.52, -0.45, 0.50, 0.45),
              (0, 1.52, 0.05, 0.47, 0.42), (0, 1.52, 0.55, 0.51, 0.48, 0.50), (0, 1.52, 1.02, 0.57, 0.60, 0.56), (0, 1.56, 1.38, 0.52, 0.55, 0.54),
              (0, 1.68, 1.70, 0.42, 0.42), (0, 1.76, 1.92, 0.34, 0.34)])
    s = [stripe(0.30, 0.13, span=1.7, lean=0.03), stripe(0.56, 0.11, span=2.1, lean=0.04), stripe(0.80, 0.07, at=1.5, span=0.8), stripe(1.02, 0.14, span=1.9, lean=0.05),
         stripe(1.30, 0.10, span=2.1, lean=0.02), stripe(1.53, 0.07, at=1.6, span=0.8), stripe(1.76, 0.14, span=1.9, lean=-0.02), stripe(2.04, 0.11, span=2.0, lean=-0.03),
         stripe(2.28, 0.15, span=1.6, lean=-0.03), stripe(2.55, 0.11, span=1.9, lean=-0.03), stripe(2.80, 0.12, span=1.7)]
    bones = chain([('hips', 0, 0), ('spine1', -0.20, 0.30), ('spine2', 0.30, 0.30), ('chest', 0.85, 0.30), ('neck', 1.42, 0.22), ('head', 1.80, 0.16)], lambda v: v.z)
    return striped('body', t, 16, FUR, s, INK, bones, belly=lambda a, s: PALE if abs(a) > 2.2 else None, extra=(0.12, 2.95), shade=lambda v: 0.82 + 0.3 * (v.y - 1) if v.y < 1.6 else 1)


def tail():
    p = [B[f'tail{i}'] for i in range(1, 7)]
    end = p[-1] + V((0, 0.12, -0.32))
    back = V((0, 1.66, -0.98))
    r = [0.15, 0.15, 0.14, 0.135, 0.13, 0.13, 0.135]
    t = Tube([(*back, 0.15, 0.15)] + [(*q, k, k) for q, k in zip(p[1:] + [end], r[1:])] + [(*(end + V((0, 0.05, -0.1))), 0.05, 0.05)])
    s = [stripe(x, w, span=6) for x, w in ((0.42, 0.10), (0.70, 0.11), (0.98, 0.11), (1.24, 0.12), (1.50, 0.12))]
    L = t.length
    # chóp đuôi đen
    s.append(lambda a, L=L: (L, 0.24))
    bones = chain([('tail1', 0, 0)] + [(f'tail{i}', i - 1, 0.5) for i in range(2, 7)], lambda v: nearest(p + [end], v))
    return striped('tail', t, 8, FUR, s, INK, bones)


def nearest(pts, v):
    """Chỉ số (có phần lẻ) của chỗ gần v nhất trên đường gấp khúc."""
    best = (9e9, 0)
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        d = b - a
        k = min(1, max(0, (v - a).dot(d) / d.dot(d)))
        best = min(best, ((a + d * k - v).length, i + k))
    return best[1]


def arm():
    a, e, w = B['armL'], B['foreL'], B['handL']
    t = Tube([(a.x - 0.05, a.y + 0.24, a.z - 0.10, 0.14, 0.22), (a.x, a.y + 0.02, a.z - 0.08, 0.24, 0.35), (e.x, e.y + 0.14, e.z + 0.07, 0.225, 0.275), (e.x, e.y - 0.10, e.z + 0.02, 0.20, 0.215),
              (w.x, w.y + 0.14, w.z - 0.01, 0.18, 0.185), (w.x, w.y - 0.06, w.z + 0.01, 0.185, 0.185)], ref=(0, 0, 1))
    s = [stripe(x, k, at=math.pi / 2, span=1.9, both=False) for x, k in ((0.30, 0.09), (0.50, 0.08), (0.70, 0.08), (0.88, 0.07))]
    bones = chain([('chest', 0, 0), ('armL', 0.15, 0.16), ('foreL', 1, 0.28), ('handL', 2, 0.14)], lambda v: nearest([a + V((0, 0.2, -0.1)), e, w, w + V((0, -0.3, 0))], v) * 1.0)
    return striped('armL', t, 10, FUR, s, INK, bones, belly=lambda g, s: PALE if g < -0.5 and g > -2.6 or s > 0.98 else None)


def leg():
    h, k, c, f = B['thighL'], B['shinL'], B['hockL'], B['footL']
    t = Tube([(h.x - 0.06, h.y + 0.22, h.z + 0.02, 0.14, 0.27), (h.x, h.y - 0.02, h.z + 0.06, 0.25, 0.43), (k.x - 0.01, k.y + 0.12, k.z - 0.06, 0.235, 0.33), (k.x, k.y - 0.10, k.z - 0.24, 0.195, 0.24),
              (c.x, c.y + 0.02, c.z + 0.06, 0.155, 0.17), (c.x, c.y - 0.18, c.z + 0.05, 0.16, 0.16), (f.x, f.y - 0.04, f.z, 0.17, 0.17)], ref=(0, 0, 1))
    s = [stripe(x, w, at=math.pi / 2, span=1.9, both=False) for x, w in ((0.26, 0.10), (0.46, 0.09), (0.66, 0.08), (0.88, 0.08), (1.08, 0.06))]
    bones = chain([('hips', 0, 0), ('thighL', 0.12, 0.14), ('shinL', 1, 0.3), ('hockL', 2, 0.2), ('footL', 3, 0.14)], lambda v: nearest([h + V((-0.06, 0.18, 0)), k, c, f, f + V((0, -0.3, 0))], v))
    return striped('legL', t, 10, FUR, s, INK, bones, belly=lambda g, s: PALE if g < -0.5 and g > -2.6 or s > 1.2 else None)


def paw(name, at, bone):
    x, z = at.x, at.z
    t = Tube([(x, 0.14, z - 0.24, 0.09, 0.09), (x, 0.145, z - 0.14, 0.20, 0.15, 0.14), (x, 0.148, z + 0.08, 0.24, 0.17, 0.148), (x, 0.135, z + 0.27, 0.235, 0.15, 0.135), (x, 0.11, z + 0.39, 0.14, 0.08, 0.10)])
    return striped(name, t, 8, PALE, [], INK, bone, extra=(0.1, 0.32, 0.51))


def toes(name, at, bone):
    """Ba vuốt sẫm ở mũi bàn chân."""
    out = []
    for i, s in enumerate((-0.12, 0, 0.12)):
        z = at.z + (0.36 if s else 0.385)
        out.append(spike(f'{name}{i}', ((at.x + s, 0.155, z - 0.06), (at.x + s, 0.135, z + 0.04), (at.x + s * 1.05, 0.055, z + 0.12)), (0.042, 0.038, 0), INK, bone, n=5))
    return out


def head():
    out = []
    t = Tube([(0, 1.80, 1.50, 0.24, 0.24), (0, 1.86, 1.62, 0.42, 0.37, 0.36), (0, 1.90, 1.86, 0.51, 0.42, 0.40), (0, 1.88, 2.10, 0.49, 0.39, 0.37), (0, 1.82, 2.28, 0.38, 0.30, 0.29), (0, 1.76, 2.38, 0.22, 0.17)])
    s = [stripe(0.20, 0.09, span=1.5), stripe(0.38, 0.09, span=1.0), stripe(0.50, 0.05, at=1.6, span=0.6), stripe(0.60, 0.09, span=0.85), stripe(0.78, 0.07, span=0.6)]
    out.append(striped('skull', t, 16, FUR, s, INK, 'head', belly=lambda a, s: PALE if abs(a) > 1.75 or (abs(a) > 1.1 and s > 0.66) else None, extra=(0.92,)))
    out.append(striped('muzzle', Tube([(0, 1.72, 2.16, 0.22, 0.17, 0.12), (0, 1.72, 2.40, 0.25, 0.17, 0.12), (0, 1.71, 2.53, 0.21, 0.13, 0.10), (0, 1.71, 2.59, 0.10, 0.06, 0.05)]), 10, PALE, [], INK, 'head', extra=(0.24, 0.38)))
    out.append(striped('mouth', Tube([(0, 1.60, 2.00, 0.17, 0.06), (0, 1.60, 2.30, 0.18, 0.06), (0, 1.61, 2.48, 0.12, 0.04)]), 8, MOUTH, [], INK, 'head', extra=(0.3,)))
    out.append(striped('jaw', Tube([(0, 1.53, 1.94, 0.16, 0.05, 0.07), (0, 1.53, 2.20, 0.20, 0.05, 0.09), (0, 1.54, 2.42, 0.16, 0.04, 0.08), (0, 1.55, 2.50, 0.07, 0.02, 0.04)]), 8, PALE, [], INK, 'jaw', belly=lambda a, s: MOUTH if abs(a) < 1.2 and 0.05 < s < 0.5 else None, extra=(0.26, 0.48)))
    out.append(solid('nose', [(-0.085, 1.865, 2.47), (0.085, 1.865, 2.47), (0.06, 1.84, 2.60), (-0.06, 1.84, 2.60), (0, 1.75, 2.615), (0, 1.78, 2.44)],
                     [(0, 3, 2, 1), (3, 4, 2), (0, 5, 4, 3), (1, 2, 4, 5), (0, 1, 5)], NOSE, 'head', angle=20))
    left = []
    # mắt dán lên mặt, xếch lên phía ngoài, viền đen
    p, face = t.stuck(0.735, 0.74, 26)
    side, up, out_ = (face @ V(k) for k in ((1, 0, 0), (0, 1, 0), (0, 0, 1)))
    left.append(blob('lidL', p + up * 0.012 - out_ * 0.012, (0.150, 0.085, 0.055), INK, 'head', n=8, rings=4, rot=face))
    left.append(blob('eyeL', p - up * 0.012 + out_ * 0.026, (0.100, 0.046, 0.036), 0xffffff, 'head', n=8, rings=4, rot=face, glow=1))
    p, face = t.stuck(0.60, 0.50, 26)
    left.append(blob('browL', p, (0.095, 0.042, 0.03), PALE, 'head', n=6, rings=4, rot=face))
    # bờm má: bốn chỏm dẹt xoè ra sau, hai chỏm giữa đầu đen
    for i, (a, b, c, w) in enumerate((((0.38, 1.96, 1.96), (0.55, 1.94, 1.84), (0.64, 1.93, 1.68), 0.13), ((0.38, 1.84, 2.00), (0.60, 1.80, 1.88), (0.76, 1.79, 1.68), 0.16),
                                      ((0.34, 1.70, 2.02), (0.54, 1.60, 1.90), (0.68, 1.50, 1.72), 0.16), ((0.22, 1.60, 2.04), (0.36, 1.44, 1.94), (0.44, 1.29, 1.80), 0.14))):
        a, b, c = V(a), V(b), V(c)
        left.append(spike(f'ruff{i}L', (a, b, c), ((0.10, w), (0.075, w * 0.86), 0), PALE, 'head', n=6))
        if i in (1, 2):
            m = b.lerp(c, 0.32)
            left.append(spike(f'mark{i}L', (m, b.lerp(c, 0.5), c + (c - b) * 0.05), ((0.066, w * 0.72), (0.054, w * 0.58), 0), INK, 'head', n=6))
    # tai tròn: lưng tai đen có đốm trắng
    e = V((0.34, 2.18, 1.90))
    tilt = Matrix.Rotation(math.radians(-22), 3, 'Z') @ Matrix.Rotation(math.radians(-14), 3, 'X')
    left.append(blob('earL', e + V((0.02, 0.07, 0)), (0.185, 0.19, 0.075), INK, 'earL', n=10, rings=6, rot=tilt))
    left.append(blob('innerL', e + V((0.022, 0.065, 0.045)), (0.125, 0.13, 0.05), PINK, 'earL', n=8, rings=4, rot=tilt))
    left.append(blob('spotL', e + V((0.03, 0.10, -0.050)), (0.085, 0.075, 0.045), PALE, 'earL', n=8, rings=4, rot=tilt))
    left.append(spike('fangL', ((0.11, 1.64, 2.47), (0.115, 1.56, 2.49), (0.11, 1.47, 2.48)), (0.035, 0.028, 0), TOOTH, 'head', n=5, ref=(0, 0, 1)))
    left.append(spike('toothL', ((0.075, 1.56, 2.43), (0.075, 1.61, 2.445), (0.075, 1.66, 2.44)), (0.026, 0.02, 0), TOOTH, 'jaw', n=5, ref=(0, 0, 1)))
    grow(out + left, HEAD, NAPE)
    return out + left + [mirror(o, o.name[:-1] + 'R') for o in left]


def build():
    out = [body(), tail(), *head()]
    a, l = arm(), leg()
    out += [a, mirror(a, 'armR'), l, mirror(l, 'legR')]
    for name, bone in (('pawF', 'hand'), ('pawB', 'foot')):
        for o in (paw(f'{name}L', B[f'{bone}L'], f'{bone}L'), *toes(f'{name}claw', B[f'{bone}L'], f'{bone}L')):
            out += [o, mirror(o, f'{name}R' if o.name == f'{name}L' else f'{o.name}R')]
    return {'tiger': out}
