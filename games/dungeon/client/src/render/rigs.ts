// Model, clip và cách hoà chuyển động. Hai lớp: chân (chạy theo hướng thật) và thân trên (đánh).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { dressGeneral, dressLull, dressWatch } from './foes-sleep.ts';
import type { ClassId, EnemyKind } from '../../../shared/types.ts';
import { eelBody, eelDress, hookerDress, turtleBody, turtleDress } from './foes-tide.ts';
import { frogBody, frogDress, polerDress } from './foes-raft.ts';
import { dressDrummer } from './foes-village.ts';
import { denGear, dressMasker, dressSinger, dressWrestler, fairGear } from './foes-fair.ts';
import { dressMimic, pileBody, skullBody } from './foes-bones.ts';
import { treantCore } from './treant.ts';
import { dressBlower, dressLongarm, dressMoth, mothBody } from './foes-lantern.ts';
import { keeperCore, keeperDress } from './foes-keeper.ts';
import { dressRoller, dressSnatcher, passGear } from './foes-pass.ts';
import { dressTranh } from './foes-tiger.ts';

export interface Atk {
  clip: string; /** giây trong clip lúc đòn chạm */ hit: number;
  /** giây còn giữ dáng sau khi đòn chạm */ rest?: number;
  /** clip nhảy bổ: giây khuỵu sâu nhất, giây rời đất, clip chạm đất */ low?: number; off?: number; land?: string;
}
export interface Def {
  file: string; scale: number; /** đỉnh đầu, m, để đặt tên và thanh máu */ head: number; /** bán kính bóng chân */ blob: number;
  /** gắn thêm đồ dựng bằng code lên xương hay lên gốc (thân không xương: bone('root') là chính thân); `part` tạo lưới dùng vật liệu của nhân vật */ dress?: (bone: (name: string) => THREE.Object3D | undefined, part: (g: THREE.BufferGeometry) => THREE.Mesh, root: THREE.Object3D) => void;
  /** nạp đồ cho `dress` trước khi dựng con đầu tiên */ gear?: () => Promise<void>;
  /** thân không có model: dựng bằng code */ make?: () => THREE.BufferGeometry;
  /** đầu vũ khí trong hệ khe cầm tay phải (m, theo dáng nghỉ) */ tip?: [number, number, number];
  /** xoay thêm khe cầm khi không đánh (đứng, đi, chạy): clip KayKit chĩa vũ khí ngang, đồ dài cần dựng lên */ carry?: { bone: string; euler: [number, number, number] }[];
  /** màu mắt, đầu gậy */ glow: number; rim: number; skinned: boolean; atk?: Atk[]; idle: string; walk: string; run: string;
  /** thú có xương và clip riêng nằm trong chính file model (tên clip là `<file>/<clip>`). Bảng này đổi tên clip người mà actors.ts gọi sang clip của nó */ beast?: Record<string, string>;
  /** clip khi lao nhanh hơn hẳn tốc độ chạy thường */ dash?: string;
  /** thú: lúc đi thì ghim bàn chân xuống đất (plant.ts) */ plant?: boolean;
  /** file có nhiều lưới chung bộ xương: tên lưới làm thân, và những lưới giữ lại để bật lên sau (`Actor.more`); lưới khác bỏ */ part?: string; more?: string[];
  /** cáo: số đuôi chạy bằng code (fox.ts) */ tails?: 1 | 9;
  /** mờ dần xuống chân, từ chừng này phần chiều cao */ fade?: number;
  /** to như trùm: có bóng thật, chớp nhẹ khi trúng đòn; mặc định khi scale từ 2 */ large?: boolean;
}
const hero = (file: string, o: Partial<Def> = {}): Def => ({ file, scale: 0.92, head: 2.55, blob: 0.75, glow: 0xffffff, rim: 0x6a86d8, skinned: true, idle: 'Idle', walk: 'Walking_A', run: 'Running_A', ...o });
export const HEROES: Record<ClassId, Def> = {
  // giáo dựng đứng (xoay cả bàn tay cho ngón ôm cán), khiên quay ra trước
  warrior: hero('hero_warrior', { tip: [0, 1.8, 0], carry: [{ bone: 'hand.r', euler: [0, 0, 1.4] }, { bone: 'handslot.l', euler: [-0.95, 0, 0] }] }),
  mage: hero('hero_mage', { tip: [0, 1.45, 0], carry: [{ bone: 'hand.r', euler: [-0.2, 0, 1.45] }] }),
  // cung dựng đứng cạnh người, tay đưa ra ngoài cho khỏi khuất đầu; lúc giương cung clip đã đặt đúng nên không xoay
  archer: hero('hero_archer', { tip: [0, 0.1, 0], carry: [{ bone: 'upperarm.l', euler: [0.412, -0.243, 0.208] }, { bone: 'hand.l', euler: [0.771, 0, 1.742] }] }),
  healer: hero('hero_healer', { tip: [0.24, 1.29, 0.01], carry: [{ bone: 'hand.r', euler: [-0.25, 0, 1.45] }] }),
  heracles: hero('hero_heracles', { tip: [0, 1.2, 0], head: 2.75, carry: [{ bone: 'hand.r', euler: [-2.418, -1.358, -0.511] }] }),
  orpheus: hero('hero_orpheus', { tip: [0, 0.1, 0], head: 2.8, carry: [{ bone: 'hand.l', euler: [0.131, 1.486, -1.705] }] }),
  medusa: hero('hero_medusa', { tip: [0, 0.1, 0], head: 2.85 }),
  perseus: hero('hero_perseus', { tip: [0.2, 0.95, 0], head: 2.75, carry: [{ bone: 'hand.r', euler: [0, 0, 1.4] }, { bone: 'handslot.l', euler: [-0.95, 0, 0] }] }),
  odysseus: hero('hero_odysseus', { tip: [0, 0.1, 0], head: 2.8, carry: [{ bone: 'upperarm.l', euler: [0.412, -0.243, 0.208] }, { bone: 'hand.l', euler: [0.771, 0, 1.742] }] }),
  circe: hero('hero_circe', { tip: [0, 0.9, 0], head: 2.75, carry: [{ bone: 'hand.r', euler: [-0.2, 0, 1.45] }] }),
};
const foe = (file: string, scale: number, glow: number, atk: Atk[], o: Partial<Def> = {}): Def =>
  ({ file, scale, head: 2.4 * scale, blob: 0.75 * scale, glow, rim: 0x8a5a9a, skinned: true, atk, /* Walking_D sải quá ngắn so với tốc độ trong config, chân trượt */ idle: 'Idle_Combat', walk: 'Running_B', run: 'Running_C', ...o });
const chop: Atk = { clip: '1H_Melee_Attack_Chop', hit: 0.55 }, slash: Atk = { clip: '1H_Melee_Attack_Slice_Diagonal', hit: 0.42 }, sweep: Atk = { clip: '1H_Melee_Attack_Slice_Horizontal', hit: 0.45 };
const big: Atk = { clip: '2H_Melee_Attack_Chop', hit: 0.8 }, wide: Atk = { clip: '2H_Melee_Attack_Slice', hit: 0.5 }, spin: Atk = { clip: '2H_Melee_Attack_Spin', hit: 1.0 };
export const jump: Atk = { clip: '1H_Melee_Attack_Jump_Chop', hit: 0.75 };
/** thú bốn chân: mọi clip của nó lấy trong `<file>.glb`; stand: dáng choáng, die: dáng chết, call: dáng gầm */
const beast = (file: string, scale: number, glow: number, atk: Atk[], o: Partial<Def> & { call?: string } = {}): Def => {
  const own = (c: string) => `${file}/${c}`, { call = 'idle', ...rest } = o;
  return foe(file, scale, glow, atk.map((a) => ({ ...a, clip: own(a.clip), land: a.land && own(a.land) })), {
    idle: own('idle'), walk: own('walk'), run: own('run'), ...rest, dash: rest.dash && own(rest.dash),
    beast: { Hit_A: own('hit'), Block_Hit: own('hit'), Hit_B: own('stun'), Death_C_Skeletons: own('die'), Spawn_Ground_Skeletons: own(call), Taunt_Longer: own(call) },
  });
};
export const FOES: Record<EnemyKind, Def> = {
  minion: foe('foe_minion', 0.88, 0xffb03a, [chop, slash]),
  shooter: foe('foe_shooter', 0.88, 0x8dff5a, [{ clip: '2H_Ranged_Shoot', hit: 0.3 }]),
  guard: foe('foe_guard', 1.02, 0x55d8ff, [sweep, { clip: 'Block_Attack', hit: 0.4 }]),
  caster: foe('foe_caster', 0.95, 0xd46bff, [{ clip: 'Spellcast_Shoot', hit: 0.4 }, { clip: 'Spellcast_Raise', hit: 1.1 }]),
  skull: foe('skull', 1.15, 0xffffff, [], { skinned: false, head: 1.3, blob: 0.5, make: skullBody }),
  brute: foe('foe_brute', 1.55, 0xff4a2a, [big, spin, jump], { walk: 'Running_B', run: 'Running_B' }),
  king: foe('foe_king', 2.5, 0xd27aff, [big, wide, spin, jump, { clip: 'Spellcast_Summon', hit: 2.4 }, { clip: 'Taunt_Longer', hit: 1.4 }], { head: 6.6, blob: 2, rim: 0xa050ff, walk: 'Walking_D_Skeletons', run: 'Walking_D_Skeletons' }),
  pile: foe('pile', 1.25, 0x58c8ff, [], { skinned: false, head: 1.6, blob: 1.2, rim: 0x3a9aff, make: pileBody }),
  mimic: foe('foe_minion', 0.95, 0xff5a7a, [chop, slash], { dress: (bone) => dressMimic(bone('chest')!) }),
  lurker: foe('foe_minion', 0.9, 0x9affc8, [chop, slash]),
  eel: foe('eel', 1.1, 0x6fffe8, [], { skinned: false, head: 1.4, blob: 0.7, rim: 0x3ac8c0, make: eelBody, dress: eelDress }),
  hooker: foe('foe_bones', 0.98, 0x6fffe8, [{ clip: 'Throw', hit: 0.55 }], { rim: 0x3ac8c0, dress: hookerDress }),
  turtle: foe('turtle', 1, 0x6fffe8, [], { skinned: false, head: 4.3, blob: 2.1, rim: 0x3ac8c0, make: turtleBody, dress: turtleDress }),
  watch: foe('foe_bones', 0.98, 0xffc060, [chop, { clip: 'Spellcast_Raise', hit: 1.1 }], { walk: 'Walking_D_Skeletons', head: 3, dress: dressWatch }),
  lull: foe('foe_caster', 1.02, 0xc890ff, [{ clip: 'Spellcast_Raise', hit: 1.1 }], { idle: 'Sit_Floor_Idle', dress: dressLull }),
  general: foe('foe_brute', 1.3, 0xffb040, [{ clip: 'Taunt', hit: 0.9 }, wide, big], { walk: 'Running_B', run: 'Running_B', rim: 0xc08a45, dress: dressGeneral }),
  shade: foe('foe_minion', 0.94, 0xb08aff, [], { rim: 0x6a40d0 }),
  moth: foe('moth', 1.1, 0xffffff, [], { skinned: false, make: mothBody, dress: (_b, part, root) => dressMoth(part, root), head: 2.2, blob: 0.4, rim: 0x9a70c0 }),
  blower: foe('foe_shooter', 0.98, 0xffb060, [{ clip: 'Spellcast_Shoot', hit: 0.4 }], { dress: dressBlower, rim: 0xc06040 }),
  keeper: foe('keeper', 1.5, 0xbfffe6, [], { skinned: false, head: 4.2, blob: 1.5, rim: 0x40c090, make: keeperCore, dress: (_b, _p, root) => keeperDress(root) }),
  longarm: foe('foe_bones', 1.5, 0xd0a0ff, [slash, { clip: '2H_Melee_Attack_Spin', hit: 1.0 }], { dress: dressLongarm, rim: 0x8a50e0, blob: 1.3, head: 3.7 }),
  // số `hit` khớp bảng HIT ở packages/assets/tools/dungeon/beasts/clips-*.mjs
  boar: beast('boar', 1.25, 0xff7a30, [{ clip: 'paw', hit: 1.2, rest: 0 }, { clip: 'gore', hit: 0.3 }], { head: 2.3, blob: 1, rim: 0xc08a60, dash: 'charge' }),
  tiger: beast('tiger', 1.12, 0xffc23a, [{ clip: 'swipe', hit: 0.5 }, { clip: 'pounce', hit: 0.95, low: 0.45, off: 0.62, land: 'land' }, { clip: 'roar', hit: 0.55, rest: 1.1 }], { head: 2.9, blob: 1.5, rim: 0xe8e0c0, call: 'roar', large: true, plant: true }),
  // Chương 3
  tranh: foe('foe_bones', 0.98, 0x9affc8, [], { rim: 0x60c090, dress: dressTranh, fade: 0.4 }),
  frog: foe('frog', 1.1, 0x8dff5a, [], { skinned: false, head: 1.9, blob: 0.85, rim: 0x60a040, make: frogBody, dress: frogDress }),
  poler: foe('foe_bones', 0.98, 0x6fffe8, [sweep], { rim: 0x3ac8c0, head: 3, dress: polerDress }),
  drummer: foe('foe_bones', 0.9, 0xffc060, [chop], { rim: 0xc08a45, head: 2.5, dress: dressDrummer }),
  root: foe('treant', 1, 0xc0e080, [], { skinned: false, head: 1.6, blob: 0.1, rim: 0x709040, make: treantCore }),
  treant: foe('treant', 1, 0xc0e080, [], { skinned: false, head: 6.2, blob: 2.4, rim: 0x709040, make: treantCore }),
  // Chương 4. TẠM: mượn dáng của con gần nhất, PR của từng tầng thay
  wrestler: foe('foe_bones', 1.15, 0xffb040, [{ clip: 'Unarmed_Melee_Attack_Punch_A', hit: 0.5 }, big], { rim: 0xc08a45, head: 2.9, gear: fairGear, dress: dressWrestler }),
  masker: foe('foe_bones', 0.94, 0xff7a5a, [spin, chop], { rim: 0xc06040, gear: fairGear, dress: dressMasker }),
  snatcher: foe('foe_bones', 0.94, 0xff5a7a, [slash, { clip: 'Throw', hit: 0.55 }], { rim: 0xc04060, gear: passGear, dress: dressSnatcher }),
  roller: foe('foe_bones', 1.05, 0xc8d0e0, [{ clip: '2H_Melee_Attack_Chop', hit: 0.8 }], { rim: 0x8090b0, gear: passGear, dress: dressRoller }),
  vixen: beast('fox', 0.56, 0xffd070, [{ clip: 'spit', hit: 0.5 }, { clip: 'hop', hit: 0.35, rest: 0 }], { part: 'vixen', tails: 1, head: 2.1, blob: 0.75, rim: 0xffb080, plant: true }),
  singer: foe('foe_bones', 0.94, 0xe0f0ff, [{ clip: 'Spellcast_Raise', hit: 1.1 }], { rim: 0xa0b8e0, fade: 0.4, walk: 'Walking_D_Skeletons', idle: 'Idle', gear: denGear, dress: dressSinger }),
  fox: beast('fox', 1.12, 0xffe08a, [{ clip: 'sweep', hit: 0.62 }, { clip: 'pounce', hit: 0.95, low: 0.45, off: 0.62, land: 'land' }, { clip: 'toss', hit: 0.6 }], { part: 'body', more: ['cub', 'hide'], tails: 9, head: 3.7, blob: 1.5, rim: 0xc8b0ff, call: 'sing', large: true, plant: true }),
};

const url = (f: string) => `/models/dungeon/${f}.glb`;
const LOWER = /^(root|hips|upperleg|lowerleg|foot|toes)/, /* tay treo ở ngực nên cả sống lưng phải đi cùng lớp chân */ LOWER_BEAST = /^(hips|spine|chest|thigh|shin|hock|foot|arm|fore|hand)/;
const clips = new Map<string, { low: THREE.AnimationClip; up: THREE.AnimationClip }>();
const scenes = new Map<string, THREE.Object3D>();

export const clipLength = (name: string): number => clips.get(name)?.low.duration ?? 0;

/** model đã về, dựng Actor được */
export const ready = (d: Def): boolean => !!d.make || scenes.has(d.file);
/** clip chung nạp đúng một lần: dựng lại giữa trận là mixer giữ hai bộ hành động */
let anims: Promise<void> | null = null;
export async function loadRigs(defs: Def[], onProgress?: (p: number) => void): Promise<void> {
  const add = (c: THREE.AnimationClip, name: string, lower: RegExp) => clips.set(name, {
    low: new THREE.AnimationClip(name, c.duration, c.tracks.filter((t) => lower.test(t.name))),
    up: new THREE.AnimationClip(name, c.duration, c.tracks.filter((t) => !lower.test(t.name))),
  });
  let done = 0;
  const tick = () => onProgress?.(++done / (defs.filter((d) => !d.make).length + 1));
  await Promise.all([
    ...defs.map((d) => d.gear?.()),
    (anims ??= loadGltf(url('anim_fight')).then((g) => { for (const c of g.animations) add(c, c.name, LOWER); })).then(tick),
    ...defs.filter((d) => !d.make).map((d) => loadGltf(url(d.file)).then((g) => { scenes.set(d.file, g.scene); if (d.beast) for (const c of g.animations) add(c, `${d.file}/${c.name}`, LOWER_BEAST); tick(); })),
  ]);
}

/** Bản sao của model: xương riêng, hình học dùng chung. */
export function instance(d: Def, mat: THREE.Material): { root: THREE.Object3D; mesh: THREE.Mesh; more: Map<string, THREE.SkinnedMesh> } {
  let src = scenes.get(d.file);
  if (!src && d.make) { const body = new THREE.Mesh(d.make()); body.name = 'root'; scenes.set(d.file, (src = new THREE.Group().add(body))); }
  if (!src) throw new Error(`Chưa nạp ${d.file}`);
  const root = d.skinned ? cloneSkinned(src) : src.clone();
  let mesh!: THREE.Mesh;
  const more = new Map<string, THREE.SkinnedMesh>(), drop: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (d.more?.includes(o.name)) { more.set(o.name, o as THREE.SkinnedMesh); o.visible = false; } else if (d.part && o.name !== d.part) { drop.push(o); return; } else mesh = o;
    o.material = mat; o.castShadow = true; o.receiveShadow = false;
    // khung cắt cố định đủ rộng cho mọi dáng, khỏi tính lại theo xương
    if (o instanceof THREE.SkinnedMesh) { o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 3.2); o.frustumCulled = false; }
  });
  for (const o of drop) o.removeFromParent();
  return { root, mesh, more };
}

interface Playing { a: THREE.AnimationAction; w: number }
/** Một lớp chuyển động: hoà tuyến tính sang clip mới, tổng trọng số luôn là 1. */
export class Layer {
  private list: Playing[] = [];
  private cur: Playing | null = null;
  private fade = 0.15;
  name = '';
  private mixer: THREE.AnimationMixer; private upper: boolean; private alias: Record<string, string> | undefined;
  constructor(mixer: THREE.AnimationMixer, upper: boolean, alias?: Record<string, string>) { this.mixer = mixer; this.upper = upper; this.alias = alias; }
  /** restart = phát lại từ đầu kể cả đang là clip đó; once = dừng ở khung cuối */
  play(name: string, fade: number, rate = 1, once = false, restart = false, at = 0): void {
    this.fade = fade;
    if (name === this.name && this.cur && !restart) { this.cur.a.timeScale = rate; return; }
    const c = clips.get(this.alias?.[name] ?? name);
    if (!c) return;
    const a = this.mixer.clipAction(this.upper ? c.up : c.low);
    let p = this.list.find((x) => x.a === a);
    if (!p) this.list.push((p = { a, w: this.cur ? 0 : 1 }));
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once; a.timeScale = rate; a.time = at; a.play();
    this.cur = p; this.name = name;
  }
  get time(): number { return this.cur?.a.time ?? 0; }
  get rate(): number { return this.cur?.a.timeScale ?? 1; }
  /** đang đứng ở khung do `seek` đặt */
  get held(): boolean { return this.cur?.a.timeScale === 0; }
  /** đặt clip đang phát đúng giây này và giữ ở đó */
  seek(t: number): void { if (this.cur) { this.cur.a.time = t; this.cur.a.timeScale = 0; this.cur.a.paused = false; } }
  set rate(v: number) { if (this.cur) this.cur.a.timeScale = v; }
  update(dt: number): void {
    const step = dt / Math.max(0.01, this.fade);
    let sum = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.w = p === this.cur ? Math.min(1, p.w + step) : p.w - step;
      if (p.w <= 0) { p.a.stop(); this.list.splice(i, 1); } else sum += p.w;
    }
    for (const p of this.list) p.a.setEffectiveWeight(p.w / sum);
  }
  stop(): void { for (const p of this.list) p.a.stop(); this.list.length = 0; this.cur = null; this.name = ''; }
}

/** Tốc độ lùi của bàn chân lúc nó ở sát đất (m/s): trung bình, bỏ hết khung chân đang nhấc. Mỗi phần tử là đường đi của một bàn chân, mẫu cách nhau dt giây; `near`: cao hơn chỗ thấp nhất chừng này (m) vẫn tính là chạm đất; 0 = không đo được. */
export function contactSpeed(feet: { y: number; z: number }[][], dt: number, near = 0.03): number {
  let sum = 0, n = 0;
  for (const path of feet) {
    const floor = Math.min(...path.map((p) => p.y)) + near;
    for (let i = 1; i < path.length; i++) if (path[i].y < floor && path[i - 1].y < floor) { sum += (path[i - 1].z - path[i].z) / dt; n++; }
  }
  return n ? Math.max(0, sum / n) : 0;
}

/** Tốc độ mặt đất (m/s ở scale 1) mà clip đi hay chạy ứng với: đo bàn chân đang chạm đất lùi nhanh bao nhiêu, để chân không trượt. */
export function strideSpeed(file: string, clip: string, near?: number): number {
  const src = scenes.get(file), c = clips.get(clip);
  if (!src || !c) return 4;
  const root = cloneSkinned(src), mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(c.low).play();
  const feet: THREE.Object3D[] = [];
  root.traverse((o) => { if (/^(toes\.?[lr]|(hand|foot)[LR])$/.test(o.name)) feet.push(o); });
  const N = 120, dt = c.low.duration / N, paths = feet.map((): THREE.Vector3[] => []);
  for (let i = 0; i <= N; i++) {
    // đúng cuối clip thì mixer quay về đầu, nên dừng ngay trước đó
    mixer.setTime(Math.min(i * dt, c.low.duration - 1e-6)); root.updateMatrixWorld(true);
    feet.forEach((f, k) => paths[k].push(f.getWorldPosition(new THREE.Vector3())));
  }
  // bàn chân thú nằm phẳng suốt nhịp chạm đất: đo thật sát, không thì khung vừa nhấc vừa đặt kéo số xuống 8%
  return contactSpeed(paths, dt, near) || 4;
}
