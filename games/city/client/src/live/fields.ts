// Nông dân đứng đâu: lõi coi cả cánh đồng là một điểm ở cổng thành, ở đây mỗi người một chỗ trên đúng luống đang vẽ (build/ground.ts, `farm`), gần cổng trước.
import { Geo } from '../build/kit.ts';
import { farm } from '../build/ground.ts';
import { add, dist, norm, rng, sub } from '../map/geo.ts';
import type { CityMap, Vec } from '../map/types.ts';

/** chỗ làm: x, y bản đồ, hướng luống */ export type Row = [x: number, y: number, yaw: number];
const STEP = 4.2, NEAR = 95, MOST = 260;
export function rowsNear(m: CityMap, at: Vec): Row[] {
  const out: [Row, number][] = [];
  for (const b of m.blocks) { if (b.open || b.zone !== 'field' || !b.poly.some((p) => dist(p, at) < NEAR)) continue; let n = 0; farm(new Geo(), m, b, 1, rng(b.id * 97 + 11), (p, q) => { if (n++ % 2) return; const u = norm(sub(q, p)), L = dist(p, q), k = Math.floor(L / STEP); for (let i = 0; i <= k; i++) { const c = add(p, u, (L - k * STEP) / 2 + i * STEP), d = dist(c, at); if (d < NEAR && d > 5) out.push([[c[0], c[1], Math.atan2(u[0], -u[1]) + (i % 2 ? Math.PI : 0)], d]); } }); }
  return out.sort((a, b) => a[1] - b[1]).slice(0, MOST).map((x) => x[0]);
}
