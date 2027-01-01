"""Lợn Lòi: lưng gù, bờm dựng, nanh cong, mõm dài. Tự dựng cả lưới lẫn xương (boar.json), clip ở clips-boar.mjs."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _beast import Tube, V, blob, chain, mirror, skeleton, spike, striped

HIDE, DARK, MANE, SNOUT, TUSK, HOOF, FACE, MOUTH = 0x8f6350, 0x5a3f42, 0x2a1f2c, 0xd08f84, 0xfff2cf, 0x2b2229, 0xa87f66, 0x5c1f28
B = skeleton('boar')
ON = {'head': ['body'], 'armL': ['body'], 'armR': ['body'], 'legL': ['body'], 'legR': ['body'], 'tail': ['body'], 'disc': ['head'], 'jaw': ['head'],
      'hoofFL': ['armL', 'ground'], 'hoofFR': ['armR', 'ground'], 'hoofBL': ['legL', 'ground'], 'hoofBR': ['legR', 'ground'], 'tuskL': ['head'], 'tuskR': ['head'], 'earL': ['head'], 'earR': ['head']}


def body():
    t = Tube([(0, 0.92, -0.99, 0.08, 0.09), (0, 0.90, -0.91, 0.24, 0.25), (0, 0.86, -0.66, 0.36, 0.36), (0, 0.85, -0.28, 0.39, 0.38, 0.37), (0, 0.87, 0.08, 0.41, 0.50, 0.40),
              (0, 0.90, 0.36, 0.44, 0.63, 0.43), (0, 0.92, 0.62, 0.38, 0.52, 0.38), (0, 0.92, 0.84, 0.28, 0.34, 0.30)])
    bones = chain([('hips', 0, 0), ('chest', -0.12, 0.34), ('neck', 0.54, 0.16), ('head', 0.80, 0.12)], lambda v: v.z)
    return striped('body', t, 14, HIDE, [], DARK, bones, belly=lambda a, s: DARK if abs(a) > 2.05 else MANE if abs(a) < 0.3 else DARK if abs(a) < 0.75 and s > 0.5 else None, extra=[0.11, 0.30, 0.52, 0.76, 1.0, 1.22, 1.42, 1.62], shade=lambda v: 0.85 + 0.25 * v.y)


def mane():
    """Bờm: gai dẹt so le từ trán tới mông, cao nhất trên bướu vai, mọc từ dải lông sẫm dọc sống lưng (tô ở body)."""
    out, top = [], [(0.98, 1.17, 0.20), (0.84, 1.27, 0.26), (0.68, 1.42, 0.32), (0.52, 1.51, 0.38), (0.36, 1.52, 0.40), (0.20, 1.46, 0.38), (0.04, 1.37, 0.33), (-0.12, 1.28, 0.28), (-0.27, 1.22, 0.22), (-0.42, 1.21, 0.18), (-0.57, 1.20, 0.14)]
    bones = chain([('hips', 0, 0), ('chest', -0.12, 0.34), ('neck', 0.54, 0.16), ('head', 0.80, 0.12)], lambda v: v.z)
    for i, (z, y, h) in enumerate(top):
        for s in ((-1, 1) if i % 2 else (0,)):
            x = s * 0.075
            a = V((x, y - 0.14 - abs(s) * 0.02, z + 0.03))
            w = bones(V((0, 0, z)))
            out.append(spike(f'mane{i}{"LMR"[s + 1]}', (a, a + V((x * 0.5, h * 0.62, -0.07)), a + V((x * 1.3, h * 1.05 + 0.02, -0.24))), ((0.10 if s else 0.085, 0.15), (0.07, 0.115), 0), MANE, lambda v, w=w: w, n=4, ref=(0, 0, 1)))
    return out


def head():
    t = Tube([(0, 0.94, 0.56, 0.20, 0.24), (0, 0.93, 0.70, 0.31, 0.32), (0, 0.89, 0.90, 0.32, 0.29), (0, 0.78, 1.12, 0.22, 0.20), (0, 0.69, 1.33, 0.155, 0.145), (0, 0.67, 1.42, 0.165, 0.15)])
    out = [striped('head', t, 10, FACE, [], DARK, 'head', belly=lambda a, s: HIDE if s < 0.34 else None, extra=(0.15, 0.36, 0.60, 0.82))]
    out.append(striped('disc', Tube([(0, 0.675, 1.40, 0.175, 0.16), (0, 0.67, 1.46, 0.175, 0.16), (0, 0.668, 1.475, 0.13, 0.115)]), 10, SNOUT, [], DARK, 'head', extra=(0.06,)))
    out.append(striped('jaw', Tube([(0, 0.66, 0.90, 0.13, 0.05, 0.08), (0, 0.60, 1.12, 0.14, 0.05, 0.07), (0, 0.56, 1.32, 0.09, 0.04, 0.05)]), 6, DARK, [], DARK, 'jaw', extra=(0.22,)))
    left = [blob('nostrilL', (0.062, 0.675, 1.472), (0.032, 0.05, 0.014), MANE, 'head', n=6, rings=4)]
    p, face = t.stuck(0.46, 0.90, 28)
    out_, up = face @ V((0, 0, 1)), face @ V((0, 1, 0))
    left.append(blob('lidL', p + up * 0.012 - out_ * 0.006, (0.085, 0.058, 0.035), MANE, 'head', n=6, rings=4, rot=face))
    left.append(blob('eyeL', p - up * 0.006 + out_ * 0.018, (0.056, 0.034, 0.025), 0xffffff, 'head', n=6, rings=4, rot=face, glow=1))
    e = B['earL']
    left.append(spike('earL', (e + V((-0.03, -0.06, 0)), e + V((0.05, 0.10, -0.03)), e + V((0.13, 0.25, -0.02))), ((0.09, 0.05), (0.085, 0.035), 0), DARK, 'earL', n=5, ref=(0, 0, 1)))
    left.append(spike('tuskL', ((0.10, 0.62, 1.14), (0.24, 0.62, 1.22), (0.315, 0.76, 1.27), (0.29, 0.95, 1.22)), (0.056, 0.052, 0.040, 0), TUSK, 'head', n=6))
    left.append(spike('tooth2L', ((0.09, 0.66, 1.26), (0.18, 0.68, 1.31), (0.21, 0.79, 1.33)), (0.032, 0.027, 0), TUSK, 'head', n=5))
    return out + left + [mirror(o, o.name[:-1] + 'R') for o in left]


def limb(front):
    a, b, c = (B[k] for k in (('armL', 'foreL', 'handL') if front else ('thighL', 'shinL', 'hockL')))
    if front:
        t = Tube([(a.x - 0.05, a.y + 0.14, a.z - 0.04, 0.10, 0.15), (a.x, a.y - 0.02, a.z - 0.03, 0.155, 0.19), (b.x, b.y + 0.02, b.z + 0.03, 0.115, 0.125), (c.x, c.y + 0.04, c.z, 0.085, 0.09), (c.x, c.y - 0.04, c.z, 0.088, 0.09)], ref=(0, 0, 1))
        pts, names = [a + V((0, 0.14, 0)), b, c, c + V((0, -0.2, 0))], [('chest', 0, 0), ('armL', 0.1, 0.14), ('foreL', 1, 0.3), ('handL', 2, 0.16)]
    else:
        f = B['footL']
        t = Tube([(a.x - 0.05, a.y + 0.14, a.z + 0.02, 0.10, 0.17), (a.x, a.y - 0.02, a.z + 0.04, 0.155, 0.24), (b.x, b.y + 0.02, b.z - 0.08, 0.125, 0.16), (c.x, c.y + 0.02, c.z + 0.04, 0.08, 0.09), (f.x, f.y + 0.02, f.z, 0.082, 0.085), (f.x, f.y - 0.03, f.z, 0.086, 0.09)], ref=(0, 0, 1))
        pts, names = [a + V((0, 0.14, 0)), b, c, f, f + V((0, -0.2, 0))], [('hips', 0, 0), ('thighL', 0.1, 0.14), ('shinL', 1, 0.3), ('hockL', 2, 0.2), ('footL', 3, 0.16)]

    def key(v):
        best = (9e9, 0)
        for i, (p, q) in enumerate(zip(pts, pts[1:])):
            d = q - p
            k = min(1, max(0, (v - p).dot(d) / d.dot(d)))
            best = min(best, ((p + d * k - v).length, i + k))
        return best[1]
    return striped('armL' if front else 'legL', t, 8, HIDE, [], DARK, chain(names, key), belly=lambda g, s: DARK if s > 0.30 else None, extra=(0.17, 0.34, 0.52))


def hoof(name, at, bone):
    return striped(name, Tube([(at.x, 0.155, at.z + 0.01, 0.10, 0.11), (at.x, 0.07, at.z + 0.01, 0.112, 0.125), (at.x, 0.0, at.z + 0.01, 0.12, 0.14)], ref=(0, 0, 1)), 6, HOOF, [], HOOF, bone, extra=(0.08,))


def build():
    p = [V((0, 1.02, -0.90)), V((0, 0.99, -1.00)), V((0, 0.82, -1.08)), V((0, 0.70, -1.06))]
    tail = striped('tail', Tube([(*p[0], 0.035, 0.035), (*p[1], 0.032, 0.032), (*p[2], 0.05, 0.05), (*p[3], 0.01, 0.01)], ref=(0, 1, 0.3)), 5, DARK, [], MANE, chain([('tail1', 0, 0), ('tail2', -0.86, 0.1)], lambda v: -v.y), extra=(0.1, 0.28))
    out = [body(), *mane(), *head(), tail]
    for o in (limb(True), limb(False)):
        out += [o, mirror(o, o.name[:-1] + 'R')]
    for name, bone in (('hoofF', 'hand'), ('hoofB', 'foot')):
        o = hoof(f'{name}L', B[f'{bone}L'], f'{bone}L')
        out += [o, mirror(o, f'{name}R')]
    return {'boar': out}
