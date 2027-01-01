// vì sao hộ túng vọt lên ở trung cổ. node check/broke.ts [seed] [năm]
import { run } from '../core/sim.ts'; import { YEAR } from '../core/types.ts'; import { town } from '../check/setup.ts';
const seed = Number(process.argv[2] ?? 3), years = Number(process.argv[3] ?? 50), w = town(seed, 600, 'medieval');
console.log('năm | dân | túng% | tiền giữa | quỹ thành phố | chợ | dịch | chợ xuống, lên | đóng cửa | sa thải | gốc của hộ đang túng');
for (let y = 1; y <= years; y++) { run(w, y * YEAR); const H = w.hhs.filter((h) => h.who.length), b = H.filter((h) => h.money < 0), m = H.map((h) => h.money).sort((a, c) => a - c), E = w.log.filter((e) => e.t >= (y - 1) * YEAR), n = (k: string) => E.filter((e) => e.k === k).length, why: Record<string, number> = {};
  for (const h of b) { const e = h.brokeEv >= 0 ? w.log[h.brokeEv] : undefined, c = e?.by.length ? w.log[e.by[0]].k : 'không rõ'; why[c] = (why[c] ?? 0) + 1; }
  if (y > 4) console.log([y, w.alive.length, Math.round((100 * b.length) / H.length), Math.round(m[m.length >> 1]), Math.round(w.town.cash), w.town.market.toFixed(2), n('outbreak'), `${n('slump')},${n('boom')}`, n('close'), n('laid'), Object.entries(why).sort((a, c) => c[1] - a[1]).slice(0, 4).map(([k, v]) => k + ' ' + v).join(' ')].join(' | ')); }
