// Một người chơi khác: thân KayKit gộp một mesh, hai tay kéo về đúng chỗ cầm cần (IK), cần cong, tên.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadChar, type CharAsset } from '@hub/core/assets/character.ts';
import { damp } from '@hub/core/math.ts';
import { vivid } from '@hub/core/render/env.ts';
import { SKINS } from '../../shared/coop.ts';
import type { Assets, RodId } from '../contracts.ts';
import { FishLine } from '../rig/line.ts';
import { bone, merge, paint } from '../rig/geo.ts';
import { walkY } from '../rig/player.ts';
import type { Mate } from './contracts.ts';

const HEIGHT = 1.75, ROD_LEN = 2.1, BUTT = 0.22;
const GRIPS: Record<RodId, number> = { bamboo: 0xd9b77c, willow: 0x8fae5a, carbon: 0x45b0c4, captain: 0xe8b64c, abyss: 0x7a5cd0 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ── bộ nhớ dùng chung: mỗi bộ da gộp một lần, clear() không dispose ──
interface Skin { scene: THREE.Object3D; clips: CharAsset['clips']; scale: number }
const skins: Skin[] = [];

/** gộp thân, đầu, chân tay, mũ, áo choàng vào một SkinnedMesh; đồ cầm tay bỏ hẳn */
function buildSkin(a: CharAsset): Skin {
  const scene = cloneSkinned(a.scene);
  scene.updateMatrixWorld(true);
  const skinned: THREE.SkinnedMesh[] = [], rigid: THREE.Mesh[] = [], drop: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) skinned.push(o);
    else if (o instanceof THREE.Mesh) (/^(head|chest)$/.test(o.parent!.name) ? rigid : drop).push(o);
  });
  const first = skinned[0], sk = first.skeleton, inv0 = sk.boneInverses[0].clone().multiply(first.bindMatrix).invert();
  let top = 0;
  const v = V();
  const bake = (src: THREE.BufferGeometry, M: THREE.Matrix4, index: (i: number, j: number) => number, weight: (i: number, j: number) => number) => {
    const g = new THREE.BufferGeometry(), n = src.getAttribute('position').count;
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
      const at = src.getAttribute(name), arr = new Float32Array(n * size);
      for (let i = 0; i < n; i++) for (let j = 0; j < size; j++) arr[i * size + j] = at.getComponent(i, j);
      g.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    g.getAttribute('position').applyMatrix4(M);
    (g.getAttribute('normal') as THREE.BufferAttribute).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(M));
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { si[i * 4 + j] = index(i, j); sw[i * 4 + j] = weight(i, j); }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(src.index);
    return g;
  };
  const geos = skinned.map((m) => {
    for (let i = 0; i < m.geometry.getAttribute('position').count; i += 3) top = Math.max(top, m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).y);
    const M = inv0.clone().multiply(m.skeleton.boneInverses[0]).multiply(m.bindMatrix);
    const si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight');
    return bake(m.geometry, M, (i, j) => sk.bones.indexOf(m.skeleton.bones[si.getComponent(i, j)]), (i, j) => sw.getComponent(i, j));
  });
  for (const m of rigid) {
    const b = sk.bones.indexOf(m.parent as THREE.Bone);
    const M = first.bindMatrix.clone().invert().multiply(sk.boneInverses[b].clone().invert()).multiply(m.parent!.matrixWorld.clone().invert()).multiply(m.matrixWorld);
    geos.push(bake(m.geometry, M, () => b, (_, j) => (j ? 0 : 1)));
  }
  const body = new THREE.SkinnedMesh(mergeGeometries(geos)!, first.material);
  body.name = 'body'; body.receiveShadow = true; body.frustumCulled = false; // không đổ bóng: đắt tam giác, đã có vòng màu dưới chân
  body.position.copy(first.position); body.quaternion.copy(first.quaternion); body.scale.copy(first.scale);
  first.parent!.add(body); body.bind(sk, first.bindMatrix);
  for (const o of [...skinned, ...rigid, ...drop]) o.removeFromParent();
  return { scene, clips: a.clips, scale: HEIGHT / top };
}

export async function loadSkins(): Promise<void> {
  const assets = await Promise.all(SKINS.map(loadChar));
  if (!skins.length) skins.push(...assets.map(buildSkin));
}

/** cần thẳng dọc +Y, chuôi tại gốc. Model cần trong pack cong lệch (rig phải nắn theo bảng riêng), nên người khác dùng bản dựng gọn: thân và chuôi đổi màu theo loại */
const BLANK: Record<RodId, number> = { bamboo: 0xb8904f, willow: 0x6e7f3c, carbon: 0x2c3a4a, captain: 0x7a3b22, abyss: 0x2e2150 };
const rodCache = new Map<RodId, THREE.BufferGeometry>();
function rodGeometry(id: RodId): THREE.BufferGeometry {
  let g = rodCache.get(id);
  if (g) return g;
  const parts = [
    paint(new THREE.CylinderGeometry(0.009, 0.024, ROD_LEN, 8, 10, true).translate(0, ROD_LEN / 2, 0), BLANK[id]),
    paint(new THREE.CylinderGeometry(0.032, 0.035, 0.42, 12).translate(0, 0.21, 0), GRIPS[id]),
    paint(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 14).rotateZ(Math.PI / 2).translate(0, 0.46, 0.06), 0xc9ced6),
  ];
  rodCache.set(id, (g = merge(parts)));
  return g;
}

let netGeo: THREE.BufferGeometry | null = null;
/** vợt: cán dọc +Y, vành ở ngọn */
function netGeometry(): THREE.BufferGeometry {
  return (netGeo ??= merge([
    bone(V(0, 0, 0), V(0, 1.25, 0), 0.028, 0x8a5a36, 2, 8),
    paint(new THREE.TorusGeometry(0.26, 0.028, 8, 20).translate(0, 1.55, 0), 0xffe08a),
    paint(new THREE.ConeGeometry(0.25, 0.3, 14, 2, true).rotateX(-Math.PI / 2).translate(0, 1.55, -0.17), 0xe8f4f0),
  ]));
}

let shovelGeo: THREE.BufferGeometry | null = null;
/** xẻng: cán dọc +Y, lưỡi bo ở ngọn */
function shovelGeometry(): THREE.BufferGeometry {
  return (shovelGeo ??= merge([
    bone(V(0, 0, 0), V(0, 0.8, 0), 0.028, 0x8a5a36, 2, 8),
    bone(V(-0.08, 0, 0), V(0.08, 0, 0), 0.026, 0x8a5a36, 2, 8),
    paint(new THREE.SphereGeometry(0.16, 12, 8).scale(0.85, 1.15, 0.28).translate(0, 0.96, 0), 0xaab6c4),
  ]));
}

function nameTag(text: string, color: number): THREE.Sprite {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = 384; c.height = 80; g.font = '700 42px "Baloo 2", "Be Vietnam Pro", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 11; g.lineJoin = 'round'; g.strokeStyle = 'rgba(42,31,61,.95)'; g.strokeText(text, 192, 42, 368);
  g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillText(text, 192, 42, 368);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  // cỡ cố định trên màn hình để đọc được cả khi đứng xa
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, sizeAttenuation: false, toneMapped: false }));
  s.scale.set(0.28, 0.058, 1); s.center.set(0.5, 0); s.renderOrder = 20;
  return s;
}

// ── IK hai đốt: xoay khuỷu cho đủ tầm rồi xoay vai cho bàn tay trúng đích ──
const S = V(), E = V(), H = V(), a1 = V(), a2 = V(), axis = V();
const qw = new THREE.Quaternion(), qp = new THREE.Quaternion(), qd = new THREE.Quaternion();
/** xoay xương một góc tính trong hệ thế giới */
function turn(b: THREE.Object3D, delta: THREE.Quaternion): void {
  b.parent!.getWorldQuaternion(qp);
  qw.copy(qp).invert().multiply(delta).multiply(qp);
  b.quaternion.premultiply(qw);
  b.updateMatrixWorld(true);
}
interface Arm { up: THREE.Object3D; low: THREE.Object3D; hand: THREE.Object3D }
function reach(arm: Arm, target: THREE.Vector3): void {
  arm.up.getWorldPosition(S); arm.low.getWorldPosition(E); arm.hand.getWorldPosition(H);
  const l1 = S.distanceTo(E), l2 = E.distanceTo(H), d = THREE.MathUtils.clamp(S.distanceTo(target), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  a1.copy(S).sub(E).normalize(); a2.copy(H).sub(E).normalize();
  const now = Math.acos(THREE.MathUtils.clamp(a1.dot(a2), -1, 1)), want = Math.acos(THREE.MathUtils.clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  axis.crossVectors(a1, a2);
  if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
  turn(arm.low, qd.setFromAxisAngle(axis.normalize(), want - now));
  arm.hand.getWorldPosition(H);
  turn(arm.up, qd.setFromUnitVectors(a1.copy(H).sub(S).normalize(), a2.copy(target).sub(S).normalize()));
}

const gR = V(), gL = V(), dir = V(), chest = V(), Y = V(0, 1, 0);

export class MateRig {
  readonly root = new THREE.Group();
  /** đầu cần trong thế giới */ readonly tip = V();
  readonly line = new FishLine();
  /** còn được thấy ở khung này */ seen = 0;
  private model: THREE.Object3D; private mixer: THREE.AnimationMixer; private actions = new Map<string, THREE.AnimationAction>(); private cur = '';
  private bones: THREE.Object3D[] = []; private rest: THREE.Quaternion[] = [];
  private arms: Arm[];
  private mat: THREE.MeshStandardMaterial; private rodMat: THREE.MeshStandardMaterial;
  private rod: THREE.Mesh; private rodId: RodId | null = null; private net: THREE.Mesh; private shovel: THREE.Mesh; private tag: THREE.Sprite | null = null;
  private lean = 0; private pace = 0; private bend = -1; /** lực uốn cần khi giữ dây trùm, thùng; -1 = không giữ */ private load = -1; private tagColor = -1; private away = false; private emoteN = 0; private emoteT = 0; private scoopT = 0; private tagName = '';
  private skin: Skin;

  constructor(assets: Assets, readonly skinNo: number) {
    const skin = (this.skin = skins[skinNo % skins.length]);
    this.model = cloneSkinned(skin.scene);
    this.model.scale.multiplyScalar(skin.scale);
    this.mat = null!;
    const find: Record<string, THREE.Object3D> = {};
    this.model.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) { o.material = this.mat = vivid((o.material as THREE.MeshStandardMaterial).clone()); this.mat.roughness = 0.55; }
      if ((o as THREE.Bone).isBone) { this.bones.push(o); this.rest.push(o.quaternion.clone()); find[o.name.replace(/[._]/g, '')] = o; }
    });
    this.arms = ['r', 'l'].map((s) => ({ up: find[`upperarm${s}`], low: find[`lowerarm${s}`], hand: find[`handslot${s}`] }));
    this.mixer = new THREE.AnimationMixer(this.model);
    this.rodMat = vivid(assets.solid.clone());
    this.rod = new THREE.Mesh(new THREE.BufferGeometry(), this.rodMat); this.rod.castShadow = false; this.rod.frustumCulled = false;
    this.net = new THREE.Mesh(netGeometry(), this.rodMat); this.net.visible = false;
    this.shovel = new THREE.Mesh(shovelGeometry(), this.rodMat); this.shovel.visible = false;
    this.root.add(this.model, this.rod, this.net, this.shovel);
  }

  emote(n: number): void { this.emoteN = n; this.emoteT = 2.6; }
  scoop(): void { this.scoopT = 1; }

  private play(name: string, rate: number): void {
    let a = this.actions.get(name);
    if (!a) {
      const clip = this.skin.clips.get(name);
      if (!clip) return;
      this.actions.set(name, (a = this.mixer.clipAction(clip)));
    }
    a.timeScale = rate;
    if (name === this.cur) return;
    const prev = this.actions.get(this.cur);
    a.reset().play();
    if (prev) a.crossFadeFrom(prev, 0.18, false);
    this.cur = name;
  }

  private setRod(id: RodId): void {
    if (id === this.rodId) return;
    this.rodId = id; this.bend = -1;
    this.rod.geometry.dispose(); this.rod.geometry = rodGeometry(id).clone();
  }
  /** cong phần ngọn về phía +Z cục bộ của cần (đã xoay úp xuống) */
  private bendRod(k: number): void {
    if (Math.abs(k - this.bend) < 0.01) return;
    const src = rodGeometry(this.rodId!).getAttribute('position'), p = this.rod.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const y = src.getY(i), u = y / ROD_LEN; p.setXYZ(i, src.getX(i), y - k * u ** 4 * 0.25, src.getZ(i) + k * u ** 3 * 0.75); }
    p.needsUpdate = true; this.bend = k;
  }

  /** s.root đã được đặt vị trí và hướng; sit = đang ngồi thuyền; tension = lực căng dây vào trùm hay thùng, không tìm thấy dây thì bỏ trống */
  update(dt: number, t: number, m: Mate, color: number, sit: boolean, tension?: number): void {
    const k = m.k, hauling = k === 'fight' || k === 'help' || k === 'giant', renamed = m.name !== this.tagName || color !== this.tagColor;
    if (renamed) { this.tagName = m.name; this.tagColor = color; this.dropTag(); this.root.add((this.tag = nameTag(m.name, color))); }
    this.tag!.position.y = sit ? 1.45 : 2.05;
    if (m.away !== this.away) {
      this.away = m.away;
      for (const mat of [this.mat, this.rodMat]) { mat.transparent = m.away; mat.opacity = m.away ? 0.35 : 1; mat.needsUpdate = true; }
    }
    this.tag!.material.opacity = m.away ? 0.5 : 1;

    this.emoteT = Math.max(0, this.emoteT - dt); this.scoopT = Math.max(0, this.scoopT - dt / 0.9);
    const moving = !sit && m.v > 0.4, emote = this.emoteT > 0 && !moving && !hauling ? this.emoteN : -1;
    // chạy xuống dốc thì chân trễ trên mặt đất theo tốc độ, dừng rồi còn trễ thêm một lúc: không tính là nhảy
    this.pace = Math.max(m.v, this.pace * Math.exp(-2.5 * dt));
    if (sit) this.play('Sit_Floor_Idle', 1);
    else if (m.y - walkY(m.x, m.z) > 0.12 + this.pace * 0.05) this.play('Jump_Idle', 1);
    else if (emote === 1) this.play('Cheer', 1);
    else if (moving) this.play(m.v > 4 ? 'Running_A' : 'Walking_A', m.v > 4 ? m.v / 5 : m.v / 2.4);
    else this.play('Idle', 1);
    // trả xương về tư thế của clip trước khi mixer chạy, kẻo IK khung trước cộng dồn
    for (let i = 0; i < this.bones.length; i++) this.bones[i].quaternion.copy(this.rest[i]);
    this.mixer.update(dt);
    for (let i = 0; i < this.bones.length; i++) this.rest[i].copy(this.bones[i].quaternion);

    const pull = m.f ? m.f.tension : k === 'giant' ? 0.75 : 0.5;
    // server gửi lực căng theo nhịp: làm mượt cho cần khỏi giật
    const load = tension ?? pull;
    this.load = k !== 'giant' ? -1 : this.load < 0 ? load : this.load + (load - this.load) * damp(10, dt);
    const dig = k === 'dig' && !sit, stroke = Math.sin(t * 5.5); // một nhát xúc chừng 1,1 giây
    this.lean += ((dig ? 0.45 + stroke * 0.18 : hauling && !sit ? -0.16 - pull * 0.16 : 0) - this.lean) * damp(8, dt);
    const dance = emote === 3 ? t * 8 : 0;
    this.model.rotation.set(this.lean, emote === 3 ? Math.sin(dance / 2) * 0.7 : 0, emote === 3 ? Math.sin(dance) * 0.14 : 0);
    this.model.position.y = emote === 3 ? Math.abs(Math.sin(dance)) * 0.14 : 0;
    this.root.updateMatrixWorld(true);

    // điểm giữa hai vai trong hệ của người: mọi chỗ cầm tính từ đây nên không quá tầm tay
    this.arms[0].up.getWorldPosition(chest); this.arms[1].up.getWorldPosition(E); chest.add(E).multiplyScalar(0.5); this.root.worldToLocal(chest);

    const holds = !sit && k !== 'help' && k !== 'busy' && !dig && emote < 0 && this.scoopT === 0;
    this.rod.visible = holds; this.net.visible = this.scoopT > 0;
    let right = false, left = false;
    if (this.scoopT > 0) {
      // vung vợt: giơ cao sau đầu rồi úp mạnh xuống phía trước
      const u = 1 - this.scoopT, a = u < 0.35 ? -0.7 * (u / 0.35) : -0.7 + Math.min(1, (u - 0.35) / 0.3) * 2.8;
      dir.set(0, Math.cos(a), Math.sin(a));
      gR.set(chest.x - 0.06, chest.y - 0.12 + Math.cos(a) * 0.12, chest.z + 0.3);
      this.net.position.copy(gR).addScaledVector(dir, -0.25); this.net.quaternion.setFromUnitVectors(Y, dir);
      gL.copy(gR).addScaledVector(dir, -0.18); gL.x += 0.08; right = left = true;
    } else if (holds) {
      this.setRod(m.rod);
      let pitch: number; // góc ngẩng của cần
      if (k === 'walk') { pitch = 2.0; gR.set(chest.x - 0.24, chest.y - 0.2, chest.z + 0.2); right = true; }
      else {
        if (k === 'charge') { pitch = 2.25; gR.set(chest.x - 0.08, chest.y + 0.06, chest.z + 0.22); }
        else if (hauling) { pitch = 1.05 + Math.sin(t * 9) * 0.03 * pull; gR.set(chest.x - 0.03, chest.y - 0.1, chest.z + 0.34); }
        else { pitch = 0.55; gR.set(chest.x - 0.03, chest.y - 0.2, chest.z + 0.34); }
        right = left = true;
      }
      dir.set(0, Math.sin(pitch), Math.cos(pitch));
      this.rod.position.copy(gR).addScaledVector(dir, -BUTT - 0.08);
      // +Z của cần quay xuống dưới để ngọn cong về phía dây kéo
      this.rod.rotation.set(Math.PI / 2 - pitch, 0, 0);
      const bend = hauling ? 0.25 + (this.load < 0 ? pull : this.load) * 0.6 : k === 'wait' ? 0.08 : 0;
      this.bendRod(bend);
      gL.copy(gR).addScaledVector(dir, -0.2); gL.x += 0.1;
      this.tip.set(0, ROD_LEN - bend * 0.25, bend * 0.75).applyQuaternion(this.rod.quaternion).add(this.rod.position);
      this.root.localToWorld(this.tip);
    }
    this.shovel.visible = dig && this.scoopT === 0;
    if (this.shovel.visible) { // cắm xuống trước mặt rồi hất lên
      const up = Math.max(0, -stroke);
      dir.set(0, -0.8 + up * 0.9, 0.6).normalize();
      gR.set(chest.x - 0.08, chest.y - 0.22 + up * 0.18, chest.z + 0.24 + Math.max(0, stroke) * 0.1);
      this.shovel.position.copy(gR).addScaledVector(dir, -0.2); this.shovel.quaternion.setFromUnitVectors(Y, dir);
      gL.copy(gR).addScaledVector(dir, 0.3); gL.x += 0.08; right = left = true;
    }
    if (k === 'help' && !sit) { // ôm ghì thắt lưng người phía trước
      gR.set(chest.x - 0.16, chest.y - 0.2 + Math.sin(t * 7) * 0.02, chest.z + 0.5); gL.copy(gR); gL.x += 0.32; right = left = true;
    }
    if (emote === 0) { gR.set(chest.x - 0.55 + Math.sin(t * 11) * 0.18, chest.y + 0.45, chest.z + 0.08); right = true; }
    else if (emote === 2) { const c = Math.sin(t * 9); gR.set(chest.x - 0.22, chest.y + 0.08 + c * 0.14, chest.z + 0.34 + c * 0.18); right = true; }
    else if (emote === 3) { const c = Math.sin(t * 8) * 0.3; gR.set(chest.x - 0.45, chest.y + 0.1 + c, chest.z + 0.1); gL.set(chest.x + 0.45, chest.y + 0.1 - c, chest.z + 0.1); right = left = true; }
    if (right) reach(this.arms[0], this.root.localToWorld(gR));
    if (left) reach(this.arms[1], this.root.localToWorld(gL));
  }

  private dropTag(): void { if (this.tag) { this.tag.material.map!.dispose(); this.tag.material.dispose(); this.tag.removeFromParent(); this.tag = null; } }

  dispose(): void {
    this.dropTag(); this.mixer.stopAllAction();
    this.model.traverse((o) => { if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose(); });
    this.mat.dispose(); this.rodMat.dispose(); this.rod.geometry.dispose();
    this.line.mesh.geometry.dispose(); (this.line.mesh.material as THREE.Material).dispose();
    this.line.mesh.removeFromParent(); this.root.removeFromParent();
  }
}
