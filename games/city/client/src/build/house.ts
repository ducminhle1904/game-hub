// Nhà sinh từ tham số: đúng cỡ nền trên bản đồ, đúng số tầng, đúng giai đoạn thi công, đúng độ cũ, đúng món phát minh đã lắp.
// Hàm thuần, chạy trong Worker được. Trả năm bậc cùng tên với bake.mjs của `render`: 0 gần, 1 vừa, 2 xa, 3 rất xa, 4 chỉ để đổ bóng.
// Mỗi cửa sổ là một mảnh kính riêng, `_TAG.x` = số bit đèn: 1 + 2 x (số căn trong nhà) + (0 phòng trước, 1 phòng ngủ phía sau).
import { rng } from '@hub/core/math.ts';
import { Geo, KIND, lin, mix, mul, walls, type V3, type Wall } from './geo.ts';

export type Addon = 'ac' | 'dish' | 'solar' | 'antenna' | 'tank' | 'gaslamp' | 'wires' | 'garden' | 'laundry' | 'charger' | 'sign';
export interface Spec {
  kind: 'flats' | 'hospital'; /** kiểu của năm xây: gạch thời hơi nước hay hiện đại */ style: 'brick' | 'modern';
  w: number; d: number; floors: number; seed: number;
  /** đang thi công, như `Building.work` của bản đồ */ work?: { op: 'build' | 'raise' | 'convert' | 'raze'; stage: 0 | 1 | 2; floors: number } | null;
  /** 0 mới, 1 nát */ wear?: number; /** bỏ hoang: cửa đóng ván */ shut?: boolean; addons?: Addon[];
}
export interface House { lods: Geo[]; /** số bit đèn dùng tới */ bits: number; h: number; /** mặt trong của tường để bày phòng: x0, x1, z0, z1 */ room: [number, number, number, number]; door: [number, number] }
export const FLOOR = 3.1; const ROOF = 0.7;
/** ngân sách tam giác từng bậc; bậc 2 là bậc đệm giữa vừa và xa */
export const LIMIT = [1500, 600, 400, 60, 60];

const TRIM = lin(0xfbf8f0), GLASS = lin(0x86bedd), DEEP = lin(0x3f6a92), INK = lin(0x2c3040), PLANK = lin(0xa9845a), STEEL = lin(0x8b919c), DARK = lin(0x23262f), SLAB = lin(0xb9b6ae), DIRT = lin(0x9a7a56), RUST = lin(0x8a5236);
const LEAF = [lin(0x6aa84a), lin(0x86bb55), lin(0x4f9150)], CURTAIN = [lin(0xf3e2c0), lin(0xe9b9a4), lin(0xbfd6c4), lin(0xf6f0e4)];
/** tường, viền ban công và mái hiên, sàn mái */
const LOOK = {
  modern: { wall: [0xf6f0e4, 0xf4cda8, 0xc3dfcf, 0xbdd6e8, 0xc9705a, 0xead6ac, 0xe9b7ad, 0xa9b6c6], band: [0xe2503f, 0x2f9e8f, 0xf0a030, 0x3f7fd0, 0xc9518a, 0x5aa04a], deck: [0x8b919c, 0xa8a49a, 0xb07f68, 0x84a86c, 0x9aa7b4] },
  brick: { wall: [0xa9553f, 0x96503f, 0xb4694a, 0x8c5a4c, 0xa8785a], band: [0x3f5a50, 0x4a4650, 0x7a3a34, 0x355270], deck: [0x6d6a6c, 0x7d6a5e] },
};
export const CIVIC = { hospital: 0x17a98f } as const;

export const homesPer = (w: number) => ((w - 0.5 - 1.6) / 2 > 4.6 ? 2 : 1);
/** Bốn nét của dáng nằm sẵn trong hạt giống, đúng thứ tự của citygen/look.ts: dáng khối, màu vỏ, màu nhấn, đồ trên mái. Bản đồ đã chọn sao cho nhà kề nhau khác nhau. */
export const traits = (s: number) => [s % 6, Math.floor(s / 6) % 4, Math.floor(s / 24) % 6, Math.floor(s / 144) % 4] as const;
/** `pair`: gộp hai cửa sổ kề nhau thành một ô rộng gấp đôi, 1 ở hông và lưng, 2 ở cả mặt tiền. Diện tích kính và màu trung bình giữ nguyên nên đổi bậc không nháy */
interface Rich { side: boolean; split: boolean; rail: boolean; belt: boolean; extras: boolean; pair?: 0 | 1 | 2; /** bỏ đồ gắn nhỏ, chỉ giữ tấm mặt trời */ plain?: boolean }

export function house(s: Spec): House {
  const r = rng(s.seed), pick = <T>(a: readonly T[]) => a[Math.floor(r() * a.length)], L = LOOK[s.style], med = s.kind === 'hospital', age = s.wear ?? 0, n = homesPer(s.w), old = (c: V3) => mix(c, mul(lin(0x8d8272), 0.9), age * 0.5);
  const [form, skin, accent, roofKit] = traits(s.seed);
  const wall = old(med ? lin(s.style === 'brick' ? 0xe9dfcf : 0xfafaf6) : lin(L.wall[(skin + 4 * (form % 2)) % L.wall.length])), band = old(lin(med ? CIVIC.hospital : L.band[accent % L.band.length])), deck = med ? lin(CIVIC.hospital) : lin(pick(L.deck)), trim = old(TRIM), odd = form % 3 % 2, spots = shuffle([[-0.24, -0.2], [0.24, 0.18], [-0.22, 0.24], [0.26, -0.26]] as [number, number][], r), kit = ([['stair', 'garden', 'ac'], ['tank', 'stair', 'vent'], ['garden', 'ac', 'tank'], ['ac', 'vent', 'stair']] as const)[roofKit], jig = s.seed;
  // phần đã xong, phần đang làm
  const W = s.work, done = !W ? s.floors : W.op === 'raise' ? W.floors : W.op === 'raze' ? [s.floors, Math.ceil(s.floors / 2), 0][W.stage] : 0, H = s.floors * FLOOR, bits = med ? 2 * Math.min(3, s.floors) * Math.max(2, Math.round((s.w - 0.5) / 9)) : 2 * n * s.floors;
  const win = (floor: number, x: number, z: number) => med ? 1 + 2 * Math.min(2, floor) * Math.max(2, Math.round((s.w - 0.5) / 9)) + Math.min(2 * Math.max(2, Math.round((s.w - 0.5) / 9)) - 1, Math.floor(((x + s.w / 2) / s.w) * 2 * Math.max(2, Math.round((s.w - 0.5) / 9)))) : 1 + 2 * (floor * n + (n > 1 && x > 0 ? 1 : 0)) + (z < -s.d / 2 + 3.6 ? 1 : 0);
  const step = med ? 2.4 : 2.7, wide = med ? 1.55 : s.style === 'brick' ? 1.05 : 1.3, tall = s.style === 'brick' ? 1.6 : 1.38;
  const count = (F: Wall) => Math.max(2, Math.round(F.len / step)), bays = (F: Wall, m = count(F)) => { return Array.from({ length: m }, (_, i) => (F.len * (i + 0.5)) / m); };
  const at = (F: Wall, u: number): [number, number] => [F.o[0] + F.u[0] * u, F.o[2] + F.u[2] * u];

  /** một ô cửa sổ */
  function pane(g: Geo, F: Wall, u: number, v: number, f: number, q: Rich, lod: number, balcony = false, ww = wide) {
    const [x, z] = at(F, u), id = win(f, x, z), a = u - ww / 2, b = u + ww / 2, k = rng((jig ^ (f * 131 + F.side * 17 + Math.round(u * 8))) | 0), v0 = balcony ? v - 0.75 : v, v1 = v + tall, broken = age > 0.55 && k() < (age - 0.4) * 0.7, board = s.shut ? k() < 0.75 : false, lo = mix(DEEP, GLASS, 0.35), hi = mul(GLASS, 1.12), drape = k() < 0.45 ? pick2(CURTAIN, k) : null;
    if (lod > 1) { g.rect(F, a - 0.08, b + 0.08, v0 - 0.08, v1 + 0.08, 0.05, mix(lo, trim, 0.28), mix(hi, trim, 0.28), id); return; }
    if (lod === 0 || F.side === 0) g.rect(F, a - 0.12, b + 0.12, v0 - 0.12, v1 + (s.style === 'brick' ? 0.24 : 0.12), 0.05, trim);
    const out = lod ? 0.08 : 0.07; if (board) { g.rect(F, a, b, v0, v1, out + 0.02, PLANK, mul(PLANK, 0.85)); return; }
    if (q.split) { const m = s.style === 'brick' ? null : u; if (m === null) { const y = v0 + (v1 - v0) * 0.5; g.rect(F, a, b, v0, y - 0.03, out, lo, mix(lo, hi, 0.5), id); g.rect(F, a, b, y + 0.03, v1, out, drape ?? mix(lo, hi, 0.5), drape ?? hi, id); } else { g.rect(F, a, m - 0.035, v0, v1, out, broken ? DARK : lo, broken ? DARK : drape ?? hi, id); g.rect(F, m + 0.035, b, v0, v1, out, lo, hi, id); } }
    else g.rect(F, a, b, v0, v1, out, broken ? DARK : lo, broken ? DARK : drape ?? hi, id);
    if (lod === 0 && !balcony && (q.side || F.side === 0)) g.slab(F, a - 0.2, b + 0.2, v0 - 0.22, v0 - 0.1, 0, 0.2, trim, 'ft');
  }
  function balcony(g: Geo, F: Wall, u: number, v: number, q: Rich, lod: number, k: () => number) {
    const a = u - 1.05, b = u + 1.05; if (lod) { g.slab(F, a, b, v, v + 0.95, 0, 1, band, 'ft'); return; }
    g.slab(F, a, b, v, v + 0.16, 0, 1.02, trim, 'fbtlr'); g.slab(F, a, b, v + 0.16, v + 0.98, 0.94, 1.0, band, q.rail ? 'fti' : 'ft'); g.slab(F, a, a + 0.05, v + 0.16, v + 0.98, 0, 0.94, band, 'l'); g.slab(F, b - 0.05, b, v + 0.16, v + 0.98, 0, 0.94, band, 'r');
    const [x, z] = at(F, u + 0.6); if (q.rail && k() < 0.5) g.bush(x + F.n[0] * 0.66, F.o[1] + v + 0.72, z + F.n[2] * 0.66, 0.34, pick2(LEAF, k));
  }
  /** vỏ các tầng từ `f0` tới `f1`; `raw`: chưa có kính, tường trần */
  function shell(g: Geo, f0: number, f1: number, q: Rich, lod: number, raw = false) {
    if (f1 <= f0) return; const y0 = f0 * FLOOR, y1 = f1 * FLOOR + (f1 === s.floors && !raw && done === s.floors ? ROOF : 0), base = raw ? mix(lin(0xb98a6c), SLAB, 0.3) : wall;
    for (const F of walls(s.w, s.d)) {
      g.rect(F, 0, F.len, y0, y1, 0, mul(base, f0 ? 0.98 : 0.9), mul(base, 1.03)); if (raw) { for (let f = f0; f < f1; f++) for (const u of bays(F, q.pair ? Math.max(2, Math.ceil(count(F) / 2)) : count(F))) if (lod < 2) g.rect(F, u - (wide / 2) * (q.pair ? 2 : 1), u + (wide / 2) * (q.pair ? 2 : 1), f * FLOOR + 0.95, f * FLOOR + 0.95 + tall, 0.02, DARK, mul(DARK, 1.6)); continue; }
      // vữa bong lộ gạch, vệt nước chảy từ mái
      if (age > 0.3 && lod < 2) for (let i = 0; i < Math.round(age * (lod ? 3 : 7)); i++) { const k = rng(jig + i * 91 + F.side * 7), u = 0.3 + k() * (F.len - 2.4), a = 0.7 + k() * 1.5, v = y0 + 0.3 + k() * Math.max(0.1, y1 - y0 - 2.4), h = 0.6 + k() * 1.2; if (i % 2) g.rect(F, u, u + a, v, v + h, 0.014, mul(lin(0x9a5440), 0.85), lin(0xa9654c)); else g.rect(F, u, u + 0.5 + a * 0.3, Math.max(y0, y1 - 1.6 - h * 2.2), y1, 0.012, mix(wall, mul(wall, 0.9), 1), mul(wall, 0.42)); }
      for (let f = f0; f < f1; f++) {
        const lobby = f === 0 && F.side === 0; if (lobby) continue; const all = count(F), m = q.pair === 2 || (q.pair && F.side) ? Math.max(2, Math.ceil(all / 2)) : all, list = bays(F, m); list.forEach((u, c) => { const hang = !med && F.side === 0 && f > 0 && (c + odd) % 2 === 0; pane(g, F, u, f * FLOOR + 0.95, f, q, lod, hang && lod === 0, (wide * all) / m); if (hang && lod < 2) balcony(g, F, u, f * FLOOR + 0.02, q, lod, rng(jig + f * 77 + c)); });
      }
      if (lod < 2) { const belts = q.belt ? Array.from({ length: f1 - f0 }, (_, i) => f0 + i).filter((f) => f > 0) : f0 < 2 && f1 > 1 ? [1] : []; for (const f of belts) g.slab(F, -0.06, F.len + 0.06, f * FLOOR - 0.1, f * FLOOR + (f === 1 ? 0.14 : 0.06), 0, 0.09, f === 1 && !med ? band : trim, lod ? 'f' : 'ft'); }
    }
  }
  /** mặt tầng trệt: sảnh kính, cửa, mái hiên */
  function lobby(g: Geo, lod: number) {
    const F = walls(s.w, s.d)[0], w = s.w, t = FLOOR; if (lod > 1) { g.rect(F, 0.4, w - 0.4, 0.4, t - 0.6, 0.05, mix(DEEP, GLASS, 0.5), GLASS, 1); return; }
    const lo = mix(DEEP, GLASS, 0.3), hi = mul(GLASS, 1.1), m = med ? 8 : Math.max(4, Math.round(w / 2.6)), c = w / 2; g.rect(F, 0.25, w - 0.25, 0.1, t - 0.4, 0.04, mix(trim, STEEL, 0.25), trim);
    for (let i = 0; i < m; i++) { const a = 0.4 + ((w - 0.8) * i) / m + 0.06, b = 0.4 + ((w - 0.8) * (i + 1)) / m - 0.06; if (lod && i % 2) continue; g.rect(F, a, lod ? Math.min(w - 0.46, b + (w - 0.8) / m) : b, 0.6, t - 0.6, 0.07, lo, hi, 1 + (i >= m / 2 && n > 1 && !med ? 2 : 0)); }
    if (!lod) { g.slab(F, 0.2, w - 0.2, 0.1, 0.55, 0, 0.14, band, 'ft'); g.rect(F, c - 0.9, c + 0.9, 0.1, 2.45, 0.16, trim); g.rect(F, c - 0.76, c - 0.03, 0.1, 2.32, 0.18, mul(lo, 0.8), mul(hi, 0.8), 1); g.rect(F, c + 0.03, c + 0.76, 0.1, 2.32, 0.18, mul(lo, 0.8), mul(hi, 0.8), 1); }
    if (med) { g.slab(F, c - 4.2, c + 4.2, t - 0.36, t + 0.1, 0.05, 4.4, band, 'fbtlr'); if (!lod) for (const u of [-3.9, 3.9]) g.slab(F, c + u - 0.17, c + u + 0.17, 0, t - 0.36, 3.75, 4.1, trim, 'flri'); } else g.slab(F, c - 1.8, c + 1.8, t - 0.52, t - 0.28, 0.05, 1.45, band, lod ? 'ft' : 'fbtlr');
  }
  function cross(g: Geo, F: Wall, u: number, v: number, k: number, out: number, col: V3) { g.slab(F, u - k * 0.17, u + k * 0.17, v - k / 2, v + k / 2, 0, out, col, 'ftlr', KIND.sign); g.slab(F, u - k / 2, u - k * 0.17, v - k * 0.17, v + k * 0.17, 0, out, col, 'ftl', KIND.sign); g.slab(F, u + k * 0.17, u + k / 2, v - k * 0.17, v + k * 0.17, 0, out, col, 'ftr', KIND.sign); }
  function top(g: Geo, q: Rich, lod: number) {
    const y = H, w = s.w / 2, d = s.d / 2, c = 0.24, o = 0.1, roof = mix(deck, lin(0x6f6a5e), age * 0.6), P = (x: number, z: number, h: number): V3 => [x, h, z];
    if (lod > 2) { g.quad(P(-w, d, y + ROOF), P(w, d, y + ROOF), P(w, -d, y + ROOF), P(-w, -d, y + ROOF), mix(roof, trim, 0.12)); } else {
      g.quad(P(-w + c, d - c, y + 0.06), P(w - c, d - c, y + 0.06), P(w - c, -d + c, y + 0.06), P(-w + c, -d + c, y + 0.06), roof);
      const cap = med ? band : trim, R = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; R.forEach(([a, b], i) => { const [e, f] = R[(i + 1) % 4], O = (x: number, z: number, h: number) => P(x * (w + o), z * (d + o), h), I = (x: number, z: number, h: number) => P(x * (w - c), z * (d - c), h); g.quad(O(a, b, y + ROOF), O(e, f, y + ROOF), I(e, f, y + ROOF), I(a, b, y + ROOF), mul(cap, 1.04)); if (lod < 2) { g.quad(O(a, b, y + ROOF - 0.18), O(e, f, y + ROOF - 0.18), O(e, f, y + ROOF), O(a, b, y + ROOF), mul(cap, 0.92), cap); g.quad(I(e, f, y + 0.06), I(a, b, y + 0.06), I(a, b, y + ROOF), I(e, f, y + ROOF), mul(wall, 0.72), mul(wall, 0.9)); } });
    }
    if (lod > 2) { if (med) for (const [a, b, e, f, t] of [[-0.9, 0.9, 0, 4.8, 0.42], [-2.4, 2.4, 1.6, 3.3, 0.36]]) g.box(a, b, y + ROOF + e, y + ROOF + f, -t, t, TRIM, 'Zz'); else g.box(-1.2, 1.2, y, y + 2.4, -1.1, 1.1, trim, 'XYZxz'); return; }
    const put = (k: string, x: number, z: number) => {
      if (k === 'ac') for (const u of lod ? [0] : [-0.7, 0.7]) { g.box(x + u - 0.55, x + u + 0.55, y + 0.06, y + 0.95, z - 0.5, z + 0.5, lin(0xdfe3e6), 'xXYzZ'); if (!lod) g.box(x + u - 0.34, x + u + 0.34, y + 0.95, y + 1.0, z - 0.34, z + 0.34, lin(0x5c6673), 'Y'); }
      else if (k === 'tank') { const m = lod ? 5 : 8, wood = s.style === 'brick' ? lin(0x8a5f42) : lin(0x5f9ccf); g.tube(x, z, y + (lod ? 0 : 0.8), y + 2.1, 0.8, 0.8, m, wood, false); g.tube(x, z, y + 2.1, y + 2.6, 0.86, 0, m, mul(wood, 0.78)); if (!lod) for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) g.box(x + a - 0.07, x + a + 0.07, y, y + 0.8, z + b - 0.07, z + b + 0.07, STEEL, 'xXzZ'); }
      else if (k === 'stair') { g.box(x - 1.2, x + 1.2, y, y + 2.25, z - 1.1, z + 1.1, lin(0xe9e2d4), 'xXzZ'); g.box(x - 1.36, x + 1.36, y + 2.22, y + 2.44, z - 1.26, z + 1.26, lin(0x6d7683), lod ? 'YZ' : 'xXYzZ'); if (!lod) g.box(x - 0.45, x + 0.45, y, y + 1.9, z + 1.1, z + 1.14, lin(0x6d7683), 'Z'); }
      else if (k === 'garden') { g.box(x - 1.4, x + 1.4, y, y + 0.42, z - 0.8, z + 0.8, lin(0x9c6a4a), 'xXYzZ'); for (const [i, u] of (lod ? [0] : [-0.9, 0, 0.9]).entries()) g.bush(x + u, y + 0.62, z + (i % 2 ? 0.2 : -0.15), lod ? 0.9 : 0.5, LEAF[i]); }
      else { g.tube(x, z, y, y + 1.35, 0.22, 0.22, lod ? 4 : 6, STEEL, false); if (!lod) g.tube(x, z, y + 1.3, y + 1.7, 0.38, 0, 6, mul(STEEL, 0.8)); }
    };
    if (med) { const z = y + ROOF; for (const [a, b, e, f] of [[-0.9, 0.9, 0, 4.8], [-2.4, -0.9, 1.6, 3.3], [0.9, 2.4, 1.6, 3.3]]) g.box(a, b, z + e, z + f, -0.44, 0.44, TRIM, a === -0.9 ? 'xXYzZ' : a < 0 ? 'xYyzZ' : 'XYyzZ', KIND.sign);
      const x = s.w * 0.32, m = lod ? 8 : 14; g.tube(x, 0, y + 0.06, y + 0.4, 3, 3, m, lin(0x7a828f)); g.tube(x, 0, y + 0.4, y + 0.43, 2.55, 2.55, m, lin(0xf2f0e8)); if (!lod) { g.box(x - 0.3, x + 0.3, y + 0.43, y + 0.46, -1.5, 1.5, band, 'Y'); g.box(x - 1.5, x + 1.5, y + 0.43, y + 0.465, -0.3, 0.3, band, 'Y'); } put('stair', -s.w * 0.33, -s.d * 0.12); if (lod < 2) put('ac', -s.w * 0.18, s.d * 0.26); }
    else if (lod < 2) kit.slice(0, q.extras ? 3 : 2).forEach((k, i) => put(k, spots[i][0] * s.w, spots[i][1] * s.d)); else put('stair', spots[0][0] * s.w, spots[0][1] * s.d);
    if (s.style === 'brick' && lod < 2) for (const u of [-1, 1]) g.box(u * (w - 1.2) - 0.45, u * (w - 1.2) + 0.45, y, y + 2.3, -0.5, 0.5, mul(wall, 0.85), lod ? 'xXYZz' : 'xXYzZ');
  }
  /** móc phát minh lên nhà: mỗi món dưới 60 tam giác, chỗ gắn tính từ cỡ nhà nên cỡ nào cũng vừa */
  function gadget(g: Geo, a: Addon, lod: number) {
    const F = walls(s.w, s.d), y = H; if (lod > 1 && a !== 'solar') return; const k = rng(jig + 5 + a.length);
    if (a === 'solar') { const [ox, oz] = med ? [-s.w * 0.02, -s.d * 0.3] : [spots[3][0] * s.w, spots[3][1] * s.d]; for (const x of lod > 1 ? [ox] : [ox - 1.45, ox, ox + 1.45]) { const z = oz, w = lod > 1 ? 3.4 : 1.3; g.quad([x - w / 2, y + 0.35, z + 0.9], [x + w / 2, y + 0.35, z + 0.9], [x + w / 2, y + 1.15, z - 0.7], [x - w / 2, y + 1.15, z - 0.7], lin(0x27477f), lin(0x3f6bb0)); if (!lod) g.quad([x + w / 2, y + 0.35, z + 0.86], [x - w / 2, y + 0.35, z + 0.86], [x - w / 2, y + 1.1, z - 0.7], [x + w / 2, y + 1.1, z - 0.7], STEEL); } }
    if (a === 'antenna') { g.tube(-s.w * 0.36, -s.d * 0.36, y, y + 4.2, 0.06, 0.04, 3, STEEL, false); for (const h of [2.6, 3.2, 3.8]) g.box(-s.w * 0.36 - 0.8 + h * 0.12, -s.w * 0.36 + 0.8 - h * 0.12, y + h, y + h + 0.05, -s.d * 0.36 - 0.03, -s.d * 0.36 + 0.03, STEEL, 'YZz'); }
    if (a === 'dish') for (let i = 0; i < 3; i++) { const f = 1 + Math.floor(k() * (s.floors - 1)), u = (F[1].len * (i + 1)) / 4 + 0.6; const [x, z] = at(F[1], u); g.tube(x + 0.3, z, f * FLOOR + 0.4, f * FLOOR + 0.5, 0.12, 0.42, 6, lin(0xe9ebee), true); }
    if (a === 'gaslamp') for (const u of [1.1, s.w - 1.1]) { g.slab(F[0], u - 0.04, u + 0.04, 2.7, 2.78, 0, 0.7, INK, 'ftb'); g.slab(F[0], u - 0.16, u + 0.16, 2.2, 2.66, 0.5, 0.82, lin(0xffd98a), 'ftblr', KIND.sign); }
    if (a === 'wires') { for (const f of [1, 2]) for (let i = 0; i < 2; i++) g.slab(F[0], 0, s.w, f * FLOOR + 0.32 + i * 0.16, f * FLOOR + 0.36 + i * 0.16, 0.16, 0.2, INK, 'f'); for (const u of [0.3, s.w - 0.3]) g.slab(F[0], u - 0.07, u + 0.07, FLOOR + 0.2, 2 * FLOOR + 0.7, 0, 0.2, lin(0x6b5a48), 'flr'); }
    if (a === 'laundry' && !(s.addons ?? []).includes('solar')) { const h = y + 1.7, o = spots[3][1] * s.d; for (const x of [-2.6, 2.6]) g.box(x - 0.05, x + 0.05, y, h, o - 0.05, o + 0.05, STEEL, 'xXzZ'); for (let i = 0; i < 5; i++) { const x = -2.1 + i * 0.95, c = pick2([lin(0xe2503f), TRIM, lin(0x3f7fd0), lin(0xf0b040), lin(0x5aa04a)], k), z = o; g.quad([x, h - 0.9, z], [x + 0.7, h - 0.9, z], [x + 0.7, h, z], [x, h, z], c); g.quad([x + 0.7, h - 0.9, z], [x, h - 0.9, z], [x, h, z], [x + 0.7, h, z], c); } }
    if (a === 'charger') { const x = s.w / 2 - 0.8, z = s.d / 2 + 0.7; g.box(x - 0.2, x + 0.2, 0, 1.4, z - 0.16, z + 0.16, TRIM); g.box(x - 0.14, x + 0.14, 0.85, 1.25, z + 0.16, z + 0.18, lin(0x35d0a0), 'Z', KIND.sign); }
    if (a === 'sign') { g.slab(F[0], s.w - 1.1, s.w - 0.2, FLOOR * 1.2, FLOOR * 1.2 + 3.4, 0.05, 0.3, band, 'ftblr'); for (let i = 0; i < 3; i++) g.rect(F[0], s.w - 0.95, s.w - 0.35, FLOOR * 1.2 + 0.25 + i * 1.05, FLOOR * 1.2 + 1.05 + i * 1.05, 0.32, TRIM, TRIM, 0, KIND.sign); }
    if (a === 'ac') for (let f = 1; f < s.floors; f++) for (const S of [F[1], F[3]]) if (k() < 0.6) g.slab(S, S.len * 0.5 - 0.4, S.len * 0.5 + 0.4, f * FLOOR + 0.3, f * FLOOR + 0.85, 0, 0.45, lin(0xdfe3e6), 'ftlr');
  }
  /** giàn giáo và khung: chỉ cột, sàn, thanh. Dùng cho mọi loại nhà */
  function frame(g: Geo, f0: number, f1: number, lod: number) {
    const w = s.w / 2, d = s.d / 2, nx = lod ? 2 : Math.max(3, Math.round(s.w / 4)), nz = lod ? 2 : 3, conc = s.style === 'brick' ? lin(0x8a6442) : SLAB; for (let f = f0; f < f1; f++) { const y = f * FLOOR; g.box(-w, w, y + FLOOR - 0.24, y + FLOOR, -d, d, conc, lod > 1 ? 'YZ' : 'xXYyzZ'); } if (lod < 3) { const y = f0 * FLOOR; /* cột chạy suốt, sàn che chỗ giao */ for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (i && i < nx - 1 && j && j < nz - 1) continue; const x = -w + 0.25 + ((s.w - 0.5) * i) / (nx - 1), z = -d + 0.25 + ((s.d - 0.5) * j) / (nz - 1); g.box(x - 0.18, x + 0.18, y, f1 * FLOOR - 0.24, z - 0.18, z + 0.18, mul(conc, 0.92), 'xXzZ'); } }
  }
  function scaffold(g: Geo, f0: number, f1: number, lod: number) {
    if (lod > 1) return; const pole = lin(s.style === 'brick' ? 0xb58a52 : 0xe0a030); for (const F of walls(s.w, s.d).filter((x) => x.side < 2 || !lod)) { const m = Math.max(2, Math.round(F.len / 4)); for (let i = 0; i <= m; i++) { const u = (F.len * i) / m; g.slab(F, u - 0.05, u + 0.05, f0 * FLOOR, f1 * FLOOR + 0.9, 1.0, 1.1, pole, lod ? 'f' : 'flr'); } for (let f = Math.max(1, f0); f <= f1; f++) g.slab(F, 0, F.len, f * FLOOR - 0.1, f * FLOOR, 0.35, 1.1, PLANK, lod && f1 - f0 > 8 ? 'f' : 'ft'); }
  }
  function yard(g: Geo, lod: number) { // chân công trường: đất đào, vật liệu, rào
    const w = s.w / 2 + 0.4, d = s.d / 2 + 0.4; g.box(-w, w, 0, 0.12, -d, d, DIRT, 'xXYzZ'); if (lod > 1) return; g.box(-w * 0.86, w * 0.86, 0.12, 0.34, -d * 0.82, d * 0.82, SLAB, 'xXYzZ'); for (let i = 0; i < 3; i++) g.box(-w + 0.4 + i * 1.3, -w + 1.4 + i * 1.3, 0.12, 0.7 + (i % 2) * 0.3, d - 1.0, d - 0.2, [lin(0xb4694a), PLANK, SLAB][i], 'xXYzZ'); g.tube(w * 0.55, d * 0.55, 0.12, 1.3, 1.3, 0, 5, DIRT);
    for (let i = 0; i < 6; i++) { const a = -w + (2 * w * i) / 6; if (i === 3) continue; g.box(a + 0.08, a + (2 * w) / 6 - 0.08, 0.3, 1.15, d + 0.3, d + 0.36, i % 2 ? TRIM : lin(0xf08030), 'zZY'); }
  }
  function build(lod: number, q: Rich) {
    const g = new Geo(); if (lod === 4) { const h = W && W.op !== 'raise' && W.stage < 2 && W.op !== 'raze' ? 0.4 : Math.max(0.6, (W?.op === 'raze' ? done : s.floors) * FLOOR + ROOF); g.box(-s.w / 2, s.w / 2, 0, h, -s.d / 2, s.d / 2, wall, 'xXYzZ'); return g; }
    if (lod < 3) shell(g, 0, done, q, lod); else if (done) far(g, done);
    if (done && lod < 3) lobby(g, lod); if (done === s.floors) { top(g, q, lod); if (med && lod < 2) cross(g, walls(s.w, s.d)[0], s.w / 2, FLOOR * 2.62, 3.3, 0.34, band); for (const a of s.addons ?? []) gadget(g, a, q.plain ? 2 : lod); }
    if (med && lod < 2 && done === s.floors) g.slab(walls(s.w, s.d)[0], 0, s.w, H - 0.7, H - 0.1, 0, 0.12, band, 'ft');
    if (W) {
      if (W.op === 'raze') { if (W.stage === 0) scaffold(g, 0, s.floors, lod); if (W.stage === 1) { g.box(-s.w / 2 + 0.2, s.w / 2 - 0.2, done * FLOOR - 0.1, done * FLOOR + 0.02, -s.d / 2 + 0.2, s.d / 2 - 0.2, SLAB, 'Y'); if (lod < 2) for (const F of walls(s.w, s.d)) for (let i = 0; i < 5; i++) { const k = rng(jig + i + F.side * 9), u = (F.len * i) / 5; g.slab(F, u, u + F.len / 5, done * FLOOR, done * FLOOR + 0.2 + k() * 1.9, -0.25, 0.004, mul(wall, 0.95), 'ftlri'); } scaffold(g, 0, done, lod); } if (W.stage === 2) rubble(g, lod); }
      else { const base = W.op === 'raise' ? W.floors : 0; if (base === 0) yard(g, lod); if (W.stage > 0 || base) { if (W.stage === 1) frame(g, base, s.floors, lod); if (W.stage === 2) { shell(g, base, s.floors, q, lod === 3 ? 2 : lod, true); g.box(-s.w / 2, s.w / 2, H - 0.05, H, -s.d / 2, s.d / 2, SLAB, 'Y'); } if (W.stage) scaffold(g, base, s.floors, lod); if (base && W.stage === 0) { g.box(-s.w / 2, s.w / 2, base * FLOOR, base * FLOOR + 0.1, -s.d / 2, s.d / 2, SLAB, 'xXYzZ'); scaffold(g, 0, base, lod); if (lod < 2) for (let i = 0; i < 4; i++) g.box(-3 + i * 1.6, -2 + i * 1.6, base * FLOOR + 0.1, base * FLOOR + 0.8, -1, 0.2, [PLANK, lin(0xb4694a), STEEL, PLANK][i], 'xXYzZ'); } } }
    }
    return g;
  }
  function rubble(g: Geo, lod: number) { yard(g, 2); const k = rng(jig); for (let i = 0; i < (lod ? 4 : 16); i++) { const x = (k() - 0.5) * s.w * 0.8, z = (k() - 0.5) * s.d * 0.8, a = 0.6 + k() * 1.5, c = [wall, SLAB, lin(0xa9654c), DIRT][i % 4]; if (i % 3 === 2) g.box(x - a, x + a, 0.1, 0.35 + k() * 0.7, z - 0.25, z + 0.25, c, 'xXYzZ'); else g.tube(x, z, 0.1, 0.5 + k() * 1.3, a, a * (0.3 + k() * 0.5), 3 + (i % 3), c); } }
  /** rất xa: tường và vài dải cửa sổ, mỗi dải gộp nhiều tầng */
  function far(g: Geo, fl: number) { const top_ = fl * FLOOR + (fl === s.floors ? ROOF : 0), rows = Math.min(fl, 4), glass = mix(mix(DEEP, GLASS, 0.6), wall, 0.45); for (const F of walls(s.w, s.d)) { g.rect(F, 0, F.len, 0, top_, 0, mul(wall, 0.94), wall); const R = F.side === 0 ? rows : F.side === 2 ? Math.min(2, rows) : Math.min(3, rows); for (let i = 0; i < R; i++) { const a = Math.floor((fl * i) / R), v0 = a * FLOOR + 0.9, v1 = (Math.floor((fl * (i + 1)) / R) - 1) * FLOOR + 2.35; const [x, z] = at(F, F.len * (n > 1 ? 0.3 : 0.5)); g.rect(F, 0.7, F.len - 0.7, v0, v1, 0.06, glass, glass, win(a, x, z)); } } if (!med) { const F = walls(s.w, s.d)[0]; g.rect(F, 0, F.len, FLOOR - 0.5, FLOOR + 0.1, 0.09, band); } }

  // bớt dần chi tiết nhỏ cho tới khi vừa ngân sách; nhà thấp giữ đủ, nhà cao mất bậu cửa hông trước
  const ladder: Rich[] = [{ side: true, split: true, rail: true, belt: true, extras: true }, { side: false, split: true, rail: true, belt: true, extras: true }, { side: false, split: true, rail: false, belt: false, extras: true }, { side: false, split: false, rail: true, belt: false, extras: true }, { side: false, split: false, rail: false, belt: false, extras: false }];
  const bare = ladder[4], rungs = [bare, { ...bare, pair: 1 as const }, { ...bare, pair: 2 as const }, { ...bare, pair: 2 as const, plain: true }];
  const lods = LIMIT.map((cap, lod) => { let g = new Geo(); for (const q of lod ? rungs : [...ladder, ...rungs.slice(1)]) { g = build(lod, q); if (g.tris <= cap) break; } return g; });
  return { lods, bits, h: H + ROOF, room: [-s.w / 2 + 0.25, s.w / 2 - 0.25, -s.d / 2 + 0.25, s.d / 2 - 0.25], door: [0, s.d / 2] };
}
const shuffle = <T>(a: readonly T[], r: () => number): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const pick2 = <T>(a: readonly T[], r: () => number) => a[Math.floor(r() * a.length)];
