"""Chuột, dơi, mạng nhện.

rat_body: gốc ở đất giữa thân, đầu về trước; đuôi gắn ở (game) y 0.13, z -0.24. rat_tail: gốc ở mông, chạy ra sau.
bat_body: gốc ở tâm. bat_wing: cánh phải (+X), gốc ở vai; gắn ở x ±0.1, y 0.03 (cánh trái lật gương).
web_corner: gốc ở đỉnh góc tường, hai cạnh chạy theo +X và +Z, rủ xuống. web_wall: gốc ở giữa mép trên, mặt nhìn +Z, rủ xuống.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _dovat import *

FUR, FUR_L, PINK, EYE = 0xa89a9c, 0xd2c6c2, 0xf09a9a, 0x1d1626
BAT, BAT_D, WING = 0x6a4a86, 0x43305c, 0x85589c
SILK = 0xdedbea


def rat():
    out = [ball(0.17, (0, 0.04, 0.17), FUR, s=(1, 1.4, 0.95), n=10, m=6),
           ball(0.115, (0, -0.2, 0.18), FUR, s=(1, 1.15, 0.95), n=8, m=5),
           ball(0.04, (0, -0.33, 0.16), PINK, n=5, m=3)]
    for s in (-1, 1):
        out += [ball(0.07, (s * 0.09, -0.16, 0.29), FUR, s=(1, 0.4, 1), n=8, m=4),
                ball(0.043, (s * 0.09, -0.185, 0.29), PINK, s=(1, 0.3, 1), n=6, m=4),
                ball(0.026, (s * 0.062, -0.29, 0.22), EYE, n=5, m=3),
                box((0.07, 0.11, 0.05), (s * 0.1, -0.12, 0.025), PINK),
                box((0.08, 0.13, 0.05), (s * 0.12, 0.14, 0.025), PINK)]
    return out


def tail():
    pts = [(0, 0, 0), (0.0, 0.1, -0.04), (0.04, 0.2, -0.08), (0.02, 0.3, -0.09), (-0.05, 0.37, -0.085)]
    return [tube(pts, 0.026, 5, PINK)]


def bat():
    out = [ball(0.14, (0, 0, 0), BAT, s=(0.9, 0.85, 1.15), n=10, m=6),
           ball(0.1, (0, -0.1, -0.02), 0x9a78b0, s=(0.9, 0.5, 1), n=8, m=4)]
    for s in (-1, 1):
        out += [lathe([(0.052, 0), (0.035, 0.08), (0.002, 0.15)], 6, BAT_D, at=(s * 0.075, -0.01, 0.11), top=False),
                ball(0.033, (s * 0.048, -0.118, 0.055), 0xffd04a, n=6, m=4),
                box((0.02, 0.02, 0.035), (s * 0.028, -0.135, -0.025), WHITE)]
    return out


def wing():
    # màng cánh mép dưới lượn sóng, dày 0,02; xương cánh là ống
    top = [(0, 0.05), (0.18, 0.17), (0.34, 0.19), (0.56, 0.08)]
    pts = [(0, -0.08), (0.11, -0.05), (0.2, -0.13), (0.3, -0.06), (0.4, -0.11), (0.45, -0.01)] + top[::-1]
    return [prism(pts, 0.02, WING), tube([(x, 0, z) for x, z in top], 0.018, 5, BAT_D)]


def strand(a, b, r=0.009):
    return tube([a, b], r, 3, SILK, shade=(1, 1.1))


def spider(at):
    x, y, z = at
    out = [ball(0.075, (x, y, z), 0x2e2440, s=(1, 0.8, 1.1), n=8, m=5), ball(0.045, (x, y - 0.02, z - 0.095), 0x2e2440, n=8, m=4)]
    for s in (-1, 1):
        out.append(ball(0.014, (x + s * 0.018, y - 0.06, z - 0.095), 0xff5040, n=5, m=3))
        for dz, ez in ((0.07, 0.13), (0.01, 0.04), (-0.05, -0.07), (-0.09, -0.17)):
            out.append(tube([(x + s * 0.04, y, z + dz * 0.5), (x + s * 0.12, y - 0.02, z + ez + 0.03), (x + s * 0.17, y, z + ez - 0.05)], 0.01, 3, 0x2e2440))
    return out


def web(spokes, hub, rings, sag):
    """Nan từ tâm ra các điểm neo, vòng nối giữa hai nan kề, chùng vào tâm."""
    out = [strand(hub, p, 0.013) for p in spokes]
    for k in rings:
        q = [tuple(h + (p[i] - h) * k for i, h in enumerate(hub)) for p in spokes]
        for a, b in zip(q, q[1:]):
            mid = tuple((a[i] + b[i]) / 2 * (1 - sag) + hub[i] * sag for i in range(3))
            out.append(tube([a, mid, b], 0.008, 3, SILK, shade=(1, 1.1)))
    return out


def build():
    # góc: tường thứ nhất chạy theo +X (y = 0), tường thứ hai theo +Z của game (-Y)
    L = 1.7
    anchors = [(L, -0.02, -0.04), (1.0, -0.03, -0.75), (0.45, -0.1, -1.35), (0.1, -0.1, -1.6), (0.1, -0.45, -1.35), (0.03, -1.0, -0.75), (0.02, -L, -0.04)]
    corner = web(anchors, (0.42, -0.42, -0.42), (0.3, 0.55, 0.78, 1.0), 0.12) + [strand(anchors[0], anchors[-1], 0.013)]
    # nhện treo dưới tâm mạng
    corner += spider((0.42, -0.42, -0.95)) + [strand((0.42, -0.42, -0.42), (0.42, -0.42, -0.9))]
    wall = [(-1.0, -0.03, -0.02), (-0.85, -0.03, -0.6), (-0.35, -0.03, -1.2), (0.3, -0.03, -1.3), (0.8, -0.03, -0.75), (1.0, -0.03, -0.02)]
    flat = web(wall, (0.02, -0.05, -0.42), (0.28, 0.52, 0.76, 1.0), 0.14) + [strand(wall[0], wall[-1], 0.013)]
    flat += spider((0.16, -0.075, -0.86))
    return {'rat_body': rat(), 'rat_tail': tail(), 'bat_body': bat(), 'bat_wing': wing(), 'web_corner': corner, 'web_wall': flat}
