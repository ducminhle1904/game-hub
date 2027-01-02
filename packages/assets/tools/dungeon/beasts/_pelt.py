"""Tấm da của con cọp ở beasts/tiger.py, cùng bảng màu và cùng kiểu vằn, dựng ở ba dáng: căng trên giá (fair/deco.py), người áo trắng khoác (den/gear.py), Hồ Tinh khoác (fox.py).
Toạ độ viết theo game: x trái, y lên, z tới trước. Mọi object làm bằng _beast.solid nên ghép được vào cả lưới có xương lẫn đồ tĩnh.
"""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _beast import Tube, V, blob, mirror, spike, spline, stripe, striped
from mathutils import Matrix
from tiger import FUR, INK, NOSE, PALE, PINK, TOOTH

LEATHER = 0xc9a284
# tấm da trải phẳng: nửa bề rộng ở từng mức dọc sống lưng, 1 = gáy, 0 = mông
WIDTH = [(0.0, 0.26), (0.08, 0.50), (0.25, 0.60), (0.50, 0.58), (0.75, 0.62), (0.90, 0.50), (1.0, 0.34)]
# vằn: (chỗ, bề rộng, góc loe xuống bụng), so theo chiều dài thân như con cọp
STRIPES = [(0.07, 0.050, 1.1), (0.19, 0.055, 1.35), (0.31, 0.050, 1.2), (0.43, 0.060, 1.4), (0.55, 0.050, 1.2), (0.67, 0.060, 1.4), (0.79, 0.050, 1.25), (0.91, 0.055, 1.1)]


class Sheet:
    """Mặt da dày `thick` để dùng với `striped`: góc 0 là sống lưng, ±90 độ là hai mép, nửa còn lại là mặt trong.
    place(k, q) -> (điểm, hướng ra ngoài): k dọc thân 0..1, q ngang thân tính bằng nửa bề rộng thật (có dấu)."""
    def __init__(self, place, length, thick=0.05):
        self.place, self.length, self.thick = place, length, thick

    def at(self, s, a, grow=0.0):
        k, a = min(1, max(0, s / self.length)), (a + math.pi) % (2 * math.pi) - math.pi
        t = next((i + (k - p[0]) / (q[0] - p[0]) for i, (p, q) in enumerate(zip(WIDTH, WIDTH[1:])) if k <= q[0]), len(WIDTH) - 1)
        c, side = abs(a), 1 if a >= 0 else -1
        q = min(c, math.pi - c) / (math.pi / 2)
        p, out = self.place(k, side * q * spline(WIDTH, min(t, len(WIDTH) - 1.001))[1])
        return p + out * (self.thick * (1 - q ** 4) if c < math.pi / 2 else 0)


def hide(place, length, bones, n=8, back=True, thick=0.05):
    """Thân tấm da. back: có mặt trong hay không (căng trên giá thì không ai thấy)."""
    s = [stripe(k * length, w * length, span=f, lean=(0.5 - k) * 0.05) for k, w, f in STRIPES]
    wrap = lambda a: abs((a + math.pi) % (2 * math.pi) - math.pi)
    return striped('pelt', Sheet(place, length, thick), n, FUR, s, INK, bones, belly=lambda a, _: LEATHER if wrap(a) > math.pi / 2 else PALE if wrap(a) > 1.18 else None,
                   ends=(back, back), keep=None if back else lambda a: wrap(a) < math.pi / 2)


def flap(name, path, widths, bones, ref, rings=(), n=6, thick=0.035, paw=True, back=True):
    """Chân hay đuôi của tấm da: dải dẹt có vằn vòng, chót là bàn chân màu nhạt (đuôi thì chót đen). back: như `hide`."""
    t = Tube([(*p, w, thick) for p, w in zip(path, widths)], ref=ref)
    L = t.length
    s = [stripe(L * k, w, span=6) for k, w in rings]
    if not paw:
        s.append(lambda a: (L, L * 0.14))
    return striped(name, t, n, FUR, s, INK, bones, belly=(lambda a, x: PALE if x > L * 0.72 else None) if paw else None, extra=(L * 0.5,) if not rings else (), ends=(back, back), keep=None if back else lambda a: abs((a + math.pi) % (2 * math.pi) - math.pi) < 1.75)


def mask(at, k, bones, tilt=0.0, n=10):
    """Đầu cọp rỗng: mắt nhắm, hàm trên có nanh, không hàm dưới. at: tâm sọ; k: cỡ; tilt: ngửa mũi lên (độ)."""
    out = [striped('mask', Tube([(0, 0.02, -0.42, 0.20, 0.17, 0.14), (0, 0.04, -0.26, 0.42, 0.32, 0.18), (0, 0.05, 0.0, 0.47, 0.36, 0.20), (0, 0.02, 0.24, 0.40, 0.28, 0.18), (0, -0.04, 0.40, 0.26, 0.17, 0.13)]), n, FUR,
                   [stripe(0.17, 0.085, span=1.5), stripe(0.34, 0.08, span=1.1), stripe(0.51, 0.08, span=0.9), stripe(0.66, 0.06, span=0.6)], INK, bones, belly=lambda a, s: PALE if abs(a) > 1.3 else None),
           striped('masksnout', Tube([(0, -0.09, 0.30, 0.24, 0.14, 0.07), (0, -0.10, 0.50, 0.235, 0.14, 0.07), (0, -0.11, 0.63, 0.14, 0.085, 0.05)]), 8, PALE, [], INK, bones),
           blob('masknose', (0, -0.015, 0.625), (0.075, 0.05, 0.045), NOSE, bones, n=5, rings=3)]
    left = [spike('maskfangL', ((0.11, -0.13, 0.56), (0.11, -0.22, 0.57), (0.105, -0.33, 0.555)), (0.04, 0.032, 0), TOOTH, bones, n=4, ref=(0, 0, 1))]
    tilt_ = Matrix.Rotation(math.radians(-22), 3, 'Z')
    for name, d, size, color in (('maskearL', 0.0, (0.155, 0.16, 0.06), INK), ('innerL', 0.04, (0.10, 0.105, 0.04), PINK), ('spotL', -0.04, (0.07, 0.06, 0.035), PALE)):
        left.append(blob(name, (0.33, 0.37, -0.10 + d), size, color, bones, n=7 if color == INK else 5, rings=4 if color == INK else 3, rot=tilt_))
    # mắt nhắm: một nét đen xếch
    left.append(spike('maskeyeL', ((0.13, 0.115, 0.385), (0.235, 0.165, 0.335), (0.345, 0.205, 0.225)), ((0.03, 0.035), (0.032, 0.035), 0), INK, bones, n=4))
    for i, (a, b) in enumerate((((0.36, 0.02, 0.14), (0.60, -0.02, -0.08)), ((0.33, -0.09, 0.16), (0.52, -0.22, -0.02)))):
        a, b = V(a), V(b)
        left.append(spike(f'maskruff{i}L', (a, a.lerp(b, 0.5) + V((0.03, 0, 0)), b), ((0.05, 0.11), (0.045, 0.09), 0), PALE, bones, n=4))
    out += left + [mirror(o, o.name[:-1] + 'R') for o in left]
    turn, c = Matrix.Rotation(math.radians(-tilt), 3, 'X'), V(at)
    for o in out:
        for v in o.data.vertices:  # lưới đã ở trục Blender
            p = c + turn @ V((v.co.x, v.co.z, -v.co.y)) * k
            v.co = (p.x, -p.z, p.y)
    return out


def racked():
    """Căng thẳng đứng trên giá, mặt lông quay ra +z, đầu ở trên cùng; gốc ở giữa thân."""
    Z = (0, 0, 1)
    out = [hide(lambda k, q: (V((-q, -1.02 + 2.04 * k, 0)), V((0, 0, 1))), 2.04, 'x', back=False)]
    for o in (flap('peltarmL', ((0.42, 0.66, 0.0), (0.84, 0.70, 0.0), (1.22, 0.58, 0.0)), (0.19, 0.14, 0.16), 'x', Z, ((0.34, 0.07), (0.58, 0.06)), back=False), flap('peltlegL', ((0.38, -0.74, 0.0), (0.66, -1.02, 0.0), (0.92, -1.30, 0.0)), (0.21, 0.15, 0.17), 'x', Z, ((0.36, 0.07), (0.60, 0.06)), back=False)):
        out += [o, mirror(o, o.name[:-1] + 'R')]
    out.append(flap('pelttail', ((0, -0.96, 0.0), (0.05, -1.24, 0.02), (-0.07, -1.52, 0.0)), (0.075, 0.065, 0.055), 'x', Z, ((0.30, 0.08), (0.55, 0.08)), n=5, thick=0.05, paw=False, back=False))
    return out + mask((0, 1.10, 0.10), 0.96, 'x', 4, n=8)


def worn():
    """Người áo trắng khoác: trả (mũ trùm theo xương `head`, áo choàng theo xương `chest` của foe_bones), gốc ở chính xương đó.
    Áo choàng loe ra sau, ngoài dải khăn `trail` của singer_scarf; gáy là chỗ cao nhất, game xoay quanh đó lúc nó phủ xuống."""
    def place(k, q):
        a, r = q * 1.95, 0.66 + 0.36 * (1 - k) ** 1.3
        d = V((math.sin(a), 0, -math.cos(a)))
        return V((0, -0.84 + 1.52 * k - 0.10 * abs(q), 0)) + d * r, (d + V((0, 0.3, 0))).normalized()
    cape = [hide(place, 1.5, 'x', n=12, thick=0.04)]
    o = flap('peltarmL', ((0.50, 0.50, -0.34), (0.52, 0.42, 0.12), (0.36, 0.22, 0.45), (0.24, -0.12, 0.55)), (0.20, 0.16, 0.14, 0.16), 'x', (0.6, 0.5, 0.6), ((0.30, 0.06), (0.52, 0.055)))
    cape += [o, mirror(o, 'peltarmR')]
    o = flap('peltlegL', ((0.56, -0.66, -0.66), (0.80, -0.80, -0.78), (1.0, -0.90, -0.96)), (0.15, 0.11, 0.13), 'x', (0.2, 1, 0), ((0.36, 0.06),))
    cape += [o, mirror(o, 'peltlegR'), flap('pelttail', ((0, -0.78, -0.92), (0.06, -0.89, -1.22), (-0.10, -0.91, -1.62)), (0.065, 0.06, 0.05), 'x', (0, 1, 0), ((0.28, 0.08), (0.55, 0.08)), n=6, thick=0.045, paw=False)]
    return mask((0, 0.63, -0.05), 1.42, 'x', 10), cape
