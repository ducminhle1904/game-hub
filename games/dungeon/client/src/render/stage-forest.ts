// Vỏ rừng: đất chạy ra ngoài mép phòng, hàng cây rìa, bụi thấp, cỏ, vật có hộp chắn, trụ và cổng. Chỗ đặt tính từ `FloorData.wild`, tất định theo hạt.
// Trong sân không có tán: tán gần nhất cách mép phòng 1,5 m, cây ở cạnh quay về camera luôn hạ (`lowerVert('rim')`), rậm là nhờ bụi thấp và bóng lá (`CLOUD`).
import * as THREE from 'three';
import { cullShadow } from './shadow-cull.ts';
import { rng } from '@hub/core/math.ts';
import { buildGrass, type Grass } from '@hub/core/render/grass.ts';
import { yardOf } from '../../../shared/treant.ts';
import type { ClumpKind, FloorData, Wild } from '../../../shared/types.ts';
import { DETAIL } from './cutaway.ts';
import { dapple, leafy, soil } from './foliage.ts';
import { DEN_OVER, LANTERN, LANTERN_NODE, OVER, TREES, wood } from './forest-shapes.ts';
import { LOOKS, type WildLook } from './looks.ts';
import { MAT, shiny, surface } from './materials.ts';
import { Petals } from './stage-petals.ts';
import { Rain } from './stage-rain.ts';
import { cells } from './stage-tide.ts';

/** đất chạy ra ngoài mép phòng (m), cỡ mảng đất để loại phần ngoài khung, khoảng tán phải lùi khỏi mép phòng */
const OUT = 24, CHUNK = 24, SETBACK = 1.5, /** cây gần mép hơn mức này mới đổ bóng */ CAST = 6.5;
/** quanh sân Mộc Tinh: cây, bụi sâu hơn chừng này m thì không trồng, cỏ thưa còn chừng này phần */
const THIN = { tree: 9, low: 3.5, grass: 0.4 };
const RIM = surface({ vertexColors: true, roughness: 0.9 }, 'rim'), LOW = surface({ vertexColors: true, roughness: 0.9 });
/** tán và bụi: lá mỏng cho nắng xuyên qua */
const CROWN = dapple(leafy(surface({ vertexColors: true, roughness: 0.9 }, 'rim'))), BUSH = dapple(leafy(surface({ vertexColors: true, roughness: 0.85 }, true)));
dapple(leafy(LOW, 0.3));
const DRY = soil(surface({ vertexColors: true, roughness: 0.96 }));
export const WET = shiny(soil(surface({ vertexColors: true, roughness: 0.72 })), { amount: 0.8, rim: 1.2, blur: 0, far: 0, wet: 0.55 });

/** Khoảng cách ra ngoài mép phòng hay lối đi (0 = đang ở trong) và hướng ra ngoài, trên lưới 1 m. */
export class Rim {
  readonly x0: number; readonly z0: number; readonly w: number; readonly h: number;
  private d: Float32Array; private nx: Float32Array; private nz: Float32Array;
  constructor(wild: Wild, b: FloorData['bounds']) {
    this.x0 = Math.floor(b.x0) - OUT; this.z0 = Math.floor(b.z0) - OUT; this.w = Math.ceil(b.x1) + OUT - this.x0 + 1; this.h = Math.ceil(b.z1) + OUT - this.z0 + 1;
    const n = this.w * this.h;
    this.d = new Float32Array(n).fill(1e9); this.nx = new Float32Array(n); this.nz = new Float32Array(n);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const x = this.x0 + i, z = this.z0 + j, k = j * this.w + i;
      for (const c of wild.cells) {
        const rx = x - c.x, rz = z - c.z, dx = Math.max(0, Math.abs(rx) - c.h), dz = Math.max(0, Math.abs(rz) - c.h), d = Math.hypot(dx, dz);
        if (d >= this.d[k]) continue;
        this.d[k] = d; this.nx[k] = d ? (Math.sign(rx) * dx) / d : 0; this.nz[k] = d ? (Math.sign(rz) * dz) / d : 0;
      }
    }
  }
  private mix(a: Float32Array, x: number, z: number): number {
    const u = Math.min(this.w - 1.001, Math.max(0, x - this.x0)), v = Math.min(this.h - 1.001, Math.max(0, z - this.z0)), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * this.w + i;
    return (a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + this.w] * (1 - s) + a[k + this.w + 1] * s) * t;
  }
  /** m, tính từ mép trong của hàng cây (nằm trong ô 0,5 m) */
  at(x: number, z: number): number { const d = this.mix(this.d, x, z); return d > 0.01 ? d + 0.5 : 0; }
  /** góc của hướng ra ngoài */
  yaw(x: number, z: number): number { return Math.atan2(this.mix(this.nx, x, z), this.mix(this.nz, x, z)); }
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** nhiễu giá trị mềm 0..1 */
function noise(seed: number): (x: number, z: number) => number {
  const h = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 17.3) * 43758.5453; return s - Math.floor(s); };
  return (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
}

interface Item { g: string; x: number; y: number; z: number; r: number; s: [number, number, number]; c: THREE.Color }
/** cây rìa của một tầng: chỗ, cỡ, loại; thuần để test được khoảng lùi của tán */
export function plantRim(wild: Wild, rim: Rim, seed: number, /** phần cây lớn thay bằng bụi tre */ bamboo = 0, /** phần cây sát sân thay bằng anh đào */ sakura = 0, /** đèo: cây rìa là thông, xen chừng này phần phong đỏ */ maple = 0): { kind: number; x: number; z: number; s: number; yaw: number }[] {
  const rand = rng(seed), out: { kind: number; x: number; z: number; s: number; yaw: number }[] = [], G = 2.35;
  for (let j = 0; j * G < rim.h - 1; j++) for (let i = 0; i * G < rim.w - 1; i++) {
    const x = rim.x0 + (i + 0.2 + rand() * 0.6) * G, z = rim.z0 + (j + 0.2 + rand() * 0.6) * G, s = 0.85 + rand() * 0.35, pick = Math.floor(rand() * 3), skip = rand();
    const d = rim.at(x, z) - 0.6; // 0,5 của `Rim.at`, 0,1 bù nội suy
    if (d > 17 || skip < (d > 8 ? 0.3 : 0.06)) continue;
    // tán phải nằm trọn ngoài khoảng lùi; không vừa cây lớn thì cây non
    const kind = (maple ? [rand() < maple ? 8 : 7, 7, 9] : [...(bamboo && rand() < bamboo ? [4 + Math.floor(rand() * 2)] : []), ...(sakura && d < 6.5 && rand() < sakura ? [6] : []), pick, 0, 3]).find((k) => d >= SETBACK + (TREES[k].r + Math.hypot(TREES[k].x, TREES[k].z)) * s * TREES[k].k);
    if (kind === undefined || wild.posts.some((p) => Math.hypot(p.x - x, p.z - z) < 1.6)) continue;
    out.push({ kind, x, z, s: s * TREES[kind].k, yaw: rim.yaw(x, z) + (rand() - 0.5) * 0.7 });
  }
  return out;
}

/** Đèo: chỗ kiệu qua mép phòng mà không có cửa thì cũng dựng một cổng. */
function mouths(f: FloorData): { x: number; z: number; r: number; g: string }[] {
  const out: { x: number; z: number; r: number; g: string }[] = [];
  for (const l of f.kieu!.legs) if (l.room < 0) for (const p of [l.routes[0][0], l.routes[0].at(-1)!]) {
    const r = f.rooms.find((q) => p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1); if (!r) continue;
    const z = Math.abs(p.z - r.z0) < Math.abs(p.z - r.z1) ? r.z0 : r.z1;
    if (Math.abs(p.z - z) < 4 && !f.objs.some((o) => o.kind === 'door' && Math.hypot(o.x - p.x, o.z - z) < 1)) out.push({ x: p.x, z, r: 0, g: 'pass_torii' });
  }
  return out;
}
const CLUMP_H: Record<ClumpKind, number> = { bush: 0.95, rock: 0.85, boulder: 1.75, log: 0.72, stump: 0.72 };

export class Forest {
  readonly root = new THREE.Group(); /** đất, cây, cỏ: mọi thứ trừ mưa */ readonly land = new THREE.Group();
  private batches: THREE.BatchedMesh[] = [];
  private ground: THREE.BufferGeometry[] = [];
  private grass: Grass[] = [];
  private blades = 1;
  private rain: Rain | null = null; private petals: Petals | null = null;
  /** band: chỉ dựng phần đất có z trong khoảng này (bến bè: hai đầu là sông) */
  constructor(f: FloorData, private band: readonly [number, number] = [-Infinity, Infinity]) {
    this.root.add(this.land);
    const wild = f.wild!, look = LOOKS[f.look].wild!, seed = f.seed * 77 + f.n * 13, rim = new Rim(wild, f.bounds), hall = f.bamboo?.hall, decor = f.kieu?.decor ?? f.ball?.decor ?? [], rand = rng(seed), n1 = noise(seed % 91);
    // đèo: phía gần camera là mép vực, đất tụt xuống; phía xa là sườn núi cao dần
    const pass = !!f.kieu, drop = (x: number, z: number) => { const a = rim.yaw(x, z); return smooth(0.3, 0.8, (Math.sin(a) + Math.cos(a)) * 0.707); };
    const high = (x: number, z: number) => {
      const d = rim.at(x, z); if (d <= 0.5) return 0;
      const up = smooth(0.5, 5, d) * (n1(x * 0.35, z * 0.35) * 0.55 + d * 0.035); if (!pass) return up;
      const k = drop(x, z); return (up + smooth(4, 12, d) * 2.5) * (1 - k) - smooth(1, 4.5, d) * (5 + n1(x * 0.2, z * 0.2) * 3) * k;
    };
    this.soil(rim, look, high, n1, seed, this.yardNear(f));
    const tint = (hex: number, k = 0.12) => { const c = new THREE.Color(hex), v = 1 + (rand() - 0.5) * k * 2; return c.multiplyScalar(v); };

    // cây đứng sâu thì bóng không tới sân, mà bóng của cả rừng nặng hơn phần nhìn thấy
    const close: Item[] = [], deep: Item[] = [], closeTop: Item[] = [], deepTop: Item[] = [], lush = DETAIL.grass >= 1;
    // sân Mộc Tinh camera lùi xa nhất, thấy nhiều cây nhất: ở đó chỉ cây có bóng chạm tới sân mới đổ bóng, cây và bụi khuất sâu sau hàng đầu thì bỏ
    const sun = LOOKS[f.look].sun ?? [0, 1, 0], around = this.yardNear(f), idle = (x: number, z: number, T: (typeof TREES)[number], s: number) => {
      const k = (T.y * s) / sun[1]; return around(x, z) && rim.at(x - sun[0] * k, z - sun[2] * k) > T.r * s + 0.8;
    };
    for (const t of plantRim(wild, rim, seed + 1, f.bamboo ? 0.6 : 0, LOOKS[f.look].sakura, pass ? 0.16 : 0)) {
      if (t.z < band[0] + 1.2 || t.z > band[1] - 1.2) continue;
      if (hall && Math.hypot(t.x - hall.x, t.z - hall.z) < 5.5) continue;
      if (decor.some((d) => !d.y && d.m !== 'ledge' && Math.hypot(t.x - d.x, t.z - d.z) < (f.ball && d.m === 'torii' ? 5 : 2.6))) continue;
      if (around(t.x, t.z) && rim.at(t.x, t.z) > THIN.tree) continue;
      const T = TREES[t.kind], near = rim.at(t.x, t.z) < CAST && !idle(t.x, t.z, T, t.s), trees = near ? close : deep, tops = near ? closeTop : deepTop, y = high(t.x, t.z), s: Item['s'] = [t.s, t.s, t.s], c = Math.cos(t.yaw), sn = Math.sin(t.yaw);
      if (!T.trunk) { tops.push({ g: T.crown, x: t.x, y: y + T.y, z: t.z, r: t.yaw, s, c: tint(0xc8d0c8, 0.14) }); continue; }
      // anh đào, phong mang màu sẵn
      const own = T.crown === 'sakura_crown' || T.trunk === 'maple', bark = tint(own ? 0xffffff : look.bark);
      trees.push({ g: T.trunk, x: t.x, y, z: t.z, r: t.yaw, s, c: bark }, { g: `${T.trunk}_over`, x: t.x, y: y + OVER * t.s, z: t.z, r: t.yaw, s, c: bark });
      tops.push({ g: near && lush ? `${T.crown}_lush` : T.crown, x: t.x + (T.x * c + T.z * sn) * t.s, y: y + T.y * t.s, z: t.z + (T.z * c - T.x * sn) * t.s, r: t.yaw, s, c: tint(own ? 0xffffff : look.leaf[Math.floor(rand() * 3)], 0.14) });
    }
    this.batch(close, RIM, true); this.batch(deep, RIM, false); this.batch(closeTop, CROWN, true); this.batch(deepTop, CROWN, false);

    const low: Item[] = [], G = 1.05;
    for (let j = 0; j * G < rim.h - 1; j++) for (let i = 0; i * G < rim.w - 1; i++) {
      const x = rim.x0 + (i + rand()) * G, z = rim.z0 + (j + rand()) * G, a = rand(), b = rand(), s = 0.75 + rand() * 0.6, r = rand() * 6.283, d = rim.at(x, z);
      if (d < 0.55 || d > 11 || z < band[0] + 0.4 || z > band[1] - 0.4 || a > 0.92 - d * 0.06 || wild.posts.some((p) => Math.hypot(p.x - x, p.z - z) < 1)) continue;
      if (d > THIN.low && around(x, z)) continue;
      const g = b < 0.44 ? 'shrub' : b < 0.8 ? 'fern' : b < 0.93 ? 'pebble' : 'shroom', k = g === 'shrub' && d < 1.1 ? 0.75 : 1;
      low.push({ g: lush && d < 2.6 && (g === 'shrub' || g === 'fern') ? `${g}_lush` : g, x, y: high(x, z), z, r, s: [s * k, s * k, s * k], c: g === 'pebble' ? tint(look.stone) : g === 'shroom' ? tint(0xe8dccb) : tint(b < 0.2 ? look.leaf[Math.floor(rand() * 3)] : look.low, 0.16) });
    }
    // đá cuội dọc bờ suối che mép thẳng của mặt nước
    for (const c of cells(f.fell?.brook ?? [], 0)) for (let side = 0; side < 4; side++) {
      if (!c.edge[side]) continue;
      const along = side < 2 ? c.z1 - c.z0 : c.x1 - c.x0;
      for (let t = rand() * 0.5; t < along; t += 0.45 + rand() * 0.5) {
        const e = (rand() - 0.5) * 0.5, x = side === 0 ? c.x0 + e : side === 1 ? c.x1 + e : c.x0 + t, z = side === 2 ? c.z0 + e : side === 3 ? c.z1 + e : c.z0 + t, s = 0.45 + rand() * 0.75;
        low.push({ g: 'pebble', x, y: -0.04, z, r: rand() * 6.283, s: [s, s * 0.8, s], c: tint(look.stone, 0.2) });
      }
    }
    this.batch(low, LOW, false);

    // bụi lấn vào chân hang cọp thì thấp xuống, không thì hang hạ là ngọn bụi đâm lên khỏi đá
    const den = wild.sets.find((o) => o.kind === 'den'), tall = (c: (typeof wild.clumps)[number]) => CLUMP_H[c.kind] * (den && c.kind === 'bush' && Math.hypot(c.x - den.x, c.z - den.z) < 5 ? 0.7 : 1);
    const solid: Item[] = wild.clumps.map((c) => ({ g: c.kind, x: c.x, y: 0, z: c.z, r: (c.r * Math.PI) / 180, s: [c.hx * 1.06, tall(c), c.hz * 1.08], c: tint(c.kind === 'bush' ? look.leaf[Math.floor(rand() * 3)] : c.kind === 'log' || c.kind === 'stump' ? look.bark : look.stone) }));
    // cổng và khung cửa rễ có sẵn hai gốc đúng chỗ hai trụ; lối thông trống mới dùng trụ rời
    const white = new THREE.Color(0xffffff), frames = [...wild.gates.map((g) => ({ ...g, g: pass ? 'pass_torii' : 'gate' })), ...(pass ? mouths(f) : []), ...f.objs.filter((o) => o.kind === 'door' && !wild.gates.some((g) => Math.hypot(g.x - o.x, g.z - o.z) < 1)).map((o) => ({ x: o.x, z: o.z, r: o.r, g: pass ? 'pass_torii' : 'roots_frame' }))];
    for (const o of frames) for (const [g, y] of [[o.g, 0], [`${o.g}_over`, OVER]] as const) solid.push({ g, x: o.x, y, z: o.z, r: (o.r * Math.PI) / 180, s: pass ? [0.94, 1, 1] : [1, 1, 1], c: white });
    if (hall) {
      const r = (hall.r * Math.PI) / 180, c = new THREE.Color(0xffffff), one: Item['s'] = [1, 1, 1];
      solid.push({ g: 'hall_roof', x: hall.x, y: 2.25, z: hall.z, r, s: one, c });
      for (const a of [-2.8, 2.8]) for (const b of [-1.3, 1.3]) solid.push({ g: 'hall_post', x: hall.x + a * Math.cos(r) + b * Math.sin(r), y: 0, z: hall.z - a * Math.sin(r) + b * Math.cos(r), r, s: one, c });
    }
    for (const p of wild.posts) if (!frames.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 2.5)) solid.push({ g: 'post', x: p.x, y: 0, z: p.z, r: rand() * 6.283, s: [1, 0.9 + rand() * 0.25, 1], c: tint(look.bark) });
    for (const o of wild.sets) for (const [g, y] of [[o.kind, 0], [`${o.kind}_over`, o.kind === 'den' ? DEN_OVER : OVER]] as const) solid.push({ g, x: o.x, y, z: o.z, r: (o.r * Math.PI) / 180, s: [1, 1, 1], c: white });
    const leaves: Item[] = [];
    for (const d of decor) {
      if (d.m === 'kieu') continue;
      const r = (d.r * Math.PI) / 180, y = d.y ?? 0, k = 's' in d && d.s ? d.s : 1, s: Item['s'] = [k, k, k], name = `${pass ? 'pass' : 'fair'}_${d.m}`;
      solid.push({ g: name, x: d.x, y, z: d.z, r, s, c: white });
      if (!d.y && d.m !== 'ledge') solid.push({ g: `${name}_over`, x: d.x, y: y + (d.m.startsWith('cliff') ? DEN_OVER : OVER) * k, z: d.z, r, s, c: white });
      // tán phong bày trong sân là lá, vẽ bằng chất liệu lá như tán cây rìa
      if (pass && d.m === 'maple') { const T = TREES.find((o) => o.trunk === 'maple')!, c = Math.cos(r), sn = Math.sin(r); leaves.push({ g: lush ? `${T.crown}_lush` : T.crown, x: d.x + (T.x * c + T.z * sn) * k, y: y + T.y * k, z: d.z + (T.z * c - T.x * sn) * k, r, s, c: white }); }
    }
    for (const p of f.props) if (p.m === LANTERN) solid.push({ g: LANTERN_NODE, x: p.x, y: p.y ?? 0, z: p.z, r: (p.r * Math.PI) / 180, s: [p.s ?? 1, p.s ?? 1, p.s ?? 1], c: white });
    this.batch(solid.filter((o) => o.g !== 'bush'), MAT.wall, true); this.batch([...solid.filter((o) => o.g === 'bush'), ...leaves], BUSH, true);

    if (LOOKS[f.look].rain) { this.rain = new Rain(); this.root.add(this.rain.mesh); }
    if (LOOKS[f.look].sakura) { this.petals = new Petals(); this.root.add(this.petals.mesh); }
  }
  /** trong sân nhưng sát mép: cách bìa dưới 1,3 m */
  private fringe(rim: Rim, x: number, z: number): boolean {
    return rim.at(x, z) <= 0 && (rim.at(x + 1.3, z) > 0 || rim.at(x - 1.3, z) > 0 || rim.at(x, z + 1.3) > 0 || rim.at(x, z - 1.3) > 0);
  }
  /** chỗ này có nằm quanh sân Mộc Tinh không */
  private yardNear(f: FloorData): (x: number, z: number) => boolean {
    const r = yardOf(f)?.room, m = 22;
    return (x, z) => !!r && x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m;
  }
  /** Đất một lưới 1 m có màu đỉnh, chia mảng; cỏ mọc trên chính lưới đó, mỗi mảng một lượt vẽ. */
  private soil(rim: Rim, look: WildLook, high: (x: number, z: number) => number, n1: (x: number, z: number) => number, seed: number, around: (x: number, z: number) => boolean): void {
    const earth = new THREE.Color(look.earth), moss = new THREE.Color(look.moss), far = new THREE.Color(look.far), low = new THREE.Color(look.low), c = new THREE.Color(), mat = look.wet ? WET : DRY, rand = rng(seed + 2);
    for (let cj = 0; cj < rim.h - 1; cj += CHUNK) for (let ci = 0; ci < rim.w - 1; ci += CHUNK) {
      const w = Math.min(CHUNK, rim.w - 1 - ci), h = Math.min(CHUNK, rim.h - 1 - cj), pos: number[] = [], col: number[] = [], ix: number[] = [];
      let near = Infinity;
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
        const x = rim.x0 + ci + i, z = rim.z0 + cj + j, d = rim.at(x, z), k = 0.93 + n1(x * 1.7 + 40, z * 1.7) * 0.14;
        near = Math.min(near, d);
        const edge = d + (n1(x * 0.8 + 3, z * 0.8) - 0.5) * 1.8 + (this.fringe(rim, x, z) ? 0.5 : 0);
        pos.push(x, high(x, z), z);
        c.copy(earth).lerp(moss, smooth(0.38, 0.68, n1(x * 0.17, z * 0.17) * 0.65 + n1(x * 0.5 + 9, z * 0.5) * 0.35)).lerp(far, smooth(0, 2.4, edge)).lerp(low, 0.4 * smooth(0.1, 1.6, edge) * (1 - smooth(4, 8, d))).multiplyScalar(k);
        col.push(c.r, c.g, c.b);
        // đổi chéo xen kẽ để không lộ hàng
        if (i < w && j < h && z > this.band[0] - 0.01 && z < this.band[1] - 0.99) { const a = j * (w + 1) + i, b = a + 1, e = a + w + 1, g = e + 1; if ((i + j) % 2) ix.push(a, e, b, b, e, g); else ix.push(a, e, g, a, g, b); }
      }
      if (near > OUT || !ix.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'đất'; this.ground.push(g); this.land.add(m);
      if (near > 7) continue;
      const grass = buildGrass({
        on: g, density: around(rim.x0 + ci + w / 2, rim.z0 + cj + h / 2) ? 9 * THIN.grass : 9, height: 0.34, width: 0.06, seed: Math.floor(rand() * 1e6), vivid: 1.3,
        grow: (p, color) => { const d = rim.at(p.x, p.z), k = d <= 0 ? (this.fringe(rim, p.x, p.z) && n1(p.x * 1.1, p.z * 1.1) > 0.45 ? 0.4 : n1(p.x * 0.45, p.z * 0.45) > 0.72 ? 0.16 : 0) : smooth(0, 1, d) * (1 - smooth(4.5, 7, d)); color.lerp(low, 0.35 * smooth(0, 1.5, d)); return k; },
      });
      // mỗi mảng tự loại khi ngoài khung, và chỉ vẽ một lượt thay vì mặt sau rồi mặt trước
      grass.mesh.geometry.boundingSphere = g.boundingSphere!.clone(); grass.mesh.frustumCulled = true; (grass.mesh.material as THREE.Material).forceSinglePass = true; grass.mesh.name = 'cỏ';
      this.grass.push(grass); this.land.add(grass.mesh);
    }
  }
  /** Mảnh mặt đất nằm trong khung này, cắt nguyên từ lưới đất: cùng hình, cùng màu, cùng vật liệu. */
  cut(x0: number, z0: number, x1: number, z1: number): THREE.Mesh {
    const pos: number[] = [], nor: number[] = [], col: number[] = [];
    for (const g of this.ground) {
      const ix = g.index!, [p, n, c] = ['position', 'normal', 'color'].map((k) => g.attributes[k]);
      for (let i = 0; i < ix.count; i += 3) {
        const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], x = (p.getX(v[0]) + p.getX(v[1]) + p.getX(v[2])) / 3, z = (p.getZ(v[0]) + p.getZ(v[1]) + p.getZ(v[2])) / 3;
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        for (const k of v) { pos.push(p.getX(k), 0, p.getZ(k)); nor.push(n.getX(k), n.getY(k), n.getZ(k)); col.push(c.getX(k), c.getY(k), c.getZ(k)); }
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    const m = new THREE.Mesh(g, (this.land.children.find((o) => o.name === 'đất') as THREE.Mesh).material);
    m.receiveShadow = true; m.name = 'mặt bãi';
    return m;
  }
  private batch(items: Item[], mat: THREE.Material, cast: boolean): void {
    if (!items.length) return;
    const geos = new Map<string, number>(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4();
    let v = 0;
    for (const o of items) if (!geos.has(o.g)) { geos.set(o.g, -1); v += wood(o.g).attributes.position.count; }
    const bm = new THREE.BatchedMesh(items.length, v, 1, mat);
    bm.castShadow = cast; cullShadow(bm); bm.receiveShadow = true; bm.sortObjects = false; bm.name = mat === RIM ? 'cây rìa' : mat === CROWN ? 'tán cây' : mat === BUSH ? 'bụi cản' : cast ? 'vật rừng' : 'bụi thấp';
    for (const g of geos.keys()) geos.set(g, bm.addGeometry(wood(g)));
    for (const o of items) { const id = bm.addInstance(geos.get(o.g)!); bm.setMatrixAt(id, m.compose(new THREE.Vector3(o.x, o.y, o.z), q.setFromAxisAngle(up, o.r), new THREE.Vector3(...o.s))); bm.setColorAt(id, o.c); }
    this.batches.push(bm); this.land.add(bm);
  }
  update(dt: number, focus: { x: number; z: number }): void {
    if (this.blades !== DETAIL.grass) { this.blades = DETAIL.grass; for (const g of this.grass) g.amount(this.blades); }
    for (const g of this.grass) g.time.value += dt;
    this.rain?.update(focus); this.petals?.update(focus);
  }
  dispose(): void {
    for (const b of this.batches) b.dispose();
    for (const g of this.ground) g.dispose();
    for (const g of this.grass) g.dispose();
    this.rain?.dispose(); this.petals?.dispose(); this.root.removeFromParent();
  }
}
