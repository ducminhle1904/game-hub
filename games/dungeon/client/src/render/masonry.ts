// Đá lát sàn và đá xếp tường dựng bằng hình thật. Thuần three, không đụng DOM.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import type { Placed } from '../../../shared/types.ts';

type RGB = [number, number, number];
type V3 = [number, number, number];
const lin = (r: number, g: number, b: number): RGB => { const c = new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); return [c.r, c.g, c.b]; };
// texel của ảnh màu KayKit: sàn ở uv 0.68,0.129 · vữa tường ở uv 0.17,0.13. Sàn nhân thêm 0,85 như màu món cũ vẫn nhân.
const FLOOR_RGB = lin(149, 141, 132).map((v) => v * 0.74) as RGB, WALL_RGB = lin(127, 138, 143);
const scale = (c: RGB, k: number, warm = 0): RGB => [c[0] * k * (1 + warm), c[1] * k, c[2] * k * (1 - warm)];

class Build {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  vert(p: V3, n: V3, c: RGB): number {
    const l = Math.hypot(...n);
    this.pos.push(...p); this.nor.push(n[0] / l, n[1] / l, n[2] / l); this.col.push(...c);
    return this.pos.length / 3 - 1;
  }
  /** chiều quay tự chọn theo pháp tuyến của ba đỉnh */
  tri(a: number, b: number, c: number): void {
    const P = this.pos, N = this.nor, ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    let d = 0;
    const f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let k = 0; k < 3; k++) d += f[k] * (N[a * 3 + k] + N[b * 3 + k] + N[c * 3 + k]);
    if (d < 0) this.idx.push(a, c, b); else this.idx.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number): void { this.tri(a, b, c); this.tri(a, c, d); }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return g;
  }
}

// ───────── sàn ─────────
const CELL = 0.5;
/** cỡ ô (đơn vị 0,5 m) và tỉ lệ */
const SIZES: [number, number, number][] = [[4, 3, 10], [3, 4, 10], [3, 3, 20], [3, 2, 15], [2, 3, 15], [2, 2, 20]];
const FILL: [number, number][] = [[2, 1], [1, 2], [1, 1]];
export interface Slab { x: number; z: number; w: number; d: number }

const halfOf = (p: Placed): number => (p.m.includes('small') ? 1 : 2);

/** Mặt nạ lưới 0,5 m gộp từ các ô gốc. */
export function floorMask(floor: Placed[]): Set<string> {
  const mask = new Set<string>();
  for (const p of floor) {
    const h = halfOf(p);
    for (let i = Math.round((p.x - h) / CELL); i < Math.round((p.x + h) / CELL); i++)
      for (let j = Math.round((p.z - h) / CELL); j < Math.round((p.z + h) / CELL); j++) mask.add(`${i},${j}`);
  }
  return mask;
}

/** Lát chữ nhật phủ kín mặt nạ, quét từ góc. Toạ độ trả về tính bằng mét. */
export function layout(mask: Set<string>, seed: number): Slab[] {
  const rand = rng(seed), own = new Map<string, { i: number; j: number; w: number; h: number }>();
  const cells = [...mask].map((k) => k.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const out: Slab[] = [];
  const free = (i: number, j: number) => mask.has(`${i},${j}`) && !own.has(`${i},${j}`);
  const fits = (i: number, j: number, w: number, h: number) => {
    for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) if (!free(i + a, j + b)) return false;
    return true;
  };
  /** số lỗi: bốn góc gặp nhau, đường ron thẳng quá 4 m */
  const faults = (i: number, j: number, w: number, h: number) => {
    let n = 0;
    const at = (x: number, y: number) => own.get(`${x},${y}`);
    // góc dưới trái và trên phải
    const l = at(i - 1, j + h - 1), ld = at(i - 1, j + h);
    if (l && ld && l !== ld) n++;
    const u = at(i + w - 1, j - 1), ur = at(i + w, j - 1);
    if (u && ur && u !== ur && free(i + w, j)) n++;
    // ron dọc ở cạnh phải, nối lên trên
    let len = h;
    for (let y = j - 1; len <= 8; y--, len++) { const a = at(i + w - 1, y); if (!a || a.i + a.w !== i + w || !mask.has(`${i + w},${y}`)) break; }
    if (len > 8 && mask.has(`${i + w},${j}`)) n++;
    // ron ngang ở cạnh dưới, nối sang trái
    len = w;
    for (let x = i - 1; len <= 8; x--, len++) { const a = at(x, j + h - 1); if (!a || a.j + a.h !== j + h || !mask.has(`${x},${j + h}`)) break; }
    if (len > 8 && mask.has(`${i},${j + h}`)) n++;
    return n;
  };
  for (const [i, j] of cells) {
    if (!free(i, j)) continue;
    let pick: [number, number] | undefined;
    const main = SIZES.filter(([w, h]) => fits(i, j, w, h));
    if (main.length) {
      const bad = main.map(([w, h]) => faults(i, j, w, h)), low = Math.min(...bad), ok = main.filter((_, k) => bad[k] === low);
      let r = rand() * ok.reduce((s, o) => s + o[2], 0);
      const o = ok.find((v) => (r -= v[2]) <= 0) ?? ok[ok.length - 1];
      pick = [o[0], o[1]];
    } else {
      const ok = FILL.filter(([w, h]) => fits(i, j, w, h)), best = ok.filter(([w, h]) => !faults(i, j, w, h));
      const list = best.length ? best : ok;
      pick = list.length > 1 && rand() < 0.5 ? list[1] : list[0];
    }
    const [w, h] = pick, r = { i, j, w, h };
    for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) own.set(`${i + a},${j + b}`, r);
    out.push({ x: i * CELL, z: j * CELL, w: w * CELL, d: h * CELL });
  }
  return out;
}

type P2 = [number, number];
const GAP = 0.03, MORTAR_Y = -0.05, TOP_MAX = 0.015;

/** Đa giác của một phiến: góc vát, thỉnh thoảng một góc mẻ, mép cạnh dài cong nhẹ. */
function outline(x0: number, z0: number, x1: number, z1: number, rand: () => number): P2[] {
  const chip = rand() < 0.125 ? Math.floor(rand() * 4) : -1, small = Math.min(x1 - x0, z1 - z0);
  const cut = [0, 1, 2, 3].map((k) => Math.min(k === chip ? 0.15 + rand() * 0.1 : 0.02 + rand() * 0.06, small * 0.35));
  const c: P2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], pts: P2[] = [];
  for (let k = 0; k < 4; k++) {
    const p = c[k], prev = c[(k + 3) % 4], next = c[(k + 1) % 4], t = cut[k];
    const to = (q: P2, d: number): P2 => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) * d) / l, p[1] + ((q[1] - p[1]) * d) / l]; };
    pts.push(to(prev, t), to(next, t));
    const len = Math.hypot(next[0] - p[0], next[1] - p[1]);
    if (len > 0.9) {
      const bow = rand() * 0.012, nx = -(next[1] - p[1]) / len, nz = (next[0] - p[0]) / len;
      pts.push([(p[0] + next[0]) / 2 + nx * bow, (p[1] + next[1]) / 2 + nz * bow]);
    }
  }
  return pts;
}

/** Một viên đá: tâm, vòng trong cách mép 5 cm, vòng ngoài thấp hơn 3,5 cm. */
function stoneTop(b: Build, pts: P2[], color: RGB, rand: () => number): void {
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const hx = Math.max(1e-3, (Math.max(...xs) - Math.min(...xs)) / 2), hz = Math.max(1e-3, (Math.max(...zs) - Math.min(...zs)) / 2);
  const h = -0.01 + rand() * 0.02;
  let tx = (rand() - 0.5) * 0.0174, tz = (rand() - 0.5) * 0.0174;
  const rise = Math.abs(tx) * hx + Math.abs(tz) * hz, room = TOP_MAX - 0.0005 - h;
  if (rise > room) { tx *= room / rise; tz *= room / rise; }
  const y = (x: number, z: number) => h + tx * (x - cx) + tz * (z - cz);
  const kx = Math.max(0.5, 1 - 0.05 / hx), kz = Math.max(0.5, 1 - 0.05 / hz);
  const ring = (inner: boolean, t: number, drop: number, c: RGB) => pts.map(([px, pz]) => {
    const x = inner ? cx + (px - cx) * kx : px, z = inner ? cz + (pz - cz) * kz : pz;
    // hướng ra ngoài: nghiêng theo cạnh gần nhất
    let ox = (px - cx) / hx, oz = (pz - cz) / hz;
    ox *= ox * ox * ox * ox; oz *= oz * oz * oz * oz;
    const l = Math.hypot(ox, oz) || 1;
    return b.vert([x, y(x, z) - drop, z], [(ox / l) * t - tx * (1 - t), 1 - t, (oz / l) * t - tz * (1 - t)], c);
  });
  const mid = b.vert([cx, h, cz], [-tx, 1, -tz], color);
  const a = ring(true, 0.2, 0, scale(color, 1.12)), o = ring(false, 0.65, 0.035, scale(color, 0.55));
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    b.tri(mid, a[i], a[j]);
    b.quad(a[i], o[i], o[j], a[j]);
  }
}

function flat(b: Build, x0: number, z0: number, x1: number, z1: number, y: number, c: RGB): void {
  const v = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => b.vert([x, y, z], [0, 1, 0], c));
  b.quad(v[0], v[1], v[2], v[3]);
}

/** Vỡ một phiến thành 3 hay 4 mảnh quanh một điểm trong. */
function shards(x0: number, z0: number, x1: number, z1: number, rand: () => number): P2[][] {
  const w = x1 - x0, d = z1 - z0, c: P2 = [x0 + w * (0.35 + rand() * 0.3), z0 + d * (0.35 + rand() * 0.3)];
  const n = rand() < 0.5 ? 3 : 4, per = 2 * (w + d), start = rand() * per;
  const on = (s: number): P2 => {
    s %= per;
    if (s < w) return [x0 + s, z0];
    if (s < w + d) return [x1, z0 + s - w];
    if (s < 2 * w + d) return [x1 - (s - w - d), z1];
    return [x0, z1 - (s - 2 * w - d)];
  };
  const marks = Array.from({ length: n }, (_, k) => start + ((k + (rand() - 0.5) * 0.4) * per) / n);
  return marks.map((s0, k) => {
    const s1 = k === n - 1 ? marks[0] + per : marks[k + 1];
    const pts: P2[] = [c, on(s0)];
    for (const q of [0, w, w + d, 2 * w + d, per, per + w, per + w + d, per + 2 * w + d, 2 * per]) if (q > s0 && q < s1) pts.push(on(q));
    pts.push(on(s1));
    // co về trọng tâm để thành khe nứt
    const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, mz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return pts.map(([px, pz]): P2 => { const l = Math.hypot(px - mx, pz - mz) || 1, k2 = Math.max(0.6, 1 - 0.015 / l); return [mx + (px - mx) * k2, mz + (pz - mz) * k2]; });
  });
}

/** Sàn lát phiến, chia mảng 12 m. `floor` là ô gốc của tầng; chỗ ô `broken` thì đá vỡ. */
export function pave(floor: Placed[], seed: number): THREE.BufferGeometry[] {
  const mask = floorMask(floor), rand = rng(seed ^ 0x57a9e);
  const broken = floor.filter((p) => p.m.includes('broken'));
  const chunks = new Map<string, Build>();
  const chunk = (x: number, z: number) => {
    const k = `${Math.floor(x / 12)},${Math.floor(z / 12)}`;
    let b = chunks.get(k);
    if (!b) chunks.set(k, (b = new Build()));
    return b;
  };
  const mortar = scale(FLOOR_RGB, 0.28);
  // lớp vữa phẳng lì nên dồn các ô liền nhau trong mảng thành tấm lớn: hình không đổi mà bớt hai tam giác mỗi ô nửa mét
  const laid = new Set<string>(), free = (i: number, j: number) => mask.has(`${i},${j}`) && !laid.has(`${i},${j}`), edge = (i: number) => (Math.floor((i * CELL) / 12) + 1) * (12 / CELL);
  for (const key of mask) {
    const [i, j] = key.split(',').map(Number), i1 = edge(i), j1 = edge(j);
    if (!free(i, j)) continue;
    let w = 1, h = 1;
    while (i + w < i1 && free(i + w, j)) w++;
    while (j + h < j1 && Array.from({ length: w }, (_, k) => free(i + k, j + h)).every(Boolean)) h++;
    for (let a = i; a < i + w; a++) for (let b = j; b < j + h; b++) laid.add(`${a},${b}`);
    flat(chunk(i * CELL, j * CELL), i * CELL, j * CELL, (i + w) * CELL, (j + h) * CELL, MORTAR_Y, mortar);
  }
  for (const s of layout(mask, seed)) {
    const b = chunk(s.x + s.w / 2, s.z + s.d / 2), color = scale(FLOOR_RGB, 1 + (rand() - 0.5) * 0.26, (rand() - 0.5) * 0.08);
    const x0 = s.x + GAP / 2, z0 = s.z + GAP / 2, x1 = s.x + s.w - GAP / 2, z1 = s.z + s.d - GAP / 2;
    const hit = broken.some((p) => p.x + 1 > s.x + 0.25 && p.x - 1 < s.x + s.w - 0.25 && p.z + 1 > s.z + 0.25 && p.z - 1 < s.z + s.d - 0.25);
    if (hit && s.w * s.d <= 2.25 && rand() < 0.35) {
      const lost = s.w * s.d <= 1 && rand() < 0.25 ? Math.floor(rand() * 3) : -1;
      shards(x0, z0, x1, z1, rand).forEach((pts, k) => { if (k !== lost) stoneTop(b, pts, scale(color, 0.9 + rand() * 0.15), rand); });
    } else stoneTop(b, outline(x0, z0, x1, z1, rand), color, rand);
  }
  return [...chunks.values()].map((b) => b.geometry());
}

/** Phần nhô trên mặt ô (cỏ, đá vụn) của model ô sàn: giữ tam giác có đỉnh cao hơn 0,155. */
export function protruding(geo: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const ix = geo.index!.array, p = geo.attributes.position, keep: number[] = [];
  for (let t = 0; t < ix.length; t += 3) if (Math.max(p.getY(ix[t]), p.getY(ix[t + 1]), p.getY(ix[t + 2])) > 0.155) keep.push(ix[t], ix[t + 1], ix[t + 2]);
  if (!keep.length) return null;
  const g = geo.clone();
  g.setIndex(keep);
  return g;
}

// ───────── tường ─────────
const HALF = 2, FACE = 0.25, Q = 0.05, COLS = 80, ROWS = 90, ZMAX = 0.33, WGAP = 0.025, BEVEL = 0.04;

/** Bỏ vữa phẳng và gạch lẻ của model tường. `mask[0]` là mặt +z, `mask[1]` là mặt −z, ô 5 cm. */
function strip(geo: THREE.BufferGeometry): { bare: THREE.BufferGeometry; mask: Uint8Array[]; plaster: number[][][] } {
  const ix = geo.index!.array, p = geo.attributes.position, n = p.count;
  const par = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  const at = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`, j = at.get(k);
    if (j === undefined) at.set(k, i); else par[find(i)] = find(j);
  }
  for (let t = 0; t < ix.length; t += 3) { par[find(ix[t])] = find(ix[t + 1]); par[find(ix[t + 1])] = find(ix[t + 2]); }
  const box = new Map<number, THREE.Box3>(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    let b = box.get(r);
    if (!b) box.set(r, (b = new THREE.Box3()));
    b.expandByPoint(v.fromBufferAttribute(p, i));
  }
  const brick = (b: THREE.Box3) => b.max.x - b.min.x < 0.62 && b.max.y - b.min.y < 0.33 && b.min.y > 0.5 &&
    Math.min(Math.abs(b.min.z), Math.abs(b.max.z)) > 0.2 && Math.max(Math.abs(b.min.z), Math.abs(b.max.z)) < 0.335 && b.min.z * b.max.z > 0;
  const mask = [new Uint8Array(COLS * ROWS), new Uint8Array(COLS * ROWS)], plaster: number[][][] = [[], []], keep: number[] = [];
  for (let t = 0; t < ix.length; t += 3) {
    const tri = [ix[t], ix[t + 1], ix[t + 2]];
    if (brick(box.get(find(tri[0]))!)) continue;
    const [a, b, c] = tri.map((i) => [p.getX(i), p.getY(i), p.getZ(i)]);
    const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const s = [1, -1].findIndex((z) => nz * z > 1e-6 && [a, b, c].every((q) => Math.abs(q[2] - z * FACE) < 0.006));
    if (s < 0) { keep.push(...tri); continue; }
    plaster[s].push([a[0], a[1], b[0], b[1], c[0], c[1]]);
    const edge = (x: number, y: number, u: number[], w: number[]) => (w[0] - u[0]) * (y - u[1]) - (w[1] - u[1]) * (x - u[0]);
    const sg = Math.sign(nz);
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
      const x = -HALF + (i + 0.5) * Q, y = (j + 0.5) * Q;
      if (edge(x, y, a, b) * sg >= -1e-6 && edge(x, y, b, c) * sg >= -1e-6 && edge(x, y, c, a) * sg >= -1e-6) mask[s][j * COLS + i] = 1;
    }
  }
  const bare = geo.clone();
  bare.setIndex(keep);
  return { bare, mask, plaster };
}

interface Course { x0: number; x1: number; y0: number; y1: number; z: number; color: RGB; bevL: boolean; bevR: boolean }

function tint(rand: () => number, row: number): RGB {
  const c = scale(WALL_RGB, (1 + (rand() - 0.5) * 0.34) * (0.8 + 0.045 * row), (rand() - 0.5) * 0.08), t = rand();
  if (t < 0.06) return [c[0] * 0.6, c[1] * 0.7, c[2] * 0.66]; // viên ẩm: tối hẳn đi, chỉ ngả xanh một chút vì đèn lửa vàng kéo màu lục thành mù tạt
  if (t < 0.12) return [c[0] * 1.1, c[1] * 0.96, c[2] * 0.84]; // ngả nâu
  return c;
}

/** hàng đá từ dưới lên: chân tường khối lớn, xen hàng mỏng cho mắt khỏi thấy kẻ ô */ const ROWS_H = [0.65, 0.4, 0.6, 0.45, 0.6], LAST = ROWS_H.length - 1;
/** Các viên của một biến thể; viên vắt qua hai đầu tường giống nhau ở mọi biến thể. */
function courses(variant: number, y0: number, y1: number): Course[] {
  const seam = rng(911), rand = rng(1013 + variant * 7919), out: Course[] = [];
  const k = (y1 - y0) / 2.7;
  let y = y0, prev: number[] = [];
  for (let row = 0; row <= LAST; row++) {
    const top = row === LAST ? y1 : Math.round((y + ROWS_H[row] * k) / Q) * Q;
    const L = 0.85 + seam() * 0.45, a = Math.round((L * (row % 2 ? 0.7 : 0.3)) / Q) * Q, b = Math.round((L - a) / Q) * Q;
    const seamZ = 0.28 + seam() * 0.05, seamColor = tint(seam, row);
    let lens: number[] = [], joints: number[] = [];
    for (let tries = 0; tries < 40; tries++) {
      lens = []; joints = [];
      let left = Math.round((2 * HALF - a - b) / Q), x = -HALF + b;
      joints.push(x);
      while (left > 30) {
        const len = 11 + Math.floor(rand() * Math.min(20, left - 21));
        lens.push(len); left -= len; x += len * Q; joints.push(x);
      }
      lens.push(left); joints.push(HALF - a);
      if (!joints.some((j) => prev.some((q) => Math.abs(j - q) < 0.12))) break;
    }
    prev = joints;
    out.push({ x0: -HALF, x1: -HALF + b, y0: y, y1: top, z: seamZ, color: seamColor, bevL: false, bevR: true });
    let x = -HALF + b;
    for (const len of lens) {
      out.push({ x0: x, x1: x + len * Q, y0: y, y1: top, z: 0.28 + rand() * 0.05, color: tint(rand, row), bevL: true, bevR: true });
      x += len * Q;
    }
    out.push({ x0: HALF - a, x1: HALF, y0: y, y1: top, z: seamZ, color: seamColor, bevL: true, bevR: false });
    y = top;
  }
  return out;
}

/** Cắt viên theo mặt nạ thành các chữ nhật, viên không vướng lỗ thì giữ nguyên một khối. */
function clip(c: Course, mask: Uint8Array): Course[] {
  const i0 = Math.round((c.x0 + HALF) / Q), i1 = Math.round((c.x1 + HALF) / Q), j0 = Math.round(c.y0 / Q), j1 = Math.round(c.y1 / Q);
  const used = new Set<number>(), out: Course[] = [];
  const ok = (i: number, j: number) => mask[j * COLS + i] === 1 && !used.has(j * COLS + i);
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    if (!ok(i, j)) continue;
    let w = 1, h = 1;
    while (i + w < i1 && ok(i + w, j)) w++;
    grow: while (j + h < j1) { for (let a = 0; a < w; a++) if (!ok(i + a, j + h)) break grow; h++; }
    for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) used.add((j + b) * COLS + i + a);
    if (w >= 3 && h >= 3) out.push({ ...c, x0: -HALF + i * Q, x1: -HALF + (i + w) * Q, y0: j * Q, y1: (j + h) * Q, bevL: c.bevL || i > i0, bevR: c.bevR || i + w < i1 });
  }
  return out;
}

function block(b: Build, c: Course, s: 1 | -1): void {
  const gl = c.bevL ? WGAP / 2 : 0, gr = c.bevR ? WGAP / 2 : 0;
  const x0 = c.x0 + gl, x1 = c.x1 - gr, y0 = c.y0 + WGAP / 2, y1 = c.y1 - WGAP / 2, z = Math.min(ZMAX, c.z);
  const ring = (inset: number, d: number, t: number, col: RGB) => {
    const l = c.bevL ? inset : 0, r = c.bevR ? inset : 0, ox = (on: boolean, v: number) => (on ? v * t : 0);
    const n = (x: number, y: number): V3 => [x, y * t, s * (1 - t)];
    return [
      b.vert([x0 + l, y0 + inset, s * d], n(ox(c.bevL, -1), -1), col), b.vert([x1 - r, y0 + inset, s * d], n(ox(c.bevR, 1), -1), col),
      b.vert([x1 - r, y1 - inset, s * d], n(ox(c.bevR, 1), 1), col), b.vert([x0 + l, y1 - inset, s * d], n(ox(c.bevL, -1), 1), col),
    ];
  };
  const base = ring(0, FACE, 1, scale(c.color, 0.55)), edge = ring(0, z - BEVEL, 0.65, scale(c.color, 0.85)), face = ring(BEVEL, z, 0.18, scale(c.color, 1.06));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    // đầu cắt ở mép tường không cần mặt bên
    if ((i === 3 && !c.bevL) || (i === 1 && !c.bevR)) continue;
    b.quad(base[i], base[j], edge[j], edge[i]);
    b.quad(edge[i], edge[j], face[j], face[i]);
  }
  b.quad(face[0], face[1], face[2], face[3]);
}

/** Thay vữa phẳng và gạch lẻ bằng tường xếp đá. Trả model đã gọt và mỗi biến thể một hình đá (kèm tấm vữa tối). */
export function masonry(geo: THREE.BufferGeometry, variants = 1): { bare: THREE.BufferGeometry; stones: THREE.BufferGeometry[] } {
  const { bare, mask, plaster } = strip(geo);
  if (!plaster[0].length && !plaster[1].length) return { bare: geo, stones: [] };
  const ys = plaster.flat().flatMap((t) => [t[1], t[3], t[5]]), y0 = Math.round(Math.min(...ys) / Q) * Q, y1 = Math.round(Math.max(...ys) / Q) * Q;
  const stones = Array.from({ length: variants }, (_, variant) => {
    const b = new Build(), mortar = scale(WALL_RGB, 0.3);
    ([1, -1] as const).forEach((s, side) => {
      for (const t of plaster[side]) {
        const v = [0, 2, 4].map((i) => b.vert([t[i], t[i + 1], s * FACE], [0, 0, s], mortar));
        b.tri(v[0], v[1], v[2]);
      }
      for (const c of courses(variant, y0, y1)) for (const piece of clip(c, mask[side])) block(b, piece, s);
    });
    return b.geometry();
  });
  return { bare, stones };
}
