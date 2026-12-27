// Bay và nảy của đồ ném: server tính thật, client vẽ, cùng một bước 1/60 s.
import { DT, FX } from './config.ts';
import { hitBound, hitOf, rayBox } from './world.ts';
import type { Solid, World } from './world.ts';
import type { Decoy, Placed, V3 } from './types.ts';

export const GRAV = 18, BOUNCE = 0.45;
export interface Hit { t: number; solid: Solid | null }
export interface Still extends Hit { k: 'world' | 'prop' | 'decoy' | 'none'; placed?: number; decoy?: number }
export interface Thrown { kind: 'grenade' | 'flash'; x: number; y: number; z: number; vx: number; vy: number; vz: number }

/** Đồ thật không chắn đường nhưng vẫn hứng đạn. */
export const isSoft = (p: Placed): boolean => !p.solid && !!(p.prop || p.fragile || p.explosive);

/** Tia vs đồ giả: thử hộp bao trước, trúng mới dựng các hộp con (trace chạy rất dày). */
export function rayProp(o: V3, d: V3, m: string, x: number, y: number, z: number, yaw: number, ref: number, max: number): number {
  return rayBox(o, d, hitBound(m, x, y, z, yaw, 1, ref), max) === Infinity ? Infinity : rayBox(o, d, hitOf(m, x, y, z, yaw, 1, ref), max);
}
/** Vật đứng yên đầu tiên trên tia: thế giới, đồ không chắn, mồi nhử. Người chơi thì chỉ server biết. */
export function traceStill(w: World, soft: readonly Solid[], broken: ReadonlySet<number>, decoys: Iterable<Decoy>, o: V3, d: V3, range: number): Still {
  const hit = w.raycast(o, d, range);
  let best: Still = { t: hit.t, k: hit.t < range ? 'world' : 'none', solid: hit.solid };
  if (hit.solid?.kind === 'p') { best.placed = hit.solid.ref; if (w.map.placed[hit.solid.ref].prop) best.k = 'prop'; }
  for (const s of soft) {
    if (broken.has(s.ref)) continue;
    const t = rayBox(o, d, s, best.t);
    if (t < best.t) best = { t, k: 'prop', solid: s, placed: s.ref };
  }
  for (const dc of decoys) {
    const t = rayProp(o, d, dc.m, dc.x, dc.y, dc.z, dc.yaw, dc.id, best.t);
    if (t < best.t) best = { t, k: 'decoy', solid: null, decoy: dc.id };
  }
  return best;
}
/** Pháp tuyến mặt hộp gần điểm va nhất. */
function normalAt(s: Solid | null, h: V3): V3 {
  if (!s) return { x: 0, y: 1, z: 0 };
  const rx = h.x - s.x, rz = h.z - s.z, lx = rx * s.c - rz * s.s, lz = rx * s.s + rz * s.c;
  const ex = Math.abs(Math.abs(lx) - s.hx), ez = Math.abs(Math.abs(lz) - s.hz), ey = Math.min(Math.abs(h.y - s.y0), Math.abs(h.y - s.y1));
  if (ey <= ex && ey <= ez) return { x: 0, y: h.y > (s.y0 + s.y1) / 2 ? 1 : -1, z: 0 };
  const nx = ex < ez ? Math.sign(lx) : 0, nz = ex < ez ? 0 : Math.sign(lz);
  return { x: nx * s.c + nz * s.s, y: 0, z: -nx * s.s + nz * s.c };
}
/** Một bước của lựu đạn hoặc bom choáng. age: tuổi đầu bước (giây). boom: nổ sau bước này, hit: vật vừa chạm. */
export function stepThrown<H extends Hit>(q: Thrown, age: number, cast: (o: V3, d: V3, len: number) => H): { boom: boolean; hit: H | null } {
  q.vy -= GRAV * DT;
  const sp = Math.hypot(q.vx, q.vy, q.vz), len = sp * DT, l = sp || 1;
  const d = { x: q.vx / l, y: q.vy / l, z: q.vz / l };
  const t = cast({ x: q.x, y: q.y, z: q.z }, d, len), hit = t.t < len;
  q.x += d.x * t.t; q.y += d.y * t.t; q.z += d.z * t.t;
  const boom = q.kind === 'flash' ? hit || age > 3 : age >= FX.grenade.fuse;
  if (hit && !boom) {
    const n = normalAt(t.solid, q), vn = q.vx * n.x + q.vy * n.y + q.vz * n.z;
    q.vx = (q.vx - 2 * vn * n.x) * BOUNCE; q.vy = (q.vy - 2 * vn * n.y) * BOUNCE; q.vz = (q.vz - 2 * vn * n.z) * BOUNCE;
    q.x += n.x * 0.03; q.y += n.y * 0.03; q.z += n.z * 0.03;
  }
  return { boom, hit: hit ? t : null };
}
/** Phía vẽ: chạy bước cố định theo dt, nội suy giữa hai bước. done: tới chỗ nổ, đứng chờ tin từ server. */
export interface Flight { q: Thrown; prev: V3; steps: number; acc: number; done: boolean }
export const flight = (q: Thrown): Flight => ({ q, prev: { x: q.x, y: q.y, z: q.z }, steps: 0, acc: 0, done: false });
export function advance(f: Flight, dt: number, cast: (o: V3, d: V3, len: number) => Hit, out: V3): void {
  for (f.acc += dt; f.acc >= DT; f.acc -= DT) {
    f.prev.x = f.q.x; f.prev.y = f.q.y; f.prev.z = f.q.z;
    if (!f.done) f.done = stepThrown(f.q, f.steps++ * DT, cast).boom;
  }
  const k = f.acc / DT;
  out.x = f.prev.x + (f.q.x - f.prev.x) * k; out.y = f.prev.y + (f.q.y - f.prev.y) * k; out.z = f.prev.z + (f.q.z - f.prev.z) * k;
}
