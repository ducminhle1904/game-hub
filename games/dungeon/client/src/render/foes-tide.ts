// Quái của Giếng Ngập: Cá Xương và Cụ Rùa dựng bằng code (không xương), đồ nghề của Thợ Kéo Chài gắn lên xương của lính.
// Màu đỉnh 4 kênh như model nhân vật: alpha là độ tự sáng (mắt, điểm nhấn).
import * as THREE from 'three';
import { damp, rng } from '@hub/core/math.ts';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';

const rand = rng(57);
const BONE = 0xd8ccaa, BONE2 = 0xb4a684, DARK = 0x2b2420, FIN = 0x2f8c8a, STONE = 0x6f8580, STONE2 = 0x93a89c, SHELL = 0x3f5a50, MOSS = 0x5d8a4a, STRAW = 0xd2ac58, ROPE = 0x9a7a4a, IRON = 0x8d97a6, GLOW = 0x9ffff0;
type V = [number, number, number];
const A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);

/** thêm kênh alpha = độ tự sáng */
function lit(g: THREE.BufferGeometry, glow = 0): THREE.BufferGeometry {
  const c = g.attributes.color, out = new Float32Array(c.count * 4);
  for (let i = 0; i < c.count; i++) out.set([c.getX(i), c.getY(i), c.getZ(i), glow], i * 4);
  g.setAttribute('color', new THREE.BufferAttribute(out, 4));
  return g;
}
const ball = (r: number, hex: number, p: V, s: V = [1, 1, 1], glow = 0, detail = 1) => lit(place(paint(new THREE.IcosahedronGeometry(r, detail), hex, 0.1, rand), ...p, 0, s), glow);
function limb(a: V, b: V, r0: number, r1: number, hex: number, seg = 6, glow = 0): THREE.BufferGeometry {
  A.set(...a); B.set(...b).sub(A);
  const len = B.length(), g = new THREE.CylinderGeometry(r1, r0, len, seg).translate(0, len / 2, 0);
  g.applyMatrix4(M.compose(A, Q.setFromUnitVectors(UP, B.normalize()), ONE));
  return lit(paint(g, hex, 0.08, rand), glow);
}
/** ống cong qua ba điểm */
const arc = (a: V, b: V, c: V, r: number, hex: number, glow = 0) => lit(paint(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(...c)), 7, r, 5), hex, 0.08, rand), glow);
const boxAt = (w: number, h: number, d: number, hex: number, p: V, rx = 0, ry = 0, rz = 0, glow = 0) => lit(place(paint(new THREE.BoxGeometry(w, h, d), hex, 0.1, rand), ...p, ry, 1, rx, rz), glow);

const cache = new Map<string, THREE.BufferGeometry>();
function built(key: string, make: () => THREE.BufferGeometry[]): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) { cache.set(key, (g = smoothByAngle(merge(make()), 45))); g.computeBoundingSphere(); }
  return g;
}
/** thêm một phần cử động; Actor gán vật liệu nhân vật cho mọi lưới có `userData.skin` */
function part(parent: THREE.Object3D, name: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(g);
  m.name = name; m.position.set(x, y, z); m.userData.skin = true; m.castShadow = false;
  parent.add(m);
  return m;
}
type Bone = (name: string) => THREE.Object3D | undefined;

// ── Cá Xương: đầu to há hàm, xương sống, sườn cong, vây lục ──
export const eelBody = (): THREE.BufferGeometry => built('eel', () => {
  const out = [
    ball(0.34, BONE, [0, 0.42, 0.55], [1, 0.82, 1.25]), ball(0.2, BONE2, [0, 0.56, 0.38], [1.3, 0.7, 1]),
    ...[-1, 1].flatMap((s) => [ball(0.11, DARK, [s * 0.22, 0.5, 0.76]), ball(0.062, GLOW, [s * 0.26, 0.51, 0.82], [1, 1, 1], 1)]),
    arc([0, 0.45, 0.35], [0, 0.56, 0], [0, 0.46, -0.3], 0.09, BONE2),
    // vây lưng và vây ngực
    lit(place(paint(new THREE.ConeGeometry(0.24, 0.55, 3), FIN, 0.12, rand), 0, 0.86, 0.02, 0, [0.14, 1, 1], -0.6), 0.25),
    ...[-1, 1].map((s) => lit(place(paint(new THREE.ConeGeometry(0.2, 0.6, 3), FIN, 0.12, rand), s * 0.46, 0.34, 0.14, 0, [1, 1, 0.12], 0, s * -1.9), 0.25)),
  ];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = 0.24 - i * 0.17, w = 0.33 - i * 0.03; out.push(arc([0, 0.52, z], [s * w, 0.52, z - 0.04], [s * w * 0.7, 0.18, z - 0.1], 0.032, BONE)); }
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; out.push(limb([s * (0.07 + (i >> 1) * 0.07), 0.36, 0.98 - (i >> 1) * 0.08], [s * (0.07 + (i >> 1) * 0.07), 0.24, 0.99 - (i >> 1) * 0.08], 0.035, 0.002, BONE, 4)); }
  return out;
});
export function eelDress(bone: Bone): void {
  const root = bone('root')!;
  part(root, 'jaw', built('eel.jaw', () => [
    arc([-0.25, 0, 0], [0, -0.1, 0.62], [0.25, 0, 0], 0.07, BONE2),
    ...[-0.12, 0, 0.12].map((x) => limb([x, -0.03, 0.26], [x, 0.09, 0.27], 0.03, 0.002, BONE, 4)),
  ]), 0, 0.26, 0.55);
  const tail = part(root, 'tail', built('eel.tail', () => {
    const out = [arc([0, 0, 0], [0, 0.04, -0.3], [0, 0, -0.6], 0.075, BONE2)];
    for (let i = 0; i < 3; i++) out.push(ball(0.1 - i * 0.015, BONE, [0, 0, -0.14 - i * 0.18]), limb([0, 0.02, -0.14 - i * 0.18], [0, 0.22 - i * 0.02, -0.24 - i * 0.18], 0.028, 0.004, BONE, 4));
    return out;
  }), 0, 0.46, -0.3);
  part(tail, 'fin', built('eel.fin', () => [-1, 1].map((s) => lit(place(paint(new THREE.ConeGeometry(0.22, 0.55, 3), FIN, 0.12, rand), 0, s * 0.19, -0.2, 0, [0.13, 1, 1], s * -0.95 - (s < 0 ? Math.PI : 0)), 0.3))), 0, 0, -0.55);
}

// ── Cụ Rùa Đội Bia: mai đá rêu, bia khắc chữ, đầu xương mỏ quặp ──
export const turtleBody = (): THREE.BufferGeometry => built('turtle', () => {
  const out = [
    lit(place(paint(new THREE.SphereGeometry(1.5, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2), SHELL, 0.16, rand), 0, 0.7, 0, 0, [1, 0.66, 1.18])),
    lit(place(paint(new THREE.TorusGeometry(1.46, 0.16, 6, 22).rotateX(Math.PI / 2), BONE2, 0.14, rand), 0, 0.72, 0, 0, [1, 1, 1.18])),
    ball(1.2, DARK, [0, 0.72, 0], [1, 0.34, 1.2]),
    // bia đá: đế, thân, chóp tròn
    boxAt(1.25, 0.24, 0.55, STONE2, [0, 1.72, -0.15]), boxAt(0.95, 1.35, 0.27, STONE, [0, 2.5, -0.15]),
    lit(place(paint(new THREE.CylinderGeometry(0.48, 0.48, 0.27, 14, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), STONE, 0.1, rand), 0, 3.17, -0.15)),
    ball(0.13, STONE2, [0, 3.7, -0.15]),
  ];
  // chữ khắc phát sáng hai mặt bia
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (const x of [-0.2, 0.2]) {
    out.push(boxAt(0.2, 0.045, 0.02, GLOW, [x, 2.15 + i * 0.3, -0.15 + s * 0.145], 0, 0, (rand() - 0.5) * 0.9, 0.7), boxAt(0.045, 0.17, 0.02, GLOW, [x + (rand() - 0.5) * 0.1, 2.15 + i * 0.3, -0.15 + s * 0.145], 0, 0, 0, 0.7));
  }
  // gai mai và rêu
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2, x = Math.sin(a) * 1.08, z = Math.cos(a) * 1.28;
    out.push(limb([x, 1.3, z], [x * 1.25, 1.75, z * 1.2], 0.2, 0.01, BONE, 5), ball(0.24, MOSS, [Math.sin(a + 0.33) * 0.95, 1.4, Math.cos(a + 0.33) * 1.1], [1.3, 0.4, 1.1]));
  }
  out.push(limb([0, 0.75, -1.6], [0, 0.4, -2.3], 0.24, 0.02, BONE2, 6));
  return out;
});
export function turtleDress(bone: Bone): void {
  const root = bone('root')!;
  part(root, 'head', built('turtle.head', () => [
    ...[0, 1, 2].map((i) => ball(0.3 - i * 0.02, BONE2, [0, i * 0.07, 0.12 + i * 0.27], [1, 0.9, 1])),
    ball(0.5, BONE, [0, 0.26, 1.08], [1, 0.82, 1.15]), limb([0, 0.28, 1.45], [0, -0.04, 1.86], 0.26, 0.02, BONE, 7),
    boxAt(0.7, 0.14, 0.5, BONE2, [0, -0.1, 1.3], 0.12),
    ...[-1, 1].flatMap((s) => [ball(0.16, DARK, [s * 0.33, 0.36, 1.34]), ball(0.09, GLOW, [s * 0.38, 0.37, 1.43], [1, 1, 1], 1), limb([s * 0.3, 0.55, 1.02], [s * 0.5, 0.92, 0.72], 0.1, 0.005, BONE, 5)]),
  ]), 0, 0.85, 1.55);
  for (const [i, x, z] of [[0, -1, 1], [1, 1, 1], [2, -1, -1], [3, 1, -1]]) {
    part(root, `leg${i}`, built(`turtle.leg${x}`, () => [
      ball(0.36, BONE2, [0, 0, 0]), limb([0, 0, 0], [x * 0.36, -0.34, 0.08], 0.29, 0.24, BONE), ball(0.34, BONE, [x * 0.4, -0.54, 0.16], [1, 0.55, 1.2]),
      ...[-1, 0, 1].map((k) => limb([x * 0.4 + k * 0.19, -0.6, 0.4], [x * 0.4 + k * 0.24, -0.72, 0.72], 0.09, 0.005, BONE, 4)),
    ]), x * 1.15, 0.74, z * 1.05);
  }
}

// ── Thợ Kéo Chài: nón lá trên đầu, móc sắt cuối cuộn dây ở tay ──
export function hookerDress(bone: Bone): void {
  const head = bone('head'), hand = bone('handslotr') ?? bone('handslot.r'), chest = bone('chest');
  if (head) part(head, 'hat', built('hat', () => [
    lit(place(paint(new THREE.ConeGeometry(0.6, 0.38, 16, 1, true), STRAW, 0.22, rand), 0, 1.28, -0.04)),
    lit(place(paint(new THREE.ConeGeometry(0.55, 0.29, 16, 1, true).scale(-1, 1, 1), ROPE, 0.14, rand), 0, 1.26, -0.04)),
    lit(place(paint(new THREE.TorusGeometry(0.59, 0.04, 5, 20).rotateX(Math.PI / 2), ROPE, 0.1, rand), 0, 1.09, -0.04)),
    ball(0.1, FIN, [0, 1.48, -0.04], [1, 1, 1], 0.35),
  ]));
  if (hand) part(hand, 'hook', built('hook', () => [
    limb([0, -0.25, 0], [0, 0.95, 0], 0.07, 0.065, ROPE, 6),
    arc([0, 0.95, 0], [0, 2, 0.05], [0, 1.36, 0.62], 0.11, IRON), limb([0, 1.36, 0.62], [0, 1.75, 0.45], 0.1, 0.005, IRON, 5),
    ball(0.15, GLOW, [0, 0.96, 0], [1, 1, 1], 0.7),
  ]));
  if (chest) part(chest, 'coil', built('coil', () => [0, 1, 2].map((i) => lit(place(paint(new THREE.TorusGeometry(0.4 - i * 0.02, 0.055, 5, 18), ROPE, 0.14, rand), 0.02 * i, 0.12, 0.42 + i * 0.05, 0, 1, 0, 0.7)))));
}

// ── Chuyển động của hai thân không xương ──
export interface Creature { key: string; body: THREE.Group; id: number; /** quãng đã đi, m */ roll: number; /** giây còn gồng và tổng, đòn số mấy */ wind: number; windDur: number; atk: number; mem: number }
const find = (a: Creature, name: string) => a.body.getObjectByName(name)!;
/** Đặt dáng theo giờ t: nhịp không đổi theo khung hình. stranded = mắc cạn, stun = kẹt. */
export function animateTide(a: Creature, dt: number, t: number, speed: number, stranded: boolean, stun: boolean): void {
  const root = a.body.children[0], mesh = find(a, 'root'), ph = a.id * 1.7;
  a.roll += speed * dt;
  // 0 lúc bắt đầu gồng → 1 lúc ra đòn, sau đó tắt nhanh
  const was = a.wind;
  a.wind = Math.max(-0.4, a.wind - dt);
  const k = was > 0 && a.windDur ? 1 - Math.max(0, a.wind) / a.windDur : 0, hit = a.wind <= 0 && a.windDur ? Math.max(0, 1 + a.wind / 0.4) : 0;
  if (a.key === 'eel') {
    a.mem += ((stranded ? 1 : 0) - a.mem) * damp(10, dt);
    const flop = Math.max(0, Math.sin(t * 5.5 + ph)) ** 3, swim = t * (7 + speed) + ph, s = a.mem;
    root.position.y = (1 - s) * (0.1 + Math.sin(t * 3 + ph) * 0.06) + s * (0.12 + flop * 0.45);
    mesh.rotation.set((1 - s) * Math.min(0.2, speed * 0.04), (1 - s) * Math.sin(swim) * 0.12, s * (1.35 + flop * 0.3));
    find(a, 'tail').rotation.y = Math.sin(s > 0.5 ? t * 17 + ph : swim - 1.2) * (0.35 + s * 0.35);
    find(a, 'fin').rotation.y = Math.sin(s > 0.5 ? t * 17 + ph - 1 : swim - 2.4) * 0.4;
    find(a, 'jaw').rotation.x = k * 0.75 + hit * 0.6 + s * (0.2 + flop * 0.35) + 0.06 + Math.sin(t * 2 + ph) * 0.05;
    // lấy đà thì co lại, lao thì duỗi dài
    mesh.scale.set(1 + k * 0.08 - hit * 0.1, 1, 1 - k * 0.18 + hit * 0.35);
    return;
  }
  const step = a.roll * 3.2, moving = Math.min(1, speed / 1.2), head = find(a, 'head');
  a.mem += ((stun ? 1 : 0) - a.mem) * damp(8, dt);
  const s = a.mem, rear = a.atk === 1 ? k : 0, slam = a.atk === 1 ? hit : 0, crouch = a.atk !== 1 ? k : 0;
  for (let i = 0; i < 4; i++) {
    const leg = find(a, `leg${i}`), off = i === 0 || i === 3 ? 0 : Math.PI, side = i % 2 ? 1 : -1;
    leg.rotation.x = Math.sin(step + off) * 0.45 * moving - (i < 2 ? rear * 0.9 : 0);
    leg.position.y = 0.74 + Math.max(0, Math.cos(step + off)) * 0.22 * moving - s * 0.2;
    leg.rotation.z = s * side * 0.45;
  }
  mesh.rotation.set(-rear * 0.3 + slam * 0.08, 0, Math.sin(step) * 0.035 * moving + s * Math.sin(t * 3) * 0.05);
  mesh.position.y = rear * 0.35 - slam * 0.18 - s * 0.22 + Math.abs(Math.sin(step)) * 0.06 * moving + Math.sin(t * 1.4) * 0.02;
  mesh.scale.set(1 + slam * 0.07, 1 - slam * 0.12, 1 + slam * 0.07);
  // gồng húc: rụt đầu; ra đòn: thò mạnh; kẹt: gục xuống
  head.position.z = 1.55 - crouch * 0.6 + (a.atk !== 1 ? hit * 0.45 : 0) - s * 0.15;
  head.rotation.set(s * 0.5 + crouch * 0.25 + Math.sin(t * 1.7) * 0.04, Math.sin(t * 0.9 + ph) * 0.18 * (1 - s) * (1 - k) + s * Math.sin(t * 6) * 0.15, 0);
}
