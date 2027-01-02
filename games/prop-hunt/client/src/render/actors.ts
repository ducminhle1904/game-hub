// Người chơi: nhân vật có xương (tách lớp thân trên/dưới), lớp giả dạng, vũ khí, nhãn tên, tàng hình, lộ diện.
import * as THREE from 'three';
import { FOLLOW, tagDrift } from '@hub/core/render/motion.ts';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { F } from '../../../shared/types.ts';
import type { Team } from '../../../shared/types.ts';
import { HUNTER_SKINS, PROP_SKINS } from '../../../shared/config.ts';
import { isOccluder, sizeOf } from '../../../shared/catalog.ts';
import { loadChar, loadModels, modelMesh } from './assets.ts';
import { damp } from '@hub/core/math.ts';
import { vivid } from '@hub/core/render/env.ts';
import { VIVID } from './materials.ts';

export interface ActorState { id: number; team: Team; skin: number; name: string; x: number; y: number; z: number; yaw: number; d: string | null; f: number; w: number; hp: number; mhp: number; tint?: number }
export const TEAM_COLOR: Record<Team, number> = { prop: 0x2fe0bd, hunter: 0xff6a52, spec: 0xb8b2c8 };

const LOWER = /^(root|hips|upperleg|lowerleg|foot|toes)/, SKIP = /IK|control/;
const split = new Map<string, THREE.AnimationClip>();
function part(clip: THREE.AnimationClip, up: boolean, owner: string): THREE.AnimationClip {
  const k = `${owner}${clip.name}${up}`;
  let c = split.get(k);
  if (!c) split.set(k, (c = new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.filter((t) => !SKIP.test(t.name) && LOWER.test(t.name) !== up))));
  return c;
}
/** vũ khí (node trong file nhân vật gốc) theo chỉ số WEAPONS, cộng rìu */
const GUNS: { char: string; node: string; scale: number }[] = [
  { char: 'Rogue', node: '1H_Crossbow', scale: 1 }, { char: 'Rogue', node: '2H_Crossbow', scale: 0.95 }, { char: 'Rogue', node: '2H_Crossbow', scale: 1.25 }, { char: 'Mage', node: '2H_Staff', scale: 1 },
  { char: 'Barbarian', node: '2H_Axe', scale: 1 },
];
/** giây để cú nhún của đồ giả nổi lên và lắng hẳn; nổi chậm hơn để khung đầu không nhảy quá 5 cm */
const SWAY_IN = 0.2, SWAY_OUT = 0.12, HOLD = 0.02;
const revealMat = new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false, fog: false });
const allyMat = new THREE.MeshBasicMaterial({ color: 0x2fe0bd, transparent: true, opacity: 0.28, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false });

/** Cùng chất với đồ vật. Vật phát sáng (mắt xương, `Glow`) giữ nguyên. */
function soften(m: THREE.Material): void {
  const s = m as THREE.MeshStandardMaterial;
  if (s.name === 'Glow' || s.userData.soft) return;
  s.userData.soft = true; s.roughness = 0.55; vivid(s, VIVID.model);
}
const tinted = new Map<string, THREE.Material>();
/** Bản trong suốt của vật liệu, cho tàng hình. `transparent` đổi là đổi shader nên phải là vật liệu riêng, biên dịch sẵn. */
function ghost(base: THREE.Material): THREE.Material {
  const m = base.clone(); m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.transparent = true; m.depthWrite = false;
  return m;
}
/** Mờ cả nhóm mesh tới a; bóng đổ tắt khi quá mờ. a ≥ 0,99: trả y như cũ. */
function fade(meshes: THREE.Mesh[], a: number): void {
  for (const o of meshes) {
    const u = o.userData as { base?: THREE.Material; ghost?: THREE.Material; cast?: boolean };
    if (a >= 0.99) { if (u.base && o.material !== u.base) { o.material = u.base; o.castShadow = u.cast!; } continue; }
    if (!u.base) { u.base = o.material as THREE.Material; u.cast = o.castShadow; }
    o.material = u.ghost ??= ghost(u.base); o.material.opacity = a; o.castShadow = u.cast! && a > 0.6;
  }
}
const meshesOf = (o: THREE.Object3D): THREE.Mesh[] => { const l: THREE.Mesh[] = []; o.traverse((c) => { if (c instanceof THREE.Mesh) l.push(c); }); return l; };
const dropGhosts = (meshes: THREE.Mesh[]) => { for (const o of meshes) (o.userData.ghost as THREE.Material | undefined)?.dispose(); };
const warmed = new Map<string, THREE.Material>();
/** Mồi biến thể trong suốt cho đồ giả dạng lúc nạp cảnh; giữ vật liệu mồi mãi để chương trình shader không bị thả. */
export function ghostProps(ids: Iterable<string>): THREE.Group {
  const g = new THREE.Group();
  for (const id of ids) for (const o of meshesOf(modelMesh(id, isOccluder(id)))) {
    const base = o.material as THREE.Material;
    let m = warmed.get(base.uuid); if (!m) warmed.set(base.uuid, (m = ghost(base)));
    o.material = m; g.add(o);
  }
  return g;
}

/** Mesh đồ giả dạng/mồi nhử giống hệt đồ thật: cùng màu nhuộm, vật cao cũng khoét mờ. Vật liệu nhuộm tạo một lần rồi dùng lại. */
export function propMesh(id: string, tint?: number): THREE.Group {
  const g = modelMesh(id, isOccluder(id));
  if (tint !== undefined) g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const base = o.material as THREE.MeshStandardMaterial, key = base.uuid + tint;
    let m = tinted.get(key) as THREE.MeshStandardMaterial | undefined;
    if (!m) { m = base.clone(); m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; m.color.multiply(new THREE.Color(tint)); tinted.set(key, m); }
    o.material = m;
  });
  return g;
}

/** Tốc độ đất (m/s) mà Running_A khớp ở nhịp 1, đo ở ngón chân. */
const STRIDE = 4.45;
/** Running_Strafe_*: bước chéo STRAFE_ANGLE so với hướng nhìn, khớp ở STRAFE m/s khi nhịp 1. */
const STRAFE = 4.33, STRAFE_ANGLE = 1.045, TWIST_MAX = 0.7;
const UP = new THREE.Vector3(0, 1, 0), _axis = new THREE.Vector3(), _quat = new THREE.Quaternion();

class Layer {
  private cur: THREE.AnimationAction | null = null; name = '';
  private mixer: THREE.AnimationMixer; private get: (n: string) => THREE.AnimationClip | null;
  constructor(mixer: THREE.AnimationMixer, get: (n: string) => THREE.AnimationClip | null) { this.mixer = mixer; this.get = get; }
  play(n: string, fade = 0.14, rate = 1, once = false): void {
    if (n === this.name && !once) { if (this.cur) this.cur.timeScale = rate; return; }
    const clip = this.get(n); if (!clip) return;
    const a = this.mixer.clipAction(clip);
    a.reset(); a.timeScale = rate; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once;
    a.enabled = true; a.setEffectiveWeight(1); 
    if (this.cur && this.cur !== a) a.crossFadeFrom(this.cur, fade, false);
    a.play(); this.cur = a; this.name = n;
  }
}

function nameTag(text: string, color: number): THREE.Sprite {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = 512; c.height = 96; g.font = '700 46px "Baloo 2", "Be Vietnam Pro", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = 'rgba(42,31,61,.92)'; g.strokeText(text, 256, 50); g.fillStyle = '#' + new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.35).getHexString(); g.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false })); s.userData.drift = tagDrift(t); s.scale.set(4.4, 0.82, 1); s.renderOrder = 20;
  return s;
}

export class Actor {
  readonly root = new THREE.Group();
  private body = new THREE.Group();       // nhân vật
  private guise = new THREE.Group();      // đồ giả dạng
  private overlay: THREE.Group | null = null;
  private tag: THREE.Sprite | null = null; private tagKey = '';
  private ring: THREE.Mesh;
  private mixer: THREE.AnimationMixer | null = null;
  private low: Layer | null = null; private up: Layer | null = null;
  private guns: THREE.Object3D[] = [];
  private look = ''; private d: string | null | undefined = undefined; private tint: number | undefined;
  private action = 0; private actName = ''; private axeT = 0;
  private hop = 0; private sway = 0; private still = 0; private pop = 0; private cloaked = 0; private lastDead = false;
  private px = 0; private pz = 0; private sp = 0; private vx = 0; private vz = 0;
  private bodyMats: THREE.Material[] = [];
  /** đi ngang: hông chân xoay thêm cho khớp hướng bước, cột sống vặn ngược lại để đầu và súng giữ hướng */
  private twist = 0; private twistTo = 0; private spine: THREE.Object3D | null = null; private spineWas = new THREE.Quaternion();
  private bodyMeshes: THREE.Mesh[] = []; private guiseMeshes: THREE.Mesh[] = [];
  /** nhờ gfx mồi trước một dáng chưa hiện của nhân vật; main.ts gắn vào */
  static guest: (put: () => (() => void) | null) => void = () => {};
  s: ActorState;
  constructor(s: ActorState) {
    this.s = s; this.px = s.x; this.pz = s.z;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    this.ring.renderOrder = 3; this.ring.userData.drift = FOLLOW; // không thì người chạy là vòng kéo vệt
    this.root.add(this.body, this.guise, this.ring);
  }
  private async loadLook(key: string): Promise<void> {
    const s = this.s, list = s.team === 'hunter' ? HUNTER_SKINS : PROP_SKINS, name = list[s.skin % list.length];
    const [ch, ...src] = await Promise.all([loadChar(name), ...GUNS.map((g) => loadChar(g.char))]);
    if (this.look !== key || this.gone) return;
    const m = cloneSkinned(ch.scene), mats: THREE.Material[] = [], guns: THREE.Object3D[] = [];
    let hand = null as THREE.Object3D | null;
    m.traverse((o) => {
      if (/handslot.?r$/.test(o.name)) hand = o;
      if (o instanceof THREE.Mesh) {
        if (!(o instanceof THREE.SkinnedMesh) && !/Cape|Hat|Helmet|Hood|Cloak|Eyes|Jaw|Head|Skull/.test(o.name)) o.visible = false; // giấu đồ cầm tay mặc định
        o.material = (o.material as THREE.Material).clone(); delete o.material.userData.soft; soften(o.material); mats.push(o.material);
      }
    });
    if (hand && s.team === 'hunter') src.forEach((c, i) => {
      const g = c.scene.getObjectByName(GUNS[i].node)?.clone(); if (!g) return;
      g.scale.setScalar(GUNS[i].scale); g.visible = false; g.traverse((o) => { o.castShadow = true; if (o instanceof THREE.Mesh) soften(o.material as THREE.Material); }); hand!.add(g); guns[i] = g;
    });
    const meshes = meshesOf(m);
    this.dropLook();
    this.body.clear(); this.guns = guns; this.bodyMats = mats; this.bodyMeshes = meshes;
    this.spine = m.getObjectByName('spine') ?? null; if (this.spine) this.spineWas.copy(this.spine.quaternion);
    this.body.add(m);
    this.mixer = new THREE.AnimationMixer(m);
    const owner = name.startsWith('Skeleton') ? 's' : 'h';
    const get = (up: boolean) => (n: string) => { const c = ch.clips.get(n); return c ? part(c, up, owner) : null; };
    this.low = new Layer(this.mixer, get(false)); this.up = new Layer(this.mixer, get(true));
    // bản trong suốt mồi dần sau lưng, để bật tàng hình giữa trận không thiếu hình; đang tàng hình thì nó tự có rồi
    Actor.guest(() => {
      if (this.look !== key || this.gone || meshes.some((o) => o.material === o.userData.ghost)) return () => {};
      fade(meshes, 0.5); return () => fade(meshes, 1);
    });
  }
  /** Bỏ bộ da cũ: mỗi bản clone có Skeleton (boneTexture trên GPU) và vật liệu riêng; hình học, texture là của cache nên để yên. */
  private dropLook(): void {
    this.body.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
    dropGhosts(this.bodyMeshes);
    for (const m of this.bodyMats) m.dispose();
    this.mixer?.stopAllAction();
  }
  private gone = false;
  /** Phát động tác một lần ở thân trên (hoặc toàn thân). */
  act(name: string, dur: number, rate = 1, full = false): void {
    this.action = dur; this.actName = full ? name : ''; this.up?.play(name, 0.06, rate, true);
    if (full) this.low?.play(name, 0.08, rate, true);
  }
  shoot(w: number): void { this.act(w === 3 ? 'Spellcast_Shoot' : w === 0 ? '1H_Ranged_Shoot' : '2H_Ranged_Shoot', w === 0 ? 0.25 : 0.5, w === 0 ? 3 : 1.7); }
  swing(): void { this.axeT = 0.6; this.act('2H_Melee_Attack_Chop', 0.6, 2.6); }
  morphPop(): void { this.pop = 1; }
  private overlayFor(mat: THREE.Material | null): void {
    if (this.overlay) { this.overlay.removeFromParent(); this.overlay = null; }
    if (!mat || !this.d) return;
    const g = modelMesh(this.d); g.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = mat; o.castShadow = o.receiveShadow = false; o.renderOrder = 10; } });
    this.overlay = g; this.guise.add(g);
  }
  private setGuise(d: string | null, tint?: number): void {
    this.applyAlpha(1); // trả vật liệu gốc trước khi bỏ mesh cũ
    dropGhosts(this.guiseMeshes); this.d = d; this.tint = tint; this.guise.clear(); this.overlay = null; this.overKey = ''; this.guiseMeshes = [];
    if (!d) return;
    const g = propMesh(d, tint); this.guiseMeshes = meshesOf(g); this.guise.add(g);
  }
  private overKey = '';

  update(dt: number, now: number, me: Team, isMe: boolean, showNames: boolean): void {
    const s = this.s, dead = !!(s.f & F.DEAD), key = `${s.team}${s.skin}`;
    if (s.team !== 'spec' && key !== this.look) { this.look = key; void this.loadLook(key); }
    if (s.d !== this.d || (s.d && s.tint !== this.tint)) {
      if (s.d) void loadModels([s.d]).then(() => { if (this.s.d === s.d && (this.d !== s.d || this.tint !== s.tint)) this.setGuise(s.d, s.tint); });
      else this.setGuise(null);
    }
    this.root.visible = !(s.f & F.GHOST) && s.team !== 'spec' && !(dead && s.d);
    if (!this.root.visible) { this.px = s.x; this.pz = s.z; return; }
    const ivx = (s.x - this.px) / Math.max(dt, 1e-3), ivz = (s.z - this.pz) / Math.max(dt, 1e-3);
    this.px = s.x; this.pz = s.z;
    const k = damp(16, dt), was = this.sp, raw = Math.hypot(ivx, ivz);
    if (raw < 40) { this.vx += (ivx - this.vx) * k; this.vz += (ivz - this.vz) * k; }
    this.sp = Math.hypot(this.vx, this.vz);
    this.root.position.set(s.x, s.y, s.z);

    // Giả dạng: đứng yên thì khít y hệt đồ thật, di chuyển thì nhún nhảy
    const hidden = !!this.d;
    this.body.visible = !hidden; this.guise.visible = hidden;
    if (hidden) {
      // hình đứng quá HOLD mới lắng: máy 144 Hz có khung người chưa nhúc nhích
      if (s.f & F.GROUND && raw > 0.6) {
        // tích phân đúng của tốc độ đã làm mềm, để 30 và 144 khung/giây cùng pha
        const gap = this.still < HOLD ? this.still : 0;
        this.hop += (dt + gap) * 6 + 1.1 * (raw * (dt + gap) + (was - this.sp) / 16);
        this.sway = Math.min(1, this.sway + dt / SWAY_IN); this.still = 0;
      } else {
        this.still = s.f & F.GROUND ? this.still + dt : HOLD + dt;
        // dừng thì giữ pha, biên độ xuống đều về đúng 0 để khít đồ thật
        this.sway = Math.max(0, this.sway - Math.max(0, Math.min(dt, this.still - HOLD)) / SWAY_OUT);
        if (!this.sway) this.hop = 0;
      }
      const w = this.sway, low = Math.min(1, 1.2 / Math.max(...sizeOf(this.d!)));
      this.guise.rotation.set(w * Math.sin(this.hop) * 0.10 * low, s.yaw, w * Math.cos(this.hop) * 0.12 * low, 'YXZ');
      this.guise.position.y = w * Math.abs(Math.sin(this.hop)) * 0.28 * low;
    } else this.body.rotation.y = s.yaw;
    this.pop = Math.max(0, this.pop - dt * 3.2);
    const p = this.pop, sq = p > 0 ? 1 + Math.sin((1 - p) * Math.PI * 3) * 0.32 * p : 1;
    this.guise.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); this.body.scale.copy(this.guise.scale);

    // Tàng hình
    const cl = s.f & F.CLOAK ? 1 : 0; this.cloaked += (cl - this.cloaked) * Math.min(1, dt * 8);
    const ally = me === s.team || me === 'spec';
    const vis = this.cloaked < 0.02 ? 1 : 1 - this.cloaked * (ally ? 0.62 : 0.93);
    this.applyAlpha(vis);

    // Lộ diện / nhìn xuyên đồng đội
    const ok = s.f & F.REVEAL ? 'r' : ally && !isMe && hidden ? 'a' : '';
    if (ok !== this.overKey) { this.overKey = ok; this.overlayFor(ok === 'r' ? revealMat : ok === 'a' ? allyMat : null); }
    revealMat.opacity = 0.38 + 0.2 * Math.sin(now * 12);

    // Vòng chân: mình và đồng đội
    const rr = this.d ? Math.max(sizeOf(this.d)[0], sizeOf(this.d)[2]) * 0.62 + 0.12 : 0.72;
    this.ring.visible = !dead && (isMe || ally); this.ring.scale.setScalar(rr * (1 + (isMe ? Math.sin(now * 4) * 0.03 : 0))); this.ring.position.y = 0.09;
    const rm = this.ring.material as THREE.MeshBasicMaterial; rm.color.set(isMe ? 0xffffff : TEAM_COLOR[s.team]); rm.opacity = isMe ? 0.75 : 0.45;

    const tk = !isMe && (ally || showNames) && !dead ? s.name + s.team : '';
    if (tk !== this.tagKey) { this.tagKey = tk; this.dropTag(); if (tk) this.root.add((this.tag = nameTag(s.name, TEAM_COLOR[s.team]))); }
    if (this.tag) this.tag.position.y = (this.d ? sizeOf(this.d)[1] : 2.3) + 0.65;

    if (!hidden) this.animate(dt, s, dead);
  }
  private applyAlpha(a: number): void { fade(this.bodyMeshes, a); fade(this.guiseMeshes, a); }
  private animate(dt: number, s: ActorState, dead: boolean): void {
    if (!this.mixer || !this.low || !this.up) return;
    const hunter = s.team === 'hunter', { low, up } = this;
    this.action = Math.max(0, this.action - dt); this.axeT = Math.max(0, this.axeT - dt);
    this.guns.forEach((g, i) => { g.visible = this.axeT > 0 ? i === 4 : i === s.w; });
    if (dead) { if (!this.lastDead) { low.play('Death_A', 0.08, 1.2, true); up.play('Death_A', 0.08, 1.2, true); } }
    else {
      const c = Math.cos(s.yaw), n = Math.sin(s.yaw), fwd = this.vx * n + this.vz * c, side = this.vx * c - this.vz * n;
      let base = hunter ? 'Idle' : 'Unarmed_Idle', rate = 1, turn = 0;
      if (s.f & F.STUN) base = 'Hit_B';
      else if (!(s.f & F.GROUND)) base = 'Jump_Idle';
      else if (s.f & F.DASH) base = 'Dodge_Forward';
      else if (this.sp > 0.7) {
        const strafe = Math.abs(side) > Math.abs(fwd) * 1.2;
        base = strafe ? (side > 0 ? 'Running_Strafe_Left' : 'Running_Strafe_Right') : 'Running_A';
        // nhịp theo sải chân thật của clip; đi lùi là chạy tua ngược
        rate = this.sp / (strafe ? STRAFE : STRIDE);
        if (!strafe && fwd < -0.5) rate = -rate;
        if (strafe) turn = THREE.MathUtils.clamp(Math.atan2(side, fwd) - Math.sign(side) * STRAFE_ANGLE, -TWIST_MAX, TWIST_MAX);
      }
      this.twistTo = turn;
      const full = this.action > 0 && !!this.actName && this.sp < 0.7;
      if (this.action > 0 && this.actName && this.sp >= 0.7) this.action = 0;
      if (!full) low.play(base, 0.13, rate);
      if (this.action <= 0) {
        if (hunter && s.f & F.RELOAD) up.play(s.w === 0 ? '1H_Ranged_Reload' : '2H_Ranged_Reload', 0.12, 1);
        else if (hunter && !(s.f & F.STUN)) up.play(s.w === 0 ? '1H_Ranged_Aiming' : s.w === 3 ? base : '2H_Ranged_Aiming', 0.15, s.w === 3 ? rate : 1);
        else up.play(base, 0.13, rate);
      }
    }
    this.lastDead = dead;
    // mixer chỉ ghi xương khi giá trị clip đổi, nên trả cột sống về trước rồi mới vặn lại
    this.spine?.quaternion.copy(this.spineWas);
    this.mixer.update(dt);
    this.twist += ((dead ? 0 : this.twistTo) - this.twist) * damp(10, dt);
    this.body.rotation.y = s.yaw + this.twist;
    const spine = this.spine; if (!spine) return;
    this.spineWas.copy(spine.quaternion);
    spine.parent!.getWorldQuaternion(_quat).invert();
    spine.quaternion.premultiply(_quat.setFromAxisAngle(_axis.copy(UP).applyQuaternion(_quat), -this.twist));
  }
  private dropTag(): void { if (this.tag) { this.tag.material.map?.dispose(); this.tag.material.dispose(); this.tag.removeFromParent(); this.tag = null; } }
  dispose(): void { this.gone = true; this.dropTag(); this.applyAlpha(1); dropGhosts(this.guiseMeshes); this.dropLook(); this.ring.geometry.dispose(); (this.ring.material as THREE.Material).dispose(); this.root.removeFromParent(); }
}
