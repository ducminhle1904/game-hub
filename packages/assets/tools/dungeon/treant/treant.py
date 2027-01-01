"""Mộc Tinh, trùm cuối tầng 3: cây chiên đàn khô cao 6 m, có mặt. Mặt trước quay ra +Z của game, gốc ở giữa chân thân.

Cây gốc xoay (toạ độ game). "trục" = trục đứng của thân, x = z = 0. Món ghi "x2" chỉ có bản phía +X; bản phía -X là cùng
lưới với scale.x = -1, đặt ở x đối dấu, góc xoay Y và Z đổi dấu.

| Node | Cha | Đặt ở | Cử động |
|---|---|---|---|
| treant_trunk | gốc | 0, 0, 0 | thân, rễ bạnh, cành trơ. Đứng yên |
| treant_crown | gốc | 0; 4,35; -0,35 | tán lá: lắc quanh X, Z; chết thì ẩn đi, còn cành trơ |
| treant_arm x2 | gốc | 0,72; 3,55; 0,1 | tay cành: xoay Z dương là giơ lên, xoay X vung |
| treant_face | trục | 0, 0, 0 | mảng mặt ôm thân: xoay Y để trượt quanh thân tới ±70 độ. Các món dưới đây là con của nó |
| treant_brow x2 | face | 0,2; 3,56; 1,1 | mày: xoay Z 0,25 là bình thường, 0,5 là chau lại, âm là rũ xuống |
| treant_jaw | face | 0; 2,7; 0,75 | hàm dưới: xoay X từ 0 (ngậm) tới 0,35 và hạ y 0,24 (gầm) |
| treant_eyes_glow | face | 0, 0, 0 | mắt tự sáng |
| treant_heart_hole | trục | 0, 0, 0 | hốc tim: lòng tối và gờ vỏ. Xoay Y cùng mặt, hay khác góc khi tim dời chỗ |
| treant_heart_glow | heart_hole | 0; 1,28; 0,98 | tim gỗ trắng kem, tự sáng, đập bằng scale |
| treant_bark x2 | heart_hole | 0,585; 1,28; 0,92 | cánh vỏ che tim: xoay Y dương là mở, hết cỡ 1,9 |
| treant_torn | heart_hole | 0, 0, 0 | vỏ bị cọp xé: dằm gỗ tươi và ba vết cào. Hiện nó thì ẩn hai cánh vỏ |
| treant_mainroot x2 | gốc | 2,9; 0; 1,15 | rễ cái vắt trước thân che tim, hai nửa gặp nhau ở x = 0. Gãy thì xoay Z âm |
| root_hook | chân rễ | | rễ trồi hình móc cao 2,4 m, mũi cong về +Z. Camera nhìn từ trên nên quay mũi sang ngang màn hình, quay thẳng về camera thì rụt thành cục |
| furrow_a, furrow_b | giữa đoạn | | luống đất nứt 1,2 m chạy theo Z, nối đuôi cách nhau tối đa 1,2 m (khe đen dài 1,32 m nên chồng nhau); đoạn đầu chui dưới rễ bạnh, đoạn cuối dùng furrow_end |
| furrow_end | giữa | | ụ đất phồng ở đầu luống, đặt ngoài mép vòng báo |
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1]))
from _c3 import *

BARK, BARK_L, BARK_D, BARK_DD = 0x86746a, 0xab9a8a, 0x61524c, 0x140e12
FRESH, FRESH_L, CREAM, MOSS, TOOTH = 0xd9c39c, 0xf0e0bd, 0xfff2d6, 0x67705a, 0xe8dcc0
LEAF, LEAF_L, LEAF_D = 0x5f6b55, 0x858d6a, 0x475248
SOIL, SOIL_L, SOIL_D = 0x75655a, 0x948274, 0x231a1c
R = 0.93                                   # bán kính thân ở tầm mặt và tim
HEART, HOLE_W, HOLE_H = 1.28, 0.6, 0.57      # tâm tim, nửa rộng (rad) và nửa cao của hốc
SHOULDER, CROWN, ROOT = (0.72, -0.1, 3.55), (0, 0.35, 4.35), (2.9, -1.15, 0)
BROW, JAW = (0.2, -1.1, 3.56), (0, -0.75, 2.7)

ON = {'trunk': ['ground'], 'bough0': ['trunk'], 'bough1': ['trunk'], 'bough2': ['trunk'], 'bough3': ['trunk'], 'flare0': ['trunk'], 'flare3': ['trunk'],
      'upper_arm': ['palm'], 'palm': ['claw0', 'claw1', 'claw2', 'claw3'], 'nose': ['mask'], 'lip': ['mask'], 'hook': ['collar0', 'collar2'], 'brow': ['tuft'], 'chin': ['lowlip']}


def polar(a, r, z):
    """Điểm quanh trục thân, a = 0 là chính diện, dương về +X."""
    return (r * math.sin(a), -r * math.cos(a), z)


def bark(rand, k=0.12):
    tones = [lin(BARK), [x * (1 + k) for x in lin(BARK)], [x * (1 - k) for x in lin(BARK)], lin(BARK_L), lin(BARK_D)]
    return lambda i, p: tones[rand.randrange(5)]


def local(parts, at):
    """Đổi về toạ độ quanh gốc xoay `at`."""
    for o in parts:
        for v in o.data.vertices:
            v.co -= Vector(at)
    return parts


def trunk(rand):
    n = 16
    rings = [(0, 1.42), (0.3, 1.16), (0.75, 1.0), (1.5, 0.92), (2.3, 0.9), (3.1, 0.92), (3.7, 1.0), (4.15, 0.9), (4.5, 0.5)]
    off = [rand.uniform(-0.05, 0.05) for _ in range(n)]
    v, f = [], []
    for j, (z, r) in enumerate(rings):
        for i in range(n):
            a = 2 * math.pi * i / n
            k = r * (1 + (0.055 if i % 2 else -0.045) + off[i] * 0.5) + (0.16 * math.cos(a * 4 + 0.6) if j == 0 else 0)
            v.append((k * math.sin(a), -k * math.cos(a), z + (rand.uniform(-0.06, 0.06) if 0 < j < 8 else 0)))
    for j in range(len(rings) - 1):
        for i in range(n):
            f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    f.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    out = [named('trunk', mesh(v, f, bark(rand), angle=14, shade=(0.72, 1.1)))]
    # rễ bạnh quanh gốc, chừa chính diện cho rễ cái
    for k, (a, l) in enumerate(((0.75, 1.7), (1.5, 2.1), (2.3, 1.6), (3.1, 1.3), (-2.3, 1.7), (-1.5, 2.2), (-0.7, 1.6))):
        b = a + rand.uniform(-0.25, 0.25)
        pts = [polar(a, 0.85, 0.72), polar(a, 1.3, 0.38), polar((a + b) / 2, 1.3 + l * 0.45, 0.2), polar(b, 1.3 + l * 0.8, 0.1), polar(b + 0.1, 1.3 + l, -0.06)]
        out.append(named(f'flare{k}', limb(pts, [0.34, 0.31, 0.2, 0.12, 0], 5, bark(rand), angle=20, shade=(0.8, 1.1))))
    # cành trơ: vẫn còn khi tán rụng
    def bough(name, pts, r):
        out.append(named(name, limb(pts, [r, r * 0.8, r * 0.5, 0.02], 6, bark(rand), angle=20)))
    bough('bough0', [(-0.35, 0.1, 4.1), (-0.85, 0.2, 4.7), (-1.5, 0.35, 5.1), (-2.0, 0.3, 5.65)], 0.36)
    bough('bough1', [(0.35, 0.15, 4.1), (0.75, 0.35, 4.75), (1.45, 0.5, 5.15), (1.85, 0.65, 5.75)], 0.36)
    bough('bough2', [(0, 0.3, 4.2), (0.1, 0.75, 4.85), (-0.15, 1.15, 5.3), (0.05, 1.6, 5.7)], 0.34)
    bough('bough3', [(0, -0.05, 4.3), (-0.12, 0.0, 4.95), (0.18, 0.1, 5.45), (0.1, 0.2, 5.95)], 0.3)
    for p, q, e in (((-1.0, 0.24, 4.82), (-1.15, -0.3, 5.1), (-1.5, -0.6, 5.5)), ((1.1, 0.42, 4.95), (1.4, 0.0, 5.3), (1.5, -0.35, 5.75)), ((-0.05, 0.02, 5.1), (-0.5, -0.1, 5.45), (-0.65, -0.1, 5.85))):
        out.append(limb([p, q, e], [0.13, 0.08, 0.01], 4, bark(rand), angle=20))
    # bướu gỗ, rêu bám
    for a, z, s in ((2.0, 2.4, 0.3), (-2.2, 1.5, 0.34), (1.45, 1.1, 0.24), (-1.3, 3.0, 0.22)):
        out.append(ball(s, polar(a, 0.86, z), bark(rand), s=(1, 1, 1.15), n=7, m=4, jag=0.1, rand=rand))
    for a, z, s in ((-1.05, 0.5, 0.42), (1.9, 3.72, 0.4), (2.9, 1.0, 0.45)):
        out.append(ball(s, polar(a, 0.96, z), MOSS, s=(1, 1, 0.5), n=7, m=4, jag=0.15, rand=rand))
    return out


def crown(rand):
    """Tán thưa, lệch ra sau để không che mặt khi nhìn từ trên."""
    out = []
    for x, y, z, r, c in ((0.0, 0.5, 5.35, 1.0, LEAF), (-1.45, 0.35, 5.15, 0.82, LEAF_D), (1.5, 0.55, 5.2, 0.85, LEAF), (-0.65, 1.25, 5.0, 0.85, LEAF_D), (0.8, 1.35, 5.05, 0.8, LEAF_D), (-0.75, -0.05, 5.55, 0.55, LEAF_L), (0.85, 0.1, 5.6, 0.52, LEAF_L), (-2.05, -0.05, 4.85, 0.45, LEAF), (2.1, 0.1, 4.9, 0.47, LEAF_D)):
        o = ball(r, (x, y, z), vary(c, rand, 0.14), s=(1.1, 1.0, 0.62), n=8, m=5, jag=0.16, rand=rand, shade=(0.62, 1.2))
        out.append(o)
    # dây leo khô rủ hai bên mặt
    for x, y, z, l in ((-1.7, -0.25, 4.85, 1.1), (1.75, -0.1, 4.9, 1.3), (-2.15, 0.1, 4.7, 0.8), (1.2, -0.25, 5.1, 0.75)):
        out.append(limb([(x, y, z), (x + 0.05, y - 0.03, z - l * 0.5), (x - 0.03, y, z - l)], [0.05, 0.045, 0], 4, LEAF_D))
        for t in (0.4, 0.75):
            out.append(leaf((x + 0.05 * (1 - abs(t - 0.5) * 2), y - 0.03 * min(1, t * 2), z - l * t), rand.uniform(0, 6.28), -0.6, 0.34, 0.16, LEAF_L))
    return local(out, CROWN)


def arm():
    """Tay cành phía +X, thế nghỉ: khuỷu ra ngoài, bàn tay vuốt đưa về trước."""
    rand = random.Random(73)
    s = Vector(SHOULDER)
    P = [s + Vector(p) for p in ((-0.25, 0.1, -0.05), (0.35, -0.05, 0.12), (1.15, -0.2, 0.22), (1.65, -0.65, -0.3), (1.75, -1.1, -0.95))]
    out = [named('upper_arm', limb(P, [0.38, 0.38, 0.3, 0.28, 0.25], 7, bark(rand), angle=20)),
           named('palm', ball(0.38, P[4] + Vector((0, -0.05, -0.1)), bark(rand), s=(1.1, 0.8, 1), n=7, m=4, jag=0.12, rand=rand))]
    c = P[4] + Vector((0, -0.06, -0.15))
    for k, (dx, dy, t) in enumerate(((-0.36, -0.12, 1.05), (-0.13, -0.34, 1.3), (0.16, -0.3, 1.3), (0.4, -0.02, 1.1))):
        out.append(named(f'claw{k}', limb([c, c + Vector((dx, dy, -0.22)) * t, c + Vector((dx * 1.5, dy * 1.7, -0.55)) * t, c + Vector((dx * 1.1, dy * 1.9, -0.95)) * t], [0.15, 0.13, 0.09, 0], 5, lambda i, p: lin(BARK_D if p.z > c.z - 0.5 else FRESH), angle=25)))
    for q, e, r in ((P[2], (0.35, 0.2, 0.55), 0.12), (P[1], (0.05, 0.25, 0.5), 0.1), (P[3], (0.45, 0.05, 0.12), 0.09)):
        out.append(limb([q, q + Vector(e) * 0.6, q + Vector(e) + Vector((0.05, 0, 0.1))], [r, r * 0.65, 0], 5, bark(rand), angle=20))
    out.append(ball(0.3, P[2] + Vector((-0.05, 0.02, 0.17)), MOSS, s=(1.2, 0.9, 0.5), n=6, m=4, jag=0.12, rand=rand))
    return local(out, SHOULDER)


def face(rand):
    """Mảng mặt: lưới cong ôm thân, đẩy lồi gò má và trán, khoét hốc mắt và miệng."""
    A, zs = [-0.88, -0.66, -0.46, -0.27, -0.1, 0.1, 0.27, 0.46, 0.66, 0.88], [1.98, 2.25, 2.5, 2.72, 2.95, 3.18, 3.42, 3.62, 3.86]
    bulge = [
        [0, 0, 0, .02, .02, .02, .02, 0, 0, 0],
        [0, .04, .06, .06, .06, .06, .06, .06, .04, 0],
        [0, .09, .0, -.14, -.16, -.16, -.14, .0, .09, 0],
        [0, .13, .06, -.06, -.1, -.1, -.06, .06, .13, 0],
        [0, .15, .2, .16, .14, .14, .16, .2, .15, 0],
        [0, .09, .02, -.02, .16, .16, -.02, .02, .09, 0],
        [0, .1, .0, -.04, .15, .15, -.04, .0, .1, 0],
        [0, .15, .24, .25, .2, .2, .25, .24, .15, 0],
        [0, .03, .06, .07, .07, .07, .07, .06, .03, 0]]
    n, v, f = len(A), [], []
    for z, row in zip(zs, bulge):
        for i, (a, b) in enumerate(zip(A, row)):
            v.append(polar(a, R + 0.05 + b * 1.1 - (0.12 if i in (0, n - 1) else 0), z))
    for j in range(len(zs) - 1):
        for i in range(n - 1):
            f.append((j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i))
    dark = {(1, 3), (1, 4), (1, 5), (2, 2), (2, 3), (2, 4), (2, 5), (2, 6), (1, 2), (1, 6), (5, 2), (5, 6), (4, 2), (4, 6), (5, 1), (5, 7)}
    tone = bark(rand)
    out = [named('mask', mesh(v, f, lambda i, p: lin(BARK_DD) if (i // (n - 1), i % (n - 1)) in dark else tone(i, p), angle=22, shade=(0.9, 1.12)))]
    # mũi khoằm, môi trên, răng dằm
    out.append(named('nose', limb([(0, -1.05, 3.52), (0, -1.22, 3.24), (0, -1.33, 3.02), (0, -1.08, 2.93)], [0.09, 0.12, 0.16, 0.08], 5, BARK_L, angle=25)))
    lip = [polar(a, R + 0.1, 2.82 + 0.1 * math.cos(a * 2.6) - 0.06) for a in (-0.72, -0.4, 0, 0.4, 0.72)]
    out.append(named('lip', limb(lip, [0.05, 0.09, 0.1, 0.09, 0.05], 5, BARK_L, angle=25)))
    for a, l in ((-0.48, 0.24), (-0.28, 0.17), (-0.1, 0.2), (0.13, 0.16), (0.3, 0.2), (0.5, 0.24)):
        p = Vector(polar(a, R + 0.13, 2.8))
        out.append(limb([p, p + Vector((0, 0, -l))], [0.075, 0], 4, TOOTH, angle=20))
    return out


def eyes():
    """Mắt hạnh xếch, ngả lên trên cho camera nhìn từ cao thấy."""
    out = []
    for s in (-1, 1):
        pts = []
        for a, z in ((0.17, 3.1), (0.33, 3.03), (0.55, 3.17), (0.6, 3.37), (0.38, 3.34)):
            x, y, zz = polar(s * a, R + 0.15 - (z - 3.1) * 0.2, z)
            pts.append((x, y, zz))
        out.append(sheet(pts[::s], WHITE, 0.06, shade=(1, 1)))
    return out


def brow():
    rand = random.Random(75)
    x, y, z = BROW
    P = [(x - 0.08, y - 0.06, z - 0.04), (x + 0.12, y - 0.03, z + 0.04), (x + 0.36, y + 0.12, z + 0.12), (x + 0.58, y + 0.34, z + 0.22)]
    out = [named('brow', limb(P, [0.1, 0.16, 0.14, 0.03], 6, bark(rand), angle=22)), named('tuft', ball(0.17, (x + 0.28, y + 0.07, z + 0.2), MOSS, s=(1.5, 0.9, 0.7), n=7, m=4, jag=0.15, rand=rand))]
    out.append(leaf((x + 0.44, y + 0.2, z + 0.18), -0.2, 0.5, 0.42, 0.16, LEAF_L))
    return local(out, BROW)


def jaw():
    rand = random.Random(76)
    low = [polar(a, R + (0.34 if abs(a) < 0.5 else 0.2), 2.36 + 0.12 * (1 - math.cos(a * 1.6))) for a in (-0.66, -0.36, 0, 0.36, 0.66)]
    out = [named('lowlip', limb(low, [0.07, 0.14, 0.15, 0.14, 0.07], 6, BARK_L, angle=22)),
           named('chin', ball(0.34, (0, -1.08, 2.14), bark(rand), s=(1.25, 0.72, 0.8), n=8, m=5, jag=0.08, rand=rand))]
    for a, l in ((-0.4, 0.3), (-0.15, 0.2), (0.12, 0.22), (0.4, 0.3)):
        p = Vector(polar(a, R + 0.36, 2.44))
        out.append(limb([p, p + Vector((0, 0, l))], [0.095, 0], 4, TOOTH, angle=20))
    # râu rễ
    for x, l, b in ((-0.46, 0.42, -0.06), (-0.36, 0.3, 0.05), (0.38, 0.32, -0.05), (0.47, 0.45, 0.06)):
        out.append(limb([(x, -1.0, 2.24), (x + b, -1.12, 2.2 - l * 0.55), (x - b * 0.3, -1.06, 2.2 - l)], [0.08, 0.05, 0], 4, BARK_L, angle=25))
    return local(out, JAW)


def ellipse(k, r, n=12, jag=None):
    return [polar(HOLE_W * k * math.sin(2 * math.pi * i / n) * (jag[i] if jag else 1), r, HEART + HOLE_H * k * math.cos(2 * math.pi * i / n) * (jag[i] if jag else 1)) for i in range(n)]


def hole(rand):
    n = 12
    rim, mid, back = ellipse(1.12, R + 0.03), ellipse(1.0, R + 0.17), ellipse(0.8, R + 0.02)
    v = rim + mid + back + [polar(0, R - 0.02, HEART)]
    f = [(i, i + n, (i + 1) % n + n, (i + 1) % n)[::-1] for i in range(n)] + [(i + n, i + 2 * n, (i + 1) % n + 2 * n, (i + 1) % n + n)[::-1] for i in range(n)] + [(i + 2 * n, 3 * n, (i + 1) % n + 2 * n)[::-1] for i in range(n)]
    f = [tuple(reversed(q)) for q in f]
    tone = bark(rand)
    o = named('rim', mesh(v, f, lambda i, p: tone(i, p) if i < n else lin(BARK_D) if i < 2 * n else lin(BARK_DD), angle=25, shade=(0.9, 1.1)))
    return [o]


def heart():
    """Tim gỗ: hạt hai thuỳ có gân nổi, gốc ở tâm."""
    o = ball(0.4, (0, 0, 0), CREAM, s=(0.92, 0.62, 1.05), n=10, m=7, angle=30, shade=(0.9, 1))
    for v in o.data.vertices:
        if v.co.z > 0:
            v.co.z -= 0.16 * max(0, 1 - abs(v.co.x) / 0.2) * (v.co.z / 0.47)
        else:
            v.co.x *= 1 + v.co.z * 0.9
    out = [o]
    for s, e in ((-1, (-0.3, 0.03, 0.44)), (1, (0.28, 0.03, 0.46))):
        out.append(limb([(s * 0.12, 0.02, 0.3), (s * 0.2, 0.05, 0.42), e], [0.09, 0.07, 0.04], 5, CREAM, angle=30, shade=(1, 1)))
    return out


def door():
    """Cánh vỏ +X: mép ngoài là bản lề, mép trong khít với cánh kia ở x = 0."""
    rand = random.Random(77)
    zs = [-0.66, -0.4, -0.13, 0.13, 0.4, 0.66]
    inner, width = [0] * 6, [0.3, 0.56, 0.68, 0.68, 0.56, 0.3]
    v, f, m = [], [], 4
    for r in (R + 0.33, R + 0.17):
        for z, a, w in zip(zs, inner, width):
            for k in range(m):
                t = k / (m - 1)
                v.append(polar(a + (w - a) * t, r + (0.04 * math.sin(t * 3.1) + (0.03 if k % 2 else 0) if r > R + 0.2 else -0.05 * t), HEART + z))
    b = len(zs) * m
    for j in range(len(zs) - 1):
        for k in range(m - 1):
            q = (j * m + k, j * m + k + 1, (j + 1) * m + k + 1, (j + 1) * m + k)
            f += [q, tuple(b + i for i in reversed(q))]
        for k, flip in ((0, True), (m - 1, False)):
            q = (j * m + k, j * m + k + b, (j + 1) * m + k + b, (j + 1) * m + k)
            f.append(q if not flip else tuple(reversed(q)))
    for j, flip in ((0, False), (len(zs) - 1, True)):
        for k in range(m - 1):
            q = (j * m + k, j * m + k + b, j * m + k + 1 + b, j * m + k + 1)
            f.append(q if not flip else tuple(reversed(q)))
    tone = bark(rand)
    o = named('door', mesh(v, f, lambda i, p: lin(BARK_D) if abs(p.z - HEART) > 0.64 else [c * 1.35 for c in tone(i, p)] if math.hypot(p.x, p.y) > R + 0.28 else lin(FRESH), angle=20, shade=(0.85, 1.1)))
    out = [o, limb([polar(0.2, R + 0.34, HEART - 0.52), polar(0.3, R + 0.4, HEART), polar(0.18, R + 0.34, HEART + 0.52)], [0.03, 0.07, 0.03], 4, BARK_L, angle=25)]
    return local(out, HINGE)


HINGE = (0.585, -0.92, HEART)


def torn(rand):
    """Vỏ bị xé: dằm tươi tua tủa quanh hốc, ba vết cào chéo."""
    out, n = [], 16
    for i in range(n):
        a = 2 * math.pi * i / n + rand.uniform(-0.1, 0.1)
        k0, k1, l = rand.uniform(0.92, 1.05), rand.uniform(1.25, 1.75), rand.uniform(0.25, 0.5)
        p0, p1 = polar(HOLE_W * k0 * math.sin(a), R + 0.1, HEART + HOLE_H * k0 * math.cos(a)), polar(HOLE_W * k1 * math.sin(a), R + 0.1 + l, HEART + HOLE_H * k1 * math.cos(a))
        out.append(limb([p0, p1], [rand.uniform(0.09, 0.14), 0], 4, FRESH_L if i % 3 else FRESH, angle=20, flat=0.5))
    for k in range(3):
        z = HEART + 0.9 - k * 0.3
        pts = [polar(0.62 + k * 0.1, R + 0.1, z + 0.25), polar(0.95 + k * 0.08, R + 0.12, z - 0.15), polar(1.3 + k * 0.05, R + 0.06, z - 0.62)]
        out.append(limb(pts, [0, 0.085, 0], 4, FRESH_L, angle=20))
    return out


def mainroot():
    """Nửa +X của rễ cái: từ đất vồng lên ngang tim, đầu trong gãy lởm chởm."""
    rand = random.Random(78)
    X, Y, Z = ROOT
    P = [(X + 0.25, Y + 0.1, -0.15), (X - 0.1, Y - 0.05, 0.35), (X - 0.85, Y - 0.25, 0.95), (1.1, -1.55, 1.22), (0.45, -1.62, 1.38), (0.02, -1.63, 1.43)]
    out = [named('mainroot', limb(P, [0.26, 0.34, 0.4, 0.42, 0.4, 0.38], 8, bark(rand), cap=(False, True), angle=20, shade=(0.8, 1.12)))]
    for i in range(4):
        a = i * 1.57 + 0.5
        p = Vector((0.08, -1.63 + 0.2 * math.cos(a), 1.43 + 0.2 * math.sin(a)))
        out.append(limb([p, p + Vector((-0.3 - 0.08 * (i % 2), 0.02, 0))], [0.12, 0], 4, FRESH, angle=20))
    for q, e, r in ((P[3], (0.1, -0.35, 0.4), 0.12), (P[2], (0.35, -0.25, 0.35), 0.11), (P[2], (-0.1, -0.5, -0.5), 0.13)):
        q = Vector(q)
        out.append(limb([q, q + Vector(e) * 0.65, q + Vector(e) * 1.2 + Vector((0.08, 0, 0))], [r, r * 0.6, 0], 5, bark(rand), angle=20))
    out.append(ball(0.3, (1.5, -1.48, 1.42), MOSS, s=(1.3, 0.9, 0.5), n=7, m=4, jag=0.14, rand=rand))
    return local(out, ROOT)


def hook(rand):
    P = [(0, 0.3, -0.35), (0, 0.24, 0.35), (0.03, 0.2, 1.0), (0.0, 0.05, 1.62), (-0.03, -0.3, 2.1), (0, -0.78, 2.28), (0, -1.15, 2.02), (0, -1.28, 1.62)]
    out = [named('hook', limb(P, [0.36, 0.33, 0.28, 0.25, 0.21, 0.16, 0.1, 0], 7, lambda i, p: [x * rand.uniform(0.88, 1.12) for x in lin(FRESH if p.y < -0.95 else BARK_L if rand.random() < 0.3 else BARK)], cap=(False, False), angle=20, shade=(0.75, 1.12)))]
    for z, a, l in ((0.75, 1.3, 0.34), (1.15, -1.4, 0.34), (1.6, 1.6, 0.28), (1.9, -1.5, 0.24)):
        y = 0.22 if z < 1.2 else 0.05 if z < 1.7 else -0.1
        out.append(limb([(0.18 * math.sin(a), y, z), ((0.24 + l) * math.sin(a), y - 0.04, z + 0.2)], [0.1, 0], 4, FRESH, angle=20))
    for i in range(7):
        a = i * 0.9 + 0.2
        s = rand.uniform(0.28, 0.44)
        out.append(named(f'collar{i}', rock(rand, (0.38 * math.cos(a), 0.24 + 0.38 * math.sin(a), -0.08), (s, s, s * 0.75), vary(SOIL if i % 2 else SOIL_L, rand), n=5, m=3)))
    return out


def clod(rand, x, y, s, h):
    """Cục đất: chóp năm cạnh đỉnh lệch, không đáy."""
    n, a0 = 5, rand.uniform(0, 6.28)
    v = [(x + s * rand.uniform(0.8, 1.15) * math.cos(a0 + 2 * math.pi * i / n), y + s * rand.uniform(0.8, 1.15) * math.sin(a0 + 2 * math.pi * i / n), -0.03) for i in range(n)]
    v.append((x + rand.uniform(-0.3, 0.3) * s, y + rand.uniform(-0.3, 0.3) * s, h))
    return mesh(v, [(i, (i + 1) % n, n) for i in range(n)], vary(SOIL_L if rand.random() < 0.45 else SOIL, rand, 0.15), angle=12, shade=(0.8, 1.15))


def furrow(rand):
    """1,2 m: hai bờ đất cày kẹp một khe đen. Dưới 75 tam giác."""
    L = 1.2
    wide = [0.15, rand.uniform(0.1, 0.24), rand.uniform(0.1, 0.24), 0.15]
    wob = [0, rand.uniform(-0.09, 0.09), rand.uniform(-0.09, 0.09), 0]
    v = [(w + s * k, y, 0.02) for y, w, k in zip([-0.66, -0.25, 0.22, 0.66], wob, wide) for s in (-1, 1)]
    out = [mesh(v, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(3)], SOIL_D, shade=(1, 1))]
    for s in (-1, 1):
        for k in range(5):
            y = -L / 2 + (k + 0.5) * L / 5 + rand.uniform(-0.04, 0.04)
            out.append(clod(rand, s * (0.33 + rand.uniform(-0.05, 0.06)), y, rand.uniform(0.15, 0.22), rand.uniform(0.16, 0.3)))
    return out


def furrow_end(rand):
    out = [clod(rand, 0, 0, 0.42, 0.42)]
    for i in range(7):
        a = i * 0.9
        out.append(clod(rand, 0.48 * math.cos(a), 0.48 * math.sin(a), rand.uniform(0.18, 0.27), rand.uniform(0.18, 0.32)))
    return out


def build():
    r = lambda k: random.Random(k)
    return {'treant_trunk': trunk(r(71)), 'treant_crown': crown(r(72)), 'treant_arm': arm(), 'treant_face': face(r(74)), 'treant_brow': brow(), 'treant_jaw': jaw(),
            'treant_eyes_glow': eyes(), 'treant_heart_hole': hole(r(79)), 'treant_heart_glow': heart(), 'treant_bark': door(), 'treant_torn': torn(r(80)),
            'treant_mainroot': mainroot(), 'root_hook': hook(r(81)), 'furrow_a': furrow(r(82)), 'furrow_b': furrow(r(83)), 'furrow_end': furrow_end(r(84))}
