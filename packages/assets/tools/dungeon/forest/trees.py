"""Cây rìa ba dáng và cây đốn được.

edge1..3 + edge1_top..3_top: thân có rễ và tán, chung gốc.
MÀU: edge1..3 và mọi *_top chỉ tô trắng xám, mỗi tầng nhân màu vỏ cây và màu lá của mình vào (màu instance). Thân cây đốn có mặt cắt vàng nên mang màu sẵn.
tree_stump: gốc cụt cao 0,5 m, mặt cắt vàng. tree_trunk: thân dài 8 m, GỐC Ở MẶT CẮT (đặt cao 0,5 m trên gốc cụt, xoay quanh đó mà đổ), đáy có mặt cắt vàng.
tree_top: tán rộng dưới 2 m, chung gốc với tree_trunk, ẩn khi chạm đất. tree_crack: vết nứt và mảnh dăm ở gốc, bật lên trước nhát cuối; gốc toạ độ như tree_stump.
"""
import math, random, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _wood import *

ON = {**{f'bole{k}': ['ground'] for k in (1, 2, 3)}, **{f'root{k}_{i}': [f'bole{k}'] for k, n in ((1, 5), (2, 6), (3, 6)) for i in range(n)}, 'cutT': ['trunk'], 'cutS': ['stump'], 'stump': ['ground'], **{f'sroot{i}': ['stump'] for i in range(6)}}
# trắng xám, tối dần xuống dưới cho ra khối
GREENS, PALE, PALE_D = (0x9a9a9a, 0xd2d2d2, 0xffffff), 0xe6e6e6, 0xb4b4b4


def roots(n, r0, reach, seed, name, h=0.5, color=PALE_D):
    r, out = random.Random(seed), []
    for i in range(n):
        a = 2 * math.pi * (i + r.uniform(-0.2, 0.2)) / n
        c, s, k = math.cos(a), math.sin(a), reach * r.uniform(0.8, 1.15)
        out.append(taper(f'{name}{i}', [(c * r0 * 0.45, s * r0 * 0.45, h), (c * (r0 + k * 0.25), s * (r0 + k * 0.25), h * 0.42), (c * (r0 + k), s * (r0 + k), -0.04)], [r0 * 0.40, r0 * 0.30, 0], 5, color, cap=False))
    return out


def edge(k):
    """1: thẳng, tán ba tầng. 2: thân đôi, tán loe ngang. 3: cổ thụ nghiêng, tán lệch, có dây leo."""
    if k == 1:
        bole = [taper(f'bole{k}', [(0, 0, 0), (0.05, 0, 0.5), (0.1, 0.05, 3.2), (0, 0.1, 7.2)], [0.72, 0.52, 0.42, 0.24], 8, PALE)]
        crown = [lump('crown0', (0, 0, 5.7), (2.2, 2.1, 1.25), GREENS, 11), lump('crown1', (0.3, 0.1, 7.1), (1.75, 1.7, 1.15), GREENS, 12), lump('crown2', (0, 0.1, 8.4), (1.1, 1.1, 1.05), GREENS, 13)]
        rt = roots(5, 0.62, 1.0, 1, 'root1_')
    elif k == 2:
        bole = [taper(f'bole{k}', [(0, 0, 0), (0, 0, 0.5), (-0.2, 0, 1.9), (-0.9, 0.1, 4.0), (-1.3, 0, 6.0)], [0.80, 0.60, 0.46, 0.32, 0.2], 8, PALE),
                taper('fork', [(0, 0, 1.3), (0.7, 0.05, 2.9), (1.35, -0.1, 5.2)], [0.36, 0.30, 0.18], 6, PALE, cap=False)]
        crown = [lump('crown0', (-1.4, 0.1, 6.0), (1.9, 1.8, 1.2), GREENS, 21), lump('crown1', (1.4, -0.1, 5.4), (1.7, 1.6, 1.05), GREENS, 22), lump('crown2', (0.0, 0.3, 7.0), (1.75, 1.6, 1.1), GREENS, 23), lump('crown3', (-0.3, -0.9, 5.3), (1.0, 0.9, 0.7), GREENS, 24, sub=0)]
        rt = roots(6, 0.68, 1.15, 2, 'root2_')
    else:
        bole = [taper(f'bole{k}', [(0, 0, 0), (0.1, 0, 0.7), (0.5, 0.1, 2.6), (0.6, 0, 4.8), (1.2, -0.1, 6.8)], [1.0, 0.74, 0.62, 0.48, 0.26], 9, PALE),
                taper('limb', [(0.55, 0, 3.8), (-0.6, -0.2, 4.9), (-1.5, -0.2, 6.1)], [0.32, 0.25, 0.14], 6, PALE, cap=False)]
        vines = [taper(f'vine{i}', [(x, y, z + 0.8), (x + 0.1, y - 0.2, z - 1.2), (x - 0.05, y - 0.12, z - l)], [0.05, 0.045, 0], 4, PALE_D, cap=False) for i, (x, y, z, l) in enumerate(((-0.9, -0.3, 5.3, 2.3), (-1.35, -0.3, 5.8, 1.8), (0.9, -0.3, 5.7, 2.6)))]
        crown = [lump('crown0', (1.3, 0, 7.1), (2.4, 2.2, 1.4), GREENS, 31), lump('crown1', (-1.5, -0.1, 6.5), (1.8, 1.7, 1.15), GREENS, 32), lump('crown2', (0.2, 0.3, 8.3), (1.9, 1.8, 1.2), GREENS, 33), lump('crown3', (2.5, -0.8, 6.3), (1.0, 1.0, 0.7), GREENS, 34, sub=0), *vines]
        rt = roots(6, 0.85, 1.5, 3, 'root3_', 0.65)
    return bole + rt, crown


def fell():
    n, H = 9, 0.5
    bumps = lambda i, j: 1 + 0.05 * math.sin(i * 2.3 + j)
    ring = [(0.60, 0), (0.50, 0.16), (0.44, H - 0.02)]
    stump = [named('stump', lathe(ring, n, BARK, top=False, bumps=bumps, angle=40)), *roots(6, 0.50, 0.55, 5, 'sroot', 0.34, BARK_D)]
    # mặt cắt: vành vỏ, gỗ vàng, hai vòng vân
    face = lambda z, down, tag: [named(f'cut{tag}', lathe([(0.44, z), (0.40, z + (-0.03 if down else 0.03)), (0.24, z + (-0.035 if down else 0.035)), (0.20, z + (-0.035 if down else 0.035)), (0.0001, z + (-0.03 if down else 0.03))], n, lambda i, c: (CUT, CUT, CUT_D, CUT)[i // n] if i < n * 4 else CUT, top=False, bumps=lambda i, j: 1 + 0.05 * math.sin(i * 2.3 + 2), angle=30))]
    top = face(H - 0.02, False, 'S')
    L = 8.0
    prof = [(0.44, 0.0), (0.40, 0.6), (0.36, 3.0), (0.29, 5.6), (0.19, 7.5), (0.10, L)]
    trunk = [named('trunk', lathe(prof, n, BARK, top=True, bumps=lambda i, j: 1 + 0.05 * math.sin(i * 2.3 + 2 + j * 0.4), angle=40))]
    # mặt cắt ở đáy thân quay xuống
    b = face(0, True, 'T')[0]
    for p in b.data.polygons:
        p.flip()
    trunk.append(b)
    trunk += [taper(f'snag{i}', [(c * 0.15, s * 0.15, z), (c * 0.75, s * 0.75, z + 0.42)], [0.09, 0.055], 5, lambda i, c: CUT if i == 6 else BARK) for i, (c, s, z) in enumerate(((0.9, 0.4, 5.0), (-0.7, 0.7, 5.7), (-0.2, -1.0, 4.5), (0.6, -0.75, 6.4)))]
    crown = [lump('fcrown0', (0.05, 0, 5.2), (0.93, 0.93, 0.85), GREENS, 41, rough=0.06), lump('fcrown1', (-0.05, 0.03, 6.3), (0.95, 0.95, 0.9), GREENS, 42, rough=0.05), lump('fcrown2', (0, 0, 7.4), (0.74, 0.74, 0.85), GREENS, 43, rough=0.06)]
    # vết nứt: miệng chẻ vàng quanh nửa gốc, khe đen giữa, dăm gỗ bắn ra
    crack = []
    for s in (-1, 1):
        pts = [(0.47 * math.sin(a) * 1.03, -0.47 * math.cos(a) * 1.03, H + 0.05 * math.sin(a * 7)) for a in [s * x for x in (0.0, 0.35, 0.7, 1.05, 1.4, 1.75)]]
        crack.append(taper(f'gash{s}', pts, [0.17, 0.155, 0.13, 0.10, 0.06, 0], 5, CUT, cap=False, angle=20))
        crack.append(taper(f'slit{s}', [(x * 1.14, y * 1.14, z) for x, y, z in pts], [0.10, 0.095, 0.08, 0.055, 0.03, 0], 4, DARK, cap=False, angle=20))
    r = random.Random(7)
    for i in range(7):
        a = -1.5 + 3.0 * i / 6
        c, s, l = math.sin(a), -math.cos(a), r.uniform(0.26, 0.48)
        crack.append(taper(f'chip{i}', [(c * 0.42, s * 0.42, H + r.uniform(-0.06, 0.1)), (c * (0.5 + l), s * (0.5 + l), H + r.uniform(-0.12, 0.34))], [0.055, 0], 4, CUT if i % 2 else CUT_D, cap=False))
    for i, (x, y, z) in enumerate(((0.1, -0.44, 1.5), (-0.28, -0.36, 1.2), (0.33, -0.32, 1.35))):
        crack.append(taper(f'split{i}', [(x * 0.97, y * 0.97, H), (x * 1.0 + 0.03, y * 0.98, (H + z) / 2), (x * 0.93, y * 0.93, z)], [0.055, 0.04, 0], 4, DARK, cap=False))
    return stump + top, trunk, crown, crack


def build():
    out = {}
    for k in (1, 2, 3):
        out[f'edge{k}'], out[f'edge{k}_top'] = edge(k)
    out['tree_stump'], out['tree_trunk'], out['tree_top'], out['tree_crack'] = fell()
    return out
