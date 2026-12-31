// Hình và chuyển động của quái Đường Rước Đèn: thiêu thân xương (không xương cốt), bễ thổi của Kẻ Thổi Đèn, đôi tay dài của Bóng Dài.
import * as THREE from 'three';
import { damp, rng } from '@hub/core/math.ts';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { longReach } from '../../../shared/lantern.ts';
import { ACT } from '../../../shared/types.ts';
import type { Actor } from './actors.ts';
import { LAMP } from './stage-lantern.ts';

const rand = rng(131);
const BONE = 0xd9cfb4, BONE2 = 0xa89c88, DUST = 0x5c4a70, LEATHER = 0x7a3c2c, WOOD = 0x5a3820, BRASS = 0xc99544, SHADOW = 0x2a1c44, SHADOW2 = 0x443066;
type V = [number, number, number];
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

/** màu đỉnh bốn kênh như model nhân vật: kênh thứ tư = độ tự phát sáng */
function tone(g: THREE.BufferGeometry, hex: number, glow = 0): THREE.BufferGeometry {
  const out = paint(g, hex, 0.08, rand), c = out.attributes.color, a = new Float32Array(c.count * 4);
  for (let i = 0; i < c.count; i++) a.set([c.getX(i), c.getY(i), c.getZ(i), glow], i * 4);
  out.setAttribute('color', new THREE.BufferAttribute(a, 4));
  return out;
}
/** ống thuôn từ a tới b */
function limb(a: V, b: V, r0: number, r1: number, hex: number, seg = 6, glow = 0): THREE.BufferGeometry {
  A.set(...a); B.set(...b).sub(A);
  const len = B.length(), g = new THREE.CylinderGeometry(r1, r0, len, seg).translate(0, len / 2, 0);
  g.applyMatrix4(M.compose(A, Q.setFromUnitVectors(UP, B.normalize()), ONE));
  return tone(g, hex, glow);
}
const ball = (r: number, hex: number, x: number, y: number, z: number, s: V = [1, 1, 1], glow = 0) => place(tone(new THREE.SphereGeometry(r, 9, 7), hex, glow), x, y, z, 0, s);
const done = (list: THREE.BufferGeometry[]) => smoothByAngle(merge(list), 40);

// ── Thiêu thân xương ──
let body: THREE.BufferGeometry | null = null, wing: THREE.BufferGeometry | null = null;
export function mothBody(): THREE.BufferGeometry {
  if (body) return body;
  const out = [ball(0.17, BONE, 0, 0, 0.14, [1, 0.95, 1.05]), ball(0.12, DUST, 0, 0.01, -0.06),
    // bụng đốt, đốm sáng ở đuôi để thấy được trong tối
    ball(0.11, BONE2, 0, -0.03, -0.22, [1, 0.9, 1.1]), ball(0.09, BONE, 0, -0.05, -0.37), ball(0.085, 0xffc060, 0, -0.07, -0.49, [1, 1, 1.2], 1)];
  for (const s of [-1, 1]) out.push(ball(0.055, 0xffb040, s * 0.085, 0.05, 0.28, [1, 1, 0.8], 1),
    limb([s * 0.06, 0.13, 0.22], [s * 0.24, 0.36, 0.4], 0.022, 0.008, BONE2, 4), ball(0.035, 0xffd890, s * 0.24, 0.36, 0.4, [1, 1, 1], 0.8),
    limb([s * 0.08, -0.08, 0.05], [s * 0.22, -0.24, 0.12], 0.025, 0.012, BONE2, 4), limb([s * 0.08, -0.08, -0.1], [s * 0.2, -0.26, -0.16], 0.025, 0.012, BONE2, 4));
  return (body = done(out));
}
/** cánh phải, gốc ở khớp: hai thuỳ màng rách căng trên gọng xương */
function wingGeo(): THREE.BufferGeometry {
  if (wing) return wing;
  const sheet = (pts: [number, number][], hex: number, glow: number) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    return tone(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), hex, glow);
  };
  const two = (g: THREE.BufferGeometry) => { const b = g.clone().scale(1, 1, 1).translate(0, -0.008, 0), p = b.attributes.position; for (let i = 0; i < p.count; i += 3) for (const k of ['position', 'color'] as const) { const at = b.attributes[k], n = at.itemSize; for (let c = 0; c < n; c++) { const t = at.getComponent(i + 1, c); at.setComponent(i + 1, c, at.getComponent(i + 2, c)); at.setComponent(i + 2, c, t); } } return [g, b]; };
  return (wing = done([
    ...two(sheet([[0.02, 0.05], [0.38, 0.36], [0.78, 0.3], [0.66, 0.14], [0.74, 0.03], [0.5, 0.02], [0.3, -0.06]], 0x9a86b8, 0.12)),
    ...two(sheet([[0.02, -0.02], [0.32, -0.08], [0.55, -0.3], [0.4, -0.28], [0.34, -0.44], [0.2, -0.26], [0.04, -0.14]], 0x6a5690, 0.1)),
    limb([0, 0, 0.04], [0.38, 0.01, 0.35], 0.028, 0.018, BONE, 5), limb([0.38, 0.01, 0.35], [0.78, 0.01, 0.3], 0.018, 0.006, BONE, 5),
    limb([0, 0, 0], [0.5, 0.01, 0.04], 0.016, 0.006, BONE, 4), limb([0, 0, -0.02], [0.34, 0.01, -0.42], 0.016, 0.005, BONE, 4),
  ]));
}
type Part = (g: THREE.BufferGeometry) => THREE.Mesh;
export function dressMoth(part: Part, root: THREE.Object3D): void {
  for (const s of [1, -1]) {
    const w = part(wingGeo()); w.name = s > 0 ? 'wingR' : 'wingL';
    w.position.set(s * 0.09, 0.05, -0.02); w.scale.x = s; root.add(w);
  }
}

// ── Kẻ Thổi Đèn: bễ da lớn ôm trước ngực, miệng kèn đồng phát sáng ──
let bellows: THREE.BufferGeometry | null = null;
function bellowsGeo(): THREE.BufferGeometry {
  if (bellows) return bellows;
  const out: THREE.BufferGeometry[] = [];
  // ba nếp gấp da giữa hai tấm gỗ
  for (let i = 0; i < 3; i++) out.push(place(tone(new THREE.SphereGeometry(0.3, 12, 6), i % 2 ? 0x94503a : LEATHER), 0, 0, -0.14 + i * 0.16, 0, [1.15 - i * 0.08, 1.05 - i * 0.08, 0.34]));
  for (const z of [-0.24, 0.28]) out.push(place(tone(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 10), WOOD), 0, 0, z, 0, [1.05, 1, 1], Math.PI / 2), place(tone(new THREE.TorusGeometry(0.3, 0.03, 5, 16), BRASS), 0, 0, z, 0, [1.05, 1, 1]));
  out.push(limb([0, 0, 0.3], [0, 0.04, 0.68], 0.09, 0.08, BRASS, 8), limb([0, 0.04, 0.66], [0, 0.07, 0.92], 0.09, 0.25, BRASS, 10),
    place(tone(new THREE.TorusGeometry(0.25, 0.028, 5, 16), BRASS), 0, 0.07, 0.92, 0), ball(0.11, 0xffa040, 0, 0.07, 0.84, [1, 1, 0.6], 1));
  return (bellows = done(out));
}
export function dressBlower(bone: (n: string) => THREE.Object3D | undefined, part: Part): void {
  const b = part(bellowsGeo()); b.name = 'bellows'; b.position.set(0, 0.02, 0.34);
  bone('chest')?.add(b);
  const hood = part(done([place(tone(new THREE.ConeGeometry(0.62, 0.7, 10, 1, true), 0x7a2c30), 0, 0.92, -0.06, 0, 1, -0.22), place(tone(new THREE.TorusGeometry(0.6, 0.05, 5, 18), BRASS), 0, 0.6, 0.02, 0, 1, Math.PI / 2 - 0.22)]));
  bone('head')?.add(hood);
}

// ── Bóng Dài: hai cánh tay bóng tối mọc từ vai, dài đúng bằng tầm đánh ──
let arm: THREE.BufferGeometry | null = null;
/** cánh tay dài đúng 1 m dọc +Z từ vai, bàn tay ba vuốt ở đầu */
function armGeo(): THREE.BufferGeometry {
  if (arm) return arm;
  const out = [limb([0, 0, 0], [0.06, -0.06, 0.45], 0.13, 0.07, SHADOW2, 7), limb([0.06, -0.06, 0.45], [0, -0.1, 0.82], 0.07, 0.085, SHADOW, 7),
    ball(0.09, SHADOW2, 0.06, -0.06, 0.45), ball(0.11, SHADOW, 0, -0.1, 0.83, [1.2, 0.7, 1])];
  for (const x of [-0.11, 0, 0.11]) out.push(limb([x * 0.5, -0.1, 0.85], [x * 1.5, -0.14, 0.97], 0.045, 0.025, SHADOW2, 5), limb([x * 1.5, -0.14, 0.97], [x * 1.6, -0.24, 1.06], 0.028, 0.004, 0xc9a0ff, 4, 0.8));
  return (arm = done(out));
}
export function dressLongarm(bone: (n: string) => THREE.Object3D | undefined, part: Part, root: THREE.Object3D): void {
  for (const s of [-1, 1]) { const a = part(armGeo()); a.name = s < 0 ? 'armL' : 'armR'; a.position.set(s * 0.42, 1.15, 0); a.userData.side = s; root.add(a); }
  const mane = part(done([0, 1, 2, 3, 4].map((i) => limb([(i - 2) * 0.13, 0, -0.14], [(i - 2) * 0.3, 0.45 - Math.abs(i - 2) * 0.08, -0.55], 0.12, 0.005, i % 2 ? SHADOW : SHADOW2, 5))));
  bone('head')?.add(mane);
  const horns = part(done([-1, 1].flatMap((s) => [limb([s * 0.3, 0.75, 0], [s * 0.6, 1.12, -0.04], 0.1, 0.05, SHADOW2, 6), limb([s * 0.6, 1.12, -0.04], [s * 0.5, 1.5, 0.08], 0.05, 0.004, 0xc9a0ff, 6, 0.6)])));
  bone('head')?.add(horns);
}

const parts = new WeakMap<Actor, Record<string, THREE.Object3D | undefined>>();
function named(a: Actor): Record<string, THREE.Object3D | undefined> {
  let p = parts.get(a);
  if (!p) parts.set(a, (p = Object.fromEntries(['wingL', 'wingR', 'bellows', 'armL', 'armR'].map((n) => [n, a.root.getObjectByName(n)]))));
  return p;
}
/** Phần chuyển động riêng, gọi mỗi khung sau khi nhân vật đã đứng đúng chỗ. */
export function animate(a: Actor, dt: number, t: number, speed: number): void {
  const p = named(a);
  if (a.key === 'moth') {
    const sit = a.act === ACT.CAST, ph = t * (sit ? 9 : 34) + a.id * 2;
    const flap = Math.sin(ph) * (sit ? 0.35 : 0.85) + 0.15;
    if (p.wingR) p.wingR.rotation.z = flap;
    if (p.wingL) p.wingL.rotation.z = -flap;
    const to = sit ? LAMP.y + 0.55 : 1.5 + Math.sin(t * 5 + a.id) * 0.22;
    a.lift = a.root.position.y = a.lift ? a.lift + (to - a.lift) * damp(9, dt) : to;
    // bám thì đậu quanh mái đèn, chúi đầu vào ruột đèn
    if (sit) { const an = a.id * 2.4; a.root.position.set(LAMP.x + Math.sin(an) * 0.42, a.lift, LAMP.z + Math.cos(an) * 0.42); a.root.rotation.y = an + Math.PI; }
    a.body.rotation.x += ((sit ? 0.7 : Math.min(0.5, speed * 0.1)) - a.body.rotation.x) * damp(8, dt);
    a.body.scale.setScalar(a.act === ACT.WINDUP ? 1.15 + 0.1 * Math.sin(t * 24) : 1);
  } else if (a.key === 'blower') {
    // phồng lên lúc lấy hơi, bóp bẹp lúc thổi
    const k = a.act === ACT.WINDUP ? 1.45 : a.act === ACT.STRIKE ? 0.65 : 1 + 0.06 * Math.sin(t * 3 + a.id), b = p.bellows;
    if (b) b.scale.set(1 + (k - 1) * 0.6, 1 + (k - 1) * 0.6, b.scale.z + (k - b.scale.z) * damp(a.act === ACT.STRIKE ? 30 : 6, dt));
  } else if (a.key === 'longarm') {
    const reach = longReach(Math.hypot(a.x - LAMP.x, a.z - LAMP.z), LAMP.r > 0) / a.def.scale;
    for (const arm of [p.armL, p.armR]) {
      if (!arm) continue;
      const s = arm.userData.side as number, wind = a.act === ACT.WINDUP, hit = a.act === ACT.STRIKE;
      // nghỉ thì buông chéo xuống, gồng thì giơ cao, đánh thì quật dài đúng tầm
      const len = wind ? reach * 0.55 : hit ? reach : reach * 0.42, pitch = wind ? -0.9 : hit ? 0.16 : 0.45 + Math.sin(t * 1.8 + s + a.id) * 0.08;
      arm.scale.z += (len - arm.scale.z) * damp(hit ? 30 : 7, dt);
      arm.scale.x = arm.scale.y = 1.15;
      arm.rotation.set(arm.rotation.x + (pitch - arm.rotation.x) * damp(hit ? 30 : 9, dt), s * (wind ? 0.5 : hit ? -0.08 : 0.22), 0, 'YXZ');
    }
  }
}
