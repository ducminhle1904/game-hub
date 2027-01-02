// Người chơi, quái, Vua Xương: hoà chuyển động, đòn đánh, trúng đòn, trạng thái trên thân, chết và hiện ra.
import { covered } from './blast.ts';
import { Heroes2 } from './heroes2.ts';
import { Heroes3, type Moment3, type PetView, type PropKind } from './heroes3.ts';
import * as THREE from 'three';
import { statueSource } from './epic/statue.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { damp } from '@hub/core/math.ts';
import { angDiff } from '../../../shared/shapes.ts';
import { CLASSES, ENEMIES, LEAP, PERSEUS, RAFT, SLEEP, TREANT } from '../../../shared/config.ts';
import { leapAt, type Leap, type LeapPos } from '../../../shared/leap.ts';
import { ACT, EF, ENEMY_KINDS, PF } from '../../../shared/types.ts';
import type { ClassId, EnemyKind, GameEvent, SnapEnemy, ObjKind, V2 } from '../../../shared/types.ts';
import type { ActorsApi, ViewPlayer } from '../contracts.ts';
import { BONE_MAT, boneHand } from './keeper.ts';
import { actorMaterial, makeUniforms, type ActorUniforms } from './actor-material.ts';
import { Holding } from './holding.ts';
import { Plant } from './plant.ts';
import { Tails } from './fox.ts';
import { Hens, type HenView } from './hens.ts';
import { StandIns } from './stand-in.ts';
import { lightOf, lightShadow, lineOf } from './light-mesh.ts';
import { jump, FOES, HEROES, Layer, clipLength, instance, loadRigs, ready, strideSpeed, type Def } from './rigs.ts';
import { Decals, DE } from './fx-decals.ts';
import { SH, Sprites } from '@hub/core/render/particles.ts';
import { Orbit } from './orbit.ts';
import { Hecate } from './hecate.ts';
import { CROWD, HERD } from './critters.ts';
import { animateTide, type Creature } from './foes-tide.ts';
import { animate as lampFoe } from './foes-lantern.ts';
import { animateKeeper, KEEPER_POSE } from './foes-keeper.ts';
import { LAMP } from './stage-lantern.ts';
import { animateFrog } from './foes-raft.ts';
import { loadRiver } from './river.ts';
import { fangGeo } from './forest-shapes.ts';

interface Skill { clip: string; /** giây diễn */ dur: number; /** bỏ qua phần giơ tay đầu clip */ from?: number; /** giây trong clip lúc vũ khí đã chạm */ hit?: number }
const sk = (clip: string, dur: number, from = 0, hit = 0): Skill => ({ clip, dur, from, ...(hit ? { hit } : {}) });
const SKILLS: Record<ClassId, { a: Skill[]; b?: Skill; q: Skill; r: Skill }> = {
  warrior: { a: [sk('1H_Melee_Attack_Stab', 0.38, 0.3, 0.5), sk('1H_Melee_Attack_Stab', 0.38, 0.3, 0.5), sk('1H_Melee_Attack_Slice_Horizontal', 0.5, 0.22)], q: sk('Block_Attack', 0.45), r: sk('Cheer', 1.0, 0.15) },
  mage: { a: [sk('Spellcast_Shoot', 0.42, 0.1)], b: sk('Use_Item', 0.3, 0.4), q: sk('Spellcast_Raise', 0.65, 0.4), r: sk('Spellcast_Long', 1.2, 0.3) },
  healer: { a: [sk('Spellcast_Shoot', 0.42, 0.1)], q: sk('Spellcast_Raise', 0.65, 0.4), r: sk('Spellcast_Long', 1.2, 0.3) },
  archer: { a: [sk('2H_Ranged_Shoot', 0.36, 0.05, 0.3)], b: sk('Throw', 0.5, 0.35), q: sk('2H_Ranged_Shoot', 0.45), r: sk('Spellcast_Raise', 0.8, 0.4) },
  heracles: { a: [sk('2H_Melee_Attack_Slice', 0.55, 0.2, 0.5), sk('2H_Melee_Attack_Chop', 0.6, 0.4, 0.8)], b: sk('Throw', 0.5, 0.35), q: sk('2H_Melee_Attack_Chop', 0.7, 0.4), r: sk('Cheer', 1.0, 0.15) },
  orpheus: { a: [sk('2H_Melee_Idle', 0.42, 0.1)], q: sk('Spellcast_Raise', 0.65, 0.4), r: sk('Spellcast_Long', 1.2, 0.3) },
  medusa: { a: [sk('Spellcast_Shoot', 0.38, 0.1)], q: sk('Spellcast_Raise', 0.65, 0.4), r: sk('Spellcast_Long', 1.2, 0.3) },
  perseus: { a: [sk('1H_Melee_Attack_Slice_Diagonal', 0.28, 0.2)], q: sk('Block', 0.6), r: sk('1H_Melee_Attack_Jump_Chop', 0.9) },
  odysseus: { a: [sk('2H_Ranged_Shoot', 0.5, 0.05, 0.3)], b: sk('Throw', 0.5, 0.35), q: sk('PickUp', 0.5), r: sk('Spellcast_Raise', 0.8, 0.4) },
  circe: { a: [sk('Spellcast_Shoot', 0.42, 0.1)], b: sk('Throw', 0.5, 0.35), q: sk('Spellcast_Raise', 0.65, 0.4), r: sk('Spellcast_Long', 1.2, 0.3) },
};
/** sáu biểu cảm theo thứ tự EMOTES, dáng như tấm ảnh emote_*: clip, bắt đầu từ giây, tốc độ, giây diễn */
const EMOTE: [string, number, number, number][] = [['Spellcast_Raise', 0.5, 1, 1.8], ['PickUp', 0, 0.8, 1.6], ['Spellcast_Long', 0.4, 1, 1.8], ['Death_A', 0.3, 0.02, 2.2], ['Cheer', 0, 1, 1.4], ['Sit_Floor_Idle', 0, 1, 2.6]];
const EYE = new Map<number, THREE.Color>();
/** clip nhảy bổ: khuỵu sâu nhất, rời đất (giây trong clip); vũ khí chạm đất ở `atk.hit` */
const LEAP_LOW = 0.1, LEAP_OFF = 0.2;
/** to như trùm: bóng thật, chớp nhẹ */
const large = (d: Def): boolean => d.large ?? d.scale >= 2;
/** thời gian khuỵu so với thời gian bay, đúng ở mọi mức khó */
const CROUCH = LEAP.crouch / (LEAP.delay - LEAP.crouch);
const glowColor = (h: number) => EYE.get(h) ?? (EYE.set(h, new THREE.Color(h)), EYE.get(h)!);

const SENSE = [PF.BLIND, PF.MUTE, PF.DEAF];
const FANG_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
const BAND_MAT = new THREE.MeshStandardMaterial({ color: 0x0c0912, roughness: 0.9, emissive: 0x050308 });
let band: THREE.BufferGeometry | null = null;
/** dải khăn quấn quanh đầu to của KayKit, hai đuôi buông sau gáy */
function bandGeo(): THREE.BufferGeometry {
  if (band) return band;
  const ring = new THREE.CylinderGeometry(0.6, 0.6, 0.2, 18, 1, true).toNonIndexed();
  const tail = (x: number) => new THREE.PlaneGeometry(0.13, 0.55).rotateX(0.35).rotateZ(x).translate(x * 0.7, -0.26, -0.66).toNonIndexed();
  return (band = mergeGeometries([ring, tail(0.25), tail(-0.25)]));
}
/** biểu tượng gạch chéo: 0 mắt, 1 miệng, 2 tai */
function iconMaterial(kind: number): THREE.SpriteMaterial {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#14101fe6'; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill();
  x.strokeStyle = '#f4efff'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath();
  if (kind === 0) { x.moveTo(12, 32); x.quadraticCurveTo(32, 12, 52, 32); x.quadraticCurveTo(32, 52, 12, 32); x.moveTo(39, 32); x.arc(32, 32, 7, 0, 7); }
  else if (kind === 1) { x.moveTo(12, 32); x.lineTo(52, 32); for (const q of [21, 32, 43]) { x.moveTo(q, 23); x.lineTo(q, 41); } }
  else { x.moveTo(22, 26); x.bezierCurveTo(24, 6, 50, 10, 45, 29); x.bezierCurveTo(42, 38, 37, 38, 36, 46); x.bezierCurveTo(34, 56, 24, 54, 24, 47); x.moveTo(29, 27); x.quadraticCurveTo(33, 18, 39, 26); }
  x.stroke();
  // miệng khâu chỉ đã rõ nghĩa, gạch chéo nữa thì rối
  if (kind !== 1) { x.strokeStyle = '#ff5a6e'; x.lineWidth = 7; x.beginPath(); x.moveTo(15, 49); x.lineTo(49, 15); x.stroke(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false });
}

/** chơi chung: hai lớp màu ghế của một người. Viền phình ra ngoài thân; bóng chỉ vẽ phần bị cảnh hay quái che. */
function seatShell(mesh: THREE.SkinnedMesh): [THREE.SkinnedMesh, THREE.SkinnedMesh] {
  swell(mesh.geometry);
  const make = (mat: THREE.MeshBasicMaterial, order: number) => {
    const m = new THREE.SkinnedMesh(mesh.geometry, mat);
    m.bind(mesh.skeleton, mesh.bindMatrix);
    m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.scale.copy(mesh.scale);
    m.renderOrder = order; m.frustumCulled = false; m.visible = false;
    mesh.parent!.add(m);
    return m;
  };
  // không ghi độ sâu: thân vẽ sau đè lên, chỉ còn đường bao ngoài. Ghi thì mép của từng lớp tóc, áo, giáp đều lòi viền vào trong
  const rim = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false });
  rim.onBeforeCompile = (s) => { s.vertexShader = 'attribute vec3 aOut;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += aOut * .055;'); };
  rim.customProgramCacheKey = () => 'seat-rim';
  // vẽ trước chính người đó (renderOrder thấp hơn) nên tự che mình không tính
  const hidden = new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, depthFunc: THREE.GreaterDepth, depthWrite: false });
  const pair: [THREE.SkinnedMesh, THREE.SkinnedMesh] = [make(rim, 2), make(hidden, 1)];
  pair[0].geometry = lineOf(mesh.geometry); pair[1].geometry = lightOf(mesh.geometry);
  return pair;
}

const WHITE = new THREE.Color(1, 1, 1);
/** Hướng phồng của viền: pháp tuyến gộp theo vị trí. Dùng thẳng pháp tuyến thì ở mép gấp mỗi mặt phồng một ngả, viền nứt ra. */
function swell(geo: THREE.BufferGeometry): void {
  if (geo.getAttribute('aOut')) return;
  const p = geo.attributes.position, n = geo.attributes.normal, sum = new Map<string, THREE.Vector3>(), keys: string[] = [], v = new THREE.Vector3(), out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`, o = sum.get(k);
    keys.push(k); v.fromBufferAttribute(n, i);
    if (o) o.add(v); else sum.set(k, v.clone());
  }
  for (const o of sum.values()) o.normalize();
  keys.forEach((k, i) => sum.get(k)!.toArray(out, i * 3));
  geo.setAttribute('aOut', new THREE.BufferAttribute(out, 3));
}
/** Hiện xuyên lửa: [viền, lớp khoét]. Lớp khoét không tô màu, chỉ đẩy độ sâu chỗ bị lửa che về sát sau thân mình, nên lượt vẽ thường sau đó hiện đủ màu thật. Viền vẽ trước thân, đè lên lửa. */
function coverShell(mesh: THREE.SkinnedMesh, k: { value: number }): [THREE.SkinnedMesh, THREE.SkinnedMesh] {
  const pair = seatShell(mesh), fade = 'if (fract(dot(gl_FragCoord.xy, vec2(.7548776, .5698403))) >= uK) discard;';
  const rim = pair[0].material as THREE.MeshBasicMaterial, hole = pair[1].material as THREE.MeshBasicMaterial;
  pair[0].renderOrder = 1.5; pair[1].renderOrder = 1.4;
  rim.depthFunc = THREE.AlwaysDepth;
  rim.onBeforeCompile = (s) => {
    s.uniforms.uK = k;
    s.vertexShader = 'attribute vec3 aOut;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += aOut * .05;');
    s.fragmentShader = 'uniform float uK;\n' + s.fragmentShader.replace('void main() {', `void main() { ${fade}`);
  };
  rim.customProgramCacheKey = () => 'cover-rim';
  hole.colorWrite = false; hole.depthWrite = true;
  hole.onBeforeCompile = (s) => {
    s.uniforms.uK = k;
    // lưới nhẹ có chỗ hụt vào: phồng 3 cm, phần dư nằm dưới viền. Có chỗ nằm trước thân thật: lùi độ sâu quá bề dày thân, không thì tay, áo choàng phía sau bị loại và lộ màu viền
    s.vertexShader = 'attribute vec3 aOut;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += aOut * .03;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 far = projectionMatrix * (mvPosition - vec4(0., 0., .8, 0.)); gl_Position.z = far.z / far.w * gl_Position.w;');
    s.fragmentShader = 'uniform float uK;\n' + s.fragmentShader.replace('void main() {', `void main() { ${fade}`);
  };
  hole.customProgramCacheKey = () => 'cover-hole';
  return pair;
}

export class Actor implements Creature {
  /** Heracles, Orpheus, Medusa (`heroes2.ts`): mức bị nhìn 0..1, giây làm bóng, đã hoá đá, thân đang bị lật */
  gaze = 0; shadeT = 0; stoned = false; posed = false; doze = 0; gold = false; kin = false;
  /** `heroes3.ts`: giây đang bay, lần cuối còn tàng hình, giây làm lợn, đang ngơ ngác, khung trước có choáng */
  sky = 0; hidT = -9; pig = 0; puzzled = 0; wasStun = false;
  wind = 0; windDur = 0; atk = 0; mem = 0;
  readonly root = new THREE.Group();
  /** nhận giật lùi, chui đất, lăn */ readonly body = new THREE.Group();
  readonly mesh: THREE.Mesh; readonly def: Def; readonly u: ActorUniforms = makeUniforms();
  private mat: THREE.MeshStandardMaterial; private ghostMat: THREE.MeshStandardMaterial | null = null;
  readonly mixer: THREE.AnimationMixer | null; readonly low: Layer | null; readonly up: Layer | null;
  hand: THREE.Object3D | null = null;
  /** xương đầu của thú, tìm một lần */ head: THREE.Object3D | null = null;
  /** hai khe cầm vũ khí */ private slots: THREE.Object3D[] = [];
  private carry: { o: THREE.Object3D; turn: THREE.Quaternion; base: THREE.Quaternion }[] = []; private carried = 0;
  /** đầu gậy trong hệ toạ độ của khe cầm tay */ readonly tip = new THREE.Vector3();
  /** 0 thường, 1 hồn ma, 2 bóng mờ cõi kia, 3 trong gương, 4 bóng ẩn */ look = 0;
  /** khăn bịt mắt, chỉ anh hùng */ band: THREE.Mesh | null = null;
  /** ôm và ném đồ, chỉ anh hùng */ holding: Holding | null = null; carrying = false;
  /** đổ bóng thật: anh hùng và vua. Quái thường chỉ có bóng tròn để giữ dưới 90 draw call */ readonly shadow: boolean;
  id = 0; key = ''; stamp = 0; st = 0; act = 0;
  x = 0; z = 0; yaw = 0; px = 0; pz = 0; vx = 0; vz = 0;
  /** văng khỏi bè: vận tốc ngang, 0 = không */ fling = 0; flash = 0; /** còn mấy giây nữa mới được chớp thân lại */ flashWait = 0; frost = 0; stop = 0; kx = 0; kz = 0; rise = 0; roll = 0; fuse = 0;
  /** đòn đang diễn: giây còn lại, clip, cả thân */ busy = 0; atkHit = 0; full = false;
  /** giây còn diễn biểu cảm, và biểu cảm số mấy */ emo = 0; emoN = 0;
  /** 0..1 di vật đã toả đủ vòng quanh vai */ spread = 1;
  /** góc vòng mặt nạ Hecate */ wheel = 0;
  /** vành khiên vàng lúc đã nạp đầy, chỉ Achilles */ rimGlow: THREE.Mesh | null = null;
  /** cú nhảy đang vẽ và vòng báo của nó; lift = độ cao thân, o* = phần lệch còn phải trả về vị trí nội suy */
  leap: Leap | null = null; /** nhảy mà không đánh (từ bờ lên bè): mượn nửa đầu clip nhảy chém */ hop = false; tid = 0; lift = 0; ox = 0; oy = 0; oz = 0; blend = 0; pin = false; near = Infinity;
  dying = 0; split = false; down = false; sh = 0; cls: ClassId = 'warrior'; me = false;
  private shell: [THREE.SkinnedMesh, THREE.SkinnedMesh] | null = null; /** thân và đồ đeo, vẽ ngay sau viền ghế */ private worn: THREE.Object3D[] = [];
  private veil: [THREE.SkinnedMesh, THREE.SkinnedMesh] | null = null; private veilK = { value: 0 };
  /** dựng sẵn hai lớp viền (ẩn) để shader biên dịch lúc nạp */
  veiled(): [THREE.SkinnedMesh, THREE.SkinnedMesh] | null {
    if (!this.veil && (this.mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.renderOrder === 0) o.renderOrder = 2; });
      this.veil = coverShell(this.mesh as THREE.SkinnedMesh, this.veilK);
    }
    return this.veil;
  }
  /** bật ngay, tắt mờ dần trong 0,1 giây */
  cover(color: number, on: boolean, dt: number): void {
    const k = this.veilK.value = on ? Math.min(1, this.veilK.value + dt / 0.05) : Math.max(0, this.veilK.value - dt / 0.1);
    if (!k && !this.veil?.[0].visible) return;
    const v = this.veiled();
    if (!v) return;
    v[0].visible = v[1].visible = k > 0;
    // màu tướng pha trắng: màu thuần của tướng đỏ, cam chìm vào lửa
    (v[0].material as THREE.MeshBasicMaterial).color.set(color).lerp(WHITE, 0.55).multiplyScalar(1.6);
  }
  /** đồ đeo dựng bằng code, ẩn khi xác tan */ readonly parts: THREE.Object3D[] = []; /** mặt nạ của Kẻ Đeo Mặt Nạ */ mask: THREE.Object3D | null = null;
  /** dáng đang ngủ, '' = thức */ bed = '';
  /** thú: clip đi thay cho đi và chạy thường, '' = thường */ gait = '';
  /** giữ bàn chân đứng yên trên đất lúc đi, chỉ loài có `Def.plant` */ private plant: Plant | null = null;
  /** đuôi cáo chạy bằng code */ tails: Tails | null = null;
  /** lưới phụ chung bộ xương (`Def.more`): con cáo nhỏ, tấm da cọp */ private more: Map<string, THREE.SkinnedMesh>;
  /** nhân cỡ cả thân: Hồ Tinh co thành con cáo nhỏ */ size = 1;
  /** cọp rời trận: 'mist' tan vào sương trong `mist` giây, 'lie' nằm xuống rồi tan; xác không diễn lại dáng chết */ exit: '' | 'mist' | 'lie' = ''; mist = 0;
  /** Nanh Cọp treo bên hông, chỉ anh hùng */ fang: THREE.Mesh | null = null;
  /** viền và bóng xuyên tường theo màu ghế; null = tắt. far: cách máy quay bao xa, người gần vẽ sau để viền đè lên người ở xa */
  seat(color: string | null, far = 0): void {
    if (!color) { if (this.shell) for (const m of this.shell) m.visible = false; return; }
    if (!this.shell) {
      if (!(this.mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
      this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !this.veil?.includes(o as THREE.SkinnedMesh)) this.worn.push(o); });
      this.shell = seatShell(this.mesh as THREE.SkinnedMesh);
    }
    const [rim, hidden] = this.shell;
    rim.visible = hidden.visible = true;
    rim.renderOrder = 2.9 - Math.min(far, 150) * 0.005;
    for (const o of this.worn) o.renderOrder = rim.renderOrder + 1e-5;
    (rim.material as THREE.MeshBasicMaterial).color.set(color);
    (hidden.material as THREE.MeshBasicMaterial).color.set(color).multiplyScalar(0.75);
  }

  constructor(def: Def, ghostable: boolean) {
    this.def = def;
    this.mat = actorMaterial(this.u);
    // người áo trắng cũng làm bóng giả của Hồ Tinh được
    if (ghostable || def === FOES.singer) this.ghostMat = actorMaterial(this.u, true);
    const i = instance(def, this.mat);
    this.mesh = i.mesh; this.more = i.more;
    this.shadow = (ghostable && def !== FOES.lurker) || large(def);
    this.mesh.castShadow = this.shadow;
    if (this.shadow && def.skinned) lightShadow(this.mesh);
    for (const m of this.more.values()) { m.castShadow = this.shadow; if (this.shadow) lightShadow(m); }
    this.body.add(i.root); this.root.add(this.body); this.root.scale.setScalar(def.scale);
    i.root.traverse((o) => { if (/handslot\.?[lr]$/.test(o.name)) this.slots.push(o); if (/handslot\.?r$/.test(o.name)) this.hand = o; });
    this.mixer = def.skinned ? new THREE.AnimationMixer(i.root) : null;
    if (def.plant) this.plant = new Plant(i.root);
    if (def.tails) this.tails = new Tails(i.root, def.tails === 1);
    this.low = this.mixer && new Layer(this.mixer, false, def.beast); this.up = this.mixer && new Layer(this.mixer, true, def.beast);
    if (this.hand) {
      this.tip.set(...(def.tip ?? [0, 0.1, 0]));
    }
    for (const c of def.carry ?? []) {
      const o = i.root.getObjectByName(c.bone) ?? i.root.getObjectByName(c.bone.replace('.', ''));
      if (o) this.carry.push({ o, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(...c.euler)), base: o.quaternion.clone() });
    }
    // toạ độ trong GLB đã lượng tử hoá, không phải mét: tính theo khối bao của hình
    if (def.fade) { const g = this.mesh.geometry; g.computeBoundingBox(); const { min, max } = g.boundingBox!, h = max.y - min.y; this.u.uFade.value.set(min.y + h * 0.04, min.y + h * def.fade); }
    this.u.uGlow.value.copy(glowColor(def.glow)); this.u.uRim.value.set(def.rim);
    // khăn bịt mắt trên đầu anh hùng, mảnh áo choàng của xương đội lốt: gắn theo xương
    const bone = (name: string) => i.root.getObjectByName(name);
    if (Object.values(HEROES).includes(def)) {
      this.band = new THREE.Mesh(bandGeo(), BAND_MAT); this.band.visible = false; this.band.position.set(0, 0.47, -0.02); this.band.scale.set(0.95, 1.2, 0.95);
      bone('head')?.add(this.band);
      this.holding = new Holding(i.root);
    }
    if (def === HEROES.warrior) {
      // vành khiên: toạ độ khe cầm, khớp khiên trong tools/dungeon/greek.mjs
      const slot = this.slots.find((s) => s.name.endsWith('l'));
      if (slot) {
        this.rimGlow = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.045, 6, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc030).multiplyScalar(1.6) }));
        this.rimGlow.position.set(0, 0.04, 0.12); this.rimGlow.visible = false; slot.add(this.rimGlow);
      }
    }
    if (def.dress) {
      def.dress((n) => bone(n) ?? bone(n.replace('.', '')), (g) => { const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; return m; }, i.root);
      let whole: THREE.Material | undefined; const full = () => (whole ??= actorMaterial({ ...this.u, uFade: makeUniforms().uFade }));
      i.root.traverse((o) => {
        if (o.name === 'dress') this.parts.push(o);
        if (o.name === 'mask') this.mask = o;
        if (o instanceof THREE.Mesh && o.userData.skin) o.material = this.mat;
        // đồ mặc và tấm da là đồ thật: không mờ dần xuống chân như người mặc nó
        if (o.userData.sewn) (o as THREE.Mesh).material = full();
        if (o.userData.pelt) { o.visible = false; this.pelt.push(o as THREE.Mesh); (o as THREE.Mesh).material = full(); }
      });
    }
  }
  reset(x: number, z: number, yaw: number): void {
    this.x = this.px = x; this.z = this.pz = z; this.yaw = yaw; this.vx = this.vz = this.kx = this.kz = 0;
    this.flash = this.flashWait = this.frost = this.stop = this.rise = this.busy = this.dying = this.roll = this.fuse = this.st = this.act = this.emo = 0;
    this.fling = 0; this.leap = null; this.hop = false; this.lift = this.blend = 0; this.pin = false;
    this.bed = this.gait = this.exit = ''; this.mist = 0; for (const p of this.parts) p.visible = true; if (this.mask) this.mask.visible = true;
    this.wind = this.windDur = this.atk = this.mem = 0; this.spread = 1; this.carrying = false; this.holding?.reset();
    this.down = this.split = this.full = false; this.setLook(this.def === FOES.lurker ? 4 : 0);
    if (this.band) this.band.visible = false;
    if (this.rimGlow) this.rimGlow.visible = false;
    this.wheel = 0;
    this.root.scale.setScalar(this.def.scale);
    const u = this.u; u.uDissolve.value = u.uFlash.value = u.uFrost.value = u.uBurn.value = u.uWet.value = u.uOil.value = u.uMark.value = u.uBlink.value = u.uShade.value = u.uStone.value = 0;
    this.hen = 0; this.sky = this.pig = this.puzzled = 0; this.hidT = -9; this.wasStun = false; this.body.visible = true; this.body.scale.setScalar(1);
    this.gaze = this.shadeT = this.doze = 0; this.stoned = false; this.kin = false; if (this.gold) { this.gold = false; this.u.uWarm.value = 0; this.u.uRim.value.set(this.def.rim); } if (this.posed) { this.posed = false; this.body.rotation.set(0, 0, 0); this.body.position.set(0, 0, 0); }
    this.low?.stop(); this.up?.stop(); this.plant?.reset(); this.tails?.reset(); this.cloak(0); this.shrink(0);
    this.body.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0);
    this.mesh.castShadow = this.shadow; this.root.visible = true;
    this.root.position.set(x, 0, z); this.root.rotation.y = yaw;
  }
  /** Cất vũ khí khi hai tay bận khiêng: thu khe cầm về một điểm. */
  stow(on: boolean): void { for (const s of this.slots) s.scale.setScalar(on ? 1e-3 : 1); }
  get ghost(): boolean { return this.look === 1; }
  /** cúi xuống nhấc hay đặt món; đang chạy thì chỉ thân trên cúi */
  bend(): void {
    this.up?.play('PickUp', 0.07, 2.4, true, true, 0.2);
    this.full = Math.hypot(this.vx, this.vz) < 1;
    if (this.full) this.low?.play('PickUp', 0.07, 2.4, true, true, 0.2);
    this.busy = 0.34; this.emo = 0;
  }
  setLook(look: number): void {
    if (look === this.look || !this.ghostMat) return;
    this.look = look; this.mesh.material = look ? this.ghostMat : this.mat; this.mesh.castShadow = !look && this.shadow; this.u.uGhost.value = look;
  }
  both(clip: string, fade: number, rate = 1, once = false, restart = false, at = 0): void {
    this.low?.play(clip, fade, rate, once, restart, at); this.up?.play(clip, fade, rate, once, restart, at);
  }
  /** vị trí, vận tốc mượt và giật lùi chung của mọi nhân vật */
  move(dt: number, x: number, z: number, yaw: number): number {
    const ivx = (x - this.px) / dt, ivz = (z - this.pz) / dt, k = damp(14, dt);
    this.px = this.x = x; this.pz = this.z = z;
    if (ivx * ivx + ivz * ivz < 1600) { this.vx += (ivx - this.vx) * k; this.vz += (ivz - this.vz) * k; }
    this.yaw += angDiff(yaw, this.yaw) * damp(20, dt);
    this.root.position.set(x, 0, z); this.root.rotation.y = this.yaw;
    const d = Math.exp(-14 * dt); this.kx *= d; this.kz *= d;
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), sc = this.def.scale;
    this.body.position.x = (this.kx * c - this.kz * s) / sc; this.body.position.z = (this.kx * s + this.kz * c) / sc;
    this.flashWait -= dt;
    this.flash = Math.max(0, this.flash - dt * 7); this.u.uFlash.value = Math.min(1, this.flash);
    return Math.hypot(this.vx, this.vz);
  }
  /** Tấm da cọp phủ lên: 0 = không có, tới 1 là đã nằm yên trên lưng. Người áo trắng thì đầu cọp úp xuống trước, thân da từ ngang vai rủ theo; Hồ Tinh thì da hiện dần. */
  cloak(k: number): void {
    const hide = this.more.get('hide');
    if (hide) {
      hide.visible = k > 0 && !this.small;
      if (k > 0 && !this.hideU) { this.hideU = { ...this.u, uDissolve: { value: 0 }, uWarm: { value: 0.3 } }; hide.material = actorMaterial(this.hideU); }
      if (this.hideU) this.hideU.uDissolve.value = Math.max(this.u.uDissolve.value, 0.99 * (1 - k));
      // tai cáo nằm gọn dưới đầu cọp
      for (const s of ['earL', 'earR']) this.root.getObjectByName(s)?.scale.setScalar(hide.visible && k > 0.5 ? 1e-3 : 1);
    }
    for (const m of this.pelt) {
      m.visible = k > 0;
      if (m.name === 'singer_hood') { const e = Math.min(1, k * 1.6); m.position.y = (1 - e) * 0.9; m.rotation.x = -(1 - e) * 1.1; m.scale.setScalar(0.7 + 0.3 * e); continue; }
      // thân da xoay quanh gáy: lúc đầu trải ngang sau đầu, rơi xuống quá đà một chút rồi đứng
      const e = Math.min(1, Math.max(0, k * 1.35 - 0.2)), a = 1.5 * (1 - e) ** 2 * Math.cos(e * 5.2);
      m.rotation.x = a; m.position.set(0, NAPE.y - (NAPE.y * Math.cos(a) - NAPE.z * Math.sin(a)) + (1 - e) * 0.5, NAPE.z - (NAPE.y * Math.sin(a) + NAPE.z * Math.cos(a)));
    }
  }
  private hideU: ActorUniforms | null = null; /** mũ và áo da cọp của người áo trắng */ readonly pelt: THREE.Mesh[] = [];
  /** 1 = đang là con cáo nhỏ. Đổi lưới trên cùng bộ xương, thân phồng lên rồi thu lại. */
  shrink(k: number): void {
    const cub = this.more.get('cub');
    if (!cub) return;
    const was = this.small; this.small = k > 0.5;
    cub.visible = this.small; this.mesh.visible = !this.small;
    if (was !== this.small) { this.tails?.single(this.small); const hide = this.more.get('hide'); if (hide && this.small) { hide.visible = false; for (const s of ['earL', 'earR']) this.root.getObjectByName(s)?.scale.setScalar(1); } }
    this.size = 1 - (1 - CUB) * (k * k * (3 - 2 * k)); this.root.scale.setScalar(this.def.scale * this.size * (1 + 0.18 * Math.sin(Math.PI * k)));
  }
  private small = false; /** 0..1 đang co tới đâu */ hen = 0;
  /** lưới mồi dưới sàn: hiện hết mọi lưới phụ để lên GPU trước trận */
  bare(): void { for (const m of this.more.values()) m.visible = true; for (const m of this.pelt) m.visible = true; }
  animate(dt: number): void {
    if (this.stop > 0) { this.stop -= dt; return; }
    if (!this.mixer || this.st & EF.FROZEN) return;
    this.holding?.restore();
    // trả khe cầm về đúng clip trước khi mixer chạy: mixer không ghi lại giá trị không đổi
    if (this.carried) for (const c of this.carry) c.o.quaternion.copy(c.base);
    this.low!.update(dt); this.up!.update(dt);
    this.plant?.restore();
    this.mixer.update(dt);
    this.plant?.update(dt, !this.leap && GROUND.test(this.low!.name), this.root);
    this.tails?.update(dt, this.low!.name, this.id * 2.4, this.root);
    if (this.carry.length) {
      const on = CARRY.test(this.up!.name) ? 1 : 0;
      // vào đòn thì bỏ xoay ngay cho mũi vũ khí đúng hướng, ra đòn mới dựng lên dần
      this.carried = on ? this.carried + (1 - this.carried) * damp(14, dt) : 0;
      for (const c of this.carry) { c.base.copy(c.o.quaternion); c.o.quaternion.multiply(tmpQ.identity().slerp(c.turn, this.carried)); }
    }
  }
}

/** clip thân trên mà vũ khí được xoay theo `Def.carry` */
const CARRY = /^(Idle|Unarmed_Idle|Walking_|Running_|Sit_|Hit_|2H_Melee_Idle)/;
/** clip thú đặt chân trên đất: đi, và đứng, cúi, vì đứng mà xoay thì chân cũng phải bước chứ không lê */
const GROUND = /\/(walk|run|stalk|flee|idle|bow|toss)$/;
const tmpQ = new THREE.Quaternion();
/** con cáo nhỏ bằng chừng này Hồ Tinh */
const CUB = 0.5;
/** gáy của áo da cọp trong hệ xương ngực, khớp `singer_cape` ở packages/assets/tools/dungeon/den/gear.py */
const NAPE = { y: 0.68, z: -0.6 };
/** quái đứng cạnh nhau thở lệch nhịp: chỗ bắt đầu clip đứng tính theo id, quay phim lại vẫn y như cũ */
const idlePhase = (a: Actor): number => ((a.id * 0.618034) % 1) * clipLength(a.def.idle);

/** đỉnh đầu con gà cỡ 1, m; quái to thì gà to hơn một chút */
const HEN_HEAD = 1.15, henSize = (d: Def): number => Math.min(1.5, Math.max(0.95, d.blob * 1.5));
export class Actors implements ActorsApi {
  private heroes2 = new Heroes2();
  private heroes3 = new Heroes3();
  /** người và quái đang là gà (Hang Cáo); `actors.hens.load()` chỉ gọi ở tầng có khói */ readonly hens = new Hens(); private flock: HenView[] = [];
  onMoment(fn: (what: Moment3, x: number, z: number, y: number) => void): void { this.heroes3.onMoment = fn; }
  pets(list: readonly PetView[]): void { this.heroes3.setPets(list); }
  prop(kind: PropKind, x: number, z: number, r: number, age: number, left: number, dying: number, fx: number, fz: number): void { this.heroes3.prop(kind, x, z, r, age, left, dying, fx, fz); }
  /** người đánh đứng sau lưng con quái (Perseus đâm lén) */
  behind(foe: number, player: number): boolean {
    const f = this.fs.get(foe), a = this.ps.get(player);
    if (!f || !a) return false;
    const d = Math.atan2(a.x - f.x, a.z - f.z) - f.yaw;
    return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > PERSEUS.front;
  }
  /** hoá đá: fx nghe để kêu và vỡ mảnh */
  onStone(fn: (x: number, z: number) => void): void { this.heroes2.onStone = fn; }
  glyph(x: number, y: number, z: number, size: number): void { this.heroes2.glyph(x, y, z, size); }
  stoned(foe: number): boolean { return !!this.fs.get(foe)?.stoned; }
  holding(player: number): boolean { return this.heroes2.holding(player); }
  has(player: number, relic: string): boolean { return !!this.relicsOf?.(player).includes(relic); }
  readonly root = new THREE.Group();
  /** vòng màu dưới chân; trại đứng trên bệ nên tắt, bóng tròn đi theo độ cao */ floorMarks = true;
  /** dáng nghỉ riêng theo id (ngồi quanh lửa); trong trận để trống */ readonly poses = new Map<number, string>();
  /** trại: người đang cầm đuốc thì cất vũ khí */ readonly stowed = new Set<number>();
  /** chơi chung một màn hình: màu ghế theo id người chơi; null = không phải chơi chung */
  seats: ((id: number) => string | undefined) | null = null; private readonly eye = new THREE.Vector3();
  /** ai đang được chỉ chỗ: id -> còn mấy giây */
  private beacons = new Map<number, number>();
  beacon(id: number): void { this.beacons.set(id, 1.5); }
  private ps = new Map<number, Actor>();
  private fs = new Map<number, Actor>();
  private snapP = new Map<number, ViewPlayer>();
  private snapF = new Map<number, SnapEnemy>();
  private pool = new Map<string, Actor[]>();
  private dead: Actor[] = [];
  private spawned = new Set<number>();
  now: () => number = () => 0;
  private leapPos: LeapPos = { x: 0, z: 0, y: 0, k: 0 };
  private stamp = 0; private t = 0; private warm = 3;
  private dummies = new THREE.Group();
  /** quái mà model chưa về */ private blank = new StandIns();
  /** loại đã có hình mồi: dựng lại mỗi tầng thì mỗi hình thêm một texture xương, không ai trả */ private primed = new Set<string>();
  private blobs = new Decals(64, false, 2);
  private rings = new Decals(40, true, 3, true);
  private orbit = new Orbit();
  private hecate = new Hecate();
  private glow = new Sprites(500, true, 12);
  private domes: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private tmp = new THREE.Vector3();
  private stride = new Map<string, number>();
  /** biểu tượng mù, câm, điếc trên đầu đồng đội: 4 người × 3 */ private icons: THREE.Sprite[] = [];
  private icon = 0;
  /** tướng mồi shader */ private mock: Actor[] = [];
  /** bàn tay xương nắm tay mình khi đang bị dắt đi */ private guide = new THREE.Mesh(boneHand(), BONE_MAT);

  constructor() {
    // tượng đá (epic/statue.ts) chép dáng con vừa chết ở đó
    statueSource.find = (x, z, kind) => { let best: Actor | null = null, near = 0.8; for (const a of [...this.fs.values(), ...this.dead]) { if (a.key !== kind) continue; const d = Math.hypot(a.x - x, a.z - z); if (d < near) { near = d; best = a; } } return best?.root ?? null; };
    this.root.add(this.blobs.mesh, this.rings.mesh, this.glow.mesh, this.dummies, this.blank.mesh, this.guide, this.orbit.root, this.hecate.mesh, this.heroes2.root, this.heroes3.root, this.hens.root);
    this.guide.visible = false; this.guide.frustumCulled = false; this.guide.scale.setScalar(1.3);
    const mats = [0, 1, 2].map(iconMaterial);
    for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(mats[i % 3]); s.scale.setScalar(0.62); s.visible = false; s.renderOrder = 20; this.icons.push(s); this.root.add(s); }
    const geo = new THREE.IcosahedronGeometry(1, 3);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { color: { value: new THREE.Color() }, k: { value: 1 }, t: { value: 0 } },
        vertexShader: 'varying vec3 n, v, p; void main(){ p = position; vec4 mv = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = -mv.xyz; gl_Position = projectionMatrix * mv; }',
        fragmentShader: `uniform vec3 color; uniform float k, t; varying vec3 n, v, p; void main(){
  float f = pow(1. - abs(dot(normalize(n), normalize(v))), 2.2);
  float band = smoothstep(.9, 1., sin(p.y*11. - t*3. + sin(p.x*5. + t)*1.5));
  gl_FragColor = vec4(color, (f*.85 + band*.16 + .03) * k); }`,
      }));
      m.visible = false; m.renderOrder = 9; this.domes.push(m); this.root.add(m);
    }
  }

  /** di vật không nằm trong lần tải đầu: gọi sau khi tầng đã hiện, hay khi sắp chọn phép */
  wantRelics(): Promise<void> { return this.orbit.relics(); }

  /** classes: tướng phải có ngay; tướng khác tự nạp khi có người dùng (`want`) */
  async load(foes: Iterable<string>, onProgress?: (p: number) => void, classes: readonly ClassId[] = []): Promise<void> {
    const kinds = [...new Set(foes)].filter((k): k is EnemyKind => k in FOES);
    if (kinds.includes('frog') || kinds.includes('poler')) await loadRiver();
    await Promise.all([loadRigs([...classes.map((c) => HEROES[c]), ...kinds.map((k) => FOES[k])], onProgress), this.orbit.load(), ...classes.map((c) => this.heroes3.load(c))]);
    this.strides();
    for (const k of kinds) { const d = FOES[k]; if (d.beast) for (const c of [d.walk, d.run, d.dash ?? d.run, `${d.file}/stalk`, `${d.file}/flee`]) if (clipLength(c)) this.stride.set(c, strideSpeed(d.file, c, 0.006)); }
    // tạo sẵn bể theo số quái có thể cùng sống, lúc đánh không phải dựng thêm
    const count: Record<EnemyKind, number> = { minion: 14, shooter: 8, guard: 6, caster: 6, skull: 8, brute: 3, king: 1, pile: 4, mimic: 1, lurker: 4, eel: 8, hooker: 4, turtle: 1, watch: 4, lull: 4, general: 1, shade: 1, moth: 8, blower: 4, longarm: 1, keeper: 8, boar: 4, tranh: 3, tiger: 1, frog: 4, poler: 4, drummer: 3, root: 4, treant: 1, wrestler: 2, masker: 4, snatcher: 6, roller: 3, vixen: 4, singer: 4, fox: 1 };
    for (const c of Object.keys(HEROES) as ClassId[]) if (ready(HEROES[c])) this.fill(c, HEROES[c], 1, true);
    for (const k of kinds) this.fill(k, FOES[k], count[k], k === 'lurker' || k === 'tiger');
    // hiện mỗi loại vài khung ở dưới sàn để shader và bộ đệm lên GPU trước
    for (let i = 0; i < 3; i++) { const s = this.icons[i]; s.visible = true; s.position.set(0, -30, 0); s.frustumCulled = false; }
    this.guide.visible = true; this.guide.position.set(0, -30, 0);
    this.prime();
  }
  /** đang nạp model tướng nào */
  private asked = new Map<ClassId, Promise<void>>();
  /** nạp model rồi dựng sẵn cho các tướng này; gọi trước để người hiện ra không phải chờ */
  want(classes: readonly ClassId[]): Promise<void> {
    return Promise.all(classes.map((c) => {
      let p = this.asked.get(c);
      if (!p) {
        p = Promise.all([loadRigs([HEROES[c]]), this.heroes3.load(c)]).then(() => { this.strides(); this.fill(c, HEROES[c], 1, true); this.prime(); });
        // lỗi tải đã được thử lại trong loadGltf: giữ lời hứa để không gọi dồn mỗi khung
        p.catch((e) => console.warn('Không tải được tướng', c, e));
        this.asked.set(c, p);
      }
      return p;
    })).then(() => {});
  }
  /** sải chân đo trên một tướng đã có: mọi tướng chung bộ xương */
  private strides(): void {
    const any = Object.values(HEROES).find(ready);
    if (any) for (const c of ['Running_A', 'Walking_D_Skeletons', 'Running_C', 'Running_B', 'Walking_A']) this.stride.set(c, strideSpeed(any.file, c));
  }
  private prime(): void {
    for (const [key, list] of this.pool) {
      if (!list.length || this.primed.has(key)) continue;
      this.primed.add(key);
      const a = new Actor(list[0].def, key in HEROES);
      a.reset(0, 0, 0); a.root.position.y = -30; if (a.band) a.band.visible = true; a.bare(); a.mesh.frustumCulled = false; this.dummies.add(a.root); if (key in HEROES) this.mock.push(a);
      if (key in HEROES && !this.primed.has('ghost')) { this.primed.add('ghost'); const g = new Actor(a.def, true); g.reset(0, 0, 0); g.setLook(1); g.root.position.y = -30; g.mesh.frustumCulled = false; this.dummies.add(g.root); }
    }
    this.dummies.visible = true; this.blank.prime();
    for (const c of Object.keys(HEROES)) for (const a of this.pool.get(c) ?? []) a.veiled();
    // bản mồi của tướng cũng mang lớp viền, hiện vài khung dưới sàn
    for (const a of this.mock) for (const m of a.veiled() ?? []) m.visible = true;
    for (const d of this.domes) { d.visible = true; d.position.y = -30; }
    // lớp màu ghế dựng và biên dịch ngay lúc nạp tầng
    if (this.seats) for (const c of Object.keys(HEROES)) for (const a of this.pool.get(c) ?? []) a.seat('#ffffff');
    if (this.seats) for (const o of this.dummies.children) o.traverse((m) => { if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.visible = true; });
    this.warm = 3;
  }
  private fill(key: string, def: Def, n: number, ghost: boolean): void {
    let l = this.pool.get(key);
    if (!l) this.pool.set(key, (l = []));
    while (l.length < n) { const a = this.make(key, def, ghost); a.key = key; a.root.visible = false; this.root.add(a.root); l.push(a); }
  }
  /** tướng nạp sau khi đã có Nanh Cọp thì gắn luôn */
  private make(key: string, def: Def, ghost: boolean): Actor { const a = new Actor(def, ghost); if (this.tooth && key in HEROES) this.fit(a, this.tooth); return a; }
  private take(key: string, def: Def, ghost: boolean): Actor {
    const l = this.pool.get(key);
    const a = l?.pop() ?? this.make(key, def, ghost);
    a.key = key;
    if (!a.root.parent) this.root.add(a.root);
    return a;
  }
  private free(a: Actor): void { a.root.visible = false; this.pool.get(a.key)?.push(a); }

  players(list: ViewPlayer[], me: number): void {
    const stamp = ++this.stamp;
    for (const s of list) {
      let a = this.ps.get(s.id);
      // model chưa về: giữ người cũ (hoặc để trống), tải xong thì khung sau đổi sang đúng người đang chọn
      if (a?.cls !== s.cls && !ready(HEROES[s.cls])) { void this.want([s.cls]); if (a) a.stamp = stamp; continue; }
      if (a && a.cls !== s.cls) { this.free(a); a = undefined; }
      if (!a) {
        a = this.take(s.cls, HEROES[s.cls], true); a.id = s.id; a.cls = s.cls; a.reset(s.x, s.z, s.yaw); a.both('Idle', 0.01);
        this.ps.set(s.id, a);
      }
      a.stamp = stamp; a.me = s.id === me;
      this.snapP.set(s.id, s);
    }
    for (const [id, a] of this.ps) if (a.stamp !== stamp) { this.free(a); this.ps.delete(id); this.snapP.delete(id); }
  }
  foes(list: SnapEnemy[]): void {
    const stamp = ++this.stamp;
    this.blank.begin();
    for (const s of list) {
      let a = this.fs.get(s[0]);
      if (!a) {
        const kind = ENEMY_KINDS[s[1]];
        if (!ready(FOES[kind])) { this.blank.show(s, FOES[kind]); continue; } // model còn đang tải ngầm: hình tạm, đổi sang hình thật ngay khi về
        a = this.take(kind, FOES[kind], kind === 'lurker' || kind === 'tiger'); a.id = s[0]; a.reset(s[2], s[3], s[4]); a.both(a.def.idle, 0.01, 1, false, false, idlePhase(a));
        if (this.spawned.delete(s[0]) || s[6] & EF.SPAWN) this.appear(a);
        this.fs.set(s[0], a);
        if (this.missed?.id === s[0]) { const e = this.missed; this.missed = null; this.tiger(e); }
      }
      a.stamp = stamp;
      this.snapF.set(s[0], s);
    }
    this.blank.end();
    for (const [id, a] of this.fs) if (a.stamp !== stamp) {
      this.fs.delete(id); this.snapF.delete(id);
      if (a.exit === 'mist') { this.free(a); continue; }
      a.dying = 0.001; a.st = 0; a.pig = 0; if (a.key !== 'fox') a.hen = 0; a.body.visible = true; if (a.posed) { a.posed = false; a.body.rotation.set(0, 0, 0); a.body.position.set(0, 0, 0); } a.gaze = a.doze = 0; a.stoned = false; a.leap = null; a.u.uFrost.value = 0; a.u.uBurn.value = 0;
      if (!a.exit) a.both('Death_C_Skeletons', 0.08, 1.7, true, true);
      this.dead.push(a);
    }
  }
  /** vừa xuất hiện đã nhảy: bỏ dáng trồi lên khỏi đất, khuỵu rồi bật ngay */
  private hop(a: Actor, t1: number): void {
    a.rise = 0;
    if (!a.def.skinned || a.def.beast) return;
    a.hop = true; a.both(jump.clip, 0.06, 1, true, true); a.busy = t1 - this.now() + 0.05; a.full = true;
  }
  private appear(a: Actor): void {
    a.rise = 0.9;
    if (a.def.skinned) a.both('Spawn_Ground_Skeletons', 0.01, 2.6, true, true, 0.6);
    a.busy = 0.95; a.full = true; a.atkHit = 0;
  }

  event(e: GameEvent): void {
    if (e.k === 'skill') {
      const a = this.ps.get(e.id);
      // Tháo Khăn: tin thứ hai là lúc bóng mở mắt, không diễn lại
      if (!a || a.down || (e.n && e.s === 'r' && a.cls === 'medusa')) return;
      if (e.s === 'r' && a.cls === 'orpheus') this.heroes2.called(e.id, e.x, e.z);
      if ((e.s === 'a' || e.s === 'r') && a.cls === 'perseus' && this.t - a.hidT < 0.4) this.heroes3.onMoment?.('ambush', a.x + Math.sin(a.yaw), a.z + Math.cos(a.yaw), 0);
      const set = SKILLS[a.cls], s = e.s === 'a' ? set.a[e.n % set.a.length] : set[e.s];
      if (!s) return;
      const moving = Math.hypot(a.vx, a.vz) > 1, c = s.clip;
      const rate = Math.max(0.6, (1.05 - (s.from ?? 0)) / s.dur);
      a.up!.play(c, 0.05, rate, true, true, s.from);
      a.full = !moving && e.s !== 'a';
      if (a.full) a.low!.play(c, 0.08, rate, true, true, s.from);
      a.busy = s.dur; a.emo = 0; a.atkHit = s.hit ?? 0;
    } else if (e.k === 'dash') {
      const a = this.ps.get(e.id);
      if (!a) return;
      const c = Math.cos(a.yaw), n = Math.sin(a.yaw), fwd = a.vx * n + a.vz * c, side = a.vx * c - a.vz * n;
      a.both(Math.abs(side) > Math.abs(fwd) ? (side > 0 ? 'Dodge_Left' : 'Dodge_Right') : fwd < -0.5 ? 'Dodge_Backward' : 'Dodge_Forward', 0.04, 1.5, true, true);
      a.busy = 0.27; a.full = true; a.emo = 0; a.atkHit = 0;
    } else if (e.k === 'eatk') {
      const a = this.fs.get(e.id), atk = a?.def.atk;
      if (a?.def.make) { a.wind = a.windDur = e.dur; a.atk = e.n; return; }
      if (!a || !atk?.length) return;
      // dur 0: đang gồng thì bị ngắt, để dáng trúng đòn lên
      if (!e.dur) { a.busy = a.atkHit = 0; return; }
      const x = atk[e.n % atk.length], rate = x.hit / Math.max(0.2, e.dur);
      a.both(x.clip, 0.12, rate, true, true);
      a.atkHit = x.hit; a.busy = e.dur + (x.rest ?? 0.45); a.full = true;
    } else if (e.k === 'fox' && e.what === 'song') {
      // Bóng Áo Trắng giơ tay hát tới hết bài; bị ngắt thì dáng trúng đòn hay dáng đứng lên ngay
      const a = this.fs.get(e.id);
      if (!a) return;
      if (e.dur) { a.both('Spellcast_Raise', 0.25, clipLength('Spellcast_Raise') * 0.5 / e.dur, true, true); a.busy = e.dur; a.full = true; } else { a.busy = 0; a.full = false; }
    } else if (e.k === 'rock') {
      this.reef.x = e.x; this.reef.t = this.now() + e.dur;
    } else if (e.k === 'keeper') {
      const a = this.fs.get(e.id);
      if (a) { a.atk = KEEPER_POSE[e.what]; a.wind = e.dur + 0.3; }
    } else if (e.k === 'tiger') {
      this.tiger(e);
    } else if (e.k === 'react' && e.kind === 'slam') {
      const a = this.fs.get(e.id);
      if (a?.leap) this.drop(a);
    } else if (e.k === 'leap') {
      const a = this.fs.get(e.id);
      // nghe quá muộn (vào lại phòng) thì thôi, cứ theo vị trí trong snapshot
      if (a && this.now() < e.t1) { a.leap = { ...e }; a.tid = e.tid; a.blend = 0; a.pin = false; a.near = Infinity; a.atkHit = 0; if (a.rise > 0) this.hop(a, e.t1); }
    } else if (e.k === 'teleEnd') {
      // bị ngắt giữa chừng: rơi xuống, trả về vị trí server
      if (!e.hit) for (const a of this.fs.values()) if (a.leap && a.tid === e.tid) this.drop(a);
    } else if (e.k === 'hit') {
      const a = this.fs.get(e.id);
      if (!a) return;
      if (e.kill && !e.by && this.deck !== null && Math.abs(this.now() - this.reef.t) < 0.4 && Math.abs(a.x - this.reef.x) < RAFT.rock.w / 2 + 1) {
        const side = Math.sign(a.x - this.deck) || 1;
        a.fling = (this.deck + side * (RAFT.w / 2 + 2) - a.x) / 0.8;
      }
      // vua to và bị cả nhóm đánh liên tục: chớp nhẹ thôi, không thì thành khối trắng chói mắt
      // chớp cách nhau, không thì bị đánh dồn là nháy quá 3 lần một giây (quái to nửa giây)
      const big = large(a.def);
      // bị khiên chặn thì thân không chớp: chỉ còn tia và vòng ở khiên
      if (!e.blocked && a.flashWait <= 0) { a.flash = (e.heavy || e.crit ? 1 : 0.65) * (big ? 0.35 : 1); a.flashWait = big ? 0.5 : 0.34; }
      const by = this.ps.get(e.by), dx = a.x - (by?.x ?? e.x), dz = a.z - (by?.z ?? e.z), d = Math.hypot(dx, dz) || 1;
      const k = (e.heavy ? 0.45 : 0.22) / Math.max(1, ENEMIES[ENEMY_KINDS[this.snapF.get(e.id)?.[1] ?? 0]].mass * 0.5);
      a.kx = (dx / d) * k; a.kz = (dz / d) * k;
      if (e.blocked) a.up?.play('Block_Hit', 0.04, 1.6, true, true);
      // đang giật vì trúng đòn mà đã qua chừng 0,1 s thì giật lại; dáng đánh, choáng, chết không bị ngắt
      else if ((a.busy <= 0 || (a.up?.name === 'Hit_A' && a.busy <= 0.22)) && !(a.st & (EF.FROZEN | EF.SLEEP))) { a.up?.play('Hit_A', 0.04, 1.5, true, true); a.busy = 0.3; a.full = false; }
    } else if (e.k === 'hurt') {
      const a = this.ps.get(e.id);
      if (!a) return;
      a.flash = 0.8;
      if (e.blocked) { a.up?.play('Block_Hit', 0.04, 1.6, true, true); a.busy = 0.3; a.full = false; a.atkHit = 0; }
      else if (a.busy <= 0) { a.up?.play('Hit_A', 0.04, 1.4, true, true); a.busy = 0.35; a.full = false; a.atkHit = 0; }
    } else if (e.k === 'up') {
      const a = this.ps.get(e.id);
      if (a) { a.down = false; a.both('Lie_StandUp', 0.1, 2.6, true, true, 0.5); a.busy = 0.7; a.full = true; }
    } else if (e.k === 'spawn') {
      const a = this.fs.get(e.id);
      if (a) this.appear(a); else this.spawned.add(e.id);
    } else if (e.k === 'stagger') {
      const a = this.fs.get(e.id);
      if (a) { a.both('Hit_B', 0.08, 0.5, true, true); a.busy = 1.2; a.full = true; a.atkHit = 0; }
    } else if (e.k === 'boss') {
      const a = this.fs.get(e.id);
      if (!a) return;
      if (e.what === 'split') { a.split = true; a.both('Death_C_Skeletons', 0.1, 1.4, true, true); a.busy = 1.4; a.full = true; }
      else if (e.what === 'join') { a.split = false; a.root.visible = true; a.both('Death_C_Skeletons_Resurrect', 0.05, 1.6, true, true); a.busy = 1.7; a.full = true; a.flash = 1; }
      else if (e.what === 'intro' || e.what === 'phase') { a.both('Taunt_Longer', 0.15, 1.3, true, true); a.busy = 2.2; a.full = true; a.atkHit = 0; }
    } else if (e.k === 'emote') {
      const a = this.ps.get(e.id);
      const m = EMOTE[e.n];
      if (!a || !m || a.down || (a.busy > 0 && a.emo <= 0)) return;
      const [clip, at, rate, dur] = m;
      a.both(clip, 0.2, rate, clip !== 'Sit_Floor_Idle', true, at); a.busy = a.emo = dur; a.emoN = e.n; a.full = true; a.atkHit = 0;
    }
  }
  /** việc cọp đang làm dở lúc mình vào lại, tới trước khi có hình của nó */ private missed: Extract<GameEvent, { k: 'tiger' }> | null = null;
  /** chiêu và cảnh kết của cọp, chỉ tay của Ma Trành */
  private tiger(e: Extract<GameEvent, { k: 'tiger' }>): void {
    const a = this.fs.get(e.id), late = e.t === undefined ? 0 : Math.max(0, this.now() - e.t);
    if (!a) { if (e.t !== undefined) this.missed = e; return; }
    // vào lại giữa chừng: đặt clip đúng giây đang diễn, đã xong rồi thì thôi
    const pose = (clip: string, busy: number, fade = 0.2, once = false, rate = 1) => {
      if (late >= busy) return;
      a.both(clip, late ? 0.01 : fade, rate, once, true, once ? Math.min(late * rate, clipLength(clip) - 0.01) : 0); a.busy = busy - late; a.full = true; a.atkHit = 0;
    };
    switch (e.what) {
      case 'point': return pose('1H_Ranged_Aiming', e.dur + 0.1);
      case 'mute': return pose('Hit_A', 0.5, 0.05, true, 1.4);
      case 'lure': a.busy = 0; return;
      case 'stalk': a.busy = 0; return this.gait(e.id, e.dur > 0 ? 'stalk' : undefined);
      case 'growl': this.gait(e.id); return pose('tiger/roar', e.dur, 0.12, true, 1.5);
      case 'call': return pose('tiger/roar', e.dur, 0.12, true, 1.5);
      case 'pant': return pose('tiger/pant', e.dur);
      case 'crash': this.drop(a); return pose('tiger/stun', e.dur, 0.08);
      case 'fell': this.gait(e.id); this.drop(a); return pose('tiger/collapse', clipLength('tiger/collapse'), 0.15, true);
      case 'bow': return pose('tiger/bow', e.dur, 0.3, true, clipLength('tiger/bow') / e.dur);
      case 'dig': return pose('tiger/swipe', e.dur, 0.15, true, clipLength('tiger/swipe') / e.dur);
      case 'leave': a.exit = 'mist'; a.mist = e.dur; if (late) a.u.uDissolve.value = Math.min(0.99, late / e.dur); return;
      case 'slay': return pose('tiger/hit', 0.5, 0.05, true);
      case 'die': a.exit = 'lie'; return pose('tiger/die', Infinity, 0.15, true);
    }
  }
  /** Nanh Cọp bên hông mọi người chơi, tới hết lượt. `fangs` nạp hình trước, gọi lúc dựng tầng rừng. */
  fangOn = false; private tooth: THREE.BufferGeometry | null = null;
  async fangs(): Promise<void> {
    const g = (this.tooth = await fangGeo());
    for (const c of Object.keys(HEROES)) for (const a of this.pool.get(c) ?? []) this.fit(a, g);
    for (const a of this.ps.values()) this.fit(a, g);
    if (this.primed.has('fang')) return;
    this.primed.add('fang');
    const m = new THREE.Mesh(g, FANG_MAT); m.position.y = -30; m.frustumCulled = false; this.dummies.add(m);
  }
  private fit(a: Actor, g: THREE.BufferGeometry): void {
    if (a.fang) return;
    // khoen ở hông phải, mũi nanh chĩa ngang ra ngoài: treo thẳng đứng thì camera nhìn từ trên chỉ thấy chụp vàng, chếch ra sau thì lúc gục nó cắm xuống đất
    a.fang = new THREE.Mesh(g, FANG_MAT); a.fang.position.set(-0.75, -0.4, -0.03); a.fang.rotation.set(0, Math.PI, 0.6); a.fang.scale.setScalar(0.64); a.fang.visible = false;
    a.root.getObjectByName('hips')?.add(a.fang);
  }
  protected relicsOf: ((id: number) => readonly string[]) | null = null;
  relics(of: (id: number) => readonly string[]): void { this.relicsOf = of; }
  /** động tác nhỏ ở thân trên, chân giữ nguyên dáng nghỉ */
  gesture(id: number, clip: string, dur: number, rate = 1): void {
    const a = this.ps.get(id);
    if (!a || a.busy > 0 || a.down) return;
    a.up?.play(clip, 0.25, rate, true, true); a.busy = dur; a.full = false;
  }
  /** chồm người theo hướng mặt rồi tự về chỗ */
  lunge(id: number, d: number): void {
    const a = this.ps.get(id);
    if (a) { a.kx = Math.sin(a.yaw) * d; a.kz = Math.cos(a.yaw) * d; }
  }
  /** Thú bốn chân diễn một clip của chính nó (`stalk`, `pant`, `collapse`...). dur: co giãn cả clip cho vừa chừng ấy giây, 0 = đúng tốc độ gốc. loop: lặp tới khi có lệnh khác, còn không thì giữ khung cuối rồi trả về dáng đứng, đi sau `hold` giây. */
  act(id: number, clip: string, o: { dur?: number; loop?: boolean; hold?: number; fade?: number } = {}): void {
    const a = this.fs.get(id), name = a && `${a.def.file}/${clip}`, len = name ? clipLength(name) : 0;
    if (!a || !name || !len) return;
    a.both(name, o.fade ?? 0.15, o.dur ? len / o.dur : 1, !o.loop, true);
    a.busy = o.loop ? Infinity : (o.dur || len) + (o.hold ?? 0); a.full = true; a.atkHit = 0;
  }
  /** Đổi dáng đi của thú (`stalk` khi rình); bỏ trống là về dáng thường. Nhịp chân vẫn theo tốc độ thật. */
  gait(id: number, clip?: string): void { const a = this.fs.get(id); if (a) a.gait = clip ? `${a.def.file}/${clip}` : ''; }
  hitstop(ids: { player?: number; foe?: number }, sec: number): void {
    const p = ids.player === undefined ? undefined : this.ps.get(ids.player), f = ids.foe === undefined ? undefined : this.fs.get(ids.foe);
    if (p) p.stop = sec;
    if (f) f.stop = sec;
  }
  hand(player: number, out: THREE.Vector3): THREE.Vector3 {
    const a = this.ps.get(player);
    if (!a?.hand) return out.set(a?.x ?? 0, 1.2, a?.z ?? 0);
    a.root.updateWorldMatrix(true, true);
    return out.copy(a.tip).applyMatrix4(a.hand.matrixWorld);
  }
  /** vị trí bàn tay cầm, không tính đầu vũ khí */
  grip(player: number, out: THREE.Vector3): THREE.Vector3 {
    const a = this.ps.get(player);
    if (!a?.hand) return out.set(a?.x ?? 0, 1.2, a?.z ?? 0);
    a.root.updateWorldMatrix(true, true);
    return out.setFromMatrixPosition(a.hand.matrixWorld);
  }
  hold(player: number, kind: ObjKind, out: THREE.Vector3): number | null {
    const a = this.ps.get(player);
    if (!a?.holding) return null;
    if (!a.holding.busy) a.bend();
    a.holding.pose(kind, a.x, a.root.position.y, a.z, a.yaw, out);
    return a.yaw;
  }
  heave(player: number, sure: boolean): number { return this.ps.get(player)?.holding?.heave(sure) ?? 0; }
  /** lưới của một người, trại dùng để đổi hình */
  figure(player: number): THREE.Mesh | undefined { return this.ps.get(player)?.mesh; }
  head(id: number, foe: boolean, out: THREE.Vector3): THREE.Vector3 | null {
    const a = (foe ? this.fs : this.ps).get(id);
    return a ? out.set(a.x, a.key !== 'fox' && a.hen ? HEN_HEAD * (foe ? henSize(a.def) : 1) : a.def.head + a.lift, a.z) : null;
  }
  pluck(player: number): void { this.heroes2.pluck(player); }
  lift(foe: number): number { return this.fs.get(foe)?.lift ?? 0; }
  cloak(foe: number, k: number): void { this.fs.get(foe)?.cloak(k); }
  /** con thú này theo phe mình: viền lông ngả vàng ấm và một vòng vàng dưới chân, để không lẫn với trùm */
  kin(foe: number): void { const a = this.fs.get(foe); if (a && !a.gold) { a.gold = a.kin = true; a.u.uWarm.value = 0.32; a.u.uRim.value.set(0xff9a30).multiplyScalar(1.9); } }
  tails(foe: number, n: number, snap = false): void { this.fs.get(foe)?.tails?.set(n, snap); }
  foeAt(ray: THREE.Ray): number {
    let best = 0, near = Infinity;
    for (const [id, a] of this.fs) {
      const r = a.def.blob * 1.15 + 0.15;
      this.tmp.set(a.x, a.def.head * 0.45 + a.lift, a.z);
      if (ray.distanceSqToPoint(this.tmp) > r * r) continue;
      const d = ray.origin.distanceToSquared(this.tmp);
      if (d < near) { near = d; best = id; }
    }
    return best;
  }

  update(dt: number, t: number, cam: THREE.Camera): void {
    this.eye.setFromMatrixPosition(cam.matrixWorld);
    if (dt <= 0) return;
    this.t = t % 1000;
    if (this.warm > 0 && --this.warm === 0) { this.dummies.visible = false; for (const d of this.domes) d.visible = false; this.guide.visible = false; for (const s of this.icons) s.visible = false; }
    this.blobs.time.value = this.rings.time.value = this.t;
    this.blobs.begin(); this.rings.begin(); this.glow.begin(); this.hecate.begin();
    this.heroes2.begin(this.t, dt, cam);
    this.heroes3.begin(this.t, dt); this.flock.length = 0;
    CROWD.length = HERD.length = 0;
    LAMP.cast = null;
    let dome = 0;
    this.icon = 0;
    if (this.warm === 0) this.guide.visible = false;
    for (const [id, a] of this.ps) dome = this.player(a, this.snapP.get(id)!, dt, dome);
    this.heroes2.team(this.ps.values(), this.glow);
    for (const [id, a] of this.fs) dome = this.foe(a, this.snapF.get(id)!, dt, dome);
    this.blank.update(dt, this.t, this.warm > 0);
    for (let i = this.dead.length - 1; i >= 0; i--) {
      const a = this.dead[i];
      a.dying += dt;
      const quick = a.key === 'skull';
      let k = Math.min(1, Math.max(0, (a.dying - (quick ? 0 : 0.55)) / (quick ? 0.15 : 0.75)));
      // chết giữa không trung thì rơi ngay
      if (a.fling) { k = this.overboard(a, dt); } else { a.lift = Math.max(0, a.lift - dt * 14); a.root.position.y = a.lift; }
      if (k > 0.5) { for (const p of a.parts) p.visible = false; if (a.mask) a.mask.visible = false; }
      a.u.uDissolve.value = k; a.u.uFlash.value = Math.max(0, 1 - a.dying * 8);
      a.mesh.castShadow = a.shadow && k < 0.5;
      this.blobs.push(a.x, 0.03, a.z, a.def.blob, DE.BLOB, 0x000000, 0.45 * (1 - k));
      a.animate(dt);
      if (k >= 1) { this.free(a); this.dead[i] = this.dead[this.dead.length - 1]; this.dead.pop(); }
    }
    if (this.warm === 0) for (let i = dome; i < this.domes.length; i++) this.domes[i].visible = false;
    if (this.warm === 0) for (let i = this.icon; i < this.icons.length; i++) this.icons[i].visible = false;
    this.blobs.end(); this.rings.end(); this.glow.end(); this.orbit.end(); this.hecate.end(); this.heroes2.end(); this.heroes3.end(); this.hens.update(this.flock, dt);
  }

  deck: number | null = null; bank: V2 = { x: 0, z: 0 }; onSplash: (x: number, z: number) => void = () => {};
  /** đá ngầm đang quét: tâm vệt, lúc quét */ private reef = { x: 0, t: -9 };
  /** Xác bay theo cung qua mạn rồi chìm. Trả độ tan: 1 = đã chìm hẳn. */
  private overboard(a: Actor, dt: number): number {
    const T = 0.8, u = a.dying / T, was = (a.dying - dt) / T;
    a.x += a.fling * dt; a.root.position.x = a.x;
    a.lift = 2.6 * 4 * u * (1 - u) - 1.1 * u * u; a.root.position.y = a.lift; a.body.rotation.z -= Math.sign(a.fling) * dt * 5;
    if (u >= 1 && was < 1) this.onSplash(a.x, a.z);
    if (u < 1.25) return 0;
    a.body.rotation.z = 0;
    return 1;
  }

  /** vòng khiên bóng tối, khiên phép */
  private dome(i: number, x: number, y: number, z: number, r: number, color: number, k: number): number {
    const m = this.domes[i];
    if (!m) return i;
    m.visible = true; m.position.set(x, y, z); m.scale.setScalar(r);
    (m.material.uniforms.color.value as THREE.Color).setHex(color); m.material.uniforms.k.value = k; m.material.uniforms.t.value = this.t;
    return i + 1;
  }
  private stars(a: Actor): void {
    for (let i = 0; i < 4; i++) {
      const an = this.t * 3.4 + (i * Math.PI) / 2, r = 0.5 * a.def.scale;
      this.glow.push(a.x + Math.cos(an) * r, a.lift + a.def.head + 0.1 + Math.sin(an * 2) * 0.06, a.z + Math.sin(an) * r, SH.STAR, 0.34, 0.34, 1, 0.8, 0.15, 1);
    }
  }
  /** hiệu ứng nhỏ hợp nghĩa của biểu cảm: Cảm ơn, Lại đây, Cứu tôi, Hay quá */
  private emoteFx(a: Actor, y: number): void {
    const t = EMOTE[a.emoN][3] - a.emo, fade = Math.min(1, a.emo * 3);
    if (a.emoN === 1) for (let i = 0; i < 4; i++) {
      const u = (t * 0.9 + i / 4) % 1;
      this.orbit.heart(a.x + Math.sin(i * 2.4 + u * 3) * 0.55, y + 2 + u * 1.3, a.z + Math.cos(i * 2.4) * 0.45, 0.85 * Math.sin(u * Math.PI) * fade, Math.sin(t * 3 + i) * 0.5);
    } else if (a.emoN === 2) for (let i = 0; i < 3; i++) {
      const u = (t * 1.2 + i / 3) % 1;
      this.rings.push(a.x, y + 0.07, a.z, 0.5 + u * 2.4, DE.SHOCK, 0x7dff8a, (1 - u) * fade, 0, 0, u);
    } else if (a.emoN === 3) {
      if (Math.sin(t * 16) < -0.2) return;
      this.glow.push(a.x, y + a.def.head + 0.4, a.z, SH.GLOW, 1.5, 1.5, 1, 0.08, 0.05, fade);
      for (let i = 0; i < 5; i++) {
        const an = -Math.PI / 2 + (i - 2) * 0.55;
        this.glow.push(a.x + Math.cos(an) * 0.85, y + a.def.head + 0.4 - Math.sin(an) * 0.85, a.z, SH.STAR, 0.5, 0.5, 1, 0.15, 0.1, fade);
      }
    } else if (a.emoN === 4) for (let i = 0; i < 7; i++) {
      const u = (t * 0.8 + i / 7) % 1, an = i * 2.4;
      this.glow.push(a.x + Math.cos(an) * (0.5 + u * 0.5), y + 1.6 + u * 1.6, a.z + Math.sin(an) * (0.5 + u * 0.5), SH.STAR, 0.5 * (1 - u * 0.5), 0.5 * (1 - u * 0.5), 1, 0.8, 0.15, (1 - u) * fade);
    }
  }
  private locomote(a: Actor, speed: number, hero: boolean, idle: string): { clip: string; rate: number } {
    const out = this.loco;
    if (speed < 0.5) { out.clip = idle; out.rate = 1; return out; }
    const c = Math.cos(a.yaw), n = Math.sin(a.yaw), fwd = a.vx * n + a.vz * c, side = a.vx * c - a.vz * n;
    let clip = hero ? a.def.run : speed > 3.1 ? a.def.run : a.def.walk;
    let dir = 1;
    if (a.def.beast) { // bốn chân không bước ngang: đi thẳng theo tốc độ thật, lùi thì chạy ngược
      if (fwd < -0.3 && Math.abs(fwd) > Math.abs(side)) dir = -1;
      const run = this.stride.get(a.def.run)! * a.def.scale * a.size, walk = this.stride.get(a.def.walk)! * a.def.scale * a.size;
      clip = a.gait || (a.def.dash && speed > run * 1.25 ? a.def.dash : speed > Math.sqrt(walk * run) ? a.def.run : a.def.walk);
    } else if (Math.abs(side) > Math.abs(fwd) * 1.1) clip = side > 0 ? 'Running_Strafe_Left' : 'Running_Strafe_Right';
    else if (fwd < -0.3) dir = -1; // lùi: chạy ngược clip, chân vẫn khớp đất
    const ref = (this.stride.get(clip) ?? this.stride.get('Running_A') ?? 4) * a.def.scale * a.size;
    out.clip = clip; out.rate = dir * Math.min(2.4, Math.max(0.55, speed / ref));
    return out;
  }
  private loco = { clip: '', rate: 1 };

  /** Đang là gà thì giấu thân, đàn gà vẽ thay. Mã âm cho quái để không trùng người. */
  private cock(a: Actor, on: boolean, id: number, size: number, flap: boolean, tint?: number): boolean {
    if (!this.hens.ready) on = false;
    if (on !== !!a.hen) { a.hen = on ? 1 : 0; a.body.visible = !on; }
    if (on) this.flock.push({ id, x: a.x, z: a.z, yaw: a.yaw, size, flap, tint });
    return on;
  }
  private player(a: Actor, s: ViewPlayer, dt: number, dome: number): number {
    let speed = a.move(dt, s.x, s.z, s.yaw);
    const down = !!(s.st & PF.DOWN), ghost = !!(s.st & PF.GHOST), inGlass = s.ho === 'glass', led = s.ho === 'led', fake = !!(s.st & PF.FAKE);
    // đang bị dắt hay trong quan tài thì người khác không thấy
    a.root.visible = !((led || s.ho === 'coffin') && !a.me);
    if (!a.root.visible) return dome;
    a.setLook(ghost || s.st & (PF.SHADE | PF.HIDDEN) ? 1 : inGlass ? 3 : s.dim ? 2 : 0);
    if (!a.look) a.mesh.castShadow = a.shadow && !fake;
    // trong gương: ép dẹt thành hình phản chiếu
    a.root.scale.set(a.def.scale, a.def.scale, a.def.scale * (inGlass ? 0.14 : 1));
    if (a.band) a.band.visible = !!(s.st & PF.VEIL);
    if (a.fang) a.fang.visible = this.fangOn;
    if (led) speed = 0;
    a.root.position.y = ghost ? 0.45 + Math.sin(this.t * 2.4 + a.id) * 0.16 : s.y + this.heroes3.height(a, s.st);
    a.busy = Math.max(0, a.busy - dt);
    // đi thì cắt ngang biểu cảm
    if (a.emo > 0 && (down || speed > 1)) { a.emo = a.busy = 0; a.full = false; }
    a.emo = Math.max(0, a.emo - dt);
    // Cheer nhìn từ trên gần như đứng yên (đầu to che tay): thêm hai cú nhảy cho đọc được
    a.body.position.y = a.emoN === 4 && a.emo > 0.4 ? Math.abs(Math.sin(((1.4 - a.emo) * Math.PI) / 0.5)) * 0.45 : 0;
    if (down && !a.down) { a.down = true; a.busy = 0; a.atkHit = 0; a.both('Death_A', 0.1, 1.2, true, true); }
    else if (!down && a.down) { a.down = false; a.both('Idle', 0.2); }
    const hold = a.holding!;
    if (a.carrying && !hold.asked && !hold.tossing && !down) { a.bend(); hold.lower(); }
    a.carrying = hold.asked;
    if (!a.down) {
      const block = !!(s.st & PF.BLOCK), revive = !!(s.st & PF.REVIVING), stun = !!(s.st & PF.STUN);
      const pose = this.poses.get(a.id);
      const move = this.locomote(a, speed, true, pose ?? 'Idle');
      // bị dắt: bước tại chỗ
      if (led) { move.clip = 'Walking_A'; move.rate = 0.75; }
      if (ghost) { a.both('Idle', 0.3, 0.7); }
      else {
        if (!(a.busy > 0 && a.full)) a.low!.play(move.clip, 0.16, move.rate);
        else if (speed > 1.5) { a.full = false; a.low!.play(move.clip, 0.1, move.rate); }
        if (a.busy <= 0) {
          if (stun) a.up!.play('Hit_B', 0.15, 0.6);
          else if (block) a.up!.play('Blocking', 0.08);
          else if (revive) a.up!.play('Interact', 0.15);
          else a.up!.play(move.clip, 0.16, move.rate);
        }
      }
      if (stun) this.stars(a);
    }
    this.heroes2.pose(a, s);
    a.animate(dt); hold.apply(dt, a.root, a.yaw);
    // Qua khung chạm. Đòn chậm hơn 1,5 thì đuổi phần còn lại, cùng cách với quái. Đòn đã nhanh thì đoạn sau không còn nhúc nhích: giữ bốn khung rồi về.
    if (a.atkHit && a.up!.time >= a.atkHit) {
      if (a.up!.rate < 1.5) { a.up!.rate = 1.5; if (a.full && a.low) a.low.rate = 1.5; }
      else a.busy = Math.min(a.busy, 0.07);
      a.atkHit = 0;
    }
    this.heroes2.player(a, s, this.glow);
    // vừa đội mũ: quái quanh đó mất dấu
    const cloaking = s.st & PF.HIDDEN && this.t - a.hidT > 0.25;
    this.heroes3.player(a, s, this.glow, !!this.relicsOf?.(a.id).includes('aegis'));
    // màu khăn: màu ghế ở màn hình chung, không thì màu tướng
    const tone = this.seats?.(a.id); this.cock(a, !!(s.st & PF.HEN) && !down && !ghost, a.id, 1, a.flash > 0.1 || speed < 0.5, tone ? parseInt(tone.slice(1), 16) : CLASSES[a.cls].color);
    if (cloaking) for (const f of this.fs.values()) if (Math.hypot(f.x - a.x, f.z - a.z) < 7) f.puzzled = 1.4;
    a.stow((hold.busy && !down) || this.heroes2.holding(a.id) || a.emo > 0 || this.stowed.has(a.id));
    if (a.emo > 0) this.emoteFx(a, a.root.position.y);
    // kẻ giả dạng mang cùng id với người bị giả nên cùng di vật, cùng nhịp
    CROWD.push(a);
    if (down || ghost) a.spread = 0;
    else if (this.floorMarks && this.relicsOf && !this.seats) {
      a.spread = Math.min(1, a.spread + dt * 1.4);
      this.orbit.ring(this.relicsOf(a.id), a.x, a.root.position.y, a.z, this.t, a.id, a.spread, inGlass || s.dim || s.st & (PF.VEIL | PF.BLIND) ? 0.35 : 1);
    }
    const color = CLASSES[a.cls].color, sn = Math.sin(a.yaw), cs = Math.cos(a.yaw);
    a.cover(color, !a.look && !down && covered(a.x, a.z), dt);
    if (led) {
      this.guide.visible = true;
      this.guide.position.set(a.x + sn * 1.15 + cs * 0.5, 1.15 + Math.sin(this.t * 4.7) * 0.05, a.z + cs * 1.15 - sn * 0.5);
      this.guide.rotation.set(-1.45, a.yaw, 0, 'YXZ');
      for (let i = 0; i < 6; i++) { const k = i / 6; this.glow.push(this.guide.position.x + sn * k * 0.9, 1.15 - k * 0.2, this.guide.position.z + cs * k * 0.9, SH.SMOKE, 0.5 + k * 0.5, 0.5 + k * 0.5, 0.2, 0.6, 0.45, 0.45 * (1 - k), i); }
    }
    if (s.st & PF.DREAM) for (let i = 0; i < 6; i++) {
      const an = this.t * 1.6 + i * 1.05;
      this.glow.push(a.x + Math.cos(an) * 0.55, a.def.head - 0.25 + Math.sin(an * 2 + i) * 0.18, a.z + Math.sin(an) * 0.55, SH.SMOKE, 0.75, 0.75, 0.55, 0.14, 0.85, 0.7, i);
    }
    if (!a.me) {
      let n = 0;
      for (let k = 0; k < 3; k++) if (s.st & SENSE[k]) {
        const sp = this.icons[Math.floor(this.icon / 3) * 3 + k];
        if (!sp) break;
        sp.visible = true; sp.position.set(a.x + (k - 1) * 0.66, a.def.head + 0.85 + Math.sin(this.t * 3 + k) * 0.06, a.z);
        n++;
      }
      if (n) this.icon += 3;
    }
    // xương đội lốt: không bóng dưới chân, mắt ánh đỏ thoáng qua mỗi 4–7 giây
    if (fake) {
      const period = 4 + (a.id % 4), ph = (this.t + a.id * 1.7) % period;
      if (ph < 0.28) for (const side of [-0.17, 0.17]) {
        const k = Math.sin((ph / 0.28) * Math.PI);
        this.glow.push(a.x + sn * 0.72 + cs * side, a.def.head * 0.68, a.z + cs * 0.72 - sn * side, SH.GLOW, 0.3, 0.3, 1, 0.05, 0.02, k);
      }
    }
    if (s.dim || inGlass) return dome;
    if (this.heroes2.holding(a.id)) this.blobs.push(a.x, (this.floorMarks ? 0 : s.y) + 0.04, a.z, a.def.blob * 1.9, DE.BLOB, 0x000000, 0.75);
    if (!ghost && !fake) this.blobs.push(a.x, (this.floorMarks ? 0 : s.y) + 0.03, a.z, a.def.blob, DE.BLOB, 0x000000, 0.55);
    const tint = this.seats && this.floorMarks ? this.seats(a.id) ?? null : null;
    a.seat(ghost || down && !a.root.visible ? null : tint, tint ? a.root.position.distanceTo(this.eye) : 0);
    let lit = this.beacons.get(a.id) ?? 0;
    if (tint && lit > 0) {
      this.beacons.set(a.id, (lit -= dt));
      // nhảy lên một cái rồi để cột sáng màu ghế đứng đó
      a.body.position.y = Math.max(0, Math.sin(Math.min(1, (1.5 - lit) / 0.4) * Math.PI)) * 0.7 / a.def.scale;
      const c = glowColor(parseInt(tint.slice(1), 16));
      for (let i = 0; i < 9; i++) this.glow.push(a.x, 0.5 + i * 0.75, a.z, SH.GLOW, 1.1, 1.5, c.r, c.g, c.b, 0.5 * Math.min(1, lit * 3) * (1 - i / 11));
    } else if (tint && !down) a.body.position.y = 0;
    if (this.floorMarks && !this.seats) {
    this.rings.push(a.x, 0.045, a.z, a.me ? 0.92 : 0.8, DE.RING, color, ghost ? 0.3 : a.me ? 1 : 0.6);
    if (a.me) this.rings.push(a.x, 0.05, a.z, 1.12 + Math.sin(this.t * 4) * 0.04, DE.AIM, color, 0.5, 0, a.yaw);
    }
    a.sh += (Math.min(1, s.sh / 30) - a.sh) * damp(10, dt);
    if (a.sh > 0.03) dome = this.dome(dome, a.x, 1.1 + (this.floorMarks ? 0 : s.y), a.z, 1.35, 0xffd98a, a.sh);
    if (s.st & PF.BLOCK && !down) dome = this.dome(dome, a.x + Math.sin(a.yaw) * 0.75, 1.05 + (this.floorMarks ? 0 : s.y), a.z + Math.cos(a.yaw) * 0.75, 0.78, 0x6fb8ff, 0.7);
    if (ghost) this.glow.push(a.x, a.root.position.y + 1, a.z, SH.GLOW, 2.2, 2.6, 0.2, 0.5, 1, 0.25);
    // đầu gậy phát sáng theo nguyên tố đang cầm
    const shot = CLASSES[a.cls].shot;
    if (a.rimGlow) {
      a.rimGlow.visible = !!(s.st & PF.CHARGED) && !down;
      if (a.rimGlow.visible) { const p = a.rimGlow.getWorldPosition(this.tmp); this.glow.push(p.x, p.y, p.z, SH.GLOW, 1.5, 1.5, 1, 0.65, 0.1, 0.35 + Math.sin(this.t * 4) * 0.08); }
    }
    // dáng nằm (màn thua ở trại) không có cờ gục: xét thêm tên clip
    if (CLASSES[a.cls].elem && !down && !ghost && !/^(Death|Lie)/.test(a.low!.name)) a.wheel = this.hecate.around(a.x, a.root.position.y, a.z, a.yaw, s.el ?? 'fire', a.wheel, this.t, dt, this.glow);
    if ((shot === 'elem' || shot === 'light') && a.hand && !ghost && !hold.busy) {
      const c = glowColor(shot === 'light' ? 0x7dffd8 : s.el === 'ice' ? 0x6fd4ff : s.el === 'shock' ? 0xb89bff : 0xff7a22);
      const p = this.hand(a.id, this.tmp), k = 1 + Math.sin(this.t * 8 + a.id) * 0.12;
      this.glow.push(p.x, p.y, p.z, SH.GLOW, 0.85 * k, 0.85 * k, c.r, c.g, c.b, 0.85);
      this.glow.push(p.x, p.y, p.z, SH.STAR, 0.34 * k, 0.34 * k, 1, 1, 1, 0.7);
    }
    return dome;
  }

  /** Thôi vẽ theo cú nhảy: khung sau đo độ lệch so với vị trí nội suy rồi trượt về trong 0,1 giây. */
  private drop(a: Actor): void {
    a.leap = null; a.hop = false; a.blend = 1; a.pin = true;
    if (a.low) a.low.rate = a.up!.rate = 1.5;
  }
  /** Chỗ đứng của quái khung này: trong cú nhảy thì theo `leapAt`, không thì theo vị trí nội suy. */
  private place(a: Actor, x: number, z: number, dt: number): LeapPos {
    const out = this.leapPos, l = a.leap;
    if (l) {
      // còn khuỵu trên bờ thì bờ trôi tới đâu người theo tới đó, bật lên rồi mới theo cung
      if (this.deck !== null && this.now() < l.t0 && Math.abs(l.fx - this.deck) > RAFT.w / 2) { l.fx += this.bank.x; l.fz += this.bank.z; }
      const now = this.now(), atk = a.hop ? jump : a.def.atk?.find((q) => q.clip === a.low?.name);
      if (atk) {
        // tua clip theo đúng đồng hồ của cú nhảy: khuỵu, bật, chém xuống đúng lúc chạm đất
        const c = Math.min(1, Math.max(0, 1 - (l.t0 - now) / ((l.t1 - l.t0) * CROUCH))), k = (now - l.t0) / (l.t1 - l.t0);
        const lo = atk.low ?? LEAP_LOW, off = atk.off ?? LEAP_OFF;
        const time = now < l.t0 ? (c < 0.7 ? lo * Math.sin((c / 0.7) * Math.PI / 2) : lo + (off - lo) * (c - 0.7) / 0.3) : off + (atk.hit - off) * Math.min(1, k) * (a.hop ? 0.55 : 1);
        if (now < l.t1) { a.low!.seek(time); a.up!.seek(time); }
        else if (a.hop) { a.hop = false; a.busy = 0; }
        else if (a.low!.held && atk.land) { a.both(atk.land, 0.04, 1, true, true); a.busy = clipLength(atk.land); a.full = true; }
        else if (a.low!.held) { a.low!.seek(atk.hit); a.up!.seek(atk.hit); a.low!.rate = a.up!.rate = 1.5; }
      }
      // chạm đất rồi thì đứng đó tới khi vị trí nội suy (đi sau INTERP) tới nơi
      // đã tới = sát điểm đáp, hoặc ở gần mà thôi tiến lại (server vừa bị thân người đẩy lệch)
      const d = Math.hypot(x - l.x, z - l.z), arrived = d < 0.05 || (d < 1.5 && d > a.near - 1e-3);
      if (now >= l.t1) a.near = d;
      if (now < l.t1 || (!arrived && now < l.t1 + 0.8)) return leapAt(l, now, out);
      this.drop(a);
    }
    if (a.pin) { a.pin = false; a.ox = a.x - x; a.oy = a.lift; a.oz = a.z - z; }
    a.blend = Math.max(0, a.blend - dt / 0.1);
    out.x = x + (a.blend ? a.ox * a.blend : 0); out.z = z + (a.blend ? a.oz * a.blend : 0); out.y = a.blend ? a.oy * a.blend : 0;
    return out;
  }

  private foe(a: Actor, s: SnapEnemy, dt: number, dome: number): number {
    const [, , x, z, yaw, , st, act] = s, at = this.place(a, x, z, dt);
    const speed = a.move(dt, at.x, at.z, yaw), u = a.u, sc = a.def.scale, rim = a.def.blob;
    a.st = st; a.act = act;
    a.lift = at.y; a.root.position.y = at.y;
    HERD.push(a);
    a.busy = Math.max(0, a.busy - dt);
    if (a.rise > 0) a.rise = Math.max(0, a.rise - dt);
    a.body.position.y = a.rise > 0 ? -a.def.head / sc * 0.85 * (a.rise / 0.9) ** 2 : 0;
    a.frost += ((st & EF.STONE ? 0 : st & EF.FROZEN ? 1 : st & EF.CHILL ? 0.35 : 0) - a.frost) * damp(18, dt);
    u.uTime.value = this.t; u.uFrost.value = a.frost;
    u.uDull.value = this.seats ? 0.35 : 0;
    u.uBurn.value = st & EF.BURN ? 1 : 0; u.uWet.value = st & EF.WET ? 1 : 0; u.uOil.value = st & EF.OILED ? 1 : 0; u.uMark.value = st & EF.MARKED ? 1 : 0;

    if (a.key === 'skull') {
      a.roll += (speed * dt) / 0.45;
      const mesh = a.body.children[0];
      mesh.rotation.x = a.roll; mesh.position.set(0, 0.42 - Math.cos(a.roll) * 0.42, -Math.sin(a.roll) * 0.42);
      // ngòi cháy nhanh dần trước khi nổ
      if (act === ACT.WINDUP) a.fuse += dt; else a.fuse = 0;
      u.uBlink.value = a.fuse > 0 ? +(Math.sin(a.fuse * (14 + a.fuse * 60)) > 0) : 0;
      a.root.scale.setScalar(sc * (1 + Math.min(0.35, a.fuse * 0.5)));
      const fy = 1.15 * sc;
      this.glow.push(a.x, fy, a.z, SH.FLAME, 0.4, 0.55, 1, 0.55, 0.08, 1, a.id % 7);
      this.glow.push(a.x, fy, a.z, SH.GLOW, 0.9 + u.uBlink.value, 0.9 + u.uBlink.value, 1, 0.35, 0.05, 0.6);
    } else if (a.key === 'pile') {
      for (let i = 0; i < 9; i++) {
        const ph = (this.t * 1.3 + i * 0.37) % 1, an = i * 2.4 + a.id, r = (0.2 + (i % 3) * 0.32) * sc;
        const fs = (0.85 - ph * 0.55) * sc;
        this.glow.push(a.x + Math.cos(an) * r, 0.25 + ph * 1.3, a.z + Math.sin(an) * r, SH.FLAME, fs, fs * 1.5, 0.1, 0.55, 1, (1 - ph) * 0.9, i + a.id);
      }
      this.glow.push(a.x, 0.7, a.z, SH.GLOW, 3.4, 3.4, 0.1, 0.4, 1, 0.4);
    } else if (a.key === 'masker') {
      const bare = !!(st & EF.OPEN);
      if (a.mask && a.mask.visible === bare) a.mask.visible = !bare;
    } else if (a.key === 'moth') {
      // thân không xương: foes-lantern.ts lo
    } else if (a.key === 'keeper') {
      animateKeeper(a, dt, this.t, speed, !!(st & (EF.STUN | EF.GROGGY)));
      // hở lưng hay đang cúi: đốm vàng sau lưng, thấy là biết nên dồn đòn
      if (st & EF.OPEN) for (let i = 0; i < 3; i++) this.glow.push(a.x - Math.sin(a.yaw) * 0.9, 1.6 + i * 0.7, a.z - Math.cos(a.yaw) * 0.9, SH.STAR, 0.8 + 0.2 * Math.sin(this.t * 12 + i), 0.8, 1, 0.75, 0.15, 1);
      if (st & EF.SHADOW) LAMP.cast = a;
    } else if (a.key === 'frog') {
      animateFrog(a, dt, this.t, this.now(), speed);
    } else if (a.key === 'treant' || a.key === 'root') {
      // thân và rễ cái do TreantView vẽ
      if (st & EF.GROGGY) this.stars(a);
    } else if (a.def.make) {
      animateTide(a, dt, this.t, speed, !!(st & EF.STRANDED), !!(st & (EF.STUN | EF.GROGGY)));
      if (st & EF.GROGGY) this.stars(a);
    } else if (a.low) {
      // Hồ Tinh trong khói: co thành con cáo nhỏ, hết khói thì lớn lại
      if (a.key === 'fox') { const to = st & EF.HEN ? 1 : 0; if (a.hen !== to) { a.hen = to ? Math.min(1, a.hen + dt / 0.3) : Math.max(0, a.hen - dt / 0.3); a.shrink(a.hen); } }
      if (a.atkHit && a.low.time >= a.atkHit) { a.low.rate = 1.5; a.up!.rate = 1.5; a.atkHit = 0; }
      if (st & EF.FELLED) { if (a.busy <= 0) a.both('tiger/wait', 0.3); }
      else if (st & EF.PINNED) a.both('Hit_B', 0.1, 1.5);
      else if (st & EF.GROGGY) { a.both('Hit_B', 0.2, a.def.beast ? 1 : 0.25, !a.def.beast); this.stars(a); }
      else if (st & EF.SLEEP) {
        // cụm ngủ: kẻ nằm kẻ ngồi, thở chậm; Tướng Ngủ luôn nằm
        const fresh = !a.bed;
        a.bed = a.key !== 'general' && a.id % 3 === 0 ? 'Sit_Floor_Idle' : 'Lie_Idle';
        a.both(a.bed, fresh ? 0.01 : 0.3, 0.5, false, false, idlePhase(a));
      } else if (a.bed) {
        const up = a.bed === 'Lie_Idle' ? 'Lie_StandUp' : 'Sit_Floor_StandUp';
        a.bed = ''; a.both(up, 0.1, clipLength(up) / SLEEP.rise, true, true); a.busy = SLEEP.rise; a.full = true;
      }
      else if (!a.split && !(a.busy > 0 && a.full)) {
        const move = this.locomote(a, speed, false, a.def.idle);
        // `at` chỉ có tác dụng lúc clip bắt đầu
        const at = move.clip === a.def.idle ? idlePhase(a) : 0;
        a.low.play(move.clip, 0.2, move.rate, false, false, at);
        if (a.busy <= 0) {
          if (st & EF.BLOCK) a.up!.play('Blocking', 0.12);
          else a.up!.play(move.clip, 0.2, move.rate, false, false, at);
        }
      }
      if (a.split && a.busy <= 0) a.root.visible = false;
    }
    if (st & EF.STUN) this.stars(a);
    if (a.key === 'singer') a.setLook(st & EF.SHADOW ? 3 : 0);
    if (a.key === 'tiger' && st & EF.UNDER && !a.look) { a.setLook(4); u.uDissolve.value = 0.99; }
    if (a.exit === 'mist') { u.uDissolve.value = Math.min(0.99, u.uDissolve.value + dt / a.mist); a.mesh.castShadow = !a.look && u.uDissolve.value < 0.5; }
    // hồn cọp tụ lại từ sương
    else if (a.look === 4 && u.uDissolve.value > 0) u.uDissolve.value = Math.max(0, u.uDissolve.value - dt / TREANT.debt.rise);
    if (a.key === 'tiger' && a.gait) this.eyes(a);
    a.animate(dt);
    // tầng có đèn: cờ miễn thương nghĩa là đang đứng trong tối, vẽ thành bóng thay cho vòm khiên
    u.uShade.value += ((LAMP.on && st & EF.IMMUNE ? 1 : 0) - u.uShade.value) * damp(12, dt);
    lampFoe(a, dt, this.t, speed);
    this.heroes2.foe(a, s, this.glow, this.now());
    this.heroes3.foe(a, s, this.glow, this.heroes2.glyphs);
    if (a.key !== 'fox') this.cock(a, !!(st & EF.HEN), -a.id, henSize(a.def), a.flash > 0.1);

    if (a.split && a.busy <= 0) return dome;
    // bóng nằm lại trên đất, nhỏ và nhạt dần khi thân lên cao
    const high = 1 - a.lift / 7;
    if (a.def !== FOES.lurker && !(st & EF.HELD)) this.blobs.push(a.x, 0.03, a.z, rim * (a.rise > 0 ? 1 - a.rise : 1) * high, DE.BLOB, 0x000000, (a.shadow ? 0.55 : 0.75) * high);
    if (a.kin) this.rings.push(a.x, 0.05, a.z, 2.1, DE.RUNE, 0xffc24a, 0.7 + 0.15 * Math.sin(this.t * 3), this.t * 0.3);
    if (a.def === FOES.king) {
      this.rings.push(a.x, 0.04, a.z, 2.5, DE.RUNE, 0x8a3ad8, 0.55, 1);
      const p = a.def.head * 0.5;
      for (let i = 0; i < 10; i++) {
        const ph = (this.t * 0.55 + i / 10) % 1, an = i * 2.1 + this.t * 0.4;
        this.glow.push(a.x + Math.cos(an) * 1.5, ph * p * 1.4, a.z + Math.sin(an) * 1.5, SH.SMOKE, 0.9, 0.9, 0.3, 0.05, 0.55, (1 - ph) * 0.55, i);
      }
    }
    if (st & EF.IMMUNE && !LAMP.on && a.key !== 'root' && a.key !== 'tiger') dome = this.dome(dome, a.x, a.def.head * 0.45, a.z, a.def.head * 0.56, 0xa040ff, 1);
    // đóng băng: tinh thể mọc quanh chân
    if (st & EF.FROZEN && !(st & EF.STONE)) for (let i = 0; i < 7; i++) {
      const an = i * 0.9 + a.id, r = rim * 0.95, h = (0.45 + (i % 3) * 0.22) * sc;
      this.glow.push(a.x + Math.cos(an) * r, h * 0.45, a.z + Math.sin(an) * r, SH.SHARD, h * 0.5, h, 0.35, 0.75, 1, 0.8);
    }
    if (st & EF.BURN) for (let i = 0; i < 5; i++) {
      const ph = (this.t * 1.7 + i * 0.21) % 1, an = i * 2.5 + a.id;
      this.glow.push(a.x + Math.cos(an) * rim * 0.5, a.lift + 0.4 + ph * a.def.head * 0.8, a.z + Math.sin(an) * rim * 0.5, SH.FLAME, 0.5 * sc * (1 - ph * 0.5), 0.75 * sc * (1 - ph * 0.5), 1, 0.42, 0.04, 1 - ph, i + a.id);
    }
    if (st & EF.MARKED) {
      this.rings.push(a.x, 0.06, a.z, rim * 1.6, DE.AIM, 0xffb020, 1, 0, -this.t * 2);
      this.glow.push(a.x, a.lift + a.def.head + 0.45 + Math.sin(this.t * 5) * 0.1, a.z, SH.SHARD, 0.34, 0.6, 1, 0.7, 0.1, 1);
    }
    return dome;
  }

  /** hai đốm mắt lúc rình, thấy được cả khi cọp lẫn trong bụi */
  private eyes(a: Actor): void {
    a.head ??= a.root.getObjectByName('head') ?? null;
    if (!a.head) return;
    const p = a.head.getWorldPosition(this.tmp), sn = Math.sin(a.yaw), cs = Math.cos(a.yaw);
    for (const s of [-0.17, 0.17]) this.glow.push(p.x + sn * 0.42 + cs * s, p.y + 0.14, p.z + cs * 0.42 - sn * s, SH.GLOW, 0.6, 0.6, 1, 0.72, 0.16, 1);
  }

  clear(): void {
    for (const a of this.ps.values()) this.free(a);
    for (const a of this.fs.values()) this.free(a);
    for (const a of this.dead) this.free(a);
    this.blank.clear(); this.orbit.end(); this.ps.clear(); this.fs.clear(); this.snapP.clear(); this.snapF.clear(); this.dead.length = 0; this.spawned.clear(); this.missed = null;
    for (const d of this.domes) d.visible = false;
    this.guide.visible = false; for (const s of this.icons) s.visible = false;
    this.blobs.begin(); this.blobs.end(); this.rings.begin(); this.rings.end(); this.glow.begin(); this.glow.end(); this.hecate.begin(); this.hecate.end();
  }
}
