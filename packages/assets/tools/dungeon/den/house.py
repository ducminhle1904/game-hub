"""Nội thất dinh thự cưới của cáo, tầng 3. Mặt trước quay ra +Z của game.

| Node | Gốc | Ghi chú |
|---|---|---|
| shoji, shoji_glow | giữa chân vách | vách giấy hai cánh rộng 2,6, cao 2,7, dày 0,12 m, xem được hai mặt, đặt liền nhau thành tường; glow là giấy |
| byobu | giữa chân bình phong | bình phong bốn tấm gấp khúc, rộng 3,3, cao 1,8, sâu 0,4 m: nền vàng lá, trăng đỏ, cành anh đào, sóng chàm |
| tatami | giữa đáy chiếu | chiếu 1,9 x 0,95 x 0,05 m, hai mép dài viền chàm; cạnh dài theo trục X, lát kín được |
| higanbana | giữa cụm, trên mặt đất | cụm năm bông bỉ ngạn đỏ cao 0,75 tới 1,1 m |
| kitsunebi_glow | tâm đốm lửa | lửa cáo cao 0,9 m, cả món tự sáng, vẽ bằng glow(0x2f8cff, 1.15); treo ở y từ 1 |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c4 import *

FRAME, FRAME_L, LEAFGOLD, LEAFGOLD_L, MAT, MAT_L, MAT_RIM, HIGAN, HIGAN_L = 0x6e4436, 0x8f5f48, 0xe2a83c, 0xf2c25c, 0x8a8078, 0x968c83, 0x1c2444, 0xd8283a, 0xf4584e
ON = {'sill': ['ground', 'jamb_l', 'jamb_r', 'stile'], 'lintel': ['jamb_l', 'jamb_r', 'stile'], **{f'fold{i}': ['ground', f'fold{i + 1}'] for i in range(3)}, 'mat': ['ground'], **{f'stem{i}': ['ground'] for i in range(5)}}


def shoji():
    W, H, glow = 1.3, 2.7, []
    out = [named('sill', box((2 * W, 0.12, 0.1), (0, 0, 0.05), FRAME)), named('lintel', box((2 * W, 0.12, 0.13), (0, 0, H - 0.065), FRAME)), named('stile', box((0.11, 0.1, H - 0.2), (0, 0, H / 2), FRAME))]
    out += [named(f'jamb_{t}', box((0.09, 0.12, H - 0.2), (s * (W - 0.045), 0, H / 2), FRAME)) for s, t in ((-1, 'l'), (1, 'r'))]
    for s in (-1, 1):
        cx = s * 0.63
        out += [box((1.16, 0.05, 0.5), (cx, 0, 0.34), FRAME_L), box((1.16, 0.09, 0.06), (cx, 0, 0.61), FRAME)]
        out += [box((0.03, 0.06, 1.96), (cx + dx, 0, 1.6), FRAME) for dx in (-0.3, 0, 0.3)] + [box((1.16, 0.06, 0.03), (cx, 0, z), FRAME) for z in (1.0, 1.4, 1.8, 2.2)]
        glow.append(box((1.14, 0.03, 1.94), (cx, 0, 1.61), WHITE, shade=FLAT))
    return out, glow


def byobu():
    w, H, a, out = 0.86, 1.8, 0.3, []
    for i in range(4):
        s = 1 if i % 2 else -1
        x = (i - 1.5) * w * math.cos(a)
        part = [named(f'fold{i}', box((w + 0.01, 0.05, H), (0, 0, H / 2), lambda k, p: SON_D if p.y > 0.02 else LACQ)), box((w - 0.1, 0.06, H - 0.12), (0, -0.002, H / 2), lambda k, p, i=i: SON_D if p.y > 0 else LEAFGOLD_L if i % 2 else LEAFGOLD)]
        y = -0.034
        part += waves(-w / 2 + 0.05, w / 2 - 0.05, y, 0.07, 0.19, 3)
        if i == 1:
            part.append(named('crest', disc(0.24, (0.05, y, 1.36), SON, 0.016, 12, shade=FLAT)))
        if i >= 2:  # cành anh đào vắt qua hai tấm phải
            pts = [(-0.38, 1.02), (-0.1, 1.2), (0.16, 1.24), (0.38, 1.4)] if i == 2 else [(-0.38, 1.4), (-0.12, 1.5), (0.12, 1.38), (0.32, 1.46)]
            part.append(named('crest', stroke(pts, 0.045, 0x5a3a34, at=(0, y, 0), depth=0.016, shade=FLAT)))
            for k, (px, pz) in enumerate([(pts[1][0], pts[1][1] + 0.09), (pts[2][0] + 0.06, pts[2][1] - 0.1), (pts[3][0] - 0.06, pts[3][1] + 0.1)]):
                q = [(px + 0.1 * m * math.sin(t), y - 0.014, pz + 0.1 * m * math.cos(t)) for j in range(5) for m, t in ((1, -2 * math.pi * j / 5 + 0.34), (1, -2 * math.pi * j / 5 - 0.34), (0.42, -2 * math.pi * (j + 0.5) / 5))]
                part.append(named('crest', mesh(q, [tuple(range(15))], (0xfff4f6, SAKURA, SAKURA_L)[k], shade=FLAT)))
        out += put(part, (x, 0, 0), (0, 0, s * a))
    return out


def tatami():
    w, d, n = 1.9, 0.95, 10
    v = [(-w / 2 + w * i / n, y, 0.05) for i in range(n + 1) for y in (-d / 2 + 0.05, d / 2 - 0.05)]
    return [named('mat', box((w, d, 0.045), (0, 0, 0.0225), MAT)), mesh(v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], lambda i, p: MAT_L if i % 2 else MAT, shade=FLAT)] + [box((w, 0.1, 0.052), (0, s * (d / 2 - 0.05), 0.026), MAT_RIM) for s in (-1, 1)]


def higanbana():
    """Hoa bỉ ngạn: cánh hẹp cuộn ngược, nhị dài cong vút ra ngoài, thân trần không lá."""
    r, out = random.Random(77), []
    for i, (x, y, h) in enumerate(((0, 0, 0.78), (0.3, -0.14, 0.58), (-0.3, -0.06, 0.64), (0.12, 0.26, 0.54), (-0.14, -0.3, 0.46))):
        lean = (x * 0.25, y * 0.25)
        top = Vector((x + lean[0], y + lean[1], h))
        out.append(named(f'stem{i}', limb([(x, y, 0), (x + lean[0] * 0.4, y + lean[1] * 0.4, h * 0.55), top], [0.026, 0.022, 0.03], 4, 0x6c9a52)))
        for q in out[-1].data.vertices:
            q.co.z = 0 if q.co.z < 0.01 else q.co.z
        v, f, ph = [], [], r.uniform(0, 1)
        for j in range(7):
            a = 2 * math.pi * (j + ph) / 7
            d, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
            k, q = len(v), [(0.01, 0.0, 0.022), (0.15, 0.11, 0.036), (0.25, 0.0, 0.012)]
            for rr, z, w in q:
                v += [top + d * rr + Vector((0, 0, z)) - side * w, top + d * rr + Vector((0, 0, z)) + side * w]
            for m in range(2):
                b = k + 2 * m
                f += [(b, b + 2, b + 3, b + 1), (b + 1, b + 3, b + 2, b)]
        out.append(mesh(v, f, lambda i, p: HIGAN_L if i % 4 > 1 else HIGAN, angle=30, shade=(0.9, 1.15)))
        for j in range(5):  # nhị
            a = 2 * math.pi * (j + ph + 0.5) / 5
            c, s = math.cos(a), math.sin(a)
            out.append(limb([top, top + Vector((c * 0.2, s * 0.2, 0.1)), top + Vector((c * 0.33, s * 0.33, 0.3))], [0.01, 0.009, 0.012], 3, HIGAN_L, cap=(False, True)))
    return out


def kitsunebi():
    """Đốm lửa cáo: giọt lửa chính uốn đuôi, hai lưỡi nhỏ bên cạnh."""
    flame = [limb([(0, 0, -0.34), (0, 0, -0.24), (0.02, 0, -0.06), (-0.03, 0, 0.16), (0.07, 0, 0.36), (0.02, 0, 0.56)], [0.06, 0.2, 0.25, 0.17, 0.08, 0], 7, WHITE, shade=FLAT, angle=70)]
    flame += [limb([(s * 0.16, 0, -0.16), (s * 0.27, 0.02, 0.0), (s * 0.25, 0, 0.2 + 0.07 * s)], [0.1, 0.075, 0], 5, WHITE, shade=FLAT, angle=70) for s in (-1, 1)]
    return flame


def build():
    s, sg = shoji()
    return {'shoji': s, 'shoji_glow': sg, 'byobu': byobu(), 'tatami': tatami(), 'higanbana': higanbana(), 'kitsunebi_glow': kitsunebi()}
