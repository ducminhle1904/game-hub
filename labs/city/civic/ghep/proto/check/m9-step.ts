// Phép đo 9: dựng lại bản đồ CHỈ từ gói tin sang phần vẽ (`CityMsg`), so với bản đồ thật trong lõi. Mọi gói phải có nguyên nhân đã xảy ra, và `opened` nào cũng có nơi chốn thật.
// node check/m9-step.ts --years 20 --people 600 --seeds 2 [medieval|future]
import type { CityMsg } from '../../schema.ts';
import { generate } from '../citygen/gen.ts';
import { apply } from '../citygen/grow.ts';
import { taps } from '../civ/land.ts';
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { audit } from './audit.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { eraArg, num, town } from './setup.ts';
interface Out { bad: string[]; n: Record<string, number>; size: number; pop: number; lots: number }
if (isJob) {
  const [seed, people, years, start] = jobArgs(), w = town(+seed, +people, start), bad: string[] = [], n: Record<string, number> = {}, say = (s: string) => { if (bad.length < 12) bad.push(s); }; let A = generate(start as 'modern', +seed, +people), last = w.t, size = 0;
  taps.set(w, (m: CityMsg) => {
    size += JSON.stringify(m).length; if (m.at < last) say(`giờ chạy lùi ${m.at} < ${last}`); last = m.at; if ('k' in m) { n[m.k] = (n[m.k] ?? 0) + 1; if (m.building >= 0 && !A.buildings[m.building]) say(`${m.k} trỏ tới nhà ${m.building} không có`); if (m.k === 'wear' && A.buildings[m.building]?.gone) say(`wear trên nhà đã phá ${m.building}`); return; }
    n[m.step.op] = (n[m.step.op] ?? 0) + 1; if (!w.log[m.ev]) say(`${m.step.op} không có sự kiện gây ra (${m.ev})`); else if (w.log[m.ev].t > m.at) say(`${m.step.op} xảy ra trước nguyên nhân`); A = apply(A, [m.step]);
  });
  for (let y = 1; y <= +years; y++) { run(w, y * YEAR + 5 * 3600); const a = audit(w); if (a.length) say(`năm ${y}: ${a.length} lỗi trạng thái, ${a[0]}`); }
  for (const k of ['edges', 'blocks', 'lots', 'buildings', 'homes', 'marks', 'piers', 'buses'] as const) if (JSON.stringify(A[k]) !== JSON.stringify(w.map.art[k])) say(`${k} dựng lại từ gói tin khác bản đồ thật`);
  for (const p of w.places) if (!p.gone && p.b >= 0 && w.map.art.buildings[p.b].gone) say(`nơi ${p.id} ${p.name} nằm trên nhà đã phá`);
  for (const p of w.places) if (!p.gone && p.b >= 0 && !p.closed && w.map.art.buildings[p.b].work && p.kind !== 'home' && w.map.art.buildings[p.b].work!.op !== 'raise') say(`nơi ${p.id} ${p.name} mở cửa trong lúc nhà đang ${w.map.art.buildings[p.b].work!.op}`);
  reply({ bad, n, size, pop: w.alive.length, lots: w.map.art.buildings.filter((b) => !b.gone).length } satisfies Out);
} else {
  const start = eraArg(), N = flag('seeds', 2), years = flag('years', 20), R = await pool<Out>(Array.from({ length: N }, (_, i) => [String(i + flag('from', 1)), String(flag('people', 600)), String(years), start]));
  R.forEach((r, i) => console.log(`${start} seed ${i + 1}, ${years} năm, dân cuối ${r.pop}, ${r.lots} nhà, ${num(r.size / years / 12)} byte mỗi ngày. ${Object.entries(r.n).map(([k, v]) => `${k} ${v}`).join(', ')}${r.bad.length ? `\n  LỆCH: ${r.bad.join('\n  LỆCH: ')}` : ''}`));
  const k = R.reduce((s, r) => s + r.bad.length, 0); console.log(k ? `HỎNG: ${k} chỗ lệch` : 'ĐẠT: dựng lại từ gói tin ra đúng bản đồ trong lõi'); process.exit(k ? 1 : 0);
}
