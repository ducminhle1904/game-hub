// Phi hành gia: trộn clip, bước theo quãng đường thật (chân không trượt), xoay thân trên/dưới, IK tay, súng.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { clamp, damp } from '@hub/core/math.ts';
import { F, type SnapPlayer } from '../../../shared/types.ts';
import { solid } from './materials.ts';
import { seeThrough } from './bend.ts';

/**
 * Gộp mọi lưới của một model (kể cả phần cứng gắn theo node) vào một SkinnedMesh: một nhân vật một lệnh vẽ.
 * Lưới gốc ở lại làm xương nhưng chuyển sang lớp 31 nên không vẽ. Node tên `*Glow` nhận aGlow = 1.
 */
export function weld(model: THREE.Object3D, material: THREE.Material): THREE.SkinnedMesh {
  model.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  model.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
  const pos: number[] = [], nor: number[] = [], col: number[] = [], glow: number[] = [], ji: number[] = [], jw: number[] = [], idx: number[] = [];
  const bones: THREE.Bone[] = [], inverses: THREE.Matrix4[] = [];
  for (const m of meshes) {
    const g = m.geometry, A = g.attributes, base = pos.length / 3, first = bones.length, lit = /Glow/.test(m.name) || /Glow/.test(m.parent?.name ?? '') ? 1 : 0;
    const skinned = m instanceof THREE.SkinnedMesh;
    if (skinned) for (const [i, b] of m.skeleton.bones.entries()) { bones.push(b); inverses.push(m.skeleton.boneInverses[i].clone().multiply(m.bindMatrix)); }
    else { bones.push(m as unknown as THREE.Bone); inverses.push(new THREE.Matrix4()); }
    for (let i = 0; i < A.position.count; i++) {
      pos.push(A.position.getX(i), A.position.getY(i), A.position.getZ(i)); nor.push(A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i));
      // con ngươi đen trong lưới phát sáng vẫn là con ngươi, không ăn màu đèn
      const on = lit && !(A.color && A.color.getX(i) < 0.1) ? 1 : 0;
      if (on || !A.color) col.push(1, 1, 1); else col.push(A.color.getX(i), A.color.getY(i), A.color.getZ(i));
      glow.push(on);
      if (skinned) {
        const j = A.skinIndex, w = A.skinWeight;
        ji.push(first + j.getX(i), first + j.getY(i), first + j.getZ(i), first + j.getW(i)); jw.push(w.getX(i), w.getY(i), w.getZ(i), w.getW(i));
      } else { ji.push(first, 0, 0, 0); jw.push(1, 0, 0, 0); }
    }
    const I = g.index;
    for (let i = 0; i < (I ? I.count : A.position.count); i++) idx.push(base + (I ? I.getX(i) : i));
    m.layers.set(31); m.castShadow = false;
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aGlow', glow, 1], ['skinWeight', jw, 4]] as const) geo.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4));
  geo.setIndex(idx);
  const out = new THREE.SkinnedMesh(geo, material);
  out.name = 'welded'; out.frustumCulled = false; out.castShadow = out.receiveShadow = true;
  model.add(out);
  out.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
  return out;
}

/** Vật liệu chung có phần tự sáng theo aGlow; đổi màu đèn bằng `.glow`. */
export function glowing(color: number, gain = 1.6): { mat: THREE.MeshStandardMaterial; glow: THREE.Color } {
  const mat = solid({ roughness: 0.62 }), inner = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  const glow = new THREE.Color(color).multiplyScalar(gain), u = { value: glow };
  mat.onBeforeCompile = (s, r) => {
    inner.call(mat, s, r);
    s.uniforms.uGlow = u;
    s.vertexShader = `attribute float aGlow; varying float vGlow;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;')}`;
    s.fragmentShader = `uniform vec3 uGlow; varying float vGlow;\n${s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow * vGlow; diffuseColor.rgb *= 1. - .85 * vGlow;')}`;
  };
  mat.customProgramCacheKey = () => `${key}|glow`;
  return { mat, glow };
}

const CLIPS = ['Idle', 'Idle_Gun', 'Walk', 'Walk_Gun', 'Run', 'Run_Gun', 'Jump', 'Jump_Idle', 'Jump_Land', 'HitReact', 'Death', 'Duck', 'Wave', 'Punch'] as const;
type Clip = (typeof CLIPS)[number];
const TOSS = 0.45, FADE = 0.15, UP = new THREE.Vector3(0, 1, 0);
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** pháp tuyến đất quanh (x, z), giảm còn `k` phần; chưa biết địa hình thì thẳng đứng */
export function slope(h: ((x: number, z: number) => number) | null, x: number, z: number, k: number, out: THREE.Vector3): THREE.Vector3 {
  if (!h) return out.set(0, 1, 0);
  return out.set((h(x - 0.4, z) - h(x + 0.4, z)) * k, 0.8, (h(x, z - 0.4) - h(x, z + 0.4)) * k).normalize();
}

/** Bảng bước của một clip: quãng đã đi (m) theo pha, đo từ bàn chân đang trụ. Pha chạy theo quãng nên chân trụ đứng yên. */
export interface Gait { d: Float32Array; len: number; /** giây một vòng clip */ dur: number }
export function gait(scene: THREE.Object3D, clip: THREE.AnimationClip): Gait {
  const rig = clone(scene), mixer = new THREE.AnimationMixer(rig), feet = ['FootL', 'FootR'].map((n) => rig.getObjectByName(n)!);
  mixer.clipAction(clip).play();
  const N = 64, at = Array.from({ length: N + 1 }, (_, i) => {
    mixer.setTime(Math.min(clip.duration - 1e-4, (i / N) * clip.duration)); rig.updateMatrixWorld(true);
    return feet.map((f) => f.getWorldPosition(new THREE.Vector3()));
  });
  const step = Array.from({ length: N }, (_, i) => {
    const k = at[i][0].y + at[i + 1][0].y <= at[i][1].y + at[i + 1][1].y ? 0 : 1;
    return at[i][k].z - at[i + 1][k].z;
  });
  // lúc đổi chân hay đang bay thì lấy nhịp trung bình, không để pha đứng hình hay nhảy vọt
  const stance = step.filter((v) => v > 0).sort((a, b) => a - b), mid = stance[stance.length >> 1];
  const d = new Float32Array(N + 1);
  for (let i = 0; i < N; i++) d[i + 1] = d[i] + clamp(step[i] > 0 ? step[i] : mid, mid * 0.4, mid * 2);
  return { d, len: d[N], dur: clip.duration };
}
/** pha 0..1 ứng với quãng đường s */
function phaseOf(g: Gait, s: number): number {
  const x = ((s % g.len) + g.len) % g.len, N = g.d.length - 1;
  let lo = 0, hi = N;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (g.d[m] <= x) lo = m; else hi = m; }
  return (lo + (x - g.d[lo]) / (g.d[hi] - g.d[lo] || 1)) / N;
}

// ── IK hai xương ──
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), T = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3();
const Q = new THREE.Quaternion(), Qp = new THREE.Quaternion(), Qw = new THREE.Quaternion();
/** xoay xương bằng một phép xoay trong thế giới */
export function turn(bone: THREE.Object3D, world: THREE.Quaternion): void {
  bone.parent!.getWorldQuaternion(Qp);
  bone.quaternion.premultiply(Qw.copy(Qp).invert().multiply(world).multiply(Qp));
}
const turnAxis = (bone: THREE.Object3D, axis: THREE.Vector3, a: number) => turn(bone, Q.setFromAxisAngle(axis, a));
/** đưa đầu `end` tới `target`; pole: hướng khuỷu chĩa ra; w: độ ăn */
function ik(upper: THREE.Object3D, lower: THREE.Object3D, end: THREE.Object3D, target: THREE.Vector3, pole: THREE.Vector3, w: number): void {
  upper.updateWorldMatrix(true, false);
  A.setFromMatrixPosition(upper.matrixWorld); lower.getWorldPosition(B); end.getWorldPosition(C);
  const ab = A.distanceTo(B), bc = B.distanceTo(C);
  T.copy(end.getWorldPosition(C)).lerp(target, w);
  D.copy(T).sub(A);
  const d = clamp(D.length(), Math.abs(ab - bc) + 1e-3, ab + bc - 1e-3);
  D.normalize();
  P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  const cos = clamp((ab * ab + d * d - bc * bc) / (2 * ab * d), -1, 1);
  C.copy(A).addScaledVector(D, cos * ab).addScaledVector(P, Math.sqrt(1 - cos * cos) * ab);
  turn(upper, Q.setFromUnitVectors(B.sub(A).normalize(), C.sub(A).normalize()));
  upper.updateWorldMatrix(false, true);
  lower.getWorldPosition(B); end.getWorldPosition(C);
  turn(lower, Q.setFromUnitVectors(C.sub(B).normalize(), D.copy(T).sub(B).normalize()));
  lower.updateWorldMatrix(false, true);
}

/** Đầu nòng và trục súng trong hệ của xương bàn tay, đo ở dáng nghỉ. */
export interface Gun { muzzle: THREE.Vector3; aim: THREE.Quaternion }
export function measureGun(scene: THREE.Object3D): Gun {
  scene.updateMatrixWorld(true);
  const hand = scene.getObjectByName('Middle1R')!, gun = scene.getObjectByName('Pistol') as THREE.Mesh;
  // lưới súng thẳng trục của chính nó: nòng chĩa -Y, mặt trên là +Z
  gun.geometry.computeBoundingBox();
  const bb = gun.geometry.boundingBox!, tip = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, bb.min.z + (bb.max.z - bb.min.z) * 0.87);
  const f = new THREE.Vector3(0, -1, 0).transformDirection(gun.matrixWorld), u = new THREE.Vector3(0, 0, 1).transformDirection(gun.matrixWorld);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(u, f), u, f));
  const hq = hand.getWorldQuaternion(new THREE.Quaternion()).invert();
  return { muzzle: tip.applyMatrix4(gun.matrixWorld).applyMatrix4(hand.matrixWorld.clone().invert()), aim: hq.multiply(q) };
}

/** Cách cầm lõi: hai điểm tay nắm trong thế giới (null = tay rảnh), hướng mặt, độ ngả người. */
export interface Grip { left: THREE.Vector3; right: THREE.Vector3; yaw: number; duo: boolean }

const BONES = ['Abdomen', 'Torso', 'Head', 'UpperArmL', 'LowerArmL', 'UpperArmR', 'LowerArmR', 'Middle1R'] as const;

/** Một bộ xương đã dựng sẵn của một nhân vật. */
export class Rig {
  readonly root = new THREE.Group();
  readonly torso: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly act = new Map<Clip, THREE.AnimationAction>();
  private readonly bones: THREE.Object3D[];
  private readonly saved: THREE.Quaternion[];
  private readonly pistol: THREE.Object3D;
  private readonly left: THREE.Object3D;
  private readonly skin: THREE.MeshStandardMaterial;
  private readonly w = Object.fromEntries(CLIPS.map((c) => [c, 0])) as Record<Clip, number>;
  private readonly want = { ...this.w };
  private readonly gun: Gun;
  private readonly gaits: Record<'Walk' | 'Run', Gait>;

  constructor(scene: THREE.Object3D, clips: Map<string, THREE.AnimationClip>, gaits: Record<'Walk' | 'Run', Gait>, gun: Gun) {
    this.gaits = gaits; this.gun = gun;
    const model = clone(scene);
    this.skin = seeThrough(solid({ roughness: 0.65 }), true);
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = this.skin; o.frustumCulled = false;
      o.castShadow = o.receiveShadow = o instanceof THREE.SkinnedMesh;
    });
    this.root.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    for (const c of CLIPS) { const a = this.mixer.clipAction(clips.get(c)!); a.play(); a.setEffectiveWeight(0); this.act.set(c, a); }
    this.bones = BONES.map((n) => model.getObjectByName(n)!);
    this.saved = this.bones.map((b) => b.quaternion.clone());
    this.torso = this.bones[1]; this.left = model.getObjectByName('Middle1L')!; this.pistol = model.getObjectByName('Pistol')!;
  }
  set flash(k: number) { this.skin.emissive.setRGB(k * 0.9, k * 0.25, k * 0.2); }
  hand(out: THREE.Vector3): THREE.Vector3 { return out.setFromMatrixPosition(this.bones[7].matrixWorld); }
  muzzle(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.gun.muzzle).applyMatrix4(this.bones[7].matrixWorld); }

  reset(): void { for (const c of CLIPS) this.w[c] = 0; this.w.Idle = 1; }

  /** s: trạng thái đã tính của người này */
  pose(p: SnapPlayer, s: Motion, grip: Grip | null, height: ((x: number, z: number) => number) | null, dt: number): void {
    const speed = Math.hypot(p.vx, p.vz), down = !!(p.f & F.DOWN), air = !!(p.f & F.AIR), crate = !!(p.f & F.CRATE), work = !!(p.f & F.WORK) && !grip && !(p.f & F.HELP), dig = work && !!(p.f & F.DIG), bed = !!(p.f & F.BED);
    const busy = !!grip || crate || work || bed || s.toss > 0;
    const aim = !!(p.f & F.AIM) && !busy;
    const armed = !busy && !down && (aim || s.shot > 0), gunClip = armed ? '_Gun' : '';
    const want = this.want;
    for (const c of CLIPS) want[c] = 0;
    // cầm lõi thì bước ngắn (clip đi), không chạy
    const run = speed > (grip || crate ? 99 : s.running ? 3 : 3.6);
    s.running = run;
    const move = clamp((speed - 0.15) / 0.8, 0, 1), loco: Clip = `${run ? 'Run' : 'Walk'}${gunClip}` as Clip, stand: Clip = `Idle${gunClip}` as Clip;
    if (down || s.rise > 0) want.Death = 1;
    else if (bed) want.Idle = 1;
    else if (s.toss > 0) want.Punch = 1;
    else if (air) want[s.airT < 0.3 ? 'Jump' : 'Jump_Idle'] = 1;
    else if (s.land > 0 && speed < 1) want.Jump_Land = 1;
    else if (p.f & F.HELP) want.Duck = 1;
    else if (s.waving > 0 && speed < 0.3 && !grip) want.Wave = 1;
    else { want[loco] = move; want[stand] = 1 - move; }
    if (s.hit > 0 && !down) { const k = Math.min(1, s.hit / 0.2) * 0.6; for (const c of CLIPS) want[c] *= 1 - k; want.HitReact = k; }

    let sum = 0;
    const step = dt / FADE;
    for (const c of CLIPS) { this.w[c] += clamp(want[c] - this.w[c], -step, step); sum += this.w[c]; }
    const g = this.gaits[run ? 'Run' : 'Walk'], ph = phaseOf(g, s.dist);
    for (const c of CLIPS) {
      const a = this.act.get(c)!, len = a.getClip().duration;
      a.setEffectiveWeight(sum > 0 ? this.w[c] / sum : c === 'Idle' ? 1 : 0);
      if (this.w[c] <= 0) continue;
      if (c.startsWith('Walk') || c.startsWith('Run')) a.time = Math.min(len - 1e-4, (c.startsWith(run ? 'Run' : 'Walk') ? ph : phaseOf(this.gaits[c.startsWith('Run') ? 'Run' : 'Walk'], s.dist)) * len);
      else if (c === 'Wave') a.time = clamp(len - s.waving, 0, len - 1e-3);
      else if (c === 'Punch') a.time = Math.min(len - 1e-3, (1 - s.toss / TOSS) * len);
      else if (c === 'Death') a.time = Math.min(len - 1e-3, down ? s.downT : len * clamp(s.rise / RISE, 0, 1));
      else if (c === 'Jump') a.time = Math.min(len - 1e-3, s.airT);
      else if (c === 'Jump_Land') a.time = Math.min(len - 1e-3, LAND - s.land);
      else if (c === 'HitReact') a.time = Math.min(len - 1e-3, HIT - s.hit);
      else if (c === 'Duck') a.time = len * 0.8; // khung đang khom, tay chìa ra: cúi cứu bạn
      else a.time = s.t % len;
    }
    for (let i = 0; i < this.bones.length; i++) this.bones[i].quaternion.copy(this.saved[i]);
    this.mixer.update(0);
    for (let i = 0; i < this.bones.length; i++) this.saved[i].copy(this.bones[i].quaternion);

    const root = this.root;
    root.position.set(p.x, p.y, p.z);
    root.rotation.set(0, s.yaw + s.legs, s.lean, 'YXZ');
    // đứng trên dốc thì cả người nghiêng nhẹ theo
    s.up.lerp(slope(air ? null : height, p.x, p.z, 0.35, F3), damp(8, dt)).normalize();
    root.quaternion.premultiply(Q2.setFromUnitVectors(UP, s.up));
    if (bed) {
      // nằm ngửa tại chỗ: đầu quay về phía sau lưng lúc đứng
      root.position.set(p.x + Math.sin(s.yaw) * 0.85, p.y + 0.42, p.z + Math.cos(s.yaw) * 0.85);
      root.rotation.set(-Math.PI / 2, s.yaw, 0, 'YXZ');
    }
    root.updateMatrixWorld(true);
    const [abdomen, torso, head, ual, lal, uar, lar, hand] = this.bones;
    const right = F3.set(-Math.cos(s.yaw), 0, Math.sin(s.yaw)), fwd = F4.set(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    // nhịp làm việc: giơ chậm, bổ nhanh
    const swing = dig ? Math.sqrt(Math.abs(Math.sin(s.t * 4.2))) : 0;
    const pit = armed ? p.pit : 0, back = grip ? -0.16 : crate ? -0.08 : dig ? 0.3 - swing * 0.18 : work ? 0.2 : 0, kick = s.recoil;
    // thân trên theo hướng ngắm, thân dưới theo hướng đi
    for (const b of [abdomen, torso]) {
      turnAxis(b, UP, -s.legs / 2);
      turnAxis(b, right, pit * 0.3 + back / 2 + kick * 0.12);
      b.updateWorldMatrix(false, true);
    }
    turnAxis(head, right, pit * 0.35); head.updateWorldMatrix(false, true);
    s.arm += ((armed ? 1 : 0) - s.arm) * damp(14, dt);
    s.hold += ((grip || crate || work ? 1 : 0) - s.hold) * damp(10, dt);
    if (grip && s.hold > 0.01) {
      ik(ual, lal, this.left, grip.left, P0.copy(right).multiplyScalar(-1).setY(-0.6), s.hold);
      ik(uar, lar, hand, grip.right, P1.copy(right).setY(-0.6), s.hold);
    } else if ((crate || work) && s.hold > 0.01) {
      // ôm thùng: đỡ trước bụng; đào: giơ rồi bổ xuống; việc khác: hai tay đưa ra trước, so le
      const fiddle = work && !dig ? Math.sin(s.t * 7) * 0.07 : 0;
      const out = crate ? 0.4 : dig ? 0.34 + swing * 0.08 : 0.5, y = crate ? 0.92 : dig ? 0.72 + swing * 0.62 : 0.95, side = crate ? 0.24 : dig ? 0.1 : 0.17;
      ik(ual, lal, this.left, P0.set(p.x, p.y + y, p.z).addScaledVector(fwd, out + fiddle).addScaledVector(right, -side), D0.copy(right).multiplyScalar(-1).setY(-0.6), s.hold);
      ik(uar, lar, hand, P1.set(p.x, p.y + y, p.z).addScaledVector(fwd, out - fiddle).addScaledVector(right, side), D1.copy(right).setY(-0.6), s.hold);
    } else if (s.arm > 0.01) {
      uar.getWorldPosition(AIM).addScaledVector(fwd, Math.cos(pit) * (0.55 - kick * 0.16)).addScaledVector(right, -0.12);
      AIM.y += Math.sin(pit) * 0.55 - 0.08 + kick * 0.08;
      ik(uar, lar, hand, AIM, P1.copy(right).addScaledVector(UP, -0.8), s.arm);
      // xoay cả bàn tay để nòng chỉ đúng hướng ngắm
      const q = Q2.setFromEuler(E.set(-(pit + kick * 0.25), s.yaw, 0, 'YXZ')).multiply(Q3.copy(this.gun.aim).invert());
      hand.parent!.getWorldQuaternion(Qp);
      hand.quaternion.slerp(Qp.invert().multiply(q), s.arm);
      hand.updateWorldMatrix(false, true);
    }
    this.pistol.visible = armed;
  }
}
const D0 = new THREE.Vector3(), D1 = new THREE.Vector3();
const F3 = new THREE.Vector3(), F4 = new THREE.Vector3(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), AIM = new THREE.Vector3();
const Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), E = new THREE.Euler();

const RISE = 0.6, LAND = 0.22, HIT = 0.4;
/** Trạng thái chuyển động của một người, sống qua các khung. */
export class Motion {
  t = 0; yaw = 0; legs = 0; lean = 0; dist = 0; running = false;
  airT = 0; land = 0; hit = 0; shot = 0; recoil = 0; downT = 0; rise = 0; arm = 0; hold = 0;
  waving = 0; toss = 0; readonly up = new THREE.Vector3(0, 1, 0);
  private wasAir = false; private wasDown = false; private fresh = true;

  reset(): void { this.fresh = true; this.waving = this.toss = 0; this.up.set(0, 1, 0); this.dist = this.land = this.hit = this.shot = this.recoil = this.downT = this.rise = this.arm = this.hold = this.airT = this.legs = this.lean = 0; this.wasAir = this.wasDown = this.running = false; }
  hurt(): void { this.hit = HIT; }
  throw(): void { this.toss = TOSS; }
  fire(): void { this.shot = 1.4; this.recoil = 1; }

  step(p: SnapPlayer, grip: Grip | null, dt: number): void {
    const down = !!(p.f & F.DOWN), air = !!(p.f & F.AIR), speed = Math.hypot(p.vx, p.vz);
    this.t += dt;
    const face = grip ? grip.yaw : p.yaw;
    if (this.fresh) { this.yaw = face; this.wasDown = down; if (down) this.downT = 9; this.fresh = false; }
    const prev = this.yaw;
    this.yaw = wrap(this.yaw + wrap(face - this.yaw) * damp(18, dt));
    // đi ngang giữ chân xoay theo; đi lùi thì chạy ngược clip
    let legs = 0, dir = 1;
    if (speed > 0.3 && !down) {
      legs = wrap(Math.atan2(p.vx, p.vz) - this.yaw);
      if (Math.abs(legs) > 1.75) { legs = wrap(legs - Math.PI); dir = -1; }
    }
    this.legs += wrap(legs - this.legs) * damp(14, dt);
    this.dist += dir * speed * dt;
    this.lean += (clamp((wrap(this.yaw - prev) / Math.max(dt, 1e-3)) * speed * 0.006, -0.14, 0.14) - this.lean) * damp(8, dt);
    if (air) { this.airT += dt; this.land = 0; } else { if (this.wasAir) this.land = LAND; this.airT = 0; }
    if (down) { this.downT = this.wasDown ? this.downT + dt : 0; this.rise = 0; }
    else if (this.wasDown) this.rise = RISE;
    else this.rise = Math.max(0, this.rise - dt);
    this.wasAir = air; this.wasDown = down;
    this.waving = Math.max(0, this.waving - dt); this.toss = Math.max(0, this.toss - dt);
    this.land = Math.max(0, this.land - dt); this.hit = Math.max(0, this.hit - dt); this.shot = Math.max(0, this.shot - dt);
    this.recoil = Math.max(0, this.recoil - dt * 7);
  }
}

/** Robot Mít: không IK, chỉ trộn clip riêng của nó và đổi màu đèn mắt theo việc. */
export class Bot {
  readonly root = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly act: THREE.AnimationAction[];
  private readonly w = [1, 0, 0, 0, 0, 0];
  private readonly eye: THREE.Color;

  /** scene: model đã weld; clips theo tên Idle Walk Run Work Wave Sit */
  constructor(scene: THREE.Object3D, clips: readonly THREE.AnimationClip[]) {
    const model = clone(scene), skin = glowing(0x8fd3ff);
    this.eye = skin.glow;
    (model.getObjectByName('welded') as THREE.SkinnedMesh).material = seeThrough(skin.mat, true);
    this.root.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    this.act = ['Idle', 'Walk', 'Run', 'Work', 'Wave', 'Sit'].map((n) => { const a = this.mixer.clipAction(clips.find((c) => c.name === n)!); a.play(); a.setEffectiveWeight(0); return a; });
  }
  reset(): void { this.w.fill(0); this.w[0] = 1; }
  pose(p: SnapPlayer, s: Motion, dt: number): void {
    const speed = Math.hypot(p.vx, p.vz), down = !!(p.f & F.DOWN), work = !!(p.f & (F.WORK | F.HELP)) || s.toss > 0;
    const move = clamp((speed - 0.1) / 0.6, 0, 1), run = speed > 3.2;
    const want = down || p.f & F.BED ? 5 : work ? 3 : s.waving > 0 && speed < 0.3 ? 4 : -1;
    let sum = 0;
    for (let i = 0; i < 6; i++) {
      const to = want >= 0 ? +(i === want) : i === 0 ? 1 - move : i === (run ? 2 : 1) ? move : 0;
      this.w[i] += clamp(to - this.w[i], -dt / FADE, dt / FADE); sum += this.w[i];
    }
    for (let i = 0; i < 6; i++) {
      const a = this.act[i], len = a.getClip().duration;
      a.setEffectiveWeight(this.w[i] / (sum || 1));
      a.time = i === 1 || i === 2 ? ((((s.dist / (i === 1 ? 1.5 : 2.6)) % 1) + 1) % 1) * len : i === 5 ? len - 1e-3 : s.t % len;
    }
    this.mixer.update(0);
    this.eye.set(down ? 0xff4a3a : p.f & F.HELP ? 0x6fff8a : work ? 0xffc53d : 0x8fd3ff).multiplyScalar(down && Math.sin(s.t * 8) < 0 ? 0.4 : 1.6);
    this.root.position.set(p.x, p.y, p.z); this.root.rotation.set(0, s.yaw + s.legs, s.lean, 'YXZ');
    this.root.updateMatrixWorld(true);
  }
}
