// Chọn dáng cho nhà sao cho không giống mấy nhà cùng loại ở gần. `building.seed` mang luôn lựa chọn: bên vẽ đọc bằng `traits(seed)`, không cần thêm trường nào.
import { dist } from './geo.ts';
import type { Building, CityMap, Kind, Vec } from './types.ts';
/** số lựa chọn của từng nét: dáng khối, màu vỏ, màu nhấn, đồ trên mái */
export const TRAITS = [6, 4, 6, 4] as const, WEIGHT = [2, 1.5, 1, 0.7] as const;
export const traits = (seed: number): [form: number, shell: number, accent: number, roof: number] => { let s = seed; return TRAITS.map((n) => { const v = s % n; s = Math.floor(s / n); return v; }) as [number, number, number, number]; };
/** hai nhà khác nhau bao nhiêu, 0 tới 5,2; từ 3,5 trở lên là khác cả dáng khối lẫn màu vỏ */
export const apart = (a: number, b: number) => { let v = 0; for (let i = 0; i < 4; i++) { const n = TRAITS[i]; if (a % n !== b % n) v += WEIGHT[i]; a = Math.floor(a / n); b = Math.floor(b / n); } return v; };
/** Nhà mới nhìn 6 nhà cùng loại gần nhất rồi mới chọn; nhà cũ không bao giờ đổi. */
export function lookSeed(m: CityMap, kind: Kind, at: Vec, seed: number) {
  const near: [number, Building][] = []; for (const b of m.buildings) if (b.kind === kind && !b.gone) near.push([dist(b.at, at), b]); near.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id); const six = near.slice(0, 6).map((x) => x[1].seed); let best = seed, score = -1;
  for (let i = 0; i < 60; i++) { const s = (seed + i * 7919) % 1e9, v = six.length ? Math.min(...six.map((q) => apart(q, s))) : 9; if (v > score) { score = v; best = s; } if (score >= 4.5) break; } return best;
}
