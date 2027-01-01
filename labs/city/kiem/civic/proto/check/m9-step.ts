// Phép đo 9: gói tin sang phần vẽ có đúng hợp đồng `HOP-DONG.md` không. Dựng lại thành phố CHỈ từ gói tin, theo đúng luật `work.stage` của art/citygen/grow.ts,
// rồi so với thành phố thật trong lõi. node check/m9-step.ts --years 60 --people 600 --seeds 4 [medieval]
import type { CityMsg } from '../../schema.ts';
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { taps } from '../civ/land.ts';
import { artKind, OPEN } from '../civ/shape.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { num, town } from './setup.ts';
interface B { lot: number; kind: string; floors: number; work: { op: string; stage: number } | null; gone: boolean }
interface Out { bad: string[]; n: Record<string, number>; perDay: number; size: number; pop: number; same: number; days: number }
if (isJob) {
  const [seed, people, years, start] = jobArgs(), w = town(+seed, +people, start), bad: string[] = [], n: Record<string, number> = {}, city = new Map<number, B>(), lots = new Map<number, number>(), say = (s: string) => { if (bad.length < 12) bad.push(s); };
  for (const p of w.places) if (p.lot >= 0 && w.civ.lots[p.lot].place === p.id && !OPEN[p.kind]) { city.set(p.id, { lot: p.lot, kind: artKind(p.kind, p.tier), floors: p.tier, work: null, gone: false }); lots.set(p.lot, p.id); }
  let last = w.t, today = 0, d0 = 0, perDay = 0, size = 0;
  taps.set(w, (m: CityMsg) => {
    size += JSON.stringify(m).length; if (m.at < last) say(`giờ chạy lùi ${m.at} < ${last}`); last = m.at; const d = Math.floor(m.at / 86400); if (d !== d0) { d0 = d; today = 0; } perDay = Math.max(perDay, ++today);
    if (!('step' in m)) { n[m.k] = (n[m.k] ?? 0) + 1; if (m.building >= 0 && !w.places[m.building]) say(`${m.k} trỏ tới nhà không có`); return; }
    const s = m.step; n[s.op] = (n[s.op] ?? 0) + 1; if (!w.log[m.ev]) say(`${s.op} không có sự kiện gây ra (${m.ev})`); else if (w.log[m.ev].t > m.at) say(`${s.op} xảy ra trước nguyên nhân`);
    if (s.op === 'build') { if ((lots.get(s.lot) ?? -1) >= 0) say(`dựng đè lên lô ${s.lot} còn nhà`); const id = w.civ.lots[s.lot].place; if (city.has(id)) say(`số hiệu ${id} dùng lại`); city.set(id, { lot: s.lot, kind: s.kind, floors: s.floors, work: { op: 'build', stage: 0 }, gone: false }); lots.set(s.lot, id); return; }
    if (!('building' in s)) return; const b = city.get(s.building); if (!b || b.gone) { say(`${s.op} trên nhà ${s.building} đã mất hay chưa có`); return; }
    if (s.op === 'stage') { if (!b.work) say(`stage trên nhà ${s.building} không thi công`); else if (b.work.stage < 2) b.work.stage++; else { if (b.work.op === 'raze') { b.gone = true; lots.set(b.lot, -1); } b.work = null; } return; }
    if (b.work && !(s.op === 'raze' && b.work.op === 'build')) say(`${s.op} trên nhà ${s.building} đang ${b.work.op}`);
    if (s.op === 'raise') { if (s.floors <= b.floors) say(`nâng ${b.floors} → ${s.floors} tầng`); b.floors = s.floors; } else if (s.op === 'convert') b.kind = s.kind; b.work = { op: s.op, stage: 0 };
  });
  run(w, +years * YEAR); let same = 0; const site = new Set(w.civ.sites.map((s) => s.place));
  for (const p of w.places) {
    if (OPEN[p.kind] || p.lot < 0) continue; const b = city.get(p.id), here = w.civ.lots[p.lot].place === p.id; if (site.has(p.id)) continue;
    if (here !== (!!b && !b.gone)) say(`nhà ${p.id} ${p.kind}: lõi ${here ? 'còn' : 'mất'}, gói tin nói ${b ? (b.gone ? 'mất' : 'còn') : 'chưa từng có'}`); else if (here && b) { if (b.work) say(`nhà ${p.id} đã xong mà gói tin còn ${b.work.op}`); else if (b.floors !== p.tier) say(`nhà ${p.id}: lõi ${p.tier} tầng, gói tin ${b.floors}`); else if (p.kind !== 'home' && b.kind !== artKind(p.kind, p.tier)) say(`nhà ${p.id}: lõi ${p.kind}, gói tin ${b.kind}`); else same++; }
  }
  if (w.places.length > 16384) say('quá 16.384 số hiệu nhà'); n['số hiệu nhà'] = w.places.length;
  reply({ bad, n, perDay, size, pop: w.alive.length, same, days: +years * 12 } satisfies Out);
} else {
  const start = process.argv.includes('medieval') ? 'medieval' : 'modern', N = flag('seeds', 4), years = flag('years', 60), R = await pool<Out>(Array.from({ length: N }, (_, i) => [String(i + 1), String(flag('people', 600)), String(years), start]));
  R.forEach((r, i) => console.log(`${start} seed ${i + 1}, ${years} năm, dân cuối ${r.pop}: ${r.same} nhà khớp, nhiều nhất ${r.perDay} gói một ngày, ${num(r.size / r.days)} byte mỗi ngày. ${Object.entries(r.n).map(([k, v]) => `${k} ${v}`).join(', ')}${r.bad.length ? `\n  LỆCH: ${r.bad.join('\n  LỆCH: ')}` : ''}`));
  const k = R.reduce((s, r) => s + r.bad.length, 0); console.log(k ? `HỎNG: ${k} chỗ lệch` : 'ĐẠT: dựng lại từ gói tin ra đúng thành phố trong lõi'); process.exit(k ? 1 : 0);
}
