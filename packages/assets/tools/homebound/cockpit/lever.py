"""Cần phát lệnh phóng tàu của Hải Âu và bệ của nó. Mẫu thật: cần ga máy bay, cần bẻ ghi tàu hoả (hai má tròn, tay nhả chốt kéo ty dọc cần).

Gốc ở trục xoay của cần, sàn ở z = -0,90, tường ở y = +0,12. Game xoay `lever` quanh trục X chừng 2 độ. Mét.
| Khối lớn  | rộng × cao × sâu   | chạm vào           | màu        |
| đế        | 0,66 × 0,06 × 0,40 | sàn                | cao su     |
| thân tủ   | 0,60 × 0,62 × 0,33 | đế                 | xám sáng   |
| nắp       | 0,70 × 0,07 × 0,42 | thân               | vàng       |
| hai má    | đĩa r 0,16 dày 0,11 | đế má trên nắp    | vàng       |
| moay ơ    | trụ r 0,115        | trục của bệ        | xám sẫm    |
| cần       | dài 0,72           | moay ơ, tay nắm    | xám sáng   |
| tay nắm T | dài 0,56, ⌀0,14    | đầu cần            | đỏ, vàng   |
Chi tiết bệ: mặt tủ xanh viền thép (nhãn cảnh báo có băng keo viết tay dán đè, ba đèn, núm chìa khoá), dải sọc, vành má, ốc trục,
nấc chặn xanh và đỏ ở hai đầu hành trình cần, tấm lưng có khe gió, giắc và dây điện.
Chi tiết cần: ống xếp, vòng khoá thép, khối giữa hai ốc, gờ tay nắm, nút đỏ, tay nhả chốt vàng, ty và chốt cài lên vành má,
thẻ đỏ "tháo trước khi bay" treo ở đầu trái tay nắm. Trục cần để trống.
"""
from _kit import *

ORANGE, CREAM, NAVY, NAVY_L, RED, YELLOW, TEAL = 0xe8833a, 0xefe2c4, 0x2b457a, 0x34548c, 0xd9503f, 0xf2c14e, 0x4fc3c0
SHELL, HUB, RUBBER, BODY, GREEN = 0x8e98ad, 0x6d7890, 0x363c4c, 0xa6b1c8, 0x5fc46a

FLOOR, MID = -0.9, -0.09                      # sàn, tâm nắp theo y
FRONT, BACK = -0.235, 0.09                  # mặt trước, lưng thân tủ
CY, CZ, R = -0.045, -0.04, 0.16               # tâm và bán kính má
TIP = Vector((0, -0.21, 0.69))                # tâm tay nắm
DIR = TIP.normalized()
OUT = Vector((0, -DIR.z, DIR.y))                # vuông góc với cần, về phía người chơi


def along(s):
    """Điểm trên trục cần, cách trục xoay s mét."""
    return DIR * s


def shaft():
    """Phần xoay."""
    hub = on(turned([(0.095, 0), (0.115, 0.016), (0.115, 0.098), (0.095, 0.114)], HUB, 28), (-0.057, 0, 0), 'right')
    rod = sweep([along(0.02), along(0.68)], lambda t: 0.055 - 0.015 * t, SHELL, 14)
    boot = bellows(4, 0.07, 0.055, along(0.155), along(0.29), RUBBER, 16)
    collars = [sweep([along(a), along(b)], r, c, 16, angle=40) for a, b, r, c in (
        (0.138, 0.162, 0.066, STEEL), (0.282, 0.302, 0.06, STEEL), (0.405, 0.455, 0.062, STEEL), (0.47, 0.5, 0.054, YELLOW))]
    o = [hub, rod, boot] + collars

    # tay nắm chữ T: dài và mảnh, dày hơn là thành cái búa
    x, y, z = TIP
    block = rbox((0.13, 0.142, 0.142), TIP, SHELL, 0.034, 2)
    grips = [grip((s * 0.06, y, z), (s * 0.205, y, z), 0.057, RED, 4, 20, 1.13) for s in (-1, 1)]
    rings, caps = [], []
    for s, f in ((1, 'right'), (-1, 'left')):
        rings += on(turned([(0.062, 0), (0.074, 0.006), (0.074, 0.018), (0.062, 0.024)], STEEL, 24), (s * 0.18, y, z), f)
        caps += on(turned([(0.064, 0), (0.071, 0.01), (0.071, 0.046), (0.06, 0.062), (0.035, 0.07), (0.001, 0.071)], YELLOW, 24, angle=50), (s * 0.2, y, z), f)
    o += [block] + grips + rings + caps
    o += on(screws([(0, 0.034), (0, -0.034)], 0.019), (0, y - 0.071, z))
    o += on(button(r=0.022, color=RED), (0.268, y, z), 'right')
    # tay nhả chốt: bóp thanh vàng lên tay nắm thì ty kéo chốt khỏi vành má
    out = lambda s, d: along(s) + OUT * d
    lean = (math.asin(-DIR.y), 0, 0)
    o += [sweep([out(0.6, 0.09) + Vector((x, 0, 0)) for x in (-0.118, -0.108, 0.108, 0.118)], lambda t: (0.012, 0.0185, 0.0185, 0.012)[round(t * 3)], YELLOW, 12),
          sweep([out(0.13, 0.086), out(0.6, 0.09)], 0.0115, tint(STEEL, 1.25), 8), rbox((0.05, 0.034, 0.05), out(0.592, 0.088), SHELL, 0.01, 1, rot=lean),
          rbox((0.036, 0.075, 0.034), out(0.43, 0.066), STEEL, 0.008, 1, rot=lean), rbox((0.215, 0.036, 0.052), out(0.135, 0.086), SHELL, 0.01, 1, rot=lean)]
    return o + tag(), [rod]


def tag():
    """Thẻ "tháo trước khi bay": vòng dây thép ôm vòng thép đầu trái, luồn qua lỗ thẻ."""
    x, y, z = -0.192, TIP.y, TIP.z
    loop = [(x, y + 0.08 * math.cos(math.radians(a)), z + 0.08 * math.sin(math.radians(a))) for a in range(-50, 231, 20)]
    loop += [(x, y - 0.026, z - 0.099), (x, y - 0.006, z - 0.127), (x, y + 0.006, z - 0.127), (x, y + 0.026, z - 0.099)]
    card = [plate(0.085, 0.17, 0.008, RED, 0.018, 0.002, z=-0.085, y=0.004),
            turned([(0.015, 0), (0.015, 0.002)], DARK, 12, 0, -0.022, -0.004),
            dash(-0.026, -0.072, 0.026, -0.072, 0.012, CREAM, -0.004), dash(-0.026, -0.108, 0.012, -0.108, 0.012, CREAM, -0.004)]
    return [sweep(loop, 0.007, STEEL, 6, closed=True)] + on(card, (x, y, z - 0.104), roll=6)


def cabinet():
    """Đế, tủ, nắp."""
    foot = rbox((0.66, 0.4, 0.06), (0, -0.1, FLOOR + 0.03), RUBBER, 0.014, 1)
    body = rbox((0.6, BACK - FRONT, 0.62), (0, (FRONT + BACK) / 2, -0.53), BODY, 0.05, 2)
    lid = rbox((0.7, 0.42, 0.07), (0, MID, -0.185), YELLOW, 0.025, 2)
    o = [foot, body, lid]
    for x, y in ((-0.308, -0.275), (0.308, -0.275)):
        o += on(screw(r=0.016), (x, y, FLOOR + 0.06), 'top')
    o += on(hazard(0.5, 0.05, 0.006, 8), (0, FRONT, -0.305))

    face = [plate(0.49, 0.4, 0.012, NAVY_L, 0.03, 0.004, 1, 4), frame(0.51, 0.42, 0.022, 0.022, STEEL, 0.04, 4)]
    # nhãn cảnh báo rộng cả mặt: tam giác dấu than, hai vạch dày
    face += [plate(0.42, 0.175, 0.006, CREAM, 0.02, 0.002, z=0.092, y=-0.012),
             extrude([(-0.19, 0.03), (-0.05, 0.03), (-0.12, 0.158)], 0.004, YELLOW, -0.018),
             dash(-0.12, 0.116, -0.12, 0.072, 0.02, DARK, -0.022), dash(-0.12, 0.059, -0.12, 0.04, 0.02, DARK, -0.022),
             dash(-0.015, 0.128, 0.165, 0.128, 0.028, NAVY, -0.018)]
    # ai đó dán đè lời nhắc viết tay lên nhãn
    face += tape(0.23, 0.07, 0.085, 0.058, -0.018, color=TEAL, ink=NAVY, seed=5, roll=5)
    for i, c in enumerate((RED, YELLOW, 0x7dff8a)):
        face += led(-0.165 + i * 0.092, -0.1, 0.026, c, -0.012)
    # núm chìa khoá, chìa cắm dựng đứng
    kx, kz = 0.15, -0.1
    face += [turned([(0.074, 0), (0.074, 0.014), (0.06, 0.024)], STEEL, 24, kx, kz, -0.012),
             turned([(0.042, 0.022), (0.042, 0.028), (0.034, 0.032)], RUBBER, 20, kx, kz, -0.012),
             rbox((0.022, 0.028, 0.088), (kx, -0.05, kz), CREAM, 0.008, 1)]
    o += on(face, (0, FRONT, -0.58))

    # lưng: tấm, khe gió, bốn ốc
    back = [plate(0.46, 0.46, 0.012, tint(SHELL, 0.88), 0.03, 0.004)] + vents(0.26, 4, 0.04, 0, -0.08, -0.012) + screws([(-0.195, -0.195), (0.195, 0.195)], 0.015, y=-0.012)
    o += on(back, (0, BACK, -0.53), 'back')
    # hông: giắc và dây điện bên phải
    o += on(turned([(0.038, -0.004), (0.038, 0.016), (0.026, 0.03)], STEEL, 14), (0.3, MID, -0.66), 'right')
    o.append(pipe([(0.32, MID, -0.66), (0.338, MID, -0.69), (0.33, MID, -0.77), (0.312, MID, -0.842)], 0.015, RUBBER, 6, 3))
    return o, [foot, body, lid]


def cheeks():
    """Hai má tròn, trục, nấc chặn hai đầu hành trình và ba vạch giữa."""
    o = [sweep([(-0.18, 0, 0), (0.18, 0, 0)], 0.026, STEEL, 10)]
    for s, f in ((1, 'right'), (-1, 'left')):
        o.append(rbox((0.135, 0.25, 0.06), (s * 0.115, CY, -0.128), tint(YELLOW, 0.8), 0.015, 2))
        o += on(turned([(R - 0.014, 0), (R, 0.014), (R, 0.096), (R - 0.014, 0.11)], YELLOW, 28), (s * 0.06, CY, CZ), f)
        side = [torus(0.128, 0.012, STEEL, 28, 6), turned([(0.056, -0.004), (0.056, 0.014), (0.044, 0.022)], STEEL, 20),
                turned([(0.028, 0.018), (0.028, 0.036), (0.02, 0.042)], HUB, 6)]
        side += screws([(0.09 * math.cos(a), 0.09 * math.sin(a)) for a in (math.radians(d) for d in (90, 210, 330))], 0.014)
        o += on(side, (s * 0.17, CY, CZ), f)
        for deg, c in ((-8, GREEN), (18, NAVY), (41, NAVY), (64, NAVY), (90, RED)):
            a, stop = math.radians(deg), c != NAVY
            size = (0.092, 0.05, 0.032) if stop else (0.07, 0.008, 0.013)
            o.append(box(size, (s * 0.115, CY - (R + 0.004) * math.cos(a), CZ + (R + 0.004) * math.sin(a)), c, rot=(-a, 0, 0), bevel=0.008 if stop else 0))
    return o


def lever():
    move_, edge = shaft()
    move_ = flat(move_)
    cab, _ = cabinet()
    base = flat(cab, cheeks())
    finish(move_ + base)
    # viền chỉ gồm thân cần và một viên thuốc trơn đủ to để ôm cả khối giữa: từng khúc phình riêng thì viền lọt qua khe
    pill = on(turned([(0.036, 0), (0.06, 0.012), (0.071, 0.04), (0.071, 0.52), (0.06, 0.548), (0.036, 0.56)], RED, 20), (-0.28, TIP.y, TIP.z), 'right')
    rim = outline(edge, pill)
    for o in pill:
        bpy.data.objects.remove(o)
    return {'lever': move_, 'leverBase': base, 'leverEdge': rim}


def build():
    return lever()
