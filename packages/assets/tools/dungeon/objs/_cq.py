"""Đồ nghề của nhóm cơ quan. Toạ độ Blender: Z lên, mặt trước -Y (z trong game = -y ở đây)."""
import math, random, sys
from pathlib import Path
# models đứng trước heroes trong sys.path: cả hai đều có _kit.py, ở đây cần bản của models
for d in (Path(__file__).resolve().parents[2] / 'heroes', Path(__file__).parent.parent / 'models'):
    sys.path.insert(0, str(d))
from _lib import box, circle, lathe, mesh, move, tube
from _kit import BONE, DARK, GOLD, IRON, STONE, STONE_D, STONE_L, WOOD, WOOD_D, named, prism

BRONZE, BRONZE_D, PURPLE, WAX = 0xd99a4a, 0x8a5a30, 0x7a45b8, 0xf1e2bd
WHITE = 0xffffff


def glow(name, o):
    """Phần tự sáng: game bỏ màu đỉnh, chỉ cần trắng."""
    return named(name, o)


def cyl(r0, r1, z0, z1, n, color, at=(0, 0), **kw):
    kw.setdefault('angle', 35)
    return lathe([(r0, z0), (r1, z1)], n, color, at=(at[0], at[1], 0), bottom=True, **kw)


def square(rings, color, at=(0, 0, 0), **kw):
    """Khối tiện vuông: rings = [(nửa cạnh, z)]."""
    kw.setdefault('angle', 30)
    kw.setdefault('bottom', True)
    return lathe([(r * math.sqrt(2), z) for r, z in rings], 4, color, at=at, phase=0.5, **kw)


def ball(r, at, color, s=(1, 1, 1), n=8, m=5, **kw):
    rings = [(max(r * math.sin(math.pi * j / m), r * 0.02), -r * math.cos(math.pi * j / m)) for j in range(m + 1)]
    o = lathe(rings, n, color, bottom=True, angle=60, **kw)
    o.scale, o.location = s, at
    return o


def cone(path, radii, n, color, **kw):
    """Ống thuôn theo đường gấp khúc: mỗi điểm một bán kính (sừng, vuốt, nanh)."""
    o = tube(path, 1, n, color, angle=60, **kw)
    for j, (p, r) in enumerate(zip(path, radii)):
        for v in list(o.data.vertices)[j * n:(j + 1) * n]:
            d = v.co - type(v.co)(p)
            v.co = type(v.co)(p) + d * r
    return o


def ring(r, t, color, z=0.0, n=20, k=4, at=(0, 0), **kw):
    """Vành nằm ngang."""
    return tube(circle(r, z, n, at), t, k, color, closed=True, **kw)


def hoop(r, t, color, z=0.0, y=0.0, n=20, k=6, **kw):
    """Vành đứng, quay mặt ra trước."""
    return tube([(r * math.cos(2 * math.pi * i / n), y, z + r * math.sin(2 * math.pi * i / n)) for i in range(n)], t, k, color, closed=True, **kw)


def skull(at, r, color=BONE, eyes=DARK):
    """Đầu lâu nhìn ra -Y, at = tâm sọ; r = bán kính sọ. eyes=None: chỉ khối xương."""
    x, y, z = at
    out = [ball(r, (x, y, z), color, s=(1, 0.92, 0.92), n=10, m=6),
           box((r * 1.05, r * 0.7, r * 0.55), (x, y - r * 0.38, z - r * 0.82), color, bevel=r * 0.14)]
    if eyes is not None:
        out += [ball(r * 0.27, (x + s * r * 0.4, y - r * 0.82, z - r * 0.08), eyes, s=(1, 0.55, 1), n=6, m=4) for s in (-1, 1)]
        out.append(prism([(-r * 0.12, -r * 0.48), (r * 0.12, -r * 0.48), (0, -r * 0.24)], r * 0.3, eyes, at=(x, y - r * 0.8, z)))
    return out
