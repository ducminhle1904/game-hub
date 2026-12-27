"""Lõi lò: thân lục giác trắng vạch cam trong khung thép, hai tay nắm ±X, lõi sáng nhìn qua ba khe. Gốc ở TÂM khối."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[2] / 'dungeon' / 'models'))
from _lib import box, lathe, mesh, tube
from _kit import named

WHITE, ORANGE, STEEL, DARK = 0xece8e1, 0xf08a2e, 0x70757f, 0x383b44
A, T = 0.40, 0.07            # khoảng cách tâm -> mặt, bề dày vỏ
H = 0.40                     # nửa cao phần vỏ
K = math.tan(math.pi / 6)
SLITS = (270, 30, 150)       # ba mặt có khe, một mặt quay ra trước (-Y)
ON = {'cap_lo': [], 'cap_hi': [], **{f'post{i}': ['cap_lo', 'cap_hi'] for i in range(6)}}


def plate(deg, u0, u1, z0, z1, color, out=0.0):
    """Mảnh vỏ trên mặt hướng `deg`: u dọc theo mặt (-1..1 là hết cạnh), thành hình thang để sáu mặt khít góc."""
    a = math.radians(deg)
    n, s = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    v = [(n[0] * r + s[0] * u * r * K, n[1] * r + s[1] * u * r * K, z)
         for z in (z0, z1) for r, u in ((A - T, u0), (A + out, u0), (A + out, u1), (A - T, u1))]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return mesh(v, f, color, bevel=0.012, shade=(0.88, 1.08))


def build():
    body, shell = [], 0
    for deg in range(30, 390, 60):
        deg %= 360
        if deg in SLITS:
            body += [plate(deg, -1, -0.3, -H, H, WHITE), plate(deg, 0.3, 1, -H, H, WHITE),
                     plate(deg, -0.3, 0.3, -H, -0.2, WHITE), plate(deg, -0.3, 0.3, 0.2, H, WHITE)]
    for deg in (90, 210, 330):
        body.append(plate(deg, -1, 1, -H, H, WHITE))
    for z0, z1 in ((-0.29, -0.22), (0.27, 0.34)):
        r = (A + 0.012) / math.cos(math.pi / 6)
        body.append(lathe([(r, z0), (r, z1)], 6, ORANGE, bottom=True, angle=30))
    cap = [(0.47, -0.49), (0.52, -0.46), (0.52, -0.415), (0.47, -0.39)]
    body.append(named('cap_lo', lathe(cap, 6, STEEL, bottom=True)))
    body.append(lathe([(0.24, -0.5), (0.27, -0.485)], 12, DARK, bottom=True, top=False))
    body.append(named('cap_hi', lathe([(r, -z) for r, z in reversed(cap)], 6, STEEL, bottom=True)))
    body.append(lathe([(0.27, 0.485), (0.24, 0.5)], 12, DARK))
    for i in range(6):
        a = math.radians(60 * i)  # ở sáu góc, hai cột ±X đỡ tay nắm
        body.append(named(f'post{i}', box((0.06, 0.075, 0.82), (0.475 * math.cos(a), 0.475 * math.sin(a), 0), STEEL, rot=(0, 0, a), bevel=0.012)))
    for s in (-1, 1):
        body.append(tube([(s * 0.39, -0.17, 0.25), (s * 0.515, -0.14, 0.25), (s * 0.515, 0.14, 0.25), (s * 0.39, 0.17, 0.25)], 0.036, 8, DARK))
        for y in (-0.17, 0.17):
            body.append(box((0.1, 0.09, 0.11), (s * 0.39, y, 0.25), STEEL))
    glow = lathe([(0.2, -0.33), (0.29, -0.22), (0.29, 0.22), (0.2, 0.33)], 12, 0xffffff, bottom=True, shade=(1, 1))
    return {'core': body, 'coreGlow': [glow]}
