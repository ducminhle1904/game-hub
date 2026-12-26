"""Đèn hồn: khung sắt có vòng treo, ngọn hồn là prop soulLampGlow."""
import math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _lib import box, circle, lathe, tube
from _kit import GOLD, IRON, named

ON = {'bottom': ['ground'], 'bar0': ['bottom', 'roof'], 'bar1': ['bottom', 'roof'], 'bar2': ['bottom', 'roof'], 'bar3': ['bottom', 'roof'],
      'knob': ['roof'], 'loop': ['knob']}
SOUL = 0x8ff5e4


def build():
    lamp = [named('bottom', lathe([(0.21, 0), (0.24, 0.03), (0.24, 0.07), (0.19, 0.1)], 12, IRON, angle=40))]
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        x, y = 0.17 * math.cos(a), 0.17 * math.sin(a)
        lamp.append(named(f'bar{i}', box((0.045, 0.045, 0.52), (x, y, 0.35), IRON, rot=(0, 0, a), bevel=0.008)))
    lamp += [
        named('roof', lathe([(0.25, 0.6), (0.24, 0.64), (0.12, 0.73), (0.05, 0.77)], 8, IRON, bottom=True, angle=30)),
        named('knob', lathe([(0.05, 0.76), (0.065, 0.8), (0.03, 0.84)], 8, GOLD, angle=50)),
        named('loop', tube([(0.065 * math.cos(2 * math.pi * i / 12), 0, 0.9 + 0.065 * math.sin(2 * math.pi * i / 12)) for i in range(12)], 0.016, 6, IRON, closed=True)),
    ]
    flame = named('flame', lathe([(0.02, 0.1), (0.1, 0.16), (0.12, 0.25), (0.09, 0.34), (0.045, 0.43), (0.004, 0.52)], 12, SOUL, angle=60, shade=(1, 1)))
    return {'soulLamp': lamp, 'soulLampGlow': [flame]}
