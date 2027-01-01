// Thành phố đổi hình lúc đang chạy: mỗi ván chừng 200 việc gieo ngẫu nhiên (xây, nâng tầng, phá, gộp lô, mở đường, tuyến buýt...), chưa kể các giai đoạn thi công.
// Sau mỗi việc: không ai nhảy chỗ, sổ sách khớp bản đồ, mọi nơi đều tới được; nhà phải dọn thì hộ nào cũng có dòng sổ nói vì sao. Cuối ván: phát lại từ đầu, lưu rồi nạp, chụp ảnh rồi dựng lại đều ra cùng mã băm.
// Cuối cùng là phần cố ý phá: làm hỏng từng thứ một, phép soi phải kêu. node check/reshape.ts [--steps 200] [--seeds 1] [--people 300]
import { generate } from '../citygen/gen.ts';
import { apply, options, type Need, type Option } from '../citygen/grow.ts';
import { laneOn, walkOn } from '../citygen/live.ts';
import type { Kind, Step } from '../citygen/types.ts';
import { metres, rideM } from '../core/city.ts';
import { Feed, M, readStep } from '../core/feed.ts';
import { annals, frame, memo, revive, trim } from '../core/frame.ts';
import { whereIs } from '../core/inside.ts';
import { plan } from '../core/plan.ts';
import { unit } from '../core/rand.ts';
import { hits, ready, reshape, sole, vacate } from '../core/reshape.ts';
import { pack, unpack } from '../core/save.ts';
import { digest, onYear, run } from '../core/sim.ts';
import { DAY, HOUR, YEAR, type World } from '../core/types.ts';
import { emit, living } from '../core/world.ts';
import { audit } from './audit.ts';
import { flag, isJob, jobArgs, pool, reply } from './pool.ts';
import { ERAS, mid, num, town } from './setup.ts';

// thời thuộc địa chưa có buýt; mượn luật buýt của thời hiện đại để thử việc mở tuyến giữa ván, vì bản đồ hiện đại mở sẵn cả hai tuyến
ERAS.medieval = { ...ERAS.medieval, bus: ERAS.modern.bus, venues: [...ERAS.medieval.venues, ERAS.modern.venues.find((v) => v.site === 'stop')!] };

type Cmd = { t: number; k: 'why' } | { t: number; k: 'vacate'; b: number; ev: number; stay: boolean } | { t: number; k: 'step'; step: Step; ev: number };
const act = (w: World, c: Cmd): void => { if (c.k === 'why') emit(w, 'start', [], -1, []); else if (c.k === 'vacate') vacate(w, c.b, c.ev, c.stay); else reshape(w, c.step, c.ev); };
/** chạy lại đúng danh sách lệnh, từ lệnh thứ `i`, tới giờ `end` */
const follow = (w: World, L: Cmd[], i: number, end: number): World => { for (; i < L.length && L[i].t <= end; i++) { run(w, L[i].t); act(w, L[i]); } run(w, end); return w; };
const spots = (w: World) => new Map(w.alive.map((i) => [i, whereIs(w, w.people[i])]));
/** ai đổi chỗ đứng dù chỉ một gang tay giữa hai lần chụp cùng một giây */
export const jumped = (a: ReturnType<typeof spots>, b: ReturnType<typeof spots>): string[] => { const o: string[] = []; for (const [i, p] of a) { const q = b.get(i); if (!q) { o.push(`${i} biến mất`); continue; } if ('xy' in p && 'xy' in q ? Math.hypot(p.xy[0] - q.xy[0], p.xy[1] - q.xy[1]) > 0.1 : JSON.stringify(p) !== JSON.stringify(q)) o.push(`${i} nhảy từ ${JSON.stringify(p)} sang ${JSON.stringify(q)}`); } return o; };
/** sổ sách của lõi khớp với bản đồ sống */
export const sound = (w: World): string[] => {
  const bad: string[] = [], say = (s: string) => { if (bad.length < 12) bad.push(s); }, m = w.map, A = m.art, onW = A.walks.map((x) => walkOn(A, x)), onL = A.lanes.map((x) => laneOn(A, x)), tags = new Map<number, string>();
  for (const k in w.byTag) for (const i of w.byTag[k]) { if (tags.has(i)) say(`nơi ${i} nằm ở hai sổ ${tags.get(i)} và ${k}`); tags.set(i, k); const pl = w.places[i]; if (pl.gone) say(`nơi đã phá ${i} còn trong sổ ${k}`); if (pl.closed !== (k === 'empty')) say(`nơi ${i} ${pl.kind} ở sổ ${k} mà closed ${pl.closed}`); }
  const edge = new Map<number, number>(); m.onEdge.forEach((l, e) => l.forEach((i) => { if (edge.has(i)) say(`nơi ${i} nằm trên hai phố`); edge.set(i, e); }));
  const near = w.places[w.byTag.gate[0]];
  for (const pl of w.places) {
    const s = m.sites[pl.lot];
    if (pl.gone) { if (edge.has(pl.id) || pl.occ.length || pl.hhs.length || pl.due || pl.car.length || pl.org >= 0) say(`nơi đã phá ${pl.id} còn người, xe hay hộ`); if (pl.b >= 0 || !pl.closed) say(`nơi đã phá ${pl.id} còn mở`); continue; }
    const B = pl.b >= 0 ? A.buildings[pl.b] : null; if (B?.gone) say(`nơi ${pl.id} nằm trong toà đã phá ${pl.b}`); if (edge.get(pl.id) !== pl.road) say(`nơi ${pl.id} không có trên phố ${pl.road}`);
    if (!tags.has(pl.id) && !B?.work && !pl.closed) say(`nơi ${pl.id} ${pl.kind} đang mở mà không nằm trong sổ nào`);
    for (const k of ['x', 'y', 'wl', 'wo', 'rl', 'ro', 'road', 'b', 'deep', 'seats', 'nooks', 'stands'] as const) if (pl[k] !== s[k] && JSON.stringify(pl[k]) !== JSON.stringify(s[k])) say(`nơi ${pl.id} lệch mặt bằng ở ${k}`);
    if (!onW[pl.wl]) say(`nơi ${pl.id} ${pl.kind} cửa ra vỉa hè chưa mở ${pl.wl}`); if (!onL[pl.rl]) say(`nơi ${pl.id} ${pl.kind} nằm ở làn không chạy ${pl.rl}`);
    if (!(metres(m, near, pl) < 1e5) || !(rideM(m, near, pl) < 1e5) || !(rideM(m, pl, near) < 1e5)) say(`nơi ${pl.id} ${pl.kind} không có đường tới`);
  }
  for (const c of w.cars) if (c.cond > 0 && c.bay >= 0 && !m.bays.has(c.bay)) say(`xe ${c.id} đậu ở ô không còn ${c.bay}`);
  for (const h of w.hhs) if (h.who.length && (w.places[h.home].gone || (w.places[h.home].closed && w.places[h.home].kind === 'home'))) say(`hộ ${h.id} ở nhà đã khoá hay đã phá`);
  if (w.seat.length !== A.spots.length || m.node.length !== A.spots.length || m.tree.length !== A.buildings.length) say('danh sách chỗ ngồi lệch bản đồ');
  w.seat.forEach((p, q) => { if (p >= 0 && (w.people[p].spot !== q || A.spots[q].gone)) say(`ghế ${q} ghi ${p} giữ mà không phải`); });
  for (const l of [m.lag, m.held]) if (l.length !== m.lines.length) say('tuyến buýt lệch số'); return bad;
};
/** đọc dần từng việc phải ra đúng như đọc cả bản đồ một lượt */
const same = (w: World): string[] => {
  const a = w.map, b = plan(a.art).map, o: string[] = [], J = JSON.stringify, S = new Map(a.sites.filter((s) => !s.gone).map((s) => [s.key, s])), T = new Map(b.sites.map((s) => [s.key, s]));
  for (const [k, s] of T) { const t = S.get(k); if (!t) o.push(`thiếu mặt bằng ${k}`); else if (s.b >= 0 && J(s) !== J(t)) o.push(`mặt bằng ${k} đọc dần khác đọc một lượt: ${Object.keys(s).filter((q) => J(s[q as 'x']) !== J(t[q as 'x'])).map((q) => `${q} ${J(t[q as 'x'])?.slice(0, 60)} đáng lẽ ${J(s[q as 'x'])?.slice(0, 60)}`).join('; ')}`); } for (const k of S.keys()) if (!T.has(k)) o.push(`thừa mặt bằng ${k}`);
  for (const n of ['walk', 'ride'] as const) { if (J(a[n].path) !== J(b[n].path) || J(a[n].len) !== J(b[n].len) || J(a[n].arc) !== J(b[n].arc)) o.push(`lưới ${n} khác`); if (!w.map.blocked.length && a[n].dist.some((x, i) => x !== b[n].dist[i])) o.push(`bảng đường ${n} khác`); }
  if (J([...a.bays].sort((x, y) => x[0] - y[0])) !== J([...b.bays].sort((x, y) => x[0] - y[0]))) o.push('ô đậu khác'); for (const l of b.lines) { const k = a.lines.find((x) => x.bus === l.bus); if (!k || J(k.path) !== J(l.path) || J(k.at) !== J(l.at) || J(k.lanes) !== J(l.lanes)) o.push(`tuyến buýt ${l.bus} khác`); }
  return o;
};

interface Out { bad: string[]; ops: Record<string, number>; stages: number; days: number; wait: number[]; late: string[]; moved: number; ms: number[]; n: [number, number]; checks: [string, boolean][]; caught: [string, boolean][] }
if (isJob) {
  const [era, seed, people, want] = jobArgs(), P = () => plan(generate(era as 'modern', +seed, +people)), w = town(+seed, +people, era), L: Cmd[] = [], out: Out = { bad: [], ops: {}, stages: 0, days: 0, wait: [], late: [], moved: 0, ms: [], n: [w.alive.length, 0], checks: [], caught: [] };
  let salt = 0; const u = () => unit(+seed, 7, 991, salt++), pick = <T>(a: T[]): T => a[Math.floor(u() * a.length)], say = (s: string[], at: string) => { for (const x of s) if (out.bad.length < 14) out.bad.push(`ngày ${(w.t / DAY).toFixed(2)} ${at}: ${x}`); };
  const play = (c: Cmd) => { L.push(c); act(w, c); }, A = () => w.map.art, blockOf = (s: Step): number => ('block' in s ? s.block : 'lot' in s ? A().lots[s.lot].block : 'building' in s ? A().lots[A().buildings[s.building].lot].block : s.op === 'mark' ? A().marks[s.mark].block : -1);
  const waiting: { step: Step; ev: number; since: number; stay: boolean }[] = []; let left = +want, snap: { s: string; i: number; t: number } | null = null, lastBad: World | null = null; const m = memo(), frames: { f: Uint8Array; t: number; i: number }[] = [];
  onYear.set(w, (x) => { trim(x, m, []); if (frames.length < 2) frames.push({ f: frame(x, m), t: x.t, i: L.length }); });
  const doStep = (step: Step, ev: number): boolean => {
    if (!ready(w, step)) return false; const a = spots(w), t0 = performance.now(); play({ t: w.t, k: 'step', step, ev }); out.ms.push(performance.now() - t0); say(jumped(a, spots(w)), step.op); say(audit(w), step.op); say(sound(w), step.op); if (step.op === 'stage') out.stages++; else { out.ops[step.op] = (out.ops[step.op] ?? 0) + 1; left--; if (left % 25 === 0) say(same(w), step.op); } return true;
  };
  for (let d = 2; (left > 0 || waiting.length || A().buildings.some((b) => b.work && !b.gone)) && d < 400 && out.bad.length < 14; d++) {
    for (let h = 4; h < 28; h += 4) { run(w, (d - 1) * DAY + h * HOUR); say(audit(w), 'giữa ngày'); } run(w, d * DAY + 4 * HOUR); out.days = d;
    for (const b of A().buildings) if (b.work && !b.gone) doStep({ op: 'stage', building: b.id }, -1);
    for (const x of [...waiting]) { for (const b of hits(w, x.step)) play({ t: w.t, k: 'vacate', b, ev: x.ev, stay: x.stay }); if (doStep(x.step, x.ev)) { out.wait.push((w.t - x.since) / DAY); waiting.splice(waiting.indexOf(x), 1); } else if (w.t - x.since > 14 * DAY) { if (!out.late.length) out.late.push(`${JSON.stringify(x.step)} chờ quá 14 ngày`); } }
    for (let k = 0; k < 4 && left > waiting.length; k++) {
      const a = A(), E = a.edges.filter((e) => e.open && !e.bridge), B = a.buildings.filter((b) => !b.gone && !b.work), need: Need = pick<() => Need>([() => ({ homes: 40 }), () => ({ homes: 40 }), () => ({ jobs: 40 }), () => ({ jobs: 40 }), () => ({ civic: [pick<Kind>(['hospital', 'police', 'fire', 'school', 'worship', 'depot'])] }), () => ({ busy: [pick(E).id] }), () => ({ busy: [pick(E).id] }), () => ({ empty: [pick(B).id] }), () => ({ towers: 1 }), () => ({ marks: a.marks.filter((x) => !x.built && x.phase <= a.phase).map((x) => x.id) }), () => ({ piers: a.piers.map((x) => x.id) }), () => ({ buses: ERAS[era].bus ? a.buses.map((x) => x.id) : [] }), () => ({ pave: [pick(E).id] }), () => ({ zones: ['homes'] })])();
      const O: Option[] = options(a, need).filter((o) => !waiting.some((x) => blockOf(x.step) === blockOf(o.step) || (blockOf(o.step) < 0 && blockOf(x.step) < 0))); if (left % 60 === 0 && a.phase < 4 && !waiting.length) O.splice(0, O.length, { step: { op: 'phase', phase: (a.phase + 1) as 1 }, homes: 0, jobs: 0, lose: 0, w: 1 }); if (!O.length) continue;
      const step = pick(O).step, H = hits(w, step); if (H.some((b) => sole(w, b))) continue; const ev = w.log.length; play({ t: w.t, k: 'why' });
      if (!H.length) { if (!doStep(step, ev)) waiting.push({ step, ev, since: w.t, stay: false }); continue; }
      const stay = step.op === 'convert' && u() < 0.5, who = H.flatMap((b) => w.places.filter((p) => p.b === b).flatMap((p) => p.hhs)); for (const b of H) play({ t: w.t, k: 'vacate', b, ev, stay });
      for (const h of who) { out.moved++; if (!w.log.some((e) => e && e.k === 'evict' && e.by.includes(ev) && e.who[0] === (w.hhs[h].who[0] ?? e.who[0]))) { if (w.hhs[h].who.length) say([`hộ ${h} mất nhà mà sổ không ghi vì sao`], step.op); } } say(audit(w), 'dọn'); waiting.push({ step, ev, since: w.t, stay });
    }
    if (!snap && left < +want / 2) snap = { s: pack(w), i: L.length, t: w.t }; lastBad = w;
  }
  const end = Math.max((out.days + 2) * DAY, YEAR * (Math.floor(w.t / YEAR) + 0.3)); run(w, end); say(audit(w), 'cuối'); say(sound(w), 'cuối'); say(same(w), 'cuối'); out.n[1] = w.alive.length; if (out.late.length) say(out.late, 'kẹt');
  const D = (x: World, from = -1) => digest({ ...x, log: x.log.filter((e) => e && e.t >= from) } as World);
  if (!out.bad.length) {
    const again = town(+seed, +people, era), wipe = (x: World) => { const k = memo(); onYear.set(x, (y) => trim(y, k, [])); return x; }; const feed = new Feed(again); out.checks.push(['phát lại từ đầu', D(follow(wipe(again), L, 0, end), end - 20 * DAY) === D(w, end - 20 * DAY)]);
    { const b = feed.take(), S: Step[] = []; for (let i = 0; i < b.length; i += b[i] >>> 8) if ((b[i] & 255) === M.step) S.push(readStep(b, i).step); out.checks.push(['bên vẽ dựng bản đồ từ gói `step`', S.length === w.steps.length && JSON.stringify(apply(generate(era as 'modern', +seed, +people), S)) === JSON.stringify(w.map.art)]); }
    if (snap) { const x = unpack(snap.s, P()); out.checks.push(['lưu giữa chừng rồi nạp', D(follow(wipe(x), L, snap.i, end), end - 20 * DAY) === D(w, end - 20 * DAY)]); }
    for (const q of frames) { const x = revive(q.f, annals(w, m), P()); out.checks.push([`dựng lại từ ảnh năm ${Math.round(q.t / YEAR)}`, D(follow(x, L, q.i, end), Math.max(q.t, end - 20 * DAY)) === D(w, Math.max(q.t, end - 20 * DAY))]); }
    // cố ý phá
    const fresh = () => unpack(pack(w), P()), hurt = (name: string, f: (x: World) => void, see: (x: World) => string[]) => { const x = fresh(), ok = !see(x).length; f(x); out.caught.push([name, ok && see(x).length > 0]); };
    const gone = w.places.find((p) => p.gone)?.id ?? -1, all = (x: World) => { const s = sound(x); return s.length ? s : audit(x); };
    if (gone >= 0) { hurt('nơi đã phá còn trong sổ nhà', (x) => { x.byTag.home.push(gone); }, all); hurt('hộ còn ở nhà đã phá', (x) => { const h = x.hhs.find((q) => q.who.length)!; h.home = gone; }, all); }
    hurt('quên ghi nơi lên phố', (x) => { x.map.onEdge[x.places[3].road] = []; }, all); hurt('ô đậu biến mất', (x) => { x.map.bays.delete(x.cars.find((c) => c.cond > 0 && c.bay >= 0)?.bay ?? -1); if (!x.cars.some((c) => c.cond > 0 && c.bay >= 0)) x.seat.pop(); }, all);
    hurt('quên nối lại lưới đường', (x) => { const a = x.map.walk; x.map.walk = { ...a, arc: a.arc.map((l, i) => (i % 7 ? l : [])) }; }, same); hurt('quên nới danh sách ghế', (x) => { x.seat.pop(); }, all); hurt('mặt bằng mới mà nơi cũ', (x) => { x.places[5].seats = {}; }, all);
    { const a = spots(w), b = spots(w), i = [...b].find(([, p]) => 'xy' in p)?.[0] ?? w.alive[0]; b.set(i, { xy: [0, 0] }); out.caught.push(['một người nhảy chỗ', jumped(a, b).length > 0]); }
    { const x = fresh(), b = x.places.find((p) => p.kind === 'home' && p.occ.length && p.b >= 0)!.b; let threw = false; try { reshape(x, { op: 'raze', building: b }, -1); } catch { threw = true; } out.caught.push(['phá nhà đang có người', threw]); }
    { const x = town(+seed, +people, era), k = L.findIndex((c) => c.k === 'step' && c.step.op === 'build'), c = L[k] as Extract<Cmd, { k: 'step' }>; if (k >= 0) { const M = L.slice(0, k + 1); M[k] = { ...c, step: { ...c.step, floors: (c.step as { floors: number }).floors + 1 } as Step }; const t = c.t + HOUR; out.caught.push(['phát lại sai một việc', D(follow(x, M, 0, t)) !== D(follow(town(+seed, +people, era), L.slice(0, k + 1), 0, t))]); } }
  }
  void lastBad; void living; reply(out);
} else {
  const seeds = flag('seeds', 1), from = flag('from', 1), steps = flag('steps', 200), n = flag('people', 300), only = ['modern', 'medieval', 'future'].filter((e) => process.argv.includes(e)), jobs = (only.length ? only : ['modern', 'medieval', 'future']).flatMap((e) => Array.from({ length: seeds }, (_, i) => [e, String(from + i), String(n), String(steps)])), t0 = performance.now(), R = await pool<Out>(jobs, Math.min(3, Number(process.env.WIDTH) || 3)); let ok = true;
  jobs.forEach(([e, s], i) => {
    const r = R[i], done = Object.values(r.ops).reduce((a, b) => a + b, 0), good = !r.bad.length && done >= steps && r.checks.every((c) => c[1]) && r.caught.every((c) => c[1]); ok &&= good; console.log(`${good ? 'ĐẠT ' : 'HỎNG'} ${e} seed ${s}: ${done} việc và ${r.stages} giai đoạn thi công trong ${r.days} ngày, dân ${r.n[0]} thành ${r.n[1]}, ${r.moved} hộ phải dọn; chờ dọn giữa ${num(mid(r.wait), 1)} lâu nhất ${num(Math.max(0, ...r.wait), 1)} ngày; một việc ${num(mid(r.ms))} ms, lâu nhất ${num(Math.max(...r.ms))} ms`);
    console.log(`     ${Object.entries(r.ops).map(([k, v]) => `${k} ${v}`).join(', ')}`); for (const b of r.bad) console.log(`     LỖI ${b}`); if (r.checks.length) console.log(`     mã băm: ${r.checks.map(([k, v]) => `${k} ${v ? 'khớp' : 'LỆCH'}`).join('; ')}`); if (r.caught.length) console.log(`     cố ý phá: bắt được ${r.caught.filter((c) => c[1]).length}/${r.caught.length}${r.caught.filter((c) => !c[1]).map((c) => `, LỌT ${c[0]}`).join('')}`);
  });
  console.log(`${num((performance.now() - t0) / 1000)} giây`); process.exit(ok ? 0 : 1);
}
