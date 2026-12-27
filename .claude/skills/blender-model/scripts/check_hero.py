"""Soi model tự dựng trước khi gộp vào props.glb: kích thước, số tam giác, bộ phận hở, và ảnh bốn góc.

Khe hở đo trên lưới thật (không phải hộp bao) nên vật cong, vật nghiêng vẫn đúng. Hai mức:
  HỞ   (thoát mã 1): cặp khai trong biến ON của file, ví dụ ON = {'handle': ['post_l', 'post_r'], 'post_l': ['ground']}
  RỜI  (chỉ nhắc)  : cụm object không chạm cụm lớn nhất, kể cả khi không khai ON
"""
import bpy  # phải nạp trước mathutils
import argparse, contextlib, importlib.util, math, os, sys
from pathlib import Path
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.dont_write_bytecode = True
TOL = 0.001  # mét
VIEWS = [('trước', 0, 0), ('phải', 90, 0), ('chéo trước', 35, 25), ('chéo sau', 215, 25)]


class Part:
    def __init__(self, o):
        ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = ev.to_mesh()
        me.calc_loop_triangles()
        self.name = o.name
        self.v = [o.matrix_world @ v.co for v in me.vertices]
        self.tris = [tuple(t.vertices) for t in me.loop_triangles]
        ev.to_mesh_clear()
        self.bvh = BVHTree.FromPolygons(self.v, self.tris)
        a = np.array(self.v)
        self.lo, self.hi = a.min(0), a.max(0)

    def label(self):
        c = (self.lo + self.hi) / 2
        return f'{self.name} (tâm {c[0]:.2f}, {c[1]:.2f}, {c[2]:.2f})'


def inside(v, part):
    """v có nằm trong lưới không, theo số vòng quấn: vỏ hở nắp vẫn cho kết quả đúng, xét pháp tuyến gần nhất thì không."""
    a, b, c = (np.array(part.v)[np.array(part.tris)] - np.array(v)).transpose(1, 0, 2)
    x, y, z = (np.linalg.norm(k, axis=1) for k in (a, b, c))
    top = (a * np.cross(b, c)).sum(1)
    low = x * y * z + (a * b).sum(1) * z + (b * c).sum(1) * x + (c * a).sum(1) * y
    return abs(np.arctan2(top, low).sum()) / (2 * math.pi) > 0.5


def gap(a, b):
    """Khoảng hở theo mét; 0 nếu hai lưới cắt nhau hoặc vật này nằm trong vật kia."""
    if a.bvh.overlap(b.bvh):
        return 0.0
    best = min(q.bvh.find_nearest(v)[3] for p, q in ((a, b), (b, a)) for v in p.v)
    return 0.0 if best > TOL and (inside(a.v[0], b) or inside(b.v[0], a)) else best


def clusters(parts):
    left, out = set(range(len(parts))), []
    while left:
        todo = [left.pop()]
        group = list(todo)
        while todo:
            a = parts[todo.pop()]
            near = [i for i in left if (parts[i].lo <= a.hi + TOL).all() and (a.lo <= parts[i].hi + TOL).all() and gap(a, parts[i]) <= TOL]
            left.difference_update(near)
            todo += near
            group += near
        out.append([parts[i] for i in sorted(group)])
    return sorted(out, key=lambda g: -sum(len(p.tris) for p in g))


def check(name, parts, on, limit):
    lo, hi = np.min([p.lo for p in parts], 0), np.max([p.hi for p in parts], 0)
    size = hi - lo
    print(f'{name}: rộng {size[0]:.2f} × sâu {size[1]:.2f} × cao {size[2]:.2f} m, đáy z = {lo[2]:.3f}, {len(parts)} object, {sum(len(p.tris) for p in parts)} tam giác')
    first, *rest = clusters(parts)
    for g in rest[:limit]:
        print(f'  RỜI {min(gap(a, b) for a in g for b in first) * 1000:.1f} mm: ' + '; '.join(p.label() for p in g[:3]) + (f' và {len(g) - 3} object nữa' if len(g) > 3 else ''))
    if len(rest) > limit:
        print(f'  … còn {len(rest) - limit} cụm rời nữa')
    by, bad = {p.name: p for p in parts}, 0
    for a, touch in on.items():
        if a not in by:
            continue
        for b in [touch] if isinstance(touch, str) else touch:
            if b != 'ground' and b not in by:
                print(f'  HỞ {a} -> {b}: không có object tên {b} trong {name}')
                bad += 1
                continue
            d = abs(by[a].lo[2]) if b == 'ground' else gap(by[a], by[b])
            if d > TOL:
                print(f'  HỞ {a} -> {b}: {d * 1000:.1f} mm')
                bad += 1
    return bad


def material(grey):
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.85
    if grey:
        b.inputs['Base Color'].default_value = (0.4, 0.4, 0.4, 1)
    else:
        c = m.node_tree.nodes.new('ShaderNodeVertexColor')
        c.layer_name = 'Col'
        m.node_tree.links.new(c.outputs['Color'], b.inputs['Base Color'])
    return m


@contextlib.contextmanager
def quiet():
    """Blender in tiến độ render thẳng ra stdout của tiến trình."""
    sys.stdout.flush()
    keep, null = os.dup(1), os.open(os.devnull, os.O_WRONLY)
    os.dup2(null, 1)
    try:
        yield
    finally:
        os.dup2(keep, 1)
        os.close(keep)
        os.close(null)


def setup(px):
    s = bpy.context.scene
    s.render.engine, s.cycles.device, s.cycles.samples, s.cycles.seed = 'CYCLES', 'CPU', 32, 0
    s.render.resolution_x = s.render.resolution_y = px
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.62, 0.7, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    # đèn chính trên bên trái, đèn lạnh yếu bên phải, đèn viền phía sau
    for rot, power, color in (((50, 0, -40), 2.6, (1, 0.94, 0.85)), ((60, 0, 60), 0.7, (0.75, 0.85, 1)), ((60, 0, 170), 1.2, (1, 1, 1))):
        l = bpy.data.lights.new('l', 'SUN')
        l.energy, l.color, l.angle = power, color, 0.3
        o = bpy.data.objects.new('l', l)
        o.rotation_euler = [math.radians(a) for a in rot]
        s.collection.objects.link(o)
    s.camera = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    s.camera.data.type = 'ORTHO'
    s.collection.objects.link(s.camera)


def shoot(path, parts, px):
    lo, hi = Vector(np.min([p.lo for p in parts], 0)), Vector(np.max([p.hi for p in parts], 0))
    mid, r = (lo + hi) / 2, (hi - lo).length / 2
    cam, tiles, tmp = bpy.context.scene.camera, [], f'{path}.tmp.png'
    cam.data.ortho_scale, cam.data.clip_end = r * 2.05, r * 8
    for _, yaw, pitch in VIEWS:
        a, b = math.radians(yaw), math.radians(pitch)
        d = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
        cam.location, cam.rotation_euler = mid + d * r * 3, (math.pi / 2 - b, 0, a)
        bpy.context.scene.render.filepath = tmp
        with quiet():
            bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(tmp)
        tiles.append(np.array(img.pixels[:], np.float32).reshape(px, px, 4))
        bpy.data.images.remove(img)
    os.remove(tmp)
    sheet = np.vstack([np.hstack(tiles[2:]), np.hstack(tiles[:2])])  # pixel của Blender đi từ dưới lên
    img = bpy.data.images.new('sheet', px * 2, px * 2)
    img.pixels.foreach_set(sheet.ravel())
    img.filepath_raw, img.file_format = path, 'PNG'
    img.save()
    print(f'  ảnh ({", ".join(v[0] for v in VIEWS)}): {path}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('file', type=Path)
    ap.add_argument('--mode', choices=['grey', 'bevel', 'final'], default='grey', help='grey: khối trơn, bỏ bo mép | bevel: có bo mép, vẫn xám | final: màu thật')
    ap.add_argument('--prop', help='chỉ soi một prop')
    ap.add_argument('--out', type=Path, default=Path('shots/heroes'))
    ap.add_argument('--px', type=int, default=512, help='cạnh mỗi góc nhìn')
    ap.add_argument('--limit', type=int, default=8, help='số cụm rời in ra')
    ap.add_argument('--no-render', action='store_true')
    a = ap.parse_args()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sys.path.insert(0, str(Path(__file__).resolve().parents[4] / 'packages/assets/tools/heroes'))  # cho `from _lib import`
    spec = importlib.util.spec_from_file_location('hero', a.file)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    props, on = mod.build(), getattr(mod, 'ON', {})
    if a.prop and a.prop not in props:
        sys.exit(f'không có prop {a.prop}, file này có: {", ".join(props)}')
    mat = material(a.mode != 'final')
    for o in (o for objects in props.values() for o in objects):
        o.data.materials.clear()
        o.data.materials.append(mat)
        if a.mode == 'grey':
            for m in [m for m in o.modifiers if m.type in ('BEVEL', 'WEIGHTED_NORMAL')]:
                o.modifiers.remove(m)
            o.data.shade_flat()
    bpy.context.view_layer.update()
    parts = {n: [Part(o) for o in objects] for n, objects in props.items()}
    names = {p.name for ps in parts.values() for p in ps}
    bad = 0
    for k in on:
        if k not in names:
            print(f'HỞ {k}: khai trong ON nhưng không có object nào tên này')
            bad += 1
    for n in parts:
        if a.prop in (None, n):
            bad += check(n, parts[n], on, a.limit)
    if not a.no_render:
        a.out.mkdir(parents=True, exist_ok=True)
        setup(a.px)
        # prop đi kèm (lampPostGlow, giantSquidEyes) cùng gốc toạ độ nên chụp chung với prop chính
        host = {n: next((h for h in sorted(parts, key=len) if n != h and n.startswith(h)), n) for n in parts}
        for n in parts:
            if host[n] != n or (a.prop and host[a.prop] != n):
                continue
            shown = [m for m in parts if host[m] == n and not m.endswith('Edge')]  # Edge: bản sao để vẽ viền, trùng khít thân
            for m, objects in props.items():
                for o in objects:
                    o.hide_render = m not in shown
            shoot(str((a.out / f'{n}-{a.mode}.png').resolve()), [p for m in shown for p in parts[m]], a.px)
    print(f'{bad} chỗ hở đã khai' if on else 'chưa khai ON: chỉ dò được cụm rời hẳn, không biết bộ phận nào thiếu một điểm tựa')
    sys.exit(1 if bad else 0)


main()
