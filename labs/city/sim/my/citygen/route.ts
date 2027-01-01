// Lối đi trong nhà: từ ngưỡng cửa qua cửa phòng, cầu thang tới từng chỗ đứng, ngồi, nằm. Kết quả là một cây (`building.nav`), mỗi chỗ trỏ tới nút của nó.
// Cách làm: mỗi phòng chia ô 25 cm, ô vướng đồ đạc thì bỏ, loang từ cửa phòng ra theo đường thẳng ngắn nhất (Lazy Theta*). Cửa phòng đặt ở chỗ trống gần lối vào nhất trên vách chung.
// Mọi toạ độ trong phòng tính bằng milimét nguyên nên cùng một phòng luôn ra cùng lối đi, và phòng giống nhau thì chỉ loang một lần.
import { CAP, MARK } from './data.ts';
import { eraOf } from './live.ts';
import type { Building, CityMap, Item, Mark, Room, Spot } from './types.ts';
export const WALL = 0.25, PI = Math.PI;

/** bề ngang, bề sâu của đồ đạc khi yaw = 0; món không có ở đây thì đi qua được (bảng treo tường, đèn, chấn song có cửa) */
export const FOOT: Record<string, readonly [w: number, d: number]> = { table: [1.25, 1.1], counter: [1.06, 0.66], stove: [1.1, 0.7], sink: [1.06, 0.66], crate: [0.84, 0.74], shelf: [1.14, 0.32], shelfShop: [1.54, 0.6], sofa: [1.9, 0.9], wardrobe: [0.95, 0.55], bed: [1, 2.1], bedDouble: [1.7, 2.1], bunk: [1, 2.1], bench: [1.8, 0.8], anvil: [0.8, 0.6], keg: [0.9, 0.84], desk: [1.5, 0.75], deskSmall: [0.8, 0.5], cabinet: [0.55, 0.45], vehicle: [2, 4.8], podium: [1.3, 0.7], altar: [2.3, 0.9], pew: [4.2, 0.5], lift: [1.6, 1.6], machine: [2.6, 1.4], chair: [0.48, 0.48], stool: [0.4, 0.4] };
const SEAT = new Set(['chair', 'stool']);
/** nửa bề của món theo hai trục, sau khi quay */
export const halfOf = (i: { model: string; yaw: number }): [number, number] | null => { const f = FOOT[i.model]; if (!f) return null; const c = Math.abs(Math.cos(i.yaw)), s = Math.abs(Math.sin(i.yaw)); return SEAT.has(i.model) ? [f[0] / 2, f[1] / 2] : [(f[0] * c + f[1] * s) / 2, (f[0] * s + f[1] * c) / 2]; };

// ---- cầu thang
/** `stairU`: hai vế song song, chiếu nghỉ ở giữa, 1,6 x 3 m. `stairSpiral`: thang xoắn 1,4 x 1,4 m. Mặt bước vào nhìn về -y khi yaw = 0. `foot`: chỗ đứng trước chân thang, có ở mọi tầng */
export interface Stair { model: 'stairU' | 'stairSpiral'; x: number; y: number; yaw: number; hw: number; hd: number; foot: readonly [number, number] }
const stair = (model: Stair['model'], x: number, y: number, yaw: number): Stair => { const [w, d, off] = model === 'stairU' ? [0.8, 1.5, 0.4] : [0.7, 0.7, 0.3], n = [Math.round(Math.sin(yaw)), -Math.round(Math.cos(yaw))]; return { model, x, y, yaw, hw: n[0] ? d : w, hd: n[0] ? w : d, foot: [x + n[0] * (d + off), y + n[1] * (d + off)] }; };
/** Mỗi tầng ở được chia hai căn với hành lang giữa, hay một căn với buồng thang ở góc trước bên phải. */
export const twoUnits = (w: number) => (w - WALL * 2 - 1.6) / 2 > 4.6;
/** Chỗ cầu thang. Tính từ việc, bề rộng, bề sâu nên mọi tầng thẳng nhau, và nhà một tầng còn xây cao thêm được thì đã chừa sẵn chỗ. */
export function stairOf(b: Pick<Building, 'kind' | 'sub' | 'w' | 'd' | 'floors' | 'phase'>): Stair | null {
  if (b.sub in MARK ? MARK[b.sub as Mark['sub']].real < 2 : b.floors < 2 && (CAP[eraOf(b)][b.kind] ?? 1) < 2) return null; const W = b.w - WALL * 2, D = b.d - WALL * 2, L = -W / 2, y0 = WALL, corner = () => stair('stairSpiral', L + W - 0.7, y0 + 0.7, -PI / 2), side = () => stair('stairU', L + W - 1.5, y0 + 0.8, -PI / 2);
  switch (b.kind) {
    case 'flats': return twoUnits(b.w) ? stair('stairU', liftOf(b) ? -0.8 : 0, y0 + D - 1.5, 0) : corner();
    case 'shop': case 'eatery': case 'tavern': case 'workshop': return twoUnits(b.w) ? stair('stairU', 0, y0 + D - 1.5, 0) : corner();
    case 'home': return eraOf(b) === 'medieval' && twoUnits(b.w) ? stair('stairU', 0, y0 + D - 1.5, 0) : corner();
    case 'office': case 'school': return stair('stairU', L + 1.5, y0 + 0.8, PI / 2);
    case 'hospital': case 'police': case 'hall': return side();
    case 'fire': case 'depot': case 'inn': return corner();
    case 'landmark': return b.sub === 'capitol' ? side() : stair('stairU', L + 1.5, y0 + 0.8, PI / 2);
    case 'factory': return stair('stairU', L + W - 0.8, y0 + 5.5, 0);
    default: return null;
  }
}
/** Buồng thang máy 1,6 x 1,6 m, cửa quay về hướng `yaw`. `foot`: chỗ đứng trước cửa, có ở mọi tầng. */
export interface Lift { x: number; y: number; yaw: number; foot: readonly [number, number] }
/** Nhà nào có thang máy: nhà cao và văn phòng từ thời hơi nước; chung cư rộng từ 13,5 m, bệnh viện, toà thị chính, nhà trọ từ thời điện. Tính từ việc, cỡ và năm xây nên cả đời nhà không đổi. */
export function liftOf(b: Pick<Building, 'kind' | 'sub' | 'w' | 'd' | 'phase'>): Lift | null {
  const W = b.w - WALL * 2, D = b.d - WALL * 2, L = -W / 2, y0 = WALL, lift = (x: number, y: number, yaw: number): Lift => ({ x, y, yaw, foot: [x + Math.round(Math.sin(yaw)) * 1.15, y - Math.round(Math.cos(yaw)) * 1.15] });
  if (b.sub === 'arches') return lift(0, y0 + D / 2, 0); if (b.sub === 'needle') return lift(0, y0 + D - 0.8, 0); if (b.sub === 'garden') return lift(L + 0.8, y0 + 2.9, PI / 2); const hall = b.kind === 'hall' || b.kind === 'hospital' || b.sub === 'capitol';
  if (b.kind === 'office' && b.phase > 0) return lift(L + 0.8, y0 + 2.9, PI / 2); if (b.sub !== 'tower' && b.phase < 2) return null; if (b.kind === 'flats' && b.w >= 13.5) return lift(0.8, y0 + D - 0.8, 0); if (hall) return lift(L + W - 5.1, y0 + 0.8, PI); return b.kind === 'inn' ? lift(L + W - 0.8, y0 + 2.6, -PI / 2) : null;
}
/** các điểm trên thang từ tầng dưới lên tầng trên, không kể hai chỗ đứng trước chân thang */
export function climb(s: Stair, z: number, rise: number): [number, number, number][] {
  const n = [Math.round(Math.sin(s.yaw)), -Math.round(Math.cos(s.yaw))], u = [-n[1], n[0]], at = (into: number, side: number, h: number): [number, number, number] => [cm(s.x - n[0] * into + u[0] * side), cm(s.y - n[1] * into + u[1] * side), z + rise * h];
  if (s.model === 'stairU') return [at(-1.5, -0.4, 0), at(1.1, -0.4, 0.5), at(1.1, 0.4, 0.5), at(-1.5, 0.4, 1)];
  return [at(-0.45, 0, 0), at(0, -0.45, 0.25), at(0.45, 0, 0.5), at(0, 0.45, 0.75), at(-0.45, 0, 1)];
}

// ---- loang trong một phòng
const cm = (v: number) => Math.round(v * 100) / 100, mm = (v: number) => Math.round(v * 1000), CELL = 250, BODY = [200, 60] as const;
/** hộp chắn lối, milimét, gốc ở góc phòng */
type Box = readonly [x0: number, x1: number, y0: number, y1: number, seat: number];
interface Flood { nx: number; ny: number; sx: number; sy: number; shut: Uint8Array; g: Float64Array; up: Int32Array; /** đích đã tìm: ô đứng trước đích, -1 là không tới được; cộng 0,5 nếu đi thẳng được từ khúc ngoặt trước, khỏi ghé ô ấy */ to: Map<number, number> }
const memo = new Map<string, Flood>();
/** `tight` = 1: người nghiêng mình, lách qua ghế. Chỉ dùng khi đi thường không tới được */
function flood(w: number, d: number, boxes: Box[], from: readonly [number, number], tight: 0 | 1): Flood {
  const key = `${w},${d},${from[0]},${from[1]},${tight};${boxes.join(';')}`, had = memo.get(key); if (had) return had; if (memo.size > 4000) memo.clear();
  const nx = Math.max(1, Math.ceil(w / CELL)), ny = Math.max(1, Math.ceil(d / CELL)), sx = w / nx, sy = d / ny, n = nx * ny, shut = new Uint8Array(n), g = new Float64Array(n).fill(Infinity), up = new Int32Array(n).fill(-1), done = new Uint8Array(n), body = BODY[tight];
  for (const b of boxes) { if (tight && b[4]) continue; for (let j = Math.max(0, Math.ceil((b[2] - body) / sy - 0.5)); j < ny && (j + 0.5) * sy < b[3] + body; j++) for (let i = Math.max(0, Math.ceil((b[0] - body) / sx - 0.5)); i < nx && (i + 0.5) * sx < b[1] + body; i++) shut[j * nx + i] = 1; }
  const s0 = cellOf({ nx, ny, sx, sy } as Flood, from[0], from[1]); shut[s0] = 0;
  const hard = boxes.filter((h) => !h[4]), far = (a: number, b: number) => { const x = ((a % nx) - (b % nx)) * sx, y = (Math.floor(a / nx) - Math.floor(b / nx)) * sy; return Math.sqrt(x * x + y * y); };
  const sees = (a: number, b: number) => { const x0 = a % nx, y0 = (a - x0) / nx, x1 = b % nx, y1 = (b - x1) / nx, k = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2; for (let i = 1; i < k; i++) { const x = x0 + ((x1 - x0) * i) / k, y = y0 + ((y1 - y0) * i) / k; if (shut[Math.floor(y + 0.5) * nx + Math.floor(x + 0.5)] || shut[Math.ceil(y - 0.5) * nx + Math.ceil(x - 0.5)]) return false; } return !tight || !hard.some((h) => cuts([(x0 + 0.5) * sx, (y0 + 0.5) * sy], [(x1 + 0.5) * sx, (y1 + 0.5) * sy], h[0], h[1], h[2], h[3], -20)); /* lách sát đồ thì đo thật, chia ô không đủ mịn */ };
  // hàng đợi ưu tiên: đống nhị phân, bằng điểm thì ô số nhỏ ra trước
  const hc: number[] = [], hg: number[] = [], less = (i: number, j: number) => hg[i] < hg[j] || (hg[i] === hg[j] && hc[i] < hc[j]), swap = (i: number, j: number) => { let t = hc[i]; hc[i] = hc[j]; hc[j] = t; t = hg[i]; hg[i] = hg[j]; hg[j] = t; };
  const push = (c: number, v: number) => { let i = hc.push(c) - 1; hg.push(v); while (i) { const p = (i - 1) >> 1; if (!less(i, p)) break; swap(i, p); i = p; } }, pop = () => { const c = hc[0], e = hc.length - 1; swap(0, e); hc.pop(); hg.pop(); for (let i = 0; ; ) { let k = i; const l = i * 2 + 1; if (l < e && less(l, k)) k = l; if (l + 1 < e && less(l + 1, k)) k = l + 1; if (k === i) break; swap(i, k); i = k; } return c; };
  const around = (c: number, f: (q: number) => void) => { const x = c % nx, y = (c - x) / nx, l = x > 0, r = x < nx - 1, t = y > 0, b = y < ny - 1; if (l) f(c - 1); if (r) f(c + 1); if (t) f(c - nx); if (b) f(c + nx); if (l && t && !shut[c - 1] && !shut[c - nx]) f(c - nx - 1); if (r && t && !shut[c + 1] && !shut[c - nx]) f(c - nx + 1); if (l && b && !shut[c - 1] && !shut[c + nx]) f(c + nx - 1); if (r && b && !shut[c + 1] && !shut[c + nx]) f(c + nx + 1); };
  g[s0] = 0; up[s0] = s0; push(s0, 0);
  while (hc.length) {
    const c = pop(); if (done[c]) continue; if (!sees(up[c], c)) { let best = Infinity, from_ = c; around(c, (q) => { if (done[q]) { const v = g[q] + far(q, c); if (v < best) { best = v; from_ = q; } } }); up[c] = from_; g[c] = best; } done[c] = 1; const p = up[c];
    around(c, (q) => { if (done[q] || shut[q]) return; const v = g[p] + far(p, q); if (v < g[q] - 1e-6) { g[q] = v; up[q] = p; push(q, v); } });
  }
  const out = { nx, ny, sx, sy, shut, g, up, to: new Map<number, number>() }; memo.set(key, out); return out;
}
const cellOf = (f: Flood, x: number, y: number) => Math.min(f.ny - 1, Math.max(0, Math.floor(y / f.sy))) * f.nx + Math.min(f.nx - 1, Math.max(0, Math.floor(x / f.sx)));
/** đoạn thẳng có cắt vào lòng hộp không, đã trừ `eps` mỗi bên */
export function cuts(a: readonly number[], b: readonly number[], x0: number, x1: number, y0: number, y1: number, eps = 0) {
  let t0 = 0, t1 = 1; for (const [p, q, lo, hi] of [[a[0], b[0], x0 + eps, x1 - eps], [a[1], b[1], y0 + eps, y1 - eps]]) { const d = q - p; if (lo >= hi) return false; if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; continue; } const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t0 < t1 - 1e-9;
}

/** Mất bao nhiêu mét "ngại" khi phải đi xuyên phòng này để sang phòng khác. */
const THROUGH: Partial<Record<Room['kind'], number>> = { hall: 0, living: 0, kitchen: 3, bed: 12, class: 20, ward: 20, cell: 90 };

/** đi thang máy lên cao `z` mét thì tính bằng bao nhiêu mét đi bộ: 12 m lúc chờ, rồi nửa mét mỗi mét cao */
export const ride = (z: number) => Math.round((12 + z * 0.5) * 16) / 16;
/** các tầng có phòng, từ `from` trở lên */ export const levels = (b: Pick<Building, 'real' | 'deck'>, from = 0) => { const L: number[] = []; for (let f = from; f < b.real; f++) L.push(f); if (b.deck >= Math.max(from, b.real)) L.push(b.deck); return L; };
/** Nối mọi chỗ ở các tầng từ `from` trở lên vào `b.nav`. Nút cũ không đổi. `door`: ngưỡng cửa theo x trong nhà. */
export function route(m: CityMap, b: Building, from: number, st: Stair | null, door: number) {
  const nav = b.nav, H = b.rise, lf = liftOf(b), node = (at: readonly [number, number, number], up: number) => { const p = nav[up].at, x = at[0] - p[0], y = at[1] - p[1], z = at[2] - p[2]; nav.push({ at, up, len: Math.max(1, Math.round(Math.sqrt(x * x + y * y + z * z) * 16)) / 16 }); return nav.length - 1; };
  const walk = (n: number) => { let s = 0; for (; n > 0; n = nav[n].up) s += nav[n].len; return s; };
  interface Way { room: Room; node: number; x: number; y: number; g: number; /** cửa này chưa có nút, dựng khi thật sự bước qua */ make?: () => number }
  const rooms: Room[][] = [], own_ = new Map<number, { items: Item[]; spots: Spot[] }>(), home = new Map<number, number>(); for (const i of b.rooms) { const r = m.rooms[i]; if (r.floor < from) continue; (rooms[r.floor] ??= []).push(r); own_.set(i, { items: [], spots: [] }); }
  for (const i of b.items) own_.get(m.items[i].room)?.items.push(m.items[i]); for (const i of b.spots) own_.get(m.spots[i].room)?.spots.push(m.spots[i]); for (const h of b.homes) for (const r of m.homes[h].rooms) home.set(r, h);
  for (const fl of levels(b, from)) {
    const z = fl * H, R = rooms[fl]; if (!R) continue; let start: { room: Room; node: number; x: number; y: number };
    const at = (x: number, y: number) => R.find((r) => Math.abs(x - r.x) <= r.w / 2 + 1e-6 && Math.abs(y - r.y) <= r.d / 2 + 1e-6)!;
    if (!fl) { const y = cm(WALL + 0.3), r = at(door, y); start = { room: r, node: node([door, y, 0], 0), x: door, y }; }
    else { // lên từ tầng dưới: tìm chỗ đứng trước chân thang của tầng dưới, nút mới nhất nếu nhà từng đổi mặt bằng
      const up = !!lf && fl > 1, foot = up ? [cm(lf.foot[0]), cm(lf.foot[1]), 0] : [cm(st!.foot[0]), cm(st!.foot[1]), z - H]; let n = nav.length - 1; // từ tầng ba trở lên đi thang máy, nối thẳng về cửa buồng ở tầng trệt
      while (n > 0 && !(nav[n].at[0] === foot[0] && nav[n].at[1] === foot[1] && Math.abs(nav[n].at[2] - foot[2]) < 1e-6)) n--; if (!n) break; /* chân thang bị bít: để nguyên -1 cho bộ kiểm bắt */ if (up) { nav.push({ at: [foot[0], foot[1], z], up: n, len: ride(z), lift: true }); start = { room: at(foot[0], foot[1]), node: nav.length - 1, x: foot[0], y: foot[1] }; } else {
      for (const p of climb(st!, z - H, H)) n = node(p, n); n = node([foot[0], foot[1], z], n); start = { room: at(foot[0], foot[1]), node: n, x: foot[0], y: foot[1] }; }
    }
    // phòng nào vào trước: theo số mét từ lối vào, cộng phần ngại đi xuyên phòng riêng
    const open: Way[] = [{ ...start, g: 0 }], seen = new Set<number>();
    while (open.length) {
      let k = 0; for (let i = 1; i < open.length; i++) if (open[i].g < open[k].g) k = i; const e = open.splice(k, 1)[0], r = e.room; if (seen.has(r.id)) continue; seen.add(r.id);
      const x0 = r.x - r.w / 2, y0 = r.y - r.d / 2, W = mm(r.w), D = mm(r.d), { items, spots } = own_.get(r.id)!, boxes: Box[] = [], solid: Box[] = [], ids: number[] = [];
      for (const i of items) { const h = halfOf(i); if (!h) continue; const c: Box = [mm(i.at[0] - x0 - h[0]), mm(i.at[0] - x0 + h[0]), mm(i.at[1] - y0 - h[1]), mm(i.at[1] - y0 + h[1]), +SEAT.has(i.model)]; boxes.push(c); solid.push(c); ids.push(i.id); }
      if (st) { const c: Box = [mm(st.x - st.hw - x0) + 150, mm(st.x + st.hw - x0) - 150, mm(st.y - st.hd - y0) + 150, mm(st.y + st.hd - y0) - 150, 0]; if (c[1] > 0 && c[0] < W && c[3] > 0 && c[2] < D) { boxes.push(c); solid.push([c[0] - 100, c[1] + 100, c[2] - 100, c[3] + 100, 0]); ids.push(-1); } }
      const src = [mm(e.x - x0), mm(e.y - y0)] as const, F = flood(W, D, boxes, src, 0), nodes = [new Map<number, number>(), new Map<number, number>()], s0 = cellOf(F, src[0], src[1]), mid = (f: Flood, c: number): [number, number] => [cm(x0 + (((c % f.nx) + 0.5) * f.sx) / 1000), cm(y0 + ((Math.floor(c / f.nx) + 0.5) * f.sy) / 1000)];
      let heart = 0;
      /** nút của ô `c`, dựng dần từ lối vào */
      const reach = (f: Flood, t: 0 | 1, c: number): number => { if (c === s0) return e.node; const had = nodes[t].get(c); if (had !== undefined) return had; const q = mid(f, c), far = f.up[c] !== s0 || clear([e.x, e.y], q, -2, !t) ? reach(f, t, f.up[c]) : (heart ||= node([...mid(f, s0), z], e.node)); /* lối vào không nằm giữa ô nên có khi phải bước vào giữa ô rồi mới rẽ */ const n = node([...q, z], far); nodes[t].set(c, n); return n; };
      const clear = (a: readonly number[], q: readonly number[], skip: number, chairs: boolean) => { const p = [mm(a[0] - x0), mm(a[1] - y0)], v = [mm(q[0] - x0), mm(q[1] - y0)]; return !solid.some((c, i) => ids[i] !== skip && (chairs || !c[4]) && cuts(p, v, c[0], c[1], c[2], c[3], 20)); };
      /** tới một điểm: ô trống gần nó nhất, rồi bước nốt; bỏ được bước giữa thì bỏ. `item`: món mà người ấy ngồi, nằm lên */
      const go = (x: number, y: number, item: number): number => {
        for (const t of [0, 1] as const) {
          const f = t ? flood(W, D, boxes, src, 1) : F, px = mm(x - x0), py = mm(y - y0), key = (px * 40000 + py) * 512 + ids.indexOf(item) + 1; let hit = f.to.get(key);
          if (hit === undefined) {
            const i0 = Math.floor(px / f.sx), j0 = Math.floor(py / f.sy), near: [number, number][] = []; hit = -1;
            for (let j = Math.max(0, j0 - 8); j <= Math.min(f.ny - 1, j0 + 8); j++) for (let i = Math.max(0, i0 - 8); i <= Math.min(f.nx - 1, i0 + 8); i++) { const q = j * f.nx + i; if (f.shut[q] || f.g[q] === Infinity) continue; const u = (i + 0.5) * f.sx - px, v = (j + 0.5) * f.sy - py; near.push([f.g[q] + Math.sqrt(u * u + v * v) * 1.5, q]); }
            near.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const p = near.find((c) => clear(mid(f, c[1]), [x, y], item, !t)); if (p) { const c = p[1], b = f.up[c]; hit = c + (c === s0 || clear(b === s0 ? [e.x, e.y] : mid(f, b), [x, y], item, !t) ? 0.5 : 0); } f.to.set(key, hit);
          }
          if (hit < 0) continue; const c = Math.floor(hit); return node([x, y, z], c === s0 ? e.node : reach(f, t, hit > c ? f.up[c] : c));
        } return -1;
      };
      for (const s of spots) { const twin = spots.find((q) => q.nav > 0 && q.at[0] === s.at[0] && q.at[1] === s.at[1] && q !== s && q.id < s.id), n = twin ? twin.nav : go(s.at[0], s.at[1], s.item); s.nav = n; s.walk = n < 0 ? 0 : walk(n); }
      if (st && !(fl && (lf || r === start.room)) && at(st.foot[0], st.foot[1]) === r) go(cm(st.foot[0]), cm(st.foot[1]), -2); if (lf && !fl && at(lf.foot[0], lf.foot[1]) === r) go(cm(lf.foot[0]), cm(lf.foot[1]), -2);
      // cửa sang phòng bên
      const mine = home.get(r.id) ?? -1; for (const q of R) {
        if (seen.has(q.id)) continue; const his = home.get(q.id) ?? -1; if (mine >= 0 && his >= 0 && mine !== his) continue; const qx = q.x - q.w / 2, qy = q.y - q.d / 2, side = Math.abs(qx - (x0 + r.w)) < 0.02 ? 0 : Math.abs(qx + q.w - x0) < 0.02 ? 1 : Math.abs(qy - (y0 + r.d)) < 0.02 ? 2 : Math.abs(qy + q.d - y0) < 0.02 ? 3 : -1; if (side < 0) continue;
        const flat = side > 1, lo = flat ? Math.max(x0, qx) : Math.max(y0, qy), hi = flat ? Math.min(x0 + r.w, qx + q.w) : Math.min(y0 + r.d, qy + q.d); if (hi - lo < 0.74) continue; const wall = side === 0 ? x0 + r.w : side === 1 ? x0 : side === 2 ? y0 + r.d : y0, room = own_.get(q.id)!, bar = room.items.filter((i) => !SEAT.has(i.model)).map((i) => [i, halfOf(i)] as const).filter((h) => h[1]);
        for (const t of [0, 1] as const) {
          const f = t ? flood(W, D, boxes, src, 1) : F, pad = Math.min(0.45, (hi - lo) / 2), N = Math.max(0, Math.floor((hi - lo - pad * 2) / 0.25)); let best = Infinity, px = 0, py = 0, cell = -1;
          for (let i = 0; i <= N; i++) {
            const v = lo + pad + (N ? ((hi - lo - pad * 2) * i) / N : 0), x = flat ? v : wall, y = flat ? wall : v, c = cellOf(f, mm(x - x0) + (side === 0 ? -1 : side === 1 ? 1 : 0), mm(y - y0) + (side === 2 ? -1 : side === 3 ? 1 : 0)); if (f.shut[c] || f.g[c] === Infinity || f.g[c] >= best) continue;
            const ix = x + (side === 0 ? 0.3 : side === 1 ? -0.3 : 0), iy = y + (side === 2 ? 0.3 : side === 3 ? -0.3 : 0); if (bar.some(([o, h]) => Math.abs(o.at[0] - ix) < h![0] + 0.25 && Math.abs(o.at[1] - iy) < h![1] + 0.25)) continue; if (st && Math.abs(st.x - ix) < st.hw + 0.1 && Math.abs(st.y - iy) < st.hd + 0.1) continue;
            best = f.g[c]; px = x; py = y; cell = c;
          }
          if (cell < 0) continue; const g = e.g + best / 1000 + (THROUGH[r.kind] ?? 2) + (mine >= 0 && his < 0 ? 30 : 0), old = open.find((o) => o.room === q); if (!old || g < old.g) { const w: Way = { room: q, x: cm(px), y: cm(py), g, node: -1, make: () => { const p = cell === s0 ? e.node : reach(f, t, f.up[cell]); return node([cm(px), cm(py), z], clear(nav[p].at, [px, py], -2, !t) ? p : reach(f, t, cell)); } }; if (old) open.splice(open.indexOf(old), 1); open.push(w); } break;
        }
      }
      const next = open.length ? open.reduce((a, o) => (o.g < a.g ? o : a)) : null; if (next?.make && next.node < 0) next.node = next.make();
    }
  }
}
