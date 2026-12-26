"""Cửa song sắt và đà đá. door_bars gốc ở mặt đất (đỉnh song ở 3,5); door_lintel gốc ở tâm, hai mặt giống nhau."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from _dovat import *

ON = {f'bar{i}': ['rail0', 'rail1', 'rail2'] for i in range(9)}
ON.update({f'tip{i}': [f'bar{i}'] for i in range(9)})


def build():
    bars = []
    for i in range(9):
        x = (i - 4) * 0.39
        bars.append(named(f'bar{i}', lathe([(0.1, 0.34), (0.1, 3.5)], 6, IRON, at=(x, 0, 0), bottom=True, angle=50)))
        bars.append(named(f'tip{i}', lathe([(0.004, 0.0), (0.15, 0.3), (0.1, 0.36), (0.12, 0.42)], 6, BRONZE, at=(x, 0, 0), bottom=True, angle=35)))
    for j, z in enumerate((0.75, 1.9, 3.05)):
        bars.append(named(f'rail{j}', box((3.36, 0.22, 0.2), (0, 0, z), DARK)))
        bars += [rivet(((i - 4) * 0.39, -0.11, z), r=0.06) for i in range(9)]

    lintel = [box((3.5, 0.9, 0.5), (0, 0, 0), STONE, bevel=0.1)]
    lintel += [box((0.5, 1.0, 0.62), (s * 1.52, 0, 0), STONE_L, bevel=0.1) for s in (-1, 1)]
    lintel.append(prism([(-0.3, -0.42), (0.3, -0.42), (0.45, 0.36), (-0.45, 0.36)], 1.02, STONE_L, bevel=0.07))
    for face in (-1, 1):
        lintel += skull((0, face * 0.52, 0.02), 1.55, face)
        for s in (-1, 1):
            x = s * 0.92
            lintel += [ball(0.085, (x, face * 0.47, 0.06), BRONZE, n=6, m=3), torus(0.17, 0.042, (x, face * 0.49, -0.11), BRONZE, axis='y', n=8, k=4)]
    return {'door_bars': bars, 'door_lintel': lintel}
