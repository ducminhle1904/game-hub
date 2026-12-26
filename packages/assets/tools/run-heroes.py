"""Chạy mọi heroes/*.py (model tự dựng) và ghi lưới ra cùng định dạng với soften.py: 9 float mỗi góc, Y lên.

run-heroes.py <thư mục tạm> [thư mục model, mặc định heroes]: ghi <prop>.out và heroes.json (tên prop, theo thứ tự file rồi thứ tự build() trả về).
"""
import bpy  # phải nạp trước mathutils
import importlib.util, json, sys
from pathlib import Path
import numpy as np

sys.dont_write_bytecode = True


def corners(o):
    """Tam giác rời của một object (đã áp modifier và phép biến đổi)."""
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    me.calc_loop_triangles()
    col = me.color_attributes['Col']
    m = np.array(o.matrix_world)
    nm = np.linalg.inv(m[:3, :3]).T
    flip = np.linalg.det(m[:3, :3]) < 0
    out = []
    for t in me.loop_triangles:
        for k in ((0, 2, 1) if flip else (0, 1, 2)):
            v, l = t.vertices[k], t.loops[k]
            p = m[:3, :3] @ np.array(me.vertices[v].co) + m[:3, 3]
            n = nm @ np.array(me.corner_normals[l].vector)
            n /= max(np.linalg.norm(n), 1e-12)
            c = col.data[l if col.domain == 'CORNER' else v].color
            # Z lên của Blender -> Y lên của game; -Y (mặt trước) thành +Z
            out.append((p[0], p[2], -p[1], n[0], n[2], -n[1], c[0], c[1], c[2]))
    ev.to_mesh_clear()
    return out


def ordered(tris):
    """Thứ tự chuẩn cho tam giác: vài khối dựng sẵn của Blender (uv_sphere) đổi thứ tự mặt giữa hai lần chạy."""
    out = []
    for i in range(0, len(tris), 3):
        t = tris[i:i + 3]
        keys = [tuple(round(float(x), 5) for x in c) for c in t]
        r = keys.index(min(keys))  # xoay chứ không đảo, giữ nguyên chiều mặt
        out.append((keys[r:] + keys[:r], t[r:] + t[:r]))
    return [c for _, t in sorted(out, key=lambda x: x[0]) for c in t]


def main(folder, source=Path(__file__).parent / 'heroes'):
    names = []
    sys.path.insert(0, str(Path(__file__).parent / 'heroes'))  # `from _lib import` cho thư mục khác
    for path in sorted(Path(source).glob('[!_]*.py')):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sys.path.insert(0, str(path.parent))
        spec = importlib.util.spec_from_file_location(path.stem, path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        props = mod.build()
        bpy.context.view_layer.update()
        for name, objects in props.items():
            np.array(ordered([c for o in objects for c in corners(o)]), np.float32).tofile(f'{folder}/{name}.out')
            names.append(name)
    with open(f'{folder}/heroes.json', 'w') as f:
        json.dump(names, f)


main(*sys.argv[1:])
