// Một hàm sinh mọi ngôi nhà của bản đồ: `house(m, b, lv, code)` trả một hình đã đóng gói. Chạy được trong Worker lẫn Node, không đụng tới three.
import type { Building, CityMap } from '../map/types.ts';
import { K, Mesh, chia, lin, mul, pack, type Packed, type V3 } from './mesh.ts';
import { H, cellsOf, type Level } from './nha.ts';
import { frame, office, row, shophouse, triple, walkup, type Ctx } from './ho-pho.ts';
import { church, civic, depot, firehouse, marketHall, mill, shed } from './ho-cong.ts';
import { colonial, commons } from './ho-cu.ts';
import { neo, neoCivic } from './ho-moi.ts';
import { styleOf, tower } from './tower.ts';
import type { Plate, Shop } from './signs.ts';
import { rod } from './street.ts';

/** công trình biểu tượng nằm trong GLB riêng: ở đây chỉ trả hình rỗng */ export const GLB: ReadonlySet<string> = new Set(['light', 'mill', 'lady', 'tank', 'capitol', 'station', 'arches', 'needle', 'stadium', 'wheel', 'garden', 'ladder', 'steeple', 'bridge']);
const SELL: Shop[] = ['grocer', 'books', 'bakery', 'fish', 'florist', 'barber', 'tools', 'tailor'], EAT: Shop[] = ['cafe', 'pizza', 'bakery', 'cafe'];
/** việc của tiệm dưới nhà, tên thứ mấy */
export function shopOf(b: Building, code: number): [Shop | null, Plate | null, number] { if (b.kind === 'tavern') return [null, (['pub1', 'pub2', 'pub3'] as const)[code % 3], 0]; if (b.kind === 'eatery') return [EAT[code % 4], null, code % 4 === 3 ? 1 : Math.floor(code / 4) % 3]; return [SELL[code % 8], null, Math.floor(code / 8) % 3]; }

/** hai bên nhà có nhà khác áp sát không: sát thì tường kín, thoáng thì có cửa sổ */
export function openSides(m: CityMap, b: Building): [right: boolean, left: boolean] {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw), out: [boolean, boolean] = [true, true]; // mặt trước là (sin, -cos), bên phải khi nhìn từ phố vào là hướng dọc mặt tiền
  for (const o of m.buildings) { if (o.gone || o.id === b.id) continue; const dx = o.at[0] - b.at[0], dy = o.at[1] - b.at[1]; if (dx * dx + dy * dy > 3600) continue; const co = Math.cos(o.yaw), so = Math.sin(o.yaw);
    for (const q of [0, 1]) { const u = (q ? -1 : 1) * (b.w / 2 + 2.4), hit = [b.d * 0.3, b.d * 0.6].some((v) => { const px = b.at[0] + c * u - s * v - o.at[0], py = b.at[1] + s * u + c * v - o.at[1], a = px * co + py * so, e = -px * so + py * co; return Math.abs(a) < o.w / 2 && e > 0 && e < o.d; }); if (hit) out[q] = false; } }
  return out;
}
export function ctxOf(m: CityMap, b: Building): Ctx { const L = m.lots[b.lot], [right, left] = openSides(m, b), back = (b.at[0] - L.at[0]) * -Math.sin(b.yaw) + (b.at[1] - L.at[1]) * Math.cos(b.yaw); return { doorX: b.nav[0]?.at[0] ?? 0, back: Math.max(0, back), right, left, lot: b.lot, zone: m.blocks[L.block].zone, kind: b.kind, phase: b.phase, now: (m as { phase?: number }).phase ?? b.phase }; }

/** chọn kiểu dựng theo công năng, kiểu nhà, thời xây */
function dress(h: H, b: Building, c: Ctx): void {
  const { kind: k, sub } = b, [shop, pub, name] = shopOf(b, h.code); if (sub === 'gilded') return tower(h, c, 'deco', 0); if (sub === 'tower') return k === 'flats' ? tower(h, c, 'flats', h.code % 3) : tower(h, c, ...styleOf(b.phase, b.floors, h.code)); if (GLB.has(sub)) return;
  if (b.phase === 0) return ['home', 'flats', 'workshop', 'office', 'farm'].includes(k) ? colonial(h, c, null) : ['shop', 'eatery', 'tavern'].includes(k) ? colonial(h, c, k === 'tavern' ? 'cafe' : shop) : commons(h, c);
  if (b.phase === 4 && h.code % 3 && k !== 'worship') return ['home', 'farm', 'flats', 'office', 'workshop'].includes(k) ? neo(h, c, null) : ['shop', 'eatery', 'tavern'].includes(k) ? neo(h, c, k === 'tavern' ? 'cafe' : shop, name) : neoCivic(h, c); // tương lai: hai phần ba nhà mới, một phần ba nhà gạch cũ được giữ
  if (sub === 'row') return row(h, c); if (k === 'home' || k === 'farm') return frame(h, c); if (k === 'flats') return !(b.phase > 1 && b.w >= 13.5) && (c.zone === 'homes' || (c.zone === 'mixed' && h.code % 3 === 0)) ? triple(h, c) : walkup(h, c); /* rộng từ 13,5 m là chung cư có thang máy; chọn theo thứ không đổi khi nâng tầng, để nhà gỗ không hoá gạch */ if (k === 'shop' || k === 'eatery' || k === 'tavern') return shophouse(h, c, shop, pub, name); if (k === 'office') return office(h, c);
  if (k === 'fire') return firehouse(h, c); if (k === 'worship') return church(h, c); if (k === 'factory') return mill(h, c); if (k === 'depot') return depot(h, c); if (k === 'market') return marketHall(h, c); if (k === 'workshop') return shed(h, c); return civic(h, c);
}
export interface House { mesh: Packed; /** ô cửa -> phòng, xem `cellsOf`; `floors + 1` tầng vì có tầng áp mái */ cells: Int16Array<ArrayBuffer>; per: number; floors: number; rise: number; base: number; /** đỉnh cao nhất, mét */ top: number }
const EMPTY = pack([new Mesh()]);
export function house(m: CityMap, b: Building, lv: Level, code: number, c: Ctx = ctxOf(m, b)): House {
  const w = b.work, up = w && (w.op === 'build' || w.op === 'raise'), whole = !w || w.stage === 2 && w.op !== 'raze' || w.op === 'convert' || (w.op === 'raze' && w.stage === 0), floors = Math.max(1, whole ? b.floors : w.floors), h = new H(lv, b.w, b.d, floors, b.rise, b.base, b.seed, code), stand = whole || w.floors > 0;
  if (stand && !(w?.op === 'raze' && w.stage === 2)) dress(h, floors === b.floors ? b : { ...b, floors }, c); if (w?.op === 'raise' && !whole && w.stage) open(h, b.base + w.floors * b.rise); if (w) site(h, b, w, !!up);
  const a = stand ? cellsOf(h, b.rooms.map((i) => m.rooms[i]), b.real) : new Int16Array(h.floors * h.per).fill(-1), cells = new Int16Array(a.length + h.per).fill(-1); cells.set(a); cells.set(a.subarray(a.length - h.per), a.length); const mesh = h.hull.i.length || h.kit.length ? pack([h.hull], h.kit) : EMPTY; if (lv < 2) chia(mesh, b.w, b.d);
  return { mesh, cells, per: h.per, floors: h.floors, rise: b.rise, base: b.base, top: mesh.ball[1] * 2 };
}
/** dỡ mái ở độ cao `y` để dựng khung tầng mới */
function open(h: H, y: number): void { const p = h.hull.p; for (let i = 1; i < p.length; i += 3) if (p[i] > y + 0.3) p[i] = y + 0.3; for (let i = h.kit.length - 1; i >= 0; i--) if (h.kit[i].y > y - 1) h.kit.splice(i, 1); }
/** Công trường: 0 móng, 1 khung, 2 bọc tường sau giàn giáo; phá thì đi ngược lại rồi còn đống gạch */
function site(h: H, b: Building, w: NonNullable<Building['work']>, up: boolean): void {
  const g = h.hull, { w: W, d: D } = b, z = D / 2, wood = b.kind === 'home' || (b.phase === 0 && b.floors < 4), C: V3 = wood ? lin(0xc9a26a) : lin(0x8a4a38), S = lin(0xb9b4aa), y0 = b.base + w.floors * b.rise, y1 = b.base + b.floors * b.rise, near = h.lv < 2;
  const frame = (from: number, to: number) => { const n = Math.max(2, Math.round(W / (wood ? 1.6 : 4.5))), k = Math.max(2, Math.round(D / (wood ? 2.4 : 5))), t = wood ? 0.09 : 0.17; for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { if (wood && i > 0 && i < n && j > 0 && j < k) continue; const x = -W / 2 + t + ((W - 2 * t) * i) / n, q = -z + t + ((D - 2 * t) * j) / k; g.box(x - t, x + t, from, to, q - t, q + t, C, 'xXzZ'); } for (let y = from; y <= to + 0.01; y += b.rise) { for (const q of [-z + t, z - t]) g.box(-W / 2, W / 2, y - 0.3, y, q - t, q + t, C, 'YyzZ'); for (const x of [-W / 2 + t, W / 2 - t]) g.box(x - t, x + t, y - 0.3, y, -z, z, C, 'xXYy'); if (y < to - 0.1) g.box(-W / 2 + 0.2, W / 2 - 0.2, y - 0.05, y + 0.06, -z + 0.2, z - 0.2, wood ? mul(C, 0.9) : S, 'xXYyzZ', wood ? K.plank : K.plain); } };
  const scaffold = (to: number) => { if (h.lv > 2) return; const e = 1.05, n = Math.max(2, Math.round(W / 2.2)), M = lin(0x8d9299), P = lin(0xb98d58); for (let i = 0; i <= n; i++) { const x = -W / 2 + (W * i) / n; for (const q of [0.25, e]) if (near) rod(g, [x, 0, z + q], [x, to + 0.9, z + q], 0.03, 0.03, 4, M); else g.box(x - 0.04, x + 0.04, 0, to, z + q - 0.04, z + q + 0.04, M, 'xXZ'); } for (let y = 2.1; y < to; y += 2.1) { g.box(-W / 2, W / 2, y - 0.05, y, z + 0.22, z + e + 0.05, P, 'YyZzxX', K.plank); if (near) for (const u of [0.5, 0.95]) rod(g, [-W / 2, y + u, z + e], [W / 2, y + u, z + e], 0.02, 0.02, 4, M); } };
  const fence = () => { if (h.lv > 2) return; const n = Math.max(2, Math.round(W / 2)), B = [lin(0x3f6b86), lin(0xe6dfcf)]; for (let i = 0; i < n; i++) { const a = -W / 2 + (W * i) / n, e = a + W / n - 0.03; g.box(a, e, 0.05, 1.9, z + 0.2, z + 0.24, B[i % 5 === 2 ? 1 : 0], 'xXYzZ'); } };
  if (w.op === 'convert') { scaffold(Math.min(y1, b.base + b.rise + 1.2)); return; }
  if (w.op === 'raze') { if (w.stage === 0) scaffold(y1); else if (w.stage === 1) { frame(0.1, Math.max(b.rise, y1 * 0.5)); fence(); } else { let s = b.seed % 9973; const k = () => (s = (s * 7919 + 13) % 9973) / 9973, n = h.lv > 1 ? 10 : 46; g.box(-W / 2, W / 2, 0, 0.12, -z, z, lin(0x8b8378), 'Y'); for (let i = 0; i < n; i++) { const x = (k() - 0.5) * W * 0.8, q = (k() - 0.5) * D * 0.8, t = 0.3 + k() * 0.9, y = 1.5 * (1 - Math.hypot(x / W, q / D) * 2) * k(); g.box(x - t, x + t, 0, Math.max(0.15, y + t * 0.5), q - t * 0.7, q + t * 0.7, [lin(0x9a5b48), lin(0xb0a797), lin(0x7a6a58)][i % 3], 'xXYzZ', K.brick); } fence(); } return; }
  if (!up) return; if (w.stage === 0 && w.floors === 0) { g.box(-W / 2 - 0.1, W / 2 + 0.1, 0, 0.35, -z - 0.1, z + 0.1, S, 'xXYzZ'); g.box(-W / 2 + 0.5, W / 2 - 0.5, 0.36, 0.37, -z + 0.5, z - 0.5, lin(0x8b7a62), 'Y'); if (near) for (let i = 0; i <= Math.round(W); i++) for (const q of [-z + 0.2, z - 0.2]) rod(g, [-W / 2 + i, 0.3, q], [-W / 2 + i, 1.1, q], 0.02, 0.02, 3, lin(0x8a5a3a)); fence(); } else if (w.stage < 2) { frame(y0 || 0.1, w.stage ? y1 : Math.min(y1, y0 + b.rise)); if (w.floors) scaffold(y0); else fence(); if (b.floors > 7) crane(g, W, D, y1 + 9); } else { scaffold(Math.min(y1, 40)); if (b.floors > 7) crane(g, W, D, y1 + 8); }
}
/** cần cẩu tháp bên hông nhà cao đang xây */
function crane(g: Mesh, W: number, D: number, top: number): void { const Y = lin(0xe0a63c), x = W / 2 - 1.2, z = -D / 2 + 1.2; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.box(x + a * 0.8 - 0.1, x + a * 0.8 + 0.1, 0, top, z + b * 0.8 - 0.1, z + b * 0.8 + 0.1, Y, 'xXzZ'); for (let y = 2; y < top; y += 3.2) for (const s of [-1, 1]) { rod(g, [x - 0.8, y, z + s * 0.8], [x + 0.8, y + 3, z + s * 0.8], 0.06, 0.06, 3, Y); rod(g, [x + s * 0.8, y, z - 0.8], [x + s * 0.8, y + 3, z + 0.8], 0.06, 0.06, 3, Y); } const L = W + 14; g.box(x - L, x + 9, top, top + 0.25, z - 0.5, z + 0.5, Y, 'xXYyzZ'); g.box(x - L, x + 2, top + 1.3, top + 1.5, z - 0.1, z + 0.1, Y, 'xXYyzZ'); for (let u = 0; u < L; u += 2.4) rod(g, [x - u, top + 0.2, z], [x - u - 1.2, top + 1.4, z], 0.05, 0.05, 3, Y); g.box(x + 5.5, x + 9, top - 1.4, top, z - 0.8, z + 0.8, lin(0x9a958c), 'xXYyzZ'); g.box(x - 1, x + 1, top + 0.2, top + 2.2, z - 1.7, z - 0.6, lin(0xeee7d8), 'xXYyzZ'); rod(g, [x, top + 5, z], [x - L * 0.7, top + 1.4, z], 0.05, 0.05, 3, Y); rod(g, [x, top + 5, z], [x + 7, top + 0.2, z], 0.05, 0.05, 3, Y); g.box(x - 0.2, x + 0.2, top, top + 5, z - 0.2, z + 0.2, Y, 'xXzZ'); rod(g, [x - L * 0.6, top, z], [x - L * 0.6, top - 7, z], 0.03, 0.03, 3, lin(0x333333)); }
