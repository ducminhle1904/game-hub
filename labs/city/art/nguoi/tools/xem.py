"""Chụp avatar gốc có ảnh dán, để chọn. xem.py <ra.png> <tên...>: toàn thân và mặt."""
import bpy, sys, math, glob, os
from mathutils import Vector
from PIL import Image
out, names = sys.argv[1], sys.argv[2:]; R = '/private/tmp/city/art/nguoi/raw/rocketbox'; ims = []
for n in names:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f'{R}/{n}/{n}.fbx')
    me = [o for o in bpy.data.objects if o.type == 'MESH'][0]; cnt = {}
    for p in me.data.polygons: cnt[p.material_index] = cnt.get(p.material_index, 0) + len(p.vertices) - 2
    print(n, {me.data.materials[k].name: v for k, v in cnt.items()}, [round(v, 2) for v in me.dimensions])
    for m in me.data.materials:
        m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); b = t.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value = .8; i = t.nodes.new('ShaderNodeTexImage'); part = m.name.split('.')[0]
        f = glob.glob(f'{R}/{n}/*{part.split("_", 1)[1]}_color.tga'); i.image = bpy.data.images.load(f[0]); t.links.new(i.outputs[0], b.inputs['Base Color']); t.links.new(b.outputs[0], o.inputs[0])
        if 'opacity' in part: t.links.new(i.outputs[1], b.inputs['Alpha'])
    s = bpy.context.scene; s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.8, .85, .9, 1); L = bpy.data.lights.new('n', 'SUN'); L.energy = 3; q = bpy.data.objects.new('n', L); q.rotation_euler = (math.radians(50), math.radians(10), math.radians(-30)); s.collection.objects.link(q)
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); s.collection.objects.link(co); s.camera = co; c.type = 'ORTHO'; s.render.engine = 'CYCLES'; s.cycles.samples = 8; s.cycles.use_denoising = True; s.render.threads_mode = 'FIXED'; s.render.threads = 4; s.view_settings.view_transform = 'Standard'
    h = max((me.matrix_world @ v.co).z for v in me.data.vertices); row = []
    for (w, hh, sc, z, yaw) in ((300, 420, 1.95, .95, -30), (300, 420, .42, h - .15, -30), (300, 420, 1.95, .95, 180)):
        a = math.radians(yaw); d = Vector((math.sin(a), -math.cos(a), .05)); co.location = Vector((0, 0, z)) + d * 5; co.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); c.ortho_scale = sc; s.render.resolution_x, s.render.resolution_y = w, hh; s.render.filepath = f'/tmp/_x{os.getpid()}.png'; bpy.ops.render.render(write_still=True); row.append(Image.open(s.render.filepath).convert('RGB').copy())
    ims.append(row)
S = Image.new('RGB', (900 * min(2, len(ims)), 420 * -(-len(ims) // 2)))
for k, r in enumerate(ims):
    for j, i in enumerate(r): S.paste(i, (k % 2 * 900 + j * 300, k // 2 * 420))
S.save(out)
