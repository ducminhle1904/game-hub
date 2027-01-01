// Vì sao bảng chuyện lệch: so tỉ lệ một loại có mặt trong mọi chuyện đáng kể với tỉ lệ nó có mặt trên bảng.
import { run } from './proto/core/sim.ts';
import { brief, chain, Sifter } from './proto/core/story.ts';
import { KINDS } from './proto/core/kinds.ts';
import { YEAR } from './proto/core/types.ts';
import { town } from './proto/check/setup.ts';
const seeds = [1, 2, 3, 4], years = 40, win = 5, pool: Record<string, number> = {}, board: Record<string, number> = {}, odd: Record<string, number[]> = {}; let nP = 0, nB = 0, posP = 0, posB = 0; const w8: Record<string, number[]> = {};
for (const s of seeds) { const w = town(s, 300); run(w, years * YEAR); const S = new Sifter(); S.read(w);
  for (const e of w.log) { if (e.t < YEAR || KINDS[e.k].w < 30) continue; nP++; if (KINDS[e.k].v > 0) posP++; const c = brief(chain(w, e.id)).slice(-12); for (const k of new Set(c.map((x) => x.k))) pool[k] = (pool[k] ?? 0) + 1; (odd[e.k] ??= []).push(c.reduce((m, x) => m + S.odd(w, x), 0) / c.length); (w8[e.k] ??= []).push(S.score(w, e.id)); }
  for (let y = 0; y < years; y += win) for (const b of new Sifter().best(w, Math.max(YEAR, y * YEAR), (y + win) * YEAR, 10)) { nB++; if (KINDS[w.log[b.id].k].v > 0) posB++; for (const k of new Set(brief(chain(w, b.id)).slice(-12).map((x) => x.k))) board[k] = (board[k] ?? 0) + 1; } }
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
console.log(`năm ${process.env.YD ?? 24} ngày; ${nP} chuyện đáng kể, ${nB} chỗ trên bảng. Kết vui: ${(100 * posP / nP).toFixed(0)}% trong kho, ${(100 * posB / nB).toFixed(0)}% trên bảng`);
console.log('loại có trong chuỗi | % kho | % bảng | gấp'); for (const [k, v] of Object.entries(board).map(([k, v]) => [k, v / nB / ((pool[k] ?? 0) / nP)] as const).filter(([k]) => board[k] / nB > 0.03).sort((a, b) => b[1] - a[1])) console.log(`${k} | ${(100 * (pool[k] ?? 0) / nP).toFixed(1)} | ${(100 * board[k] / nB).toFixed(1)} | ${v.toFixed(1)}`);
console.log('điểm trung bình theo loại kết:', Object.entries(w8).map(([k, v]) => [k, avg(v), avg(odd[k]), v.length] as const).sort((a, b) => b[1] - a[1]).map(([k, a, o, n]) => `${k} ${a.toFixed(0)}/${o.toFixed(1)}bit/${n}`).join(', '));
const pos = Object.values(KINDS).filter((k) => k.v > 0 && k.w >= 30), neg = Object.values(KINDS).filter((k) => k.v < 0 && k.w >= 30); console.log(`loại đủ nặng để lên bảng: vui ${pos.length}, trung bình ${avg(pos.map((x) => x.w)).toFixed(0)}; buồn ${neg.length}, trung bình ${avg(neg.map((x) => x.w)).toFixed(0)}`);
