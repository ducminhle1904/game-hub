"""Công trình và đồ vật của làng, tầng 3. Mặt trước quay ra +Z của game.

| Node | Gốc | Ghi chú |
|---|---|---|
| gate | giữa chân cổng | cổng làng: lọt lòng 4,6 m, cao 3,9 m, mái hẹp 1,2 m nên ít che người đi dưới |
| post | chân cột | cột đình gỗ lim cao 2,3 m, chân đá tảng |
| roof | giữa mép dưới mái | mái đình thấp 7,4 x 4,2 m, bốn góc cong lên, cao 1,5 m; đặt ở y = 2,25 trên bốn cột (±2,8; ±1,3) |
| shrine, shrine_glow | giữa chân bệ | miếu nhỏ 2,2 x 1,9 m, cao 2,5 m, cửa mở ra trước; glow là ánh đèn trong lòng miếu |
| offering, offering_glow | giữa chân mâm | mâm cúng ba mươi Tết: bánh chưng, chuối, chén rượu, bát hương; glow là đầu hương và ngọn nến |
| drum | giữa chân giá | trống hội nằm ngửa, mặt da quay lên trời cho người chơi thấy, cao 1,12 m, rộng 1,7 m |
| drum_stick | giữa dùi | dùi trống, đặt sẵn một đôi trên mặt trống bằng hai bản |
| soul, soul_glow | dưới đuôi hồn | hồn lạc cao 1,3 m: soul là mắt và nón rách, soul_glow là thân, tự sáng |
| fruit | tâm quả | quả gỗ chín bán kính 1 m để lăn; treo trên cành thì thu còn 0,35 |
| fruit_glow | như fruit | vết nứt tự sáng |
| drummer_tube | xương `chest` | ống tre mõ đeo lệch bên phải, thay mõ đỏ của Mõ Canh |
| drummer_stick | khe tay phải (`handslot.r`) | dùi gõ dài 0,95 m |
| drummer_scarf | xương `head` | khăn lam quấn đầu, nút thắt phía trước |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c3 import *

WOOD, WOOD_D, WOOD_L, LACQ, LACQ_D, GOLD = 0x7d5a44, 0x553c33, 0xa37d5c, 0xa3303a, 0x6e1f2c, 0xd8b25a
TILE, TILE_D, TILE_L, STONE, STONE_D, STONE_L, MOSS = 0x7f5350, 0x6f4a4a, 0x8c605b, 0x8f938f, 0x686d6c, 0xb0b3ab, 0x66794c
HIDE, HIDE_D, INK, LEAF, LEAF_L, RICE, BANANA, BRASS = 0xf1e3c0, 0xcdb78a, 0x2a2130, 0x3f7a45, 0x5f9a55, 0xf6efd8, 0xe3d05c, 0xc79a4a
IVORY, IVORY_D, LAM, LAM_L = 0xffeaaa, 0xb89c5e, 0x2062dc, 0x8fd0ff
FRUIT, FRUIT_D, FRUIT_L = 0x84484f, 0x583039, 0xa96d66

ON = {'pillar0': ['ground'], 'pillar1': ['ground'], 'lintel': ['pillar0', 'pillar1'], 'gate_roof_under': ['lintel2', 'gate_roof'], 'lintel2': ['short0', 'short1'], 'short0': ['lintel'], 'short1': ['lintel'],
      'foot': ['ground'], 'shaft': ['foot', 'cap'], 'plinth': ['ground'], 'wall_l': ['plinth', 'shrine_roof_under'], 'wall_r': ['plinth', 'shrine_roof_under'],
      'tray': ['leg0', 'leg1', 'leg2', 'leg3'], 'leg0': ['ground'], 'leg1': ['ground'], 'leg2': ['ground'], 'leg3': ['ground'], 'cake0': ['tray'], 'cake1': ['tray'], 'cake2': ['cake0', 'cake1'], 'bowl': ['tray'],
      'barrel': ['skin', 'sled0', 'sled1'], 'sled0': ['ground'], 'sled1': ['ground'], 'knot': ['scarf'], 'strap': ['tube'], 'head': ['grip']}


def roof(w, d, h, lift, over, name, rand, rows=3, cols=8):
    """Mái bốn phía, mép cong và góc hất lên; ngói là các hàng dợn. w, d: nửa bề rộng, nửa bề sâu mép mái."""
    ridge = w - d * 0.8
    out, v, f = [], [], []
    def point(u, t, s):
        """u -1..1 dọc mép, t 0..1 từ mép lên nóc, s mặt trước/sau."""
        ww = w + (ridge - w) * t
        corner = abs(u) ** 4 * (1 - t) ** 2 * lift
        return (u * ww, s * d * (1 - t), h * (t ** 1.35) + corner)
    def lip(q, b, front, r):
        """Mặt đứng dưới mép hàng ngói trên, không có thì nhìn xuyên vào trong mái."""
        if r:
            k = len(v)
            v.extend(q[:2])
            f.append((k, k + 1, b + 1, b) if front else (b, b + 1, k + 1, k))
    for s in (-1, 1):
        for r in range(rows):
            for c in range(cols):
                u0, u1, t0, t1 = -1 + 2 * c / cols, -1 + 2 * (c + 1) / cols, r / rows, (r + 1) / rows
                q = [point(u0, t0, s), point(u1, t0, s), point(u1, t1, s), point(u0, t1, s)]
                b = len(v)
                step = 0.05
                # hàng ngói trên chồm lên hàng dưới một bậc
                v += [(x, y, z + (step if k < 2 and r else 0.0)) for k, (x, y, z) in enumerate(q)]
                f.append(tuple(range(b, b + 4)) if s < 0 else tuple(reversed(range(b, b + 4))))
                lip(q, b, s < 0, r)
    for s in (-1, 1):
        for r in range(rows):
            t0, t1 = r / rows, (r + 1) / rows
            for c in range(4):
                a0, a1 = -1 + 2 * c / 4, -1 + 2 * (c + 1) / 4
                q = []
                for a, t in ((a0, t0), (a1, t0), (a1, t1), (a0, t1)):
                    ww = w + (ridge - w) * t
                    q.append((s * ww, a * d * (1 - t), h * (t ** 1.35) + abs(a) ** 4 * (1 - t) ** 2 * lift))
                b = len(v)
                v += [(x, y, z + (0.05 if k < 2 and r else 0)) for k, (x, y, z) in enumerate(q)]
                f.append(tuple(range(b, b + 4)) if s > 0 else tuple(reversed(range(b, b + 4))))
                lip(q, b, s > 0, r)
    tones = [lin(c) for c in (TILE, TILE, TILE_D, TILE_L)]
    out.append(named(name, mesh(v, f, lambda i, p: tones[rand.randrange(4)], angle=12, shade=(0.82, 1.12))))
    # mặt dưới và viền mép
    rim = [point(-1 + 2 * c / cols, 0, -1) for c in range(cols + 1)] + [point(1 - 2 * c / cols, 0, 1) for c in range(cols + 1)]
    under = [(x * 0.97, y * 0.97, z - over) for x, y, z in rim]
    m = len(rim)
    out.append(named(name + '_under', mesh(rim + under + [(0, 0, h * 0.35)], [(i + m, (i + 1) % m + m, (i + 1) % m, i) for i in range(m)] + [((i + 1) % m + m, i + m, 2 * m) for i in range(m)], WOOD_D, angle=25, shade=(0.8, 1))))
    # bờ nóc, đầu đao
    out.append(limb([(-ridge - 0.12, 0, h + 0.14), (-ridge * 0.5, 0, h + 0.03), (ridge * 0.5, 0, h + 0.03), (ridge + 0.12, 0, h + 0.14)], [0.09] * 4, 5, TILE_L, angle=30))
    for sx in (-1, 1):
        for sy in (-1, 1):
            path = [(sx * (ridge + (w - ridge) * k), sy * d * k, h * ((1 - k) ** 1.35) + k ** 4 * k ** 2 * lift + 0.06) for k in (0.0, 0.35, 0.7, 0.97)]
            e = path[-1]
            out.append(limb(path + [(e[0] * 1.05, e[1] * 1.07, e[2] + 0.3)], [0.07, 0.065, 0.06, 0.055, 0], 4, TILE_L, angle=30))
    return out


def lift(parts, z, y=0.0):
    for o in parts:
        o.location.z += z
        o.location.y += y
    return parts


def gate(rand):
    out = []
    for k, s in enumerate((-1, 1)):
        x = s * 2.62
        out.append(named(f'pillar{k}', lathe([(0.4, 0), (0.4, 0.3), (0.31, 0.36), (0.29, 2.5), (0.36, 2.58), (0.36, 2.74)], 4, lambda i, p: lin(STONE_D if p.z < 0.33 or p.z > 2.5 else STONE), at=(x, 0, 0), phase=0.5, bottom=True, angle=25)))
        out.append(box((0.3, 0.04, 1.5), (x, -0.215, 1.45), LACQ_D))
        out.append(ball(0.16, (x, -0.02, 2.78), MOSS, s=(1.5, 1.2, 0.5), n=6, m=4))
        out.append(named(f'short{k}', box((0.2, 0.2, 0.6), (s * 1.5, 0, 3.05), WOOD)))
        for j in range(4):
            out.append(leaf((x + s * 0.25, rand.uniform(-0.2, 0.2), 0.02), rand.uniform(0, 6.28), 1.1, 0.5, 0.12, MOSS))
    out.append(named('lintel', box((5.9, 0.3, 0.28), (0, 0, 2.7), LACQ)))
    out.append(named('lintel2', box((4.3, 0.26, 0.48), (0, 0, 3.33), LACQ_D)))
    # biển gỗ giữa cổng, hoa văn mặt trống đồng thay cho chữ
    out.append(box((1.7, 0.12, 0.5), (0, -0.12, 2.98), WOOD_D))
    for r, c, y in ((0.2, GOLD, -0.19), (0.13, LACQ, -0.2), (0.06, GOLD, -0.215)):
        out.append(prism([(r * math.cos(2 * math.pi * i / 10), 2.98 + r * math.sin(2 * math.pi * i / 10)) for i in range(10)], 0.03, c, at=(0, y, 0)))
    for s in (-1, 1):
        out.append(prism([(s * 0.35, 2.94), (s * 0.68, 2.94), (s * 0.68, 3.02), (s * 0.35, 3.02)][::s], 0.03, GOLD, at=(0, -0.19, 0)))
    return out + lift(roof(2.9, 0.75, 0.55, 0.28, 0.07, 'gate_roof', rand, rows=2, cols=8), 3.32)


def post():
    return [named('foot', lathe([(0.34, 0), (0.36, 0.12), (0.26, 0.24)], 8, STONE, bottom=True, angle=30)), named('shaft', lathe([(0.19, 0.22), (0.215, 0.9), (0.18, 2.1)], 8, LACQ_D, angle=60)),
            lathe([(0.225, 0.52), (0.225, 0.6)], 8, GOLD, bottom=True, angle=30), named('cap', box((0.56, 0.56, 0.14), (0, 0, 2.16), WOOD)), box((0.9, 0.2, 0.12), (0, 0, 2.24), WOOD_D), box((0.2, 0.9, 0.12), (0, 0, 2.24), WOOD_D)]


def shrine(rand):
    out = [named('plinth', box((2.2, 1.7, 0.34), (0, 0.1, 0.17), STONE)), box((1.2, 0.4, 0.17), (0, -0.88, 0.085), STONE_L),
           named('wall_l', box((0.22, 1.1, 1.34), (-0.72, 0.2, 0.99), 0xb3a58c)), named('wall_r', box((0.22, 1.1, 1.34), (0.72, 0.2, 0.99), 0xb3a58c)), box((1.5, 0.16, 1.15), (0, 0.68, 0.9), 0x6e6152),
           box((1.66, 0.2, 0.2), (0, -0.36, 1.42), LACQ), box((1.3, 0.5, 0.12), (0, 0.4, 0.66), WOOD_D), ball(0.17, (0, 0.44, 0.9), BRASS, s=(0.9, 0.8, 1.2), n=7, m=5)]
    for s in (-1, 1):
        out += [limb([(s * 0.78, -0.42, 0.3), (s * 0.78, -0.42, 1.5)], [0.085, 0.075], 7, LACQ), ball(0.16, (s * 1.0, -0.6, 0.42), STONE_D, s=(1, 1, 0.9), n=6, m=4), lathe([(0.1, 0.5), (0.13, 0.62), (0.05, 0.66)], 6, STONE_L, at=(s * 1.0, -0.6, 0), angle=30)]
    for x, y in ((-1.0, 0.8), (1.02, 0.3), (-0.95, -0.2)):
        out.append(ball(0.2, (x, y, 0.33), MOSS, s=(1.1, 1.0, 0.45), n=6, m=4))
    out += lift(roof(1.35, 1.05, 0.78, 0.3, 0.08, 'shrine_roof', rand, rows=3, cols=6), 1.5, 0.12)
    glow = [prism([(-0.52, 0.74), (0.52, 0.74), (0.52, 1.3), (0.3, 1.38), (-0.3, 1.38), (-0.52, 1.3)], 0.03, WHITE, at=(0, 0.585, 0), shade=(1, 1))]
    for s in (-1, 1):
        glow.append(limb([(s * 0.36, 0.28, 0.72), (s * 0.36, 0.28, 0.9), (s * 0.36, 0.28, 1.05)], [0.045, 0.06, 0], 5, WHITE, shade=(1, 1)))
    return out, glow


def cake(at, yaw):
    """Bánh chưng: khối vuông lá dong, lạt buộc bốn đường."""
    x, y, z = at
    out = [box((0.34, 0.34, 0.15), (0, 0, 0), LEAF)]
    for k in (-0.075, 0.075):
        out += [box((0.028, 0.352, 0.162), (k, 0, 0), RICE), box((0.352, 0.028, 0.162), (0, k, 0), RICE)]
    for o in out:
        o.location, o.rotation_euler = (x, y, z), (0, 0, yaw)
    return out


def offering():
    out = [named('tray', lathe([(0.52, 0.34), (0.72, 0.37), (0.75, 0.44), (0.69, 0.43), (0.66, 0.4)], 14, lambda i, p: lin(BRASS if p.z > 0.4 and math.hypot(p.x, p.y) > 0.6 else LACQ), bottom=True, angle=30))]
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        out.append(named(f'leg{k}', limb([(0.5 * math.cos(a), 0.5 * math.sin(a), 0.0118), (0.55 * math.cos(a), 0.55 * math.sin(a), 0.2), (0.46 * math.cos(a), 0.46 * math.sin(a), 0.36)], [0.05, 0.045, 0.06], 5, LACQ_D)))
    for k, (x, y, z, yaw) in enumerate(((-0.33, 0.14, 0.47, 0.2), (-0.06, 0.4, 0.47, -0.3), (-0.2, 0.25, 0.61, 0.9))):
        c = cake((x, y, z), yaw)
        named(f'cake{k}', c[0])
        out += c
    # nải chuối ngửa
    for i in range(6):
        a = -0.5 + i * 0.32
        bx, by = 0.33, 0.3
        out.append(limb([(bx, by, 0.425), (bx + 0.14 * math.cos(a), by + 0.14 * math.sin(a), 0.5), (bx + 0.2 * math.cos(a), by + 0.2 * math.sin(a), 0.64)], [0.035, 0.05, 0.015], 5, BANANA))
    for x, y in ((-0.34, -0.36), (-0.12, -0.5), (0.12, -0.5)):
        out.append(lathe([(0.045, 0.4), (0.075, 0.5)], 7, RICE, at=(x, y, 0), angle=40))
    out.append(named('bowl', lathe([(0.09, 0.39), (0.16, 0.52), (0.14, 0.58), (0.11, 0.57)], 8, BRASS, at=(0.3, -0.2, 0), angle=40)))
    glow = []
    for dx, dy in ((-0.05, 0), (0.05, 0.02), (0, -0.05)):
        out.append(limb([(0.3 + dx, -0.2 + dy, 0.55), (0.3 + dx * 2, -0.2 + dy * 2, 0.92)], [0.014, 0.012], 4, LACQ))
        glow.append(ball(0.032, (0.3 + dx * 2, -0.2 + dy * 2, 0.94), WHITE, n=5, m=3, shade=(1, 1)))
    out.append(limb([(0.02, -0.16, 0.4), (0.02, -0.16, 0.68)], [0.055, 0.05], 6, 0xf0e6d0))
    glow.append(limb([(0.02, -0.16, 0.68), (0.02, -0.16, 0.76), (0.02, -0.16, 0.9)], [0.02, 0.05, 0], 5, WHITE, shade=(1, 1)))
    return out, glow


def drum():
    """Trống cái trên giá thấp: tang đỏ phình giữa, đinh tán đồng, mặt da có vòng mực."""
    n, out = 16, []
    z0, z1 = 0.2, 1.06
    out.append(named('barrel', lathe([(0.66, z0), (0.8, z0 + 0.22), (0.85, (z0 + z1) / 2), (0.8, z1 - 0.22), (0.68, z1)], n, lambda i, p: [c * (1.12 if i % 2 else 0.92) for c in lin(LACQ)], bottom=True, top=False, angle=40)))
    out.append(named('skin', lathe([(0.7, z1 - 0.1), (0.705, z1), (0.66, z1 + 0.05), (0.5, z1 + 0.06), (0.43, z1 + 0.06), (0.2, z1 + 0.06), (0.01, z1 + 0.06)], n, lambda i, p: lin((HIDE_D, HIDE, HIDE, LACQ, HIDE, LACQ_D)[min(5, i // n)]), angle=30, shade=(0.9, 1.05))))
    for i in range(n):
        a = 2 * math.pi * i / n
        out.append(ball(0.045, (0.8 * math.cos(a), 0.8 * math.sin(a), z1 - 0.2), GOLD, n=4, m=3))
    out.append(lathe([(0.845, 0.57), (0.875, 0.6), (0.875, 0.66), (0.845, 0.69)], n, GOLD, top=False, angle=30))
    for k, s in enumerate((-1, 1)):
        out.append(named(f'sled{k}', box((0.18, 1.7, 0.2), (s * 0.46, 0, 0.1), WOOD_D)))
        for t in (-1, 1):
            out.append(limb([(s * 0.5, t * 0.74, 0.12), (s * 0.62, t * 0.72, 0.5), (s * 0.58, t * 0.66, 0.74)], [0.08, 0.07, 0.05], 5, WOOD))
        out.append(box((1.3, 0.14, 0.14), (0, s * 0.7, 0.13), WOOD))
    return out


def drum_stick():
    return [limb([(-0.4, 0, 0), (0.3, 0, 0)], [0.045, 0.05], 6, WOOD_L), ball(0.11, (0.36, 0, 0), LACQ_D, s=(1.3, 1, 1), n=7, m=5)]


def soul():
    body = limb([(0.22, 0.34, 0.0), (0.02, 0.26, 0.16), (-0.1, 0.1, 0.38), (0.02, 0.0, 0.66), (0, -0.02, 0.92), (0, 0, 1.16), (0, 0, 1.25)], [0, 0.12, 0.26, 0.37, 0.37, 0.26, 0.08], 9, WHITE, angle=70, shade=(1, 1))
    glow = [body]
    for s in (-1, 1):
        glow.append(limb([(s * 0.3, -0.04, 0.7), (s * 0.5, -0.16, 0.62), (s * 0.58, -0.32, 0.7)], [0.09, 0.08, 0.02], 5, WHITE, shade=(1, 1)))
    out = [ball(0.06, (s * 0.14, -0.32, 1.0), INK, s=(1.1, 0.7, 1.7), n=6, m=4) for s in (-1, 1)] + [ball(0.06, (0, -0.36, 0.8), INK, s=(1, 0.7, 1.3), n=6, m=4)]
    # nón lá rách đội lệch ra sau: nhìn từ trên vẫn thấy mặt hồn
    hat = lathe([(0.36, 0), (0.19, 0.14), (0.02, 0.28)], 9, lambda i, p: lin(0xcbb782 if i % 3 else 0xa8925e), top=False, angle=25)
    inner = lathe([(0.36, 0), (0.19, 0.12), (0.02, 0.26)], 9, 0x7d6b46, top=False, angle=25)
    inner.data.flip_normals()
    for o in (hat, inner):
        o.location, o.rotation_euler = (0, 0.15, 1.1), (-0.6, 0, 0)
    return out + [hat, inner], glow


def fruit(rand):
    """Quả gỗ: vỏ múi sần, đai vân gỗ nhạt, cuống và lá."""
    n, m = 12, 7
    o = ball(0.96, (0, 0, 0), lambda i, p: [c * rand.uniform(0.88, 1.12) for c in lin(FRUIT_D if p.z < -0.6 else FRUIT_L if p.z > 0.55 else FRUIT)], n=n, m=m, angle=22, shade=(0.88, 1.1))
    for v in o.data.vertices:
        a = math.atan2(v.co.y, v.co.x)
        k = 1 + 0.045 * math.cos(a * 6) * math.hypot(v.co.x, v.co.y)
        v.co = v.co * k
    out = [o, limb([(0, 0, 0.9), (0.03, 0.02, 1.08), (0.14, 0.05, 1.26)], [0.12, 0.08, 0.06], 6, WOOD)]
    for a in (0.3, 2.5, 4.4):
        out.append(leaf((0.02, 0.02, 1.0), a, 0.1, 0.62, 0.32, LEAF_L))
    for i in range(7):
        a, z = i * 2.4, (-0.45, 0.35, 0.0, -0.1, 0.5, -0.55, 0.15)[i]
        r = math.sqrt(0.96 ** 2 - z * z) * 1.0
        out.append(ball(0.15, (r * math.cos(a), r * math.sin(a), z), FRUIT_D, s=(1, 1, 1), n=6, m=4))
    glow = []
    for a0, z0 in ((0.9, 0.5), (3.1, 0.2), (5.2, 0.55)):
        pts = []
        for k in range(4):
            a, z = a0 + (0.12 if k % 2 else -0.06), z0 - k * 0.28
            r = math.sqrt(max(0.05, 1.0 - z * z)) * 1.0
            pts.append((r * math.cos(a), r * math.sin(a), z))
        glow.append(limb(pts, [0.0, 0.08, 0.07, 0], 4, WHITE, shade=(1, 1)))
    return out, glow


def drummer():
    """Đồ của Kẻ Gõ Tre."""
    a, b = Vector((-0.95, -0.72, 0.16)), Vector((-0.66, 0.34, -0.02))
    d = b - a
    at = lambda k: a + d * k
    tube_ = [named('tube', limb([at(0), at(1)], [0.25, 0.27], 9, IVORY, angle=35))] + [limb([at(k - 0.02), at(k + 0.02)], [0.3, 0.3], 9, IVORY_D, angle=35) for k in (0.04, 0.5, 0.96)]
    tube_.append(limb([at(-0.012), at(0.0)], [0.17, 0.17], 9, INK, angle=35))
    slit = [at(0.12), at(0.46)]
    tube_.append(limb([p + Vector((-0.06, 0, 0.215)) for p in slit], [0.06, 0.06], 5, INK))
    tube_.append(named('strap', limb([at(0.5) + Vector((0.05, 0, 0.27)), Vector((-0.3, -0.42, 0.34)), Vector((0.2, -0.38, 0.3)), Vector((0.36, 0.0, 0.34))], [0.04] * 4, 4, LAM)))
    stick = [named('grip', limb([(0, 0, -0.25), (0, 0, 0.66)], [0.045, 0.05], 6, WOOD_L)), named('head', ball(0.13, (0, 0, 0.72), LACQ, s=(1, 1, 1.25), n=7, m=5)), limb([(0, 0, -0.12), (0, 0, 0.1)], [0.06, 0.06], 6, LAM_L)]
    scarf = [named('scarf', lathe([(0.47, 0.4), (0.53, 0.46), (0.53, 0.64), (0.44, 0.84), (0.2, 0.97)], 12, lambda i, p: lin(LAM_L if 24 <= i < 36 and i % 2 else LAM), top=True, angle=40)),
             named('knot', ball(0.12, (0, -0.54, 0.56), LAM_L, n=6, m=4))]
    for s in (-1, 1):
        scarf.append(sheet([(s * 0.03, -0.54, 0.52), (s * 0.06, -0.56, 0.64), (s * 0.38, -0.64, 0.92), (s * 0.36, -0.64, 0.72)][::s], LAM_L, 0.05))
    return tube_, stick, scarf


def build():
    r = random.Random(61)
    sh, shg = shrine(r)
    of, ofg = offering()
    so, sog = soul()
    fr, frg = fruit(random.Random(62))
    tu, st, sc = drummer()
    return {'gate': gate(r), 'post': post(), 'roof': roof(3.7, 2.1, 1.4, 0.5, 0.1, 'main_roof', random.Random(63), rows=4, cols=10), 'shrine': sh, 'shrine_glow': shg, 'offering': of, 'offering_glow': ofg,
            'drum': drum(), 'drum_stick': drum_stick(), 'soul': so, 'soul_glow': sog, 'fruit': fr, 'fruit_glow': frg, 'drummer_tube': tu, 'drummer_stick': st, 'drummer_scarf': sc}
