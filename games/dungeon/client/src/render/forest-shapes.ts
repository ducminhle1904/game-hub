// Hình của vỏ rừng, TẠM dựng bằng code cho tới khi có forest.glb. Mọi nơi lấy hình qua `wood(tên)`, nên thay model chỉ sửa ở đây.
// Hình tô trắng xám, màu thật do bảng `LOOKS[..].wild` nhân vào từng món; riêng cửa rễ, cổng, lối ra mang màu sẵn.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { blob, cyl, merge, paint, place } from '@hub/core/render/geometry.ts';

const W = 0xffffff, BARK = 0x6a5646, DARK = 0x3c3028, PALE = 0xc8b48a, ROPE = 0xd8c8a0;
export const GATE_Y = 3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** sáng dần từ mặt dưới lên mặt trên, cho khối lá ra khối dù nắng phẳng */
function lit(g: THREE.BufferGeometry, lo: number, hi: number): THREE.BufferGeometry {
  const n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < n.count; i++) { const k = lo + (hi - lo) * (n.getY(i) * 0.5 + 0.5); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return g;
}
/** cành, rễ: các khúc nối nhau, thon dần */
function limb(pts: THREE.Vector3[], r0: number, r1: number, hex: number, seg = 5): THREE.BufferGeometry[] {
  return pts.slice(1).map((b, i) => {
    const a = pts[i], n = pts.length - 1, d = b.clone().sub(a), g = cyl(r0 + ((r1 - r0) * (i + 1)) / n, r0 + ((r1 - r0) * i) / n, d.length() * 1.06, seg, hex, 0.16, i < n - 1);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  });
}
function trunk(h: number, r: number, lean: number, seed: number, roots = 4): THREE.BufferGeometry {
  const rand = rng(seed), list = limb([V(0, -0.2, 0), V(lean * 0.1, h * 0.35, 0), V(lean * 0.45, h * 0.7, 0), V(lean, h, 0)], r, r * 0.6, W, 7);
  for (let i = 0; i < roots; i++) { const a = (i / roots) * 6.283 + rand(), l = r * (2 + rand()); list.push(...limb([V(Math.sin(a) * r * 0.5, r * 1.3, Math.cos(a) * r * 0.5), V(Math.sin(a) * l, -0.08, Math.cos(a) * l)], r * 0.42, r * 0.12, W, 4)); }
  return lit(merge(list), 0.7, 1.15);
}
function crown(parts: [x: number, y: number, z: number, r: number][], seed: number, flat = 0.78): THREE.BufferGeometry {
  const rand = rng(seed);
  return lit(merge(parts.map(([x, y, z, r]) => place(blob(r, 1, W, rand, 0.13, 0.16), x, y, z, rand() * 6, [1, flat, 1]))), 0.55, 1.18);
}
const SHAPES: Record<string, () => THREE.BufferGeometry> = {
  // cây rìa: gốc ở (0,0,0), tán đặt riêng ở độ cao của nó
  trunkA: () => trunk(4.6, 0.42, 0.3, 1), trunkB: () => trunk(5.6, 0.36, -0.2, 2), trunkC: () => trunk(3.9, 0.46, 0.55, 3, 5), trunkD: () => trunk(2.3, 0.16, 0.1, 4, 3),
  crownA: () => crown([[0, 0.3, 0, 1.55], [-0.95, -0.15, 0.5, 1.05], [0.85, 0, -0.65, 1.1]], 11),
  crownB: () => crown([[0, -0.4, 0, 1.5], [0.15, 0.75, 0.1, 1.15], [-0.05, 1.7, 0, 0.7]], 12, 0.7),
  crownC: () => crown([[0, 0.15, 0, 1.3], [0.9, 0.3, 0.55, 0.95], [-0.85, 0.05, -0.55, 1], [0.1, 0.1, -1, 0.85]], 13, 0.66),
  crownD: () => crown([[0, 0, 0, 0.78], [0.1, 0.6, 0, 0.5]], 14, 0.9),
  // tầng thấp, không có hộp chắn
  shrub: () => crown([[0, 0.28, 0, 0.55], [0.5, 0.2, 0.2, 0.4], [-0.4, 0.18, -0.3, 0.42]], 21, 0.85),
  fern: () => lit(merge(Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * 6.283, s = Math.sin(a), c = Math.cos(a); return merge([leaf(V(s * 0.05, 0.05, c * 0.05), V(s * 0.45, 0.5, c * 0.45), 0.16), leaf(V(s * 0.45, 0.5, c * 0.45), V(s * 0.88, 0.3, c * 0.88), 0.13, 0.01)]); })), 0.8, 1.1),
  pebble: () => lit(merge([place(blob(0.34, 0, W, rng(31), 0.2), 0, 0.1, 0, 0, [1.2, 0.75, 1]), place(blob(0.2, 0, W, rng(32), 0.2), 0.42, 0.06, 0.16)]), 0.7, 1.1),
  shroom: () => lit(merge([[0, 0, 0.3, 1], [0.26, 0.1, 0.2, 0.7], [-0.16, 0.22, 0.16, 0.6]].flatMap(([x, z, h, s]) => [place(cyl(0.05, 0.07, h, 5, W), x, h / 2, z), place(cyl(0.02, 0.19, 0.14, 7, W), x, h + 0.04, z, 0, [s, 1, s])])), 0.8, 1.15),
  // vật có hộp chắn: vừa khít hộp x ±1, z ±1, cao 1
  bush: () => crown([[-0.55, 0.42, 0.1, 0.62], [0.5, 0.46, -0.08, 0.66], [0, 0.5, 0.25, 0.6], [0.02, 0.4, -0.5, 0.5]], 41, 0.86),
  rock: () => lit(merge([place(blob(0.85, 1, W, rng(42), 0.16, 0.1), -0.22, 0.34, 0, 0.4, [0.92, 0.72, 1.02]), place(blob(0.5, 1, W, rng(43), 0.16, 0.1), 0.62, 0.22, 0.2, 1, [0.9, 0.8, 1.2])]), 0.6, 1.12),
  boulder: () => lit(merge([place(blob(0.98, 1, W, rng(44), 0.14, 0.1), 0, 0.42, 0, 0.3, [1.05, 0.66, 1.05]), place(blob(0.5, 1, W, rng(45), 0.16, 0.1), 0.45, 0.2, 0.55)]), 0.55, 1.12),
  log: () => merge([lit(place(cyl(0.9, 0.95, 2.05, 8, W, 0.16), 0, 0.5, 0, 0, [0.52, 1, 1], 0, Math.PI / 2), 0.65, 1.12)]),
  stump: () => lit(merge([cyl(0.72, 0.86, 1, 8, W, 0.14).translate(0, 0.5, 0), place(cyl(0.6, 0.6, 0.04, 8, 0xfff0c8), 0, 1.01, 0), ...[0.4, 1.9, 3.6, 5.1].flatMap((a) => limb([V(Math.sin(a) * 0.6, 0.4, Math.cos(a) * 0.6), V(Math.sin(a) * 1.15, -0.05, Math.cos(a) * 1.15)], 0.28, 0.1, W, 4))]), 0.7, 1.1),
  // trụ hai bên lối: gốc to gãy ngang, có rễ
  post: () => lit(merge([...limb([V(0, -0.2, 0), V(0.05, 1.6, 0.04), V(-0.06, 3, 0)], 0.62, 0.4, W, 7), ...[0, 1.3, 2.5, 3.8, 5].flatMap((a) => limb([V(Math.sin(a) * 0.35, 0.8, Math.cos(a) * 0.35), V(Math.sin(a) * 1.05, -0.06, Math.cos(a) * 1.05)], 0.26, 0.08, W, 4)), ...limb([V(-0.1, 2.9, 0.1), V(-0.22, 3.5, 0.18)], 0.16, 0.02, W, 4), ...limb([V(0.16, 2.9, -0.1), V(0.24, 3.3, -0.12)], 0.14, 0.02, W, 4)]), 0.65, 1.12),
  // cổng rừng: xà gỗ bắc ngang hai trụ, dây thừng và dải vải. Gốc ở độ cao GATE_Y: món có gốc trên 0,5 m thì co mất khi hạ, chứ không bẹp thành tấm ván chắn lối
  gate: () => merge([...limb([V(-2.7, 3.3, 0), V(0, 3.62, 0), V(2.7, 3.35, 0)], 0.2, 0.2, BARK, 6), ...limb([V(-2.3, 2.92, 0), V(0, 2.98, 0), V(2.3, 2.9, 0)], 0.1, 0.1, DARK, 5),
    ...limb([V(-2, 2.9, 0.16), V(-1, 2.62, 0.2), V(0, 2.5, 0.2), V(1, 2.6, 0.2), V(2, 2.9, 0.16)], 0.075, 0.075, ROPE, 5), ...[-1.3, -0.45, 0.45, 1.3].map((x, i) => place(paint(new THREE.BoxGeometry(0.2, 0.62, 0.03), i % 2 ? 0xb8a888 : 0x9a4a38), x, 2.22 + Math.abs(x) * 0.08, 0.2, 0.12 * (i - 1.5)))]).translate(0, -GATE_Y, 0),
  // cửa rễ: bảy rễ nhọn đan chéo, chìm xuống đất là mở
  roots: () => {
    const rand = rng(51), list: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const x = -1.75 + (i * 3.5) / 8, lean = (i % 2 ? 1 : -1) * (0.25 + rand() * 0.25), h = 2 + rand() * 0.8, z = (i % 2 ? 0.12 : -0.12);
      list.push(...limb([V(x - lean, -0.3, z), V(x, h * 0.35, z + 0.1), V(x + lean * 0.8, h * 0.72, z), V(x + lean * 0.5, h, z - 0.06)], 0.2, 0.05, i % 3 ? BARK : DARK, 5));
      list.push(...limb([V(x + lean * 0.5, h * 0.97, z - 0.06), V(x + lean * 0.4, h + 0.28, z - 0.08)], 0.07, 0.008, PALE, 4));
    }
    for (const [y, t] of [[0.7, 0.22], [1.35, -0.2]]) list.push(...limb([V(-1.9, y - t, 0.02), V(-0.6, y + t, 0.16), V(0.7, y - t * 0.6, -0.1), V(1.9, y + t, 0.05)], 0.1, 0.07, DARK, 5));
    return merge(list);
  },
  // lối ra: vòm rễ chụm lại, lòng tối, có dây leo che khi còn khoá
  arch: () => {
    const list = [0.2, 1.25, 2.3, 3.5, 4.5, 5.5].flatMap((a) => { const s = Math.sin(a), c = Math.cos(a); return limb([V(s * 1.75, -0.2, c * 1.75), V(s * 1.6, 1.1, c * 1.6), V(s * 1.05, 2.15, c * 1.05), V(s * 0.1, 2.7, c * 0.1)], 0.26, 0.13, a % 2 > 1 ? BARK : DARK, 6); });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; list.push(place(blob(0.34, 0, 0x7a7c74, rng(60 + i), 0.2), Math.sin(a) * 1.72, 0.08, Math.cos(a) * 1.72)); }
    return merge(list);
  },
  vines: () => merge([0.7, 1.8, 2.9, 4, 5].flatMap((a) => { const s = Math.sin(a), c = Math.cos(a), t = Math.cos(a) * 0.5, u = -Math.sin(a) * 0.5; return [...limb([V(s * 1.5 - t, -0.2, c * 1.5 - u), V(s * 1.45 + t, 1, c * 1.45 + u), V(s * 1.05 - t * 0.5, 1.9, c * 1.05 - u * 0.5)], 0.1, 0.05, 0x56683e, 4), place(blob(0.2, 0, 0x6c8448, rng(70), 0.2), s * 1.45 + t, 1, c * 1.45 + u)]; })),
};
/** lá dẹt từ a tới b */
function leaf(a: THREE.Vector3, b: THREE.Vector3, w0: number, w1 = w0): THREE.BufferGeometry {
  const side = b.clone().sub(a).cross(V(0, 1, 0)).normalize(), p = [a.clone().addScaledVector(side, -w0), a.clone().addScaledVector(side, w0), b.clone().addScaledVector(side, w1), b.clone().addScaledVector(side, -w1)], g = new THREE.BufferGeometry();
  // hai mặt: vật liệu chung chỉ vẽ mặt trước
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0].flatMap((i) => p[i].toArray()), 3));
  return paint(g, W, 0.12, rng(5));
}
const made = new Map<string, THREE.BufferGeometry>();
/** Hình theo tên, dựng một lần rồi dùng chung mọi tầng. */
export function wood(name: string): THREE.BufferGeometry {
  let g = made.get(name);
  if (!g) { const f = SHAPES[name]; if (!f) throw new Error(`Không có hình rừng ${name}`); made.set(name, (g = f())); g.deleteAttribute('uv'); }
  return g;
}
/** cây rìa: thân, tán, độ cao đặt tán, bán kính tán (m) */
export const TREES = [
  { trunk: 'trunkA', crown: 'crownA', y: 5, x: 0.3, r: 2.1 }, { trunk: 'trunkB', crown: 'crownB', y: 5.4, x: -0.2, r: 1.7 },
  { trunk: 'trunkC', crown: 'crownC', y: 4.3, x: 0.55, r: 2 }, { trunk: 'trunkD', crown: 'crownD', y: 2.5, x: 0.1, r: 0.9 },
] as const;
