"""Câu đố, hai món của lựa chọn, di vật.

notch: khấc đá đỡ thân cây, lòng khấc rộng 1 m, thân nằm dọc theo Y; notch_glow: nét khắc tự sáng. thorn: bụi gai, bán kính 1,2 m.
bone: khúc xương hóc, blade: lưỡi giáo gãy cán; cả hai cắm đứng, cao trên 1 m. Bản nhỏ trong họng cọp dùng chính bone, thu còn 0,3.
fang, fang_glow: di vật Nanh Cọp, cỡ và cách đặt như boon_<id> ở relics.glb.
"""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _wood import *

ON = {'slab': ['ground'], 'hornL': ['slab'], 'hornR': ['slab'], 'shaft': ['ground'], 'knobA': ['shaft'], 'knobB': ['shaft'], 'haft': ['ground'], 'tip': ['haft'], 'wrap': ['haft'], 'cap': ['tooth'], 'tooth': ['ground'], 'loop': ['cap']}


def notch():
    out = [named('slab', box((2.3, 1.1, 0.26), (0, 0, 0.13), STONE_D, bevel=0.07))]
    for s, t in ((-1, 'L'), (1, 'R')):
        pts = [(0.5, 0.2), (1.08, 0.2), (1.02, 0.85), (0.86, 1.22), (0.66, 1.16), (0.58, 0.72)]
        pts = [(s * x, z) for x, z in (pts if s > 0 else reversed(pts))]
        out.append(named(f'horn{t}', prism(pts, 0.84, STONE, bevel=0.06, shade=(0.8, 1.15))))
        out.append(rock(f'chip{t}', (s * 1.25, -0.42, 0), (0.24, 0.2, 0.18), 300 + s, colors=(STONE_D, STONE, MOSS)))
    out.append(named('bed', box((1.02, 0.84, 0.1), (0, 0, 0.29), BARK_L, bevel=0.02)))
    glow = []
    for s in (-1, 1):
        for y in (-0.44, 0.44):
            glow.append(named(f'rune{s}{y}', prism([(0, 0.42), (0.1, 0.62), (0, 0.98), (-0.1, 0.62)], 0.03, 0xffffff, at=(s * 0.82, y, 0))))
        glow.append(named(f'arrow{s}', prism([(-0.16, 0.10), (0.16, 0.10), (0, -0.12)], 0.03, 0xffffff, at=(0, s * 0.70, 0.275), rot=(math.pi / 2, 0, 0 if s > 0 else math.pi))))
    return out, glow


def thorn():
    """Đống dây gai rối: dây vắt từ bên này sang bên kia qua đỉnh, lá lấp bên trong, không có gì giống chân."""
    G = (0x475c50, 0x607c68, 0x879e7e)
    out = [lump('bushA', (0, 0, 0.36), (0.95, 0.9, 0.55), G, 401, sub=1, flat=0.65), lump('bushB', (0.6, -0.3, 0.25), (0.5, 0.5, 0.38), G, 402, sub=0, flat=0.65), lump('bushC', (-0.62, 0.3, 0.27), (0.52, 0.5, 0.4), G, 403, sub=0, flat=0.65)]
    r = random.Random(12)
    for i in range(9):
        a = math.pi * i / 9 + r.uniform(-0.15, 0.15)
        off, h, R = r.uniform(-0.45, 0.45), r.uniform(0.9, 1.15), r.uniform(0.95, 1.15)
        d, s = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        h *= 1 - 0.35 * abs(off)
        p = [d * -R + s * off * 0.6, d * -R * 0.72 + s * (off - 0.1) + V((0, 0, h * 0.62)), s * (off + 0.12) + V((0, 0, h)), d * R * 0.72 + s * (off - 0.08) + V((0, 0, h * 0.60)), d * R + s * off * 0.7]
        out.append(taper(f'cane{i}', *bend(p, [0.055, 0.075, 0.07, 0.06, 0.035]), 5, 0x8a5560 if i % 2 else 0x6c4454, cap=False))
        for j in range(5):
            q = p[1].lerp(p[2], j / 2) if j < 3 else p[2].lerp(p[3], (j - 2) / 2)
            o = (V((q.x, q.y, q.z * 0.9 + 0.15))).normalized() + s * r.uniform(-0.5, 0.5)
            out.append(taper(f'spike{i}{j}', [q - o * 0.03, q + o.normalized() * r.uniform(0.2, 0.3)], [0.055, 0], 4, 0xf6e3b8, cap=False))
    return out


def bone():
    out = [taper('shaft', [(0.1, 0, 0), (0.02, 0, 0.3), (-0.03, 0, 0.75), (0.03, 0, 1.12)], [0.0301, 0.10, 0.085, 0.10], 7, lambda i, c: 0xb8433c if c.z < 0.16 else BONE)]
    out += [lump('knobA', (-0.08, 0, 1.2), (0.135, 0.12, 0.125), (BONE, BONE, 0xfffaf0), 8, sub=1, rough=0.03, angle=50), lump('knobB', (0.15, 0, 1.18), (0.125, 0.12, 0.115), (BONE, BONE, 0xfffaf0), 9, sub=1, rough=0.03, angle=50)]
    out.append(taper('barb', [(0.0, 0, 0.42), (0.19, 0, 0.5), (0.27, 0, 0.68)], [0.055, 0.045, 0], 5, BONE, cap=False))
    return out


def blade():
    out = [taper('haft', [(0.06, 0, 0), (0, 0, 0.78)], [0.05, 0.055], 6, BARK_L)]
    out.append(named('wrap', lathe([(0.075, 0.5), (0.085, 0.56), (0.08, 0.68), (0.07, 0.74)], 7, CLOTH, angle=40, bottom=True)))
    pts = [(-0.06, 0.72), (0.06, 0.72), (0.2, 0.92), (0.15, 1.16), (0, 1.5), (-0.15, 1.16), (-0.2, 0.92)]
    n = len(pts)
    v = [(x, 0, z) for x, z in pts] + [(0, -0.055, 1.0), (0, 0.055, 1.0)]
    f = [(i, (i + 1) % n, n) for i in range(n)] + [((i + 1) % n, i, n + 1) for i in range(n)]
    out.append(named('tip', mesh(v, f, lambda i, c: 0xdfe8ee if c.x > 0 else 0xa9b6c4, angle=10, shade=(0.9, 1.1))))
    for i, (x, l) in enumerate(((0.07, 0.34), (-0.05, 0.26))):
        out.append(named(f'rag{i}', prism([(x - 0.045, 0.56), (x + 0.1, 0.56 - l), (x + 0.02, 0.5 - l), (x - 0.06, 0.53)] if i == 0 else [(x - 0.1, 0.56 - l), (x + 0.03, 0.56), (x - 0.03, 0.58), (x - 0.15, 0.6 - l)], 0.03, CLOTH, at=(0, -0.075, 0))))
    return out


def fang():
    """Nanh Cọp đeo bên hông: phần ngà dài và cong, chụp vàng nhỏ, vì từ camera phải đọc ra chiếc nanh chứ không phải cái chuông."""
    out = [taper('tooth', *bend([(0.34, 0, 0.0), (0.19, 0, 0.15), (0.03, 0, 0.40), (-0.05, 0, 0.72)], [0.0301, 0.095, 0.15, 0.165]), 8, 0xfff4d8, angle=60)]
    out.append(named('cap', lathe([(0.17, 0), (0.18, 0.03), (0.165, 0.09), (0.09, 0.13)], 9, GOLD, at=(-0.05, 0, 0.67), bottom=True, angle=40)))
    out.append(named('loop', tube([(-0.05 + 0.065 * math.cos(a), 0, 0.84 + 0.065 * math.sin(a)) for a in [2 * math.pi * i / 8 for i in range(8)]], 0.024, 5, GOLD, closed=True)))
    glow = [named('gem', lathe([(0.0001, -0.05), (0.05, 0), (0.0001, 0.05)], 6, 0xffb040, at=(-0.05, -0.165, 0.72), top=False, angle=15))]
    return out, glow


def build():
    n, ng = notch()
    f, fg = fang()
    return {'notch': n, 'notch_glow': ng, 'thorn': thorn(), 'bone': bone(), 'blade': blade(), 'fang': f, 'fang_glow': fg}
