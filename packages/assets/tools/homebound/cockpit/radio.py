"""Radio xách tay của Hải Âu, để trên tủ con trước mũi tàu. Mẫu thật: radio xách tay thập niên 70 (Panasonic RF-2200), mic bộ đàm xe tải.

Gốc ở mặt tủ, tâm radio; người chơi nhìn thẳng từ trước, hơi trên xuống, cách 2,2 m. Mét.
| Khối lớn   | rộng × cao × sâu   | chạm vào            | màu          |
| thân       | 0,98 × 0,52 × 0,34 | hai chân cao su     | cam          |
| mặt trước  | 0,90 × 0,44        | thân                | xanh, kem    |
| quai       | 0,62 × 0,15        | nóc thân            | xám, cao su  |
| ăng ten    | dài 0,53, ba đoạn  | cổ xoay trên nóc    | thép, đỏ     |
| mic        | 0,16 × 0,26 × 0,09 | vòng treo trên móc thép bên hông phải | kem, xanh |
Chi tiết mặt trước: loa có nan, vành và nắp giữa; cửa dò sóng có viền, thước vạch, dải số; hai núm có gờ và vạch chỉ; đèn báo, nút đỏ; hình hải âu; một ốc.
Chi tiết còn lại: đường ghép vỏ quanh thân, khe gió hai hông, dây xoắn của mic; dấu người dùng: băng keo vá quai, miếng dán ngôi sao ở góc mặt.
Game vẽ kim dò chạy ở x 0,115..0,365, z 0,38, y -0,224: kính cửa dò phải nằm sau chỗ đó.
"""
from _kit import *

ORANGE, CREAM, NAVY, RED, YELLOW, TEAL = 0xe8833a, 0xefe2c4, 0x2b457a, 0xd9503f, 0xf2c14e, 0x4fc3c0
METAL, RUBBER, GLASS, LEATHER = 0x7c869c, 0x4a5268, 0xa6e8c8, 0x9c5a34
W, H, D, FOOT = 0.98, 0.52, 0.34, 0.035
FRONT, MID = -D / 2, FOOT + H / 2


def radio():
    body = rbox((W, D, H), (0, 0, MID), ORANGE, 0.1, 4)
    # đường ghép hai nửa vỏ, chân
    o = [body, on(extrude(rrect(W + 0.016, H + 0.016, 0.105, 7), 0.026, tint(ORANGE, 0.7), bevel=0.006), (0, 0.06, MID))]
    for s in (-1, 1):
        o.append(rbox((0.2, 0.26, 0.05), (s * 0.29, 0, 0.025), RUBBER, 0.015, 1))
    # mặt trước: tấm viền xanh rồi tấm kem
    face = [plate(0.9, 0.44, 0.016, NAVY, 0.07, 0.006, 2, 6), plate(0.86, 0.4, 0.026, CREAM, 0.055, 0.008, 2, 6)]
    face += on(grille(0.155, 6, hub=ORANGE), (-0.235, -0.026, -0.005))
    face += on([frame(0.39, 0.175, 0.026, 0.026, NAVY, 0.03), plate(0.35, 0.135, 0.008, GLASS, 0.012, 0, shade=(0.95, 1.12)),
                scale_h(0.29, 13, NAVY, 0, 0.055, -0.008), dash(-0.15, -0.045, 0.15, -0.045, 0.012, ORANGE, -0.008)], (0.24, -0.026, 0.085))
    face += on(knob(r=0.062, d=0.05, color=NAVY, angle=40), (0.1, -0.026, -0.115))
    face += on(knob(r=0.062, d=0.05, color=NAVY, angle=-30), (0.355, -0.026, -0.115))
    face += on(led(r=0.015, color=0x7dff8a), (0.228, -0.026, -0.078)) + on(button(r=0.02, color=RED), (0.228, -0.026, -0.142))
    face += on(emblem(0.1, NAVY), (-0.008, -0.026, 0.115))
    face += on(screws([(-0.4, -0.168)], 0.017), (0, -0.026, 0))
    o += on(face, (0, FRONT, MID))
    # miếng dán ngôi sao
    star = [(0.027 * k * math.sin(math.radians(36 * i)), 0.027 * k * math.cos(math.radians(36 * i))) for i, k in ((-i, 1 if i % 2 == 0 else 0.45) for i in range(10))]
    o += on([disc(0.037, 0.004, TEAL, 20, soft=0.1), extrude(star, 0.003, CREAM, -0.004)], (-0.378, FRONT - 0.026, MID + 0.148), roll=12)
    # hông: khe gió
    for s, f in ((1, 'right'), (-1, 'left')):
        o += on(vents(0.16, 4, 0.045, t=0.02, hole=0x5a2c14, lip=tint(ORANGE, 1.12)), (s * W / 2, -0.035, MID + 0.02), f)
    # quai có miếng băng keo vá
    top = FOOT + H
    bail = handle(0.62, 0.145, 0.022, 0, 0.0, top - 0.004, METAL, LEATHER)
    o += bail + [clamp((0.1, 0, top + 0.141), 0.031, 0xd8d3c4, 'x', 0.05, 12)]
    # ăng ten kéo ba đoạn trên cổ xoay
    a, b = Vector((0.4, 0.085, top + 0.033)), Vector((0.68, 0.085, 1.04))
    mast = [sweep([a.lerp(b, u), a.lerp(b, v)], r, STEEL, 10) for u, v, r in ((0, 0.42, 0.019), (0.4, 0.72, 0.0135), (0.7, 1, 0.009))]
    o += mast + [sweep([a.lerp(b, u - 0.012), a.lerp(b, u + 0.012)], r, tint(STEEL, 1.35), 10) for u, r in ((0.42, 0.0245), (0.72, 0.0185))]
    tip = on(turned([(0.012, -0.03), (0.031, -0.014), (0.034, 0.004), (0.026, 0.022), (0.008, 0.032)], RED, 14, angle=80), b, 'top')
    o += tip + on(turned([(0.05, -0.01), (0.05, 0.012), (0.036, 0.022), (0.03, 0.036)], METAL, 16), (0.4, 0.085, top), 'top')
    # mic bộ đàm: vòng trên đầu mic móc vào thanh thép thò ra từ hông phải, mặt nhìn chếch ra trước, dây xoắn vòng về giắc cắm
    x, z = W / 2 + 0.14, MID + 0.045
    o += [pipe([(W / 2 - 0.02, -0.03, z + 0.155), (x - 0.04, -0.03, z + 0.155), (x - 0.004, -0.045, z + 0.155), (x, -0.1, z + 0.155), (x, -0.112, z + 0.178)], 0.012, METAL, 8, 3),
          torus(0.024, 0.0085, STEEL, 16, 6, x, z + 0.146, -0.075)]
    o += on(turned([(0.034, -0.012), (0.034, 0.012), (0.024, 0.022)], METAL, 14), (W / 2 - 0.004, -0.03, z + 0.155), 'right')
    mic = plate(0.155, 0.255, 0.085, CREAM, 0.055, 0.018, 2, 5)
    talk = [mic, plate(0.115, 0.105, 0.005, NAVY, 0.035, 0.002, z=0.05, y=-0.085), [dash(-0.04, 0.083 - i * 0.022, 0.04, 0.083 - i * 0.022, 0.009, CREAM, -0.09) for i in range(4)],
            plate(0.07, 0.055, 0.012, ORANGE, 0.014, 0.004, z=-0.06, y=-0.085), plate(0.022, 0.09, 0.034, RED, 0.007, 0.004, x=-0.081, z=0.02, y=-0.022)]
    for part in on(talk, (x, -0.03, z)):
        part.matrix_basis = Matrix.Translation((x, -0.03, z)) @ Matrix.Rotation(math.radians(-14), 4, 'Z') @ Matrix.Translation((-x, 0.03, -z)) @ part.matrix_basis
        o.append(part)
    low, jack = Vector((x, -0.075, 0.062)), Vector((W / 2 + 0.028, -0.105, FOOT + 0.1))
    o += [coil((x, -0.075, z - 0.126), low, ORANGE, 0.026, 0.0115, 6, 8, 6),
          pipe([low + Vector((0, 0, 0.01)), low - Vector((0.004, 0, 0.022)), low - Vector((0.032, 0.008, 0.045)), low - Vector((0.068, 0.02, 0.023)), jack + Vector((0.022, 0.002, 0.004)), jack], 0.0115, ORANGE, 6, 3)]
    o += on(turned([(0.036, -0.01), (0.036, 0.014), (0.024, 0.03)], METAL, 14), (W / 2, -0.105, FOOT + 0.1), 'right')
    return {'radio': finish(o), 'radioEdge': outline(body, bail, mast, tip, mic)}


def build():
    return radio()
