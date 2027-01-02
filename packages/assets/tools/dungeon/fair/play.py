"""Trò chơi ở hội đêm, tầng 1: quả cầu, hai kiểu hố, trống cái. Mặt trước quay ra +Z của game.

| Node | Gốc | Ghi chú |
|---|---|---|
| ball | tâm quả | quả cầu bán kính 0,8 m hoa văn temari: nền đỏ, mỗi cực một bông cúc 16 cánh (ngà xen hồng, ngà xen vàng), đai đen đính hạt vàng; lăn hướng nào cũng thấy hoa xoay |
| ball_glow | như ball | hai vòng kinh tuyến chạy giữa cánh hoa ngà, tự sáng; nhân đỏ khi Đô Vật vừa đánh, vàng khi lăn đủ nhanh để đè quái |
| goal_fair, goal_fair_glow | tâm hố | hố hội: vành tròn đỏ vàng, cánh anh đào quanh ngoài, hai trống con thân gỗ ở hai góc sau. Lòng hố bán kính 1,2 m, mép ngoài 1,75 m; glow là vòng sáng trên vành |
| goal_fox, goal_fox_glow | tâm hố | hố cáo: cùng cỡ lòng, vành đá tím lởm chởm răng nanh, mặt cáo cao 1,9 m ở phía sau (-Z); glow là vòng sáng và đôi mắt |
| drum_big | giữa chân giá | trống taiko thân gỗ treo trong khung đỏ son có xà vểnh kiểu torii, mặt da có huy hiệu cáo quay ra trước, cao 2,5 m, rộng 3,2 m |
Lòng hố là hình tối dần nằm trên mặt sàn (y dưới 0,04), không khoét sàn: lúc quả cầu rơi thì game cho nó tụt xuống dưới y = 0 và thu nhỏ.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c4 import *

HIDE, HIDE_D, KEYAKI, KEYAKI_L = 0xf3e4c0, 0xcdb78a, 0xa85c34, 0xc87a48
ON = {'rim_fair': ['ground'], 'rim_fox': ['ground'], 'pole_l': ['ground', 'beam'], 'pole_r': ['ground', 'beam'], 'ridge': ['beam'], 'strap_l': ['beam', 'barrel'], 'strap_r': ['beam', 'barrel'], 'barrel': ['skin'], 'face': ['rim_fox'],
      'tambour0': ['foot0'], 'tambour1': ['foot1'], 'foot0': ['ground'], 'foot1': ['ground']}


def play_ball():
    """Cầu temari: mỗi cực một bông cúc 16 cánh xen màu, hai cực hai bộ màu, đai đen đính hạt vàng. Cánh nào cũng khác cánh bên nên lăn trục nào cũng thấy hoa xoay."""
    n, r = 16, 0.775
    P = lambda s, el, i: (r * math.cos(math.radians(el)) * math.cos(2 * math.pi * i / n), r * math.cos(math.radians(el)) * math.sin(2 * math.pi * i / n), s * r * math.sin(math.radians(el)))
    out = []
    for s, petal in ((1, (CREAM, SAKURA)), (-1, (CREAM, GOLD))):
        v = [(0, 0, s * r)] + [P(s, el, i + half) for el, half in ((70, 0), (48, 0), (22, 0.5), (0, 0.5)) for i in range(n)]
        f, tone = [], []
        for i in range(n):
            k = (i + 1) % n
            a, b, c, d = (1 + j * n for j in range(4))
            for q, t in (((0, a + i, a + k), GOLD if s > 0 else RED_D), ((a + i, b + i, b + k, a + k), petal[i % 2]), ((b + i, c + i, b + k), petal[i % 2]), ((b + k, c + i, c + k), RED), ((c + i, d + i, d + k, c + k), RED)):
                f.append(q if s > 0 else tuple(reversed(q)))
                tone.append(t)
        out.append(named('wood' if s > 0 else 'wood2', mesh(v, f, lambda i, p, tone=tone: tone[i], angle=80, shade=(0.96, 1.06))))
    out.append(lathe([(0.765, -0.13), (0.8, -0.1), (0.8, 0.1), (0.765, 0.13)], n, INK, top=False, phase=0.5, angle=40, shade=FLAT))
    for i in range(8):
        a = 2 * math.pi * i / 8
        out.append(box((0.05, 0.12, 0.12), (0.775 * math.cos(a), 0.775 * math.sin(a), 0), GOLD, rot=(math.pi / 4, 0, a), shade=FLAT))
    glow = []
    for k in range(2):
        a = math.pi / 2 * k + math.pi / n
        ring = [(0.79 * math.cos(t) * math.cos(a), 0.79 * math.cos(t) * math.sin(a), 0.79 * math.sin(t)) for t in [2 * math.pi * i / 20 for i in range(20)]]
        glow.append(tube(ring, 0.04, 3, WHITE, closed=True, shade=FLAT))
    return out, glow


def pit(name, color, n=16, bumps=None, r=1.2):
    """Vành và lòng hố. Lòng là các vòng tối dần để đọc ra chiều sâu."""
    rings = [(1.75, 0), (1.68, 0.14), (1.45, 0.24), (1.28, 0.2), (r, 0.035), (0.92, 0.031), (0.55, 0.026), (0.001, 0.02)]
    deep = [None, None, None, 0x46304a, 0x2a1e34, 0x17111f, 0x0a070e]
    return named(name, lathe(rings, n, lambda i, p: color(i, p) if i < 3 * n else deep[i // n], bumps=bumps, top=False, angle=25, shade=FLAT))


def goal_fair(rand):
    n = 16
    out = [pit('rim_fair', lambda i, p: [(RED_D, RED_D), (RED, GOLD), (RED_L, GOLD)][i // n][i % 2], n)]
    for i in range(16):
        a = 2 * math.pi * (i + 0.5) / 16
        c, s = math.cos(a), math.sin(a)
        P = lambda r, w, z: (c * r - s * w, s * r + c * w, z)
        out.append(mesh([P(1.6, -0.2, 0.1), P(1.88, -0.27, 0.1), P(2.14, 0, 0.2), P(1.88, 0.27, 0.1), P(1.6, 0.2, 0.1)], [(0, 1, 2, 3, 4)], SAKURA if i % 2 else 0xfff2f4))
    for k, s in enumerate((-1, 1)):
        x, y = s * 1.62, 1.72
        b = [named(f'tambour{k}', lathe([(0.3, 0), (0.4, 0.14), (0.42, 0.28), (0.4, 0.42), (0.32, 0.56)], 10, lambda i, p: KEYAKI if i % 2 else KEYAKI_L, bottom=True, top=False, angle=45)),
             lathe([(0.34, 0.5), (0.345, 0.56), (0.3, 0.6), (0.13, 0.61), (0.001, 0.61)], 10, lambda i, p: (INK, HIDE, HIDE, SON)[min(3, i // 10)], top=False, angle=30)]
        put(b, (x, y, 0.3), (0.45, 0, 0))
        out += b
        out.append(named(f'foot{k}', lathe([(0.36, 0), (0.24, 0.12), (0.2, 0.36)], 6, WOOD_D, at=(x, y, 0), bottom=True, angle=30)))
        for t in (-1, 1):
            out.append(limb([(x + t * 0.3, y - 0.3, 0.83), (x - t * 0.12, y - 0.12, 0.93)], [0.03, 0.04], 4, WOOD_L))
    glow = [tube(circle(1.45, 0.25, 16), 0.055, 4, WHITE, closed=True, shade=FLAT)]
    return out, glow


def goal_fox(rand):
    n = 14
    jag = [1 + rand.uniform(-0.05, 0.07) for _ in range(n)]
    tone = [rand.choice((PURPLE_D, 0x5d3a98, PURPLE)) for _ in range(n * 3)]
    out = [pit('rim_fox', lambda i, p: tone[i], n, bumps=lambda i, j: jag[i] if j < 3 else 1)]
    # răng nanh quanh vành, chĩa lên và vào trong; chừa phía sau cho mặt cáo
    for i in range(11):
        a = math.radians(-238 + i * 29.6)
        c, s, big = math.cos(a), math.sin(a), i % 2 == 0
        out.append(limb([(c * 1.56, s * 1.56, 0.12), (c * 1.5, s * 1.5, 0.4 if big else 0.3), (c * 1.34, s * 1.34, 0.72 if big else 0.48)], [0.15, 0.11, 0], 5, CREAM))
    # mặt cáo ngả ra sau cho camera nhìn từ trên vẫn thấy; mõm đè lên vành, hố là miệng
    face = [named('face', prism([(0, 0), (0.55, 0.3), (1.05, 0.85), (0.98, 1.25), (1.12, 2.05), (0.5, 1.5), (-0.5, 1.5), (-1.12, 2.05), (-0.98, 1.25), (-1.05, 0.85), (-0.55, 0.3)], 0.2, PURPLE, shade=(0.9, 1.15)))]
    for s in (1, -1):
        m = lambda pts: [(s * x, z) for x, z in (pts if s > 0 else reversed(pts))]
        face += [prism(m([(0.08, 0.06), (0.52, 0.32), (0.98, 0.84), (0.62, 0.78), (0.24, 0.52)]), 0.1, CREAM, at=(0, -0.13, 0)),
                 prism(m([(0.7, 1.45), (0.94, 1.32), (1.03, 1.82)]), 0.06, 0xf09ab8, at=(0, -0.12, 0))]
    # sống mũi nổi, chóp mũi đen
    nose = mesh([(0, -0.46, 0.16), (0.2, -0.1, 0.3), (-0.2, -0.1, 0.3), (0.2, -0.1, 1.05), (-0.2, -0.1, 1.05), (0, -0.26, 0.95), (0, -0.1, 0.0)],
                [(0, 1, 3, 5), (0, 5, 4, 2), (5, 3, 4), (6, 1, 0), (6, 0, 2)], lambda i, p: PURPLE_L if i < 3 else CREAM, angle=15)
    face += [nose, ball(0.13, (0, -0.44, 0.2), INK, s=(1.2, 0.9, 0.9), n=6, m=4)]
    eyes = [prism([(s * x, z) for x, z in (pts if s > 0 else reversed(pts))], 0.08, WHITE, at=(0, -0.13, 0), shade=FLAT) for s in (1, -1) for pts in ([(0.28, 0.88), (0.5, 0.86), (0.82, 1.14), (0.5, 1.1)],)]
    put(face + eyes, (0, 1.42, 0.16), (-0.62, 0, 0))
    return out + face, [tube(circle(1.42, 0.27, 14), 0.055, 4, WHITE, closed=True, shade=FLAT), *eyes]


def drum_big():
    n, out, z, d = 16, [], 1.36, 0.62
    body = [named('barrel', lathe([(0.72, -d), (0.86, -d * 0.5), (0.92, 0), (0.86, d * 0.5), (0.72, d)], n, lambda i, p: KEYAKI_L if i % 2 else KEYAKI, top=False, bottom=True, angle=40)),
            named('skin', lathe([(0.76, d - 0.1), (0.77, d), (0.7, d + 0.05), (0.001, d + 0.06)], n, lambda i, p: (HIDE_D, HIDE_D, HIDE)[i // n], top=False, angle=30, shade=FLAT)),
            crest((0, 0, d + 0.055), 0.84, SON, HIDE, rot=(-math.pi / 2, 0, 0))]
    for i in range(n):
        a = 2 * math.pi * i / n
        body.append(ball(0.05, (0.80 * math.cos(a), 0.8 * math.sin(a), d - 0.16), INK, n=4, m=3))
    put(body, (0, 0, z), (math.pi / 2, 0, 0))
    out += body
    for t, s in (('l', -1), ('r', 1)):
        out += [named(f'pole_{t}', box((0.17, 0.2, 2.16), (s * 1.12, 0, 1.08), SON)), box((0.24, 1.5, 0.16), (s * 1.12, 0, 0.08), LACQ), box((0.23, 0.26, 0.3), (s * 1.12, 0, 0.3), LACQ),
                limb([(s * 1.12, -0.6, 0.12), (s * 1.12, -0.06, 0.95)], [0.06, 0.06], 4, SON_D), limb([(s * 1.12, 0.6, 0.12), (s * 1.12, 0.06, 0.95)], [0.06, 0.06], 4, SON_D),
                named(f'strap_{t}', limb([(s * 0.5, 0, 2.2), (s * 0.55, 0, 2.06)], [0.05, 0.05], 4, GOLD_D))]
    out += [named('beam', box((2.5, 0.15, 0.13), (0, 0, 2.17), SON_D)), kasagi('ridge', 1.5, 2.22, 0.2, 0.3, 0.14, LACQ, 6, 0.08)]
    return out


def build():
    b, bg = play_ball()
    a, ag = goal_fair(random.Random(71))
    f, fg = goal_fox(random.Random(72))
    return {'ball': b, 'ball_glow': bg, 'goal_fair': a, 'goal_fair_glow': ag, 'goal_fox': f, 'goal_fox_glow': fg, 'drum_big': drum_big()}
