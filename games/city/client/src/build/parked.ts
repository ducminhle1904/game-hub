// Xe đậu ven đường và trong bãi, cùng trần tam giác của từng phần. Trang xem bản đồ và trang sống dùng chung.
// Xe đậu chỉ để phố có xe: lõi chưa gắn xe của ai vào ô đậu nào.
import { slots } from '../cang/street.ts';
import type { CityMap as Cang } from '../cang/types.ts';
import { SPECS } from '../drive.ts';
import type { Parked } from '../render/fleet.ts';
import type { Quality } from '../render/gfx.ts';
import { bays } from './san.ts';

/** nghìn tam giác tối đa cho cây, đồ phố, kể cả bóng */ export const THINGS: Record<Quality, number> = { high: 100, medium: 38, low: 13 };
/** phần cây ngoài phố */ export const WILD: Record<Quality, number> = { high: 1, medium: 0.6, low: 0.3 };
/** của xe đậu */ export const KERB: Record<Quality, number> = { high: 42, medium: 20, low: 7 };
/** chừng ba phần tư số ô, phố thương mại đông hơn; cùng bản đồ thì cùng xe */
export function parkedOn(m: Cang): Parked[] {
  const mix = ['sedan', 'sedan', 'sedan', 'pickup', 'sedan', 'pickup', 'sedan', 'taxi'].map((n) => SPECS.findIndex((s) => s.name === n)), out: Parked[] = []; if (m.phase < 2) return out;
  for (const s of slots(m)) { const h = Math.abs(Math.sin(s.edge * 12.9898 + s.id * 78.233) * 43758.5453) % 1, g = (h * 97) % 1; if (h > 0.76) continue; const kind = mix[Math.floor(g * mix.length)], v = [Math.cos(s.yaw), Math.sin(s.yaw)], d = (h - 0.4) * 0.5; out.push({ x: s.at[0] + v[0] * d, z: -s.at[1] - v[1] * d, yaw: s.yaw + Math.PI / 2, kind, paint: (g * 31) % 1 }); }
  for (const s of bays(m)) { const g = (s.seed % 9973) / 9973; out.push({ x: s.at[0], z: -s.at[1], yaw: s.yaw + Math.PI, kind: mix[s.seed % mix.length], paint: (g * 31) % 1 }); } return out;
}
