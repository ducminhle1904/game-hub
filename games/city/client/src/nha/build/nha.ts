// Khung dựng một ngôi nhà. Nhà là mấy khối tường có lưới ô cửa, thêm mái, thêm các món đóng dấu từ kho.
// Lưới ô cửa giống hệt nhau ở mọi bậc xa gần, nên một bảng "ô cửa -> phòng" dùng được cho cả bậc gần lẫn bậc xa.
import { rng } from '@hub/core/math.ts';
import { FACES, face, type FaceName, type Trim } from './facades.ts';
import { K, Mesh, lin, mul, pack, rect, type Packed, type Place, type V2, type V3 } from './mesh.ts';
import { digitAt } from './signs.ts';
import { pic } from './street.ts';

/** 0 đứng cạnh, 1 bên kia phố, 2 cuối phố, 3 xa, 4 lượt bóng */ export type Level = 0 | 1 | 2 | 3 | 4;
/** lớp vỏ: cách chia cửa, màu khung, màu tường, loại mặt */ export interface Skin { face: FaceName; trim: Trim; col: V3; kind: number }
/** một đoạn tường trên một cạnh: từ `a` tới `b` mét, `n` ô cửa bắt đầu từ ô số `u`; n = 0 là tường kín */ export interface Seg { a: number; b: number; n: number; u: number; /** ô cửa của đoạn này nằm trên khối lồi, không vẽ tường ở đây */ out?: boolean }
interface Grid { f0: number; f1: number; segs: Seg[][]; w: number; d: number; x: number; z: number }
/** nẹp nổi quanh cửa sổ khi đứng gần */ export type Dress = 'none' | 'stone' | 'key' | 'hood' | 'wood' | 'shut' | 'arch' | 'box';
const BLANK: Record<number, number> = { [K.wall]: K.brick, [K.siding]: K.board, [K.stone]: K.brick }, YAW = [0, Math.PI / 2, Math.PI, -Math.PI / 2], kho = new Map<string, Packed>();
/** món trong kho, dựng một lần cho mọi nhà */ export const stamp = (name: string, make: () => Mesh): Packed => { let s = kho.get(name); if (!s) kho.set(name, (s = pack([make()]))); return s; };
export const white: V3 = [0.95, 0.95, 0.95];

export interface WallOpt { s: Skin; f0: number; f1: number; w?: number; d?: number; x?: number; z?: number; /** cạnh không có cửa sổ, cạnh không dựng: chữ trong 'trfl' trước, phải, sau, trái là t r s l */ blind?: string; skip?: string; /** chỗ chừa trên mặt trước: giữa ở x, nửa bề rộng; `n` > 0 thì là khối lồi có n ô cửa */ gaps?: [x: number, half: number, n?: number][]; /** nẹp nổi mặt trước, mặt bên */ dress?: Dress; dress2?: Dress; tint?: V3; lo?: V3; y0?: number; y1?: number; flood?: V2 }
export class H {
  readonly hull = new Mesh(); readonly kit: Place[] = []; readonly grids: Grid[] = []; /** ô chữ của nhà này; -1 là dùng biển mẫu */ slot = -1; /** đã treo biển chữ chưa */ signed = false; readonly off: number[]; readonly per: number;
  /** số ngẫu nhiên cho dáng, cho chi tiết */ readonly k: () => number;
  readonly lv: Level; readonly w: number; readonly d: number; readonly floors: number; readonly rise: number; readonly base: number; readonly seed: number; /** 0..95: 12 màu x 8 dáng, khác hết trong 60 m */ readonly code: number;
  constructor(lv: Level, w: number, d: number, floors: number, rise: number, base: number, seed: number, code: number, min = 1.5) {
    this.lv = lv; this.w = w; this.d = d; this.floors = floors; this.rise = rise; this.base = base; this.seed = seed; this.code = code; this.k = rng(seed * 31 + 7); const a = Math.ceil(w / min) + 3, b = Math.ceil(d / min) + 2; this.off = [0, a, a + b, a * 2 + b]; this.per = 2 * (a + b);
  }
  get tone() { return this.code % 12; } get form() { return Math.floor(this.code / 12); }
  /** cao độ sàn tầng f */ y(f: number) { return this.base + f * this.rise; }
  /** đặt một món. `lv`: bậc thô nhất còn vẽ nó */
  put(name: string, make: () => Mesh, x: number, y: number, z: number, yaw = 0, o: { lv?: number; tint?: V3 | null; sx?: number; sy?: number } = {}): void { if (this.lv <= (o.lv ?? 0)) this.kit.push({ s: stamp(name, make), x, y, z, yaw, sx: o.sx ?? 1, sy: o.sy ?? 1, tint: o.tint ?? null }); }
  walls(o: WallOpt): Grid {
    const { s } = o, w = o.w ?? this.w, d = o.d ?? this.d, x = o.x ?? 0, z = o.z ?? 0, P = rect(w, d, x, z), F = FACES[s.face], y0 = o.y0 ?? this.y(o.f0), y1 = o.y1 ?? this.y(o.f1), g = this.hull, row = face(s.face, s.trim), blank = BLANK[s.kind] ?? K.plain, segs: Seg[][] = [], fine = this.lv < 3;
    for (let i = 0; i < 4; i++) {
      const len = i % 2 ? d : w, L: Seg[] = []; let u = this.off[i]; segs.push(L); if (o.skip?.includes('trsl'[i])) continue; const add = (a: number, b: number, n = Math.max(b - a < F.bay * 0.62 ? 0 : 1, Math.round((b - a) / F.bay)), out = false) => { if (b - a < 0.02) return; L.push({ a, b, n, u, out }); u += n; };
      if (o.blind?.includes('trsl'[i])) add(0, len, 0); else if (i || !o.gaps?.length) add(0, len); else { let a = 0; for (const [gx, h, n] of o.gaps) { const c = gx - x + w / 2; add(a, c - h); add(c - h, c + h, n ?? 0, !!n); a = c + h; } add(a, len); }
      const A = P[i], B = P[(i + 1) % 4], at = (t: number): V2 => [A[0] + ((B[0] - A[0]) * t) / len, A[1] + ((B[1] - A[1]) * t) / len], lo = o.lo ?? mul(s.col, o.f0 ? 0.95 : 0.84);
      g.row = row; const far: Seg[] = [{ a: 0, b: len, n: L.reduce((q, e) => q + e.n, 0), u: this.off[i] }];
      for (const e of fine ? L : far) {
        if (e.out && fine) { continue; } const p = at(e.a), q = at(e.b); g.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], lo, s.col, e.n ? s.kind : blank, [e.u, 0, e.u + e.n, 0, e.u + e.n, 0, e.u, 0], o.flood);
        const dr = i ? o.dress2 : o.dress; if (!this.lv && dr && dr !== 'none' && e.n) { const bw = (e.b - e.a) / e.n; for (let f = o.f0; f < o.f1; f++) for (let c = 0; c < e.n; c++) { const m = at(e.a + (c + 0.5) * bw); this.trim(s.face, dr, bw, m[0], this.y(f), m[1], YAW[i], o.tint ?? null); } }
      }
    }
    const G = { f0: o.f0, f1: o.f1, segs, w, d, x, z }; this.grids.push(G); return G;
  }
  /** nẹp nổi của một cửa sổ rộng `bw` mét, chân tầng ở y */
  trim(fn: FaceName, dr: Dress, bw: number, x: number, y: number, z: number, yaw: number, tint: V3 | null): void { const q = Math.round(bw * 20) / 20; this.put(`cs-${fn}-${dr}-${q}-${this.rise}`, () => windowTrim(fn, dr, q, this.rise), x, y, z, yaw, { tint }); }
  /** khối cửa sổ lồi (bay window) trên mặt trước: nửa bát giác rộng 2 `half`, nhô `out`. Gọi sau `walls` có `gaps` ghi số ô cửa. */
  bay(G: Grid, i: number, s: Skin, out: number, o: { y0?: number; y1?: number; roof?: V3 | null; foot?: V3; /** đáy phẳng, để không che biển tiệm bên dưới */ level?: boolean; round?: boolean } = {}): void {
    const e = G.segs[0].filter((q) => q.out)[i], y0 = o.y0 ?? this.y(G.f0), y1 = o.y1 ?? this.y(G.f1), xa = G.x - G.w / 2 + e.a, xb = G.x - G.w / 2 + e.b, zf = G.z + G.d / 2, c = Math.min(out * 1.05, (xb - xa) * 0.28), g = this.hull; if (this.lv > 2) return;
    const P: V2[] = o.round ? Array.from({ length: 7 }, (_, q) => { const a = (q / 6) * Math.PI; return [(xa + xb) / 2 - (Math.cos(a) * (xb - xa)) / 2, zf + Math.sin(a) ** 0.8 * out]; }) : [[xa, zf], [xa + c, zf + out], [xb - c, zf + out], [xb, zf]];
    g.row = face(s.face, s.trim); for (let q = 0; q < P.length - 1; q++) { const a = P[q], b = P[q + 1], wide = !o.round && q === 1, n = wide ? e.n : 1, u = wide ? e.u : o.round ? e.u + Math.min(e.n - 1, Math.floor((q / 6) * e.n)) : q ? e.u + e.n - 1 : e.u; g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], mul(s.col, 0.95), s.col, s.kind, [u, 0, u + n, 0, u + n, 0, u, 0]); }
    const C = o.foot ?? mul(s.col, 0.8), T = o.roof === undefined ? mul(s.col, 0.9) : o.roof, M: V2 = [(xa + xb) / 2, zf]; for (let q = 0; q < P.length - 1; q++) { const a = P[q], b = P[q + 1]; if (T) g.tri([a[0], y1, a[1]], [b[0], y1, b[1]], [M[0], y1 + (o.round ? 0.02 : 0.45), M[1]], T); if (y0 > 0.3) g.tri([b[0], y0, b[1]], [a[0], y0, a[1]], [M[0], y0 - (o.level ? 0 : 0.35), M[1]], C); }
    if (this.lv < 2) for (let f = G.f0; f <= G.f1; f++) { const y = f === G.f1 ? y1 - 0.14 : f === G.f0 ? y0 : this.y(f) - 0.06; for (let q = 0; q < P.length - 1; q++) { const a = P[q], b = P[q + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n: V2 = [-(b[1] - a[1]) / l * 0.07, (b[0] - a[0]) / l * 0.07], h = f === G.f1 ? 0.2 : 0.12, W = lin(0xeee7d8); g.quad([a[0] + n[0], y, a[1] + n[1]], [b[0] + n[0], y, b[1] + n[1]], [b[0] + n[0], y + h, b[1] + n[1]], [a[0] + n[0], y + h, a[1] + n[1]], W); g.quad([a[0] + n[0], y + h, a[1] + n[1]], [b[0] + n[0], y + h, b[1] + n[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], W); } }
  }
  /** số nhà bằng đồng cạnh cửa */
  number(n: number, x: number, y: number, z: number, yaw = 0): void { if (this.lv) return; const t = `${(n % 997) + 2}`, m = new Mesh(), a = 0.13, b = 0.18; for (let i = 0; i < t.length; i++) { const u = (i - t.length / 2) * a; pic(m, [u, 0, 0], [u + a, 0, 0], [u + a, b, 0], [u, b, 0], digitAt(+t[i])); } m.into(this.hull, x, z, yaw, y); }
  /** dãy con sơn dưới gờ mái mặt trước rộng `len`, đỉnh ở y */
  brackets(len: number, y: number, z: number, step: number, tint: V3, x = 0, yaw = 0): void { if (this.lv) return; const n = Math.max(2, Math.round(len / step)), c = Math.cos(yaw), s = Math.sin(yaw); for (let i = 0; i <= n; i++) { const u = -len / 2 + 0.12 + ((len - 0.24) * i) / n; this.put('con-son', bracket, x + c * u, y, z - s * u, yaw, { tint }); } }
}
function bracket(): Mesh { const g = new Mesh(); g.box(-0.08, 0.08, -0.62, 0, 0, 0.16, white, 'xXZ'); g.quad([-0.08, -0.4, 0.16], [0.08, -0.4, 0.16], [0.08, -0.08, 0.42], [-0.08, -0.08, 0.42], mul(white, 0.8), white); g.tri([0.08, -0.4, 0.16], [0.08, -0.08, 0.16], [0.08, -0.08, 0.42], mul(white, 0.85)); g.tri([-0.08, -0.4, 0.16], [-0.08, -0.08, 0.42], [-0.08, -0.08, 0.16], mul(white, 0.85)); g.box(-0.1, 0.1, -0.08, 0, 0, 0.46, white, 'xXZ'); return g; }
/** nẹp của một cửa sổ: gốc giữa ô, chân tầng, mặt tường z = 0 */
function windowTrim(fn: FaceName, dr: Dress, bw: number, rise: number): Mesh {
  const g = new Mesh(), F = FACES[fn], C = white, a = (F.x0 - 0.5) * bw, b = (F.x1 - 0.5) * bw, lo = F.y0 * rise, hi = F.y1 * rise, m = (a + b) / 2, sill = (e: number, t: number, z: number) => g.box(a - e, b + e, lo - t, lo, -0.02, z, C, 'xXYyZ');
  if (dr === 'stone' || dr === 'key') { sill(0.12, 0.15, 0.13); g.box(a - 0.14, b + 0.14, hi, hi + 0.26, -0.02, 0.07, C, 'xXYyZ'); if (dr === 'key') g.box(m - 0.1, m + 0.1, hi - 0.03, hi + 0.33, 0, 0.12, mul(C, 1.05), 'xXYyZ'); }
  else if (dr === 'hood') { sill(0.12, 0.13, 0.15); for (const u of [a + 0.02, b - 0.12]) g.box(u, u + 0.1, lo - 0.3, lo - 0.13, -0.02, 0.1, C, 'xXyZ'); for (const s of [a - 0.12, b]) g.box(s, s + 0.12, lo, hi, -0.01, 0.06, C, 'xXZ'); g.box(a - 0.16, b + 0.16, hi, hi + 0.2, -0.02, 0.1, C, 'xXyZ'); g.box(a - 0.24, b + 0.24, hi + 0.2, hi + 0.3, -0.02, 0.26, mul(C, 1.05), 'xXYyZ'); }
  else if (dr === 'arch') { sill(0.1, 0.14, 0.13); const r = (b - a) / 2, n = 6; for (let i = 0; i < n; i++) { const p = (i / n) * Math.PI, q = ((i + 1) / n) * Math.PI, y = hi - r, P = (t: number, R: number, z: number): V3 => [m - Math.cos(t) * R, y + Math.sin(t) * R, z]; g.quad(P(p, r, 0.07), P(q, r, 0.07), P(q, r + 0.2, 0.07), P(p, r + 0.2, 0.07), C); g.quad(P(p, r + 0.2, 0.07), P(q, r + 0.2, 0.07), P(q, r + 0.2, 0), P(p, r + 0.2, 0), mul(C, 1.05)); } }
  else { const e = 0.1; for (const s of [a - e, b]) g.box(s, s + e, lo, hi, 0, 0.045, C, 'xXZ'); g.box(a - e - 0.05, b + e + 0.05, hi, hi + 0.13, 0, 0.09, C, 'xXYyZ'); sill(e + 0.05, 0.08, 0.12);
    if (dr === 'shut') for (const u of [a - e - 0.38, b + e + 0.03]) { const S = lin(0xffffff); g.box(u, u + 0.35, lo - 0.02, hi + 0.03, 0, 0.05, S, 'xXYZ'); for (const [p, q] of [[lo + 0.06, (lo + hi) / 2 - 0.04], [(lo + hi) / 2 + 0.04, hi - 0.05]]) g.box(u + 0.05, u + 0.3, p, q, 0.05, 0.056, mul(S, 0.72), 'Z', K.louvre); }
    if (dr === 'box') { g.box(a - 0.06, b + 0.06, lo - 0.3, lo - 0.08, 0.02, 0.26, lin(0x6b4a34), 'xXYZ'); const n = 6; for (let i = 0; i < n; i++) { const u = a + ((b - a) * (i + 0.5)) / n; g.tube(u, 0.14, lo - 0.1, lo + 0.1 + (i % 2) * 0.05, 0.09, 0.03, 5, lin([0xd8475a, 0x5f8f4a, 0xf0c040][i % 3])); } } }
  return g;
}

/** Ô cửa -> phòng. Trả `floors` x `per` số: chỉ số trong `rooms` của nhà, -1 ô không dùng, -2 - c ô của công ty thứ c ở tầng thuê */
export function cellsOf(h: H, rooms: readonly { floor: number; x: number; y: number; w: number; d: number }[], real: number): Int16Array<ArrayBuffer> {
  const a = new Int16Array(h.floors * h.per).fill(-1), by: number[][] = Array.from({ length: h.floors }, () => []); rooms.forEach((r, i) => by[r.floor]?.push(i));
  for (const G of h.grids) for (let f = Math.max(0, G.f0); f < Math.min(h.floors, G.f1); f++) for (let i = 0; i < 4; i++) for (const s of G.segs[i] ?? []) for (let c = 0; c < s.n; c++) {
    const q = f * h.per + ((s.u + c) % h.per); if (f >= real) { a[q] = -2 - Math.floor(f / 2); continue; } const t = s.a + ((c + 0.5) * (s.b - s.a)) / s.n, [x, z] = i === 0 ? [t - G.w / 2, G.d / 2] : i === 1 ? [G.w / 2, G.d / 2 - t] : i === 2 ? [G.w / 2 - t, -G.d / 2] : [-G.w / 2, t - G.d / 2], X = x + G.x, Y = h.d / 2 - (z + G.z);
    let best = -1, m = 1e9; for (const r of by[f]) { const o = rooms[r], e = Math.max(Math.abs(X - o.x) - o.w / 2, 0) + Math.max(Math.abs(Y - o.y) - o.d / 2, 0); if (e < m) { m = e; best = r; } } a[q] = best;
  }
  return a;
}

/** Cấp mã 0..95 cho từng nhà theo thứ tự số hiệu: không trùng nhà nào trong 60 m, nhà sát vách thì khác cả màu. Nhiều họ nhà chỉ có 4 dáng nên dáng f và f + 4 cùng màu cũng coi gần như trùng. Chỉ nhìn nhà có trước nên nhà cũ không bao giờ đổi. */
export function codesOf(bs: readonly { id: number; at: readonly [number, number]; seed: number }[], old: number[] = []): number[] {
  for (let i = old.length; i < bs.length; i++) {
    const b = bs[i], taken = new Uint16Array(96), hue = new Float32Array(12), dress = new Float32Array(8); for (let j = 0; j < i; j++) { const c = bs[j], x = Math.hypot(c.at[0] - b.at[0], c.at[1] - b.at[1]); if (x < 60) { const o = old[j]; taken[o] += 100; for (const e of [48, 72, 24]) taken[(o + e) % 96] += e === 48 ? 12 : 1; for (let f = 0; f < 8; f++) taken[f * 12 + (o % 12)]++; } if (x < 34) { hue[old[j] % 12] += 3 / (4 + x); dress[Math.floor(old[j] / 12)] += 1.5 / (4 + x); } }
    let best = b.seed % 96, m = 1e9; for (let q = 0; q < 96; q++) { const c = (b.seed + q * 37) % 96, v = taken[c] * 0.5 + hue[c % 12] + dress[Math.floor(c / 12)] + q * 0.0008; if (v < m) { m = v; best = c; } } old[i] = best;
  }
  return old;
}
