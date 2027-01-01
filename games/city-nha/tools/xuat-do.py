"""Xuất đồ trong nhà (heroes/do/*.py) cho bake-do.mjs: mỗi góc 12 float: vị trí, pháp tuyến, màu tuyến tính, chất liệu, chiều vân (0 x, 1 đứng, 2 sâu), nhuộm được. Y lên, mặt trước +z.
xuat-do.py <thư mục tạm> [file.py ...]"""
import bpy, importlib.util, json, sys  # noqa: E401  bpy phải nạp trước
from pathlib import Path
import numpy as np
sys.dont_write_bytecode = True
here = Path(__file__).parent


def corners(o, dg):
    ev = o.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles()
    n = len(me.loop_triangles)
    if not n:
        ev.to_mesh_clear(); return np.zeros((0, 12), np.float32)
    V, L = np.empty(n * 3, np.int32), np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', V); me.loop_triangles.foreach_get('loops', L)
    P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)[V]
    N = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3)[L]
    a = me.color_attributes['Col']; C = np.empty(len(a.data) * 4, np.float32); a.data.foreach_get('color', C); C = C.reshape(-1, 4)[L if a.domain == 'CORNER' else V, :3]
    M = np.array(o.matrix_world); P = P @ M[:3, :3].T + M[:3, 3]; N = N @ np.linalg.inv(M[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    g = o.get('g'); m = o.get('m', 0)
    if g is None:  # không khai thì vân chạy theo cạnh dài nhất của mảng
        g = int(np.argmax((P.max(0) - P.min(0))[[0, 2, 1]]))
    ev.to_mesh_clear(); k = np.full((len(P), 1), 1.0, np.float32)
    return np.hstack([P[:, [0]], P[:, [2]], -P[:, [1]], N[:, [0]], N[:, [2]], -N[:, [1]], C, k * m, k * g, k * o.get('t', 0)]).astype(np.float32)


def main(out, *files):
    names = {}
    for path in [Path(f) for f in files] or sorted((here / 'heroes/do').glob('[!_]*.py')):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        spec = importlib.util.spec_from_file_location(path.stem, path); mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
        props = mod.build(); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
        for name, parts in props.items():
            a = np.vstack([corners(o, dg) for o in parts]); tri = a.reshape(-1, 36)
            area = np.linalg.norm(np.cross(tri[:, 12:15] - tri[:, 0:3], tri[:, 24:27] - tri[:, 0:3]), axis=1); tri = tri[area > 1e-8]
            tri = tri[np.lexsort(np.round(tri[:, [2, 1, 0, 14, 13, 12]], 5).T)]; tri.tofile(f'{out}/{name}.out'); names[name] = path.stem
    Path(out, 'do.json').write_text(json.dumps(names))


main(*sys.argv[1:])
