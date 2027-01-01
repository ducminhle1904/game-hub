// Bên trong một tầng của bất cứ công trình nào: phòng, vách, đồ đạc lấy thẳng từ bản đồ. Hệ toạ độ của nhà, sàn ở độ cao tầng.
// `_TAG.w`: 8 tường lót (bị cắt nghiêng cùng vỏ nhà), 9 sàn, vách thấp, đồ đạc (không bị cắt).
import type { Building, CityMap } from '../map/types.ts';
import { lods, styleOf, wants } from './chunk.ts';
import { retone } from './tone.ts';
import { Geo, lin, mix, mul, pack, put, rng, type Packed, type V3 } from './kit.ts';
import { item, type Style } from './props.ts';

export const STOREY = [3.1, 2.8, 3.2];
/** bản đồ cảng ghi cao tầng của từng nhà; bản cũ thì theo thời */ export const riseOf = (b: { phase: number; rise?: number }) => b.rise ?? STOREY[b.phase === 0 ? 1 : b.phase === 4 ? 2 : 0], baseUp = (b: { base?: number }) => b.base ?? 0;
/** mặt sàn các tầng có phòng */
export const floorsOf = (m: CityMap, b: Building) => [...new Set(b.rooms.map((r) => m.rooms[r].floor))].sort((a, z) => a - z);
export function room(m: CityMap, id: number, floor: number): { shell: Packed; inner: Packed; h: number } {
  const b = m.buildings[id], s = styleOf(b), st = ([1, 0, 2] as Style[])[s], g = new Geo(), rise = riseOf(b), y = baseUp(b) + floor * rise + 0.06, W = b.w / 2 - 0.1, D = b.d / 2 - 0.1, r = rng(b.seed + floor), H = 2.75, inn = [lin(0xf4ecdc), lin(0xe6cfa4), lin(0xf4f3fb)][s], cap = [lin(0x6d7683), lin(0x5a4032), lin(0x35c8c0)][s];
  const FLOOR: Record<string, V3> = { kitchen: lin(0xdfe4e2), ward: lin(0xd5ebe7), counter: lin(0xdfe4e2), class: lin(0xd8b07c), nave: lin(0xcfc4b2), garage: lin(0xa7a9ab), floor: lin(0xb4b2a8), cell: lin(0x9aa0a8) }, wood = lin(s === 2 ? 0xe9ecf6 : 0xc08a5a), T = 0.12;
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: V3, kind: number, f = 'xXYzZ') => g.box(x0, x1, y0, y1, z0, z1, c, f, kind);
  const Z = (v: number) => b.d / 2 - v, foot = (n: string, a: number): [number, number] => { const [p, q] = n === 'stairU' ? [0.8, 1.5] : [0.7, 0.7]; return Math.abs(Math.sin(a)) > 0.5 ? [q, p] : [p, q]; };
  // thang từ tầng dưới lên: sàn khoét đúng cỡ thang, nhìn xuống thấy thang và vách giếng
  const holes = b.items.map((i) => m.items[i]).filter((I) => I.model.startsWith('stair') && m.rooms[I.room]?.floor === floor - 1).map((I) => { const [p, q] = foot(I.model, I.yaw); return { I, x0: I.at[0] - p, x1: I.at[0] + p, z0: Z(I.at[1]) - q, z1: Z(I.at[1]) + q }; });
  /** mảng sàn đã trừ lỗ thang */
  const slab = (x0: number, x1: number, z0: number, z1: number, h: number, c: V3): void => { const o = holes.find((q) => q.x0 < x1 - 0.01 && q.x1 > x0 + 0.01 && q.z0 < z1 - 0.01 && q.z1 > z0 + 0.01), put4 = (a: number, e: number, f: number, i: number) => { if (e - a > 0.01 && i - f > 0.01) g.quad([a, h, i], [e, h, i], [e, h, f], [a, h, f], c, undefined, 0, 9); }; if (!o) { put4(x0, x1, z0, z1); return; } const a = Math.max(x0, o.x0), e = Math.min(x1, o.x1); put4(x0, a, z0, z1); put4(e, x1, z0, z1); put4(a, e, z0, Math.max(z0, o.z0)); put4(a, e, Math.min(z1, o.z1), z1); };
  slab(-W, W, -D, D, y - 0.02, mul(wood, 0.8));
  for (const o of holes) {
    const lo = y - rise + 0.02, dark = mul(inn, 0.42), q = item(o.I.model, st, 1), k = new Geo(); g.quad([o.x0, lo, o.z1], [o.x1, lo, o.z1], [o.x1, lo, o.z0], [o.x0, lo, o.z0], mul(wood, 0.3), undefined, 0, 9);
    for (const [ax, az, bx, bz] of [[o.x0, o.z0, o.x1, o.z0], [o.x1, o.z1, o.x0, o.z1], [o.x0, o.z1, o.x0, o.z0], [o.x1, o.z0, o.x1, o.z1]]) g.quad([ax, lo, az], [bx, lo, bz], [bx, y, bz], [ax, y, az], mul(dark, 0.5), dark, 0, 9);
    put(k, q, o.I.at[0], y - rise, Z(o.I.at[1]), o.I.yaw); for (let j = 3; j < k.tag.length; j += 4) if (!k.tag[j]) k.tag[j] = 9; put(g, k, 0, 0, 0);
    // lan can ba phía, chừa phía bước lên
    const n = [Math.round(Math.sin(o.I.yaw)), Math.round(Math.cos(o.I.yaw))]; for (const [nx, nz, ax, az, bx, bz] of [[0, 1, o.x0, o.z1, o.x1, o.z1], [0, -1, o.x0, o.z0, o.x1, o.z0], [1, 0, o.x1, o.z0, o.x1, o.z1], [-1, 0, o.x0, o.z0, o.x0, o.z1]]) { if (nx === n[0] && nz === n[1]) continue; const c = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 0.6)); for (let i = 0; i <= c; i++) { const px = ax + ((bx - ax) * i) / c, pz = az + ((bz - az) * i) / c; box(px - 0.02, px + 0.02, y, y + 0.9, pz - 0.02, pz + 0.02, cap, 9, 'xXzZ'); } box(Math.min(ax, bx) - 0.035, Math.max(ax, bx) + 0.035, y + 0.88, y + 0.95, Math.min(az, bz) - 0.035, Math.max(az, bz) + 0.035, cap, 9); }
  }
  /** cửa phòng: nút lối đi nằm đúng trên vách */
  const doors = (b.nav ?? []).filter((q) => Math.abs(q.at[2] - floor * rise) < 0.02);
  for (const [a, c, e, f] of [[-W, W, -D, -D + T], [-W, -W + T, -D, D], [W - T, W, -D, D], [-W, W, D - T, D]]) box(a, c, y, y + H, e, f, inn, 8);
  const seen = new Set<string>();
  for (const i of b.rooms) {
    const R = m.rooms[i]; if (R.floor !== floor) continue; const x0 = R.x - R.w / 2, x1 = R.x + R.w / 2, y0 = R.y - R.d / 2, y1 = R.y + R.d / 2, z = (v: number) => b.d / 2 - v, c = FLOOR[R.kind] ?? wood, tile = FLOOR[R.kind] !== undefined, n = Math.max(1, Math.round(R.d / (tile ? 1.2 : 0.5)));
    for (let j = 0; j < n; j++) { const a = y0 + (R.d * j) / n, e = y0 + (R.d * (j + 1)) / n, q = tile ? Math.max(1, Math.round(R.w / 1.2)) : 1; for (let k = 0; k < q; k++) { const u0 = x0 + (R.w * k) / q, u1 = x0 + (R.w * (k + 1)) / q; slab(u0, u1, z(e), z(a), y, mul(c, tile ? ((j + k) % 2 ? 1.04 : 0.93) : 0.9 + r() * 0.16)); } }
    if (['living', 'bed', 'dining'].includes(R.kind) && R.w > 2.4) { const k = [0xb8503a, 0x3f8fa0, 0xd79a35, 0x5aa06a].map(lin)[Math.floor(r() * 4)], a = Math.min(2.6, R.w * 0.6) / 2, e = Math.min(1.8, R.d * 0.5) / 2; g.quad([R.x - a, y + 0.02, z(R.y - e)], [R.x + a, y + 0.02, z(R.y - e)], [R.x + a, y + 0.02, z(R.y + e)], [R.x - a, y + 0.02, z(R.y + e)], k, undefined, 0, 9); g.quad([R.x - a + 0.14, y + 0.03, z(R.y - e + 0.14)], [R.x + a - 0.14, y + 0.03, z(R.y - e + 0.14)], [R.x + a - 0.14, y + 0.03, z(R.y + e - 0.14)], [R.x - a + 0.14, y + 0.03, z(R.y + e - 0.14)], mix(k, [1, 1, 1], 0.25), undefined, 0, 9); }
    // vách thấp giữa các phòng, chừa cửa rộng 1 m ở nút lối đi
    for (const [v, p, a, e] of [[1, x1, y0, y1], [0, y1, x0, x1]]) { const key = `${v}${p.toFixed(1)}${a.toFixed(1)}`; if (p > (v ? b.w / 2 : b.d) - 0.6 || e - a < 0.6 || seen.has(key)) continue; seen.add(key); const cuts = doors.filter((q) => Math.abs(q.at[v ? 0 : 1] - p) < 0.02 && q.at[v ? 1 : 0] > a - 0.01 && q.at[v ? 1 : 0] < e + 0.01).map((q) => q.at[v ? 1 : 0]).sort((i, j) => i - j), runs: [number, number][] = []; let u = a; for (const c of b.nav?.length ? cuts : [a + (e - a) * (v ? 0.22 : 0.3)]) { runs.push([u, c - 0.5]); u = c + 0.5; } runs.push([u, e]); for (const [u0, u1] of runs) { if (u1 - u0 < 0.05) continue; if (v) { box(p - 0.07, p + 0.07, y, y + 1.3, z(u1), z(u0), inn, 9); box(p - 0.09, p + 0.09, y + 1.3, y + 1.37, z(u1), z(u0), cap, 9); } else { box(u0, u1, y, y + 1.3, z(p) - 0.07, z(p) + 0.07, inn, 9); box(u0, u1, y + 1.3, y + 1.37, z(p) - 0.09, z(p) + 0.09, cap, 9); } } }
  }
  for (const i of b.items) { const I = m.items[i], R = m.rooms[I.room]; if (!R || R.floor !== floor) continue; const q = item(I.model, st, i), k = new Geo(); put(k, q, I.at[0], y + I.at[2], b.d / 2 - I.at[1], I.yaw); for (let j = 3; j < k.tag.length; j += 4) if (!k.tag[j]) k.tag[j] = 9; put(g, k, 0, 0, 0); }
  return { shell: b.rise !== undefined ? pack(new Geo()) : wants.tone ? retone(pack(lods(b)[0])) : pack(lods(b)[0]), inner: pack(g), h: rise * b.floors };
}
