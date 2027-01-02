"""Ba mặt nạ giấy bồi, dùng cho cả giá treo lẫn Kẻ Đeo Mặt Nạ. Mặt nhìn ra -Y, tâm ở gốc, rộng khoảng 1 m, lưng phẳng nằm ở y = 0,05."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c4 import *

PINK = 0xf09ab0


def shell(w, h, d, color, n=8, m=5, chin=1.0):
    """Nửa khối cầu lồi ra trước, lưng bịt phẳng màu gỗ. chin < 1: cằm thon."""
    def f(u, v):
        a, e = math.pi * (u - 0.5), math.pi * (v - 0.5)
        k = (chin + (1 - chin) * v) * math.cos(e)
        return (w * math.sin(a) * k, 0.05 - d * math.cos(a) * math.cos(e), h * math.sin(e))
    rim = [f(0, j / m) for j in range(m)] + [f(1, j / m) for j in range(m, 0, -1)]
    return [grid(n, m, f, color, angle=60, shade=(0.88, 1.08)), mesh(rim, [tuple(range(len(rim)))], WOOD)]


def both(make):
    return make(1) + make(-1)


def flip(s, pts):
    return [(s * x, z) for x, z in (pts if s > 0 else reversed(pts))]


def fox(body=0xf8f2ea, ear=1.0):
    """Cáo trắng: mõm nhọn, tai to, mắt xếch viền đỏ. ear: tai cao bao nhiêu phần."""
    out = shell(0.5, 0.46, 0.3, body, chin=0.62)
    out.append(mesh([(0, -0.66, -0.16), (0.2, -0.16, -0.1), (-0.2, -0.16, -0.1), (0.13, -0.2, 0.2), (-0.13, -0.2, 0.2), (0, -0.2, -0.34)], [(0, 1, 3), (0, 3, 4), (0, 4, 2), (0, 5, 1), (0, 2, 5)], body, angle=15))
    out.append(ball(0.07, (0, -0.64, -0.14), INK, s=(1.2, 1, 0.9), n=5, m=3))
    out += both(lambda s: [prism(flip(s, [(0.06, 0.3), (0.5, 0.1), (0.5 + 0.06 * ear, 0.3 + 0.56 * ear)]), 0.12, body, at=(0, -0.02, 0)), prism(flip(s, [(0.2, 0.34), (0.44, 0.24), (0.44 + 0.06 * ear, 0.34 + 0.34 * ear)]), 0.04, RED, at=(0, -0.085, 0)),
                           prism(flip(s, [(0.1, 0.0), (0.2, -0.04), (0.42, 0.14), (0.24, 0.12)]), 0.05, RED, at=(0, -0.235, 0.03), rot=(0, 0, s * 0.5)), prism(flip(s, [(0.15, 0.01), (0.22, 0.0), (0.34, 0.09), (0.22, 0.08)]), 0.05, INK, at=(0, -0.262, 0.03), rot=(0, 0, s * 0.5))])
    out += both(lambda s: [limb([(s * 0.2, -0.19, -0.13), (s * 0.36, -0.07, -0.09)], [0.035, 0], 3, RED), limb([(s * 0.15, -0.185, -0.21), (s * 0.29, -0.08, -0.19)], [0.035, 0], 3, RED)])
    out.append(prism([(0, 0.2), (0.06, 0.3), (0, 0.42), (-0.06, 0.3)], 0.05, GOLD, at=(0, -0.2, 0)))
    return out


def ogre(body=0xc83a30):
    """Mặt quỷ đỏ: sừng, mày đen rậm, mắt lồi vàng, nanh."""
    out = shell(0.52, 0.5, 0.32, body)
    out += both(lambda s: [limb([(s * 0.3, -0.06, 0.36), (s * 0.46, -0.1, 0.56), (s * 0.4, -0.14, 0.82)], [0.12, 0.09, 0], 4, GOLD), ball(0.12, (s * 0.2, -0.24, 0.08), GOLD, n=6, m=4), box((0.09, 0.05, 0.1), (s * 0.19, -0.33, 0.07), INK, rot=(0, 0.78, 0)),
                           limb([(s * 0.05, -0.3, 0.14), (s * 0.24, -0.3, 0.27), (s * 0.44, -0.14, 0.24)], [0.05, 0.075, 0.02], 4, INK), limb([(s * 0.17, -0.24, -0.27), (s * 0.19, -0.31, -0.16), (s * 0.2, -0.31, -0.03)], [0.055, 0.05, 0], 3, CREAM)])
    out += [ball(0.11, (0, -0.32, -0.06), 0xe8584a, s=(1.3, 1, 0.8), n=5, m=3), prism([(-0.26, -0.18), (-0.16, -0.33), (0.16, -0.33), (0.26, -0.18), (0, -0.24)], 0.06, INK, at=(0, -0.24, 0))]
    return out


def jolly(body=0xf7d9b8):
    """Mặt hề hội: mặt tròn, má hồng, mắt cười, miệng cười toe, khăn trắng chấm lam vặn quanh trán."""
    out = shell(0.54, 0.5, 0.34, body)
    out += both(lambda s: [ball(0.14, (s * 0.3, -0.17, -0.08), PINK, s=(1, 0.8, 0.9), n=6, m=3), ball(0.12, (s * 0.53, 0.0, 0.02), body, s=(0.7, 0.6, 1.5), n=5, m=3),
                           stroke(flip(s, [(0.09, 0.08), (0.2, 0.17), (0.33, 0.07)]), 0.06, INK, at=(0, -0.275, 0), depth=0.08), ball(0.055, (s * 0.2, -0.235, 0.25), INK, s=(1.3, 0.6, 0.8), n=5, m=3)])
    out += [ball(0.1, (0, -0.33, 0.0), 0xfbe6cc, s=(1.2, 1, 0.9), n=5, m=3), prism([(-0.3, -0.13), (-0.19, -0.33), (0, -0.39), (0.19, -0.33), (0.3, -0.13), (0, -0.2)], 0.12, 0x8a1f30, at=(0, -0.225, 0)), prism([(-0.22, -0.17), (-0.16, -0.24), (0.16, -0.24), (0.22, -0.17), (0, -0.215)], 0.06, WHITE, at=(0, -0.29, 0))]
    band = [(-0.5, 0.0, 0.24), (-0.36, -0.2, 0.36), (0.0, -0.27, 0.41), (0.36, -0.2, 0.36), (0.5, 0.0, 0.24)]
    out += [limb(band, [0.07, 0.085, 0.09, 0.085, 0.07], 5, lambda i, p: NAVY_L if i % 5 == i // 5 % 5 else WHITE, angle=60), ball(0.1, (0.2, -0.28, 0.44), WHITE, n=5, m=3)]
    out += [sheet([(0.2, -0.3, 0.46), (0.3, -0.3, 0.68), (0.4, -0.27, 0.6)], WHITE), sheet([(0.2, -0.3, 0.46), (0.42, -0.3, 0.5), (0.4, -0.27, 0.36)], NAVY_L)]
    return out


KINDS = {'fox': fox, 'ogre': ogre, 'jolly': jolly}
