// Nhìn nguyên nhân thật của bốn vấn đề trong một thành phố không ai chữa gì: node check/goc-xem.ts <seed> <xuất phát> <năm>
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { metres, xy } from '../core/city.ts';
import { age, hhOf } from '../core/world.ts';
import { PROB } from '../content/index.ts';
import { isIn, sev } from '../civ/gauge.ts';
import { supply } from '../civ/land.ts';
import { mid, town } from './setup.ts';
const [seed = '1', start = 'modern', years = '30'] = process.argv.slice(2), w = town(+seed, 400, start, 'off'), f = (x: number) => x.toFixed(2);
for (let y = 3; y <= +years; y += 3) {
  run(w, y * YEAR); const c = w.civ, P = w.alive.map((i) => w.people[i]), F = P.filter((p) => p.sex === 1 && age(w, p) >= 19 && age(w, p) < 40 && p.kids.length < 3), sh = (a: unknown[], n: unknown[]) => f(a.length / Math.max(1, n.length)), s = (q: string) => f(sev(PROB[q], c.g.c?.[PROB[q].gauge]));
  const old = new Set(P.filter((p) => isIn(p, 'elder')).map((p) => p.hh)), ride = P.filter((p) => p.org >= 0 && p.comm >= 0), d = (p: typeof P[0]) => metres(w.map, w.places[hhOf(w, p).home], w.places[w.orgs[p.org].at]), air = (p: typeof P[0]) => { const A = w.places[hhOf(w, p).home], B = w.places[w.orgs[p.org].at], a = xy(w.map, A.edge, A.off), b = xy(w.map, B.edge, B.off); return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2); };
  const H = w.hhs.filter((h) => h.who.length), S = supply(w), far = [...ride].sort((a, b) => b.comm - a.comm).slice(0, Math.ceil(ride.length / 4));
  console.log(`s${seed} ${start} năm ${y} dân ${P.length} | SINH ${s('few-births')} nữ ${F.length} độc thân ${sh(F.filter((p) => p.spouse < 0), F)} chật ${sh(F.filter((p) => w.places[hhOf(w, p).home].kind !== 'home' || hhOf(w, p).who.length >= w.places[hhOf(w, p).home].cap), F)} túng ${sh(F.filter((p) => hhOf(w, p).money < 0 || hhOf(w, p).burden > 0.5), F)} căng ${sh(F.filter((p) => p.stress > 55), F)} bận ${sh(F.filter((p) => p.spouse >= 0 && p.org >= 0 && w.people[p.spouse].org >= 0 && !old.has(p.hh)), F)} | ĐI ${s('slow-roads')} p75 ${f(c.g.c?.commute ?? 0)} kẹt ${f(c.n.jam ?? 0)} xe/hộ ${f(H.filter((h) => h.car >= 0).length / H.length)} nhóm lâu nhất: lái ${sh(far.filter((p) => isIn(p, 'driver')), far)} xa ${f(mid(far.map(d)))}m vòng ${f(mid(far.map((p) => d(p) / Math.max(50, air(p)))))} | KHÓI ${s('smoke')} đo ${f(c.g.c?.smoke ?? 0)} | NHÀ ${s('high-rent')} nặng ${f(c.g.c?.rent ?? 0)} trống ${f(S.free / S.flats)} giá ${f(c.rentK)} thu ${f(mid(H.map((h) => h.inc)))} túng ${sh(H.filter((h) => h.money < 0), H)} ở/căn ${f(mid(H.map((h) => h.who.length)))} cap ${f(mid(H.map((h) => w.places[h.home].cap)))}`);
}
