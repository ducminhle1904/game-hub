// Phép kiểm 6: nhân quả và vật lý. Nghe mọi chuyển động từ ngoài rồi tự dựng lại, không tin vào trạng thái nội bộ.
import { audit } from './audit.ts';
import { xy } from '../core/city.ts';
import { KINDS } from '../core/kinds.ts';
import { forbid } from '../core/life.ts';
import { run } from '../core/sim.ts';
import { DAY, HOUR, YEAR, type Vec, type World } from '../core/types.ts';
import { eraOf, rideV, runV, taps, unitV, walkV } from '../core/world.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { num, town } from './setup.ts';

interface Out { name: string; bad: string[]; n: Record<string, number>; carry: Record<string, number>; cf: [number, number, number, number] }
/** người và xe đang ở điểm nào trên bản đồ của `art`. Đo bằng chính toạ độ mà phần vẽ dùng */
const far = (a: Vec, b: Vec): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2);
const watch = (seed: number, people: number, era: string, years: number): Out => {
  const w = town(seed, people, era), bad: string[] = [], n: Record<string, number> = {}, add = (k: string, x = 1) => { n[k] = (n[k] ?? 0) + x; }, say = (s: string) => { if (bad.length < 10) bad.push(s); };
  const E = eraOf(w), fast = Math.max(rideV(w), walkV(w), ...(['med', 'law', 'fire', 'tow'] as const).map((h) => unitV(w, h))), where = new Map<number, number>(), dead = new Map<number, number>(), last = new Map<number, { s: Vec; t: number }>(), base = new Map<number, Vec>(), way = new Map<number, [Vec, Vec]>(); let jump = 0, door = 0;
  const pin = (x: { x: number; y: number }): Vec => [x.x, x.y]; void E;
  for (const p of w.people) if (p.at >= 0) where.set(p.id, p.at);
  taps.set(w, (m) => {
    if (m.k === 'ev' || m.k === 'line' || m.k === 'car') return;
    if (dead.has(m.p) && m.k !== 'end') say(`người ${m.p} đã mất mà còn ${m.k} lúc ${m.t}`);
    if (m.k === 'end') { dead.set(m.p, m.t); where.delete(m.p); add('người mất'); }
    if (m.k === 'out') { if (where.get(m.p) !== m.at) say(`${m.p} rời nơi ${m.at} mà đang ở ${where.get(m.p)}`); where.delete(m.p); last.set(m.p, { s: pin(w.places[m.at]), t: m.t }); }
    if (m.k === 'in') {
      if (where.has(m.p)) say(`${m.p} vào ${m.at} khi còn ở ${where.get(m.p)}`); where.set(m.p, m.at); add('lần tới nơi');
      const a = last.get(m.p), pl = w.places[m.at], g = way.get(m.p), own = [pin(pl), ...(pl.nooks ?? []).map(pin)]; way.delete(m.p); if (g && Math.min(...own.map((x) => far(x, g[1]))) > 0.5) say(`${m.p} vào nơi ${m.at} mà đường đi kết ở chỗ khác`); if (a && w.people[m.p].born < a.t) { const d = g ? far(g[0], g[1]) : far(a.s, pin(pl)), dt = m.t - a.t; if (d > fast * dt + 2) say(`${m.p} đi ${d.toFixed(0)} m trong ${dt} giây, nhanh nhất chỉ được ${(fast * dt).toFixed(0)}`); add('đoạn đường đã soát'); }
    }
    if (m.k === 'act' && w.people[m.p].act === 'work') { add('ca làm'); if (w.people[m.p].died >= 0) say(`người chết ${m.p} đi làm`); if (w.people[m.p].unit < 0 && w.people[m.p].at !== w.orgs[w.people[m.p].org]?.at) say(`${m.p} làm việc ngoài chỗ làm`); }
    if (m.k === 'go' && m.trip >= 0) {
      const t = w.trips.get(m.trip); if (t) way.set(m.p, [t.route.a, t.route.b]); if (!t || t.who[0] !== m.p) return;
      // lộ trình phải liền một nét trên bản đồ: cuối đoạn này là đầu đoạn sau, và bắt đầu ở đúng chỗ đang đứng
      const r = t.route, S = r.seg, u = t.unit >= 0 ? w.units[t.unit] : null, v = u ? unitV(w, u.help) : t.mode === 'ride' ? rideV(w) : t.mode === 'bus' ? eraOf(w).bus!.v / w.S : t.act === 'save' ? runV(w) : walkV(w), ends: Vec[] = []; let len = r.s0 + r.s1;
      for (let i = 0; i < S.length; i += 3) { const a = xy(w.map, r.net, S[i], S[i + 1]), b = xy(w.map, r.net, S[i], S[i + 2]); if (ends.length) jump = Math.max(jump, far(ends[ends.length - 1], a)); ends.push(a, b); len += Math.abs(S[i + 2] - S[i + 1]); }
      if (Math.abs(len - r.len) > 0.6) say(`chuyến ${t.id} ghi ${r.len} m, cộng từng đoạn ra ${len.toFixed(1)}`);
      if ((t.t1 - t.t0) * v < r.len - 2 * v - 0.5) say(`chuyến ${t.id} ${t.mode} đi ${r.len} m trong ${t.t1 - t.t0} giây`);
      add(`chuyến ${t.mode}`); add(`mét ${t.mode}`, r.len);
      if (!u) { if (t.mode === 'walk' && t.from >= 0) { const pl = w.places[t.from], own = [pin(pl), ...(pl.nooks ?? []).map(pin)]; door = Math.max(door, Math.abs(far(r.a, ends[0]) - r.s0), Math.min(...own.map((x) => far(x, r.a)))); } return; } // công viên: rời đi từ đúng một chỗ đứng của nó
      const from = base.get(u.id); if (from && far(from, ends[0]) > 45) say(`đội ${u.id} xuất phát cách chỗ nó đứng ${far(from, ends[0]).toFixed(0)} m`); base.set(u.id, ends[ends.length - 1]);
    }
  });
  for (let t = w.t; t < years * YEAR; ) { t = Math.min(years * YEAR, t + 7 * HOUR); run(w, t); add('lần soi trạng thái'); for (const s of audit(w)) say(s); }
  if (jump > 0.5) say(`lộ trình đứt quãng ${jump.toFixed(2)} m`); if (door > 0.5) say(`người bước ra lệch ngưỡng cửa ${door.toFixed(2)} m`); n[`chỗ nối dài nhất giữa hai đoạn đường, cm`] = Math.round(jump * 100);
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
    // đám tang, bia tưởng nhớ: vai chính là người đã mất, nên phải trỏ đúng về cái chết của chính người đó, và ai tới dự cũng phải còn sống
    if (e.k === 'bury' || e.k === 'dung-bia') { const c = w.log[e.by[0]]; if (!c || c.k !== 'die' || c.who[0] !== e.who[0] || c.t >= e.t) say(`${e.k} ${e.id} không trỏ về cái chết của người được tưởng nhớ`); for (const i of e.who.slice(1)) if (w.people[i].died >= 0 && w.people[i].died < e.t) say(`người đã mất ${i} đi dự ${e.k} ${e.id}`); }
    else for (const i of e.who) { const d = w.people[i].died; if (d >= 0 && d < e.t && i === e.who[0] && !['heir'].includes(e.k)) add(`vai chính đã mất: ${e.k}`); }
  }
  return { name: `seed ${seed} ${era} ${people} người ${years} năm`, bad, n, carry, cf: [0, 0, 0, 0] };
};
/** phản chứng: quay lại trước buổi nhậu, cấm đúng người đó uống, chạy lại: vụ tai nạn có biến mất không. Đối chứng: cấm một người khác */
const undo = (seed: number, years: number): Out => {
  let w = town(seed, 1000), done = 0, gone = 0, kept = 0, ctl = 0; const snaps: World[] = [], bad: string[] = [];
  for (let d = 2; d <= years * 24; d += 2) {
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
  const years = flag('years', 6), jobs = [['xem', '1', '1000', 'modern'], ['xem', '2', '1000', 'modern'], ['xem', '1', '600', 'medieval'], ['xem', '2', '600', 'medieval'], ['ngược', '1', '1000', 'modern'], ['ngược', '2', '1000', 'modern'], ['ngược', '3', '1000', 'modern']].map((j) => [...j, String(j[0] === 'xem' ? years : Math.ceil(years / 3))]);
  const R = await pool<Out>(jobs), n: Record<string, number> = {}, carry: Record<string, number> = {}, cf = [0, 0, 0, 0]; let ok = true;
  for (const r of R) { ok &&= !r.bad.length; console.log(`${r.bad.length ? 'HỎNG' : 'ĐẠT '} ${r.name}${r.bad.length ? '\n  ' + r.bad.join('\n  ') : ''}`); for (const k in r.n) n[k] = (n[k] ?? 0) + r.n[k]; for (const k in r.carry) carry[k] = (carry[k] ?? 0) + r.carry[k]; r.cf.forEach((x, i) => (cf[i] += x)); }
  const lost = Object.keys(n).filter((k) => k.startsWith('KHÔNG RÕ GỐC') || k.startsWith('vai chính đã mất')); ok &&= !lost.length;
  console.log(`\n${Object.entries(n).filter(([k]) => !k.startsWith('trung gian')).map(([k, v]) => `${k}: ${num(v)}`).join('\n')}`);
  const T = Object.values(carry).reduce((a, b) => a + b, 0); console.log(`\n${num(T)} mối nối nguyên nhân, truyền qua: ${Object.entries(carry).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${num((100 * v) / T, 1)}%`).join(', ')}`);
  console.log(`qua trung gian gồm: ${Object.entries(n).filter(([k]) => k.startsWith('trung gian')).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k.slice(11)} ${v}`).join(', ')}`);
  console.log(`\nphản chứng: ${cf[0]} vụ tai nạn có nguyên nhân là buổi nhậu; cấm buổi nhậu đó thì ${cf[1]} vụ biến mất (${num((100 * cf[1]) / cf[0])}%). Đối chứng cấm một người khác: ${cf[3]}/${cf[2]} vụ vẫn xảy ra (${num((100 * cf[3]) / cf[2])}%)`);
  ok &&= cf[1] / cf[0] > 0.8; console.log(ok ? '\nĐẠT cả phép kiểm 6' : `\nHỎNG ${lost.join(', ')}`); process.exit(ok ? 0 : 1);
}
