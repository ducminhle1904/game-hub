"""Rút lưới và động tác của Rocketbox (MIT) ra npz để các bước sau chỉ cần numpy.
rut.py nguoi <tên...>  -> tmp/luoi/<tên>.npz    rut.py dong <clip...> -> tmp/dong/<clip>.npz
Mét, Z lên, mặt trước -Y. Nét mặt trộn sẵn từ khuôn mặt đi kèm: cười nhẹ, nhướng trong chân mày, để không ai nhíu mày."""
import bpy, sys, os, re, numpy as np
R = '/private/tmp/city/art/nguoi/raw/rocketbox'; OUT = '/private/tmp/city/art/nguoi/tmp'; mode, names = sys.argv[1], sys.argv[2:]
FACE = {'AK_44_MouthSmileLeft': .34, 'AK_45_MouthSmileRight': .34, 'AK_03_BrowInnerUp': .28, 'AK_04_BrowOuterUpLeft': .1, 'AK_05_BrowOuterUpRight': .1, 'AK_01_BrowDownLeft': -.25, 'AK_02_BrowDownRight': -.25}
MOOD = dict(vui={'AK_44_MouthSmileLeft': 1.5, 'AK_45_MouthSmileRight': 1.5, 'AK_07_CheekSquintLeft': .55, 'AK_08_CheekSquintRight': .55, 'AK_03_BrowInnerUp': .3, 'AK_04_BrowOuterUpLeft': .5, 'AK_05_BrowOuterUpRight': .5, 'AK_28_MouthDimpleLeft': .3, 'AK_29_MouthDimpleRight': .3},
            buon={'AK_44_MouthSmileLeft': -.34, 'AK_45_MouthSmileRight': -.34, 'AK_30_MouthFrownLeft': .8, 'AK_31_MouthFrownRight': 1.5, 'AK_03_BrowInnerUp': 1.0, 'AK_04_BrowOuterUpLeft': -.5, 'AK_05_BrowOuterUpRight': -.5, 'AK_09_EyeBlinkLeft': .22, 'AK_10_EyeBlinkRight': .22, 'AK_42_MouthShrugLower': .08})
fix = lambda n: re.sub(r'^Bip02', 'Bip01', n)
def arm(f): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f); return next(o for o in bpy.data.objects if o.type == 'ARMATURE')
if mode == 'nguoi':
    os.makedirs(f'{OUT}/luoi', exist_ok=True)
    for n in names:
        A = arm(f'{R}/{n}/{n}_facial.fbx'); o = next(o for o in bpy.data.objects if o.type == 'MESH'); me = o.data; W = np.array(o.matrix_world); co = np.zeros(len(me.vertices) * 3); K = me.shape_keys.key_blocks
        K['Basis'].data.foreach_get('co', co); base = co.reshape(-1, 3).copy(); v = base.copy()
        for k, a in FACE.items(): K[k].data.foreach_get('co', co); v += (co.reshape(-1, 3) - base) * a
        mood = {}
        for m, F in MOOD.items():
            q = np.zeros_like(base)
            for k, a in F.items(): K[k].data.foreach_get('co', co); q += (co.reshape(-1, 3) - base) * a
            mood[m] = q @ W[:3, :3].T
        v = v @ W[:3, :3].T + W[:3, 3]; me.calc_loop_triangles(); T = np.array([t.vertices[:] for t in me.loop_triangles]); L = np.array([t.loops[:] for t in me.loop_triangles]); uv = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)[L]
        mats = [m.name.split('.')[0].split('_', 1)[1] for m in me.materials]; names3 = ['body', 'head', 'opacity'] + sorted({m for m in mats} - {'body', 'head', 'opacity'}); mat = np.array([names3.index(mats[t.material_index]) for t in me.loop_triangles])
        bones = [fix(b.name) for b in A.data.bones]; w = np.zeros((len(v), len(bones)), 'f4'); gi = [bones.index(fix(g.name)) if fix(g.name) in bones else -1 for g in o.vertex_groups]
        for i, q in enumerate(me.vertices):
            for g in q.groups:
                if gi[g.group] >= 0: w[i, gi[g.group]] += g.weight
        AW = np.array(A.matrix_world); B = np.array([AW @ np.array(b.matrix_local) for b in A.data.bones]); par = np.array([bones.index(fix(b.parent.name)) if b.parent else -1 for b in A.data.bones])
        lone = np.flatnonzero(w.sum(1) <= .5); good = np.flatnonzero(w.sum(1) > .5)  # đỉnh quên gán xương thì theo đỉnh gần nhất
        for q in lone: w[q] = w[good[np.argmin(np.linalg.norm(v[good] - v[q], axis=1))]]
        np.savez_compressed(f'{OUT}/luoi/{n}.npz', v=v, t=T, uv=uv, mat=mat, w=w / w.sum(1, keepdims=True), bones=bones, B=B, par=par, mats=names3, **mood); print(n, len(v), len(T), 'xương', len(bones), {m: int((mat == i).sum()) for i, m in enumerate(names3)}, flush=True)
else:
    os.makedirs(f'{OUT}/dong', exist_ok=True)
    for n in names:
        A = arm(f'{R}/anim/{n}.max.fbx'); s = bpy.context.scene; a, b = [int(round(x)) for x in A.animation_data.action.frame_range]; bones = [fix(x.name) for x in A.data.bones if not x.name.endswith('Nub')]; P = [A.pose.bones[x.name] for x in A.data.bones if not x.name.endswith('Nub')]; F = []
        for f in range(a, b + 1): s.frame_set(f); M = A.matrix_world; F.append([np.array(M @ p.matrix) for p in P])
        F = np.array(F); np.savez_compressed(f'{OUT}/dong/{n}.npz', W=F, bones=bones, fps=30); print(n, F.shape, 'gốc đi', np.round(F[-1, 0, :3, 3] - F[0, 0, :3, 3], 3))
