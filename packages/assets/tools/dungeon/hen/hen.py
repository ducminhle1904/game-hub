"""Con gà của chương 4: hình của người và quái lúc bị khói hoá gà. Không xương: render/hens.ts ghép năm phần, cử động từng phần. Toạ độ game: x trái, y lên, z tới trước; cao 1,25 m.

| Node | Gốc | Ghi chú |
|---|---|---|
| hen_body | giữa hai chân, trên mặt đất | thân và chùm lông đuôi |
| hen_head | gốc cổ (0; 0,74; 0,24) | cổ, đầu, mào, mỏ, tích |
| hen_scarf | gốc cổ | khăn quàng trắng, game nhân màu ghế của người chơi vào |
| hen_wing | vai (0,30; 0,66; 0,02) | cánh trái duỗi ngang theo +x, đối xứng trên dưới nên xoay 180 độ quanh z là cánh phải |
| hen_leg | háng (0,15; 0,36; -0,02) | một chân, dùng cho cả hai bên |
"""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1] / 'beasts'))
from _beast import Tube, V, blob, mirror, smooth, spike, striped

WHITE, CREAM, TAN, RED, BEAK, EYE = 0xfff6e6, 0xffe9c4, 0xe0a860, 0xe23a34, 0xffa726, 0x1c1620
ON = {'plume0': ['hull'], 'plumeL': ['hull'], 'plumeR': ['hull'], 'comb1': ['skull'], 'beak': ['skull'], 'wattle': ['skull'], 'knot': ['band'], 'toe0': ['shank']}


def build():
    hull = striped('hull', Tube([(0, 0.66, -0.50, 0.06, 0.06), (0, 0.62, -0.42, 0.20, 0.17, 0.17), (0, 0.58, -0.20, 0.33, 0.25, 0.26), (0, 0.56, 0.06, 0.37, 0.29, 0.29), (0, 0.62, 0.28, 0.29, 0.27, 0.27), (0, 0.72, 0.42, 0.13, 0.14)]), 9, WHITE, [], EYE, 'x',
                   extra=(0.12, 0.36, 0.64, 0.86), shade=lambda v: 0.80 + 0.2 * smooth(0.35, 0.65, v.y), belly=lambda a, s: CREAM if abs(a) > 2.3 else None)
    plume = lambda n, x, h, back: spike(n, ((x * 0.4, 0.66, -0.34), (x, 0.66 + h * 0.62, -0.50 - back), (x * 1.5, 0.66 + h, -0.60 - back * 1.5)), ((0.08, 0.13), (0.085, 0.14), 0), TAN, 'x', n=5, ref=(0, 0, 1))
    side = plume('plumeL', 0.15, 0.42, 0.10)
    body = [hull, plume('plume0', 0.0, 0.52, 0.04), side, mirror(side, 'plumeR')]
    # gốc cổ làm gốc toạ độ
    skull = striped('skull', Tube([(0, -0.10, -0.04, 0.17, 0.17), (0, 0.10, 0.03, 0.13, 0.13), (0, 0.27, 0.05, 0.15, 0.15), (0, 0.39, 0.06, 0.15, 0.15), (0, 0.49, 0.04, 0.05, 0.05)], ref=(0, 0, 1)), 7, WHITE, [], EYE, 'x', extra=(0.16, 0.34, 0.50))
    head = [skull, spike('beak', ((0, 0.315, 0.16), (0, 0.30, 0.27), (0, 0.255, 0.37)), ((0.075, 0.055), (0.05, 0.04), 0), BEAK, 'x', n=4), blob('wattle', (0, 0.16, 0.185), (0.055, 0.10, 0.045), RED, 'x', n=5, rings=3)]
    for i, (y, z, r) in enumerate(((0.48, 0.16, 0.080), (0.555, 0.055, 0.105), (0.50, -0.06, 0.080))):
        head.append(blob(f'comb{i}', (0, y, z), (0.042, r, r * 0.85), RED, 'x', n=4, rings=3))
    eye = blob('eyeL', (0.118, 0.36, 0.13), (0.034, 0.046, 0.042), EYE, 'x', n=4, rings=3)
    head += [eye, mirror(eye, 'eyeR')]
    band = striped('band', Tube([(0, 0.13, 0.0, 0.17, 0.17), (0, 0.06, -0.005, 0.25, 0.25), (0, -0.05, -0.02, 0.24, 0.24)], ref=(0, 0, 1)), 8, 0xffffff, [], EYE, 'x', extra=(0.10,), ends=(False, False))
    scarf = [band, blob('knot', (0, 0.04, -0.26), (0.08, 0.07, 0.06), 0xffffff, 'x', n=4, rings=3)]
    for s in (1, -1):
        scarf.append(spike('endL' if s > 0 else 'endR', ((s * 0.02, 0.04, -0.26), (s * 0.15, 0.06, -0.44), (s * 0.26, -0.03, -0.64)), ((0.06, 0.025), (0.10, 0.025), 0), 0xffffff, 'x', n=3))
    wing = [spike('wing', ((-0.04, 0, 0.02), (0.14, 0, 0.0), (0.32, 0, -0.06), (0.47, 0, -0.15)), ((0.13, 0.045), (0.17, 0.045), (0.13, 0.03), 0), CREAM, 'x', n=4, ref=(0, 1, 0))]
    leg = [striped('shank', Tube([(0, 0.02, 0, 0.055, 0.055), (0, -0.18, -0.02, 0.032, 0.032), (0, -0.335, 0.0, 0.034, 0.034)], ref=(0, 0, 1)), 4, BEAK, [], EYE, 'x', extra=(0.2,))]
    for i, a in enumerate((0, 42, -42)):
        d = V((math.sin(math.radians(a)), 0, math.cos(math.radians(a))))
        leg.append(spike(f'toe{i}', (V((0, -0.33, -0.01)), V((0, -0.334, 0)) + d * 0.10, V((0, -0.348, 0)) + d * 0.20), ((0.036, 0.03), (0.036, 0.026), 0), BEAK, 'x', n=3))
    return {'hen_body': body, 'hen_head': head, 'hen_scarf': scarf, 'hen_wing': wing, 'hen_leg': leg}
