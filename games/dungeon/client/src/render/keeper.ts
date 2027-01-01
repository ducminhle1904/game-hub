// Kẻ Dắt Hồn: bóng áo choàng trùm đầu, không chân, một tay chuông một tay đèn lồng, và bàn tay xương trồi quanh chân nạn nhân.
// Hình dựng bằng code (tô màu đỉnh, ngẫu nhiên có hạt giống), mỗi phần một lưới: thân, hai tay, mắt, ánh đèn.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { merge, paint, place } from '@hub/core/render/geometry.ts';
import { MATTER } from './actor-material.ts';
import { ball, blend, capsule, hoop, lathe, limb, mold, piece, ss, surf, tint, type V } from './mold.ts';

const rand = rng(29);
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4();
const CLOTH = 0x1c2a62, CLOTH2 = 0x2c3e86, HEM = 0x142048, BONE = 0xd9cfb4, BRONZE = 0xc8914a, ROPE = 0xa89060, TAU = Math.PI * 2;
const bronze = (g: THREE.BufferGeometry, o: Parameters<typeof piece>[3] = {}) => piece(g, BRONZE, MATTER.metal, o);

/** bàn tay xương: cẳng tay dọc +Y từ gốc, ngón cong về +Z */
function handGeo(): THREE.BufferGeometry {
  const stick = (pts: V[], r0: number, r1: number) => piece(limb(pts, (t) => r0 + (r1 - r0) * t, { n: pts.length - 1, k: 4 }), BONE, MATTER.bone);
  const out = [stick([[0, 0, 0], [0, 0.17, 0], [0, 0.34, 0]], 0.042, 0.03), piece(ball(0.062, 1), BONE, MATTER.bone, { at: [0, 0.39, 0], size: [1.25, 1.05, 0.55] })];
  for (let i = -1.5; i <= 1.5; i++) {
    const x = i * 0.048, mid: V = [x * 1.9, 0.53 - Math.abs(i) * 0.02, 0.01], tip: V = [x * 2.25, 0.62 - Math.abs(i) * 0.035, 0.06];
    out.push(stick([[x, 0.41, 0], mid], 0.023, 0.018), stick([mid, tip, [x * 2.3, tip[1] + 0.04, 0.13]], 0.017, 0.004));
  }
  out.push(stick([[0.06, 0.36, 0.02], [0.15, 0.44, 0.06], [0.17, 0.5, 0.12]], 0.025, 0.006));
  return mold(out, { belly: 0.15, foot: 0.75 });
}
let HAND: THREE.BufferGeometry | null = null;
export const boneHand = (): THREE.BufferGeometry => (HAND ??= handGeo());
export const BONE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x2a3a30 });

/** bán kính áo theo chiều cao [y, r] */
const WIDTH: [number, number][] = [[2.06, 0.16], [1.94, 0.4], [1.72, 0.35], [1.36, 0.33], [1.14, 0.35], [0.82, 0.5], [0.46, 0.66]];
const widthAt = (v: number): [number, number] => { const f = v * (WIDTH.length - 1), i = Math.min(WIDTH.length - 2, Math.floor(f)), t = f - i; return [WIDTH[i][0] + (WIDTH[i + 1][0] - WIDTH[i][0]) * t, WIDTH[i][1] + (WIDTH[i + 1][1] - WIDTH[i][1]) * t]; };
/** điểm trên áo: nếp sâu dần xuống gấu */
const gown = (u: number, v: number): V => {
  const a = u * TAU, [y, r] = widthAt(v), fold = 1 + (0.17 * Math.sin(a * 9 + Math.sin(a * 2) * 1.5) + 0.04 * Math.sin(a * 19)) * ss(0.35, 1, v);
  return [Math.sin(a) * r * fold, y + (v > 0.999 ? 0.09 * Math.sin(a * 13) + 0.05 * Math.sin(a * 29) : 0), Math.cos(a) * r * fold];
};
/** mũ trùm: t = 0 ở mép mặt, t = 1 ở chóp sau gáy; u vòng quanh mặt */
const hood = (u: number, t: number): V => {
  const a = u * TAU, r = 0.37 * Math.cos(t * Math.PI / 2 * 0.995) * (1 + 0.16 * Math.sin(t * Math.PI)) * (1 + 0.04 * Math.sin(a * 8) * t), up = Math.cos(a);
  return [Math.sin(a) * r * 1.08, 2.3 + up * r * (up > 0 ? 1.08 : 1) + 0.1 * t - 0.12 * t * t * t, 0.33 - t * 0.8 - 0.1 * (1 - up) * (1 - t)];
};
function robe(): THREE.BufferGeometry {
  const shade = (p: THREE.Vector3) => blend(HEM, CLOTH, ss(0.5, 1.5, p.y));
  const collar = (u: number, v: number): V => {
    const a = u * TAU, petal = Math.abs(Math.sin(a * 4)), r = (0.2 + 0.44 * Math.sin(v * Math.PI / 2)) * (1 + 0.1 * petal * v);
    return [Math.sin(a) * r, 2.1 - v * v * (0.3 + 0.16 * petal), Math.cos(a) * r * 0.86 - 0.02];
  };
  const out = [
    piece(surf(45, 10, gown, { wrap: true }), shade, MATTER.cloth),
    // cổ lá sen tám cánh, viền sáng
    piece(surf(32, 4, collar, { wrap: true }), (p) => blend(CLOTH, CLOTH2, ss(2.05, 1.7, p.y)), MATTER.cloth),
    piece(limb(Array.from({ length: 33 }, (_, i) => collar((i % 32) / 32, 1)), 0.016, { n: 32, k: 3 }), 0x58b098, MATTER.cloth),
    // mũ trùm sâu, lòng tối đen
    piece(surf(22, 6, hood, { wrap: true }), (p) => blend(CLOTH2, CLOTH, ss(0.3, -0.4, p.z)), MATTER.cloth),
    piece(limb(Array.from({ length: 29 }, (_, i) => hood((i % 28) / 28, 0)), 0.036, { n: 22, k: 4 }), CLOTH2, MATTER.cloth),
    piece(ball(0.3, 1), 0x010104, MATTER.eye, { at: [0, 2.29, -0.04], size: [1.02, 1.08, 0.82] }),
    // dây thừng ngang lưng: hai sợi bện và hai đầu thả
    ...[0, Math.PI].map((ph) => piece(limb(Array.from({ length: 41 }, (_, i): V => { const a = ((i % 40) / 40) * TAU, w = a * 14 + ph, r = 0.365 + Math.cos(w) * 0.022; return [Math.sin(a) * r, 1.2 + Math.sin(w) * 0.022, Math.cos(a) * r]; }), 0.026, { n: 40, k: 3 }), ph ? tint(ROPE, 0.75) : ROPE, MATTER.leather)),
    piece(ball(0.06, 1), ROPE, MATTER.leather, { at: [0.08, 1.2, 0.37] }),
    ...[[0.05, 0.62, 0.53], [0.17, 0.8, 0.49]].flatMap(([x, y, z]) => [
      piece(capsule([[0.08, 1.2, 0.38], [(0.08 + x) / 2, 1, 0.43], [x, y, z]], 0.022, { n: 8, k: 5 }), ROPE, MATTER.leather),
      piece(limb([[x, y, z], [x, y - 0.14, z + 0.02]], (t) => 0.024 + t * 0.025, { n: 2, k: 6 }), tint(ROPE, 0.85), MATTER.hair),
    ]),
  ];
  // gấu tan thành sợi: xoắn, thuôn nhọn, ngả lục ở đầu
  for (let i = 0; i < 28; i++) {
    const u = (i + rand() * 0.5) / 28, a = u * TAU, from = gown(u, 0.93), len = 0.2 + rand() * 0.34, out2 = 0.1 + rand() * 0.2, sway = (rand() - 0.5) * 0.3;
    const at = (k: number, s: number, y: number): V => [from[0] + Math.sin(a) * out2 * k + Math.cos(a) * sway * s, Math.max(0.04, y), from[2] + Math.cos(a) * out2 * k - Math.sin(a) * sway * s];
    out.push(piece(limb([from, at(0.5, 0.7, from[1] - len * 0.55), at(1, -0.2, from[1] - len)], (t) => (0.055 + (i % 3) * 0.012) * (1 - t) + 0.002, { n: 3, k: 3, flat: [1, 0.55] }),
      (p) => blend(0x2a7a70, i % 3 ? HEM : CLOTH, ss(0.08, 0.5, p.y)), MATTER.cloth));
  }
  return mold(out, { belly: 0.25, foot: 0.8 });
}
/** tay áo từ vai, s = -1 trái, 1 phải; gốc ở vai */
function sleeve(s: number, hand: V): THREE.BufferGeometry[] {
  const elbow: V = [s * 0.27, -0.34, 0.14], dir = new THREE.Vector3(...hand).sub(new THREE.Vector3(...elbow)), at = (k: number): V => [elbow[0] + dir.x * k, elbow[1] + dir.y * k, elbow[2] + dir.z * k];
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize()));
  return [
    piece(limb([[0, 0.02, 0], [s * 0.18, -0.16, 0.05], elbow], (t) => 0.16 - t * 0.03, { n: 5, k: 10 }), CLOTH2),
    // ống tay loe, nhiều nếp
    piece(limb([elbow, at(0.4), at(0.74)], (t, a) => (0.125 + 0.09 * t * t) * (1 + 0.09 * Math.sin(a * 6) * t), { n: 5, k: 14 }), (p) => blend(CLOTH2, CLOTH, ss(-0.2, -0.5, p.y))),
    piece(ball(0.17, 0), 0x05040c, 0, { at: at(0.7), size: [1, 1, 0.5], rot: [turn.x, turn.y, turn.z] }),
    piece(hoop(0.21, 0.022, 'z', 14, 3), 0x58b098, 0, { at: at(0.74), rot: [turn.x, turn.y, turn.z] }),
    ...[-0.09, 0.08].map((x, i) => piece(limb([[elbow[0] + x * s, elbow[1] - 0.05, elbow[2]], [s * 0.3 + x, -0.62, 0.08], [s * 0.3 + x * 1.6, -0.86 + i * 0.1, 0]], (t) => 0.07 * (1 - t) + 0.002, { n: 4, k: 3, flat: [1, 0.5] }), (p) => blend(0x2a7a70, HEM, ss(-0.8, -0.45, p.y)))),
    piece(boneHand().clone(), (p) => tint(BONE, 0.75 + 0.25 * ss(hand[1] - 0.1, hand[1] + 0.2, p.y)), MATTER.bone, { at: [hand[0], hand[1] - 0.09, hand[2] - 0.12], rot: [1.35, 0, 0], size: 1.1 }),
  ];
}
function bellArm(): THREE.BufferGeometry {
  const h: V = [0.34, -0.22, 0.52], z = h[2] + 0.36, y = h[1] - 0.13;
  const skirt: [number, number][] = [[0.255, -0.39], [0.265, -0.36], [0.2, -0.3], [0.165, -0.2], [0.145, -0.09], [0.09, -0.02], [0, 0]];
  return mold([...sleeve(1, h),
    piece(capsule([[h[0], h[1] + 0.02, z - 0.04], [h[0], h[1] - 0.14, z]], 0.028, { n: 3, k: 6 }), 0x3c2a1c, MATTER.leather),
    bronze(hoop(0.05, 0.018, 'z', 12, 5), { at: [h[0], y + 0.01, z] }),
    bronze(lathe(skirt, 16, 60), { at: [h[0], y, z] }),
    // đai hoa văn: vành đôi và hàng núm
    ...[[0.205, -0.31], [0.15, -0.12]].map(([r, dy]) => bronze(hoop(r, 0.014, 'y', 16, 3), { at: [h[0], y + dy, z] })),
    ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return piece(ball(0.024, 0), 0xf0c878, MATTER.metal, { at: [h[0] + Math.sin(a) * 0.17, y - 0.215, z + Math.cos(a) * 0.17] }); }),
    piece(ball(0.065, 1), 0x4a4458, MATTER.metal, { at: [h[0], y - 0.39, z] }),
  ], { belly: 0.25, foot: 0.8 });
}
function lanternArm(): THREE.BufferGeometry {
  const h: V = [-0.4, -0.3, 0.5], y = h[1] - 0.34, z = h[2] + 0.34;
  const out = [...sleeve(-1, h),
    // cần cong từ tay ra móc đèn
    bronze(limb([[h[0], h[1], h[2] - 0.02], [h[0], h[1] + 0.06, h[2] + 0.2], [h[0], y + 0.3, z], [h[0], y + 0.23, z]], 0.02, { n: 7, k: 4 })),
    bronze(lathe([[0.21, 0], [0.19, 0.035], [0.09, 0.09], [0.035, 0.15], [0, 0.16]], 10, 55), { at: [h[0], y + 0.15, z] }),
    bronze(lathe([[0, -0.09], [0.05, -0.06], [0.15, -0.02], [0.15, 0.02], [0, 0.02]], 8), { at: [h[0], y - 0.19, z] }),
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.52, p = (r: number, dy: number): V => [h[0] + Math.sin(a) * r, y + dy, z + Math.cos(a) * r];
    out.push(bronze(limb([p(0.12, -0.18), p(0.19, -0.04), p(0.18, 0.07), p(0.13, 0.16)], 0.016, { n: 4, k: 3 })), bronze(ball(0.026, 0), { at: p(0.205, 0.15) }));
  }
  return mold(out, { belly: 0.25, foot: 0.8 });
}
/** lửa hồn: giọt lửa hai lớp */
function flame(x: number, y: number, z: number): THREE.BufferGeometry {
  return merge([
    paint(limb([[x, y - 0.13, z], [x, y - 0.05, z], [x + 0.03, y + 0.05, z], [x - 0.015, y + 0.17, z]], (t) => 0.095 * Math.sin(Math.min(1, t * 1.5 + 0.08) * Math.PI / 2) * (1 - t * t) + 0.002, { n: 8, k: 8 }), 0xffffff),
  ]);
}

/** Thân áo: viền lạnh bắt sáng để tách khỏi nền tối. */
function clothMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fr = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.4);
#ifdef USE_COLOR_ALPHA
fr *= step(.005, abs(vColor.a - ${MATTER.eye}));
#endif
outgoingLight += vec3(.3, .95, .72) * fr * .8;
#ifdef USE_COLOR_ALPHA
if (abs(vColor.a - ${MATTER.metal}) < .004) { vec3 rf = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix); outgoingLight += vColor.rgb * (.5 * smoothstep(-.1, .5, rf.y) + 1.6 * smoothstep(.9, .99, dot(rf, normalize(vec3(.35, .8, .45))))); }
diffuseColor.a = 1.;
#endif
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
    merge([-0.11, 0.11].map((x) => place(paint(new THREE.SphereGeometry(0.045, 8, 6), 0xffffff), x, 2.29, 0.3, 0, [1.3, 0.8, 1]))),
    flame(-0.4, -0.65, 0.84)];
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
