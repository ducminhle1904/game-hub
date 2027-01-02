"""Chạy dungeon/beasts/<tên>.py (thú có xương) và ghi lưới kèm trọng số.

run-beasts.py <thư mục tạm> <tên...>: mỗi lưới mà build() trả về ghi một <tên>.<lưới>.skin, mỗi góc 18 float: vị trí, pháp tuyến, màu, độ sáng, 4 khớp, 4 trọng số. Khớp đánh số theo thứ tự xương trong <tên>.json. Y lên, mặt trước +Z.
"""
import bpy  # phải nạp trước mathutils
import importlib.util, json, sys
from pathlib import Path
import numpy as np

sys.dont_write_bytecode = True
HERE = Path(__file__).parent / 'dungeon/beasts'


def corners(o, joint):
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    me.calc_loop_triangles()
    col, names, out = me.color_attributes['Col'], [g.name for g in o.vertex_groups], []
    for t in me.loop_triangles:
        for v, l in zip(t.vertices, t.loops):
            p, n, c = me.vertices[v].co, me.corner_normals[l].vector, col.data[l].color
            w = sorted(((g.weight, joint[names[g.group]]) for g in me.vertices[v].groups), reverse=True)[:4]
            total = sum(x for x, _ in w)
            w = [(x / total, j) for x, j in w] + [(0, 0)] * (4 - len(w))
            out.append((p.x, p.z, -p.y, n.x, n.z, -n.y, c[0], c[1], c[2], o['glow'], *[j for _, j in w], *[x for x, _ in w]))
    ev.to_mesh_clear()
    return out


def ordered(tris):
    """Thứ tự chuẩn cho tam giác, để hai lần dựng ra file trùng từng byte (như run-heroes.py)."""
    out = []
    for i in range(0, len(tris), 3):
        t = tris[i:i + 3]
        keys = [tuple(round(float(x), 5) for x in c) for c in t]
        r = keys.index(min(keys))
        out.append((keys[r:] + keys[:r], t[r:] + t[:r]))
    return [c for _, t in sorted(out, key=lambda x: x[0]) for c in t]


folder, *names = sys.argv[1:]
for name in names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    spec = importlib.util.spec_from_file_location(name, HERE / f'{name}.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    joint = {b: i for i, b in enumerate(json.loads((HERE / f'{name}.json').read_text()))}
    meshes = mod.build()
    bpy.context.view_layer.update()
    for part, objects in meshes.items():
        np.array(ordered([c for o in objects for c in corners(o, joint)]), np.float32).tofile(f'{folder}/{name}.{part}.skin')
