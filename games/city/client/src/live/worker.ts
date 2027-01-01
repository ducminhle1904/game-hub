// Lõi mô phỏng của `sim` chạy ở đây, không bao giờ ở luồng vẽ. Worker chạy trước giờ người xem một quãng ngắn rồi gửi gói; trang đọc gói đúng giờ của nó.
// Không đổi gì trong lõi: chỉ nghe `taps`, đọc trạng thái, và gọi `run`.
import { generate } from '../../../sim/citygen/gen.ts';
import { Feed } from '../../../sim/core/feed.ts';
import { create } from '../../../sim/core/gen.ts';
import { whereIs } from '../../../sim/core/inside.ts';
import { KINDS } from '../../../sim/core/kinds.ts';
import { Narrator } from '../../../sim/core/narrate.ts';
import { plan } from '../../../sim/core/plan.ts';
import { hidden } from '../../../sim/core/board.ts';
import { callName } from '../../../sim/core/home.ts';
import { digest, run } from '../../../sim/core/sim.ts';
import { signOf } from '../../../sim/content/ten-noi.ts';
import NAMES from '../../../sim/content/noi-chon.json' with { type: 'json' };
import { brief, chain } from '../../../sim/core/story.ts';
import { Teller } from '../../../sim/core/tell.ts';
import { createCarry, type Carry } from './carry.ts';
import { createHistory, slots, spanOf, type History } from './history.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS, type Act, type Ev, type Incident, type Person, type World } from '../../../sim/core/types.ts';
import { taps } from '../../../sim/core/world.ts';
import { roleFor, type Era } from '../../../sim/era/era.ts';
import { FUTURE } from '../../../sim/era/future.ts';
import { MEDIEVAL } from '../../../sim/era/medieval.ts';
import { MODERN } from '../../../sim/era/modern.ts';
import { barred as named, grim, lost, plain, quiet } from './shield.ts';
import type { Ask2, Card, EraId, Found, HouseCard, Kin, Life, Help, Ledger, Named, News, Note, Peak, Scene, Sky, Stand2, Strip, Tell2, Who, Why } from './types.ts';

/** không lên bảng, không có dấu: luật của lõi (cả chuỗi nguyên nhân), cộng với mọi chuyện có tên em đã mất */ const barred = (w: World, e: Ev): boolean => hidden(w, e.id) || named(w, e);
const S = 30, STEP = 15, post = (m: Tell2, move: Transferable[] = []) => { (self as unknown as { postMessage(m: Tell2, move: Transferable[]): void }).postMessage(m, move); };
const ERAS: Record<EraId, Era> = { medieval: MEDIEVAL, modern: MODERN, future: FUTURE }; let E: Era = MODERN;
/** sạp thời thuộc địa không có trong bảng mặt tiệm của `world` */ const STALL: Record<string, string> = { 'sạp bánh': 'bakery', 'sạp cá': 'fish', 'sạp nghêu': 'fish', 'sạp vải': 'tailor' }, OLDSIGN = ['market', 'inn', 'tavern', 'workshop', 'stable'];
/** biển của mọi nhà có nơi buôn bán, làm việc. Thời thuộc địa chỉ hàng quán, xưởng và chuồng ngựa treo biển; nhà họp, nhà thờ, nhà bà lang thì không */
function signs(W: World): Named[] { const out = new Map<number, Named>(), old = E.id === 'medieval', mat = NAMES.mat as Record<string, string>; for (const p of W.places) { if (p.b < 0 || p.kind === 'home' || (old && !p.closed && !OLDSIGN.includes(p.kind))) continue; const s = p.closed ? undefined : signOf(W.era, p.kind, p.name); if (s) out.set(p.b, { b: p.b, ...s, shop: old ? (STALL[s.loai] ?? (p.kind === 'market' ? 'grocer' : p.kind === 'workshop' || p.kind === 'stable' ? '' : 'cafe')) : (mat[s.loai] ?? 'grocer') }); else if (p.closed && !out.has(p.b)) out.set(p.b, { b: p.b, loai: '', bien: '', shop: '' }); } return [...out.values()]; }
/** biển đã báo cho trang; gói sau chỉ gửi biển nào đổi */ let hung = new Map<number, string>(); const rehung = (all: boolean): Named[] => { const l = signs(w), k = (n: Named) => `${n.loai}|${n.bien}`, d = all ? l : l.filter((n) => hung.get(n.b) !== k(n)); if (all) hung = new Map(); for (const n of d) hung.set(n.b, k(n)); return d; };
const big = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), /** tên nơi chữa bệnh của thời này */ ward = (): string => E.venues.find((v) => v.tag === 'heal')!.name, /** tên xe phải đúng với xe đang vẽ: thời tương lai lõi gọi là máy cứu thương, rô-bốt dập lửa, xe bay, mà hình còn là xe chạy đường */ SEEN: Partial<Record<Help, string>> = { med: 'xe cứu thương', fire: 'xe cứu hoả' }, unitOf = (h: Help): string => (E.id === 'future' && SEEN[h]) || E.rescue[h].unit, driving = (): string => (E.id === 'future' ? 'lái xe' : E.ride.verb), /** 1700 chưa có xe: cứu hộ chạy bộ, khiêng cáng */ onFoot = (): boolean => E.id === 'medieval';
let /** thành phố đang xem: hiện tại, hoặc một bản dựng lại từ mốc cũ */ w: World, /** hiện tại; đang xem lại thì nó đứng yên */ live: World, past: History, feed: Feed, notes: Note[] = [], fresh: Who[] = [], known = 0, seed = 1, sky: Sky = 'clear', land: ReturnType<typeof generate>; const incs = new Map<number, { say: string; cars: number[]; down: string; open: boolean; size: number; hush: boolean }>();

const roleOf = (p: Person): string => (p.org >= 0 && p.post >= 0 ? w.orgs[p.org].posts[p.post].role : ''), ageOf = (p: Person) => Math.max(0, Math.floor((w.t - p.born) / YEAR)), whoOf = (p: Person): Who => ({ id: p.id, name: p.name, sex: p.sex, age: ageOf(p), role: roleOf(p), place: p.org >= 0 ? w.places[w.orgs[p.org].at].name : '' });
/** câu chung cho ba thời của lõi còn vài chữ chưa có ở năm 1700 */ const period = (s: string) => (E.id === 'medieval' ? s.replace(/bệnh viện/g, ward()).replace(/nghỉ hưu/g, 'thôi làm') : s);
/** năm trong câu đếm từ lúc lập thành phố, đồng hồ thì theo lịch */ const dated = (s: string) => s.replace(/(mùa \S+ năm )(\d{1,3})(?!\d)/gi, (_, a: string, n: string) => a + (E.year + +n - 1));
const tidy = (s: string) => dated(period(s)).replace(/tới ở /g, 'tới ').replace(/^(Mùa \S+ năm \d+[,.] )?(start\. ([^,.]+ sau, )?)?(Mùa \S+ năm \d+, )?/i, '').replace(/^./, (c) => c.toUpperCase());
const SEASON = ['xuân', 'hạ', 'thu', 'đông'], clock = (t: number) => `${Math.floor((t % DAY) / HOUR)}:${String(Math.floor((t % HOUR) / 60)).padStart(2, '0')}`;
/** "20:10", "hôm qua, 17:35", "3 ngày trước", "mùa hạ năm 2" */
const ago = (t: number): string => { const d = Math.floor(w.t / DAY) - Math.floor(t / DAY); return d <= 0 ? clock(t) : d === 1 ? `Hôm qua, ${clock(t)}` : d < 6 ? `${d} ngày trước, ${clock(t)}` : `Mùa ${SEASON[Math.floor(((Math.floor(t / DAY) % YEAR_DAYS) * 4) / YEAR_DAYS)]} năm ${E.year + Math.floor(t / YEAR)}`; };

function newsOf(e: Ev, tell: Narrator): News {
  const inc = [...w.incs.values()].find((i) => i.ev === e.id), pl = e.at >= 0 ? w.places[e.at] : null, spot = inc ?? pl; let x = NaN, y = NaN; if (spot) { x = spot.x; y = spot.y; } else for (const i of e.who) { const s = i >= 0 && w.people[i].died < 0 && w.people[i].left < 0 ? spotOf(w.people[i]) : null; if (s) { [x, y] = s; break; } }
  return { id: e.id, t: e.t, kind: e.k, w: KINDS[e.k].w, v: KINDS[e.k].v, text: tidy(tell.story(e.id, 1).text), who: e.who.filter((i) => i >= 0), at: e.at, x, y, b: pl?.b ?? -1, links: brief(chain(w, e.id)).length, quiet: hushed(e, tell), by: [...e.by] };
}
/** chuyện buồn thì máy quay không tự tới: lõi nói bằng `quiet`; thêm vài loại cho chắc */ const SAD = new Set(['murder', 'die', 'bury', 'left', 'neglect', 'abuse', 'low', 'maimed', 'cripple', 'miscarry']);
const hushed = (e: Ev, tell: Narrator): boolean => SAD.has(e.k) || barred(w, e) || tell.story(e.id, 1).quiet;
const spotOf = (p: Person): [number, number] | null => { if (p.at >= 0) return [w.places[p.at].x, w.places[p.at].y]; const s = p.trip >= 0 || p.unit >= 0 || p.scene >= 0 || p.pos ? whereIs(w, p) : null; return s && 'xy' in s ? [s.xy[0], s.xy[1]] : null; };

/** vụ này đang tới đâu, nói bằng một câu */
function say(i: Incident): string {
  const u = (h: string, s: string) => w.units.some((x) => x.inc === i.id && x.help === h && x.state === s), wait = i.hurt.some((k) => w.people[k].hurt);
  if (!i.open) return 'Đã giải quyết xong'; if (i.found < 0) return 'Chưa ai hay biết'; if (w.t < i.found) return 'Có người đang gọi cứu hộ';
  if (u('fire', 'work')) return 'Đang chữa cháy'; if (u('fire', 'go')) return `${big(unitOf('fire'))} đang tới`; if (u('med', 'work')) return 'Đang cấp cứu tại chỗ'; if (wait && u('med', 'go')) return `${big(unitOf('med'))} đang tới`;
  if (wait) return `Chưa có ${unitOf('med')} nào rảnh`; if (u('med', 'carry')) return `Đang đưa người bị thương tới ${ward()}`; if (u('tow', 'work')) return onFoot() ? 'Đang dắt ngựa bị nạn đi' : 'Đang kéo xe hỏng đi'; const law = big(E.rescue.law.role); if (u('law', 'work')) return `${law} đang làm việc`; if (u('law', 'go')) return `${law} đang tới`; if (u('tow', 'go')) return onFoot() ? `Chờ ${unitOf('tow')} tới dắt ngựa đi` : 'Chờ xe kéo tới dọn đường';
  return i.kind === 'crash' ? 'Đường còn bị chặn' : 'Đang giải quyết';
}
const sceneOf = (i: Incident): Scene => ({ id: i.id, ev: i.ev, kind: i.kind, at: i.at, t: i.t, open: i.open, say: say(i), down: i.hurt.filter((k) => (w.people[k].hurt?.sev ?? 0) > 0.3), by: i.by, x: i.x, y: i.y, lane: i.rl, off: i.ro, size: i.kind === 'fire' ? Math.min(1, Math.max(0, i.size)) : 0, hush: i.ev >= 0 && i.kind !== 'fire' && barred(w, w.log[i.ev]) });
/** sau mỗi quãng ngắn: vụ nào mới, vụ nào đổi, ai mới tới thành phố */
function scan(): void {
  if (w.town.weather !== sky) { sky = w.town.weather; notes.push({ k: 'sky', t: w.t, sky }); }
  for (const i of w.incs.values()) {
    if (i.kind === 'arrest') continue; const s = sceneOf(i), down = s.down.join(), old = incs.get(i.id);
    if (!old && i.cars.length) notes.push({ k: 'wreck', t: i.t, inc: i.id, cars: [...i.cars], lane: i.rl, off: i.ro, x: i.x, y: i.y });
    if (old?.cars.length && !i.cars.length) notes.push({ k: 'clear', t: w.t, inc: i.id, cars: old.cars, unit: w.units.find((u) => u.inc === i.id && u.help === 'tow')?.id ?? -1 });
    if (!old || old.say !== s.say || old.down !== down || old.open !== i.open || old.hush !== s.hush || Math.abs(old.size - s.size) > 0.015 || (old.size > 0) !== (s.size > 0)) notes.push({ k: 'scene', t: old ? w.t : i.t, scene: s }); incs.set(i.id, { say: s.say, cars: [...i.cars], down, open: i.open, size: s.size, hush: s.hush });
  }
  for (const [id, o] of incs) if (!w.incs.has(id)) { if (o.cars.length) notes.push({ k: 'clear', t: w.t, inc: id, cars: o.cars, unit: w.units.find((u) => u.inc === id && u.help === 'tow')?.id ?? -1 }); notes.push({ k: 'scene', t: w.t, scene: { id, ev: -1, kind: '', at: -1, t: w.t, open: false, say: '', down: [], by: -1, x: 0, y: 0, lane: 0, off: 0, size: 0, hush: false } }); incs.delete(id); }
  for (; known < w.people.length; known++) fresh.push(whoOf(w.people[known]));
}
/** nghe lõi: thêm phần gói của `sim` không mang */
function listen(): void {
  feed = new Feed(w); const base = taps.get(w)!; let last = -1;
  taps.set(w, (m) => {
    base(m); if (m.k !== 'ev') touched.set(m.p, m.t); if (m.k === 'go' && m.trip !== last) { last = m.trip; const t = w.trips.get(m.trip)!; if (t.mode === 'unit') { const u = w.units[t.unit]; notes.push({ k: 'unit', t: m.t, trip: t.id, unit: u.id, help: u.help, state: u.state as 'go', inc: u.inc }); } }
    // chữ kể phải viết sau khi việc đã ghi xong mọi vế, nên để cuối quãng mới viết
    if (m.k === 'ev' && KINDS[w.log[m.p].k].w >= 22) late.push(m.p); if (m.k === 'ev' && w.log[m.p].k === 'die' && grim(w, w.log[m.p])) notes.push({ k: 'hush', t: m.t, id: w.log[m.p].who[0] });
  });
}
const late: number[] = [];
/** lõi chạy trước giờ xem, nên ghi lại từng người đang làm gì từ lúc nào: thẻ phải nói đúng cảnh trên màn hình, không nói trước */ const said = new Map<number, [t: number, text: string][]>(), touched = new Map<number, number>(), duty = new Map<number, string>(); let seen = 0;
function jot(): void {
  for (const u of w.units) { const k = `${u.state}${u.trip}`; if (duty.get(u.id) !== k) { duty.set(u.id, k); for (const i of [...u.crew, ...u.load]) touched.set(i, touched.get(i) ?? w.t); } }
  for (const [i, t] of touched) { const L = said.get(i) ?? [], text = doing(w.people[i]); while (L.length > 1 && L[1][0] <= seen) L.shift(); if (L.at(-1)?.[1] !== text) L.push([t, text]); said.set(i, L); } touched.clear();
}
const doingAt = (p: Person, t: number): string => { const L = said.get(p.id); if (!L) return doing(p); let k = 0; while (k + 1 < L.length && L[k + 1][0] <= t) k++; return L[k][1]; };
function tellLate(): void { if (!late.length) return; const n = new Narrator(w); for (const id of late.splice(0)) { const e = w.log[id]; if (e && !barred(w, e)) notes.push({ k: 'news', t: Math.max(e.t, 0), news: newsOf(e, n) }); } }
function open(ms: number): void {
  notes = []; fresh = []; incs.clear(); late.length = 0; said.clear(); duty.clear(); touched.clear(); seen = w.t; sky = w.town.weather; listen(); const tap = taps.get(w)!;
  for (const t of w.trips.values()) if (t.who.length) tap({ k: 'go', t: w.t, p: t.who[0], at: t.to, trip: t.id });
  for (const i of w.alive) { const p = w.people[i]; if (p.trip >= 0 || (p.unit >= 0 && w.units[p.unit].trip >= 0)) continue; if (p.at >= 0) tap({ k: 'in', t: w.t, p: i, at: p.at, trip: -1 }); else { const s = whereIs(w, p); if ('xy' in s) notes.push({ k: 'stand', t: w.t, id: i, x: s.xy[0], y: s.xy[1] }); } tap({ k: 'act', t: w.t, p: i, at: p.at, trip: -1 }); }
  for (const u of w.units) if (u.state === 'work' && u.trip < 0 && !E.rescue[u.help].foot) { const i = w.incs.get(u.inc); if (i) notes.push({ k: 'park', t: w.t, unit: u.id, help: u.help, inc: i.id, lane: i.rl, off: i.ro }); }
  known = w.people.length; scan(); for (const i of w.alive) touched.set(i, w.t); jot(); const tell = new Narrator(w); for (const e of w.log) if (e && e.t > w.t - 14 * HOUR && KINDS[e.k].w >= 22 && !barred(w, e)) notes.push({ k: 'news', t: e.t, news: newsOf(e, tell) });
  const data = feed.take(), on = new Set(w.alive); post({ t: 'open', signs: rehung(true), past: w !== live, present: live.t, gone: w.people.filter((p) => !on.has(p.id)).slice(-900).map(whoOf), era: E.id as EraId, year: E.year, lines: w.map.lines.map((l, i) => ({ path: l.path.map((p) => [p[0], p[1]]), len: l.len, at: l.at, lanes: l.lanes, turns: l.turns, lane: l.lane, on: l.on, go: l.go, stay: l.stay, loop: l.loop, n: l.n, lag: w.map.lag[i], held: w.map.held[i] })), bays: [...w.map.bays.values()].map((b) => ({ id: b.id, x: b.x, y: b.y, yaw: b.yaw, lane: b.rl, off: b.ro })), parked: w.cars.map((c) => { const t = w.trips.get(c.trip); return c.cond > 0 && c.scene < 0 && (!t || t.then === c.id) ? c.bay : -1; }), now: w.t, sky, seed, S, people: w.alive.map((i) => whoOf(w.people[i])), places: w.places.map((p) => ({ id: p.id, b: p.b, name: p.name, kind: p.kind, floor: land.rooms[land.spots[Object.values(p.seats).find((l) => l.length)?.[0] ?? -1]?.room]?.floor ?? 0, x: p.x, y: p.y, lane: p.rl, off: p.ro })), cars: w.cars.length, bases: w.units.map((u) => ({ help: u.help, at: u.base, crew: E.rescue[u.help].crew })), data, notes, hash: digest(w), ms }, [data.buffer]); notes = [];
}
/** chạy một mạch không gửi gì, rồi chụp lại toàn thành phố */
function jump(to: number): void { taps.delete(w); const t0 = performance.now(), a = w.t; for (let t = a; t < to; ) { t = Math.min(to, t + DAY); run(w, t); post({ t: 'load', done: (t - a) / (to - a) }); } open(performance.now() - t0); }

// ── dòng thời gian ──
/** đổi sang việc khác thì việc đang làm dở tự dừng */ let turn = 0, skimming = false; const tick = () => new Promise<void>((f) => { setTimeout(f, 0); });
/** tính trên một thành phố khác, ví dụ hỏi sổ của hiện tại khi đang xem lại */ function within<T>(W: World, f: () => T): T { const was = w; w = W; try { return f(); } finally { w = was; } }
/** dựng lại quá khứ từng chút một, xen giữa các gói; lúc đang bay giữa các mốc thì nhường */
async function dig(): Promise<void> { for (const h = past; h === past; ) { if (!skimming) { if (!(await h.dig(live.t, 24))) await new Promise((f) => { setTimeout(f, 2000); }); } await new Promise((f) => { setTimeout(f, 12); }); } }
/** chuyện cỡ cả thành phố: chỉ những loại này được đứng trên nóc */ const CITY = new Set(['outbreak', 'boom', 'slump', 'mayor', 'unit', 'strike', 'won', 'broken']), told = new Map<number, Peak>();
function peakOf(e: Ev): Peak | null { if (!CITY.has(e.k) || barred(w, e)) return null; let p = told.get(e.id); if (!p) { const tell = new Narrator(w); if (hushed(e, tell)) return null; const n = newsOf(e, tell); told.set(e.id, (p = { ev: e.id, t: e.t, kind: e.k, text: n.text, x: n.x, y: n.y })); } return p; }
function strip(): Strip {
  const unit = spanOf(w.t), list = slots(w.t).map((t) => { const m = past.at(t); return { t, pop: m?.pop ?? w.alive.length, ready: !!m } }), best = new Map<number, Peak>(), put = (p: Peak) => { const k = Math.floor((p.t - list[0].t) / unit), o = best.get(k); if (!o || (KINDS[p.kind]?.w ?? 90) >= (KINDS[o.kind]?.w ?? 90)) best.set(k, p); };
  for (const e of w.log) { const p = e && peakOf(e); if (p) put(p); } let base = list[0].pop; for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i], p = { ev: -1, t: b.t, x: NaN, y: NaN }; if (!a.ready || !b.ready) continue; if (b.pop >= base * 2) { base = b.pop; put({ ...p, kind: 'pop-up', text: `Dân đã đông gấp đôi, ${b.pop} người.` }); } else if (b.pop < a.pop * 0.95) put({ ...p, kind: 'pop-down', text: `Mất ${a.pop - b.pop} người trong một quãng ngắn.` }); }
  return { unit, now: w.t, list, peaks: [...best.values()].sort((a, b) => (KINDS[b.kind]?.w ?? 90) - (KINDS[a.kind]?.w ?? 90)).slice(0, Math.max(3, Math.min(20, Math.ceil(list.length / 3)))).sort((a, b) => a.t - b.t) };
}
/** mở lại đúng một lúc đã qua. Hiện tại không bị đụng tới: bản này là một thế giới khác */
async function seek(to: number): Promise<void> {
  const mine = ++turn; skimming = false; const a = performance.now(), r = await past.wake(to); if (mine !== turn) return; const from = r.t;
  while (r.t < to) { for (const t0 = performance.now(); r.t < to && performance.now() - t0 < 40; ) run(r, Math.min(to, r.t + 900)); post({ t: 'load', done: (r.t - from) / (to - from) }); await tick(); if (mine !== turn) return; }
  w = r; open(performance.now() - a);
}
/** lướt tới: chạy hết sức máy, trần một năm mỗi giây. Gặp mốc lớn thì đứng lại hai giây cho kịp đọc */
function skim(): void {
  const mine = ++turn, YEAR_CAP = YEAR / 1000; w = live; taps.delete(w); skimming = true; let seenLog = w.log.length, was = performance.now(), hold = 0;
  const go = () => {
    if (mine !== turn) return; if (!skimming) { open(0); return; } const a = performance.now(); let peak: Peak | null = null;
    if (a >= hold) { const end = w.t + Math.max(900, Math.min(250, a - was) * YEAR_CAP); while (w.t < end && performance.now() - a < 60 && !peak) { const cut = past.next(w.t); run(w, Math.min(end, cut, w.t + 1800)); if (w.t === cut) { past.keep(w); past.thin(w.t); } for (; seenLog < w.log.length; seenLog++) { const e = w.log[seenLog], p = e && peakOf(e); if (p) peak = p; } } if (peak) hold = performance.now() + 2000; }
    was = a; post({ t: 'skim', now: w.t, pop: w.alive.length, peak }); setTimeout(go, 0);
  }; go();
}

// ── hỏi đáp ──
let bag: { w: World; c: Carry } | null = null; /** lời hai vế cho máy quay tự đi */ const carry = (): Carry => { if (bag?.w !== w) { let tell: Narrator | null = null, n = -1; bag = { w, c: createCarry(w, (e) => { if (!tell || n !== w.log.length) { tell = new Narrator(w); n = w.log.length; } return hushed(e, tell); }, doingAt) }; } return bag.c; };
const NOW: Record<Act, string> = { home: 'Đang ở nhà', sleep: 'Đang ngủ', eat: 'Đang ăn', work: 'Đang làm việc', study: 'Đang học', drink: 'Đang uống rượu', shop: 'Đang mua đồ', stroll: 'Đang dạo chơi', pray: 'Đang dự lễ', visit: 'Đang thăm bạn', date: 'Đang hẹn hò', mourn: 'Đang dự đám tang', patient: 'Đang nằm viện', jail: 'Đang bị giam', strike: 'Đang bãi công', feast: 'Đang dự hội', wait: 'Đang chờ', stay: 'Đang ở cùng người nhà', duty: 'Đang trực', leave: 'Đang rời thành phố', save: 'Đang lao vào cứu người' };
const GOAL: Partial<Record<Act, string>> = { home: 'về nhà', sleep: 'về nhà ngủ', work: 'đi làm', study: 'đi học', eat: 'đi ăn', drink: 'đi uống rượu', shop: 'đi mua đồ', stroll: 'đi dạo', pray: 'đi lễ', visit: 'tới thăm bạn', date: 'tới chỗ hẹn', mourn: 'đi đám tang', feast: 'đi hội', leave: 'rời thành phố', duty: 'tới ca trực', save: 'chạy đi cứu người' };
function doing(p: Person): string {
  if (p.died >= 0) return 'Đã qua đời'; if (p.left >= 0) return 'Đã rời thành phố'; const u = p.unit >= 0 ? w.units[p.unit] : null, at = p.at >= 0 ? w.places[p.at] : null, own = at && w.hhs[p.hh].home === p.at;
  if (u) { const load = u.load.includes(p.id), name = unitOf(u.help), law = E.venues.find((v) => v.tag === 'law')!.name; if (load) return u.help === 'law' ? `Đang bị giải về ${law}` : onFoot() ? `Đang được khiêng tới ${ward()}` : `Đang trên ${name} tới ${ward()}`; return u.state === 'go' ? (onFoot() ? 'Đang chạy tới hiện trường' : `Đang trên ${name} tới hiện trường`) : u.state === 'work' ? 'Đang làm việc ở hiện trường' : u.state === 'carry' ? (u.help === 'law' ? `Đang giải người về ${law}` : `Đang đưa người tới ${ward()}`) : onFoot() ? 'Đang quay về chỗ trực' : `Đang trên ${name} về trạm`; }
  if (p.trip >= 0) { const t = w.trips.get(p.trip); if (t) { const goal = GOAL[t.act] ?? 'đi', to = t.to >= 0 && t.act !== 'home' && t.act !== 'sleep' && t.act !== 'leave' ? `, tới ${w.places[t.to].name}` : ''; return `${t.mode === 'ride' ? (t.drive === p.id ? `Đang ${driving()}` : onFoot() ? 'Đang ngồi ngựa' : 'Đang ngồi xe') : t.mode === 'bus' ? 'Đang đi xe buýt' : 'Đang đi bộ'} ${goal}${to}`; } }
  if (p.hurt && p.act !== 'patient') return 'Đang bị thương, chờ cứu'; if (p.scene >= 0) return 'Đang ở hiện trường'; if (p.act === 'wait' && p.mate >= 0) return `Đang đợi ${callName(w.people[p.mate])}${at ? ` ở ${at.name}` : ''}`; const base = onFoot() && p.act === 'patient' ? 'Đang nằm chữa bệnh' : NOW[p.act]; return own || !at || p.act === 'home' ? base : `${base} ở ${at.name}`;
}
const jobText = (p: Person) => { const r = roleFor(E, roleOf(p), p.sex), a = ageOf(p); return r ? `${r.charAt(0).toUpperCase()}${r.slice(1)} ở ${w.places[w.orgs[p.org].at].name}` : p.retired ? (onFoot() ? 'Đã nghỉ làm' : 'Đã nghỉ hưu') : a < 6 ? 'Còn nhỏ' : a < 18 ? (onFoot() ? 'Chưa tới tuổi đi làm' : 'Học sinh') : 'Chưa có việc'; };
const moodOf = (p: Person): string => { if (p.died >= 0 || p.left >= 0) return ''; if (p.hurt) return 'Đang bị thương'; if (p.sick?.on) return 'Đang ốm'; if (p.drunk > 0.35 && w.t - p.td < 4 * HOUR) return 'Đang say'; if (p.stress > 65) return 'Kiệt sức vì lo nghĩ'; if (p.stress > 40) return 'Đang căng thẳng'; if (p.need.rest < 22) return 'Mệt, thiếu ngủ'; if (p.need.food < 22) return 'Đang đói'; if (p.need.company < 20) return 'Thấy cô đơn'; if (p.need.fun < 18) return 'Đang chán'; return p.stress < 6 && p.need.company > 60 && p.need.fun > 55 ? 'Đang vui' : ''; };
const card = (p: Person, t: number): Card => ({ mood: moodOf(p), id: p.id, name: p.name, age: ageOf(p), sex: p.sex, job: jobText(p), doing: doingAt(p, t), b: p.at >= 0 ? w.places[p.at].b : -1, from: w.hhs[p.hh]?.home ?? -1 });
/** `ids`: những người trang đang vẽ trong nhà đó */ function house(b: number, ids: number[], t: number): HouseCard { const names = [...new Set(w.places.filter((p) => p.b === b).map((p) => p.name))]; return { b, names: names.map((n) => n.charAt(0).toUpperCase() + n.slice(1)), who: ids.map((i) => w.people[i]).map((p) => ({ id: p.id, name: p.name, age: ageOf(p), sex: p.sex, doing: names.reduce((s, n) => s.replace(` ở ${n}`, ''), doingAt(p, t)) })) }; }
// ── hồ sơ ──
const alive = (p: Person) => p.died < 0 && p.left < 0, short = (i: number) => w.people[i].name, calls = (l: number[]) => l.map(short).join(', ').replace(/, ([^,]+)$/, ' và $1');
/** ba đời quanh một người: lấy ba đời liền nhau có chứa người đó và đông người nhất */
function kinOf(p: Person): Kin[][] {
  const P = w.people, seen = new Set<number>(), kin = (i: number, rel: string): Kin[] => { if (i < 0 || seen.has(i)) return []; seen.add(i); const q = P[i]; return [{ id: i, name: q.name, rel, sex: q.sex, age: q.died >= 0 ? Math.max(0, Math.floor((q.died - q.born) / YEAR)) : ageOf(q), gone: q.died >= 0 ? 'mất' : q.left >= 0 ? 'đi xa' : '' }]; }, sx = (i: number, m: string, f: string) => (i >= 0 && P[i].sex ? f : m), up = [p.dad, p.mom].filter((i) => i >= 0);
  const me = kin(p.id, ''), mate = p.spouse >= 0 ? kin(p.spouse, sx(p.spouse, 'chồng', 'vợ')) : p.lover >= 0 ? kin(p.lover, 'người yêu') : [], old = up.flatMap((i) => [P[i].dad, P[i].mom].flatMap((g) => kin(g, sx(g, 'ông', 'bà')))), par = [...kin(p.dad, 'cha'), ...kin(p.mom, 'mẹ')], law = p.spouse >= 0 ? [...kin(P[p.spouse].dad, sx(p.spouse, 'cha chồng', 'cha vợ')), ...kin(P[p.spouse].mom, sx(p.spouse, 'mẹ chồng', 'mẹ vợ'))] : [];
  const sib = [...new Set(up.flatMap((i) => P[i].kids))].filter((i) => i !== p.id).sort((a, b) => P[a].born - P[b].born).flatMap((i) => kin(i, P[i].born < p.born ? sx(i, 'anh', 'chị') : sx(i, 'em trai', 'em gái'))), kids = [...new Set([...p.kids, ...(p.spouse >= 0 ? P[p.spouse].kids : [])])].sort((a, b) => P[a].born - P[b].born).flatMap((i) => kin(i, p.kids.includes(i) ? sx(i, 'con trai', 'con gái') : 'con riêng')), grand = p.kids.flatMap((i) => P[i].kids).flatMap((i) => kin(i, 'cháu'));
  const all = [old, [...par, ...law], [...me, ...mate, ...sib], kids, grand]; let best = 1, n = -1; for (const k of [1, 2, 0]) { const c = all.slice(k, k + 3).filter((g) => g.length).length * 100 + all.slice(k, k + 3).flat().length; if (c > n) { n = c; best = k; } } return all.slice(best, best + 3).filter((g) => g.length).map((g) => g.slice(0, 8));
}
function life(p: Person, t: number): Life {
  const a = ageOf(p), h = w.hhs[p.hh], kid = a < 16, F: Life['facts'] = [], on = alive(p), add = (icon: Life['facts'][number]['icon'], text: string) => { F.push({ icon, text }); }, rel = [...p.rel].filter(([i]) => alive(w.people[i]) && i !== p.spouse && i !== p.lover && !p.kids.includes(i) && i !== p.mom && i !== p.dad), near = (k: 'friend' | 'foe') => rel.filter(([, r]) => r.kind === k).sort((x, y) => Math.abs(y[1].aff) - Math.abs(x[1].aff)).slice(0, 2).map(([i]) => i);
  if (on && h?.home >= 0) { const o = h.who.filter((i) => i !== p.id && alive(w.people[i])).length, n = w.places[h.home].name; add('house', `${n.charAt(0).toUpperCase()}${n.slice(1)}${o ? `, ở cùng ${o} người nhà` : ', ở một mình'}`); }
  if (on && !kid) {
    if (h && h.brokeEv >= 0) add('coins', h.debtDays > 2 ? `Nhà đang nợ, đã ${Math.round(h.debtDays)} ngày` : 'Nhà đang túng tiền'); else if (h && h.money > 4000) add('coins', 'Nhà dư dả'); if (p.addict >= 0.5) add('wine', 'Nghiện rượu'); if (p.rap) add('lock-key', `Từng có ${p.rap} tiền án`); if (p.preg) add('baby', 'Đang mang thai');
    const T: [keyof Person['tr'], string, string][] = [['temper', 'nóng tính', 'điềm tĩnh'], ['social', 'thích chỗ đông', 'ưa một mình'], ['duty', 'chu đáo', 'hay quên việc'], ['brave', 'gan dạ', 'nhút nhát'], ['kind', 'tốt bụng', 'lạnh lùng'], ['honest', 'thật thà', 'hay gian'], ['ambition', 'nhiều hoài bão', 'an phận']], top = T.map(([k, hi, lo]) => ({ d: Math.abs(p.tr[k] - 0.5), s: p.tr[k] > 0.5 ? hi : lo })).sort((x, y) => y.d - x.d).filter((x) => x.d > 0.14).slice(0, 2).map((x) => x.s).join(', '); if (top) add('person', top.charAt(0).toUpperCase() + top.slice(1));
  }
  if (on) { const f = near('friend'), e = kid ? [] : near('foe'); if (f.length) add('handshake', `Thân với ${calls(f)}`); if (e.length) add('hand-fist', `Có thù với ${calls(e)}`); }
  const n = new Narrator(w), once = new Set<string>(), L: Life['story'] = []; // chuyện nặng nhất trong đời, mỗi kiểu với mỗi người chỉ kể một lần; rồi xếp mới trước cũ sau
  const big = w.log.filter((e) => e && e.t <= w.t && e.who.includes(p.id) && KINDS[e.k].w >= 10 && !barred(w, e)).sort((x, y) => KINDS[y.k].w - KINDS[x.k].w || y.t - x.t); for (const e of big) { const k = `${e.k} ${[...e.who].sort((x, y) => x - y).join()}`; if (once.has(k) || (['ill', 'left', 'quarrel'].includes(e.k) && once.has(e.k))) continue; once.add(k).add(e.k); L.push({ id: e.id, when: ago(e.t), kind: e.k, text: tidy(n.story(e.id, 1).text) }); if (L.length >= 8) break; }
  const at = new Map(L.map((x) => [x.id, w.log[x.id].t])); L.sort((x, y) => at.get(y.id)! - at.get(x.id)!);
  return { ...card(p, t), gone: p.died >= 0 ? `Đã mất, thọ ${Math.max(0, Math.floor((p.died - p.born) / YEAR))} tuổi` : p.left >= 0 ? 'Đã rời thành phố' : '', facts: F, kin: kinOf(p), story: L };
}
/** bỏ dấu để gõ "hanh" cũng ra "Hạnh" */ const bare = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
function search(text: string): Found {
  const q = bare(text.trim()); if (!q) return { people: [], places: [] }; const score = (n: string): number => { const b = bare(n); return b === q || b.startsWith(`${q} `) ? 0 : b.startsWith(q) ? 1 : b.includes(` ${q}`) ? 3 : b.includes(q) ? 4 : 9; };
  const people = w.alive.map((i) => w.people[i]).map((p) => ({ p, s: score(p.name) })).filter((x) => x.s < 9).sort((a, b) => a.s - b.s || b.p.jobEv - a.p.jobEv || a.p.id - b.p.id).slice(0, 12).map(({ p }) => ({ id: p.id, name: p.name, age: ageOf(p), sex: p.sex, job: jobText(p) })), once = new Set<number>();
  return { people, places: w.places.filter((p) => !p.closed && score(p.name) < 9 && (p.kind !== 'home' || /\d/.test(q))).sort((a, b) => score(a.name) - score(b.name)).filter((p) => !once.has(p.b) && once.add(p.b)).slice(0, 5).map((p) => ({ at: p.id, b: p.b, name: p.name.charAt(0).toUpperCase() + p.name.slice(1) })) };
}
function why(id: number): Why {
  const e = w.log[id], n = new Narrator(w), T = new Teller(w), c = quiet(w, brief(chain(w, id))).slice(-12), nw = newsOf(e, n), last = n.story(id, 6), line = new Map<number, string>(); let prev: Ev | undefined; for (const x of c) { line.set(x.id, T.line(x, prev)); prev = x; }
  const dark = c.some((x) => grim(w, x)), main = new Set(chain(w, id).map((x) => x.id)), up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return { id, title: nw.text, story: dark ? nw.text : tidy(last.text), x: nw.x, y: nw.y, b: nw.b, steps: c.map((x) => (grim(w, x) ? { id: x.id, t: x.t, when: ago(x.t), kind: 'bury', text: plain(w, x), who: [], side: [] } : { id: x.id, t: x.t, when: ago(x.t), kind: x.k, text: up(tidy(line.get(x.id)!)), who: x.who.filter((i) => i >= 0 && !lost(w, i)).slice(0, 3).map((i) => ({ id: i, name: w.people[i].name, sex: w.people[i].sex, age: ageOf(w.people[i]) })), side: x.by.slice(1).filter((b) => !main.has(b) && w.log[b] && !barred(w, w.log[b])).slice(0, 1).map((b) => up(tidy(new Teller(w).line(w.log[b])))) })).reverse() };
}
onmessage = (m: MessageEvent<Ask2>) => {
  const q = m.data, reply = (n: number, v: unknown) => { post({ t: 'reply', n, v }); };
  if (q.t === 'open') { seed = q.seed; E = ERAS[q.era]; land = generate(q.era, seed, q.people); const P = plan(land), born = (p: typeof P) => create({ seed, people: q.people, era: E, plan: p, S }); live = w = born(P); past = createHistory(P, () => born(plan(land))); jump(Math.max(q.from, w.t)); setTimeout(() => { void dig(); }, 4000); }
  else if (!w) return;
  else if (q.t === 'skip') jump(Math.max(q.to, w.t));
  else if (q.t === 'until') { if (q.to <= w.t) return; seen = q.seen; const t0 = performance.now(); while (w.t < q.to) { const cut = w === live ? past.next(w.t) : live.t; /* xem lại mà chạy tới đúng hiện tại thì bản này thành hiện tại: lõi tất định nên hai bản là một */ run(w, Math.min(q.to, w.t + STEP, cut)); if (w === live && w.t === cut) { past.keep(w); past.thin(w.t); } else if (w !== live && w.t >= live.t) live = w; scan(); jot(); } tellLate(); const data = feed.take(), news = rehung(false); post({ t: 'pack', ...(news.length ? { signs: news } : {}), to: w.t, data, notes, fresh, ms: performance.now() - t0 }, [data.buffer]); notes = []; fresh = []; }
  else if (q.t === 'seek') { if (q.to < live.t) void seek(q.to); else { turn++; skimming = false; w = live; open(0); } } else if (q.t === 'now') { turn++; skimming = false; w = live; open(0); } else if (q.t === 'skim') { if (q.on) skim(); else skimming = false; }
  else if (q.t === 'strip') reply(q.n, within(live, strip)); else if (q.t === 'digest') reply(q.n, { now: digest(live), at: live.t, seen: digest(w), t: w.t, marks: past.size, bytes: past.bytes });
  else if (q.t === 'who') reply(q.n, card(w.people[q.id], q.at));
  else if (q.t === 'loads') reply(q.n, carry().loads(q.at, q.told)); else if (q.t === 'lines') reply(q.n, carry().lines({ ...q.seen, doing: doingAt(w.people[q.seen.id], q.at) }, q.at));
  else if (q.t === 'house') reply(q.n, house(q.b, q.ids, q.at));
  else if (q.t === 'life') reply(q.n, life(w.people[q.id], q.at));
  else if (q.t === 'search') reply(q.n, search(q.text));
  else if (q.t === 'why') reply(q.n, w.log[q.ev] ? why(q.ev) : within(live, () => why(q.ev)));
  else if (q.t === 'probe') reply(q.n, { t: w.t, at: q.ids.map((i): Stand2 | null => { const p = w.people[i]; if (p.died >= 0 || p.left >= 0) return null; const s = whereIs(w, p); return 'xy' in s ? { x: s.xy[0], y: s.xy[1] } : s; }), ride: q.ids.map((i) => { const p = w.people[i], t = w.trips.get(p.trip >= 0 ? p.trip : p.unit >= 0 ? w.units[p.unit].trip : -1); return t && t.route.net ? 1 : 0; }), place: q.ids.map((i) => w.people[i].at) });
  else if (q.t === 'ledger') reply(q.n, { ev: w.log.filter(Boolean).map((e) => ({ id: e.id, t: e.t, k: e.k, who: [...e.who], by: [...e.by] })), born: w.people.map((p) => p.born), died: w.people.map((p) => p.died), name: w.people.map((p) => p.name) } satisfies Ledger);
  else if (q.t === 'find') reply(q.n, w.log.find((e) => e && e.t > q.after && e.k === q.kind && (!q.tag || e.why.some((x) => x[0] === q.tag)))?.t ?? -1);
};
