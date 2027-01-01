// Công viên, quảng trường, nghĩa trang, trạm buýt: không hai người đứng trùng một điểm; mọi chỗ nằm trong ranh khu, không ở lòng đường, dải đậu, vỉa hè (trừ trạm buýt), bồn nước, gốc cây, sạp, sân chơi, hồ, hàng rào hay cột đèn.
// node check/outdoor.ts [--days 26]
import { generate } from '../citygen/gen.ts';
import { blockProps } from '../citygen/dress.ts';
import { inside, near } from '../citygen/geo.ts';
import type { CityMap } from '../citygen/types.ts';
import { commons } from '../core/commons.ts';
import { plan } from '../core/plan.ts';
import { run } from '../core/sim.ts';
import { DAY, MIN } from '../core/types.ts';
import { flag } from './pool.ts';
import { num, town } from './setup.ts';
type V = [number, number]; const d2 = (a: readonly number[], b: readonly number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, FOOT: Record<string, number> = { fountain: 3, well: 3, holo: 3, tree: 0.45, bush: 0.6, stall: 1.6, grave: 0.5 };
/** một chỗ đứng phạm vào thứ gì */
const wrong = (A: CityMap, id: number): ((p: V, stop: boolean) => string) => {
  const b = A.blocks[id], C = id >= 0 ? commons(A, id) : null, D = id >= 0 ? blockProps(A, id) : [], play = C?.beds.find((q) => q.role === 'choi'), bench = [...D.filter((o) => o.model === 'bench').map((o) => o.at), ...(C?.items ?? []).filter((i) => i[0] === 'ghe').map((i) => i[2])];
  return (p, stop) => {
    for (const e of A.edges) if (e.open && near(p, e.path).d < e.road / 2 + (stop ? 0 : e.walk)) return 'đường, vỉa hè'; if (stop || !C) return '';
    if (!inside(p, b.poly)) return 'ngoài ranh'; for (const o of D) if (FOOT[o.model] && d2(o.at, p) < FOOT[o.model] ** 2) return o.model; if (play && d2(play.p, p) < play.R ** 2) return 'sân chơi';
    if (!bench.some((q) => d2(q, p) < 0.3) && C.solids.some((q) => inside(p, q))) return 'đồ bày'; if (C.rails.some(([a, z]) => near(p, [a, z]).d < 0.35)) return 'rào'; return C.lamps.some((q) => d2(q, p) < 0.12) ? 'đèn' : '';
  };
};
let bad = 0; const days = flag('days', 26), maps = flag('maps', 20), CASES = [['modern', 1000, 1], ['medieval', 600, 2], ['future', 1000, 3]] as const;
for (const [era, N, seed] of CASES) {
  let spots = 0, few = Infinity, road = 0; const why: Record<string, number> = {};
  for (let s = 1; s <= maps; s++) { const A = generate(era, s, N); for (const x of plan(A).sites) { if (!x.nooks) continue; const stop = x.kind === 'stop', test = wrong(A, stop ? -1 : A.blocks.findIndex((b) => inside([x.nooks![0].x, x.nooks![0].y], b.poly))); if (!stop) few = Math.min(few, x.nooks.length); for (const k of x.nooks) { spots++; const e = test([k.x, k.y], stop); if (e) { road++; why[e] = (why[e] ?? 0) + 1; } } } }
  const w = town(seed, N, era); let same = 0, seen = 0, top = 0;
  for (let t = w.t; t < days * DAY; t += 30 * MIN) { run(w, t); const at = new Set<string>(); let n = 0; for (const i of w.alive) { const p = w.people[i]; if (!p.pos || p.at < 0 || !w.places[p.at].nooks) continue; n++; const k = `${p.at}:${p.pos.join()}`; if (at.has(k)) same++; at.add(k); } seen += n; top = Math.max(top, n); }
  const ok = !road && !same && seen > 1000; if (!ok) bad++;
  console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} ${era}: ${num(spots)} chỗ trên ${maps} bản đồ, khu ít nhất ${few} chỗ, ${road} chỗ sai ${road ? JSON.stringify(why) : ''}; ${num(seen)} lượt người đứng ngoài trời, đông nhất ${top}, ${same} lượt trùng điểm`);
}
process.exit(bad ? 1 : 0);
