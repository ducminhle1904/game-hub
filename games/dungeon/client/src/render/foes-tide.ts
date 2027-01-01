// Quái của Giếng Ngập: Cá Xương và Cụ Rùa dựng bằng code (không xương), đồ nghề của Thợ Kéo Chài gắn lên xương của lính.
// Hình nặn bằng mold.ts; màu đỉnh 4 kênh, alpha là loại bề mặt hoặc độ tự sáng.
import * as THREE from 'three';
import { damp, rng } from '@hub/core/math.ts';
import { MATTER } from './actor-material.ts';
import { ball, blend, bump, capsule, crease, hoop, lerp, limb, mold, piece, ss, surf, tint, type V } from './mold.ts';

const BONE = 0xe4d8b4, BONE2 = 0xab9a72, DARK = 0x241d1a, FIN = 0x2f9a90, STONE = 0x6f8580, STONE2 = 0x9db2a4, SHELL = 0x27403a, MOSS = 0x5d9a48, STRAW = 0xd8b25a, ROPE = 0xb08a50, IRON = 0x9aa6b6, GLOW = 0x9ffff0;
/** da Cụ Rùa: rêu xám đậm hơn mai, vảy, bụng sáng; mỏ và vuốt ngà */
const HIDE = 0x2e3c2c, SCALE = 0x4a5a3a, UNDER = 0xa8a878, HORN = 0xeadcb0;
const scale = (at: V, r: number, k = 1) => piece(ball(r, 0), tint(SCALE, k), MATTER.skin, { at, size: [1, 0.55, 1] });
const cache = new Map<string, THREE.BufferGeometry>();
function built(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) { cache.set(key, (g = make())); g.computeBoundingSphere(); }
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
const fromZ = (a: number, b: number) => (p: THREE.Vector3) => blend(BONE2, BONE, ss(a, b, p.y));

/** màng vây: mép gốc `root(u)`, mép ngoài `edge(u)` rách răng cưa, ba gân xương */
function fin(root: (u: number) => V, edge: (u: number) => V): THREE.BufferGeometry[] {
  const cut = [1, 0.74, 0.94, 0.68, 1, 0.8, 0.92, 0.7, 0.96];
  const at = (u: number, v: number): V => { const a = root(u), b = edge(u), k = v * cut[Math.round(u * 8)]; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; };
  const web = surf(8, 2, at, { deg: 60 });
  const shade = new Map<string, number>();
  for (let j = 0; j <= 2; j++) for (let i = 0; i <= 8; i++) shade.set(at(i / 8, j / 2).map((x) => x.toFixed(3)).join(), j / 2);
  const key = (p: THREE.Vector3) => [p.x, p.y, p.z].map((x) => x.toFixed(3)).join();
  return [
    piece(web, (p) => tint(FIN, 0.45 + 0.75 * (shade.get(key(p)) ?? 0.5)), 0.12, { two: tint(FIN, 0.6) }),
    ...[0, 0.5, 1].map((u) => piece(limb([at(u, 0), at(u, 0.55), at(u, 1)], (t) => 0.022 * (1 - t) + 0.005, { n: 2, k: 3 }), BONE2, MATTER.bone)),
  ];
}
/** răng cong nhọn từ a, ngọn ở b */
const fang = (a: V, b: V, r: number) => piece(limb([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(a[2], b[2]) + 0.035], b], (t) => r * (1 - t) + 0.002, { n: 2, k: 4 }), 0xfff4d8, MATTER.bone);

// ── Cá Xương: đầu thuôn há hàm, xương sống uốn, sườn cong, vây màng ──
/** tiết diện đầu theo chiều dài: [z, nửa rộng, đáy, đỉnh] */
const HEAD: [number, number, number, number][] = [[0.22, 0.05, 0.44, 0.56], [0.34, 0.25, 0.3, 0.72], [0.55, 0.33, 0.26, 0.76], [0.76, 0.27, 0.3, 0.69], [0.96, 0.18, 0.32, 0.56], [1.1, 0.1, 0.33, 0.47], [1.16, 0.01, 0.38, 0.42]];
const headAt = (v: number, a: number, k = 0): V => {
  const x = v * (HEAD.length - 1), i = Math.min(HEAD.length - 2, Math.floor(x)), t = x - i, [z, w, lo, hi] = HEAD[i].map((q, n) => lerp(q, HEAD[i + 1][n], t));
  const s = Math.sin(a), c = Math.cos(a);
  return [s * (w + k), (lo + hi) / 2 + c * ((hi - lo) / 2 + k) * (c < 0 ? 0.8 : 1), z];
};
export const eelBody = (): THREE.BufferGeometry => built('eel', () => {
  const socket = (p: THREE.Vector3) => bump(p.z - 0.8, 0.11) * bump(p.y - 0.55, 0.1) * ss(0.08, 0.16, Math.abs(p.x));
  const out = [
    // đầu: v chạy từ gáy ra mõm, hốc mắt và đỉnh đầu đổi độ sáng
    piece(surf(14, 11, (u, v) => headAt(v, (u - 0.5) * Math.PI * 2), { wrap: true, deg: 70 }), (p) => blend(BONE2, BONE, ss(0.4, 0.7, p.y)).multiplyScalar(1 - 0.85 * Math.min(1, socket(p) * 1.5)), MATTER.bone),
  ];
  for (const s of [-1, 1]) {
    out.push(
      piece(ball(0.075, 1), GLOW, 1, { at: [s * 0.215, 0.555, 0.82], size: [0.8, 0.9, 1] }),
      // gờ mày
      piece(limb([[s * 0.06, 0.66, 0.96], [s * 0.24, 0.68, 0.86], [s * 0.34, 0.62, 0.66]], (t) => 0.012 + 0.022 * bump(t - 0.5, 0.35), { n: 5, k: 4 }), BONE, MATTER.bone),
      // hai khe mang
      ...[0, 1].map((i) => piece(limb([headAt(0.3 - i * 0.12, s * 0.6, 0.004), headAt(0.34 - i * 0.12, s * 1.5, 0.008), headAt(0.3 - i * 0.12, s * 2.3, 0.004)], (t) => 0.026 * bump(t - 0.5, 0.35) + 0.004, { n: 4, k: 3 }), DARK, 0)),
    );
    for (let i = 0; i < 3; i++) { const v = 0.6 + i * 0.11, a = headAt(v, s * 2.15); out.push(fang([a[0] * 0.96, a[1] + 0.02, a[2]], [a[0], a[1] - 0.12 + i * 0.008, a[2] + 0.02], 0.028)); }
  }
  // xương sống có đốt, sườn mảnh cong đều
  out.push(piece(limb([[0, 0.5, 0.3], [0, 0.58, 0.04], [0, 0.46, -0.31]], (t) => 0.055 + 0.022 * Math.abs(Math.sin(t * 16)), { n: 10, k: 5 }), BONE2, MATTER.bone));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const z = 0.2 - i * 0.14, w = 0.32 - i * 0.032, y = 0.55 - i * 0.012;
    out.push(piece(limb([[0, y, z], [s * w * 0.8, y + 0.03, z - 0.04], [s * w, y - 0.18, z - 0.08], [s * w * 0.6, y - 0.36 + i * 0.02, z - 0.12]], (t) => 0.03 * (1 - 0.65 * t), { n: 6, k: 4 }), fromZ(0.2, 0.55), MATTER.bone));
  }
  // vây lưng và hai vây ngực
  out.push(...fin((u) => [0, 0.6, lerp(0.34, -0.18, u)], (u) => [0, 0.9 + 0.2 * Math.sin(u * 2.4 + 0.5), lerp(0.12, -0.5, u)]));
  for (const s of [-1, 1]) out.push(...fin((u) => [s * 0.27, 0.42, lerp(0.48, 0.2, u)], (u) => [s * (0.62 + 0.14 * Math.sin(u * 2.6)), 0.24, lerp(0.34, -0.22, u)]));
  return mold(out, { foot: 0.75 });
});
export function eelDress(bone: Bone): void {
  const root = bone('root')!;
  part(root, 'jaw', built('eel.jaw', () => {
    const out = [piece(limb([[-0.23, 0.05, 0.02], [-0.18, -0.03, 0.3], [0, -0.07, 0.56], [0.18, -0.03, 0.3], [0.23, 0.05, 0.02]], (t) => 0.036 + 0.028 * bump(t - 0.5, 0.25), { n: 8, k: 5 }), fromZ(-0.1, 0.04), MATTER.bone)];
    for (const s of [-1, 1]) for (const [x, y, z] of [[0.18, -0.02, 0.32], [0.12, -0.04, 0.44], [0.04, -0.06, 0.53]]) out.push(fang([s * x, y, z], [s * x * 1.05, y + 0.12, z + 0.02], 0.027));
    return mold(out);
  }), 0, 0.26, 0.55);
  const tail = part(root, 'tail', built('eel.tail', () => {
    const out = [piece(limb([[0, 0, 0], [0, 0.04, -0.3], [0, 0, -0.6]], (t) => (0.065 - 0.035 * t) * (1 + 0.3 * Math.abs(Math.sin(t * 14))), { n: 10, k: 5 }), BONE2, MATTER.bone)];
    for (let i = 0; i < 3; i++) { const z = -0.12 - i * 0.16; for (const s of [1, -1]) out.push(piece(limb([[0, 0.02, z], [0, s * 0.11, z - 0.04], [0, s * (0.2 - i * 0.035), z - 0.13]], (t) => 0.026 * (1 - t) + 0.002, { n: 3, k: 4 }), BONE, MATTER.bone)); }
    return mold(out, { belly: 0.15 });
  }), 0, 0.46, -0.3);
  part(tail, 'fin', built('eel.fin', () => mold([-1, 1].flatMap((s) => fin((u) => [0, s * 0.02, lerp(0.04, -0.06, u)], (u) => [0, s * lerp(0.4, 0.07, u), lerp(-0.34, -0.22, u) - 0.1 * Math.sin(u * 3.1)])), { belly: 0 })), 0, 0, -0.55);
}

// ── Cụ Rùa Đội Bia: mai đá ghép tấm, bia trán vòm, đầu mỏ quặp ──
/** cao của mặt mai tại (x, z) */
const dome = (x: number, z: number, k = 0) => 0.7 + (0.95 + k) * Math.sqrt(Math.max(0, 1 - (x / 1.5) ** 2 - (z / 1.77) ** 2));
export const turtleBody = (): THREE.BufferGeometry => built('turtle', () => {
  const rand = rng(57);
  const out = [
    piece(surf(24, 6, (u, v) => { const a = (u - 0.5) * Math.PI * 2, r = Math.sin(v * Math.PI / 2), x = Math.sin(a) * 1.5 * r, z = Math.cos(a) * 1.77 * r; return [x, dome(x, z, -0.05), z]; }, { wrap: true }), SHELL, 0),
    // vành mai và bụng
    piece(hoop(1.46, 0.17, 'y', 26, 5), (p) => blend(STONE, STONE2, ss(-0.1, 0.16, p.y - 0.72)), MATTER.bone, { at: [0, 0.72, 0], size: [1, 1, 1.19] }),
    piece(ball(1.2, 1), (p) => blend(DARK, 0x7c6c4c, ss(0.25, 0.75, p.y)), 0, { at: [0, 0.72, 0], size: [1.05, 0.34, 1.22] }),
    piece(capsule([[0, 0.8, -1.6], [0.08, 0.5, -2.0], [-0.04, 0.42, -2.34]], (t) => 0.24 * (1 - t * 0.85), { n: 5, k: 5 }), BONE2, MATTER.skin),
  ];
  // ổ chân và ổ cổ: da dồn nếp dưới vành mai
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) out.push(piece(ball(0.5, 0), HIDE, MATTER.skin, { at: [x * 1.02, 0.66, z * 0.98], size: [1.1, 0.72, 1.1] }));
  // tấm lục giác: lưới tổ ong chiếu lên mai, giữa các tấm chừa rãnh
  const R = 0.43;
  for (let q = -4; q <= 4; q++) for (let r = -4; r <= 4; r++) {
    const cx = R * 1.5 * q, cz = R * Math.sqrt(3) * (r + q / 2);
    if ((cx / 1.28) ** 2 + (cz / 1.52) ** 2 > 1) continue;
    const tone = 0.8 + rand() * 0.55;
    out.push(piece(surf(6, 3, (u, v) => {
      const a = u * Math.PI * 2, f = [0.93, 0.82, 0.5, 0][Math.round(v * 3)];
      let x = cx + Math.cos(a) * R * f, z = cz + Math.sin(a) * R * f;
      const e = Math.hypot(x / 1.45, z / 1.72); if (e > 1) { x /= e; z /= e; }
      return [x, dome(x, z, [-0.06, 0.07, 0.1, 0.11][Math.round(v * 3)]), z];
    }, { wrap: true, deg: 38 }), (p) => tint(0x4c7668, tone * (0.72 + 0.4 * ss(0, 0.09, p.y - dome(p.x, p.z)))), MATTER.bone));
  }
  // rêu mềm đọng ở rãnh, gai xương cong quanh mép
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2, x = Math.sin(a) * 1.18, z = Math.cos(a) * 1.4, y = dome(x, z);
    out.push(piece(limb([[x, y - 0.1, z], [x * 1.2, y + 0.24, z * 1.18], [x * 1.23, y + 0.52, z * 1.19]], (t) => 0.17 * (1 - t) ** 0.8 + 0.006, { n: 4, k: 5 }), (p) => blend(BONE2, 0xf4ead0, ss(y, y + 0.45, p.y)), MATTER.bone));
    if (i % 3 === 2) continue;
    const b = a + 0.35, mx = Math.sin(b) * 1.02, mz = Math.cos(b) * 1.2;
    const moss = crease(new THREE.IcosahedronGeometry(0.22, 1), 180), mp = moss.attributes.position;
    for (let n = 0; n < mp.count; n++) { const k = 1 + 0.12 * Math.sin(mp.getX(n) * 31 + mp.getY(n) * 23 + mp.getZ(n) * 17); mp.setXYZ(n, mp.getX(n) * k, mp.getY(n) * k, mp.getZ(n) * k); }
    out.push(piece(moss, (p) => tint(MOSS, 0.75 + 0.5 * ss(-0.02, 0.07, p.y - dome(p.x, p.z, 0.05))), 0, { at: [mx, dome(mx, mz, 0.05), mz], rot: [mz * 0.35, b, -mx * 0.35], size: [1.35 - (i % 3) * 0.2, 0.4, 1.15] }));
  }
  // ── bia đá: đế, thân trán vòm, chữ sáng và mây ──
  const slab = (w: number, y0: number, y1: number, arch: number, d: number, bev: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w, y0); s.lineTo(w, y0); s.lineTo(w, y1); s.bezierCurveTo(w, y1 + arch * 0.75, w * 0.4, y1 + arch, 0, y1 + arch); s.bezierCurveTo(-w * 0.4, y1 + arch, -w, y1 + arch * 0.75, -w, y1); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d - bev * 2, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 5 });
    return crease(g.translate(0, 0, -(d - bev * 2) / 2), 50);
  };
  const shade = (p: THREE.Vector3) => tint(STONE, 0.75 + 0.4 * ss(1.7, 3.7, p.y));
  out.push(
    piece(slab(0.68, 1.56, 1.84, 0.04, 0.6, 0.07), STONE2, MATTER.bone, { at: [0, 0, -0.15] }),
    piece(slab(0.48, 1.8, 3.1, 0.55, 0.28, 0.05), shade, MATTER.bone, { at: [0, 0, -0.15] }),
    // gờ nổi viền trán bia
    piece(limb([[-0.52, 1.86, -0.15], [-0.52, 3.06, -0.15], [-0.34, 3.52, -0.15], [0, 3.68, -0.15], [0.34, 3.52, -0.15], [0.52, 3.06, -0.15], [0.52, 1.86, -0.15]], 0.075, { n: 16, k: 4 }), STONE2, MATTER.bone),
    piece(ball(0.12, 1), GLOW, 0.4, { at: [0, 3.78, -0.15] }),
  );
  for (const s of [-1, 1]) {
    const z = -0.15 + s * 0.15;
    // hoa văn mây cuộn hai bên, ở trán bia
    for (const m of [-1, 1]) {
      const pts: V[] = [[m * 0.02, 3.2, z]];
      for (let i = 0; i <= 7; i++) { const a = -1.6 + i * 0.68, r = 0.15 * (1 - i / 11); pts.push([m * (0.22 + Math.cos(a) * r), 3.27 + Math.sin(a) * r, z]); }
      out.push(piece(limb(pts, (t) => 0.04 * (1 - 0.6 * t), { n: 10, k: 3 }), 0xd6e6d4, MATTER.bone));
    }
    // chữ khắc: mỗi chữ ba nét
    for (let i = 0; i < 3; i++) for (const x of [-0.19, 0.19]) {
      const y = 2.08 + i * 0.36;
      const stroke = (dx: number, dy: number, len: number, rot: number) => out.push(piece(capsule([[-len / 2, 0, 0], [len / 2, 0, 0]], 0.022, { n: 2, k: 3, cap: 0.4 }), GLOW, 0.7, { at: [x + dx, y + dy, z - s * 0.008], rot: [0, 0, rot] }));
      stroke(0, 0.07 + rand() * 0.02, 0.22, (rand() - 0.5) * 0.25);
      stroke((rand() - 0.5) * 0.08, -0.02, 0.2, Math.PI / 2 + (rand() - 0.5) * 0.3);
      stroke((rand() - 0.5) * 0.06, -0.08, 0.17, (rand() - 0.5) * 1.4);
    }
  }
  return mold(out, { foot: 0.68 });
});
export function turtleDress(bone: Bone): void {
  const root = bone('root')!;
  part(root, 'head', built('turtle.head', () => {
    const skin = (p: THREE.Vector3) => blend(UNDER, HIDE, ss(0.06, 0.3, p.y));
    const skull = crease(new THREE.IcosahedronGeometry(0.5, 2), 180), p = skull.attributes.position;
    // hốc mắt lõm, mõm thu về trước
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), eye = bump(Math.abs(x) - 0.3, 0.12) * bump(y - 0.1, 0.11) * ss(0.1, 0.35, z), front = ss(0, 0.5, z);
      p.setXYZ(i, x * (1 - 0.28 * front), y * (0.86 - 0.16 * front) - 0.09 * eye * y, z * 1.12 - 0.1 * eye);
    }
    const out = [
      piece(limb([[0, -0.02, -0.55], [0, 0, 0], [0, 0.08, 0.4], [0, 0.23, 0.85]], (t) => 0.46 - 0.18 * t + 0.035 * Math.abs(Math.sin(t * 14)), { n: 10, k: 8 }), (q) => blend(UNDER, HIDE, ss(-0.2, 0.1, q.y - Math.max(0, q.z) * 0.25)).multiplyScalar(0.8 + 0.3 * Math.abs(Math.sin(q.z * 15))), MATTER.skin),
      scale([0, 0.44, 0.08], 0.17), scale([0, 0.47, 0.42], 0.15, 1.15), scale([0, 0.7, 1.02], 0.17), scale([-0.24, 0.65, 1.1], 0.11, 0.85), scale([0.24, 0.65, 1.1], 0.11, 0.85),
      piece(skull, skin, MATTER.skin, { at: [0, 0.28, 1.08] }),
      // mỏ trên quặp xuống
      piece(limb([[0, 0.3, 1.38], [0, 0.31, 1.68], [0, 0.15, 1.84], [0, -0.07, 1.83]], (t) => 0.22 * (1 - t) ** 0.7 + 0.008, { n: 7, k: 7 }), (q) => blend(0xb0985c, HORN, ss(-0.05, 0.4, q.y)), MATTER.bone),
      // hàm dưới
      piece(limb([[-0.3, 0.08, 1.02], [-0.2, -0.06, 1.38], [0, -0.09, 1.62], [0.2, -0.06, 1.38], [0.3, 0.08, 1.02]], (t) => 0.07 + 0.035 * bump(t - 0.5, 0.3), { n: 8, k: 5 }), UNDER, MATTER.skin),
    ];
    for (const s of [-1, 1]) out.push(
      piece(ball(0.115, 0), 0x0c100a, 0, { at: [s * 0.24, 0.35, 1.38] }),
      piece(ball(0.082, 0), GLOW, 1, { at: [s * 0.265, 0.355, 1.455] }),
      // mí nặng, nếp da dưới mắt
      piece(limb([[s * 0.1, 0.45, 1.53], [s * 0.3, 0.52, 1.43], [s * 0.43, 0.42, 1.24]], (t) => 0.03 + 0.045 * bump(t - 0.5, 0.35), { n: 5, k: 4 }), SCALE, MATTER.skin),
      piece(limb([[s * 0.16, 0.21, 1.53], [s * 0.34, 0.2, 1.37], [s * 0.42, 0.28, 1.17]], (t) => 0.012 + 0.022 * bump(t - 0.5, 0.35), { n: 4, k: 4 }), HIDE, MATTER.skin),
      piece(limb([[s * 0.28, 0.54, 1.05], [s * 0.46, 0.8, 0.9], [s * 0.5, 0.94, 0.66]], (t) => 0.09 * (1 - t) + 0.005, { n: 4, k: 5 }), 0xf4ead0, MATTER.bone),
    );
    return mold(out);
  }), 0, 0.85, 1.55);
  for (const [i, x, z] of [[0, -1, 1], [1, 1, 1], [2, -1, -1], [3, 1, -1]]) {
    part(root, `leg${i}`, built(`turtle.leg${x}${z}`, () => mold([
      // đùi to mọc từ trong gầm mai, thon dần xuống cổ chân
      piece(capsule([[-x * 0.5, 0.06, -z * 0.28], [x * 0.08, 0.02, 0], [x * 0.4, -0.46, 0.15]], (t) => 0.48 - 0.17 * t, { n: 7, k: 10, cap: 0.2 }), (p) => blend(UNDER, HIDE, ss(-0.34, -0.06, p.y - Math.abs(p.x) * 0.15)), MATTER.skin),
      piece(hoop(0.34, 0.06, 'y', 10, 4), HIDE, MATTER.skin, { at: [x * 0.31, -0.3, 0.1], rot: [0, 0, x * 0.55] }),
      scale([x * 0.16, 0.41, -0.03], 0.21), scale([x * 0.46, 0.14, 0.04], 0.18, 1.15), scale([x * 0.6, -0.16, 0.13], 0.15, 0.9), scale([x * 0.3, 0.17, 0.36], 0.15, 0.85),
      piece(ball(0.35, 1), HIDE, MATTER.skin, { at: [x * 0.42, -0.56, 0.2], size: [1.05, 0.55, 1.2] }),
      ...[-1, 0, 1].map((k) => piece(limb([[x * 0.42 + k * 0.18, -0.56, 0.48], [x * 0.42 + k * 0.23, -0.6, 0.68], [x * 0.42 + k * 0.26, -0.74, 0.79]], (t) => 0.095 * (1 - t) + 0.004, { n: 3, k: 4 }), HORN, MATTER.bone)),
    ])), x * 1.15, 0.74, z * 1.05);
  }
}

// ── Thợ Kéo Chài: nón lá, móc sắt cuối cán ở tay, cuộn thừng đeo chéo và khăn ──
export function hookerDress(bone: Bone): void {
  const head = bone('head'), hand = bone('handslotr') ?? bone('handslot.r'), chest = bone('chest');
  if (head) part(head, 'hat', built('hat', () => {
    // toạ độ xương đầu: tâm sọ (0; 0,5; 0), đỉnh sọ 0,98; vành nón ngay trên mày, ngửa ra sau cho lộ mắt
    const m = new THREE.Matrix4().makeRotationX(-0.16).setPosition(0, 0.84, -0.03);
    const out = [
      piece(surf(18, 5, (u, v) => { const a = (u - 0.5) * Math.PI * 2, r = 0.67 * v; return [Math.sin(a) * r, 0.4 * (1 - v ** 1.15), Math.cos(a) * r]; }, { wrap: true }),
        (p) => tint(STRAW, [1.12, 0.92, 1.05, 0.8, 1.02, 0.74, 0.98, 0.7][Math.min(7, Math.round((1 - p.y / 0.4) * 5))]), 0, { two: tint(ROPE, 0.6) }),
      ...[0.34, 0.665].map((r, i) => piece(hoop(r, i ? 0.028 : 0.014, 'y', 16, 3), ROPE, 0, { at: [0, 0.4 * (1 - (r / 0.67) ** 1.15) + 0.008, 0] })),
      piece(ball(0.075, 0), 0x3fd0c0, 0.25, { at: [0, 0.41, 0] }),
    ];
    for (const g of out) g.applyMatrix4(m);
    // dây quai vòng dưới hàm
    out.push(piece(limb([[-0.5, 0.76, 0], [-0.46, 0.43, 0.12], [-0.25, 0.14, 0.28], [0, 0.09, 0.36], [0.25, 0.14, 0.28], [0.46, 0.43, 0.12], [0.5, 0.76, 0]], 0.02, { n: 10, k: 3 }), 0x8a3a34, 0));
    return mold(out, { belly: 0 });
  }));
  if (hand) part(hand, 'hook', built('hook', () => mold([
    piece(limb([[0, -0.25, 0], [0, 0.95, 0]], (t) => 0.062 + 0.006 * Math.sin(t * 60), { n: 7, k: 5 }), 0x6a4a30, MATTER.leather),
    piece(hoop(0.075, 0.03, 'y', 8, 4), IRON, MATTER.metal, { at: [0, 0.94, 0] }),
    // móc lớn: cổ đứng rồi quặp về trước, ngạnh ở ngọn
    piece(limb([[0, 0.95, 0], [0, 1.5, -0.04], [0, 1.86, 0.18], [0, 1.74, 0.55], [0, 1.4, 0.64], [0, 1.22, 0.46]], (t) => 0.095 * (1 - t ** 3) + 0.004, { n: 14, k: 6, flat: [0.75, 1] }), (p) => tint(IRON, 0.75 + 0.45 * ss(0, 0.6, p.z)), MATTER.metal),
    piece(limb([[0, 1.31, 0.6], [0, 1.47, 0.48], [0, 1.56, 0.38]], (t) => 0.05 * (1 - t) + 0.002, { n: 4, k: 6 }), IRON, MATTER.metal),
    piece(ball(0.12, 1), 0x4fe8c8, 0.55, { at: [0, 1.06, 0] }),
    piece(ball(0.08, 1), IRON, MATTER.metal, { at: [0, -0.27, 0] }),
  ])));
  if (chest) part(chest, 'coil', built('coil', () => {
    // hai vòng thừng bện nằm chéo: hai tao xoắn vào nhau
    const out: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 2; s++) {
      const pts: V[] = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2, w = i / 48 * Math.PI * 2 * 11 + s * Math.PI, r = 0.33 + Math.cos(w) * 0.03;
        pts.push([Math.cos(a) * r, Math.cos(a) * 0.24 - 0.08 + Math.sin(w) * 0.03, Math.sin(a) * (r - 0.06) + 0.04]);
      }
      out.push(piece(limb(pts, 0.037, { n: 40, k: 3 }), s ? ROPE : tint(ROPE, 0.68), 0));
    }
    // khăn lam quấn cổ, một vạt rũ
    out.push(
      piece(limb([[0, 0.17, 0.25], [-0.25, 0.22, 0.1], [-0.2, 0.28, -0.16], [0, 0.29, -0.22], [0.2, 0.28, -0.16], [0.25, 0.22, 0.1], [0.02, 0.16, 0.26]], (t) => 0.08 + 0.014 * Math.sin(t * 28), { n: 12, k: 5 }), (p) => tint(0x2f7c80, 0.8 + p.y), 0),
      piece(surf(4, 3, (u, v) => [(u - 0.5) * 0.2 * (1 - v * 0.6) - 0.08, 0.16 - v * 0.34 - (u === 0.5 ? 0.04 : 0), 0.28 + 0.05 * Math.sin(v * 3)]), (p) => tint(0x2f7c80, 0.7 + p.y), 0, { two: 0x1c4a50 }),
    );
    return mold(out, { belly: 0.15 });
  }));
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
