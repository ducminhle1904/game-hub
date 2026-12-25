// Bộ dựng dùng chung cho mọi đảo: cầu cảng theo DECKS, sạp thuyền trưởng, đèn, cọc, dây, thùng, cây đá, khối gộp.
// Đảo: export `palette: Palette` và `build(assets, time, kit): Dressing & Partial<IsleExtras>`; kết thúc bằng `return { ...kit.finish(), ... }`.
// Mỗi lần đổi đảo world/ dispose() mọi geometry trong meshes (và InstancedMesh), KHÔNG dispose vật liệu: vật liệu riêng phải tạo ở cấp module.
import * as THREE from 'three';
import type { Assets, Env } from '../contracts.ts';
import { DECKS, OBSTACLES, POI, coastR, heightAt, type Deck } from '../sim/island.ts';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { beam, blob, box, cyl, lod, merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { clamp, rng } from '@hub/core/math.ts';
import { createFlora, floraMaterial, type Flora } from './flora.ts';
import { sway } from './veg.ts';

export interface Palette {
  /** 3 sắc "cỏ" (đảo băng: tuyết…) */ grass: [number, number, number];
  sand: number; sand2: number; wet: number; /** vách cao */ rock: number; /** vách thấp */ dirt: number; path: number;
  /** đáy biển: nông, vừa, sâu */ shoal: number; mid: number; deep: number;
  /** 4 tầng đất của khối sa bàn, từ trên xuống */ layers: [number, number, number, number];
  /** màu nước c0 (sát bờ) … c3 (vực) */ water: [number, number, number, number];
  /** tông chân trời + sương, trộn vào màu theo giờ với tỉ lệ tintK (0..1) */ tint: number; tintK: number;
  /** lối đi [ax, az, bx, bz] */ paths: [number, number, number, number][];
  /** góc bờ có cua */ crabs: number[];
  /** đảo đá xa: đá, chỏm, chân; trees: có dừa trên chỏm */ islet: [number, number, number]; isletTrees: boolean;
  /** tuỳ chọn: tô lại màu một mặt địa hình (tuyết đỉnh, vệt dung nham…), sửa trực tiếp c */
  color?(x: number, y: number, z: number, ny: number, c: THREE.Color): void;
}
export interface Dressing {
  meshes: THREE.Object3D[]; /** chân cọc dưới nước, để vẽ bọt (tối đa 20) */ posts: [number, number][];
  /** thuyền trang trí, world/ cho nhấp nhô */ boats: THREE.Mesh[];
  /** cây, cỏ, đá: world/ gọi update theo camera để đổi bậc chi tiết */ flora?: Flora;
  /** vị trí đèn sạp */ shopLight: THREE.Vector3; /** lửa trại: world/ vẽ lửa + đèn; null = không có */ fire: THREE.Vector3 | null;
}
export interface IsleExtras {
  update(dt: number, now: number, env: Env): void;
  /** đèn điểm riêng của đảo, world/ thêm vào cảnh và gỡ khi đổi đảo (tối đa 2) */ lights: THREE.PointLight[];
}
export type IsleBuild = (assets: Assets, time: { value: number }, kit: Kit) => Dressing & Partial<IsleExtras>;

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const WOOD = 0xb9804f, WOOD_D = 0x7a4d36, ROPE = 0xe3c58c, STONE = 0xa8978f;

/** mượt mặt cong (tới lục giác), mép đáy và nắp vẫn rõ */
export const soft = (g: THREE.BufferGeometry, deg = 65) => smoothByAngle(g, deg);
export const scyl = (r0: number, r1: number, h: number, seg: number, hex: number, jit = 0.04, open = false) => soft(cyl(r0, r1, h, seg, hex, Math.min(jit, 0.04), open));
/** hộp vát mép: pháp tuyến theo mặt chính nên mặt vẫn phẳng, chỉ mép bắt sáng bo tròn */
export function bbox(w: number, h: number, d: number, hex: number, jit = 0.08, r = Math.min(0.035, Math.min(w, h, d) * 0.25)): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2], pts: THREE.Vector3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let axis = 0; axis < 3; axis++) {
    const [x, y, z] = [sx, sy, sz].map((s, i) => s * (half[i] - (i === axis ? 0 : r)));
    pts.push(V(x, y, z));
  }
  // chênh sáng theo cả khối: chênh theo tam giác sẽ lộ đường chéo
  const g = paint(new ConvexGeometry(pts), new THREE.Color(hex).multiplyScalar(1 + (Math.random() - 0.5) * jit).getHex());
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], axis = v.findIndex((c, k) => Math.abs(c) > half[k] - r / 2);
    n.setXYZ(i, ...([0, 1, 2].map((k) => (k === axis ? Math.sign(v[k]) : 0)) as [number, number, number]));
  }
  return g;
}
/** khối tiện tròn theo biên dạng [bán kính, cao] từ đáy lên */
const turned = (profile: [number, number][], seg: number, hex: number, jit = 0.04) => soft(paint(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg), hex, jit), 50);
/**
 * Đá, ụ tuyết mượt. Khối từ 0,4 m chia mịn hơn nhưng vẫn rút đúng số ngẫu nhiên như blob thô,
 * để vị trí và vật cản rải sau đó không xê dịch.
 */
export function stone(r: number, hex: number, rand: () => number, rough = 0.22, jit = 0.05): THREE.BufferGeometry {
  if (r < 0.4 || r > 0.8) return soft(blob(r, r > 0.8 ? 1 : 0, hex, rand, rough, jit), 75);
  const own = rng(Math.floor(rand() * 1e9));
  for (let i = 0; i < 20; i++) rand();
  return soft(blob(r, 1, hex, own, rough * 0.8, jit), 75);
}

/** thùng gỗ và hòm tự dựng, nhẹ hơn model rất nhiều */
export const barrel = () => merge([
  turned([[0.26, 0], [0.3, 0.02], [0.36, 0.25], [0.385, 0.5], [0.36, 0.75], [0.3, 0.98], [0.275, 1], [0.255, 0.97], [0, 0.97]], 16, 0xa4653f, 0.1),
  place(scyl(0.358, 0.37, 0.08, 16, 0x5a5268, 0, true), 0, 0.22, 0), place(scyl(0.37, 0.358, 0.08, 16, 0x5a5268, 0, true), 0, 0.78, 0),
]);
export const crate = () => {
  const parts = [place(box(0.74, 0.74, 0.74, 0xb57a48, 0.04), 0, 0.4, 0)]; // mép nằm khuất sau nẹp
  for (const a of [-0.37, 0.37]) for (const b of [-0.37, 0.37]) parts.push(place(bbox(0.09, 0.8, 0.09, 0x7a4d36), a, 0.4, b), place(bbox(0.8, 0.09, 0.09, 0x7a4d36), 0, 0.4 + a, b), place(bbox(0.09, 0.09, 0.8, 0x7a4d36), a, 0.4 + b, 0));
  return merge(parts);
};

/** model nặng hoặc chỉ nhìn từ xa: dùng bản ~far (đã giữ pháp tuyến mượt) */
const FAR = new Set(['house', 'bucketFish', 'coinBag', 'logs', 'tree2', 'temple', 'tribal', 'statueFox', 'dead1', 'dead2', 'wreck', 'archRound', 'bone', 'lavaTree1', 'lavaTree2', 'deadSnow']);
const BIG = new Set(['stall1', 'hut1', 'hut2']);
const shapes = new Map<string, THREE.BufferGeometry>(); // rút gọn một lần, dùng lại giữa các lần đổi đảo
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
/** bóng đổ vẽ bản rút gọn nối sau hình thật trong cùng geometry: đổi drawRange, không thêm draw call hay tam giác lượt chính */
function cheapShadow(mesh: THREE.Mesh): void {
  const full = mesh.geometry, n = full.attributes.position.count;
  const bare = new THREE.BufferGeometry().setAttribute('position', full.attributes.position);
  // sai số tính theo cỡ cả mesh: giữ khoảng 8 cm dù ô to hay nhỏ
  full.computeBoundingBox();
  const size = full.boundingBox!.getSize(new THREE.Vector3());
  const low = lod(bare, 0.3, false, 0.084 / Math.max(size.x, size.y, size.z)).toNonIndexed();
  for (const [name, a] of Object.entries(full.attributes)) if (!low.attributes[name]) low.setAttribute(name, new THREE.BufferAttribute(new Float32Array(low.attributes.position.count * a.itemSize), a.itemSize));
  mesh.geometry = merge([full, low]);
  full.dispose(); bare.dispose(); low.dispose();
  mesh.geometry.setDrawRange(0, n);
  mesh.onBeforeShadow = () => mesh.geometry.setDrawRange(n, Infinity);
  mesh.onAfterShadow = () => mesh.geometry.setDrawRange(0, n);
}
/** độ sáng đèn theo ngày/đêm (world/ chỉnh) */
export const setGlow = (k: number) => glowMat.color.setScalar(k);

export function createKit(assets: Assets, time: { value: number }, palette: Palette, seed = 1234) {
  const rand = rng(seed);
  const solid: THREE.BufferGeometry[] = [], small: THREE.BufferGeometry[] = [], veg: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [];
  const posts: [number, number][] = [], extra: THREE.Object3D[] = [];
  const shopLight = V(0, 0, 0);
  const flora = createFlora(assets, time);
  // nguồn riêng cho màu, dáng, khóm cỏ: không đụng thứ tự rút của `rand` (vị trí và vật cản giữ nguyên)
  const deco = rng(seed + 77);
  /** rút bỏ đúng số lần mà hình dựng bằng code trước đây đã rút */
  const burn = (n: number) => { for (let i = 0; i < n; i++) rand(); };
  const pick = <T,>(list: readonly T[]) => list[(deco() * list.length) | 0];
  /** chỗ cỏ nên mọc quanh: gốc cây, chân đá [x, z, bán kính] */
  const bases: [number, number, number][] = [];
  /** khối đổ bóng, đá, công trình lớn */
  const add = (g: THREE.BufferGeometry) => { solid.push(g); };
  const shape = (name: string) => {
    let g = shapes.get(name);
    if (!g) shapes.set(name, (g = name.startsWith('barrel') ? barrel() : name === 'crate1' ? crate() 
      // hut2~far hở khe ván khi nhìn gần nên rút gọn riêng rồi làm mượt lại
      : name === 'hut2' ? soft(lod(assets.prop(name), 0.45), 55) : assets.prop(FAR.has(name) ? `${name}~far` : name)));
    return g.clone();
  };
  /** đặt model; cast: có đổ bóng không */
  const prop = (name: string, x: number, z: number, ry = 0, s = 1, y = heightAt(x, z), rx = 0, rz = 0, cast = BIG.has(name)) => { (cast ? solid : small).push(place(shape(name), x, y, z, ry, s, rx, rz)); };
  const block = (x: number, z: number, r: number) => { OBSTACLES.push({ x, z, r }); };
  const lamp = (x: number, y: number, z: number, s = 1) => {
    glow.push(place(box(0.17 * s, 0.22 * s, 0.17 * s, 0xffb14a, 0), x, y, z));
    add(place(soft(paint(new THREE.ConeGeometry(0.19 * s, 0.13 * s, 8), 0x45333f)), x, y + 0.17 * s, z, Math.PI / 4));
    add(place(box(0.21 * s, 0.04 * s, 0.21 * s, 0x45333f), x, y - 0.13 * s, z));
  };
  const lampPost = (x: number, z: number, base: number, dx: number) => {
    add(place(scyl(0.07, 0.09, 2.3, 10, WOOD_D), x, base + 1.15, z));
    add(soft(beam(V(x, base + 2.2, z), V(x + dx * 0.45, base + 2.25, z), 0.045, WOOD_D, 8)));
    add(soft(beam(V(x, base + 1.85, z), V(x + dx * 0.3, base + 2.22, z), 0.03, WOOD_D, 6)));
    lamp(x + dx * 0.42, base + 1.95, z, 1.1);
  };
  const post = (x: number, z: number, top: number) => {
    const bot = heightAt(x, z) - 0.4, h = top - bot;
    add(place(scyl(0.13, 0.15, h, 12, WOOD_D), x, bot + h / 2, z, rand() * 6));
    add(place(turned([[0.145, 0], [0.135, 0.05], [0.11, 0.08], [0, 0.085]], 12, 0xd7a46c), x, top, z));
    add(place(turned([[0.14, -0.06], [0.17, -0.035], [0.17, 0.035], [0.14, 0.06]], 12, ROPE), x, top - 0.14, z));
    if (heightAt(x, z) < -0.1) posts.push([x, z]);
  };
  const rope = (a: THREE.Vector3, b: THREE.Vector3) => {
    let prev = a;
    for (let i = 1; i <= 5; i++) { const t = i / 5, p = a.clone().lerp(b, t); p.y -= 0.22 * 4 * t * (1 - t); add(soft(beam(prev, p, 0.028, ROPE, 5), 80)); prev = p; }
  };

  /** cầu cảng: decks[0] là lối đi từ bờ, các sàn sau là đầu cầu */
  const dock = (decks: readonly Deck[] = DECKS) => {
    for (const d of decks) {
      const w = d.x1 - d.x0, len = d.z1 - d.z0, n = Math.round(len / 0.44);
      for (let i = 0; i < n; i++) {
        const z = d.z0 + ((i + 0.5) * len) / n;
        add(place(bbox(w + (rand() - 0.5) * 0.16, 0.11, len / n - 0.045, rand() < 0.3 ? 0xa56d45 : WOOD, 0.14), (d.x0 + d.x1) / 2 + (rand() - 0.5) * 0.07, d.y - 0.058 - rand() * 0.012, z, (rand() - 0.5) * 0.02));
      }
      for (const x of [d.x0 + 0.2, d.x1 - 0.2]) add(place(bbox(0.16, 0.2, len, WOOD_D), x, d.y - 0.22, (d.z0 + d.z1) / 2));
    }
    const [walk, ...heads] = decks;
    const shore = walk.z1 - 0.3, end = walk.z0 + 0.1, n = Math.max(1, Math.round((shore - end) / 3.3));
    for (const x of [walk.x0 - 0.08, walk.x1 + 0.08]) for (let i = 0; i <= n; i++) {
      const z = end + ((shore - end) * i) / n;
      post(x, z, walk.y + 0.34);
      if (i) rope(V(x, walk.y + 0.24, z - (shore - end) / n), V(x, walk.y + 0.24, z));
    }
    for (const d of heads) {
      for (const x of [d.x0, d.x1]) { post(x, d.z0, d.y + 0.34); post(x, d.z1, d.y + 0.34); rope(V(x, d.y + 0.24, d.z0), V(x, d.y + 0.24, d.z1)); }
      const mid = (d.x0 + d.x1) / 2;
      if (d.x1 - d.x0 > 5) for (const x of [mid - 1.5, mid + 1.5]) post(x, d.z0 - 0.05, d.y + 0.06); // thấp để không che tầm quăng
      // đèn chỉ đặt ở góc đủ xa điểm đứng câu, không che tầm nhìn
      if (d.x0 < -2.5) lampPost(d.x0 + 0.2, d.z1 - 0.2, d.y, 1);
      if (d.x1 > 2.5) lampPost(d.x1 - 0.2, d.z1 - 0.2, d.y, -1);
    }
    lampPost(walk.x0 - 0.45, walk.z1 - 0.1, heightAt(walk.x0 - 0.45, walk.z1 - 0.1), 1);
    for (let i = 0; i < 3; i++) add(place(bbox(walk.x1 - walk.x0 - 0.1, 0.12, 0.42, WOOD, 0.14), (walk.x0 + walk.x1) / 2, walk.y - 0.18 - i * 0.22, walk.z1 + 0.25 + i * 0.42, (rand() - 0.5) * 0.04));
  };

  /** sạp của thuyền trưởng tại POI.shop */
  const shop = () => {
    const s = POI.shop, fx = Math.sin(s.ry), fz = Math.cos(s.ry), sy = heightAt(s.x, s.z);
    /** toạ độ theo sạp: u sang phải, v ra trước */
    const at = (u: number, v: number): [number, number] => [s.x + fz * u + fx * v, s.z - fx * u + fz * v];
    prop('stall1', s.x, s.z, s.ry - Math.PI / 2, 1, sy);
    const put = (name: string, u: number, v: number, ry = 0, sc = 1, lift = 0) => { const [x, z] = at(u, v); prop(name, x, z, s.ry + ry, sc, heightAt(x, z) + lift); };
    put('barrel1', -2.15, 0.25, 0.3); put('barrel2', -2.55, -0.65, 1.2); put('crate1', 2.15, 0.1, 0.2); put('crate1', 2.3, -0.8, -0.3); put('crate1', 2.2, -0.25, 0.7, 0.75, 0.8);
    put('bucketFish', -1.5, 1.45, 0.6, 0.85); put('coinBag', 2.1, 0.15, 0.4, 0.5, 0.8); put('bucket', 1.6, 1.3, 0.3);
    for (const [u, v] of [[-2.3, -0.2], [2.2, -0.3]]) block(...at(u, v), 0.7);
    { const [x, z] = at(-2.15, 0.25); lamp(x, heightAt(x, z) + 1.14, z); }
    shopLight.set(at(0, 1.5)[0], sy + 2.1, at(0, 1.5)[1]);
    for (const u of [-1.25, 1.25]) { const [x, z] = at(u, 1.55); lamp(x, sy + 2.05, z, 0.9); }
    lampPost(...at(3.1, 1), heightAt(...at(3.1, 1)), -1);
    { const [x, z] = at(-3.3, -1.3); prop('flag', x, z, s.ry, 1.5); }
  };

  /** đống lửa + ghế quanh (x, z); trả vị trí ngọn lửa */
  const campfire = (x: number, z: number, seats: readonly (readonly [number, string])[] = [[0.2, 'bench'], [2.5, 'log'], [4.3, 'bench']]) => {
    prop('bonfire1', x, z, 0, 1.25);
    for (const [a, name] of seats) { const px = x + Math.sin(a) * 1.85, pz = z + Math.cos(a) * 1.85; prop(name, px, pz, a + Math.PI); block(px, pz, 0.55); }
    return V(x, heightAt(x, z), z);
  };

  /** cao độ thấp nhất quanh điểm, để chân công trình không hở */
  const low = (x: number, z: number, r: number) => Math.min(heightAt(x, z), heightAt(x + r, z), heightAt(x - r, z), heightAt(x, z + r), heightAt(x, z - r));
  const coast = (a: number, inset: number): [number, number] => { const r = coastR(a) - inset; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const pathDist = (x: number, z: number) => pathDistance(palette.paths, x, z);
  const free = (x: number, z: number, r: number) => pathDist(x, z) > r + 0.7 && !OBSTACLES.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r) && !(Math.abs(x) < 2.2 && z < -5);
  const scatter = (n: number, minH: number, maxH: number, clear: number, fn: (x: number, y: number, z: number) => void) => {
    for (let i = 0, k = 0; k < n && i < n * 30; i++) {
      const a = rand() * 6.283, r = Math.sqrt(rand()) * 30, x = Math.cos(a) * r, z = Math.sin(a) * r, y = heightAt(x, z);
      if (y < minH || y > maxH || !free(x, z, clear)) continue;
      fn(x, y, z); k++;
    }
  };
  const rock = (x: number, z: number, r: number, hex = STONE, y = heightAt(x, z)) => {
    burn(r > 0.8 ? 81 : 21);
    const ry = rand() * 6, sy = 0.72 + rand() * 0.35;
    const name = r >= 1.2 ? pick(['rock5', 'rock1'] as const) : r >= 0.65 ? pick(['rock3', 'rock5', 'rock1'] as const) : pick(['rock3', 'rock2'] as const);
    const m = flora.model(name), tall = name === 'rock5' || name === 'rock2' ? 1.45 : 1.15;
    flora.put(name, x, y - r * 0.15, z, ry, (r * 2.2) / m.w, (r * (sy + 0.35) * tall) / m.h, (r * 2) / m.d, hex, 1.12);
    if (r >= 0.5 && y > 0.9) bases.push([x, z, r * 1.05]);
  };
  /** cọ: h là chiều cao thân, dir/lean là hướng và độ nghiêng của tán */
  const palm = (x: number, z: number, h: number, dir: number, lean: number, tone = 0xffffff) => {
    burn(253);
    const name = pick(['palm1', 'palm2', 'palm3'] as const), m = flora.model(name), s = (h + 0.9) / m.h;
    // lean của model là góc trong mặt phẳng XZ; quay quanh Y làm góc đó giảm đi
    const ry = Number.isNaN(m.lean) || lean < 0.3 ? deco() * 6.283 : m.lean - dir;
    flora.put(name, x, heightAt(x, z) - 0.15, z, ry, s * 0.95, s, s * 0.95, tone, 0.94 + deco() * 0.12);
    bases.push([x, z, 0.45]);
  };
  const palmAt = (x: number, z: number, h: number, dir: number, lean: number, tone?: number) => { palm(x, z, h, dir, lean, tone); block(x, z, 0.35); };
  /** cây tán tròn cao `h` mét */
  const tree = (x: number, z: number, y: number, h: number, tone: number) => {
    const s = h / flora.model('tree2').h;
    flora.put('tree2', x, y - 0.1, z, deco() * 6.283, s * 1.15, s, s * 1.15, tone);
    bases.push([x, z, 0.5]);
  };
  const bush = (x: number, y: number, z: number, s: number, hexes: readonly number[]) => {
    burn(67);
    const k = s * 1.05;
    flora.put('bush2', x, y - 0.1 * s, z, deco() * 6.283, k, k * (0.8 + deco() * 0.3), k, pick(hexes), 1.05);
  };
  const fern = (x: number, y: number, z: number, s: number, hexes: readonly number[]) => {
    burn(108);
    flora.put('fern', x, y - 0.05, z, deco() * 6.283, s * 0.8, s, s * 0.8, pick(hexes), 1.05);
  };
  /** một khóm n bụi cỏ quanh (x, z), bán kính r; tall: tỉ lệ bụi cỏ cao */
  const clump = (x: number, z: number, n: number, r: number, hexes: readonly number[], size = 1, tall = 0.3) => {
    const hex = pick(hexes);
    for (let i = 0; i < n; i++) {
      const a = deco() * 6.283, d = Math.sqrt(deco()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, y = heightAt(px, pz);
      if (y < 0.55 || pathDist(px, pz) < 0.7 || (Math.abs(px) < 1.8 && pz < -7)) continue;
      const high = deco() < tall, k = size * (0.75 + deco() * 0.55) * (high ? 0.85 : 1.15);
      flora.put(high ? 'grass3' : 'grass2', px, y - 0.04, pz, deco() * 6.283, k * (high ? 1.5 : 1.7), k, k * (high ? 1.5 : 1.7), hex, 1.3 + deco() * 0.25);
    }
  };
  /** khóm cỏ có chủ ý: quanh gốc cây và đá, dọc mép đường, và viền thấp che ranh cỏ với cát */
  const meadow = (hexes: readonly number[]) => {
    for (const [x, z, r] of bases) {
      // một phía rậm, phía kia trống: không thành vòng tròn đều
      const a0 = deco() * 6.283;
      for (let i = 0; i < (r > 0.7 ? 3 : 2); i++) { const a = a0 + i * 1.1; clump(x + Math.cos(a) * (r + 0.15), z + Math.sin(a) * (r + 0.15), i ? 1 : 2, 0.2, hexes, 1.05); }
    }
    for (const [ax, az, bx, bz] of palette.paths) {
      const len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len;
      for (let d = 0.8; d < len; d += 2.4 + deco() * 2) {
        const side = deco() < 0.5 ? -1.05 : 1.05, x = ax + ((bx - ax) * d) / len + nx * side, z = az + ((bz - az) * d) / len + nz * side;
        if (heightAt(x, z) > 1.1) clump(x, z, 2, 0.25, hexes, 0.75, 0.1);
      }
    }
    // ranh cát/cỏ ở cao độ 1,12 (terrain.ts)
    for (let a = 0; a < 6.283; ) {
      let r = coastR(a);
      while (r > 4 && heightAt(Math.cos(a) * r, Math.sin(a) * r) < 1.14) r -= 0.2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!OBSTACLES.some((o) => Math.hypot(o.x - x, o.z - z) < o.r)) clump(x, z, deco() < 0.8 ? 3 : 2, 0.4, hexes, 0.72, 0);
      a += (0.8 + deco() * 0.7) / Math.max(4, r);
    }
  };

  /** gộp mọi thứ thành vài mesh */
  const finish = (): Dressing => {
    const mk = (list: THREE.BufferGeometry[], m: THREE.Material, cast: boolean) => {
      if (!list.length) return null;
      const mesh = new THREE.Mesh(merge(list), m); mesh.castShadow = cast; mesh.receiveShadow = true; return mesh;
    };
    // chia đồ tĩnh theo ô (cầu cảng, rồi bốn góc đảo) để phần sau lưng không vẽ; lượt bóng tự xét theo camera của đèn
    const mid = new THREE.Vector3();
    const cells = (list: THREE.BufferGeometry[], m: THREE.Material, cast: boolean) => {
      const by: THREE.BufferGeometry[][] = [[], [], [], [], []];
      for (const g of list) {
        g.computeBoundingBox(); g.boundingBox!.getCenter(mid);
        by[mid.z < -9 ? 0 : 1 + (mid.x < 0 ? 0 : 1) + (mid.z < 5 ? 0 : 2)].push(g);
      }
      return by.map((l) => mk(l, m, cast));
    };
    const leaf = floraMaterial(time);
    const g = glow.length ? new THREE.Mesh(merge(glow), glowMat) : null;
    const main = cells(solid, assets.solid, true);
    for (const m of main) if (m) cheapShadow(m);
    const plants = flora.finish();
    const meshes = [...main, ...cells(small, assets.solid, false), mk(veg.map((v) => (v.attributes.sway ? v : sway(v, () => 0))), leaf, false), plants.group, g, ...extra];
    for (const list of [solid, small, veg, glow]) { for (const x of list) x.dispose(); list.length = 0; }
    posts.length = Math.min(posts.length, 20);
    return { meshes: meshes.filter((m): m is THREE.Mesh => !!m), posts, boats: [], flora: plants, shopLight, fire: null };
  };

  return { rand, burn, assets, time, solid, small, veg, glow, posts, extra, add, shape, prop, block, lamp, lampPost, post, rope, dock, shop, campfire, low, coast, pathDist, free, scatter, rock, palm, palmAt, tree, bush, fern, clump, meadow, finish };
}
export type Kit = ReturnType<typeof createKit>;

/** khoảng cách tới lối đi gần nhất */
export function pathDistance(paths: Palette['paths'], x: number, z: number): number {
  let m = 1e9;
  for (const [ax, az, bx, bz] of paths) {
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return m;
}
