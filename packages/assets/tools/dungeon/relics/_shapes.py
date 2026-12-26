"""Khối dùng chung cho di vật: đường dẫn import, cầu, đĩa nhìn thẳng, viên đá nhiều mặt, khung đa giác."""
import math, sys
import bpy
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent / 'models'))
from _lib import lathe, mesh, move
from _kit import named, prism


def ball(name, r, at, color, scale=(1, 1, 1), n=10, rings=6, **kw):
    prof = [(r * math.sin(math.pi * j / rings) or r * 0.02, -r * math.cos(math.pi * j / rings)) for j in range(rings + 1)]
    kw.setdefault('angle', 70)
    o = named(name, lathe(prof, n, color, bottom=True, **kw))
    o.location, o.scale = at, scale
    return o


def disc(name, r, depth, at, color, n=12, bevel=0.0, **kw):
    """Đĩa tròn quay mặt về -Y."""
    pts = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    return named(name, prism(pts, depth, color, at=at, bevel=bevel, **kw))


def gem(name, r, h, at, color, n=6, rot=(0, 0, 0), shade=(0.85, 1.15)):
    """Hai chóp úp đáy vào nhau, tâm ở `at`."""
    v = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), 0) for i in range(n)] + [(0, 0, h / 2), (0, 0, -h / 2)]
    f = [(i, (i + 1) % n, n) for i in range(n)] + [((i + 1) % n, i, n + 1) for i in range(n)]
    return named(name, mesh(move(v, at, rot), f, color, angle=20, shade=shade))


def frame(name, pts, width, depth, color, at=(0, 0, 0), bevel=0.0, **kw):
    """Viền rộng `width` chạy quanh đa giác [(x, z)], co vào trong theo tâm."""
    n = len(pts)
    cx, cz = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    inner = []
    for x, z in pts:
        d = math.hypot(x - cx, z - cz)
        inner.append((x - (x - cx) / d * width, z - (z - cz) / d * width))
    v = [(x, y, z) for y in (-depth / 2, depth / 2) for ring in (pts, inner) for x, z in ring]
    f = []
    for i in range(n):
        j = (i + 1) % n
        o0, i0, o1, i1 = 0, n, 2 * n, 3 * n
        f += [(o0 + i, o0 + j, i0 + j, i0 + i), (o1 + j, o1 + i, i1 + i, i1 + j), (o0 + j, o0 + i, o1 + i, o1 + j), (i0 + i, i0 + j, i1 + j, i1 + i)]
    return named(name, mesh(move(v, at), f, color, bevel=bevel, **kw))


def grounded(solid, glow):
    """Hạ cả hai phần để điểm thấp nhất sau bo mép nằm đúng z = 0."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    low = min((o.matrix_world @ v.co).z for o in solid + glow for v in o.evaluated_get(dg).data.vertices)
    for o in solid + glow:
        o.location.z -= low
    return solid, glow
