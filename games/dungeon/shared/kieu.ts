// Kiệu hoa: đi dọc một tuyến có sẵn. Server, bot và client cùng hỏi chỗ đứng ở đây nên máy nào cũng thấy kiệu ở một chỗ.
import { KIEU } from './config.ts';
import type { FloorData, KieuLeg, Puzzle, V2 } from './types.ts';

/** Một tuyến đã bo góc: điểm dày, kèm mét cộng dồn. */
export interface Track { len: number; points: V2[]; sum: number[] }
/** Chỗ kiệu đứng ở mét `d`: hướng mặt theo chiều đi. */
export interface Spot { x: number; z: number; yaw: number }

const ROUND = 2.2, STEP = 0.25;
/** Bo mỗi góc bằng một cung cong để kiệu rẽ êm, rồi chia đều từng đoạn ngắn. */
function smooth(path: readonly V2[]): V2[] {
  const out: V2[] = [path[0]];
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i - 1], b = path[i], c = path[i + 1], la = Math.hypot(a.x - b.x, a.z - b.z), lc = Math.hypot(c.x - b.x, c.z - b.z), k = Math.min(ROUND, la / 2, lc / 2);
    const p = { x: b.x + ((a.x - b.x) / la) * k, z: b.z + ((a.z - b.z) / la) * k }, q = { x: b.x + ((c.x - b.x) / lc) * k, z: b.z + ((c.z - b.z) / lc) * k };
    for (let t = 0; t <= 8; t++) { const u = t / 8, v = 1 - u; out.push({ x: v * v * p.x + 2 * u * v * b.x + u * u * q.x, z: v * v * p.z + 2 * u * v * b.z + u * u * q.z }); }
  }
  out.push(path[path.length - 1]);
  return out;
}
const tracks = new WeakMap<readonly V2[], Track>();
export function trackOf(path: readonly V2[]): Track {
  const had = tracks.get(path);
  if (had) return had;
  const raw = smooth(path), points: V2[] = [raw[0]], sum = [0];
  let total = 0;
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1], b = raw[i], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(l / STEP));
    if (l < 1e-6) continue;
    for (let k = 1; k <= n; k++) { points.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }); sum.push(total + (l * k) / n); }
    total += l;
  }
  const t = { len: total, points, sum };
  tracks.set(path, t);
  return t;
}
export function spotAt(t: Track, d: number, out: Spot = { x: 0, z: 0, yaw: 0 }): Spot {
  const at = Math.min(t.len, Math.max(0, d));
  let lo = 1, hi = t.sum.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (t.sum[m] < at) lo = m + 1; else hi = m; }
  const a = t.points[lo - 1], b = t.points[lo], k = (at - t.sum[lo - 1]) / (t.sum[lo] - t.sum[lo - 1] || 1);
  out.x = a.x + (b.x - a.x) * k; out.z = a.z + (b.z - a.z) * k;
  out.yaw = Math.atan2(b.x - a.x, b.z - a.z);
  return out;
}
/** chặng số `leg`, tuyến số `route` của nó */
export const legOf = (f: FloorData, leg: number): KieuLeg => f.kieu!.legs[Math.min(leg, f.kieu!.legs.length - 1)];
export const routeOf = (f: FloorData, leg: number, route: number): Track => { const l = legOf(f, leg); return trackOf(l.routes[route] ?? l.routes[0]); };
/** quãng gần nhất từ điểm này tới tuyến, và mét của chỗ gần nhất đó */
export function nearest(t: Track, p: V2): { off: number; at: number } {
  let off = Infinity, at = 0;
  t.points.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < off) { off = d; at = t.sum[i]; } });
  return { off, at };
}
/** mốc gần nhất đã qua: kiệu không lùi quá đây */
export const markOf = (l: KieuLeg, dist: number): number => { let m = 0; for (const k of l.marks) if (k <= dist + 1e-6) m = Math.max(m, k); return m; };

/** Kiệu muốn đi bao nhanh, m/giây: `guards` người trong quầng, `cling` quái đang bám, `ropes` dây đang kéo; âm là lùi. */
export function paceOf(guards: number, cling: number, ropes: number): number {
  if (ropes) return -KIEU.rope.pull;
  if (cling) return !guards && cling >= KIEU.crowd ? -KIEU.back : 0;
  return guards ? KIEU.speed * (1 + KIEU.more * (guards - 1)) : 0;
}
/** số người góp tốc độ: phải có ít nhất một người trong quầng, rồi ai trong ánh đèn cũng tính, nên người đi chặn quái không bị coi như bỏ việc */
export function crewOf(k: V2, people: readonly V2[]): number {
  const within = (r: number) => people.filter((p) => Math.hypot(p.x - k.x, p.z - k.z) <= r).length;
  return within(KIEU.near) ? within(KIEU.ward.r) : 0;
}
/** tốc độ nhịp sau khi muốn đi `want` m/giây; đang đi mà bị bám thì khựng ngay, không trôi thêm */
export function easeOf(v: number, want: number, dt: number): number {
  const to = v + Math.max(-KIEU.accel * dt, Math.min(KIEU.accel * dt, want - v));
  return want <= 0 && to > 0 ? 0 : to;
}
/** phần sát thương người đứng ở `p` phải chịu nhờ đèn kiệu che */
export function wardOf(k: V2 & { v: number }, p: V2): number {
  const d = Math.hypot(p.x - k.x, p.z - k.z), W = KIEU.ward;
  return k.v > 0 ? (d <= W.r ? W.go : 1) : d <= KIEU.near ? W.stay : 1;
}

// ── Kẻ Lăn Đá ──
/** tảng đá đã lăn được mấy mét ở giờ `now`; âm là chưa lăn, quá `len` là đã vỡ */
export const rolled = (t: number, now: number): number => (now - t) * KIEU.boulder.speed;
/** vùng báo và cũng là vùng trúng của tảng đá: từ chỗ nó nằm tới hết đường lăn, cộng bán kính */
export const boulderLane = (len: number): { k: 'line'; l: number; w: number } => ({ k: 'line', l: len + KIEU.boulder.r, w: KIEU.boulder.w });

// ── Ngã Rẽ Đá ──
export type TurnDef = Extract<Puzzle, { kind: 'turntable' }>;
/** nấc xoay của mâm, 0..3 mỗi nấc 90 độ; phần còn lại của `v` là số lần đã gợi ý */
export const notchOf = (v: number): number => v & 3;
export const hintOf = (v: number): number => v >> 2;
/** Cạnh của mâm theo thứ tự xoay quanh trục đứng: -X, +Z, +X, -Z. Mâm cong ở nấc v nối cạnh v với v + 1, mâm thẳng nối v với v + 2. */
export const sideOf = (dx: number, dz: number): number => (Math.abs(dx) > Math.abs(dz) ? (dx < 0 ? 0 : 2) : dz > 0 ? 1 : 3);
export const joins = (curve: boolean, v: number): [number, number] => [v & 3, (v + (curve ? 1 : 2)) & 3];
/** Nấc này cho kiệu đi đâu: đúng đường, vào đường cụt, hay không khớp đường vào nên đứng chờ. */
export const linkOf = (t: TurnDef['turns'][number], v: number): 'right' | 'wrong' | 'none' => (t.right.includes(notchOf(v)) ? 'right' : t.wrong.includes(notchOf(v)) ? 'wrong' : 'none');
