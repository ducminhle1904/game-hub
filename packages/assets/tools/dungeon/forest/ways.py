"""Cổng rừng, cửa rễ cây, lối ra. Lòng cửa rộng một ô 4 m, cao 3,5 m như cửa song sắt của hầm.

gate: cổng vào rừng, hai cổ thụ ngả vào nhau. gate_glow: bùa treo tự sáng.
roots_frame: hai gốc hai bên và xà rễ. roots_l, roots_r: hai cánh rễ đan, GỐC Ở CHÂN CỘT BÊN ĐÓ; mở thì co theo x về phía cột (hoặc xoay quanh y).
exit: vòm rễ của lối ra, exit_block: bụi rễ bịt lối (ẩn khi mở), exit_glow: màn sáng trong vòm.
"""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _wood import *

ON = {'postL': ['ground'], 'postR': ['ground'], 'tipL': ['tipR'], 'lintel': ['jambL', 'jambR'], 'jambL': ['ground'], 'jambR': ['ground'],
      'rope0': ['tipL'], 'rope1': ['tipR'], 'tag0': ['rope0'], 'tag1': ['rope1'], 'archL': ['ground'], 'archR': ['ground'], 'archT': ['archL', 'archR']}
GREENS = (LEAF_D, LEAF, LEAF_L)


def flare(x, y, r0, reach, seed, n=4, tag=''):
    r, out = random.Random(seed), []
    for i in range(n):
        a = 2 * math.pi * (i + r.uniform(-0.25, 0.25)) / n + seed
        c, s, k = math.cos(a), math.sin(a), reach * r.uniform(0.8, 1.1)
        out.append(taper(f'flare{tag}{i}', [(x + c * r0 * 0.4, y + s * r0 * 0.4, 0.5), (x + c * (r0 + k * 0.25), y + s * (r0 + k * 0.25), 0.2), (x + c * (r0 + k), y + s * (r0 + k), -0.04)], [r0 * 0.42, r0 * 0.3, 0], 5, BARK_D, cap=False))
    return out


def gate():
    out = []
    for s, t in ((-1, 'L'), (1, 'R')):
        out.append(taper(f'post{t}', [(s * 2.85, 0, 0), (s * 2.75, 0, 0.7), (s * 2.55, 0.1, 2.6), (s * 2.0, 0.05, 4.2)], [0.68, 0.52, 0.44, 0.36], 8, BARK))
        out.append(taper(f'tip{t}', [(s * 2.1, 0.05, 3.9), (s * 1.2, 0, 5.0), (-s * 0.5, -s * 0.16, 5.35), (-s * 1.3, -s * 0.3, 4.95)], [0.37, 0.30, 0.2, 0], 7, BARK, cap=False))
        out.append(taper(f'spur{t}', [(s * 2.5, 0, 3.0), (s * 3.3, -0.2, 3.9), (s * 3.5, -0.2, 4.9)], [0.2, 0.15, 0], 5, BARK, cap=False))
        out += flare(s * 2.85, 0, 0.55, 0.8, 3 + s, tag=t)
        out.append(lump(f'leafA{t}', (s * 3.3, 0.1, 5.0), (1.15, 1.0, 0.8), GREENS, 50 + s))
        out.append(lump(f'leafB{t}', (s * 1.5, 0.15, 5.5), (1.0, 0.85, 0.6), GREENS, 60 + s, sub=0))
        out.append(rock(f'foot{t}', (s * 3.7, -0.5, 0), (0.5, 0.42, 0.34), 70 + s, colors=(STONE_D, STONE, MOSS)))
    out.append(lump('leafC', (0, 0.1, 5.75), (0.95, 0.8, 0.55), GREENS, 77, sub=0))
    # bùa treo: dây, đầu lâu thú và hai thẻ gỗ
    glow = []
    for i, (x, l) in enumerate(((-0.75, 0.95), (0.75, 0.9))):
        out.append(taper(f'rope{i}', [(x, -0.05, 5.25), (x, -0.08, 5.1 - l)], [0.035, 0.035], 4, STRAW_D))
        out.append(named(f'tag{i}', box((0.34, 0.08, 0.52), (x, -0.08, 4.88 - l), BARK_L, bevel=0.02)))
        glow.append(named(f'sign{i}', prism([(0, -0.17), (0.1, 0), (0, 0.17), (-0.1, 0)], 0.03, 0xffffff, at=(x, -0.14, 4.88 - l))))
        glow.append(named(f'signB{i}', prism([(0, -0.17), (0.1, 0), (0, 0.17), (-0.1, 0)], 0.03, 0xffffff, at=(x, -0.02, 4.88 - l))))
    return out, glow


def door():
    frame = []
    for s, t in ((-1, 'L'), (1, 'R')):
        frame.append(taper(f'jamb{t}', [(s * 2.15, 0, 0), (s * 2.05, 0, 0.5), (s * 2.0, 0, 2.2), (s * 1.95, 0, 3.7)], [0.50, 0.38, 0.32, 0.30], 7, BARK))
        frame += flare(s * 2.15, 0, 0.42, 0.55, 8 + s, tag=t)
        frame.append(lump(f'tuft{t}', (s * 2.05, 0, 3.95), (0.75, 0.6, 0.42), GREENS, 80 + s, sub=0))
    frame.append(taper('lintel', [(-2.2, 0, 3.6), (-0.8, -0.1, 3.95), (0.7, 0.1, 3.9), (2.2, 0, 3.55)], [0.26, 0.22, 0.22, 0.26], 7, BARK_L))
    frame.append(taper('lintel2', [(-2.0, 0.15, 3.8), (0, -0.2, 3.62), (2.0, 0.15, 3.85)], [0.13, 0.14, 0.13], 5, BARK_D))
    wings = {}
    for s, t in ((-1, 'l'), (1, 'r')):
        # gốc toạ độ ở chân cột; rễ vươn vào giữa, đan chéo lên xuống
        d = -s
        parts = []
        for i, (z0, z1, z2, r, y) in enumerate(((0.25, 0.9, 0.45, 0.17, -0.1), (1.0, 0.5, 1.3, 0.15, 0.1), (1.5, 2.2, 1.7, 0.16, -0.08), (2.4, 1.8, 2.6, 0.14, 0.1), (3.0, 3.3, 2.7, 0.14, -0.06))):
            parts.append(taper(f'bar{t}{i}', *bend([(0, y, z0), (d * 0.75, -y, z1), (d * 1.5, y, z2), (d * 2.12, 0, (z1 + z2) / 2)], [r, r * 0.95, r * 0.75, 0]), 6, BARK if i % 2 else BARK_L, cap=True))
        for i, (x, top) in enumerate(((0.55, 3.3), (1.15, 3.0), (1.72, 2.6))):
            parts.append(taper(f'stem{t}{i}', *bend([(d * x, 0.02, 0), (d * (x + 0.16), 0.16 * (-1) ** i, top * 0.5), (d * (x - 0.10), -0.02, top)], [0.15, 0.12, 0]), 5, BARK_D, cap=True))
        for i, (x, y, z) in enumerate(((0.62, -0.2, 0.75), (1.25, -0.2, 1.95), (0.5, 0.2, 2.15), (1.25, 0.2, 1.1), (1.1, -0.2, 2.6))):
            parts.append(taper(f'thorn{t}{i}', [(d * x, 0, z), (d * (x + 0.10), y * 2.3, z + 0.22)], [0.085, 0], 4, BONE, cap=False))
        parts.append(lump(f'sprig{t}', (d * 0.35, -0.12, 3.2), (0.42, 0.3, 0.24), GREENS, 83 + s, sub=0))
        parts.append(lump(f'sprigB{t}', (d * 1.05, -0.2, 0.62), (0.3, 0.2, 0.2), GREENS, 86 + s, sub=0))
        wings[t] = parts
    return frame, wings


def way_out():
    arch = []
    for s, t in ((-1, 'L'), (1, 'R')):
        arch.append(taper(f'arch{t}', [(s * 1.95, 0, 0), (s * 1.85, 0, 0.6), (s * 1.7, 0, 2.0), (s * 1.0, 0, 3.1), (0, 0, 3.45)], [0.50, 0.38, 0.33, 0.29, 0.25], 7, BARK))
        arch.append(taper(f'twine{t}', [(s * 2.2, -0.25, 0), (s * 1.6, -0.35, 1.1), (s * 1.95, 0.1, 2.3), (s * 0.9, -0.3, 3.3), (-s * 0.5, -0.05, 3.75)], [0.20, 0.17, 0.15, 0.13, 0], 5, BARK_L, cap=False))
        arch += flare(s * 1.95, 0, 0.42, 0.6, 12 + s, tag=t)
        arch.append(rock(f'kerb{t}', (s * 2.35, -0.7, 0), (0.42, 0.36, 0.30), 90 + s, colors=(STONE_D, STONE, MOSS)))
        arch.append(lump(f'fern{t}', (s * 1.5, 0, 3.35), (0.7, 0.6, 0.42), GREENS, 95 + s, sub=0))
    arch.append(lump('archT', (0, 0, 3.75), (0.8, 0.65, 0.45), GREENS, 99, sub=0))
    block, r = [], random.Random(4)
    for i in range(6):
        x = -1.45 + i * 0.58
        h = (2.2, 2.8, 3.1, 3.1, 2.8, 2.2)[i]
        block.append(taper(f'plug{i}', [(x, 0, 0), (x + r.uniform(-0.25, 0.25), r.uniform(-0.2, 0.2), h * 0.5), (x * 0.8 + r.uniform(-0.1, 0.1), 0, h)], [0.2, 0.17, 0.08], 5, BARK_D if i % 2 else BARK))
    for i, z in enumerate((0.7, 1.5, 2.3)):
        w = (1.75, 1.7, 1.45)[i]
        block.append(taper(f'bind{i}', [(-w, 0.1, z), (0, -0.28, z + 0.25 * (-1) ** i), (w, 0.1, z + 0.1)], [0.14, 0.13, 0.12], 5, BARK_L))
    pts = [(1.72 * math.cos(a) * (1 if math.sin(a) > 0.02 else 1), 1.75 + 1.6 * math.sin(a)) for a in [math.pi * i / 10 for i in range(11)]]
    glow = [named('veil', prism([(1.72, 0.02), *pts, (-1.72, 0.02)], 0.03, 0xffffff, at=(0, 0.05, 0), shade=(1, 1)))]
    return arch, block, glow


def build():
    g, gg = gate()
    frame, w = door()
    a, b, light = way_out()
    return {'gate': g, 'gate_glow': gg, 'roots_frame': frame, 'roots_l': w['l'], 'roots_r': w['r'], 'exit': a, 'exit_block': b, 'exit_glow': light}
