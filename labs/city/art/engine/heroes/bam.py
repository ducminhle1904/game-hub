"""Dựng một file heroes hai lần trong hai tiến trình rồi so mã băm: bam.py <file.py>. Chạy bằng cùng bản bpy với hero.sh, qua BPY hay uv."""
import bpy, hashlib, importlib.util, sys
from pathlib import Path
sys.dont_write_bytecode = True
f = Path(sys.argv[1]); bpy.ops.wm.read_factory_settings(use_empty=True); sys.path.insert(0, sys.argv[2])
spec = importlib.util.spec_from_file_location('hero', f); mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
h = hashlib.sha256(); dg = bpy.context.evaluated_depsgraph_get
for name, objects in mod.build().items():
    for o in objects:
        bpy.context.view_layer.update(); me = o.evaluated_get(dg()).to_mesh(); h.update(f'{name}/{o.name}'.encode())
        for v in me.vertices: h.update(repr(tuple(v.co)).encode())
        for p in me.polygons: h.update(repr(tuple(p.vertices)).encode())
        for c in me.color_attributes['Col'].data: h.update(repr(tuple(c.color)).encode())
print(f.stem, h.hexdigest()[:16])
