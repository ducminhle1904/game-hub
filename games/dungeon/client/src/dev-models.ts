// Xem model chương 3 trong dev-actors.html, cùng đèn và hậu kỳ của game: ?scene=models&set=raft|river|village|treant|gear|all&file=river|village|treant, hoặc &id=<node> để soi một món.
// &q=low|medium|high, &yaw=độ, &dist=, &pitch=, &st= trạng thái (treant: closed|open|torn|rage|dead, thêm &root để bày rễ cái; village: nga|lam|none; raft: red), &near lại gần Mộc Tinh, &bare bỏ người và vùng báo đòn, &two vẽ cả mặt sau (khác ảnh thường là có mặt bị lộn).
import * as THREE from 'three';
import type { ClassId, EnemyKind, Shape, TeleKind } from '../../shared/types.ts';
import { loadSolids } from './render/assets.ts';
import { U } from './render/cutaway.ts';
import type { Gfx } from './render/gfx.ts';
import { LOOKS, type FloorLook } from './render/looks.ts';
import { glow, MAT } from './render/materials.ts';

export interface ModelsHost {
  q: URLSearchParams; gfx: Gfx; focus: THREE.Vector3; root: THREE.Object3D;
  hero(cls: ClassId, x: number, z: number, yaw: number): unknown; foe(kind: EnemyKind, x: number, z: number, yaw: number): unknown;
  tele(kind: TeleKind, shape: Shape, x: number, z: number, yaw: number, dur: number): void;
}
const FILES = ['river', 'village', 'treant'] as const;
const LIT: Record<string, [number, number]> = { treant_heart_glow: [0xfff0cf, 1.25], treant_eyes_glow: [0xffe27a, 2.2], lantern_glow: [0xffc27a, 1.5], raft_glowL: [0x9fe8ff, 1.1], raft_glowR: [0x9fe8ff, 1.1], soul_glow: [0xbfe8ff, 1.15], shrine_glow: [0xffd08a, 1.5], offering_glow: [0xffc060, 2], fruit_glow: [0xffe6a8, 1.6], stalk_nga_glow: [0xfff0c0, 1.5], stalk_lam_glow: [0xa8ecff, 1.5] };
/** không khí của tầng 2 và 3 khi `LOOKS` chưa có: số đã thử ở báo cáo hình */
const SKY: Record<string, FloorLook> = {
  river: { sky: 0xa8c8b0, ground: 0x4a3a20, moon: 0xffdca8, hemi: 0.7, key: 2.2, sun: [0.75, 0.62, 0.25], fog: [0x4a5a34, 34, 70], shade: [0.03, 0.04, 0.02], tint: [1.02, 1, 0.97], mist: [0.1, 0.11, 0.07, 0.4, -0.9, 1.5], lamps: 0.8, abyss: 0x3a5048 },
  village: { sky: 0xa4b0ba, ground: 0x303236, moon: 0xdce6ee, hemi: 0.95, key: 1.35, sun: [-0.35, 1, 0.3], fog: [0x262b30, 30, 60], shade: [0.025, 0.03, 0.04], tint: [1, 1, 1.01], mist: [0.05, 0.06, 0.08, 0.5, -0.9, 1.5], lamps: 0.8, abyss: 0x2a3440 },
};

/** Dựng cảnh, trả camera: góc quanh trục đứng, khoảng cách, độ chúc. */
export async function showModels(h: ModelsHost): Promise<{ yaw: number; dist: number; pitch: number }> {
  const { q, gfx } = h, id = q.get('id'), set = q.get('set') ?? (id ? 'one' : 'treant');
  const geo = new Map<string, THREE.BufferGeometry>(), from = new Map<string, string>();
  for (const f of FILES) for (const [name, g] of await loadSolids(f)) { geo.set(name, g); from.set(name, f); }
  const wet = set === 'raft' || set === 'river' || (set === 'gear') || (set === 'all' && q.get('file') === 'river') || (!!id && from.get(id) === 'river');
  const look = wet ? 'river' : 'village', looks = LOOKS as Record<string, FloorLook>;
  looks[look] ??= SKY[look];
  gfx.setBiome({ look: look as never }); gfx.setQuality((q.get('q') ?? 'high') as never);
  const white = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); white.needsUpdate = true;
  U.field.value = white; U.fieldBox.value.set(0, 0, 1, 1); for (const v of U.heroes.value) v.set(1e4, 0, 1e4); for (const v of U.heroView.value) v.set(0, 0, 1e6);
  if (q.has('two')) MAT.solid.side = THREE.DoubleSide;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: set === 'raft' || set === 'river' ? 0x2f7c84 : 0x62605e, roughness: 0.8 }));
  floor.receiveShadow = true; h.root.add(floor);
  if (set === 'raft' || set === 'river') floor.position.y = -0.4;

  const add = (name: string, x = 0, z = 0, o: { y?: number; ry?: number; rx?: number; rz?: number; s?: number; sx?: number; to?: THREE.Object3D; color?: [number, number] } = {}): THREE.Mesh => {
    const g = geo.get(name); if (!g) throw new Error(`Không có node ${name}`);
    const lit = o.color ?? LIT[name], m = new THREE.Mesh(g, name.includes('glow') ? glow(lit?.[0] ?? 0xffffff, lit?.[1] ?? 1.4) : MAT.solid);
    m.name = name; m.castShadow = m.receiveShadow = !name.includes('glow');
    m.position.set(x, o.y ?? 0, z); m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0); m.scale.setScalar(o.s ?? 1); if (o.sx) m.scale.x *= o.sx;
    (o.to ?? h.root).add(m);
    return m;
  };
  /** món cùng phần tự sáng của nó */
  const both = (name: string, x = 0, z = 0, o: Parameters<typeof add>[3] = {}) => { const m = add(name, x, z, o); if (geo.has(`${name}_glow`)) add(`${name}_glow`, x, z, o); return m; };
  const party = (at: [number, number][], yaw = Math.PI) => { if (!q.has('bare')) (['warrior', 'mage', 'healer', 'archer'] as const).forEach((c, i) => h.hero(c, at[i][0], at[i][1], yaw)); };
  const danger = (shape: Shape, x: number, z: number, yaw = 0) => { if (!q.has('bare')) h.tele('danger', shape, x, z, yaw, 60); };
  const num = (k: string, d: number) => +(q.get(k) ?? d);
  const view = (dist: number, pitch = 0.9, yaw = 45) => ({ yaw: (num('yaw', yaw) * Math.PI) / 180, dist: num('dist', dist), pitch: num('pitch', pitch) });

  const raft = () => { add('raft'); add('raft_glowL', 0, 0, { color: q.get('st') === 'red' ? [0xff4030, 1.3] : undefined }); add('raft_glowR'); add('raft_prow'); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) add('raft_rail', s * 9.9, -6 + i * 3, { ry: Math.PI / 2 }); };
  const frog = (x: number, z: number, ry: number, leap = 0) => {
    const g = new THREE.Group(); g.position.set(x, leap * 1.6, z); g.rotation.y = ry; h.root.add(g);
    add('frog_body', 0, 0, { to: g }); add('frog_throat', 0, 0.42, { y: 0.4, s: leap ? 0.8 : 1, to: g });
    for (const s of [-1, 1]) { add('frog_arm', s * 0.42, 0.34, { y: 0.42, sx: s, rx: leap * -0.9, to: g }); add('frog_leg', s * 0.5, -0.4, { y: 0.42, sx: s, rx: leap * 1.5, to: g }); }
  };
  const crane = (x: number, z: number, ry: number, flap: number, s = 1.35) => {
    const g = new THREE.Group(); g.position.set(x, 3.4, z); g.rotation.y = ry; g.scale.setScalar(s); h.root.add(g);
    add('crane_body', 0, 0, { to: g }); for (const k of [-1, 1]) add('crane_wing', k * 0.13, 0.05, { y: 0.1, sx: k, rz: k * flap, to: g });
  };
  const treant = (st: string) => {
    const t = add('treant_trunk'), rage = st === 'rage', dead = st === 'dead', torn = st === 'torn' || rage || dead;
    if (!dead) add('treant_crown', 0, -0.35, { y: 4.35, to: t });
    for (const s of [1, -1]) add('treant_arm', s * 0.72, 0.1, { y: 3.55, rz: s * (rage ? 0.75 : dead ? -0.55 : 0), rx: rage ? -0.5 : dead ? 0.3 : 0, sx: s, to: t });
    const face = add('treant_face', 0, 0, { to: t });
    for (const s of [1, -1]) add('treant_brow', s * 0.2, 1.1, { y: dead ? 3.48 : 3.56, rz: s * (rage ? 0.5 : dead ? -0.35 : 0.25), sx: s, to: face });
    add('treant_jaw', 0, 0.75, { y: rage ? 2.46 : dead ? 2.55 : 2.7, rx: rage ? 0.35 : dead ? 0.25 : st === 'closed' ? 0.06 : 0.15, to: face });
    if (!dead) add('treant_eyes_glow', 0, 0, { to: face, color: rage ? [0xff5a3a, 2.6] : undefined });
    const hole = add('treant_heart_hole', 0, 0, { to: t });
    add('treant_heart_glow', 0, 0.98, { y: 1.28, to: hole, s: rage ? 1.12 : 1, color: dead ? [0x6a5f58, 0.5] : undefined });
    if (torn) add('treant_torn', 0, 0, { to: hole });
    else for (const s of [1, -1]) add('treant_bark', s * 0.585, 0.92, { y: 1.28, ry: st === 'open' ? s * 1.9 : 0, sx: s, to: hole });
    if (st !== 'closed') return t;
    if (q.has('root')) for (const s of [1, -1]) add('treant_mainroot', s * 2.9, 1.15, { sx: s, to: t });
    return t;
  };
  const furrow = (a: [number, number], b: [number, number]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), n = Math.ceil(l / 1.2), ry = Math.atan2(dx, dz);
    for (let i = 0; i < n; i++) add(i % 2 ? 'furrow_b' : 'furrow_a', a[0] + (dx * (i + 0.5)) / n, a[1] + (dz * (i + 0.5)) / n, { ry: ry + (i % 3 ? 0 : Math.PI) });
    add('furrow_end', b[0], b[1], { ry });
  };
  const dinh = (x: number, z: number, ry: number) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; h.root.add(g); add('roof', 0, 0, { y: 2.25, to: g }); for (const a of [-1, 1]) for (const b of [-1, 1]) add('post', a * 2.8, b * 1.3, { to: g }); };
  const drum = (x: number, z: number) => { add('drum', x, z); add('drum_stick', x - 0.25, z + 0.42, { y: 1.2, ry: 0.3 }); add('drum_stick', x + 0.3, z + 0.4, { y: 1.22, ry: 2.4 }); };

  if (set === 'raft' || set === 'river') {
    raft(); party([[-2, 1.5], [1, 3.5], [3.2, 0.5], [-4.5, 4]]);
    danger({ k: 'circle', r: 2.2 }, -3, -3); danger({ k: 'line', l: 9, w: 3 }, 3.5, -6.5, 0);
    frog(1.2, -3.6, 0.6); if (set === 'raft') return view(30);
    frog(8.2, -2.5, -0.9, 1);
    for (const [s, ry] of [[-1, Math.PI / 2], [1, -Math.PI / 2]] as const) for (let i = -4; i < 4; i++) add((i + (s > 0 ? 1 : 0)) % 2 ? 'bank_a' : 'bank_b', s * 16.5, i * 8 + 4, { y: -0.4, ry });
    for (const [n, x, z] of [['reef_a', -12.6, -5], ['reef_b', 3, -14.5], ['reef_c', 12.8, -9], ['drift_log', -4, -13], ['sandbar', -11, -22]] as const) add(n, x, z, { y: -0.4, ry: x });
    add('dock', 13.9, 6, { ry: -Math.PI / 2 }); both('lantern', 16.5, -3, { y: 0.2, ry: -1 }); both('lantern', -16.4, 5, { y: 0.2, ry: 1.3 });
    add('stake', 11.9, 1, { y: -0.4 }); add('stake', 12.4, 2.2, { y: -0.4, ry: 2 }); add('crane_stand', -13.4, 2, { y: -0.35, ry: 1.2, s: 1.2 }); add('crane_stand', -14, 3.4, { y: 0, ry: 2.2, s: 1.2 });
    crane(-7, -6.5, 2.6, 0.35); crane(-10.5, -6, 2.6, -0.1); crane(-9, -9.5, 2.6, 0.55);
    add('paddle', 9.2, 5.8, { y: 1.3, rz: -0.9 }); add('pole', -8.6, 2, { y: 0.1, rx: Math.PI / 2 });
    return view(36);
  }
  if (set === 'village') {
    const st = q.get('st'), up = st !== 'lam';
    if (st !== 'none') for (let i = 0; i < 8; i++) { if (up) add('bamboo_nga', -7 + i * 2, 1.2); add('bamboo_nga_cut', -7 + i * 2, 1.2); if (!up) add('bamboo_lam', -9 + i * 2, -3); add('bamboo_lam_cut', -9 + i * 2, -3); }
    both('stalk_nga', 9.6, 1.6); both('stalk_lam', -11.4, -2.6);
    party([[-3, 3.6], [0, 4.6], [3, 3.6], [5.8, 5]]); drum(0.4, -0.9); danger({ k: 'line', l: 16, w: 3.5 }, up ? 7 : -10, up ? -3 : 1.2, up ? -Math.PI / 2 : Math.PI / 2);
    if (!q.has('bare')) for (const [x, z] of [[-3.5, -1], [3.6, -0.8], [5, -5]]) h.foe('minion', x, z, 0);
    add('gate', -11, 5.6, { ry: 0.6 }); both('shrine', 10.6, -5.4, { ry: -0.5 }); dinh(1.5, -10, 0); both('offering', 8.3, -3.4); both('soul', -6.5, -5.4, { y: 0.35, ry: 0.5 }); both('soul', 6.6, -6.6, { y: 0.35, ry: -0.3 }); both('fruit', -6.2, 6.3, { y: 1, rz: 0.5 });
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 1.3 + 2.55 - Math.PI * 0.1, r = 16.5 + (i % 3) * 1.3; add(`bamboo_tall_${'ab'[i % 2]}`, Math.cos(a) * r, Math.sin(a) * r * 0.86, { ry: i * 1.3 }); }
    return view(34, 0.9, 0);
  }
  if (set === 'gear') {
    for (const [x, k] of [[-2.2, 'poler'], [2.2, 'drummer']] as const) h.foe('minion', x, 0, k === 'poler' ? 0.3 : -0.3);
    if (!q.has('bare')) h.hero('warrior', 0, 1.2, 0);
    frog(-5, 0.4, 0.5); frog(5, 0.4, -0.5, 0.7);
    return view(15, 0.75, 0);
  }
  if (set === 'treant') {
    const st = q.get('st') ?? 'closed'; treant(st).position.z = -4;
    party([[-4.2, 3.4], [-1.4, 4.6], [1.6, 4.2], [4.4, 3]]);
    if (st !== 'dead' && !q.has('bare')) { furrow([-1.1, -2.7], [-4.9, 0.2]); danger({ k: 'circle', r: 1.8 }, -6.4, 1.3); furrow([1.1, -2.7], [6.2, 0.4]); add('root_hook', 8, 1.3, { ry: -1.9 }); }
    h.focus.set(0, q.has('near') ? 2.9 : 1.6, q.has('near') ? -4 : -1); return view(q.has('near') ? 15 : 30, 0.9, 0);
  }
  if (set === 'all') {
    const names = [...geo.keys()].filter((n) => from.get(n) === (q.get('file') ?? 'river') && !/glow|raft$|_prow/.test(n)), box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3();
    let x = 0, z = 0, deep = 0; const W = 30, g = new THREE.Group(); h.root.add(g);
    for (const n of names) {
      box.setFromBufferAttribute(geo.get(n)!.attributes.position as THREE.BufferAttribute); box.getSize(size); box.getCenter(c);
      if (x + size.x > W) { x = 0; z += deep + 1.6; deep = 0; }
      both(n, x + size.x / 2 - c.x, z - c.z, { y: box.min.y < -0.3 ? -box.min.y : 0, to: g }); x += size.x + 0.9; deep = Math.max(deep, size.z * 0.7 + size.y * 0.55);
    }
    g.position.set(-W / 2, 0, -z / 2); return view(42, 0.8, 0);
  }
  if (set === 'one' && id) { box1(both(id).geometry, h.focus); if (!q.has('bare')) h.hero('warrior', h.focus.x + num('side', 2.5), 0, 0); return view(12, 0.7, 25); }
  throw new Error(`Không có bộ ${set}`);
}
function box1(g: THREE.BufferGeometry, out: THREE.Vector3): void { g.computeBoundingBox(); g.boundingBox!.getCenter(out); }
/** Đồ đeo của hai quái mới, gắn thử lên lính xương đã có trong cảnh. */
export async function dressModels(actors: THREE.Object3D): Promise<void> {
  const [river, village] = await Promise.all([loadSolids('river'), loadSolids('village')]), foes: THREE.Object3D[] = [];
  actors.traverse((o) => { if (o.visible && o.name === 'chest' && o.getWorldPosition(new THREE.Vector3()).y > 0) foes.push(o); });
  for (const chest of foes) {
    const root = chest.parent!.parent!.parent!, at = chest.getWorldPosition(new THREE.Vector3()), key = at.x < -1 ? 'poler' : at.x > 1 ? 'drummer' : null;
    if (!key || Math.abs(at.x) > 3.5 || Math.abs(at.z) > 1) continue;
    const part = (bone: string, name: string) => { const g = (key === 'poler' ? river : village).get(name); let b: THREE.Object3D | undefined; root.traverse((o) => { if (o.name === bone) b = o; }); if (g && b) { const m = new THREE.Mesh(g, MAT.solid); m.castShadow = true; b.add(m); } };
    part('handslotr', key === 'poler' ? 'poler_pole' : 'drummer_stick'); part('head', `${key}_scarf`); part('chest', key === 'poler' ? 'poler_cape' : 'drummer_tube');
  }
}
