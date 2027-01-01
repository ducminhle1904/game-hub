"""Đồ đeo của Đô Vật và Kẻ Đeo Mặt Nạ. Đo theo thân `foe_bones` (bộ xương trần); gốc và trục là của xương ghi ở cột hai, gắn vào là khớp, không dời.

| Node | Xương | Ghi chú |
|---|---|---|
| wrestler_torso | `chest` | thân đất nung to béo, trùm kín lồng ngực và bụng |
| wrestler_cloth | `hips` | khố đỏ quấn dày, vạt trước và nút sau |
| wrestler_head | `head` | đầu trọc búi tó, ria, khăn đỏ; trùm kín sọ |
| wrestler_arm, wrestler_fore | `upperarm.*`, `lowerarm.*` | bắp tay; cẳng tay có băng đỏ. Một hình dùng cho cả hai bên |
| wrestler_leg | `upperleg.*`, `lowerleg.*` | đùi và bắp chân: cùng một hình cho cả bốn chỗ |
| mask_fox, mask_ogre, mask_jolly | `head` | ba mặt nạ giấy bồi, mỗi lúc hiện một |
| masker_hood | `head` | khăn mỏ quạ trùm sọ |
| masker_top | `chest` | thân áo tứ thân nâu tím, yếm đào |
| masker_skirt | `hips` | bốn vạt áo, váy đen, dải lưng xanh thắt trước |
| masker_sleeve | `lowerarm.*` | tay áo loe, dùng cho cả hai bên |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _masks import *

CLAY, CLAY_D, CLAY_L = 0xc97f58, 0x9c5638, 0xe3a27a
PLUM, PLUM_D, YEM, GREEN, GREEN_L = 0x7a3f5e, 0x50283f, 0xf07a92, 0x3f9a6a, 0x86cf8e
ON = {'belly': ['trunk'], 'flap': ['belt'], 'bun': ['pate'], 'band': ['pate'], 'yem': ['coat'], 'sash': ['skirt'], 'panel0': ['sash'], 'panel1': ['sash']}


def wrestler():
    torso = [named('trunk', wrap([(-0.56, 0.3, 0.26, 0.0), (-0.42, 0.45, 0.4, -0.05), (-0.2, 0.5, 0.44, -0.06), (0.04, 0.47, 0.35, -0.02), (0.2, 0.34, 0.24, 0.0), (0.27, 0.16, 0.14, 0.0)], 10, lambda i, p: CLAY_D if p.z < -0.46 else CLAY, angle=70)),
             mesh([(0.16 * math.sin(a), -0.14 * math.cos(a), 0.27) for a in [2 * math.pi * i / 8 for i in range(8)]], [tuple(range(8))], CLAY),
             named('belly', ball(0.33, (0, -0.24, -0.26), CLAY_L, s=(1.1, 0.95, 0.9), n=8, m=5)), box((0.06, 0.04, 0.05), (0, -0.545, -0.28), CLAY_D)]
    for s in (-1, 1):
        torso += [ball(0.19, (s * 0.2, -0.25, 0.03), CLAY_L, s=(1.15, 0.75, 0.75), n=7, m=4), ball(0.19, (s * 0.44, 0.0, 0.1), CLAY, n=6, m=4)]
    cloth = [named('belt', wrap([(-0.02, 0.36, 0.34, -0.03), (0.02, 0.45, 0.41, -0.03), (0.16, 0.46, 0.42, -0.04), (0.21, 0.38, 0.36, -0.04)], 12, lambda i, p: RED if i // 12 == 1 else RED_D, angle=40)), wrap([(-0.2, 0.2, 0.18, 0), (0.0, 0.4, 0.37, -0.03)], 10, RED_D, angle=50),
             named('flap', grid(2, 3, lambda u, v: (0.34 * (u - 0.5) * (1.15 - 0.3 * v), -0.47 - 0.07 * (1 - v) - 0.02 * math.cos(6.28 * u), -0.3 + 0.45 * v), lambda i, p: GOLD if i < 2 else RED, back=RED_D, angle=40)),
             ball(0.1, (0, 0.42, 0.12), RED, s=(1.5, 0.8, 1), n=6, m=4)]
    for s in (-1, 1):
        cloth.append(sheet([(s * 0.02, 0.44, 0.12), (s * 0.3, 0.52, -0.16), (s * 0.14, 0.54, -0.22)], RED_L))
    head = [named('pate', grid(11, 6, lambda u, v: on_skull(-math.pi + 2 * math.pi * u, math.pi * (v - 0.5), 0.035), lambda i, p: CLAY if p.z < 0.84 else CLAY_D, wrap=True, angle=80)), named('bun', ball(0.15, (0, 0.06, 1.1), INK, s=(1, 1, 1.05), n=7, m=4)), lathe([(0.1, 0), (0.1, 0.06)], 7, RED, at=(0, 0.05, 0.98), angle=30),
            named('band', wrap([(0.65, 0.45, 0.46, 0), (0.7, 0.51, 0.52, 0), (0.8, 0.475, 0.485, 0), (0.84, 0.39, 0.4, 0)], 10, RED, angle=50)), ball(0.1, (0, -0.52, 0.42), CLAY_L, s=(1.3, 1, 0.9), n=6, m=3)]
    for s in (-1, 1):
        head += [ball(0.085, on_skull(s * 0.4, 0.1, 0.02), CREAM, s=(1.1, 0.6, 0.9), n=6, m=3), box((0.06, 0.06, 0.07), on_skull(s * 0.36, 0.09, 0.07), INK), limb([on_skull(s * 0.12, 0.2, 0.06), on_skull(s * 0.4, 0.36, 0.06), on_skull(s * 0.72, 0.28, 0.04)], [0.03, 0.05, 0.015], 4, INK),
                 limb([(0, -0.55, 0.34), (s * 0.18, -0.53, 0.3), (s * 0.34, -0.44, 0.36)], [0.035, 0.05, 0], 4, INK), ball(0.1, on_skull(s * 1.5, 0.0, 0.02), CLAY, s=(0.6, 0.8, 1.2), n=5, m=3),
                 sheet([(s * 0.02, 0.46, 0.76), (s * 0.3, 0.62, 0.58), (s * 0.16, 0.64, 0.5)], RED_L)]
    arm = [limb([(0, 0, -0.06), (0, 0, 0.05), (0, 0, 0.16), (0, 0, 0.27)], [0.12, 0.175, 0.17, 0.12], 7, CLAY, angle=70)]
    fore = [limb([(0, 0, -0.02), (0, 0, 0.1), (0, 0, 0.3)], [0.12, 0.15, 0.1], 7, CLAY, angle=70), limb([(0, 0, 0.2), (0, 0, 0.31)], [0.135, 0.12], 7, RED, angle=30)]
    leg = [limb([(0, 0, -0.06), (0, 0, 0.06), (0, 0, 0.24)], [0.13, 0.165, 0.11], 7, CLAY, angle=70)]
    return {'wrestler_torso': torso, 'wrestler_cloth': cloth, 'wrestler_head': head, 'wrestler_arm': arm, 'wrestler_fore': fore, 'wrestler_leg': leg}


def masker():
    def hood(u, v):
        a = math.pi * 2 * (u - 0.5)
        front = max(0, math.cos(a))
        low = -0.75 + 1.35 * front ** 0.6  # mép khăn: ôm gáy, vén lên khỏi mặt nạ
        el = low + (math.pi / 2 - low) * v
        x, y, z = on_skull(a, el, 0.06 if v < 0.9 else 0.05)
        return (x, y - 0.1 * (front ** 6) * (1 - v), z + 0.1 * (front ** 8) * (1 - v))
    h = [named('hood', grid(12, 4, hood, lambda i, p: 0x3a2a40 if i // 12 else 0x5a4060, wrap=True, back=0x1c1422, angle=60))]
    for s in (-1, 1):
        h.append(sheet([(s * 0.1, 0.4, 0.3), (s * 0.34, 0.5, 0.02), (s * 0.12, 0.56, -0.12), (0, 0.5, 0.05)], 0x3a2a40))
    top = [named('coat', wrap([(-0.5, 0.34, 0.27, 0), (-0.3, 0.33, 0.28, -0.01), (0.0, 0.37, 0.3, -0.02), (0.16, 0.34, 0.24, -0.01), (0.25, 0.15, 0.14, 0)], 12, PLUM, angle=60)),
           named('yem', grid(3, 3, lambda u, v: ((u - 0.5) * (0.36 - 0.2 * v), -0.285 - 0.05 * math.sin(math.pi * v) + 0.05 * abs(2 * u - 1) + 0.07 * v ** 2, -0.46 + 0.62 * v), lambda i, p: YEM if i < 6 else CREAM, angle=50))]
    for s in (-1, 1):
        top += [ball(0.15, (s * 0.3, 0.0, 0.09), PLUM, n=6, m=4), limb([(s * 0.23, -0.27, -0.46), (s * 0.2, -0.33, -0.1), (s * 0.13, -0.26, 0.17)], [0.04, 0.045, 0.04], 4, GREEN_L)]
    skirt = [named('skirt', wrap([(-0.36, 0.47, 0.44, 0), (-0.1, 0.41, 0.36, 0), (0.2, 0.33, 0.27, 0)], 12, 0x2e2436, fold=0.07, folds=6, angle=50)), named('sash', wrap([(0.08, 0.36, 0.3, 0), (0.13, 0.385, 0.325, 0), (0.24, 0.35, 0.29, 0)], 12, GREEN, angle=40))]
    for k, (a0, a1) in enumerate(((0.35, 1.45), (-1.45, -0.35), (1.7, 2.95), (-2.95, -1.7))):
        skirt.append(named(f'panel{k}', wrap([(-0.33, 0.57, 0.54, 0), (-0.08, 0.47, 0.42, 0), (0.14, 0.375, 0.315, 0)], 4, lambda i, p: YEM if i < 4 else PLUM, a0, a1, angle=50, back=PLUM_D)))
    skirt.append(ball(0.085, (0, -0.34, 0.16), GREEN_L, s=(1.3, 0.8, 1), n=6, m=3))
    for s in (-1, 1):
        skirt.append(grid(1, 2, lambda u, v, s=s: (s * (0.02 + 0.13 * (1 - v)) + 0.1 * (u - 0.5), -0.36 - 0.17 * (1 - v), -0.28 + 0.44 * v), GREEN_L if s > 0 else YEM, back=GREEN))
    sleeve = [limb([(0, 0, -0.05), (0, 0, 0.1), (0, 0, 0.28)], [0.1, 0.13, 0.2], 8, PLUM, cap=(True, False), angle=60), lathe([(0.2, 0.28), (0.13, 0.22)], 8, YEM, top=True, angle=30)]
    masks = {f'mask_{k}': put(make(), (0, -0.36, 0.56), (-0.38, 0, 0), 1.06) for k, make in KINDS.items()}
    return {**masks, 'masker_hood': h, 'masker_top': top, 'masker_skirt': skirt, 'masker_sleeve': sleeve}


def build():
    return {**wrestler(), **masker()}
