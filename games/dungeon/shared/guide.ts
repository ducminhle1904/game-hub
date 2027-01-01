// Dắt Hồn Về: đường bay của hồn trên lưới điểm. Server dời hồn, client vẽ đường sắp đi, bot và test tìm lời giải, tất cả gọi cùng hàm.
import { BAMBOO } from './config.ts';
import type { BambooRow, GuideGrid, V2 } from './types.ts';

/** Hồn vừa rời điểm n theo hướng d, đã đi được phần p (0..1) của ô; home = đã vào miếu. */
export interface Soul { n: number; d: number; p: number; home: boolean }
/** hồn chạm vách khi còn cách nó chừng này (phần của ô) */
const TOUCH = 0.35;
const DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1];
/** gặp vách ở một điểm: đi thẳng, rẽ phải, rẽ trái, hết cách mới quay lại */
const TRY = [0, 1, 3, 2];

export const nodeAt = (g: GuideGrid, n: number): V2 => ({ x: g.x0 + g.sx * (n % g.nx) * g.size, z: g.z0 + g.sz * Math.floor(n / g.nx) * g.size });
/** điểm kề theo hướng d, -1 = ra ngoài lưới */
export function nextNode(g: GuideGrid, n: number, d: number): number {
  const x = (n % g.nx) + DX[d], z = Math.floor(n / g.nx) + DZ[d];
  return x < 0 || z < 0 || x >= g.nx || z >= g.nz ? -1 : z * g.nx + x;
}
const walled = (g: GuideGrid, a: number, b: number, up: BambooRow) => g.walls.some((w) => w[2] === up && ((w[0] === a && w[1] === b) || (w[0] === b && w[1] === a)));
/** hướng rời điểm n khi tới nơi theo hướng d và dãy `up` đang mọc */
export function leave(g: GuideGrid, n: number, d: number, up: BambooRow): number {
  for (const t of TRY) { const e = (d + t) % 4, m = nextNode(g, n, e); if (m >= 0 && !walled(g, n, m, up)) return e; }
  return d;
}
export const newSoul = (g: GuideGrid, i: number, up: BambooRow): Soul => { const [n, d] = g.starts[i]; return { n, d: leave(g, n, d, up), p: 0, home: false }; };
/** Quay đầu ngay tại chỗ (người đứng chắn, hoặc vách mọc ngay trước mặt). */
export function turnBack(g: GuideGrid, s: Soul): void { s.n = nextNode(g, s.n, s.d); s.d = (s.d + 2) % 4; s.p = 1 - s.p; }
/** Dời hồn đi `k` ô với dãy `up` đang mọc, sửa thẳng `s`. */
export function glide(g: GuideGrid, s: Soul, up: BambooRow, k: number): void {
  for (let guard = 0; k > 1e-9 && !s.home && guard < 64; guard++) {
    const m = nextNode(g, s.n, s.d);
    // vách mọc sau khi hồn đã rời điểm: chưa tới sát thì bay tiếp, tới nơi thì quay đầu
    const stop = s.p < TOUCH + 1e-9 && walled(g, s.n, m, up) ? TOUCH : 1, go = Math.min(k, Math.max(0, stop - s.p));
    s.p += go; k -= go;
    if (s.p < stop - 1e-9) return;
    if (stop < 1) { turnBack(g, s); continue; }
    s.n = m; s.p = 0;
    if (m === g.home) { s.home = true; return; }
    s.d = leave(g, m, s.d, up);
  }
}
/** chỗ của hồn trên sàn */
export function soulAt(g: GuideGrid, s: Soul, out: V2 = { x: 0, z: 0 }): V2 {
  const a = nodeAt(g, s.n);
  out.x = a.x + g.sx * DX[s.d] * s.p * g.size; out.z = a.z + g.sz * DZ[s.d] * s.p * g.size;
  return out;
}
/** hướng bay trên sàn, yaw rad */
export const soulYaw = (g: GuideGrid, d: number): number => Math.atan2(g.sx * DX[d], g.sz * DZ[d]);
/** Các điểm hồn sẽ qua nếu không ai gõ nữa, tối đa `max` điểm, kể cả chỗ đang đứng. */
export function route(g: GuideGrid, s: Soul, up: BambooRow, max: number): V2[] {
  const q = { ...s }, out = [soulAt(g, q)];
  while (out.length <= max && !q.home) { glide(g, q, up, Math.max(1e-6, 1 - q.p)); out.push(soulAt(g, q)); }
  return out;
}

/** Cả câu đố ở một lúc: swap = giây tới lúc hai dãy đổi (-1 = không), cd = giây chờ hồi gõ. */
export interface GuideState { souls: Soul[]; up: BambooRow; swap: number; cd: number }
export const clone = (s: GuideState): GuideState => ({ ...s, souls: s.souls.map((q) => ({ ...q })) });
/** Chạy `dt` giây; k = số ô mỗi giây. */
export function advance(g: GuideGrid, s: GuideState, dt: number, k: number): void {
  const first = s.swap >= 0 && s.swap <= dt + 1e-9 ? s.swap : dt;
  for (const q of s.souls) glide(g, q, s.up, first * k);
  if (first < dt || s.swap === first) { s.up = (1 - s.up) as BambooRow; s.swap = -1; for (const q of s.souls) glide(g, q, s.up, (dt - first) * k); }
  else if (s.swap >= 0) s.swap -= dt;
  s.cd = Math.max(0, s.cd - dt);
}
export const keyOf = (s: GuideState): string => s.souls.map((q) => (q.home ? 'h' : `${q.n},${q.d},${Math.round(q.p * 50)}`)).join('|') + `/${s.up}/${Math.round(s.swap * 20)}/${Math.round(s.cd * 20)}`;
/** nhịp nghĩ của lời giải, giây: hồi gõ và báo trước đều là bội của nó */
export const BEAT = BAMBOO.warn;
/** Lời giải nhanh nhất từ lúc này: giây nữa thì gõ lần đầu (Infinity = khỏi gõ), số lần gõ và tổng giây; null = không có lời giải. */
export function solve(g: GuideGrid, from: GuideState, k: number = 1 / BAMBOO.guide.cell): { at: number; knocks: number; time: number } | null {
  interface Node { s: GuideState; at: number; knocks: number }
  let level: Node[] = [{ s: clone(from), at: Infinity, knocks: 0 }];
  const seen = new Set([keyOf(from)]);
  for (let t = 0; level.length; t++) {
    const done = level.filter((q) => q.s.souls.every((a) => a.home)).sort((a, b) => a.knocks - b.knocks)[0];
    if (done) return { at: done.at, knocks: done.knocks, time: t * BEAT };
    const next: Node[] = [];
    // ít lần gõ hơn thì được giữ khi hai đường tới cùng một trạng thái
    for (const q of level.sort((a, b) => a.knocks - b.knocks)) for (const hit of [false, true]) {
      if (hit && (q.s.cd > 1e-6 || q.s.swap >= 0)) continue;
      const s = clone(q.s);
      if (hit) { s.swap = BAMBOO.warn; s.cd = BAMBOO.guide.cd; }
      advance(g, s, BEAT, k);
      const key = keyOf(s);
      if (seen.has(key)) continue;
      seen.add(key);
      next.push({ s, at: hit ? Math.min(q.at, t * BEAT) : q.at, knocks: q.knocks + (hit ? 1 : 0) });
    }
    level = next;
  }
  return null;
}
