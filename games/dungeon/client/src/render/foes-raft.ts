// Hình và chuyển động của quái Sông Bạch Hạc: Ếch Ương (không xương cốt) và đồ đeo của Kẻ Chống Sào, nặn bằng mold.ts.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import type { Leap } from '../../../shared/leap.ts';
import { MATTER } from './actor-material.ts';
import { cranium } from './foes-bones.ts';
import { ball, blend, bump, capsule, hoop, lerp, limb, mold, piece, ss, surf, tint, type V } from './mold.ts';

const cache = new Map<string, THREE.BufferGeometry>();
function built(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) { cache.set(key, (g = make())); g.computeBoundingSphere(); }
  return g;
}
type Bone = (name: string) => THREE.Object3D | undefined;
function part(parent: THREE.Object3D, name: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, side = 1): void {
  const m = new THREE.Mesh(g);
  m.name = name; m.position.set(x, y, z); m.scale.x = side; m.userData.skin = true;
  parent.add(m);
}

// ── Ếch Ương ──
const GREEN = 0x8cbc22, DEEP = 0x3f6a18, BELLY = 0xf4ecd0, LIP = 0x2c4410;
/** thân ếch: tâm (0; 0,52; 0), hơi ngửa; u quanh trục Y (0,5 = mặt), v từ đỉnh xuống */
const frogAt = (az: number, el: number, k = 0): V => {
  const c = Math.cos(el), s = Math.sin(el), w = s < 0 ? 1.04 : 1;
  const x = Math.sin(az) * c * (0.55 * w + k), z = Math.cos(az) * c * (0.6 + k), y = s * (0.4 + k);
  return [x, 0.52 + y + z * 0.2, z];
};
export const frogBody = (): THREE.BufferGeometry => built('body', () => {
  const skin = (p: THREE.Vector3) => {
    const belly = ss(-0.05, 0.2, p.z) * (1 - ss(0.36, 0.5, p.y - p.z * 0.2));
    return blend(DEEP, GREEN, ss(0.1, 0.65, p.y)).lerp(new THREE.Color(BELLY), belly);
  };
  const out = [piece(surf(18, 12, (u, v) => frogAt((u - 0.5) * Math.PI * 2, Math.PI * (0.5 - v)), { wrap: true }), skin, MATTER.skin)];
  // miệng rộng cười
  const mouth: V[] = [-1.25, -0.85, -0.4, 0, 0.4, 0.85, 1.25].map((a) => frogAt(a, 0.02 + 0.2 * (a / 1.25) ** 2, 0.006));
  out.push(piece(limb(mouth, (t) => 0.012 + 0.02 * bump(t - 0.5, 0.4), { n: 14, k: 4 }), LIP, MATTER.skin));
  for (const s of [-1, 1]) {
    const e: V = [s * 0.27, 0.93, 0.22];
    out.push(
      // ụ mắt, tròng trắng, mống vàng, con ngươi và đốm sáng
      piece(ball(0.19, 2), (p) => tint(GREEN, 0.75 + p.y * 0.35), MATTER.skin, { at: e }),
      piece(ball(0.14, 1), 0xfff8e0, MATTER.eye, { at: [e[0] + s * 0.02, e[1] + 0.03, e[2] + 0.085] }),
      piece(ball(0.092, 1), 0xf0a818, 0.14, { at: [e[0] + s * 0.028, e[1] + 0.045, e[2] + 0.16], size: [1, 1, 0.75] }),
      piece(ball(0.056, 0), 0x0c1008, MATTER.eye, { at: [e[0] + s * 0.032, e[1] + 0.05, e[2] + 0.213], size: [1.15, 0.85, 0.6] }),
      piece(ball(0.02, 0), 0xffffff, 0.5, { at: [e[0] + s * 0.01, e[1] + 0.085, e[2] + 0.245] }),
      // lỗ mũi
      piece(ball(0.024, 0), LIP, 0, { at: frogAt(s * 0.17, 0.33, 0.004) }),
    );
  }
  // đốm lưng nổi nhẹ
  for (const [az, el, r] of [[3.1, 0.85, 0.11], [2.4, 0.5, 0.085], [-2.5, 0.65, 0.1], [-1.8, 0.3, 0.07], [1.7, 0.55, 0.08], [3.0, 0.25, 0.075], [-2.9, 1.15, 0.065]]) {
    out.push(piece(ball(r, 0), tint(DEEP, 0.85), MATTER.skin, { at: frogAt(az, el, -0.012), rot: [-(Math.PI / 2 - el) * Math.cos(az) * -1, 0, -(Math.PI / 2 - el) * Math.sin(az)], size: [1, 0.3, 1] }));
  }
  return mold(out, { foot: 0.72 });
});
/** bàn chân có ba ngón và màng, đặt ở `at`, ngón chĩa về +Z lệch `lean` */
function paw(at: V, lean: number, len: number): THREE.BufferGeometry[] {
  const tip = (k: number, l = len): V => { const a = lean + k * 0.62; return [at[0] + Math.sin(a) * l, at[1] - 0.005, at[2] + Math.cos(a) * l]; };
  return [
    ...[-1, 0, 1].map((k) => piece(limb([at, tip(k, len * 0.55), tip(k)], (t) => 0.035 * (1 - t * 0.5) + 0.018 * bump(t - 1, 0.14), { n: 2, k: 4 }), GREEN, MATTER.skin)),
    piece(surf(4, 1, (u, v) => { const k = u * 2 - 1; return v ? tip(k, len * (Math.round(u * 4) % 2 ? 0.55 : 0.82)) : at; }), tint(0xc8c840, 0.8), MATTER.skin, { two: tint(0xc8c840, 0.6) }),
  ];
}
export function frogDress(bone: Bone): void {
  const root = bone('root')!;
  part(root, 'throat', built('throat', () => mold([piece(ball(0.27, 2), (p) => blend(0xe8c890, BELLY, ss(-0.15, 0.1, p.y)), MATTER.skin, { at: [0, -0.06, -0.02], size: [1.2, 0.9, 0.8] })], { belly: 0.15 })), 0, 0.4, 0.42);
  const skin = (p: THREE.Vector3) => blend(DEEP, GREEN, ss(-0.4, 0, p.y));
  const arm = built('arm', () => mold([
    piece(capsule([[-0.03, 0.06, -0.02], [0.14, -0.12, 0.02], [0.09, -0.37, 0.12]], (t) => 0.11 - 0.05 * t, { n: 4, k: 6 }), skin, MATTER.skin),
    ...paw([0.09, -0.385, 0.13], 0.25, 0.23),
  ]));
  const leg = built('leg', () => mold([
    piece(capsule([[-0.06, 0.02, 0.02], [0.18, 0.06, 0.08], [0.3, -0.04, 0.2]], (t) => 0.17 - 0.07 * t, { n: 4, k: 7, cap: 0.25 }), skin, MATTER.skin),
    piece(capsule([[0.3, -0.04, 0.2], [0.34, -0.22, -0.06], [0.22, -0.37, -0.24]], (t) => 0.095 - 0.045 * t, { n: 4, k: 5 }), skin, MATTER.skin),
    ...paw([0.22, -0.385, -0.23], 0.6, 0.34),
  ]));
  for (const s of [1, -1]) { part(root, s > 0 ? 'armR' : 'armL', arm, s * 0.42, 0.42, 0.34, s); part(root, s > 0 ? 'legR' : 'legL', leg, s * 0.5, 0.42, -0.4, s); }
}

// ── Kẻ Chống Sào: sào tre, khăn quấn gọn, áo tơi lá ──
/** đốt tre: ống có mắt gờ mỗi `step` mét */
function bamboo(y0: number, y1: number, r: number): THREE.BufferGeometry[] {
  const out = [piece(limb([[0, y0, 0], [0, y1, 0]], r, { n: 1, k: 6 }), 0x9a9a4a, 0)];
  for (let y = y0 + 0.08; y < y1; y += 0.74) out.push(piece(hoop(r, 0.018, 'y', 7, 3), 0x5c5a28, 0, { at: [0, y, 0] }), piece(limb([[0, y + 0.015, 0], [0, y + 0.2, 0]], (t) => r + 0.005 * (1 - t), { n: 1, k: 6 }), 0xbab464, 0));
  return out;
}
/** khăn đầu rìu (tâm sọ (0; 0,5; 0) theo xương đầu): chỏm ôm sọ, hai vòng quấn chéo nhau, nút hai tai trước trán; chừa mày và mắt */
export function headwrap(color: number): THREE.BufferGeometry[] {
  const on = (a: number, e: number, k: number): V => { const p = cranium(a, e, k); return [p[0], p[1] + 0.51, p[2]]; };
  const edge = (a: number) => 0.3 - 0.4 * (1 - Math.cos(a)) * 0.5, around = (u: number) => (u - 0.5) * Math.PI * 2;
  // vòng vải bẹt: dày nhất ở giữa, hai mép chui vào lớp dưới; nếp vải chạy chéo
  const band = (lo: number, hi: number, tilt: number, thick: number, k: number) => piece(surf(24, 4, (u, v) => {
    const a = around(u), e = edge(a) + lerp(hi, lo, v) + tilt * Math.sin(a + 0.6);
    return on(a, e, 0.018 + thick * Math.sin(Math.PI * v) ** 0.5);
  }, { wrap: true, deg: 70 }), (p) => tint(color, k + 0.1 * Math.sin(Math.atan2(p.x, p.z) * 4 + p.y * 16)), 0);
  const out = [
    piece(surf(20, 4, (u, v) => { const a = around(u); return on(a, lerp(Math.PI / 2, edge(a) + 0.25, v), lerp(0.07, 0.034, v)); }, { wrap: true }), tint(color, 0.82), 0),
    band(0.26, 0.74, 0.16, 0.034, 0.98), band(-0.04, 0.38, -0.05, 0.05, 1.16),
  ];
  const knot = on(0.42, edge(0.42) + 0.2, 0.1);
  out.push(piece(ball(0.075, 1), tint(color, 1.3), 0, { at: knot, size: [1.1, 0.9, 0.8] }));
  for (const [dx, dy, dz] of [[-0.2, 0.2, 0.05], [0.22, 0.17, 0]]) out.push(piece(limb([knot, [knot[0] + dx * 0.6, knot[1] + dy * 0.4, knot[2] + dz + 0.03], [knot[0] + dx, knot[1] + dy, knot[2] + dz]], (t) => 0.085 * (0.45 + 1.1 * t) * (t >= 1 ? 0.05 : 1 - 0.5 * t * t), { n: 5, k: 5, flat: [1, 0.35] }), tint(color, 1.22), 0));
  return out;
}
/** áo tơi lá: ba tầng lá nhọn quanh vai (theo xương ngực), hở trước bụng khi `open` */
export function leafCape(open: number): THREE.BufferGeometry[] {
  return [[0.5, -0.26, 0.04, 0xa88a46], [0.43, -0.06, 0.17, 0xc4a656], [0.32, 0.12, 0.25, 0xdcc272]].map(([r, y0, y1, c], j) => piece(surf(20, 2, (u, v) => {
    const a = Math.PI * 2 * lerp(open, 1 - open, u), tip = Math.round(u * 20) % 2, k = lerp(0.24, r - (tip ? 0 : 0.05), v ** 0.8);
    return [Math.sin(a) * k * 1.04, lerp(y1, y0 + (tip ? 0 : 0.09), v), Math.cos(a) * k * 0.86];
  }, { deg: 35 }), (p) => tint(c, 0.62 + 0.45 * ss(y0, y1, p.y) + (Math.round(Math.atan2(p.x, p.z) * 7 + j) % 2 ? 0.08 : -0.08)), 0, { two: tint(c, 0.45) }));
}
export function polerDress(bone: Bone): void {
  const add = (b: string, name: string, make: () => THREE.BufferGeometry) => { const o = bone(b); if (o) part(o, name, built(name, make)); };
  add('handslot.r', 'poler_pole', () => mold([
    ...bamboo(-1.1, 1.9, 0.058),
    piece(limb([[0, 1.84, 0], [0, 2.04, 0]], 0.078, { n: 1, k: 10 }), 0x77808c, MATTER.metal),
    ...[-1, 1].map((s) => piece(limb([[0, 1.98, 0], [s * 0.15, 2.1, 0], [s * 0.12, 2.34, 0]], (t) => 0.052 * (1 - t ** 2) + 0.003, { n: 5, k: 5 }), 0xc2ccd6, MATTER.metal)),
    piece(hoop(0.062, 0.022, 'y', 8, 3), 0xa8323e, 0, { at: [0, 1.78, 0] }),
  ], { belly: 0, foot: 0.8 }));
  add('head', 'poler_scarf', () => mold(headwrap(0xa8323e), { belly: 0.15 }));
  add('chest', 'poler_cape', () => mold(leafCape(0.07), { belly: 0.1 }));
}

interface Frog { body: THREE.Group; id: number; leap: Leap | null; lift: number; /** quãng đã nhảy, m */ roll: number; /** giây từ lúc đáp */ wind: number; /** 1 = đang trên không */ mem: number }
const find = (a: Frog, name: string) => a.body.getObjectByName(name)!;
/** Ếch Ương: khuỵu lấy đà, duỗi dài lúc bay, đáp thì bẹp rồi nảy, sau đó ngồi thở phồng họng (lúc đó là lúc đánh). `now` cùng đồng hồ với cú nhảy. */
export function animateFrog(a: Frog, dt: number, t: number, now: number, speed: number): void {
  const root = find(a, 'root'), l = a.leap, air = !!l && now >= l.t0 && now < l.t1, crouch = l && now < l.t0 ? Math.min(1, 1 - (l.t0 - now) / 0.5) : 0;
  if (air) a.mem = 1; else if (a.mem) { a.mem = 0; a.wind = 0; } else a.wind += dt;
  const u = air ? (now - l!.t0) / (l!.t1 - l!.t0) : 0, land = a.wind < 1 ? Math.exp(-6.5 * a.wind) * Math.cos(a.wind * 17) : 0, pant = a.wind < 1.6 ? Math.min(1, a.wind * 4) : 0;
  // đi thì nhảy cóc từng nhịp ngắn
  a.roll += speed * dt;
  const hop = !l && speed > 0.25 ? Math.abs(Math.sin(a.roll * 1.9)) : 0, breath = Math.sin(t * (pant ? 9 : 2.6) + a.id);
  const tall = 1 - crouch * 0.3 - land * 0.32 + (air ? 0.16 * Math.sin(Math.PI * Math.min(1, u * 1.6)) : 0) + breath * 0.02 + hop * 0.06;
  root.scale.set(1 / Math.sqrt(tall), tall, (1 / Math.sqrt(tall)) * (air ? 1.08 : 1));
  root.position.y = hop * 0.28;
  // ngẩng lúc bật, chúi lúc rơi
  root.rotation.x = air ? -0.5 + u * 0.95 : -hop * 0.12 - crouch * 0.08;
  const kick = air ? Math.min(1, u * 6) * (1 - 0.45 * u) : hop * 0.5, k = damp(28, dt);
  for (const s of ['L', 'R']) {
    const leg = find(a, `leg${s}`), arm = find(a, `arm${s}`);
    leg.rotation.x += (kick * 1.5 - leg.rotation.x) * k; arm.rotation.x += ((air ? -0.9 + u * 0.7 : -hop * 0.4) - arm.rotation.x) * k;
  }
  find(a, 'throat').scale.setScalar(1 + (air ? 0 : pant ? 0.55 * (0.5 + 0.5 * breath) : 0.12 * (0.5 + 0.5 * breath)) + crouch * 0.7);
}
