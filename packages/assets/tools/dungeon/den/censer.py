"""Lư hương, lỗ chui, cửa sập của hang cáo, tầng 3. Mặt trước quay ra +Z của game.

| Node | Gốc | Ghi chú |
|---|---|---|
| censer | giữa ba chân | lư đồng ba chân, hai quai, cao 1,35 m tới miệng, rộng 1,9 m |
| censer_lid | giữa mép nắp | nắp đồng trổ lỗ có con cáo cuộn trên đỉnh. Sẵn sàng: kê cao y = 1,62, nghiêng 0,16 rad. Đang hồi: đậy kín ở y = 1,34 |
| censer_glow | như censer | than và khe lửa trên bụng lư, tự sáng; chỉ hiện khi sẵn sàng |
| censer_smoke | giữa miệng lư, y = 1,55 | cột khói cuộn tím cao 1,7 m; hiện khi sẵn sàng, xoay quanh Y cho cuộn. Lúc phun thì game phóng to rồi cho tan |
| burrow, burrow_glow | giữa ngưỡng lỗ | lỗ chui cho gà: mô đá thấp, miệng lỗ tròn rộng 0,64 m, cao ngang đùi người, ngả ra sau cho camera nhìn thấy lòng; ổ rơm, lông trắng và hàng dấu chân gà dẫn vào cửa; glow là viền sáng quanh lỗ |
| trap_frame | giữa miệng hố | khung đá cửa sập 2,6 x 2,4 m, lòng tối |
| trap_door | mép bản lề sau, (0; 0,12; -1,05) | cánh gỗ bọc sắt; mở: xoay quanh X góc -1,9 rad |
| trap_water | như trap_frame | nước đùn lên và tràn ra bốn phía |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c4 import *
from forest._wood import lump

CAVE, CAVE_D, CAVE_L, WATER, WATER_L, FOAM, IRON = 0x5a7080, 0x3f5262, 0x86a0aa, 0x2f86b0, 0x66c0dc, 0xd8f4fa, 0x565c70
# đồng pha đỏ: đèn hang ngả lam lục, đồng vàng ở đó thành xanh ô liu
BRONZE, BRONZE_D, BRONZE_L = 0xcc7040, 0x84402c, 0xf29a58
ON = {'bowl': ['leg0', 'leg1', 'leg2'], 'leg0': ['ground'], 'leg1': ['ground'], 'leg2': ['ground'], 'ear_l': ['bowl'], 'ear_r': ['bowl'], 'dome': ['foxback'], 'hump': ['ground'], 'kerb': ['ground']}


def censer():
    n = 14
    tone = lambda i, p: (BRONZE_D, BRONZE, BRONZE, BRONZE_L, BRONZE, BRONZE_L, BRONZE_L, 0x3a2a26, 0x241a1c, BRONZE_D)[min(9, i // n)]
    out = [named('bowl', lathe([(0.3, 0.44), (0.6, 0.52), (0.76, 0.74), (0.78, 0.92), (0.66, 1.1), (0.6, 1.16), (0.76, 1.26), (0.76, 1.34), (0.62, 1.34), (0.56, 1.2)], n, tone, bottom=True, top=False, angle=40)), lathe([(0.6, 1.2), (0.0001, 1.2)], n, 0x2c2024, top=False)]
    for i in range(3):
        a = math.pi / 2 + i * 2 * math.pi / 3
        c, s = math.cos(a), math.sin(a)
        out.append(named(f'leg{i}', limb([(c * 0.5, s * 0.5, 0.62), (c * 0.72, s * 0.72, 0.4), (c * 0.68, s * 0.68, 0.14), (c * 0.68, s * 0.68, 0.0)], [0.17, 0.15, 0.1, 0.16], 6, lambda i, p: BRONZE if p.z > 0.12 else BRONZE_L, angle=50)))
    for s, t in ((-1, 'l'), (1, 'r')):
        out.append(named(f'ear_{t}', stroke([(s * 0.66, 1.2), (s * 0.95, 1.26), (s * 0.98, 1.68), (s * 0.76, 1.72), (s * 0.72, 1.3)], 0.1, BRONZE_L, depth=0.2)))
    for i in range(8):  # đinh nổi vòng bụng
        a = 2 * math.pi * (i + 0.5) / 8
        out.append(ball(0.07, (0.76 * math.cos(a), 0.76 * math.sin(a), 0.84), BRONZE_L, n=5, m=3))
    # than: mặt than trong miệng, ba khe lửa trước và hai bên
    glow = [grid(10, 2, lambda u, v: ((0.57 * (1 - v)) * math.cos(2 * math.pi * u), (0.57 * (1 - v)) * math.sin(2 * math.pi * u), 1.25 + 0.14 * v + 0.05 * (round(u * 10) % 2) * (v == 0.5)), WHITE, wrap=True, shade=FLAT)]
    for a in (-0.9, 0.0, 0.9, math.pi):
        g = prism([(-0.13, 0), (0, -0.1), (0.13, 0), (0.05, 0.07), (0, 0.2), (-0.05, 0.07)], 0.05, WHITE, at=(0, -0.765, 0.84), shade=FLAT)
        put([g], rot=(0, 0, a))
        glow.append(g)
    return out, glow


def lid():
    n = 12
    dome = named('dome', lathe([(0.72, -0.02), (0.74, 0.04), (0.62, 0.16), (0.4, 0.28), (0.16, 0.33)], n, lambda i, p: BRONZE_L if i < n else INK if i // n == 2 and i % 3 == 0 else BRONZE, bottom=True, angle=35))
    # cáo cuộn tròn: thân vòng, đầu có tai, đuôi vắt
    ring = [(0.2 * math.cos(a), 0.2 * math.sin(a), 0.38 + 0.02 * k) for k, a in enumerate([-2.0 + i * 0.75 for i in range(7)])]
    fox = [named('foxback', limb(ring, [0.05, 0.11, 0.13, 0.13, 0.12, 0.11, 0.03], 6, BRONZE_L, angle=60)), ball(0.13, (-0.1, -0.2, 0.52), BRONZE_L, s=(1, 1.2, 0.9), n=6, m=4)]
    for s in (-1, 1):
        fox.append(limb([(-0.1 + s * 0.07, -0.18, 0.58), (-0.1 + s * 0.1, -0.16, 0.76)], [0.06, 0], 4, BRONZE_L))
    return [dome] + fox


def smoke():
    """Cụm khói tròn cuộn lên theo đường chữ S, to dần ở giữa rồi nhỏ lại."""
    out = []
    for i, (x, y, z, r) in enumerate(((0.0, 0.0, 0.12, 0.24), (0.2, -0.06, 0.38, 0.26), (-0.14, 0.05, 0.56, 0.33), (0.2, 0.04, 0.84, 0.36), (-0.16, -0.05, 1.06, 0.34), (0.12, 0.05, 1.34, 0.27), (-0.06, 0.0, 1.58, 0.17))):
        out.append(ball(r, (x, y, z), lambda j, p: [c + (d - c) * min(1, max(0, p.z / 1.5)) for c, d in zip(lin(0x7a48c0), lin(0xdcc2f8))], s=(1.08, 1, 0.92), n=7, m=5, rot=(0.4 * i, 0.3 * i, 0), angle=70, shade=(0.82, 1.12)))
    return out


def burrow():
    r, n = 0.32, 12
    G = (CAVE_D, CAVE, CAVE_L)
    zc = 0.37
    # mô đá: vòm nhiều mặt khoét lỗ phía trước; mặt trước là vành nối lỗ với mép ngoài
    hole = [(r * math.cos(a), r * math.sin(a) + zc) for a in [math.pi * 2 * i / n - math.pi / 2 for i in range(n)]]
    rr = random.Random(7)
    outer = []
    for i in range(n):
        a = math.pi * 2 * i / n - math.pi / 2
        k = 1.0 + rr.uniform(-0.06, 0.08)
        outer.append((1.22 * k * math.cos(a) * (1.1 if math.sin(a) < 0 else 1), max(0, 0.62 + 0.86 * k * math.sin(a))))
    v = [(x, -0.62, z) for x, z in hole] + [(x, -0.42, z) for x, z in outer] + [(x * 0.8, 0.75, z * 0.72) for x, z in outer] + [(x, 0.3, z) for x, z in hole]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(i, n + i, n + j, j), (n + i, 2 * n + i, 2 * n + j, n + j), (i, j, 3 * n + j, 3 * n + i)]
    f += [tuple(range(3 * n, 4 * n)), tuple(reversed(range(2 * n, 3 * n)))]
    tone = [rr.choice(G[1:]) for _ in range(n)]
    out = [named('hump', mesh(v, [tuple(reversed(q)) if k < 3 * n and k % 3 == 2 or k == 3 * n + 1 else q for k, q in enumerate(f)], lambda i, p: (tone[i // 3] if i % 3 == 0 else G[(i // 3) % 2] if i % 3 == 1 else 0x060508) if i < 3 * n else 0x000000, angle=14, shade=(0.8, 1.15)))]
    for i in range(8):  # đá xếp quanh miệng, sáng hơn mô đá để lỗ đen nổi lên; chừa ngưỡng cửa
        a = -math.pi / 2 + (i + 1) * 2 * math.pi / 9
        out.append(lump(f'stone{i}', (0.5 * math.cos(a), -0.52, zc + 0.5 * math.sin(a)), (0.14 + 0.03 * (i % 2), 0.16, 0.14 + 0.025 * (i % 3)), (0x8c9aa0, 0xb4c0c0, 0xdde4de), 90 + i, sub=0, rough=0.12))
    for s, k in ((-1, 0.34), (1, 0.28)):
        out.append(lump(f'side{s}', (s * 1.15, -0.35, k * 0.5), (k * 1.25, k, k), G, 30 + s, sub=0, flat=0.6))
    # ổ rơm tràn ra cửa, ba sợi lông trắng, dấu chân gà đi vào: dấu hiệu lỗ này của gà
    for i in range(14):
        a = -math.pi / 2 + (i - 6.5) * 0.24
        out.append(limb([(0.14 * math.cos(a), -0.6 + 0.1 * math.sin(a), 0.03), ((0.5 + 0.12 * (i % 2)) * math.cos(a), -0.62 + (0.2 + 0.05 * (i % 3)) * math.sin(a), 0.03)], [0.07, 0.02], 3, (0xffb45c, 0xd88838)[i % 2]))
    for x, y, yaw in ((0.5, -0.98, 0.5), (-0.62, -0.86, 2.4), (0.82, -0.7, 1.2)):
        out.append(leaf((x, y, 0.0), yaw, 0.25, 0.4, 0.17, 0xfff0f0))
    for k, (x, y) in enumerate(((0.15, -1.06), (-0.15, -1.29))):  # ba ngón trước, một cựa sau
        for a, l in ((-0.65, 0.23), (0, 0.27), (0.65, 0.23), (math.pi, 0.11)):
            out.append(limb([(x, y, 0.012), (x + l * math.sin(a), y + l * math.cos(a), 0.012)], [0.05, 0.03], 3, 0xffe0b0, flat=0.4))
    glow = [tube([(x * 0.98, -0.6, (z - zc) * 0.98 + zc + 0.02) for x, z in hole], 0.035, 4, WHITE, closed=True, shade=FLAT)]
    for o in out[:9] + glow:
        for q in o.data.vertices:
            q.co.y += 0.72 * max(0, q.co.z)
        o.data.update()
    return out, glow


def trap():
    k = [named('kerb', mesh(*slabring(1.3, 1.2, 1.02, 0.94, 0.16), lambda i, p: (CAVE_L, CAVE, CAVE_D)[i % 3], angle=12)), mesh([(-1.04, -0.96, 0.02), (1.04, -0.96, 0.02), (1.04, 0.96, 0.02), (-1.04, 0.96, 0.02)], [(0, 1, 2, 3)], 0x0c1420)]
    for s in (-1, 1):
        k.append(box((0.22, 0.16, 0.2), (s * 0.7, 1.05, 0.2), IRON))
        for t in (-1, 1):
            k.append(box((0.3, 0.3, 0.24), (s * 1.2, t * 1.1, 0.12), CAVE_L, bevel=0.04))
    door = [box((0.36, 1.98, 0.1), ((i - 2) * 0.395, -0.99, 0.0), (WOOD, WOOD_D)[i % 2]) for i in range(5)]
    door += [box((1.96, 0.16, 0.05), (0, y, 0.06), IRON) for y in (-0.35, -1.6)] + [tube([(0.17 * math.cos(a), -1.0 + 0.17 * math.sin(a), 0.08) for a in [2 * math.pi * i / 8 for i in range(8)]], 0.035, 4, BRONZE, closed=True)] + [box((1.96, 0.05, 0.04), (0, -1.0, 0.05), IRON)]
    # nước: bướu giữa miệng, bốn lưỡi tràn qua thành
    rr = random.Random(17)
    n = 20
    edge = [1 + 0.16 * math.sin(i * math.pi / 2.5 * 1.0) + rr.uniform(-0.06, 0.08) for i in range(n)]
    def f(u, v):
        i = round(u * n) % n
        r, z = ((2.05 * edge[i], 0.015), (1.75 * edge[i], 0.07), (1.32, 0.21), (0.85, 0.3), (0.35, 0.44), (0.001, 0.5))[round(v * 5)]
        a = 2 * math.pi * u
        w = 0.03 * math.sin(3 * a + r * 4) if 0 < v < 1 else 0
        return (r * math.cos(a), r * 0.94 * math.sin(a), z + w)
    water = [named('swell', grid(n, 5, f, lambda i, p: (FOAM, WATER_L, WATER, WATER, WATER_L)[i // n], wrap=True, angle=50, shade=(0.9, 1.1)))]
    for i in range(6):
        a = i * 1.05 + 0.3
        water.append(ball(0.1 + 0.03 * (i % 2), (0.95 * math.cos(a), 0.9 * math.sin(a), 0.29), FOAM, s=(1.4, 1, 0.6), n=5, m=3))
    return k, door, water


def slabring(x1, y1, x0, y0, h):
    """Khung chữ nhật: cạnh ngoài, mặt trên, cạnh trong."""
    c = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    v = [(sx * x, sy * y, z) for x, y, z in ((x1, y1, 0), (x1, y1, h), (x0, y0, h), (x0, y0, 0)) for sx, sy in c]
    return v, [(r * 4 + i, r * 4 + (i + 1) % 4, r * 4 + 4 + (i + 1) % 4, r * 4 + 4 + i) for i in range(4) for r in range(3)]


def build():
    c, cg = censer()
    b, bg = burrow()
    k, d, w = trap()
    return {'censer': c, 'censer_glow': cg, 'censer_lid': lid(), 'censer_smoke': smoke(), 'burrow': b, 'burrow_glow': bg, 'trap_frame': k, 'trap_door': d, 'trap_water': w}
