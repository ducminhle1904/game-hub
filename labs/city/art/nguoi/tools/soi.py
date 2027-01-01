# Chụp lưới thô một file FBX/GLB: số tam giác, xương, vật liệu. soi.py <ra.png> <file> [góc]
import bpy, sys, math
from mathutils import Vector
out, f = sys.argv[1:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
(bpy.ops.import_scene.fbx(filepath=f) if f.lower().endswith('fbx') else bpy.ops.import_scene.gltf(filepath=f))
for o in bpy.data.objects:
    if o.type == 'MESH':
        o.data.calc_loop_triangles(); d = o.dimensions
        print(o.name, 'tam giác', len(o.data.loop_triangles), 'đỉnh', len(o.data.vertices), 'nhóm', len(o.vertex_groups), 'vật liệu', [m and m.name for m in o.data.materials], 'cỡ', [round(v, 2) for v in d], 'uv', len(o.data.uv_layers))
    if o.type == 'ARMATURE': print(o.name, 'xương', len(o.data.bones), [b.name for b in o.data.bones][:100], 'tỉ lệ', o.scale[:])
