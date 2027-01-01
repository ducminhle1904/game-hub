// Màn hình có đúng là mô phỏng không: dựng chỗ đứng của mọi người CHỈ từ gói `Feed` gửi đi, cả ngoài phố lẫn trong nhà.
// 1. Cứ 7 phút so từng mét với chỗ đứng thật trong lõi. 2. Mỗi gói tới thì so chỗ đứng ngay trước và ngay sau: có ai nhảy chỗ không.
// node check/screen.ts [--seeds 4] [--days 6]
import { generate } from '../citygen/gen.ts';
import type { CityMap as Art } from '../citygen/types.ts';
import { ACTS, Feed, M, readGo, readIndoor, readOpen } from '../core/feed.ts';
import { onWay, posIn, still, wayOf, whereIs, type Stand, type Way } from '../core/inside.ts';
import { create } from '../core/gen.ts';
import { plan } from '../core/plan.ts';
import { run } from '../core/sim.ts';
import { DAY, YEAR, type Indoor, type Vec } from '../core/types.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { num, S0 } from './setup.ts';
/** gói mới nhất của một người đè gói trước: đang đi ngoài phố, đang ở trong nhà, hay đứng yên ở `xy` */
interface Seen { at: number; way: Way | null; step: Indoor | null; xy: Vec; spot: number; act: number }
interface Out { n: number; road: number; hall: number; scene: number; unit: number; bus: number; stop: number; worst: number; packs: number; bad: Record<string, number>; jump: Record<string, [n: number, far: number]>; /** quãng nhảy dài nhất, theo loại hiện trường */ top: Record<string, number>; ev: Record<string, number>; first: string }
type P3 = [number, number, number];
/** toạ độ thật, mét: nút lối đi của `art` đổi ra toạ độ thành phố */
const world = (A: Art, s: Stand): P3 => {
  if ('xy' in s) return [s.xy[0], s.xy[1], 0];
  const b = A.buildings[s.b], n = b.nav[s.n], u = n.up >= 0 ? b.nav[n.up] : n, k = n.len ? s.o / n.len : 0, [x, y, z] = [0, 1, 2].map((i) => n.at[i] + (u.at[i] - n.at[i]) * k), c = Math.cos(b.yaw), q = Math.sin(b.yaw);
  return [b.at[0] + x * c - y * q, b.at[1] + x * q + y * c, z];
};
const far = (a: P3, b: P3): number => Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
if (isJob) {
  const [seed, days, era] = jobArgs(), A = generate(era as 'modern', +seed, era === 'medieval' ? 600 : 1000), w = create({ seed: +seed, people: era === 'medieval' ? 600 : 1000, start: era as 'modern', plan: plan(A), S: S0 }), T0 = YEAR + 2 * DAY; run(w, T0);
  const f = new Feed(w), view = { ...w.map, lag: [...w.map.lag], held: [...w.map.held] }, bay = new Map(w.cars.map((c) => [c.id, c.bay])), S = new Map<number, Seen>(), o: Out = { n: 0, road: 0, hall: 0, scene: 0, unit: 0, bus: 0, stop: 0, worst: 0, packs: 0, bad: {}, jump: {}, top: {}, ev: {}, first: '' };
  const seen = (v: Seen, t: number): Stand => { if (v.way) return onWay(view, v.way, t); if (v.step) { const [n, k] = posIn(w.map, v.step, t); return { b: v.step.b, n, o: k }; } return { xy: v.xy }; };
  // lúc mở trang: một ảnh chụp trạng thái. Từ đó về sau chỉ được đọc gói
  for (const i of w.alive) { const p = w.people[i], y = w.trips.get(p.trip >= 0 ? p.trip : p.unit >= 0 ? w.units[p.unit].trip : -1), z = whereIs(w, p); S.set(i, { at: p.at, way: y ? wayOf(y, y.who.indexOf(i)) : null, step: p.step, xy: 'xy' in z ? z.xy : [0, 0], spot: p.spot, act: ACTS.indexOf(p.act) }); }
  const door = (id: number): Vec => [w.places[id].x, w.places[id].y];
  /** đổi trạng thái của một người. Nhiều gói trong cùng một giây thì người xem chỉ thấy gói cuối, nên so chỗ đứng trước gói đầu với sau gói cuối */
  const set = (id: number, t: number, why: string, c: Partial<Seen>): void => {
    const v = S.get(id); o.packs++; if (!was.has(id)) was.set(id, { t, why, at: v ? world(A, seen(v, t)) : null }); // người mới tới thì chưa có chỗ cũ
    if (v) Object.assign(v, c); else S.set(id, { at: -1, way: null, step: null, xy: [0, 0], spot: -1, act: -1, ...c });
  };
  const was = new Map<number, { t: number; why: string; at: P3 | null }>();
  const read = (b: Int32Array): void => { parse(b); for (const [id, { t, why, at }] of was) {
    const v = S.get(id); if (!v || !at) continue; const d = far(at, world(A, seen(v, t)));
    const p = w.people[id], inc = w.incs.get(p.scene >= 0 ? p.scene : p.unit >= 0 ? w.units[p.unit].inc : -1), spot = inc ? (inc.kind === 'crash' || inc.kind === 'fire' ? inc.kind : 'vụ khác') : p.act === 'save' ? 'fire' : 'ngày thường'; o.top[spot] = Math.max(o.top[spot] ?? 0, d); if (d <= 0.5) continue;
    const k = `${why}, ${inc ? `hiện trường ${inc.kind}` : p.act}`, j = (o.jump[k] ??= [0, 0]); j[0]++; j[1] = Math.max(j[1], d); if (!o.first) o.first = `giây ${t} người ${id} nhảy ${d.toFixed(1)} m, ${k}`;
  } was.clear(); };
  const parse = (b: Int32Array): void => { for (let i = 0; i < b.length; i += b[i] >>> 8) {
    const k = b[i] & 255, t = b[i + 1], id = b[i + 2];
    if (k === M.in) { const pl = w.places[b[i + 3]], v = S.get(id), z = v ? seen(v, t) : null; set(id, t, 'vào', { at: pl.id, way: null, step: pl.b >= 0 ? still(pl.b, 0, 0, t) : null, xy: pl.nooks?.length && z && 'xy' in z ? z.xy : door(pl.id), spot: -1 }); } // ngoài trời: đứng ở cuối lộ trình, gói `act` ngay sau nói đúng chỗ
    else if (k === M.out) { const v = S.get(id)!, z = seen(v, t); set(id, t, 'ra', { at: -1, way: null, step: 'xy' in z ? null : still(z.b, z.n, z.o, t), xy: 'xy' in z ? z.xy : v.xy, spot: -1 }); }
    else if (k === M.act) { const v = S.get(id)!, z = seen(v, t); set(id, t, 'đổi việc', { way: null, step: readIndoor(b, i), xy: readOpen(b, i) ?? ('xy' in z ? z.xy : v.xy), spot: b[i + 4], act: b[i + 5] }); }
    else if (k === M.end) S.delete(id);
    else if (k === M.line) { view.lag[id] = b[i + 3]; view.held[id] = b[i + 4]; }
    else if (k === M.car) bay.set(id, b[i + 3]);
    else if (k === M.go) for (const { who, way } of readGo(b, i)) set(who, t, 'lên đường', { at: -1, way, step: null, spot: -1 });
  } };
  const say = (k: string, p: number, x: string): void => { o.bad[k] = (o.bad[k] ?? 0) + 1; if (!o.first) o.first = `giây ${w.t} người ${p} ${k}: ${x}`; };
  for (let t = T0; t <= T0 + +days * DAY; t += 421) {
    // chạy từng việc một để `p.act`, `p.scene` lúc đọc gói còn là của chính giây đó
    while (w.q.t.length && w.q.t[0] <= t) { run(w, w.q.t[0]); read(f.take()); } run(w, t); read(f.take());
    for (const c of w.cars) if (c.cond > 0 && c.scene < 0 && bay.get(c.id) !== c.bay) say('khác ô đậu', c.id, `${bay.get(c.id)} thật ${c.bay}`);
    for (const i of w.alive) {
      const p = w.people[i], v = S.get(i); o.n++; if (!v) { say('không có trên màn hình', i, p.act); continue; }
      if (p.at >= 0) { if (v.at !== p.at) say('khác nhà', i, `${v.at} thật ${p.at}`); else if (v.spot !== p.spot) say('khác ghế', i, `${v.spot} thật ${p.spot} (${p.act})`); else if (ACTS[v.act] !== p.act) say('khác việc', i, `${ACTS[v.act]} thật ${p.act}`); }
      const real = whereIs(w, p), a = seen(v, w.t), d = far(world(A, a), world(A, real)); if (p.step && w.t < p.step.t1) o.hall++; if (p.trip >= 0 || (p.unit >= 0 && w.units[p.unit].trip >= 0)) o.road++; if (p.unit >= 0) o.unit++; if (p.scene >= 0) o.scene++; if (w.trips.get(p.trip)?.mode === 'bus') o.bus++; if (p.onward && p.trip < 0) o.stop++;
      if (('xy' in a) !== ('xy' in real)) { say('trong nhà hay ngoài phố', i, `${p.act} ${d.toFixed(1)} m`); continue; }
      o.worst = Math.max(o.worst, d); if (d > 0.5) say('lệch quá nửa mét', i, `${d.toFixed(1)} m, ${p.act}${p.unit >= 0 ? ' ' + w.units[p.unit].help + ' ' + w.units[p.unit].state : ''}`);
    }
  }
  for (const e of w.log) if (e.t >= T0 && ['crash', 'fire', 'hero', 'saved', 'reach', 'brawl', 'jailed'].includes(e.k)) o.ev[e.k] = (o.ev[e.k] ?? 0) + 1; reply(o);
} else {
  const n = flag('seeds', 4), J = Array.from({ length: n }, (_, i) => [String(i + 1), String(flag('days', 6)), i % 2 ? 'medieval' : 'modern']), R = await pool<Out>(J); let ok = true;
  R.forEach((r, i) => {
    const b = Object.entries(r.bad), j = Object.entries(r.jump), bad = b.length || j.length; ok &&= !bad;
    console.log(`${bad ? 'HỎNG' : 'ĐẠT '} seed ${J[i][0]} ${J[i][2]}: ${num(r.n)} lượt so, ${num(r.road)} đang trên đường (${num(r.unit)} theo đội cứu hộ), ${num(r.hall)} đang đi trong nhà, ${num(r.scene)} ở hiện trường, ${num(r.bus)} ngồi buýt, ${num(r.stop)} đợi buýt, ${Object.entries(r.ev).map(([k, v]) => `${k} ${v}`).join(', ')}; lệch xa nhất ${num(r.worst, 2)} m; ${num(r.packs)} gói, nhảy chỗ quá nửa mét: ${num(j.reduce((s, [, x]) => s + x[0], 0))}; nhảy dài nhất (m): ${Object.entries(r.top).map(([k, v]) => `${k} ${num(v, 2)}`).join(', ')}${b.length ? `\n  ${b.map(([k, v]) => `${k} ${num(v)}`).join(', ')}` : ''}${j.length ? `\n  nhảy: ${j.map(([k, v]) => `${k} ${v[0]} lần, xa nhất ${num(v[1], 1)} m`).join('; ')}` : ''}${bad ? `\n  ${r.first}` : ''}`);
  });
  console.log(ok ? 'ĐẠT' : 'HỎNG'); process.exit(ok ? 0 : 1);
}
