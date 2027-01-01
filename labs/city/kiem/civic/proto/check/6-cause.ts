// Phép kiểm 6: nhân quả và vật lý. Nghe mọi chuyển động từ ngoài rồi tự dựng lại, không tin vào trạng thái nội bộ.
import { audit } from './audit.ts';
import { buildMap, metres, reroute, xy } from '../core/city.ts';
import { KINDS } from '../core/kinds.ts';
import { forbid } from '../core/life.ts';
import { run } from '../core/sim.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS, type Place, type World } from '../core/types.ts';
import { eraOf, taps } from '../core/world.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { num, town } from './setup.ts';

interface Out { name: string; bad: string[]; n: Record<string, number>; carry: Record<string, number>; cf: [number, number, number, number] }
type Spot = { edge: number; off: number };
const watch = (seed: number, people: number, era: string, years: number): Out => {
  const w = town(seed, people, era), bad: string[] = [], n: Record<string, number> = {}, add = (k: string, x = 1) => { n[k] = (n[k] ?? 0) + x; }, say = (s: string) => { if (bad.length < 10) bad.push(s); };
  const m0 = buildMap(seed, 0); m0.nodes = w.map.nodes; m0.edges = w.map.edges; m0.adj = w.map.adj; m0.dist = w.map.dist.slice(); m0.next = w.map.next.slice(); m0.open = []; let nOpen = -1; // bảng đường ngắn nhất lúc chưa chặn đoạn nào, tính lại mỗi khi có phố hay cầu mới
  const roads = (): void => { const k = w.map.open.filter(Boolean).length; if (k !== nOpen) { nOpen = k; m0.open = w.map.open.slice(); m0.dist.fill(Infinity); reroute(m0); } };
  // tốc độ đổi theo phát minh: lấy mức nhanh nhất từ đầu ván tới giờ
  let fast = 0; const speed = (): void => { const E = eraOf(w); fast = Math.max(fast, E.walk, E.ride.v, ...Object.values(E.rescue).map((r) => r.v)); }; speed();
  const where = new Map<number, number>(), last = new Map<number, { s: Spot; t: number }>(), dead = new Map<number, number>(), base = new Map<number, Spot>();
  for (const p of w.people) if (p.at >= 0) where.set(p.id, p.at);
  taps.set(w, (m) => {
    if (m.k === 'in' || m.k === 'go') { roads(); speed(); }
    if (m.k === 'ev') return;
    if (dead.has(m.p) && m.k !== 'end') say(`người ${m.p} đã mất mà còn ${m.k} lúc ${m.t}`);
    if (m.k === 'end') { dead.set(m.p, m.t); where.delete(m.p); add('người mất'); }
    if (m.k === 'out') { if (where.get(m.p) !== m.at) say(`${m.p} rời nơi ${m.at} mà đang ở ${where.get(m.p)}`); where.delete(m.p); const pl = w.places[m.at]; last.set(m.p, { s: { edge: pl.edge, off: pl.off }, t: m.t }); }
    if (m.k === 'in') {
      if (where.has(m.p)) say(`${m.p} vào ${m.at} khi còn ở ${where.get(m.p)}`); where.set(m.p, m.at); add('lần tới nơi');
      const a = last.get(m.p), pl = w.places[m.at]; if (a && w.people[m.p].born < a.t) { const d = metres(m0, a.s as Place, pl), dt = m.t - a.t; if (d > fast * dt + 12) say(`${m.p} đi ${d.toFixed(0)} m trong ${dt} giây`); add('đoạn đường đã soát'); }
    }
    if (m.k === 'act' && w.people[m.p].act === 'work') { add('ca làm'); if (w.people[m.p].died >= 0) say(`người chết ${m.p} đi làm`); if (w.people[m.p].at !== w.orgs[w.people[m.p].org]?.at) say(`${m.p} làm việc ngoài chỗ làm`); }
    if (m.k === 'go' && m.trip >= 0) {
      const t = w.trips.get(m.trip); if (!t || t.mode !== 'unit' || t.who[0] !== m.p) return;
      const u = w.units[t.unit], r = t.route, from = base.get(u.id) ?? w.places[u.base], a = xy(w.map, r.e0, r.o0), b = xy(w.map, r.e1, r.o1), air = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2), v = fast;
      if (r.e0 !== from.edge || r.o0 !== from.off) say(`đội ${u.id} xuất phát ở chỗ nó không đứng`);
      if (r.len < air - 3) say(`đội ${u.id} đi ${r.len} m, ngắn hơn đường chim bay ${air.toFixed(0)}`);
      if ((t.t1 - t.t0) * v < r.len - v) say(`đội ${u.id} đi ${r.len} m trong ${t.t1 - t.t0} giây`);
      base.set(u.id, { edge: r.e1, off: r.o1 }); add('chuyến cứu hộ'); add(`mét ${u.help}`, r.len);
    }
  });
  for (let t = w.t; t < years * YEAR; ) { t = Math.min(years * YEAR, t + 7 * HOUR); run(w, t); add('lần soi trạng thái'); for (const s of audit(w)) say(s); }
  // sổ sự kiện
  const carry: Record<string, number> = {}, tie = (a: number, b: number) => { const p = w.people[a], q = w.people[b]; return p.rel.has(b) || q.rel.has(a) || p.hh === q.hh || p.mom === b || p.dad === b || q.mom === a || q.dad === a; };
  for (const e of w.log) {
    add('sự kiện');
    if (!e.by.length && !KINDS[e.k].root) add(e.why.length ? (e.why.some((x) => !['chance', 'mood', 'clash', 'greed'].includes(x[0])) ? 'gốc là tính nết, nhu cầu, hoàn cảnh' : 'gốc là rủi ro nền, không hợp tính') : e.k === 'met' ? 'gốc là tình cờ cùng chỗ' : `KHÔNG RÕ GỐC ${e.k}`);
    if (!e.by.length && KINDS[e.k].root) add('gốc là chuyện trời, chuyện chợ'); if (e.by.length) add('có sự kiện gây ra');
    for (const b of e.by) {
      const c = w.log[b]; if (!c || b === e.id) { say(`sự kiện ${e.id} trỏ tới nguyên nhân không có`); continue; } if (c.t > e.t) say(`${c.k} (${c.t}) xảy ra sau hậu quả ${e.k} (${e.t})`);
      const k = c.who.some((x) => e.who.includes(x)) ? 'cùng người' : c.who.some((x) => e.who.some((y) => tie(x, y))) ? 'người quen của nhau' : c.at >= 0 && c.at === e.at ? 'cùng nơi' : !c.who.length || !e.who.length ? 'việc chung của thành phố' : ['hire', 'come', 'back', 'quit'].includes(e.k) ? 'chỗ làm trống' : 'qua trung gian';
      carry[k] = (carry[k] ?? 0) + 1; if (k === 'qua trung gian') add(`trung gian ${c.k}>${e.k}`);
    }
    for (const i of e.who) { const d = w.people[i].died; if (d >= 0 && d < e.t && i === e.who[0] && !['heir'].includes(e.k)) add(`vai chính đã mất: ${e.k}`); }
  }
  return { name: `seed ${seed} ${era} ${people} người ${years} năm`, bad, n, carry, cf: [0, 0, 0, 0] };
};
/** phản chứng: quay lại trước buổi nhậu, cấm đúng người đó uống, chạy lại: vụ tai nạn có biến mất không. Đối chứng: cấm một người khác */
const undo = (seed: number, years: number): Out => {
  let w = town(seed), done = 0, gone = 0, kept = 0, ctl = 0; const snaps: World[] = [], bad: string[] = [];
  for (let d = 2; d <= years * YEAR_DAYS; d += 2) {
    snaps.push(structuredClone(w)); if (snaps.length > 2) snaps.shift(); const a = w.log.length; run(w, d * DAY);
    for (const e of w.log.slice(a)) {
      if (e.k !== 'crash' || done >= 25) continue; const b = e.by.map((x) => w.log[x]).find((x) => x.k === 'drink' && x.who[0] === e.who[0]); if (!b) continue;
      const s = [...snaps].reverse().find((x) => x.t < b.t - HOUR); if (!s) continue; done++;
      const again = (who: number, t0: number) => { const c = structuredClone(s); forbid({ p: who, act: 'drink', t0, t1: e.t }); run(c, e.t + 60); forbid(null); return c.log.some((x) => x.k === 'crash' && x.who[0] === e.who[0] && Math.abs(x.t - e.t) < 2 * HOUR); };
      if (!again(-1, 0)) bad.push(`chạy lại y nguyên mà vụ ${e.id} không còn`); if (!again(e.who[0], b.t - HOUR)) gone++;
      const other = w.alive[(e.id * 31) % w.alive.length]; if (other !== e.who[0]) { ctl++; if (again(other, s.t)) kept++; }
    }
  }
  return { name: `phản chứng seed ${seed}`, bad, n: {}, carry: {}, cf: [done, gone, ctl, kept] };
};
if (isJob) { const [k, seed, people, era, years] = jobArgs(); reply(k === 'xem' ? watch(+seed, +people, era, +years) : undo(+seed, +years)); } else {
  const years = flag('years', 12), jobs = [['xem', '1', '300', 'modern'], ['xem', '2', '300', 'modern'], ['xem', '3', '1000', 'modern'], ['xem', '1', '300', 'medieval'], ['xem', '2', '300', 'medieval'], ['ngược', '1', '300', 'modern'], ['ngược', '2', '300', 'modern'], ['ngược', '3', '300', 'modern']].map((j) => [...j, String(j[2] === '1000' ? Math.ceil(years / 3) : years)]);
  const R = await pool<Out>(jobs), n: Record<string, number> = {}, carry: Record<string, number> = {}, cf = [0, 0, 0, 0]; let ok = true;
  for (const r of R) { ok &&= !r.bad.length; console.log(`${r.bad.length ? 'HỎNG' : 'ĐẠT '} ${r.name}${r.bad.length ? '\n  ' + r.bad.join('\n  ') : ''}`); for (const k in r.n) n[k] = (n[k] ?? 0) + r.n[k]; for (const k in r.carry) carry[k] = (carry[k] ?? 0) + r.carry[k]; r.cf.forEach((x, i) => (cf[i] += x)); }
  const lost = Object.keys(n).filter((k) => k.startsWith('KHÔNG RÕ GỐC') || k.startsWith('vai chính đã mất')); ok &&= !lost.length;
  console.log(`\n${Object.entries(n).filter(([k]) => !k.startsWith('trung gian')).map(([k, v]) => `${k}: ${num(v)}`).join('\n')}`);
  const T = Object.values(carry).reduce((a, b) => a + b, 0); console.log(`\n${num(T)} mối nối nguyên nhân, truyền qua: ${Object.entries(carry).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${num((100 * v) / T, 1)}%`).join(', ')}`);
  console.log(`qua trung gian gồm: ${Object.entries(n).filter(([k]) => k.startsWith('trung gian')).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k.slice(11)} ${v}`).join(', ')}`);
  console.log(`\nphản chứng: ${cf[0]} vụ tai nạn có nguyên nhân là buổi nhậu; cấm buổi nhậu đó thì ${cf[1]} vụ biến mất (${num((100 * cf[1]) / cf[0])}%). Đối chứng cấm một người khác: ${cf[3]}/${cf[2]} vụ vẫn xảy ra (${num((100 * cf[3]) / cf[2])}%)`);
  ok &&= cf[1] / cf[0] > 0.8; console.log(ok ? '\nĐẠT cả phép kiểm 6' : `\nHỎNG ${lost.join(', ')}`); process.exit(ok ? 0 : 1);
}
