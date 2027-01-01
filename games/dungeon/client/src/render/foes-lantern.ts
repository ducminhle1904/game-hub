// Hình và chuyển động của quái Đường Rước Đèn: thiêu thân xương (không xương cốt), bễ thổi của Kẻ Thổi Đèn, đôi tay dài của Bóng Dài.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import { longReach } from '../../../shared/lantern.ts';
import { ACT } from '../../../shared/types.ts';
import { MATTER } from './actor-material.ts';
import type { Actor } from './actors.ts';
import { ball, blend, capsule, hoop, lathe, limb, mold, piece, ss, surf, tint, type V } from './mold.ts';
import { LAMP } from './stage-lantern.ts';

const BRASS = 0xd8a448, LEATHER = 0x8a4230, WOOD = 0x5a3820, SHADOW = 0x2a1650, SHADOW2 = 0x4c2c86;
const brass = (g: THREE.BufferGeometry, o: Parameters<typeof piece>[3] = {}) => piece(g, BRASS, MATTER.metal, o);

// ── Thiêu thân ──
let body: THREE.BufferGeometry | null = null, wing: THREE.BufferGeometry | null = null;
export function mothBody(): THREE.BufferGeometry {
  if (body) return body;
  const FUR = 0xd8ccd8, DUST = 0x8a68a8;
  /** khối lông: mặt gợn thành chùm */
  const fluff = (r: number, detail: number): THREE.BufferGeometry => {
    const g = ball(r, detail), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.09 * Math.sin((x / r) * 9) * Math.sin((y / r) * 8 + 1) * Math.sin((z / r) * 10 + 2); p.setXYZ(i, x * k, y * k, z * k); }
    return g;
  };
  const out = [
    piece(fluff(0.165, 2), FUR, MATTER.hair, { at: [0, 0, 0.14], size: [1, 0.95, 1] }),
    piece(fluff(0.135, 1), DUST, MATTER.hair, { at: [0, 0.01, -0.06] }),
    // bụng đốt tròn thuôn dần
    ...[[0.115, -0.2, -0.03], [0.096, -0.32, -0.045], [0.078, -0.42, -0.058]].map(([r, z, y], i) => piece(ball(r, 1), i % 2 ? FUR : DUST, MATTER.hair, { at: [0, y, z], size: [1, 0.92, 0.95] })),
    piece(ball(0.08, 2), 0xffc060, 0.7, { at: [0, -0.072, -0.52], size: [1, 1, 1.15] }),
  ];
  for (const s of [-1, 1]) {
    out.push(
      piece(ball(0.062, 1), 0xffb040, 0.55, { at: [s * 0.085, 0.04, 0.27] }),
      piece(ball(0.018, 0), 0xfff4d0, 0.8, { at: [s * 0.07, 0.065, 0.325] }),
    );
    // râu lông chim: sống cong và hai hàng tơ
    const stem = new THREE.CatmullRomCurve3([[0.05, 0.13, 0.22], [0.13, 0.33, 0.33], [0.29, 0.39, 0.4]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z)));
    out.push(piece(limb(stem.points.map((p): V => [p.x, p.y, p.z]), 0.012, { n: 5, k: 3 }), FUR, MATTER.hair));
    for (let i = 1; i <= 4; i++) for (const d of [-1, 1]) {
      const p = stem.getPointAt(i / 4.4), len = 0.085 * Math.sin((i / 5) * Math.PI) + 0.02;
      out.push(piece(limb([[p.x, p.y, p.z], [p.x + s * len * 0.35, p.y + len * 0.3, p.z + d * len]], (t) => 0.011 * (1 - t) + 0.002, { n: 1, k: 3 }), 0xe8d0f0, MATTER.hair));
    }
    for (const [z, fz] of [[0.14, 0.24], [0, 0.02], [-0.1, -0.22]]) out.push(piece(limb([[s * 0.08, -0.08, z], [s * 0.2, -0.16, (z + fz) / 2], [s * 0.22, -0.27, fz]], (t) => 0.022 - t * 0.016, { n: 3, k: 3 }), DUST, MATTER.hair));
  }
  return (body = mold(out, { belly: 0.3, foot: 0.8 }));
}
/** cánh phải, gốc ở khớp: hai thuỳ mềm, nhạt dần sáng ra rìa, có mắt và gân */
function wingGeo(): THREE.BufferGeometry {
  if (wing) return wing;
  const lobe = (rim: [number, number][], root: [number, number], eye: [number, number, number], y: number) => {
    const curve = new THREE.CatmullRomCurve3(rim.map(([x, z]) => new THREE.Vector3(x, 0, z))), NU = 15, NV = 4;
    const at = (u: number, v: number): V => {
      const p = curve.getPoint(u), j = Math.round(u * NU), tear = v > 0.99 && j % 3 === 1 && j > 3 && j < NU - 3 ? 0.9 : 1, k = v * tear;
      return [root[0] + (p.x - root[0]) * k, y + 0.05 * Math.sin(v * Math.PI) - 0.015 * v * v, root[1] + (p.z - root[1]) * k];
    };
    const dye = (q: THREE.Vector3) => {
      const d = Math.hypot(q.x - root[0], q.z - root[1]) / 0.8, e = Math.hypot(q.x - eye[0], q.z - eye[1]) / eye[2];
      if (e < 0.42) return new THREE.Color(0xffe0a0);
      if (e < 0.75) return new THREE.Color(0x2a1448);
      if (e < 1) return new THREE.Color(0xe8c8ff);
      return blend(0x5a3890, 0xd8b8ff, ss(0.15, 1, d));
    };
    return [
      piece(surf(NU, NV, at, { deg: 180 }), dye, 0.11, { two: dye }),
      ...[0.25, 0.55, 0.8].map((u) => piece(limb([0.05, 0.4, 0.75, 0.93].map((v): V => { const p = at(u, v); return [p[0], p[1] + 0.008, p[2]]; }), (t) => 0.011 * (1 - t) + 0.002, { n: 3, k: 3 }), 0xcab0e8, MATTER.hair)),
      piece(limb([0, 0.25, 0.5, 0.75, 1].map((v) => at(0, v)), (t) => 0.026 * (1 - t) + 0.004, { n: 5, k: 3 }), 0xe8dcee, MATTER.hair),
    ];
  };
  return (wing = mold([
    ...lobe([[0.06, 0.2], [0.42, 0.42], [0.82, 0.36], [0.76, 0.12], [0.56, -0.02], [0.2, -0.05]], [0.02, 0.03], [0.55, 0.19, 0.125], 0.006),
    ...lobe([[0.24, -0.03], [0.52, -0.14], [0.52, -0.35], [0.34, -0.46], [0.16, -0.32], [0.05, -0.13]], [0.02, -0.02], [0.33, -0.26, 0.085], -0.006),
  ], { belly: 0, foot: 1 }));
}
type Part = (g: THREE.BufferGeometry) => THREE.Mesh;
export function dressMoth(part: Part, root: THREE.Object3D): void {
  for (const s of [1, -1]) {
    const w = part(wingGeo()); w.name = s > 0 ? 'wingR' : 'wingL';
    w.position.set(s * 0.09, 0.05, -0.02); w.scale.x = s; root.add(w);
  }
}

// ── Kẻ Thổi Đèn: bễ da ôm trước ngực, vòi loe đồng ngậm than đỏ, mũ nón đỏ ──
let bellows: THREE.BufferGeometry | null = null, cap: THREE.BufferGeometry | null = null;
function bellowsGeo(): THREE.BufferGeometry {
  if (bellows) return bellows;
  // khối tiện quanh trục Y rồi lật cho trục chạy theo +Z
  const along: V = [Math.PI / 2, 0, 0];
  const folds: [number, number][] = [[0.22, -0.2]];
  for (let i = 0; i < 4; i++) { const z = -0.2 + i * 0.12, r = 0.35 - i * 0.015; folds.push([r - 0.02, z + 0.03], [r, z + 0.06], [r - 0.11, z + 0.12]); }
  const disc: [number, number][] = [[0, -0.05], [0.29, -0.05], [0.32, 0], [0.29, 0.045], [0, 0.05]];
  return (bellows = mold([
    piece(lathe(folds, 14, 55), (p) => tint(LEATHER, 0.72 + 1.6 * Math.max(0, Math.hypot(p.x, p.y) - 0.23)), MATTER.leather, { rot: along, size: [1.1, 1, 1] }),
    ...[-0.24, 0.31].flatMap((z) => [
      piece(lathe(disc, 10), WOOD, MATTER.leather, { at: [0, 0, z], rot: along, size: [1.1, 1, 1] }),
      brass(hoop(0.315, 0.03, 'z', 14, 3), { at: [0, 0, z], size: [1.1, 1, 1] }),
    ]),
    brass(limb([[0, 0, 0.33], [0, 0.02, 0.5], [0, 0.045, 0.68], [0, 0.06, 0.8]], 0.085, { n: 6, k: 8 })),
    ...[0.4, 0.66].map((z) => brass(hoop(0.095, 0.022, 'z', 8, 3), { at: [0, z * 0.09 - 0.02, z] })),
    // miệng loe
    brass(lathe([[0.085, 0], [0.11, 0.07], [0.17, 0.13], [0.27, 0.17], [0.24, 0.175], [0.14, 0.13], [0.06, 0.04]], 12, 60), { at: [0, 0.06, 0.76], rot: along }),
    brass(hoop(0.262, 0.022, 'z', 14, 3), { at: [0, 0.06, 0.932] }),
    piece(ball(0.12, 1), (p) => blend(0xffd060, 0xe8401c, ss(0.02, 0.1, Math.hypot(p.x, p.y - 0.06))), 0.6, { at: [0, 0.06, 0.86], size: [1, 1, 0.45] }),
  ], { belly: 0.25, foot: 0.85 }));
}
function capGeo(): THREE.BufferGeometry {
  if (cap) return cap;
  // chóp mềm: gập dần ra sau, đầu rủ xuống
  const spine = new THREE.CatmullRomCurve3([[0, 0.84, -0.14], [0, 1.18, -0.18], [0, 1.48, -0.34], [0, 1.54, -0.66], [0, 1.32, -0.88]].map((p) => new THREE.Vector3(...(p as V))));
  const cone = limb(spine.points.map((p): V => [p.x, p.y, p.z]), (t, a) => (0.74 * (1 - t) ** 0.85 + 0.03) * (1 + 0.035 * Math.sin(a * 7) * (1 - t)), { n: 10, k: 12 });
  const nape = (u: number, v: number): V => {
    const a = Math.PI + (u - 0.5) * 2.7, r = (0.75 + 0.1 * Math.sin(Math.min(1, v * 1.4) * Math.PI) - 0.14 * v * v) * (1 + 0.035 * Math.sin(u * 31) * v);
    return [Math.sin(a) * r * 0.96, 0.84 - v * (0.66 - 0.12 * Math.abs(u - 0.5)), Math.cos(a) * r - 0.04];
  };
  return (cap = mold([
    piece(surf(9, 4, nape), (p) => blend(0x5c1828, 0x96283a, ss(0.2, 0.8, p.y)), MATTER.cloth, { two: 0x3a0e1a }),
    piece(cone, (p) => blend(0x74202c, 0xc43c48, ss(0.85, 1.5, p.y)), MATTER.cloth),
    brass(hoop(0.77, 0.06, 'y', 20, 3), { at: [0, 0.86, -0.14], rot: [-0.16, 0, 0] }),
    brass(ball(0.09, 1), { at: [0, 1.0, 0.57], size: [1, 1.2, 0.6] }),
    brass(ball(0.085, 0), { at: [0, 1.29, -0.9] }),
  ], { belly: 0.25, foot: 0.85 }));
}
export function dressBlower(bone: (n: string) => THREE.Object3D | undefined, part: Part): void {
  const b = part(bellowsGeo()); b.name = 'bellows'; b.position.set(0, 0.02, 0.34);
  bone('chest')?.add(b);
  bone('head')?.add(part(capGeo()));
}

// ── Bóng Dài: hai cánh tay bóng tối mọc từ vai, dài đúng bằng tầm đánh ──
let arm: THREE.BufferGeometry | null = null, crown: THREE.BufferGeometry | null = null;
/** cánh tay dài đúng 1 m dọc +Z từ vai (đầu vuốt ở 1,06), bàn tay ba vuốt */
function armGeo(): THREE.BufferGeometry {
  if (arm) return arm;
  const skin = (p: THREE.Vector3) => blend(SHADOW, 0x6a40b0, ss(0.1, 1, p.z));
  const out = [
    // bắp tay và cẳng tay phình ở giữa, thon ở khớp
    piece(limb([[0, 0, 0], [0.035, -0.035, 0.22], [0.06, -0.06, 0.45]], (t) => 0.115 - t * 0.055 + 0.03 * Math.sin(t * Math.PI), { n: 5, k: 8 }), skin),
    piece(limb([[0.06, -0.06, 0.45], [0.035, -0.08, 0.63], [0, -0.1, 0.82]], (t) => 0.056 + 0.04 * Math.sin(Math.min(1, t * 1.3) * Math.PI) ** 2, { n: 5, k: 8 }), skin),
    piece(ball(0.078, 0), SHADOW2, 0, { at: [0.06, -0.06, 0.45] }),
    piece(ball(0.09, 0), SHADOW2, 0, { at: [0, -0.1, 0.84], size: [1.25, 0.7, 1] }),
  ];
  for (const x of [-0.11, 0, 0.11]) out.push(
    piece(limb([[x * 0.5, -0.1, 0.85], [x * 1.25, -0.1, 0.92], [x * 1.5, -0.14, 0.97]], (t) => 0.042 - t * 0.014, { n: 2, k: 5 }), SHADOW2),
    piece(ball(0.034, 0), SHADOW2, 0, { at: [x * 1.5, -0.14, 0.97] }),
    piece(limb([[x * 1.5, -0.14, 0.97], [x * 1.62, -0.165, 1.03], [x * 1.6, -0.25, 1.06]], (t) => 0.03 * (1 - t) + 0.002, { n: 4, k: 4 }), (p) => blend(0x7a50c8, 0xeac8ff, ss(-0.14, -0.23, p.y)), 0.5),
  );
  return (arm = mold(out, { belly: 0.25, foot: 0.85 }));
}
/** bờm khói và cặp sừng xoắn, gắn đầu */
function crownGeo(): THREE.BufferGeometry {
  if (crown) return crown;
  const out: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const path: V[] = [[s * 0.28, 0.76, 0], [s * 0.62, 0.98, -0.08], [s * 0.72, 1.32, -0.06], [s * 0.54, 1.6, 0.12]];
    out.push(piece(limb(path, (t, a) => (0.125 * (1 - t) ** 0.85 + 0.004) * (1 + 0.2 * Math.cos(a * 3 + s * t * 17)), { n: 11, k: 7, deg: 60 }),
      (p) => { const k = ss(1.18, 1.56, p.y); return k > 0.5 ? blend(0x7a48c0, 0xe0c0ff, k * 2 - 1) : blend(SHADOW, 0x7a48c0, k * 2); }, MATTER.bone));
    out.push(piece(capsule([[s * 0.5, 1.55, 0.15], [s * 0.54, 1.6, 0.12]], 0.018, { n: 1, k: 4 }), 0xe0c0ff, 0.6));
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 4 - 0.5) * 2.1, x = Math.sin(a), top = 0.84 - Math.abs(x) * 0.22 + (i % 2) * 0.06, w = i % 2 ? 0.1 : -0.1;
    out.push(piece(limb([[x * 0.3, top, -0.28], [x * 0.48 + w * 0.4, top + 0.06, -0.52], [x * 0.56 - w * 0.5, top - 0.18, -0.7], [x * 0.6 + w * 0.3, top - 0.34 + (i % 3) * 0.07, -0.82]],
      (t) => 0.17 * (1 - t) ** 0.7 * (1 + 0.15 * Math.sin(t * 11)) + 0.003, { n: 6, k: 5 }), (p) => blend(SHADOW2, 0x9a6ae0, ss(-0.4, -0.95, p.z)), i % 2 ? MATTER.hair : MATTER.cloth));
  }
  return (crown = mold(out, { belly: 0.2, foot: 0.85 }));
}
let yoke: THREE.BufferGeometry | null = null;
/** hai khối vai chờm lên xương đòn và bả vai, gắn ngực; đầu ngoài bọc gốc tay, sắc xám xương chuyển dần sang tím tối của tay */
function yokeGeo(): THREE.BufferGeometry {
  if (yoke) return yoke;
  const dye = (p: THREE.Vector3) => blend(0x8c7cb0, SHADOW, ss(0.08, 0.38, Math.abs(p.x)));
  return (yoke = mold([-1, 1].flatMap((s) => [
    piece(limb([[s * 0.03, 0.08, 0.04], [s * 0.2, 0.23, 0], [s * 0.42, 0.34, -0.06]], (t) => 0.045 + 0.13 * ss(0, 1, t), { n: 4, k: 7 }), dye, MATTER.bone),
    piece(ball(0.185, 1), dye, MATTER.bone, { at: [s * 0.42, 0.34, -0.06], size: [1, 0.95, 0.95] }),
    // tấm bả vai
    piece(limb([[s * 0.4, 0.33, -0.1], [s * 0.26, 0.18, -0.2], [s * 0.12, -0.04, -0.18]], (t) => 0.13 * (1 - t) + 0.008, { n: 3, k: 5, flat: [1, 0.55] }), dye, MATTER.bone),
  ]), { belly: 0.2, foot: 0.85 }));
}
export function dressLongarm(bone: (n: string) => THREE.Object3D | undefined, part: Part, root: THREE.Object3D): void {
  for (const s of [-1, 1]) { const a = part(armGeo()); a.name = s < 0 ? 'armL' : 'armR'; a.position.set(s * 0.42, 1.15, 0); a.userData.side = s; root.add(a); }
  bone('head')?.add(part(crownGeo()));
  bone('chest')?.add(part(yokeGeo()));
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
