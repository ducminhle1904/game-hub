"""Buồm cho shipBig: cùng gốc và tỉ lệ, treo đúng các xà ngang có sẵn của model (đo từ props.glb).
Trục X của Blender trùng X của game, mũi tàu ở -X."""
import math
from _lib import mesh

RED, CREAM = 0xd2402f, 0xf7e6c4
COLS, ROWS = 9, 8
# (x cột buồm, cao xà trên, cao xà dưới, nửa rộng trên, nửa rộng dưới, độ phồng)
SAILS = [(2.82, 7.16, 3.71, 1.6, 1.62, 0.85), (-0.96, 5.54, 3.76, 1.18, 1.19, 0.5)]


def sail(x, top, bottom, w0, w1, belly):
    o = []
    for back in (False, True):
        v = []
        for j in range(ROWS + 1):
            t = j / ROWS
            for i in range(COLS + 1):
                u = i / COLS
                w = (w0 + (w1 - w0) * t) * (1 - 0.07 * math.sin(math.pi * t))
                bulge = belly * math.sin(math.pi * u) ** 0.7 * math.sin(math.pi * (0.06 + 0.9 * t)) ** 0.8
                lift = 0.22 * math.sin(math.pi * u) * t ** 3  # mép dưới võng lên giữa
                v.append((x - 0.14 - bulge + (0.014 if back else 0), (2 * u - 1) * w, top + (bottom - top) * t + lift))
        f = []
        for j in range(ROWS):
            for i in range(COLS):
                a, b = j * (COLS + 1) + i, (j + 1) * (COLS + 1) + i
                q = (a, a + 1, b + 1, b)  # mặt trước quay về -X
                f.append(q[::-1] if back else q)
        o.append(mesh(v, f, lambda k, c: RED if (k % COLS) % 2 == 0 else CREAM, angle=80, shade=(0.88, 1.06)))
    return o


def build():
    return {'shipSails': [o for s in SAILS for o in sail(*s)]}
