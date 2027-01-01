"""Đồ đeo của Kẻ Cướp Dâu và Kẻ Lăn Đá. Đo theo thân `foe_bones`; gốc và trục là của xương ghi ở cột hai.

| Node | Xương | Ghi chú |
|---|---|---|
| snatcher_veil | `head` | khăn vấn chàm, khăn che nửa mặt dưới, chừa đôi mắt |
| snatcher_coil | `chest` | cuộn thừng quàng chéo vai, áo chẽn ngắn |
| snatcher_hook | `handslot.r` | thòng lọng cầm tay: nắm ở gốc, vòng thừng chĩa lên +Y |
| roller_basket | `chest` | gùi tre sau lưng chất đá, hai quai qua vai |
| roller_lever | `handslot.r` | đòn bẩy gỗ dài 2,3 m bọc sắt, nắm ở một phần ba |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c4 import *

CHAM, CHAM_D, CHAM_L, ROPE, ROPE_D, IRON = 0x34508c, 0x22345e, 0x5f86c8, 0xd8b878, 0xa4844c, 0x6a7284
ON = {'loop': ['hold'], 'strap_a': ['creel'], 'strap_b': ['creel'], 'shoe': ['bar'], 'coil': ['vest']}


def snatcher():
    def roll(u, v):
        a = 2 * math.pi * (u - 0.5)
        el = (0.2, 0.34, 0.56, 0.74, 1.1, 1.54)[round(v * 5)] - 0.16 * (1 - math.cos(a)) * (1 - v)
        return on_skull(a, el, (0.03, 0.12, 0.15, 0.06, 0.05, 0.05)[round(v * 5)] + 0.02 * math.cos(a * 6) * (0 < v < 0.5))
    turban = [named('turban', grid(12, 5, roll, lambda i, p: (CHAM_D, CHAM_L if i % 3 == 0 else CHAM, CHAM_D, CHAM, CHAM)[i // 12], wrap=True, angle=40))]
    # khăn che mặt: từ dưới mắt xuống cằm, chóp nhọn rủ trước ngực, buộc ra sau gáy
    def veil(u, v):
        a = (u - 0.5) * 2 * math.pi
        front = max(0, math.cos(a))
        x, y, z = on_skull(a, (-0.95, -0.55, -0.06 - 0.25 * (1 - front))[round(v * 2)], 0.05)
        return (x, y - (0.1 * front if v == 0 else 0), z - (0.3 * front ** 3 if v == 0 else 0))
    turban.append(named('mask', grid(12, 2, veil, lambda i, p: RED if i >= 12 else RED_D, wrap=True, back=RED_D, angle=50)))
    turban.append(ball(0.1, (0, 0.55, 0.62), CHAM_L, n=6, m=3))
    for s in (-1, 1):
        turban.append(sheet([(s * 0.02, 0.55, 0.64), (s * 0.34, 0.72, 0.36), (s * 0.16, 0.76, 0.26)], CHAM_L))
    vest = [named('vest', wrap([(-0.44, 0.35, 0.27, 0), (-0.2, 0.34, 0.28, 0), (0.08, 0.36, 0.29, -0.01), (0.2, 0.3, 0.22, 0), (0.25, 0.15, 0.14, 0)], 10, CHAM, angle=60)), grid(1, 2, lambda u, v: ((u - 0.5) * 0.12, -0.285 - 0.02 * math.sin(math.pi * v), -0.43 + 0.56 * v), CHAM_L)]
    # cuộn thừng quàng từ vai trái xuống hông phải
    for k in range(3):
        r = 0.5 + 0.035 * k
        ring = [Vector((r * 0.86 * math.cos(a), (0.33 + 0.03 * k) * math.sin(a), r * 0.78 * math.cos(a) * -0.9 - 0.06 + 0.07 * (k - 1))) for a in [2 * math.pi * i / 12 for i in range(12)]]
        ring = [Vector((p.x, p.y, -p.z - 0.12)) for p in ring]
        vest.append(named('coil' if k == 0 else f'coil{k}', tube(ring, 0.055, 5, (ROPE, ROPE_D, ROPE)[k], closed=True, angle=60)))
    hook = [named('hold', limb([(0, 0, -0.22), (0, 0, 0.3)], [0.05, 0.05], 5, ROPE_D)), named('loop', tube([(0.34 * math.sin(a), 0, 0.68 - 0.4 * math.cos(a)) for a in [2 * math.pi * i / 12 for i in range(12)]], 0.045, 5, ROPE, closed=True, angle=60)), ball(0.1, (0, 0, 0.3), ROPE_D, n=6, m=4),
            limb([(0, 0, -0.2), (0.06, 0.03, -0.5), (-0.04, 0.05, -0.78)], [0.045, 0.04, 0.03], 4, ROPE)]
    return {'snatcher_veil': turban, 'snatcher_coil': vest, 'snatcher_hook': hook}


def roller():
    n = 9
    creel = [named('creel', lathe([(0.26, -0.72), (0.38, -0.25), (0.48, 0.24), (0.52, 0.31), (0.44, 0.3), (0.42, 0.1)], n, lambda i, p: (BAM if (i + i // n) % 2 else BAM_D) if i < 3 * n else WOOD, at=(0, 0.6, 0), bottom=True, top=True, angle=30))]
    r = random.Random(91)
    for x, y, z, k in ((-0.18, 0.5, 0.36, 0.28), (0.21, 0.6, 0.35, 0.27), (-0.03, 0.82, 0.34, 0.26), (0.02, 0.6, 0.6, 0.27)):
        creel.append(ball(k, (x, y, z), lambda i, p: [c * r.uniform(0.85, 1.15) for c in lin(STONE)], n=6, m=4, jag=0.14, rand=r))
    for s, t in ((-1, 'a'), (1, 'b')):
        creel.append(named(f'strap_{t}', limb([(s * 0.2, 0.24, 0.14), (s * 0.24, 0.05, 0.27), (s * 0.26, -0.22, 0.14), (s * 0.28, -0.24, -0.16), (s * 0.3, 0.05, -0.34), (s * 0.18, 0.34, -0.4)], [0.05] * 6, 4, RED, flat=0.6)))
    for z in (-0.35, -0.02):
        q = 0.26 + (z + 0.72) * 0.24
        creel.append(lathe([(q - 0.02, z - 0.03), (q + 0.055, z), (q - 0.02, z + 0.04)], n, WOOD_D, at=(0, 0.6, 0), top=False, angle=30))
    bar = [named('bar', limb([(0, 0, -0.75), (0, 0, 1.3)], [0.06, 0.075], 6, WOOD_L)), named('shoe', limb([(0, 0, 1.2), (0, -0.01, 1.42), (0, -0.12, 1.62)], [0.1, 0.09, 0.05], 4, IRON, flat=0.6)), limb([(0, 0, 1.02), (0, 0, 1.1)], [0.1, 0.1], 6, IRON), limb([(0, 0, -0.15), (0, 0, 0.18)], [0.078, 0.078], 6, RED), limb([(0, 0, -0.8), (0, 0, -0.68)], [0.085, 0.085], 6, IRON)]
    for o in creel:
        if not o.name.startswith('strap'):
            o.location.z += 0.2
    return {'roller_basket': creel, 'roller_lever': bar}


def build():
    return {**snatcher(), **roller()}
