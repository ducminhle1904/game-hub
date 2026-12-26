// Đường đạn và tầm với biến hình, dùng chung server và client để giao diện báo đúng như server xử.
import { MORPH_REACH } from './config.ts';
import { sizeOf } from './catalog.ts';
import type { Placed, V3 } from './types.ts';
import { rayBox } from './world.ts';
import type { Solid } from './world.ts';

/** Độ cao nòng thử lần lượt (m, tính từ chân). */
export const MUZZLE = [1.4, 2.0, 2.6, 3.2]; // dưới đỉnh tường, nên tường vẫn chắn
/** Đường vòng qua đồ thấp: bay ngang ở độ cao ARC_H (dưới đỉnh tường) rồi cắm xuống từ cách điểm ngắm ARC_BACK mét. */
export const ARC_H = 2.3, ARC_BACK = [1.6, 0.8, 0.35];
/** Sai số coi là đã tới điểm ngắm: REACH khi trỏ sàn, SAME (chỉ đủ cho làm tròn số thực) khi trỏ vào món, AIM_EPS khi xét vật chắn. */
export const REACH = 0.06, SAME = 1e-6, AIM_EPS = 0.25;
/** Khoá của một vật có thể bị ngắm: 'r' + placed, 'd' + mồi nhử, 'p' + người chơi. */
export type Key = string;
/** Vật đầu tiên trên tia (d chuẩn hoá): quãng đường và khoá; không vướng gì thì t = max. */
export type Cast = (o: V3, d: V3, max: number) => { t: number; key?: Key };
export interface Shot { from: V3; /** điểm đổi hướng khi bay vòng; dir và dist tính từ đây */ via?: V3; dir: V3; /** nòng (hoặc via) → điểm ngắm */ dist: number; blocked: boolean; /** blocked thì là điểm chạm thật */ hit: V3 }

/** Điểm p có nằm trên hộp bao của s không (dư 0.1 m). */
export function onBox(s: Solid, p: V3): boolean {
  const x = p.x - s.x, z = p.z - s.z, e = 0.1;
  return Math.abs(x * s.c - z * s.s) <= s.hx + e && Math.abs(x * s.s + z * s.c) <= s.hz + e && p.y >= s.y0 - e && p.y <= s.y1 + e;
}
/** Khoảng cách từ p tới hình trúng đạn khít của s (0 = nằm trên hoặc trong hình). */
function gap(s: Solid, p: V3): number {
  let best = Infinity;
  for (const q of s.parts ?? [s]) {
    const x = p.x - q.x, z = p.z - q.z;
    best = Math.min(best, Math.hypot(Math.max(0, Math.abs(x * q.c - z * q.s) - q.hx), Math.max(0, q.y0 - p.y, p.y - q.y1), Math.max(0, Math.abs(x * q.s + z * q.c) - q.hz)));
  }
  return best;
}
/**
 * Món hay người mà điểm ngắm p đang trỏ, client và server cùng hỏi hàm này. Hộp bao chỉ để lọc (dư 0.1 m cho làm tròn và mục tiêu đang chạy);
 * nhiều món cùng lọt thì lấy món có hình khít gần p nhất, bằng nhau thì món có tâm gần hơn. Chỉ xét hình nên thật giả như nhau.
 */
export function aimedAt(things: Iterable<readonly [Key, Solid]>, p: V3): Key | undefined {
  let key: Key | undefined, best = Infinity, near = Infinity;
  for (const [k, s] of things) {
    if (!onBox(s, p)) continue;
    const g = gap(s, p), c = Math.hypot(s.x - p.x, s.z - p.z);
    if (g < best - 1e-6 || (g < best + 1e-6 && c < near)) { key = k; best = g; near = c; }
  }
  return key;
}
/**
 * Tia vừa chạm vật khác ở t: có chạm luôn món đang trỏ (hình s) ở đúng chỗ đó không, có thì trả quãng đường. Hai món đặt lồng nhau có mặt trùng khít,
 * khi đó phải tính cho món đang trỏ; để thứ tự xét quyết định thì đồ thật luôn thắng đồ giả, thành một cách dò.
 */
export function sameHit(o: V3, d: V3, t: number, s: Solid): number | undefined {
  const q = rayBox(o, d, s, t + SAME);
  return q === Infinity ? undefined : q;
}
/** Đoạn thẳng a→b: hướng, độ dài và vật đầu tiên. */
function leg(a: V3, b: V3, cast: Cast) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, dist = Math.hypot(dx, dy, dz) || 1, dir = { x: dx / dist, y: dy / dist, z: dz / dist };
  return { dir, dist, ...cast(a, dir, dist) };
}
/**
 * Chọn độ cao nòng thấp nhất mà đạn tới được điểm ngắm, rồi thử bay vòng qua đồ thấp; không được thì bắn từ 1.4 và báo blocked.
 * on, shape: món/người đang trỏ (aimedAt) và hình của nó; đạn chạm đúng nó trước tiên là tới nơi. Trỏ xuống sàn thì bỏ trống, khi đó không bay vòng.
 */
export function aimShot(feet: V3, target: V3, cast: Cast, on?: Key, shape?: Solid): Shot {
  const at = (o: V3, l: { dir: V3; t: number }) => ({ x: o.x + l.dir.x * l.t, y: o.y + l.dir.y * l.t, z: o.z + l.dir.z * l.t });
  const reached = (o: V3, l: { dir: V3; t: number; dist: number; key?: Key }) => {
    if (on === undefined) return l.t >= l.dist - REACH;
    return l.key === on || l.t >= l.dist - SAME || (!!shape && sameHit(o, l.dir, l.t, shape) !== undefined); // tường hay món khác đứng sát trước điểm ngắm vẫn là bị chắn
  };
  let low: Shot | null = null;
  for (const h of MUZZLE) {
    const from = { x: feet.x, y: feet.y + h, z: feet.z };
    // Nâng nòng không được chui vào hay xuyên qua vật rắn phía trên đầu
    if (low && cast(low.from, { x: 0, y: 1, z: 0 }, h - MUZZLE[0]).t < h - MUZZLE[0]) break;
    const l = leg(from, target, cast), hit = at(from, l);
    const shot = { from, dir: l.dir, dist: l.dist, blocked: !reached(from, l), hit };
    if (!shot.blocked) return shot;
    low ??= shot;
  }
  const from = { x: feet.x, y: feet.y + ARC_H, z: feet.z }, far = Math.hypot(target.x - feet.x, target.z - feet.z), up = ARC_H - MUZZLE[0];
  if (on !== undefined && target.y < from.y && cast(low!.from, { x: 0, y: 1, z: 0 }, up).t >= up) for (const back of ARC_BACK) {
    if (back >= far) continue;
    const k = 1 - back / far, via = { x: feet.x + (target.x - feet.x) * k, y: from.y, z: feet.z + (target.z - feet.z) * k };
    const flat = leg(from, via, cast);
    if (flat.t < flat.dist) continue;
    const l = leg(via, target, cast), hit = at(via, l);
    if (reached(via, l)) return { from, via, dir: l.dir, dist: l.dist, blocked: false, hit };
  }
  return low!;
}

/** Đủ gần để biến thành món q chưa. slack: server nới thêm vì vị trí trễ hơn client. */
export function inReach(q: Placed, p: V3, slack = 0): boolean {
  const s = sizeOf(q.m);
  return Math.hypot(q.x - p.x, q.z - p.z) - (Math.max(s[0], s[2]) * q.s) / 2 < MORPH_REACH + slack && Math.abs(q.y - p.y) < 5 + slack;
}
