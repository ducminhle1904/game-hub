"""Bày cảnh từ lưới numpy rồi chụp bằng Cycles, ánh sáng và chỉnh màu bắt chước engine của repo:
một nắng có bóng, vòm trời ba màu, một lần dội, sương theo khoảng cách, nén sáng và grade của mẫu gfx.ts. Không texture, chỉ màu đỉnh."""
import contextlib, math, os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import bpy
import numpy as np
from mathutils import Vector
from gltf import load, to_lin

A = Path('/private/tmp/city/art')
HOME = Path.home() / 'git/game-assets-raw'
CACHE = {}
_index = {}


def find(name):
    """'city-kit-suburban/building-type-a' hoặc đường dẫn; tìm trong mọi kho."""
    if not _index:
        import json
        for p in json.load(open(A / 'measure.json')):
            q = Path(p)
            _index.setdefault(q.stem, []).append(p)
    kit, _, stem = name.rpartition('/')
    c = [p for p in _index.get(stem, []) if kit in p]
    if not c:
        raise KeyError(name)
    return sorted(c, key=len)[0]


def lin(h):
    return to_lin(np.array([(h >> s) & 255 for s in (16, 8, 0)], float) / 255)


def srgb(c):
    c = np.clip(c, 0, None)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


class M:
    """Một lưới: v (n,3), t (m,3), c (m,3,3) tuyến tính, e (m,) độ tự sáng."""
    def __init__(s, v, t, c, e=None):
        s.v, s.t, s.c = np.asarray(v, float), np.asarray(t, int), np.asarray(c, float)
        s.e = np.zeros(len(s.t)) if e is None else np.asarray(e, float)

    def copy(s):
        return M(s.v.copy(), s.t.copy(), s.c.copy(), s.e.copy())

    def at(s, x=0, y=0, z=0, yaw=0.0, k=1.0):
        k = np.broadcast_to(np.asarray(k, float), 3)
        c, d = math.cos(yaw), math.sin(yaw)
        v = s.v * k
        v = np.stack([v[:, 0] * c - v[:, 1] * d + x, v[:, 0] * d + v[:, 1] * c + y, v[:, 2] + z], 1)
        t = s.t[:, ::-1] if np.prod(k) < 0 else s.t
        col = s.c[:, ::-1] if np.prod(k) < 0 else s.c
        return M(v, t, col, s.e)

    def tint(s, fn):
        o = s.copy()
        o.c = fn(o.c)
        return o

    def size(s):
        return s.v.max(0) - s.v.min(0)


def join(ms):
    ms = [m for m in ms if m is not None and len(m.t)]
    off = np.cumsum([0] + [len(m.v) for m in ms])
    return M(np.concatenate([m.v for m in ms]), np.concatenate([m.t + o for m, o in zip(ms, off)]), np.concatenate([m.c for m in ms]), np.concatenate([m.e for m in ms]))


def model(name, clip=None, t=0.0, ground=True, center=True, skip=()):
    key = (name, clip, t, ground, center, skip)
    if key not in CACHE:
        v, tr, c, _ = load(name if '/' in name and Path(name).exists() else find(name), clip, t, skip)
        if center:
            lo, hi = v.min(0), v.max(0)
            v = v - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, 0]
        if ground:
            v = v - [0, 0, v[:, 2].min()]
        CACHE[key] = M(v, tr, c)
    return CACHE[key].copy()


def to_bpy(m, name='o', smooth=38):
    me = bpy.data.meshes.new(name)
    # gộp đỉnh trùng để pháp tuyến mượt theo góc
    q = np.round(m.v * 2000).astype(np.int64)
    _, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    v, t = m.v[first], inv[m.t]
    ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])
    t, c, e = t[ok], m.c[ok], m.e[ok]
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
    me.loops.add(len(t) * 3); me.loops.foreach_set('vertex_index', t.ravel())
    me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(len(t)) * 3)
    me.update(calc_edges=True)
    for nm, a in (('Col', np.concatenate([c.reshape(-1, 3), np.ones((len(t) * 3, 1))], 1)), ('Glow', np.repeat(e, 3)[:, None] * [1, 1, 1, 0] + [0, 0, 0, 1])):
        at = me.color_attributes.new(nm, 'FLOAT_COLOR', 'CORNER')
        at.data.foreach_set('color', a.astype(np.float32).ravel())
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(smooth))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat())
    return o


def mat():
    m = bpy.data.materials.get('dinh')
    if m:
        return m
    m = bpy.data.materials.new('dinh'); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']; b.inputs['Roughness'].default_value = 0.85; b.inputs['Specular IOR Level'].default_value = 0.25
    c = n.new('ShaderNodeVertexColor'); c.layer_name = 'Col'
    g = n.new('ShaderNodeVertexColor'); g.layer_name = 'Glow'
    l.new(c.outputs['Color'], b.inputs['Base Color']); l.new(c.outputs['Color'], b.inputs['Emission Color']); l.new(g.outputs['Color'], b.inputs['Emission Strength'])
    return m


# ngày, chiều, đêm: lấy từ MOODS trong assets/gfx.ts của skill game-engine; era chỉnh nhẹ quanh đó
MOODS = {
    'day': dict(top=0x4a90cc, horizon=0xd3ecea, ground=0x8f9a78, sun=0xfff1dc, power=3.0, dir=(-0.6, -0.35, 0.9), hemi=1.15, exposure=1.02, fog=(60, 220)),
    'dusk': dict(top=0x55609e, horizon=0xf0b8a6, ground=0x7d7a78, sun=0xffdcc0, power=2.6, dir=(-0.8, -0.45, 0.5), hemi=1.25, exposure=1.05, fog=(34, 170)),
    'night': dict(top=0x0d1230, horizon=0x2e3358, ground=0x34344a, sun=0xb4c0ff, power=1.2, dir=(0.5, -0.4, 0.8), hemi=1.3, exposure=1.15, fog=(24, 130)),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def light(mood, lamps=()):
    s = bpy.context.scene
    s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True
    n, l = s.world.node_tree.nodes, s.world.node_tree.links
    tc, sep, ramp = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB')
    mp = n.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1; mp.inputs[2].default_value = 1
    l.new(tc.outputs['Generated'], sep.inputs[0]); l.new(sep.outputs['Z'], mp.inputs[0]); l.new(mp.outputs[0], ramp.inputs[0]); l.new(ramp.outputs[0], n['Background'].inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.42, (*lin(mood['ground']), 1)
    e[1].position, e[1].color = 0.95, (*lin(mood['top']), 1)
    h = e.new(0.52); h.color = (*lin(mood['horizon']), 1)
    n['Background'].inputs[1].default_value = mood['hemi'] * 0.62
    # tia nhìn thẳng: chép công thức trời của gfx.ts, mix(chân trời, đỉnh, smoothstep(0, .6, y)) ở độ mạnh 1, nên trời khớp màu sương
    up = n.new('ShaderNodeMapRange'); up.interpolation_type = 'SMOOTHSTEP'; up.inputs[1].default_value = 0; up.inputs[2].default_value = 0.6
    mx = n.new('ShaderNodeValToRGB'); q = mx.color_ramp.elements; q[0].color, q[1].color = (*lin(mood['horizon']), 1), (*lin(mood['top']), 1)
    see, lp, mix = n.new('ShaderNodeBackground'), n.new('ShaderNodeLightPath'), n.new('ShaderNodeMixShader')
    l.new(sep.outputs['Z'], up.inputs[0]); l.new(up.outputs[0], mx.inputs[0]); l.new(mx.outputs[0], see.inputs[0])
    l.new(lp.outputs['Is Camera Ray'], mix.inputs[0]); l.new(n['Background'].outputs[0], mix.inputs[1]); l.new(see.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], n['World Output'].inputs[0])
    d = Vector(mood['dir']).normalized()
    L = bpy.data.lights.new('nang', 'SUN'); L.energy, L.angle = mood['power'] * 1.05, math.radians(2.2); L.color = lin(mood['sun'])
    o = bpy.data.objects.new('nang', L); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); s.collection.objects.link(o)
    for (x, y, z), color, power, r in lamps:
        P = bpy.data.lights.new('den', 'POINT'); P.energy, P.color, P.shadow_soft_size = power, lin(color), r
        q = bpy.data.objects.new('den', P); q.location = (x, y, z); s.collection.objects.link(q)


def camera(eye, at, fov=35, ortho=None):
    s = bpy.context.scene
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o
    o.location = eye; o.rotation_euler = (Vector(at) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); c.clip_end = 3000
    if ortho:
        c.type, c.ortho_scale = 'ORTHO', ortho
    return o


@contextlib.contextmanager
def quiet():
    sys.stdout.flush(); keep, null = os.dup(1), os.open(os.devnull, os.O_WRONLY); os.dup2(null, 1)
    try:
        yield
    finally:
        os.dup2(keep, 1); os.close(keep); os.close(null)


def blur(a, r):
    k = np.exp(-0.5 * (np.arange(-int(r * 2.5), int(r * 2.5) + 1) / r) ** 2); k /= k.sum()
    for ax in (0, 1):
        n = a.shape[ax]
        f = np.fft.rfft(a, 2 * n, axis=ax); g = np.fft.rfft(k, 2 * n)
        sh = [1, 1, 1]; sh[ax] = -1
        a = np.take(np.fft.irfft(f * g.reshape(sh), 2 * n, axis=ax), np.arange(n) + len(k) // 2, axis=ax)
    return a


def neutral(c):
    """Khronos Neutral, chép từ FINAL trong packages/core/src/render/shaders.ts."""
    x = c.min(2, keepdims=True); c = c - np.where(x < 0.08, x - 6.25 * x * x, 0.04)
    p = np.maximum(c.max(2, keepdims=True), 1e-6); n = 1 - 0.0576 / np.maximum(p - 0.52, 1e-3)
    d = c * n / p; d = d + (n - d) * (1 - 1 / (0.15 * (p - n) + 1))
    return np.clip(np.where(p < 0.76, c, d), 0, 1)


TONE = neutral


def shoot(path, mood, w=1600, h=900, samples=48, bloom=0.5, vig=0.28, sat=1.05, con=1.05, haze=True, tilt=0.0):
    s = bpy.context.scene
    s.render.engine, s.cycles.device, s.cycles.samples, s.cycles.seed = 'CYCLES', 'CPU', samples, 0
    s.cycles.use_denoising, s.cycles.denoiser = True, 'OPENIMAGEDENOISE'
    s.cycles.max_bounces, s.cycles.diffuse_bounces, s.cycles.glossy_bounces = 2, 1, 1
    s.render.resolution_x, s.render.resolution_y, s.render.threads_mode, s.render.threads = w, h, 'FIXED', int(os.environ.get('LUONG', 2))
    s.view_settings.view_transform = 'Raw'
    s.view_layers[0].use_pass_z = True
    s.use_nodes = True
    nt = s.node_tree; nt.nodes.clear()
    rl = nt.nodes.new('CompositorNodeRLayers'); tmp = Path(path).with_suffix('')
    f = nt.nodes.new('CompositorNodeOutputFile'); f.base_path = str(tmp.parent); f.format.file_format = 'OPEN_EXR'; f.format.color_depth = '32'
    f.file_slots.clear(); f.file_slots.new(tmp.name + '_c'); f.file_slots.new(tmp.name + '_z')
    nt.links.new(rl.outputs['Image'], f.inputs[0]); nt.links.new(rl.outputs['Depth'], f.inputs[1])
    s.render.filepath = str(tmp) + '_raw'
    with quiet():
        bpy.ops.render.render(write_still=False)
    def px(k):
        p = f'{tmp}_{k}{s.frame_current:04d}.exr'
        i = bpy.data.images.load(p); i.colorspace_settings.name = 'Non-Color'
        a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); os.remove(p)
        return a.reshape(h, w, 4)[::-1].astype(float)
    c, z = px('c')[..., :3], px('z')[..., 0]
    finish(path, c, z, mood, bloom, vig, sat, con, haze, tilt)


def finish(path, c, z, mood, bloom, vig, sat, con, haze, tilt):
    from PIL import Image
    h, w = z.shape
    sky = z > 2900
    if haze:
        n, f = mood['fog']
        k = np.clip((z - n) / (f - n), 0, 1)[..., None]; k = k * k * (3 - 2 * k)
        k[sky] = 0
        c = c * (1 - k) + lin(mood['horizon']) * k
    if bloom:
        hot = np.clip(c - 1, 0, 6)
        c = c + bloom * (blur(hot, h / 180) * 0.6 + blur(hot, h / 50) * 0.4)
    lum = (c @ [0.2126, 0.7152, 0.0722])[..., None]
    c = c * np.clip(((lum + 0.03) / (blur(lum, h / 28) + 0.03)) ** 0.12, 0.75, 1.3)  # CLARITY
    c = srgb(TONE(np.clip(c, 0, None) * mood['exposure']))
    l = (c @ [0.2126, 0.7152, 0.0722])[..., None]
    c = l + (c - l) * sat; c = (c - 0.5) * con + 0.5
    x = np.clip(l / 0.5, 0, 1); c = c + np.array([0.016, 0.008, 0.032]) * (1 - x * x * (3 - 2 * x))
    y, xx = np.mgrid[0:h, 0:w]; q = ((xx / w - 0.5) ** 2 + (y / h - 0.5) ** 2)[..., None] * 1.5
    x = np.clip((q - 0.14) / 0.51, 0, 1); c = c * (1 - vig * x * x * (3 - 2 * x))
    c = np.clip(c, 0, 1)
    if tilt:
        b = blur(c, h / 200 * tilt); r = np.abs(y / h - 0.55)[..., None]; k = np.clip((r - 0.22) / 0.28, 0, 1); c = c * (1 - k) + b * k
    Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path)
    print('ảnh', path)
