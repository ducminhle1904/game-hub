// Xem model chương 4 trong dev-actors.html, cùng đèn và hậu kỳ của game: ?scene=models4&set=fair|pass|den|gear (đồ đeo của năm quái), hoặc &id=<node>&file=fair|pass|den để soi một món.
// &q=low|medium|high, &yaw=độ, &dist=, &pitch=, &fx=, &fz= chỗ camera nhìn, &bare bỏ người.
// &st= trạng thái: fair: fast|hot (quả cầu lăn nhanh, vừa bị Đô Vật đánh), taken (mất tấm da) · pass: open|burst (rèm kiệu), thêm &tail cho chóp đuôi cọp · den: cool (mọi lư hương đang hồi).
import * as THREE from 'three';
import type { ClassId, EnemyKind } from '../../shared/types.ts';
import { loadSolids } from './render/assets.ts';
import { lined } from './render/stage-ball.ts';
import { U } from './render/cutaway.ts';
import type { Gfx } from './render/gfx.ts';
import { LOOKS, type FloorLook } from './render/looks.ts';
import { glow, MAT } from './render/materials.ts';

export interface Models4Host { q: URLSearchParams; gfx: Gfx; focus: THREE.Vector3; root: THREE.Object3D; hero(cls: ClassId, x: number, z: number, yaw: number): unknown; foe(kind: EnemyKind, x: number, z: number, yaw: number): unknown }
type Set4 = 'fair' | 'pass' | 'den';
/** màu của tầng chương 4; `LOOKS` chưa có tầng đó thì mượn màu chương 3 */
const LOOK: Record<Set4, string[]> = { fair: ['fair', 'grove'], pass: ['pass', 'village'], den: ['foxden', 'grove'] };
/** màu của phần tự sáng, không ghi thì là màu đèn lồng */
const LIT: Record<string, [number, number]> = {
  ball_glow: [0xffe2a0, 0.9], goal_fair_glow: [0xffc040, 1.5], goal_fox_glow: [0xc070ff, 1.7], cave_mouth_glow: [0xffb050, 2], turn_straight_glow: [0x8fe0ff, 1.4], turn_curve_glow: [0x8fe0ff, 1.4], marker_glow: [0xffd070, 1.6],
  censer_glow: [0xff7a30, 2], burrow_glow: [0xffc070, 1.1], crystal_a_glow: [0x60e8ff, 1.5], crystal_b_glow: [0x60e8ff, 1.5], plinth_glow: [0xff6a80, 1.5], throne_glow: [0xc890ff, 1.5], shoji_glow: [0xffdca8, 0.75], kitsunebi_glow: [0x2f8cff, 1.15],
};
interface At { y?: number; ry?: number; rx?: number; rz?: number; s?: number; sx?: number; to?: THREE.Object3D; lit?: [number, number]; /** màu nhân cho lưới trắng xám */ tone?: number }

export async function showModels4(h: Models4Host): Promise<{ yaw: number; dist: number; pitch: number }> {
  const { q, gfx } = h, id = q.get('id'), set = q.get('set') ?? 'fair', file = (id ? q.get('file') ?? 'fair' : set === 'gear' ? 'fair' : set) as Set4, st = q.get('st') ?? '', bare = q.has('bare');
  const geo = new Map<string, THREE.BufferGeometry>();
  for (const f of set === 'gear' ? (['fair', 'pass', 'den'] as const) : file === 'pass' ? [file] : [file, 'pass' as const]) // tầng nào cũng nạp pass.glb
    for (const [name, g] of await loadSolids(f)) geo.set(name, name === 'hide' ? lined(g) : g);
  const looks = LOOKS as Record<string, FloorLook>, look = LOOK[file].find((l) => looks[l])!;
  gfx.setBiome({ look: look as never }); gfx.setQuality((q.get('q') ?? 'high') as never);
  const white = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); white.needsUpdate = true;
  U.field.value = white; U.fieldBox.value.set(0, 0, 1, 1); for (const v of U.heroes.value) v.set(1e4, 0, 1e4); for (const v of U.heroView.value) v.set(0, 0, 1e6);
  const wild = looks[look].wild;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: wild?.earth ?? 0x45505e, roughness: 0.85 }));
  floor.receiveShadow = true; h.root.add(floor);

  const add = (name: string, x = 0, z = 0, o: At = {}): THREE.Mesh => {
    const g = geo.get(name); if (!g) throw new Error(`Không có node ${name}`);
    const lit = o.lit ?? LIT[name] ?? [0xffb050, 1.8], own = o.tone !== undefined ? MAT.solid.clone() : MAT.solid;
    if (o.tone !== undefined) { own.onBeforeCompile = MAT.solid.onBeforeCompile; own.customProgramCacheKey = MAT.solid.customProgramCacheKey; own.color.setHex(o.tone); }
    const m = new THREE.Mesh(g, name.endsWith('_glow') ? glow(lit[0], lit[1]) : own);
    m.name = name; m.castShadow = m.receiveShadow = !name.endsWith('_glow');
    m.position.set(x, o.y ?? 0, z); m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); m.scale.setScalar(o.s ?? 1); if (o.sx) m.scale.x *= o.sx;
    (o.to ?? h.root).add(m);
    return m;
  };
  /** món cùng phần tự sáng của nó */
  const both = (name: string, x = 0, z = 0, o: At = {}) => { const m = add(name, x, z, o); if (geo.has(`${name}_glow`)) add(`${name}_glow`, 0, 0, { to: m, lit: o.lit }); return m; };
  const num = (k: string, d: number) => +(q.get(k) ?? d);
  const view = (dist: number, pitch = 0.9, yaw = 0) => { h.focus.x += num('fx', 0); h.focus.z += num('fz', 0); return { yaw: (num('yaw', yaw) * Math.PI) / 180, dist: num('dist', dist), pitch: num('pitch', pitch) }; };
  const party = (at: [number, number][], yaw = Math.PI) => { if (!bare) (['warrior', 'mage', 'healer', 'archer'] as const).forEach((c, i) => at[i] && h.hero(c, at[i][0], at[i][1], yaw)); };
  const pine = (x: number, z: number, s = 1, ry = 0) => { add('pine', x, z, { s, ry, tone: wild!.bark }); add('pine_top', x, z, { s, ry, tone: wild!.leaf[0] }); };
  /** kiệu đủ bộ: rèm '' khép, 'open' vén, 'burst' bung ra */
  const kieu = (x: number, z: number, curtain: string, tail: boolean, ry = 0) => {
    const k = both('kieu', x, z, { y: 0.35, ry });
    for (const s of [1, -1]) {
      const c = add('kieu_curtain', s * 0.86, 0.96, { y: 2, sx: s, to: k });
      if (curtain === 'open') c.scale.x *= 0.22;
      if (curtain === 'burst') { c.position.set(s * 1.9, 2.5, 2.1); c.rotation.set(-0.9, s * 0.5, s * 1.1); }
    }
    if (tail) add('kieu_tail', 0, 0, { to: k });
    return k;
  };
  const censer = (x: number, z: number, ready: boolean) => {
    const c = add('censer', x, z);
    add('censer_lid', 0, 0, { to: c, y: ready ? 1.62 : 1.34, rz: ready ? 0.16 : 0 });
    if (ready) { add('censer_glow', 0, 0, { to: c }); add('censer_smoke', 0, 0, { to: c, y: 1.55 }); }
    return c;
  };

  if (id) {
    const g = geo.get(id)!, box = (g.computeBoundingBox(), g.boundingBox!), up = Math.max(0, -box.min.y); // đồ treo, quả cầu: nâng cho khỏi chìm dưới sàn
    both(id, 0, 0, { y: up }); box.getCenter(h.focus); h.focus.y += up;
    if (!bare) h.hero('warrior', box.max.x + num('side', 1.3), 0, 0);
    return view(12, 0.7, 25);
  }
  if (set === 'fair') {
    both('goal_fair', -5.2, -1.5); both('goal_fox', 5.2, -1.5);
    const b = add('ball', 0, 1.2, { y: 0.8, rx: 0.5, rz: 0.7 }); if (st === 'hot' || st === 'fast') add('ball_glow', 0, 0, { to: b, lit: st === 'hot' ? [0xff2a1a, 2] : undefined });
    both('stall_toy', -8.6, -7.6, { ry: 0.25 }); both('stall_food', -4.2, -8.8, { ry: 0.1 }); both('fair_gate', 1.2, -9.4); both('stall_lamp', 6.6, -8.2);
    both('lanterns', -5, -4.6, { y: 4.2 }); both('lanterns', 5.6, -5, { y: 4.2 });
    add('flagpole', -11, -3.5); add('flag', -11, -3.5, { y: 5 }); add('pennant', 10.4, -5.4); add('pennant', -12.4, 1.5, { ry: 0.6 });
    add('drum_big', 10.2, -0.4, { ry: -0.45 }); add('mask_rack', -9.2, 1.6, { ry: 0.5 }); add('hide_rack', 9.6, 4.4, { ry: -0.5 }); if (st !== 'taken') add('hide', 9.6, 4.4, { ry: -0.5 });
    for (const [x, z, ry] of [[-13, -7.5, 0], [11.4, -9, 2], [13.5, 2, 4]]) { add('sakura', x, z, { ry }); add('sakura_top', x, z, { ry }); }
    party([[-2.2, 3.4], [2.4, 3.6], [-4.6, 4], [0.4, 5]]);
    h.focus.set(0, 0.6, -1); return view(32);
  }
  if (set === 'pass') {
    kieu(-1.5, 0.5, st, q.has('tail'), 0.25); both('marker', -5.2, 2.6);
    add('turn_base', 5, 2.6); both('turn_curve', 5, 2.6); add('turn_base', 10, 2.6); both('turn_straight', 10, 2.6, { ry: Math.PI / 2 });
    add('boulder', 1.6, 5.2, { y: 0.98, rx: 0.6, rz: 0.4 }); both('tea_stall', -9, 0.4, { ry: 0.5 }); both('wayside', -6, -3);
    both('cave_mouth', 4.6, -7.5); for (const [n, x] of [['cliff_a', -13], ['cliff_b', -7], ['cliff_a', -1.6], ['cliff_b', 11.5]] as const) add(n, x, -7.6 - (n === 'cliff_b' ? 0.5 : 0));
    for (let i = -2; i <= 2; i++) add('ledge', i * 6, 9);
    for (const [x, z, s] of [[-11.5, -4, 1], [-3.2, -5, 0.8], [12.6, -3, 1.05], [-13, 5, 0.9]]) pine(x, z, s, x);
    for (const [x, z, ry] of [[-9.6, -5.2, 0], [9.2, -4, 2.2]]) { add('maple', x, z, { ry }); add('maple_top', x, z, { ry }); }
    add('torii', -3.4, -3.6, { ry: 0.5 }); for (let i = 0; i < 3; i++) add('torii_small', 13.4, 0.4 - i * 1.7); add('shimenawa', 4.6, -6.2, { y: 4.15 });
    both('toro', 1.2, -3.2); both('toro', -12, 1.8); add('fox_statue', 2.4, -5.2); add('fox_statue', 7, -5.2, { sx: -1 });
    party([[-3.8, 2.6], [1.2, 2.2], [-0.6, 4], [3, 6.4]]);
    h.focus.set(0, 0.8, 0); return view(34);
  }
  if (set === 'den') {
    censer(-3.2, 1, st !== 'cool'); censer(3.2, 1, false);
    both('throne', 0, -8); both('plinth', 0, -2.6); both('burrow', -9.4, -3.4, { ry: 0.6 }); both('burrow', 9.6, 3.2, { ry: -0.9 });
    both('feast', 7, -3.6, { ry: -0.25 }); for (const s of [-1, 1]) { both('candle', s * 3.4, -6.6); both('candle', s * 2.9, -0.6, { s: 0.8 }); add('couplet', s * 5.2, -8.6, { y: 4.1 }); both('lamp_hy', s * 2.6, -7.8, { y: 4.6 }); }
    add('stalac_a', -7.2, -7.6); add('stalac_b', 8.6, -7.8); add('stalac_b', -11.6, 1.2, { ry: 2 }); both('crystal_a', -6.2, -5.2); both('crystal_b', 10.8, -1); both('crystal_b', -9, 3.4, { ry: 2 }); both('crystal_a', 5.6, -6.6, { s: 0.7, ry: 1 });
    add('trap_frame', -5.6, 5.4); add('trap_door', -5.6, 5.4 - 1.05, { y: 0.12, rx: -1.9 }); add('trap_water', -5.6, 5.4);
    for (const x of [-9.2, -6.6, 6.6, 9.2]) both('shoji', x, -10.4); add('byobu', -5.4, -1.2, { ry: 0.5 }); add('shimenawa', 0, -8.3, { y: 5 });
    for (let i = 0; i < 6; i++) add('tatami', 5.6 + (i % 2) * 1.9, 5.4 + Math.floor(i / 2) * 0.95);
    for (const [x, z] of [[-7.6, 1.6], [4.6, -8.6], [-10.6, 5.6], [10.4, 0.8]]) add('higanbana', x, z); for (const [x, z] of [[-4.4, -4.4], [4.8, -1.4], [0.2, 5.6]]) add('kitsunebi_glow', x, z, { y: 1.3 });
    party([[-1, 3.2], [1.6, 3.6], [-3, 4.4], [4.4, 4.4]]);
    h.focus.set(0, 0.8, -1); return view(32);
  }
  if (set === 'gear') {
    GEAR.forEach((g, i) => h.foe(g.kind, (i - 2) * 2.9, 0, (2 - i) * 0.08));
    if (!bare) h.hero('warrior', 0, 3, Math.PI);
    return view(17, 0.8);
  }
  throw new Error(`Không có bộ ${set}`);
}

/** Đồ của năm quái: [xương, node, lật theo X]. Cách gắn mẫu cho `dress` ở rigs.ts. */
const mirror = (bone: string, node: string): [string, string, number][] => [[`${bone}l`, node, 1], [`${bone}r`, node, 1]];
const GEAR: { kind: EnemyKind; parts: [string, string, number?][] }[] = [
  { kind: 'poler', parts: [['chest', 'wrestler_torso'], ['hips', 'wrestler_cloth'], ['head', 'wrestler_head'], ...mirror('upperarm', 'wrestler_arm'), ...mirror('lowerarm', 'wrestler_fore'), ...mirror('upperleg', 'wrestler_leg'), ...mirror('lowerleg', 'wrestler_leg')] },
  { kind: 'poler', parts: [['chest', 'masker_top'], ['hips', 'masker_skirt'], ['head', 'masker_hood'], ['head', 'mask_jolly'], ...mirror('lowerarm', 'masker_sleeve')] },
  { kind: 'poler', parts: [['chest', 'snatcher_coil'], ['head', 'snatcher_veil'], ['handslotr', 'snatcher_hook']] },
  { kind: 'poler', parts: [['chest', 'roller_basket'], ['handslotr', 'roller_lever']] },
  { kind: 'poler', parts: [['chest', 'singer_top'], ['hips', 'singer_dress'], ['head', 'singer_scarf'], ...mirror('lowerarm', 'singer_sleeve')] },
];
/** Gắn đồ lên thân đã có trong cảnh. Vật liệu nhân vật đọc loại bề mặt ở kênh màu thứ tư, GLB chỉ có ba nên phải thêm (0 = vải). */
export async function dressModels4(actors: THREE.Object3D, mask?: string | null): Promise<void> {
  const all = new Map<string, THREE.BufferGeometry>(), bodies: [number, THREE.Object3D][] = [], p = new THREE.Vector3();
  for (const f of ['fair', 'pass', 'den']) for (const [n, g] of await loadSolids(f)) all.set(n, g);
  actors.traverseVisible((o) => {
    if (o.name !== 'chest' || o.getWorldPosition(p).z > 1.5) return;
    const body = (r: THREE.Object3D): boolean => { let has = false; r.traverse((k) => { has ||= k instanceof THREE.SkinnedMesh; }); return has; };
    let root = o; while (!body(root)) root = root.parent!;
    bodies.push([p.x, root]);
  });
  bodies.sort((a, b) => a[0] - b[0]).forEach(([, root], i) => {
    let skin: THREE.Material | undefined;
    root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) skin = o.material as THREE.Material; if (o.name.startsWith('poler_')) o.visible = false; });
    for (const [bone, node, side] of GEAR[i]?.parts ?? []) {
      const src = all.get(mask && node.startsWith('mask_') ? `mask_${mask}` : node); let b: THREE.Object3D | undefined;
      root.traverse((o) => { if (o.name === bone) b = o; });
      if (!src || !b) { console.error(`thiếu ${node} hoặc xương ${bone}`); continue; }
      const g = src.clone(), c = g.attributes.color, rgba = new Float32Array(c.count * 4);
      for (let k = 0; k < c.count; k++) rgba.set([c.getX(k), c.getY(k), c.getZ(k), 0], k * 4);
      g.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
      const m = new THREE.Mesh(g, skin); m.castShadow = true; m.scale.x = side ?? 1; b.add(m);
    }
  });
}
