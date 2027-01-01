// Giếng Ngập: chỗ nào đang có nước. Server và client dự đoán gọi cùng hàm nên đi chậm không giật.
import type { Brook, FloorData, Groove, TideState, TideStep, V2 } from './types.ts';

export type Tides = ReadonlyMap<number, TideState>;

/** Bước nước lúc `now`: hết giờ báo trước thì đã ngập, hết giờ ngập thì đã cạn, không chờ tin server. */
export const stepAt = (s: TideState | undefined, now: number): TideStep =>
  !s || !s.until ? 'dry' : s.st === 'warn' && now >= s.until ? 'flood' : s.st === 'flood' && now >= s.until ? 'dry' : s.st;

export const inRect = (g: Brook | Groove, x: number, z: number, pad = 0): boolean => x >= g.x0 + pad && x <= g.x1 - pad && z >= g.z0 + pad && z <= g.z1 - pad;

/** Rãnh chứa điểm này của một phòng (không xét ngập hay cạn). */
export function grooveAt(f: Pick<FloorData, 'tide'>, x: number, z: number, sunk = false, room?: number): Groove | undefined {
  return f.tide?.grooves.find((g) => (room === undefined || g.room === room) && (!g.sunk || sunk) && inRect(g, x, z));
}
export function inWater(f: Pick<FloorData, 'tide'>, tides: Tides, x: number, z: number, now: number): boolean {
  for (const g of f.tide?.grooves ?? []) {
    if (!inRect(g, x, z)) continue;
    const s = tides.get(g.room);
    if ((!g.sunk || s?.sunk) && stepAt(s, now) === 'flood') return true;
  }
  return false;
}
/** Điểm trong rãnh gần (x,z) nhất, lùi vào mép `pad`. */
export function nearestWet(grooves: readonly Groove[], x: number, z: number, pad = 0): V2 | null {
  let best: V2 | null = null, bd = Infinity;
  for (const g of grooves) {
    const px = Math.min(g.x1 - pad, Math.max(g.x0 + pad, x)), pz = Math.min(g.z1 - pad, Math.max(g.z0 + pad, z)), d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < bd) { bd = d; best = { x: px, z: pz }; }
  }
  return best;
}
/** Chỗ bơi tới kế tiếp để tới `to` mà không rời nước: qua các chỗ rãnh chồng nhau (loang theo rãnh). */
export function swimTo(grooves: readonly Groove[], from: V2, to: V2): V2 {
  const goal = nearestWet(grooves, to.x, to.z, 0.3);
  if (!goal) return from;
  const has = (g: Groove, p: V2) => inRect(g, p.x, p.z);
  if (grooves.some((g) => has(g, from) && has(g, goal))) return goal;
  const over = (a: Groove, b: Groove): V2 | null => {
    const x0 = Math.max(a.x0, b.x0), x1 = Math.min(a.x1, b.x1), z0 = Math.max(a.z0, b.z0), z1 = Math.min(a.z1, b.z1);
    return x1 > x0 && z1 > z0 ? { x: (x0 + x1) / 2, z: (z0 + z1) / 2 } : null;
  };
  // loang ngược từ rãnh chứa đích: bước đầu của đường là chỗ chồng nhau với rãnh đang đứng
  const via = new Map<Groove, V2>(), queue = grooves.filter((g) => has(g, goal)), seen = new Set(queue);
  for (let i = 0; i < queue.length; i++) {
    const a = queue[i];
    if (has(a, from)) {
      const next = via.get(a);
      // đã ở ngay chỗ nối thì đi tiếp tới chỗ nối sau
      return next && Math.hypot(next.x - from.x, next.z - from.z) > 0.8 ? next : goal;
    }
    for (const b of grooves) {
      if (seen.has(b)) continue;
      const p = over(a, b);
      if (p) { seen.add(b); via.set(b, p); queue.push(b); }
    }
  }
  return goal;
}
