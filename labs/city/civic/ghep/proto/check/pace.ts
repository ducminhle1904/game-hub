// Mục 1: nhịp S và bước chân. Chạy thành phố trên bản đồ của `art` với từng S, đo thời gian đi đường, cứu thương, độ ổn định và hai ví dụ gốc.
// node check/pace.ts [--seeds 8] [--years 30] [--people 1000] [--s 20,30,60] [medieval]
import { chain } from '../core/story.ts';
import { run } from '../core/sim.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS, type World } from '../core/types.ts';
import { adult, age, eraOf, living } from '../core/world.ts';
import { KINDS } from '../core/kinds.ts';
import { metres } from '../core/city.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { eraArg, mid, num, town } from './setup.ts';

interface Out {
  s: number; seed: string; road: number; roadWalk: number; roadIn: number; roadAll: number; over: number; home: number; job: number; noSeat: number; street: [number, number];
  reach: number[]; toWard: number[]; hurt: [n: number, late: number, ward: number]; pop: number[]; cash: number[]; work: number[]; broke: number[]; top: number[]; drunkCrash: number; full: number; couples: number; wed: number; born: number; grown: number; big: number; days: number; per: Record<string, number>; shut: number;
}
const LAST = (w: World, t0: number) => w.log.filter((e) => e.t >= t0);
if (isJob) {
  const [S, seed, people, years, era] = jobArgs(), w = town(+seed, +people, era, 'learn', undefined, +S), o: Out = { s: +S, seed, road: 0, roadWalk: 0, roadIn: 0, roadAll: 0, over: 0, home: 0, job: 0, noSeat: 0, street: [0, 0], reach: [], toWard: [], hurt: [0, 0, 0], pop: [], cash: [], work: [], broke: [], top: [], drunkCrash: 0, full: 0, couples: 0, wed: 0, born: 0, grown: 0, big: 0, days: 0, per: {}, shut: 0 };
  // một tuần giữa năm thứ hai, lấy mẫu mỗi 10 phút
  const t0 = YEAR + 2 * DAY, t1 = t0 + 6 * DAY, mine = new Map<number, [n: number, walk: number, ride: number, inside: number]>(); let n = 0, on = 0, sit = 0, need = 0, noon = 0, noonN = 0, eve = 0, eveN = 0;
  run(w, t0);
  for (let t = t0; t < t1; t += 600) {
    run(w, t); let out = 0; const h = (t % DAY) / HOUR;
    for (const i of w.alive) { const p = w.people[i], tr = p.trip >= 0 ? w.trips.get(p.trip)! : null, hall = tr ? t < tr.t0 : p.step !== null && t < p.step.t1; n++; if (tr || hall) on++; if (tr && !hall && tr.mode === 'walk') out++; if (adult(w, p)) { const m = mine.get(i) ?? [0, 0, 0, 0]; m[0]++; if (hall) m[3]++; else if (tr) m[tr.mode === 'walk' ? 1 : 2]++; mine.set(i, m); } if (p.at >= 0 && w.places[p.at].b >= 0) { need++; if (p.spot < 0) sit++; } }
    if (h >= 11 && h < 13) { noon += out; noonN++; } if (h >= 17 && h < 19) { eve += out; eveN++; }
  }
  const M = [...mine.values()].filter((m) => m[0] > 400); o.road = M.reduce((s, m) => s + (m[1] + m[2] + m[3]) / m[0], 0) / M.length; o.roadIn = M.reduce((s, m) => s + m[3] / m[0], 0) / M.length; o.roadWalk = M.reduce((s, m) => s + m[1] / m[0], 0) / M.length; o.over = M.filter((m) => (m[1] + m[2] + m[3]) / m[0] > 0.15).length / M.length; o.roadAll = on / n; o.noSeat = sit / need; o.street = [noon / noonN / w.alive.length, eve / eveN / w.alive.length];
  const W = w.alive.map((i) => w.people[i]).filter((p) => p.org >= 0); o.job = mid(W.map((p) => metres(w.map, w.places[w.hhs[p.hh].home], w.places[w.orgs[p.org].at]))); o.shut = w.places.filter((p) => p.closed).length / w.places.filter((p) => p.b >= 0 && p.kind !== 'home').length;
  for (let y = 2; y <= +years; y++) {
    run(w, y * YEAR); const P = w.alive.map((i) => w.people[i]), L = eraOf(w).law, able = P.filter((p) => age(w, p) >= L.adult && age(w, p) < L.retire), H = w.hhs.filter((h) => h.who.length).map((h) => h.money).sort((a, b) => b - a), sum = H.reduce((s, x) => s + Math.max(0, x), 0);
    o.pop.push(P.length); o.cash.push(mid(H)); o.work.push(able.filter((p) => p.org >= 0).length / able.length); o.broke.push(H.filter((x) => x < 0).length / H.length); o.top.push(H.slice(0, Math.ceil(H.length / 10)).reduce((s, x) => s + Math.max(0, x), 0) / sum);
  }
  // từ năm thứ hai: cứu thương và hai ví dụ gốc
  const E = LAST(w, YEAR), kid = new Map<number, number[]>(); for (const e of E) if (e.by.length) for (const b of e.by) { const k = kid.get(b); if (k) k.push(e.id); else kid.set(b, [e.id]); }
  const below = (id: number, k: string, d = 4): boolean => (kid.get(id) ?? []).some((c) => w.log[c].k === k || (d > 0 && below(c, k, d - 1)));
  for (const e of E) {
    o.per[e.k] = (o.per[e.k] ?? 0) + 1; if (KINDS[e.k].w >= 45) o.big++;
    if (e.k === 'reach') o.reach.push(e.x); if (e.k === 'admit') { o.toWard.push(e.x); o.hurt[0]++; } if (e.k === 'die' && e.n === 'late') { o.hurt[0]++; o.hurt[1]++; } if (e.k === 'die' && e.n === 'ward') o.hurt[2]++;
    if (e.k === 'crash' && e.by.some((b) => w.log[b].k === 'drink')) { o.drunkCrash++; if (below(e.id, 'reach') && below(e.id, 'admit') && below(e.id, 'clean')) o.full++; }
    // hai người lạ: chuỗi của đám cưới bắt đầu từ lần gặp đầu tiên ghi trong sổ
    if (e.k === 'wed') { o.wed++; const c = chain(w, e.id), [a, b] = e.who; if (c.some((x) => x.k === 'met' && x.who.includes(a) && x.who.includes(b)) ) { o.couples++; const kids = w.people[a].kids.filter((k) => w.people[b].kids.includes(k) && w.people[k].born > e.t - YEAR); if (kids.length) o.born++; if (kids.some((k) => living(w.people[k]) && age(w, w.people[k]) >= 6)) o.grown++; } }
  }
  o.days = (+years - 1) * YEAR_DAYS; reply(o);
} else {
  const i = process.argv.indexOf('--s'), SS = (i > 0 ? process.argv[i + 1] : '20,30,60').split(','), seeds = flag('seeds', 8), years = flag('years', 30), people = flag('people', 1000), era = eraArg(), t0 = performance.now();
  const R = await pool<Out>(SS.flatMap((s) => Array.from({ length: seeds }, (_, k) => [s, String(k + 1), String(people), String(years), era])), Number(process.env.WIDTH) || 4), avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(`${seeds} seed, ${people} người lúc đầu, ${years} năm × ${YEAR_DAYS} ngày, bản đồ ${era} của art\n`);
  const G = SS.map((s) => R.filter((r) => String(r.s) === s)), row = (n: string, f: (g: Out[]) => string) => console.log(`| ${n} | ${G.map(f).join(' | ')} |`), pc = (x: number, d = 1) => `${num(100 * x, d)}%`, all = (g: Out[], k: 'reach' | 'toWard' | 'pop' | 'cash' | 'work' | 'broke' | 'top') => g.flatMap((r) => r[k]), rg = (g: Out[], k: 'pop' | 'cash' | 'work' | 'broke' | 'top', m = 1, d = 0) => `${num(Math.min(...all(g, k)) * m, d)}..${num(Math.max(...all(g, k)) * m, d)}`;
  row('S', (g) => String(g[0].s)); console.log(`|---|${SS.map(() => '---').join('|')}|`);
  row('một ngày xem ở 1x (phút thật)', (g) => num(1440 / g[0].s));
  row('người lớn: phần ngày đi đường', (g) => `**${pc(avg(g.map((r) => r.road)))}**`); row('trong đó đi bộ ngoài phố', (g) => pc(avg(g.map((r) => r.roadWalk)))); row('trong đó đi trong nhà', (g) => pc(avg(g.map((r) => r.roadIn)))); row('seed tệ nhất', (g) => pc(Math.max(...g.map((r) => r.road)))); row('số người lớn đi quá 15% ngày', (g) => pc(avg(g.map((r) => r.over)), 0));
  row('nhà tới chỗ làm, giữa (m)', (g) => num(avg(g.map((r) => r.job)))); row('đang đi bộ ngoài phố lúc trưa, chiều', (g) => `${pc(avg(g.map((r) => r.street[0])), 0)}, ${pc(avg(g.map((r) => r.street[1])), 0)}`);
  row('cứu thương tới: phút thành phố, giữa / p90', (g) => `${num(mid(all(g, 'reach')))} / ${num(mid(all(g, 'reach'), 0.9))}`); row('cứu thương tới: giây thật ở 1x, giữa / p90', (g) => `${num((mid(all(g, 'reach')) * 60) / g[0].s)} / ${num((mid(all(g, 'reach'), 0.9) * 60) / g[0].s)}`);
  row('ca nặng: chết trước khi tới viện / chết trong viện', (g) => { const h = [0, 1, 2].map((k) => g.reduce((s, r) => s + r.hurt[k], 0)); return `${pc(h[1] / h[0], 0)} / ${pc(h[2] / h[0], 0)}`; });
  row('dân (min..max)', (g) => rg(g, 'pop')); row('dân cuối, trung bình', (g) => num(avg(g.map((r) => r.pop[r.pop.length - 1])))); row('có việc %', (g) => rg(g, 'work', 100)); row('tiền giữa mỗi hộ', (g) => rg(g, 'cash')); row('hộ túng %', (g) => rg(g, 'broke', 100)); row('10% giàu nhất giữ %', (g) => rg(g, 'top', 100));
  const per = (g: Out[], f: (r: Out) => number) => g.reduce((s, r) => s + f(r), 0), days = (g: Out[]) => per(g, (r) => r.days);
  row('ví dụ 1: tai nạn do nhậu / đủ cả tới, nhập viện, dọn', (g) => `${per(g, (r) => r.drunkCrash)} / ${per(g, (r) => r.full)}`); row('ví dụ 2: cưới / vốn là người lạ / có con / con đủ 6 tuổi', (g) => `${per(g, (r) => r.wed)} / ${per(g, (r) => r.couples)} / ${per(g, (r) => r.born)} / ${per(g, (r) => r.grown)}`);
  row('chuyện lớn mỗi 10 phút thật ở 1x', (g) => num((per(g, (r) => r.big) / days(g) / 1440) * 10 * g[0].s, 2)); row('không có chỗ ngồi đứng nằm trong nhà', (g) => pc(avg(g.map((r) => r.noSeat)))); row('mặt bằng không phải nhà ở đang đóng', (g) => pc(avg(g.map((r) => r.shut)), 0));
  for (const k of ['crash', 'brawl', 'jailed', 'die', 'born', 'wed', 'date', 'met', 'affair', 'fire', 'ruin', 'maimed', 'strike', 'come', 'leave']) row(`${k}, mỗi ngày trên 1.000 dân`, (g) => num((1000 * per(g, (r) => r.per[k] ?? 0)) / days(g) / avg(all(g, 'pop')), 2));
  console.log(`\n${num((performance.now() - t0) / 1000)} giây`);
}
