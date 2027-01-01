// Đèn rước: hình học mà server, client và bot cùng gọi (tầm tay Bóng Dài, vệt bóng trên sàn, lời giải câu đố bóng).
import { LANTERN, USE_RANGE } from './config.ts';
import type { FloorData, ObjKind, Puzzle, V2 } from './types.ts';

/** Tay Bóng Dài dài ra theo khoảng cách tới đèn; đèn tắt (`lit` = false) thì dài hết cỡ. */
export function longReach(d: number, lit = true): number {
  const c = LANTERN.reach;
  return lit ? c.min + (c.max - c.min) * Math.min(1, Math.max(0, d / c.at)) : c.max;
}

/** Vệt bóng của một vật đứng ở `at`: đoạn thẳng từ vật đi ra xa đèn. Ghi vào `out` = [x0, z0, x1, z1]; false = đèn trùng chỗ vật. */
export function shadowOf(lamp: V2, at: V2, out: number[]): boolean {
  const dx = at.x - lamp.x, dz = at.z - lamp.z, d = Math.hypot(dx, dz);
  if (d < 0.5) return false;
  out[0] = at.x; out[1] = at.z; out[2] = at.x + (dx / d) * LANTERN.shadow.len; out[3] = at.z + (dz / d) * LANTERN.shadow.len;
  return true;
}
const SEG = [0, 0, 0, 0];
/** Bóng của vật ở `at` có che được điểm `p` không, sai số `tol` m. */
export function covers(lamp: V2, at: V2, p: V2, tol: number): boolean {
  if (!shadowOf(lamp, at, SEG)) return false;
  const [ax, az, bx, bz] = SEG, vx = bx - ax, vz = bz - az;
  const k = Math.min(1, Math.max(0, ((p.x - ax) * vx + (p.z - az) * vz) / (vx * vx + vz * vz)));
  return Math.hypot(p.x - ax - vx * k, p.z - az - vz * k) <= tol;
}

/** Chỗ đặt đèn (giao hai đường ổ khoá → tượng) và chỗ đứng để bóng mình che ổ thứ ba. */
export function shadowSolution(f: FloorData, z: Extract<Puzzle, { kind: 'shadow' }>): { lamp: V2; stand: V2 } {
  const [a, b] = z.statues.map((id) => f.objs[id]), [p, q, r] = z.locks.map((id) => f.objs[id]);
  const ux = a.x - p.x, uz = a.z - p.z, vx = b.x - q.x, vz = b.z - q.z, k = ((q.x - p.x) * vz - (q.z - p.z) * vx) / (ux * vz - uz * vx);
  const lamp = { x: p.x + ux * k, z: p.z + uz * k };
  return { lamp, stand: { x: lamp.x + (r.x - lamp.x) * 0.55, z: lamp.z + (r.z - lamp.z) * 0.55 } };
}

/** Bấm E chọn món có số nhỏ nhất trong tầm. Ở tầng có đèn rước, thùng đứng gần hơn không được giành mất cú nhấc đèn. */
export const useRank = (kind: ObjKind, d: number, lamp: boolean): number => (lamp && (kind === 'crate' || kind === 'oil' || kind === 'barrel') ? d + USE_RANGE : d);
