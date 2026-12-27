"""Bảng điện chính trên chân trụ. Mẫu thật: tủ điều khiển công nghiệp có chân, thanh trượt kiểu bàn trộn âm thanh.

Gốc ở sàn, tâm chân trụ; người chơi đứng trước, cách 2,3 m, mắt cao 1,75 m. Mét.
| Khối lớn  | rộng × cao × sâu    | chạm vào         | màu          |
| thân tủ   | 1,10 × 1,26 × 0,24  | trụ              | vàng         |
| mặt bảng  | 0,99 × 1,15         | thân tủ          | viền xanh    |
| biển số   | 0,40 × 0,15         | hai trụ ngắn trên nóc | xanh    |
| đèn xoay  | ⌀0,20 × 0,21        | nóc tủ           | hổ phách     |
| chân      | trụ ⌀0,15, đế ⌀0,42 | sàn, đáy tủ      | xám sáng     |
| hộp nối   | 0,27 × 0,20 × 0,17  | sàn              | xanh         |
| cầu dao   | thò ngang 0,2       | hông phải tủ     | xám sáng, đỏ |
Mặt bảng: ba cột (đỏ, ngọc, cam), mỗi cột viền đèn, dải màu, thanh trượt, nhãn hình (tia sét, giọt nước), đồng hồ, viền đèn; hai vạch chia cột.
Dấu người dùng: nhãn cột giữa mất, thay bằng băng keo viết tay; tờ giấy nhớ mặt cười cạnh cột phải.
Còn lại: bản lề hông trái; hai khoá gài và cầu dao hông phải; ba dây song song từ hộp lên cổ siết, kẹp bắt vào trụ.
Game vẽ sáu đèn vuông 0,07 ở x -0,29; 0; 0,29, z 1,02 và 1,92, y -0,205..-0,175: viền đèn phải rỗng ruột.
"""
from _kit import *

ORANGE, CREAM, NAVY, NAVY_L, RED = 0xe8833a, 0xefe2c4, 0x2b457a, 0x34548c, 0xd9503f
YELLOW, TEAL, METAL, RUBBER = 0xf2c14e, 0x4fc3c0, 0x5a6276, 0x363c4c
SHELL = 0x8e98ad
BOARD, RULE, AMBER, NOTE = 0x5a6a94, 0x9aaad6, 0xffa526, 0xffe68a
W, H, D, MID = 1.10, 1.26, 0.24, 1.46
TOP, LOW, FACE_Y = MID + H / 2, MID - H / 2, -0.135
BOLT = [(-0.008, 0.042), (-0.038, -0.006), (-0.012, -0.006), (-0.022, -0.042), (0.022, 0.01), (-0.002, 0.01), (0.016, 0.042)]
DROP = [(0.029 * math.cos(math.radians(a)), -0.012 + 0.029 * math.sin(math.radians(a))) for a in range(-210, 31, 30)] + [(0, 0.044)]


def cabinet():
    body = rbox((W, D, H), (0, 0, MID), YELLOW, 0.07, 3, shade=(0.95, 1.2))
    o = [body, on(frame(0.99, 1.15, 0.026, 0.045, NAVY, 0.05), (0, -0.11, MID)),
         on(plate(0.95, 1.11, 0.015, BOARD, 0.03, 0.002, shade=(0.92, 1.1)), (0, -0.12, MID))]
    return body, o


def fader(x, z, pos, c):
    """Thanh trượt như kho (cao 0,34) nhưng ít cạnh hơn cho vừa ngân sách."""
    h, gz = 0.34, z - 0.138 + 0.276 * pos
    o = [frame(0.055, h, 0.013, 0.014, STEEL, 0.025, 2, x, z, FACE_Y), plate(0.034, h - 0.022, 0.003, 0x14161f, 0.016, 0, k=2, x=x, z=z, y=FACE_Y)]
    for s in (-1, 1):
        o += [dash(x + s * 0.043, z + i * 0.046, x + s * 0.074, z + i * 0.046, 0.011, WHITE, FACE_Y, 0.003) for i in (-3, -1, 1, 3)]
    o.append(plate(0.165, 0.082, 0.054, c, 0.028, 0.013, 2, 2, x, gz, FACE_Y - 0.02))
    o.append(plate(0.02, 0.055, 0.024, STEEL, 0.004, 0, k=1, x=x, z=gz, y=FACE_Y))
    return o + [dash(x - 0.05, gz + i * 0.017, x + 0.05, gz + i * 0.017, 0.006, tint(c, 0.6), FACE_Y - 0.074, 0.003) for i in (-1, 0, 1)]


def columns():
    o = []
    for x, c, pos, needle in ((-0.29, RED, 0.75, -60), (0, TEAL, 0.35, 20), (0.29, ORANGE, 0.6, 75)):
        for z in (1.02, 1.92):
            o += [frame(0.119, 0.119, 0.022, 0.05, NAVY, 0.022, 1, x, z, FACE_Y),
                  plate(0.078, 0.078, 0.038, 0x14161f, 0.008, 0, k=1, x=x, z=z, y=FACE_Y)]
        o += [plate(0.21, 0.024, 0.01, c, 0.011, 0.003, k=2, x=x, z=1.842, y=FACE_Y)]
        o += fader(x, 1.65, pos, c)
        o += gauge(x, 1.225, 0.1, needle, FACE_Y, CREAM, STEEL, NAVY, ticks=7)
    for x, icon in ((-0.29, BOLT), (0.29, DROP)):
        o += [plate(0.13, 0.1, 0.008, CREAM, 0.018, 0.002, k=3, x=x, z=1.41, y=FACE_Y), extrude([(x + u * 0.95, 1.41 + v * 0.95) for u, v in icon], 0.004, NAVY, FACE_Y - 0.008)]
    o += tape(0.215, 0.07, 0, 1.405, FACE_Y, roll=-5)
    for x in (-0.145, 0.145):
        o.append(plate(0.012, 0.98, 0.012, RULE, 0.005, 0, k=1, x=x, z=MID, y=FACE_Y))
    return o


def notes():
    """Tờ giấy nhớ vẽ mặt cười, dán lệch."""
    smile = [turned([(0.0065, 0), (0.0065, 0.004)], NAVY, 8, s * 0.017, 0.01, -0.006) for s in (-1, 1)]
    smile.append(sweep(curve([(-0.026, -0.008, -0.01), (0, -0.008, -0.027), (0.026, -0.008, -0.01)], 4), 0.004, NAVY, 6))
    return on([plate(0.09, 0.09, 0.006, NOTE, 0.004, 0), smile], (0.419, FACE_Y, 1.47), roll=5)


def sides():
    o = []
    for z in (1.08, 1.84):
        o += on(hinge(0.2, 0.024), (-W / 2, -0.035, z), 'left')
        o += on(latch(0.075, 0.12), (W / 2, -0.02, z), 'right')
    # cầu dao: hộp đế, trục, cần chếch lên, ra trước, ra ngoài
    pivot = Vector((0.645, -0.045, 1.45))
    knee = pivot + Vector((0.04, -0.09, 0.11))
    o += [rbox((0.08, 0.15, 0.30), (W / 2 + 0.035, -0.045, 1.45), SHELL, 0.018, 1),
          sweep([(0.61, -0.045, 1.45), (0.672, -0.045, 1.45)], 0.045, STEEL, 12, angle=40),
          sweep([pivot, knee], 0.025, STEEL, 8),
          grip(knee - Vector((0.004, -0.009, 0.011)), knee + Vector((0.053, -0.1, 0.153)), 0.046, RED, 3, 12)]
    return o


def roof():
    # biển số 04 trên hai trụ ngắn
    x, z = -0.17, TOP + 0.103
    board = plate(0.42, 0.15, 0.06, NAVY, 0.035, 0.01, 1, 3, x, z, 0.02)
    o = [board, frame(0.39, 0.122, 0.013, 0.012, CREAM, 0.024, 2, x, z, -0.038), extrude([(x - 0.105 + a * 1.1, z + b * 1.1) for a, b in BOLT], 0.014, YELLOW, -0.039)]
    o += [rbox((0.06, 0.045, 0.06), (x + s * 0.13, -0.005, TOP + 0.015), SHELL, 0.01, 1) for s in (-1, 1)]
    n = x + 0.09
    o += [frame(0.06, 0.082, 0.017, 0.01, CREAM, 0.02, 3, x + 0.005, z, -0.039), dash(n + 0.02, z - 0.041, n + 0.02, z + 0.041, 0.017, CREAM, -0.039, 0.01),
          dash(n - 0.028, z - 0.012, n + 0.036, z - 0.012, 0.016, CREAM, -0.039, 0.0095), dash(n - 0.02, z - 0.012, n - 0.008, z + 0.041, 0.016, CREAM, -0.039, 0.009)]
    # đèn xoay cảnh báo: đế ôm cạnh bo của nóc, vòm, lồng
    bx = 0.3
    base = lathe([(0.1, -0.035), (0.1, 0.02), (0.09, 0.04)], 20, SHELL, (bx, 0, TOP - 0.004), angle=40)
    dome = lathe([(0.08, 0), (0.08, 0.07), (0.069, 0.11), (0.044, 0.138), (0.01, 0.15)], 20, AMBER, (bx, 0, TOP + 0.034), angle=60, shade=(1.0, 1.25))
    o += [base, dome, lathe([(0.087, 0), (0.087, 0.016)], 20, STEEL, (bx, 0, TOP + 0.034), angle=40)]
    for a in (0.5, 0.5 + math.pi / 2):
        ux, uy = math.cos(a), math.sin(a)
        path = [(bx + ux * r, uy * r, TOP + h) for r, h in ((-0.092, 0.03), (-0.092, 0.115), (-0.068, 0.178), (0, 0.206), (0.068, 0.178), (0.092, 0.115), (0.092, 0.03))]
        o.append(pipe(path, 0.008, STEEL, 5, 2))
    return board, dome, o


def stand():
    base = lathe([(0.21, 0), (0.21, 0.028), (0.19, 0.048), (0.12, 0.055)], 28, SHELL, angle=40)
    post = lathe([(0.075, 0.045), (0.075, LOW + 0.01)], 24, SHELL)
    o = [base, post, lathe([(0.103, 0.05), (0.103, 0.085), (0.082, 0.105)], 24, SHELL, angle=40),
         lathe([(0.082, LOW - 0.085), (0.108, LOW - 0.065), (0.108, LOW - 0.02), (0.125, LOW - 0.015), (0.125, LOW + 0.008)], 24, SHELL, angle=40)]
    for i in range(6):
        a = math.tau * (i + 0.25) / 6
        o += on(turned([(0.018, 0), (0.018, 0.008), (0.011, 0.014)], METAL, 8), (0.158 * math.cos(a), 0.158 * math.sin(a), 0.05), 'top')
    return base, post, o


def wiring():
    jx, jy, z0 = 0.37, -0.15, 0.22
    case = rbox((0.27, 0.17, 0.2), (jx, jy, 0.1), NAVY, 0.028, 2)
    o = [case, rbox((0.29, 0.19, 0.025), (jx, jy, 0.012), RUBBER, 0.008, 1)]
    o.append(extrude([(jx + a * 1.5, 0.108 + b * 1.5) for a, b in BOLT], 0.012, YELLOW, jy - 0.083))

    def route(sx, gx, t):
        """Chữ S mềm, ba dây cùng một dáng nên không cắt nhau."""
        s = t * t * (3 - 2 * t)
        return (sx + (gx - sx) * s + 0.022 * math.sin(math.tau * t) * math.sin(math.pi * t), jy * (1 - s) - 0.025 * math.sin(math.pi * t), z0 + (LOW - z0) * t)

    at = (0.45 - z0) / (LOW - z0)
    held = []
    for i, c in enumerate((RED, TEAL, ORANGE)):
        sx, gx = 0.28 + i * 0.09, 0.19 + i * 0.11
        o.append(sweep([(sx, jy, 0.19)] + [route(sx, gx, k / 16) for k in range(17)], 0.022, c, 8))
        o += [lathe([(0.034, 0), (0.034, 0.022), (0.027, 0.032)], 10, STEEL, (sx, jy, 0.197), angle=40),
              lathe([(0.028, -0.065), (0.037, -0.048), (0.037, -0.022), (0.046, -0.018), (0.046, 0.006)], 8, STEEL, (gx, 0, LOW), angle=30, bottom=True)]
        held.append(Vector(route(sx, gx, at)))
        o.append(clamp(held[-1], 0.027, SHELL, 'z', 0.04, 10))
    # kẹp: thanh nối ba vòng ôm, tay ngắn vào vòng đai quanh trụ
    back = Vector((0, 0.03, 0))
    o += [sweep([held[0] + back, held[1] + back, held[2] + back], 0.018, SHELL, 8),
          sweep([(0.06, -0.05, 0.45), held[0] + back], 0.022, SHELL, 8),
          lathe([(0.088, -0.026), (0.088, 0.026)], 24, SHELL, (0, 0, 0.45), bottom=True)]
    return case, o


def panel():
    body, o = cabinet()
    board, dome, top = roof()
    base, post, leg = stand()
    case, wires = wiring()
    o += columns() + notes() + sides() + top + leg + wires
    return {'panel': finish(o, ground=True), 'panelEdge': outline(body, board, dome, base, post, case)}


def build():
    return panel()
