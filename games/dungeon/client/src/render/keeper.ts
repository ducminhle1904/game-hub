// Kẻ Dắt Hồn: bóng áo choàng trùm đầu, không chân, một tay chuông một tay đèn lồng, và bàn tay xương trồi quanh chân nạn nhân.
// Hình dựng bằng code (tô màu đỉnh, ngẫu nhiên có hạt giống), mỗi phần một lưới: thân, hai tay, mắt, ánh đèn.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';

const rand = rng(29);
const CLOTH = 0x3a3050, CLOTH2 = 0x584878, HEM = 0x261c38, BONE = 0xd9cfb4, BRONZE = 0xc08a45, IRON = 0x3c3a4c;
type V = [number, number, number];
const UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4();
/** ống thuôn từ a tới b */
function limb(a: V, b: V, r0: number, r1: number, hex: number, seg = 7): THREE.BufferGeometry {
  A.set(...a); B.set(...b).sub(A);
  const len = B.length(), g = new THREE.CylinderGeometry(r1, r0, len, seg).translate(0, len / 2, 0);
  g.applyMatrix4(M.compose(A, Q.setFromUnitVectors(UP, B.normalize()), new THREE.Vector3(1, 1, 1)));
  return paint(g, hex, 0.06, rand);
}
const lathe = (profile: [number, number][], seg: number, hex: number, from = 0, len = Math.PI * 2) => paint(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg, from, len), hex, 0.08, rand);
const ball = (r: number, hex: number, x: number, y: number, z: number, s: V = [1, 1, 1]) => place(paint(new THREE.SphereGeometry(r, 10, 7), hex, 0.05, rand), x, y, z, 0, s);

/** bàn tay xương: cẳng tay dọc +Y từ gốc, ngón cong về +Z */
function handGeo(): THREE.BufferGeometry {
  const out = [limb([0, 0, 0], [0, 0.34, 0], 0.055, 0.038, BONE, 5), ball(0.07, BONE, 0, 0.38, 0, [1.3, 1, 0.6])];
  for (let i = -1.5; i <= 1.5; i++) {
    const x = i * 0.05, tip: V = [x * 2.1, 0.57 - Math.abs(i) * 0.03, 0.02];
    out.push(limb([x, 0.4, 0], tip, 0.024, 0.019, BONE, 4), limb(tip, [x * 2.3, tip[1] + 0.08, 0.11], 0.019, 0.006, BONE, 4));
  }
  out.push(limb([0.07, 0.35, 0.02], [0.17, 0.46, 0.09], 0.026, 0.008, BONE, 4));
  return merge(out);
}
let HAND: THREE.BufferGeometry | null = null;
export const boneHand = (): THREE.BufferGeometry => (HAND ??= handGeo());
export const BONE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x2a3a30 });

function robe(): THREE.BufferGeometry {
  const out = [
    // áo ngoài loe xuống, gấu hở cách đất: không có chân
    lathe([[0.62, 0.5], [0.5, 0.85], [0.36, 1.35], [0.34, 1.7], [0.42, 1.98], [0.2, 2.14], [0, 2.16]], 18, CLOTH),
    // khăn choàng vai
    lathe([[0.62, 1.66], [0.55, 1.9], [0.3, 2.12]], 12, CLOTH2),
    // mũ trùm: hở một khoảng phía trước (+Z), chóp kéo ra sau
    place(lathe([[0.36, 1.98], [0.43, 2.2], [0.37, 2.45], [0.2, 2.58], [0, 2.62]], 16, CLOTH2, 0.95, Math.PI * 2 - 1.9), 0, 0, 0),
    limb([0, 2.45, -0.2], [0, 2.3, -0.66], 0.2, 0.01, CLOTH2),
    // lòng mũ tối đen
    ball(0.3, 0x030207, 0, 2.26, -0.03, [1, 1.12, 0.85]),
    lathe([[0.64, 0.56], [0.62, 0.5], [0.56, 0.62]], 18, BRONZE),
  ];
  // tà rách: nhiều dải nhọn dài ngắn khác nhau
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rand() * 0.15, r = 0.56 + rand() * 0.07, len = 0.24 + rand() * 0.4;
    const x = Math.sin(a), z = Math.cos(a);
    out.push(limb([x * r, 0.62, z * r], [x * (r + 0.16 + rand() * 0.2), Math.max(0.05, 0.6 - len), z * (r + 0.16 + rand() * 0.2)], 0.11 + rand() * 0.04, 0.004, i % 3 ? HEM : CLOTH, 4));
  }
  return smoothByAngle(merge(out), 40);
}
/** tay áo từ vai, s = -1 trái, 1 phải; gốc ở vai */
function sleeve(s: number, hand: V): THREE.BufferGeometry[] {
  const elbow: V = [s * 0.27, -0.34, 0.14];
  return [limb([0, 0, 0], elbow, 0.17, 0.13, CLOTH2), limb(elbow, hand, 0.12, 0.2, CLOTH), limb(elbow, [s * 0.3, -0.8, 0.02], 0.1, 0.005, HEM, 4),
    place(boneHand().clone(), hand[0], hand[1], hand[2], 0, 0.62, 1.5)];
}
function bellArm(): THREE.BufferGeometry {
  const h: V = [0.34, -0.22, 0.52];
  return smoothByAngle(merge([...sleeve(1, h),
    limb([h[0], h[1], h[2] + 0.36], [h[0], h[1] - 0.14, h[2] + 0.36], 0.03, 0.03, IRON),
    place(lathe([[0.25, -0.36], [0.19, -0.3], [0.14, -0.12], [0.08, -0.02], [0, 0]], 14, BRONZE), h[0], h[1] - 0.13, h[2] + 0.36),
    ball(0.06, IRON, h[0], h[1] - 0.52, h[2] + 0.36)]), 40);
}
function lanternArm(): THREE.BufferGeometry {
  const h: V = [-0.4, -0.3, 0.5], y = h[1] - 0.34, z = h[2] + 0.34;
  const out = [...sleeve(-1, h), limb([h[0], h[1], z], [h[0], y + 0.2, z], 0.018, 0.018, IRON, 5),
    place(lathe([[0.19, 0], [0.1, 0.11], [0, 0.14]], 6, IRON), h[0], y + 0.18, z), place(lathe([[0, -0.06], [0.14, 0], [0, 0.01]], 6, IRON), h[0], y - 0.2, z)];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; out.push(limb([h[0] + Math.sin(a) * 0.14, y - 0.2, z + Math.cos(a) * 0.14], [h[0] + Math.sin(a) * 0.14, y + 0.18, z + Math.cos(a) * 0.14], 0.014, 0.014, IRON, 4)); }
  return smoothByAngle(merge(out), 40);
}

/** Thân áo: viền lạnh bắt sáng để tách khỏi nền tối. */
function clothMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fr = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.4);
outgoingLight += vec3(.3, .95, .72) * fr * .8;
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dg-keeper';
  return m;
}

const GLOW_EYE = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfffe6).multiplyScalar(2.6) }), GLOW_LAMP = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8dffc0).multiplyScalar(2.6) });
let shapes: THREE.BufferGeometry[] | null = null, cloth: THREE.MeshStandardMaterial | null = null;
/** Hình của hắn, dùng chung cho cảnh bắt người và trận trùm: thân, tay chuông, tay đèn lồng (gốc ở vai), mắt, ruột đèn. */
export function keeperFigure(shadow: boolean): { body: THREE.Group; bell: THREE.Mesh; lamp: THREE.Mesh } {
  shapes ??= [robe(), bellArm(), lanternArm(),
    merge([-0.11, 0.11].map((x) => place(paint(new THREE.SphereGeometry(0.045, 8, 6), 0xffffff), x, 2.29, 0.245, 0, [1.3, 0.8, 1]))),
    place(paint(new THREE.OctahedronGeometry(0.1, 1), 0xffffff), -0.4, -0.65, 0.84, 0, [1, 1.4, 1])];
  cloth ??= clothMaterial();
  const body = new THREE.Group();
  const add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; parent.add(o); return o; };
  add(shapes[0], cloth, body).castShadow = shadow;
  const bell = add(shapes[1], cloth, body), lamp = add(shapes[2], cloth, body);
  bell.position.set(0.42, 1.82, 0); lamp.position.set(-0.42, 1.82, 0);
  add(shapes[3], GLOW_EYE, body);
  add(shapes[4], GLOW_LAMP, lamp);
  return { body, bell, lamp };
}

/** bàn tay trồi dưới chân lúc trùm ra chiêu 'hand': tối đa `GRIPS` chỗ cùng lúc */
const GRIPS = 4, FINGERS = 6;
export class Grips {
  readonly mesh = new THREE.InstancedMesh(boneHand(), BONE_MAT, GRIPS * FINGERS);
  private list = Array.from({ length: GRIPS }, () => ({ x: 0, z: 0, t: 1, wind: 0 }));
  private i = 0; private warm = 3;
  constructor() { this.mesh.frustumCulled = false; this.mesh.position.y = -30; for (let i = 0; i < GRIPS * FINGERS; i++) this.mesh.setMatrixAt(i, M.identity()); }
  /** ở (x,z), sau `wind` giây thì chộp */
  add(x: number, z: number, wind: number): void { const g = this.list[this.i++ % GRIPS]; g.x = x; g.z = z; g.wind = wind; g.t = 0; }
  clear(): void { for (const g of this.list) g.t = g.wind = 0; }
  update(dt: number): void {
    if (this.warm > 0) { if (--this.warm === 0) this.mesh.position.y = 0; return; }
    for (let k = 0; k < GRIPS; k++) {
      const g = this.list[k];
      g.t += dt;
      // nhú đầu ngón lúc báo, vọt lên đúng lúc đánh, rồi rút xuống
      const rise = g.t < g.wind ? 0.3 * (g.t / g.wind) : Math.max(0, Math.min(1, (g.t - g.wind) * 12 + 0.3, (g.wind + 0.6 - g.t) * 4)), on = g.t < g.wind + 0.6;
      for (let i = 0; i < FINGERS; i++) {
        const a = (i / FINGERS) * Math.PI * 2, r = 0.85 + (i % 2) * 0.45;
        Q.setFromEuler(EU.set(0.3, a + Math.PI, 0, 'YXZ'));
        this.mesh.setMatrixAt(k * FINGERS + i, M.compose(A.set(g.x + Math.sin(a) * r, -0.9 + rise, g.z + Math.cos(a) * r), Q, B.setScalar(on ? 2.4 + (i % 3) * 0.3 : 0)));
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** số bàn tay trồi quanh nạn nhân */ const HANDS = 6;
export class Keeper {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private bell: THREE.Mesh; private lamp: THREE.Mesh;
  private hands = new THREE.InstancedMesh(boneHand(), BONE_MAT, HANDS);
  /** 0..1 đã trồi lên */ private up = 0;
  private want = 0;
  private t = 0; private ring = 0; private grab = 0;
  private victim = { x: 0, z: 0, id: 0 };
  private warm = 3;

  constructor() {
    const f = keeperFigure(true);
    this.body.add(...f.body.children); this.bell = f.bell; this.lamp = f.lamp;
    this.hands.frustumCulled = false;
    this.root.add(this.body, this.hands);
    this.root.position.y = -30; // vẽ thử dưới sàn vài khung để shader lên GPU trước
  }
  /** hiện ở (x,z), lắc chuông `dur` giây, tay xương trồi quanh người `id` */
  appear(x: number, z: number, id: number, vx: number, vz: number, dur: number): void {
    this.body.position.set(x, 0, z); this.victim.x = vx; this.victim.z = vz; this.victim.id = id;
    this.body.rotation.y = Math.atan2(vx - x, vz - z);
    this.want = 1; this.up = 0; this.ring = dur; this.grab = dur + 0.3;
  }
  leave(): void { this.want = 0; this.ring = 0; this.grab = Math.min(this.grab, 0.5); }
  clear(): void { this.want = this.up = this.ring = this.grab = 0; }
  get at(): THREE.Vector3 { return this.body.position; }
  get out(): number { return this.up; }
  get targetId(): number { return this.victim.id; }
  get ringing(): boolean { return this.ring > 0; }

  update(dt: number, follow: (id: number, it: { x: number; z: number }) => void): void {
    this.t = (this.t + dt) % 1000;
    if (this.warm > 0) { if (--this.warm === 0) this.root.position.y = 0; return; }
    this.up = this.want > this.up ? Math.min(1, this.up + dt / 0.8) : Math.max(this.want, this.up - dt / 0.9);
    this.ring = Math.max(0, this.ring - dt); this.grab = Math.max(0, this.grab - dt);
    const up = this.up, e = up * up * (3 - 2 * up);
    this.body.visible = up > 0;
    this.body.position.y = -2.9 * (1 - e) + (0.08 + Math.sin(this.t * 1.7) * 0.07) * e;
    this.body.scale.set(0.6 + 0.4 * e, 1, 0.6 + 0.4 * e);
    this.body.rotation.z = Math.sin(this.t * 0.9) * 0.035;
    this.bell.rotation.set(this.ring > 0 ? -0.35 + Math.sin(this.t * 17) * 0.12 : 0, 0, this.ring > 0 ? Math.sin(this.t * 13) * 0.3 : Math.sin(this.t * 1.3) * 0.04);
    this.lamp.rotation.set(Math.sin(this.t * 1.9) * 0.07, 0, Math.sin(this.t * 1.4) * 0.09);
    this.hands.visible = this.grab > 0;
    if (!this.hands.visible) return;
    follow(this.victim.id, this.victim);
    for (let i = 0; i < HANDS; i++) {
      const a = (i / HANDS) * Math.PI * 2 + i * 0.37, r = 0.55 + (i % 3) * 0.2;
      const rise = Math.min(1, Math.max(0, (1 - this.ring / 2) * 2.2 - (i % 4) * 0.18), this.grab * 2);
      // ngón quay vào phía chân, lắc như đang quờ
      Q.setFromEuler(EU.set(0.25 + Math.sin(this.t * 7 + i * 2) * 0.18, a + Math.PI, 0, 'YXZ'));
      this.hands.setMatrixAt(i, M.compose(A.set(this.victim.x + Math.sin(a) * r, -0.62 + rise * 0.62, this.victim.z + Math.cos(a) * r), Q, B.setScalar(1.05 + (i % 2) * 0.3)));
    }
    this.hands.instanceMatrix.needsUpdate = true;
  }
}
const EU = new THREE.Euler();
