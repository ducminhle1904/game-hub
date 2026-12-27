"""Quái bay: thân tròn hồng tím, hai cánh màng lớn, bụng nhựa phát sáng, hai mắt to. Gốc ở đáy bụng; bộ dựng tự tách khớp."""
from _p import *

PINK, PURPLE, DEEP, BLACK = 0xe768c8, 0xb45be8, 0x6a2f9c, 0x140e1e


def wing(s):
    # viền trước là xương dày, mép sau lượn ba múi
    edge = [(0.2, 0.62), (0.5, 0.86), (0.85, 0.96), (1.25, 0.9)]
    back = [(1.02, 0.68), (1.0, 0.44), (0.72, 0.52), (0.6, 0.3), (0.42, 0.45), (0.2, 0.42)]
    pts = edge + back
    n = len(pts)
    v = [(s * x, y, z) for y in (0.035, 0.065) for x, z in pts]
    f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    out = [mesh(v, f, PURPLE, angle=30, shade=(0.9, 1.15))]
    out.append(tube([(s * x, 0.05, z) for x, z in edge], 0.04, 5, DEEP))
    out += [tube([(s * 0.5, 0.05, 0.86), (s * x, 0.05, z)], 0.018, 3, DEEP) for x, z in ((1.0, 0.44), (0.6, 0.3))]
    return out


def build():
    body = [ball(0.28, (0, 0, 0.6), PINK, n=12, m=7, s=(1, 0.95, 0.95))]
    for s in (-1, 1):
        body.append(ball(0.115, (s * 0.13, -0.22, 0.66), WHITE, n=10, m=6, shade=(1, 1.05)))
        body.append(ball(0.055, (s * 0.12, -0.32, 0.65), BLACK, n=8, m=4, s=(1, 0.6, 1.2)))
        body.append(ball(0.018, (s * 0.1, -0.36, 0.69), WHITE, n=5, m=3))
        body.append(spike((s * 0.13, 0.0, 0.82), (s * 0.5, 0, 1), 0.07, 0.2, DEEP))
    body.append(cyl(0.13, 0.12, DEEP, (0, 0.04, 0.28), n=8))
    belly = [put(lathe([(0.04, 0.0), (0.15, 0.04), (0.2, 0.14), (0.17, 0.26), (0.1, 0.34)], 10, WHITE, bottom=True, angle=60, shade=(1, 1)), (0, 0.05, 0))]
    return {'flyBody': body, 'flyBelly': belly, 'flyWingL': wing(1), 'flyWingR': wing(-1)}
