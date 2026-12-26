"""Lửa trại nghỉ (gốc tâm đáy), than và lưỡi lửa tự sáng, trái tim hồi máu (gốc tâm)."""
import random
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _dovat import *


def camp():
    rnd = random.Random(5)
    out = []
    for i in range(10):
        a = math.tau * i / 10
        out.append(ball(0.23 + rnd.random() * 0.05, (0.85 * math.sin(a), 0.85 * math.cos(a), 0.12), STONE_L if i % 2 else STONE, s=(1, 1, 0.75), n=7, m=5, angle=40))
    out.append(lathe([(0.66, 0), (0.6, 0.05)], 12, 0x332a40))
    for i in range(5):
        a = math.tau * (i + 0.5) / 5
        c, s = math.cos(a), math.sin(a)
        out.append(tube([(0.62 * c, 0.62 * s, 0.12), (0.12 * c, 0.12 * s, 0.34)], 0.11, 8, WOOD, angle=50))
        out.append(ball(0.095, (0.63 * c, 0.63 * s, 0.117), 0xe0b070, n=8, m=4))
    # ấm nước kê trên đá ở mép, chừa giữa cho ngọn lửa
    k = (0.6, -0.42)
    out += [lathe([(0.2, 0.2), (0.3, 0.3), (0.31, 0.45), (0.22, 0.58), (0.12, 0.62)], 12, 0x5f8fa0, at=(*k, 0), bottom=True, angle=50),
            ball(0.06, (*k, 0.66), BRONZE, n=8, m=4),
            tube([(k[0] - 0.24, k[1], 0.5), (k[0] - 0.14, k[1], 0.76), (k[0] + 0.14, k[1], 0.76), (k[0] + 0.24, k[1], 0.5)], 0.028, 5, DARK),
            tube([(k[0] + 0.26, k[1], 0.34), (k[0] + 0.42, k[1], 0.46), (k[0] + 0.48, k[1], 0.6)], 0.055, 6, 0x5f8fa0)]
    return out


def embers():
    rnd = random.Random(9)
    out = [ball(0.08, (rnd.uniform(-0.38, 0.38), rnd.uniform(-0.38, 0.38), 0.09), WHITE, n=6, m=4, shade=FLAT) for _ in range(8)]
    for x, y, r, h in ((0, 0, 0.17, 0.62), (-0.24, -0.1, 0.09, 0.4), (0.23, 0.08, 0.1, 0.44), (0.02, -0.26, 0.08, 0.3), (-0.05, 0.25, 0.08, 0.34)):
        out.append(lathe([(r * 0.5, 0.1), (r, 0.1 + h * 0.25), (r * 0.6, 0.1 + h * 0.62), (0.005, 0.1 + h)], 6, WHITE, at=(x, y, 0), shade=FLAT, angle=25))
    return out


def heart():
    n, pts = 24, []
    for i in range(n):
        t = math.tau * i / n
        pts.append((0.34 * math.sin(t) ** 3, 0.34 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16 + 0.04))
    # các lát thu dần về hai mặt cho phồng
    cuts = [(-0.17, 0.35), (-0.14, 0.7), (-0.08, 0.93), (0, 1), (0.08, 0.93), (0.14, 0.7), (0.17, 0.35)]
    v = [(x * k, y, z * k) for y, k in cuts for x, z in pts]
    f = [tuple(range(n))[::1], tuple(reversed(range((len(cuts) - 1) * n, len(cuts) * n)))]
    for j in range(len(cuts) - 1):
        a, b = j * n, (j + 1) * n
        f += [(a + i, b + i, b + (i + 1) % n, a + (i + 1) % n) for i in range(n)]
    f = [tuple(reversed(face)) for face in f]
    return [mesh(v, f, WHITE, angle=70, shade=FLAT)]


def build():
    return {'camp': camp(), 'camp_ember': embers(), 'heart': heart()}
