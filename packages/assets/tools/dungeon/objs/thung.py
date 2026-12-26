"""Thùng gỗ (1×1×1), thùng nổ, dấu lửa, tia ngòi, bình dầu. Gốc ở tâm đáy (spark: ở tâm)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _dovat import *

ON = {'core': ['ground'], 'keg': ['ground'], 'pot': ['ground'], 'cork': ['pot']}


def crate():
    out = [named('core', box((0.86, 0.86, 0.92), (0, 0, 0.46), WOOD, bevel=0.02))]
    for s in (-1, 1):
        for t in (-1, 1):
            out.append(box((0.16, 0.16, 1.0), (s * 0.42, t * 0.42, 0.5), WOOD_D, bevel=0.035))
        for z in (0.075, 0.925):
            out += [box((0.72, 0.13, 0.15), (0, s * 0.43, z), WOOD_D, bevel=0.03), box((0.13, 0.72, 0.15), (s * 0.43, 0, z), WOOD_D, bevel=0.03)]
        out.append(box((0.96, 0.06, 0.13), (0, s * 0.44, 0.5), WOOD_L, rot=(0, -s * math.radians(44), 0), bevel=0.02))
        out.append(box((0.06, 0.96, 0.13), (s * 0.44, 0, 0.5), WOOD_L, rot=(s * math.radians(44), 0, 0), bevel=0.02))
        for t in (-1, 1):
            for z in (0.08, 0.92):
                out += [rivet((t * 0.42, s * 0.5, z), IRON, sign=s), rivet((s * 0.5, t * 0.42, z), IRON, axis='x', sign=s)]
    # nắp: ba tấm ván và một nẹp chéo
    out += [box((0.7, 0.22, 0.07), (0, y, 0.93), WOOD_L, bevel=0.02) for y in (-0.235, 0, 0.235)]
    out.append(box((0.92, 0.12, 0.05), (0, 0, 0.975), WOOD_D, rot=(0, 0, math.radians(45)), bevel=0.015))
    return out


def barrel():
    prof = [(0.43, 0), (0.54, 0.3), (0.565, 0.62), (0.53, 0.95), (0.43, 1.2)]
    stave = [RED, 0xb8332a]
    out = [named('keg', lathe(prof, 16, lambda i, c: stave[int((math.atan2(c.y, c.x) / math.tau + 1) * 16) % 2], bottom=True, top=False, angle=30)),
           lathe([(0.39, 1.14), (0.39, 1.15)], 16, 0x8c2a26)]
    out.append(torus(0.415, 0.042, (0, 0, 1.19), IRON, n=16))
    for z, r in ((0.16, 0.5), (0.4, 0.55), (0.98, 0.535)):
        out.append(lathe([(r - 0.02, z - 0.055), (r + 0.028, z - 0.04), (r + 0.028, z + 0.04), (r - 0.02, z + 0.055)], 16, DARK, top=False, angle=30))
    out += [lathe([(0.09, 1.14), (0.07, 1.22)], 8, IRON),
            tube([(0, 0, 1.2), (0.03, 0, 1.36), (0.1, 0, 1.46), (0.2, 0, 1.5)], 0.035, 6, 0xf0ddaa)]
    return out


def flame(y):
    """Dấu ngọn lửa phẳng hai mặt thùng."""
    pts = [(0, -0.19), (0.12, -0.14), (0.17, -0.02), (0.12, 0.09), (0.11, 0.0), (0.05, 0.08), (0.04, 0.22), (-0.06, 0.1), (-0.08, 0.01), (-0.13, 0.08), (-0.17, -0.04), (-0.12, -0.14)]
    return prism(pts, 0.08, WHITE, at=(0, y, 0.69), shade=FLAT)


def spark():
    out = [ball(0.055, (0, 0, 0), WHITE, n=8, m=4, shade=FLAT)]
    for i in range(6):
        a = math.tau * i / 6
        r = 0.15 if i % 2 else 0.11
        out.append(mesh([(0.035 * math.cos(a + 1.57), 0, 0.035 * math.sin(a + 1.57)), (-0.035 * math.cos(a + 1.57), 0, -0.035 * math.sin(a + 1.57)),
                         (0, -0.035, 0), (0, 0.035, 0), (r * math.cos(a), 0, r * math.sin(a))], [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4)], WHITE, shade=FLAT))
    return out


def oil():
    clay, dark = 0xb0663e, 0x8a4a30
    prof = [(0.3, 0), (0.46, 0.18), (0.51, 0.42), (0.43, 0.7), (0.2, 0.9), (0.19, 0.99), (0.28, 1.04), (0.28, 1.09), (0.18, 1.1)]
    out = [named('pot', lathe(prof, 18, clay, bottom=True, angle=50)),
           named('cork', lathe([(0.15, 1.08), (0.18, 1.2), (0.15, 1.23)], 10, 0xe0b878, angle=40)),
           torus(0.505, 0.045, (0, 0, 0.46), dark, n=18), torus(0.215, 0.035, (0, 0, 0.93), GOLD, n=14)]
    # dầu trào qua miệng, chảy thành mảng loang dọc bụng rồi đọng dưới chân
    spill = 0x1c1620
    out.append(lathe([(0.29, 1.085), (0.24, 1.115), (0.17, 1.12)], 14, spill, top=False, angle=60))
    line = [(0.285, 1.09), (0.22, 0.98), (0.22, 0.9), (0.34, 0.8), (0.45, 0.68), (0.5, 0.55), (0.52, 0.43), (0.5, 0.3), (0.45, 0.17), (0.36, 0.05)]
    wide = [0.62, 0.5, 0.42, 0.24, 0.2, 0.17, 0.2, 0.14, 0.14, 0.26]
    v = []
    for (r, z), w in zip(line, wide):
        for i in range(5):
            a = -1.3 + w * (i / 2 - 1)
            rr = r + (0.045 if i == 2 else 0.012)
            v.append((rr * math.cos(a), rr * math.sin(a), z))
    f = [(j * 5 + i + 5, j * 5 + i + 6, j * 5 + i + 1, j * 5 + i) for j in range(len(line) - 1) for i in range(4)]
    out.append(mesh(v, f, spill, angle=60, shade=FLAT))
    out.append(ball(0.26, (0.2, -0.46, 0.015), spill, s=(1.25, 0.85, 0.12), n=12, m=4))
    return out


def build():
    return {'crate': crate(), 'barrel': barrel(), 'barrel_mark': [flame(-0.565), flame(0.565)], 'spark': spark(), 'oil': oil()}
