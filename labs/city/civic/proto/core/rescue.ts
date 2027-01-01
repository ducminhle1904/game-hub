// Cứu hộ: sự cố có vị trí thật, phải có người thấy, phải báo được, phải còn đội rảnh, và đội phải đi hết quãng đường.
// Không có kết cục định trước: cùng một vụ, đội tới sau 4 phút hay 25 phút ra hai kết quả khác nhau.
import type { Tag } from '../era/era.ts';
import type { Help, Incident, Injury, Person, Place, Unit, World } from './types.ts';
import { DAY, HOUR, MIN } from './types.ts';
import { curve } from './rand.ts';
import { along, haul, metres, reroute, route } from './city.ts';
import { crewRole } from '../civ/era.ts';
import { lv } from '../civ/state.ts';
import { actEnd, depart, summon } from './life.ts';
import { admit, die, layDown } from './health.ts';
import { jail, openCase } from './crime.ts';
import { rescueTrapped } from './fire.ts';
import { age, at, drunk, emit, enterPlace, eraOf, hhOf, J, later, leavePlace, living, R, roll, settle, tagged, trace, usable, venue } from './world.ts';

/** không ai cứu thì cầm cự được bao lâu (phút) theo mức nặng */
const HOLD: [number, number][] = [[0.44, 1e6], [0.45, 420], [0.6, 130], [0.75, 42], [0.9, 15], [1, 4]];
/** nhẹ hơn mức này chỉ là trầy xước: không thành thương tích, không ai phải tới */
export const SCRATCH = 0.15;
export const wound = (w: World, p: Person, sev: number, ev: number, kind: Injury['kind'] = 'hurt'): void => {
  if (!living(p) || sev < SCRATCH) return;
  if (p.act === 'patient') { p.health = Math.max(5, p.health - 30 * sev); return; } // đã nằm viện: yếu thêm chứ không thành ca mới
  settle(w, p); p.tok++;
  if (p.hurt) { p.hurt.sev = Math.min(1, Math.max(p.hurt.sev, sev) + 0.1); return; }
  const hold = curve(HOLD, sev) * (kind === 'stroke' ? 1.6 : 1), die = hold > 5000 ? -1 : w.t + Math.round(hold * MIN * (0.7 + 0.6 * roll(w, p.id, R.hurt, 3)));
  p.hurt = { sev, t: w.t, ev, die, kind, why: [] }; p.act = 'wait'; p.stress = Math.min(100, p.stress + sev * 40);
  if (die >= 0) at(w, die, J.bleed, p.id, ev);
};
export const bleed = (w: World, p: Person, ev: number): void => {
  const h = p.hurt;
  if (!living(p) || !h || h.ev !== ev || h.die !== w.t || p.act === 'patient') return;
  const inc = [...w.incs.values()].find((x) => x.hurt.includes(p.id)), wait = Math.round((w.t - h.t) / MIN);
  die(w, p, [[inc && inc.firstMed < 0 ? 'nohelp' : 'worse', 1 + wait / 15, inc?.lateEv ?? -1]], ev, 'late');
  if (inc) settleScene(w, inc);
};

export const help = (w: World, kind: Incident['kind'], ev: number, place: number, vict: { p: Person; sev: number }[], by = -1, hk: Injury['kind'] = 'hurt', spot?: { edge: number; off: number }, more: Partial<Record<Help, number>> = {}): Incident => {
  const pl = place >= 0 ? w.places[place] : null, id = w.nInc++;
  const inc: Incident = { id, kind, ev, at: place, edge: pl ? pl.edge : spot!.edge, off: pl ? pl.off : spot!.off, t: w.t, found: -1, callEv: -1, hurt: [], by, seen: [], cars: [], want: { ...more }, sent: {}, firstMed: -1, blocked: false, size: 0, open: true, lateEv: -1, file: -1, tries: 0, lawDone: false, paged: [] };
  w.incs.set(id, inc);
  for (const v of vict) if (v.sev >= SCRATCH) { wound(w, v.p, v.sev, ev, hk); if (v.p.hurt) inc.hurt.push(v.p.id); }
  addMed(w, inc);
  later(w, 20 + 40 * roll(w, id, R.call), J.found, id);
  return inc;
};
const addMed = (w: World, inc: Incident): void => { const n = inc.hurt.filter((i) => w.people[i].hurt).length; if (n) inc.want.med = Math.max(inc.want.med ?? 0, Math.ceil(n / eraOf(w).rescue.med.seats)); };

/** ai đang thấy chỗ này: người thức trong nhà ven đoạn đường, hay người đang đi ngang */
const looker = (w: World, inc: Incident): Person | null => {
  const ok = (p: Person) => living(p) && p.act !== 'sleep' && p.act !== 'patient' && age(w, p) > 7 && (!p.hurt || p.hurt.sev < 0.45);
  if (inc.at >= 0) { for (const i of w.places[inc.at].occ) if (ok(w.people[i])) return w.people[i]; if (inc.kind !== 'fire') return null; }
  for (const p of w.alive) if (w.people[p].scene === inc.id && ok(w.people[p])) return w.people[p];
  for (const i of w.map.onEdge[inc.edge]) { const pl = w.places[i]; if (Math.abs(pl.off - inc.off) < 60) for (const j of pl.occ) { const q = w.people[j], deaf = q.act === 'sleep' && inc.kind === 'crash' && age(w, q) > 12 && !q.hurt; if ((ok(q) || deaf) && roll(w, j, R.call, inc.id) < (deaf ? 0.3 : 0.5)) return q; } } // tiếng va chạm có thể đánh thức nhà bên đường
  for (const tr of w.trips.values()) { if (tr.t0 > w.t || !tr.who.length) continue; const s = along(w.map, tr.route, tr.v * (w.t - tr.t0)); if (s.edge === inc.edge && ok(w.people[tr.who[0]])) return w.people[tr.who[0]]; }
  return null;
};
/** đường vắng, nhà hai bên đã phá: quá 5 giờ không về thì người nhà đi tìm, không có người nhà thì đội tuần đi ngang */
const seeker = (w: World, inc: Incident): Person | null => {
  if (w.t - inc.t < 5 * HOUR) return null;
  const ok = (i: number) => { const p = w.people[i]; return living(p) && p.at >= 0 && !p.hurt && p.act !== 'patient' && p.act !== 'jail' && age(w, p) > 14; };
  for (const v of w.log[inc.ev].who) for (const i of hhOf(w, w.people[v])?.who ?? []) if (i !== v && ok(i)) return w.people[i];
  for (const o of w.orgs) if (!o.dead && venue(w, o.kind).tag === eraOf(w).rescue.law.tag) for (const x of o.posts) if (x.who >= 0 && ok(x.who)) return w.people[x.who];
  return null;
};
/** cứ vài phút xem lại: đã ai thấy chưa, còn thiếu đội nào */
export const look = (w: World, inc: Incident): void => {
  if (!inc.open) return;
  if (inc.found < 0) {
    const q = looker(w, inc) ?? seeker(w, inc);
    if (!q) { later(w, 4 * MIN, J.found, inc.id); return; }
    const e = eraOf(w), near = Math.min(...tagged(w, e.rescue.med.tag).map((x) => metres(w.map, { edge: inc.edge, off: inc.off } as Place, w.places[x])));
    const lag = e.call === 'phone' ? 40 + 80 * roll(w, q.id, R.call, 1) : 60 + near / 2.8;
    inc.found = w.t + Math.round(lag);
    const wait = (inc.found - inc.t) / MIN;
    if (inc.kind !== 'arrest') inc.callEv = emit(w, 'call', [q.id, inc.hurt[0] ?? inc.by].filter((x) => x >= 0), inc.at, [], [inc.ev], wait, inc.kind, w.t);
    if (wait > 12) { inc.lateEv = inc.callEv; }
    later(w, lag, J.found, inc.id); return;
  }
  dispatch(w, inc);
  if (w.t - inc.t > 45 * MIN && !inc.sent.law) letGo(w, inc);
  // xưởng xe không còn ai trực: tám giờ không thấy xe kéo thì hàng xóm đẩy xe vào lề, chủ tự kéo về xưởng
  if (inc.cars.length && !inc.sent.tow && !inc.hurt.length && w.t - inc.t > 8 * HOUR) towAway(w, inc);
  settleScene(w, inc);
  if (inc.open) later(w, 3 * MIN, J.found, inc.id);
};

const crewAt = (w: World, u: Unit): Person[] => { const base = w.places[u.base], r = eraOf(w).rescue[u.help]; return base.occ.map((i) => w.people[i]).filter((p) => (p.act === 'work' || p.act === 'duty') && p.org === base.org && !p.hurt && w.orgs[p.org].posts[p.post].role === crewRole(w, base.kind, u.help)).slice(0, r.crew); };
const dispatch = (w: World, inc: Incident): void => {
  for (const h of ['fire', 'med', 'law', 'tow'] as const) {
    while ((inc.sent[h] ?? 0) < (inc.want[h] ?? 0)) {
      let best: Unit | null = null, d = Infinity, crew: Person[] = [];
      for (const u of w.units) if (u.help === h && u.state === 'idle' && usable(w, w.places[u.base])) { const c = crewAt(w, u); if (!c.length) continue; const m = metres(w.map, w.places[u.base], { edge: inc.edge, off: inc.off } as Place); if (m < d) { d = m; best = u; crew = c; } }
      if (best) { send(w, best, inc, crew); continue; }
      if (!inc.paged.includes(h)) page(w, inc, h);
      if ((h === 'med' || h === 'fire') && inc.lateEv < 0) { // hết đội: vì đội đang lo vụ khác, hay vì thiếu người trực
        const busy = w.units.find((u) => u.help === h && u.state !== 'idle' && u.inc >= 0 && u.inc !== inc.id && w.incs.has(u.inc)), r = eraOf(w).rescue[h], o = w.orgs.find((x) => !x.dead && venue(w, x.kind).tag === r.tag), gap = o?.posts.find((x) => x.role === crewRole(w, o!.kind, h) && x.who < 0);
        const cause = busy ? w.incs.get(busy.inc)!.ev : o && o.strike >= 0 ? o.strikeEv : gap?.ev ?? -1;
        if (busy || cause >= 0) { inc.lateEv = emit(w, 'nounit', inc.hurt.slice(0, 1), inc.at, [[busy ? 'busy' : 'nocrew', 3, cause]], [inc.ev], (w.t - inc.t) / MIN, h); }
      }
      break;
    }
  }
};
/** trạm không có ai trực: gọi người đang nghỉ. Họ phải tự đi từ chỗ đang ở tới trạm, nên đội xuất phát muộn hơn hẳn */
const page = (w: World, inc: Incident, h: Help): void => {
  const u = w.units.find((x) => x.help === h && x.state === 'idle' && usable(w, w.places[x.base])), o = u && w.orgs[w.places[u.base].org];
  if (!u || !o || o.strike >= 0) return;
  let need = eraOf(w).rescue[h].crew - crewAt(w, u).length;
  const off = o.posts.filter((x) => x.role === crewRole(w, o.kind, h) && x.who >= 0).map((x) => w.people[x.who]).filter((p) => p.at >= 0 && p.at !== u.base && drunk(p, w.t) < 0.3 && !p.sick).sort((a, b) => metres(w.map, w.places[a.at], w.places[u.base]) - metres(w.map, w.places[b.at], w.places[u.base]));
  for (const p of off) if (need > 0 && summon(w, p, u.base, 'duty', inc.ev)) { need--; if (!inc.paged.includes(h)) inc.paged.push(h); } // không gọi được ai thì lượt xem sau gọi lại
};
const send = (w: World, u: Unit, inc: Incident, crew: Person[]): void => {
  inc.sent[u.help] = (inc.sent[u.help] ?? 0) + 1;
  u.inc = inc.id; u.crew = crew.map((p) => p.id); u.state = 'go';
  for (const p of crew) { settle(w, p); leavePlace(w, p); p.unit = u.id; p.tok++; }
  drive(w, u, w.places[u.base], inc, eraOf(w).rescue[u.help].ready * (0.7 + 0.6 * roll(w, u.id, R.team)));
};
type Spot = { edge: number; off: number };
const drive = (w: World, u: Unit, from: Spot, to: Spot, wait = 0): void => {
  const rt = route(w.map, from.edge, from.off, to.edge, to.off), top = eraOf(w).rescue[u.help].v, id = w.nTrip++, t0 = w.t + Math.round(wait), t1 = t0 + Math.max(5, Math.round(haul(w.map, rt, top, lv(w, 'roadcap') * lv(w, 'shifts'), t0, false, 0.4))), v = Math.max(0.05, rt.len / (t1 - t0));
  w.trips.set(id, { id, who: [...u.crew, ...u.load], mode: 'unit', car: -1, unit: u.id, from: -1, to: -1, route: rt, v, t0, t1, act: 'work', ev: -1, why: [], drive: -1 });
  u.trip = id; for (const i of [...u.crew, ...u.load]) trace(w, 'go', i, -1, id);
  at(w, t1, J.unit, u.id, id);
};
const spotOf = (inc: Incident): Spot => ({ edge: inc.edge, off: inc.off });

export const unitStep = (w: World, u: Unit, tripId: number): void => {
  if (tripId >= 0) { if (u.trip !== tripId) return; w.trips.delete(tripId); u.trip = -1; }
  const inc = w.incs.get(u.inc), S = eraOf(w).rescue[u.help];
  if (u.state === 'go' && inc) {
    u.state = 'work';
    if (u.help === 'med') {
      const v = worstHurt(w, inc);
      if (inc.firstMed < 0) { inc.firstMed = w.t; if (inc.hurt.length) emit(w, 'reach', [u.crew[0] ?? -1, v?.id ?? inc.hurt[0]], inc.at, [], [inc.callEv, inc.lateEv], (w.t - inc.t) / MIN, u.help); }
      for (const i of inc.hurt.slice(0, S.seats)) { const h = w.people[i].hurt; if (h && h.die > w.t) { h.die = w.t + Math.round((h.die - w.t) * (1.4 + eraOf(w).medicine) + 12 * MIN * eraOf(w).medicine); at(w, h.die, J.bleed, i, h.ev); } }
      later(w, (3 + 4 * roll(w, u.id, R.team, 1)) * MIN, J.unit, u.id, -1);
    } else if (u.help === 'law') later(w, (inc.kind === 'arrest' ? 2 : 12 + 14 * roll(w, u.id, R.team, 1)) * MIN, J.unit, u.id, -1);
    else if (u.help === 'tow') later(w, 9 * MIN, J.unit, u.id, -1);
    else { rescueTrapped(w, inc, u); }
    return;
  }
  if (u.state === 'work' && inc) {
    if (u.help === 'med') {
      for (let k = 0; k < S.seats; k++) { const p = worstHurt(w, inc); if (!p) break; for (const x of w.incs.values()) if (x.hurt.includes(p.id)) { x.hurt = x.hurt.filter((i) => i !== p.id); if (x !== inc) settleScene(w, x); } /* một người có khi nằm trong hai vụ (hai cuộc ẩu đả cùng lúc) hay bị ghi hai lần trong một vụ: ai bế trước thì vụ kia thôi chờ */ if (p.at >= 0) leavePlace(w, p); p.scene = -1; p.unit = u.id; u.load.push(p.id); }
      const s = tagged(w, S.tag).filter((x) => usable(w, w.places[x])), h = s.length ? s.reduce((a, b) => (metres(w.map, inc as unknown as Place, w.places[a]) <= metres(w.map, inc as unknown as Place, w.places[b]) ? a : b)) : -1;
      if (u.load.length && h >= 0) { u.state = 'carry'; drive(w, u, spotOf(inc), w.places[h]); } else back(w, u, spotOf(inc));
      if (worstHurt(w, inc)) { inc.sent.med = w.units.filter((x) => x.inc === inc.id && x.help === 'med' && x.state === 'go').length; addMed(w, inc); }
      settleScene(w, inc);
    } else if (u.help === 'law') lawWork(w, u, inc);
    else if (u.help === 'tow') { if (inc.hurt.length || ((inc.want.law ?? 0) > 0 && !inc.lawDone && w.t - inc.t < 3 * HOUR)) { later(w, 3 * MIN, J.unit, u.id, -1); return; } towAway(w, inc); back(w, u, spotOf(inc)); settleScene(w, inc); }
    return;
  }
  if (u.state === 'carry') {
    const here = u.help === 'med' ? nearestTag(w, S.tag, inc) : u.base;
    for (const i of u.load) {
      const p = w.people[i]; if (!living(p)) continue;
      enterPlace(w, p, here);
      if (u.help === 'med') { if (p.hurt && p.hurt.sev < 0.2) { p.hurt = null; p.act = 'patient'; layDown(w, p, 40 * MIN); } else if (p.hurt) admit(w, p, (w.t - p.hurt.t) / MIN, inc?.callEv ?? -1, inc && inc.lateEv >= 0 ? [['late', 2, inc.lateEv]] : []); } else if (inc) jail(w, p, inc.file);
    }
    u.load = [];
    back(w, u, w.places[here]); return;
  }
  if (u.state === 'back') {
    u.state = 'idle'; u.inc = -1; const crew = u.crew; u.crew = [];
    for (const i of crew) { const p = w.people[i]; if (!living(p)) continue; enterPlace(w, p, u.base); p.tok++; trace(w, 'act', p.id, p.at); if (p.te > w.t + 60) at(w, p.te, J.act, p.id, p.tok); else actEnd(w, p); }
    for (const x of w.incs.values()) if (x.open && x.found >= 0 && x.found <= w.t && (x.sent[u.help] ?? 0) < (x.want[u.help] ?? 0)) { dispatch(w, x); if (u.inc >= 0) break; }
  }
};
const nearestTag = (w: World, tag: Tag, inc: Incident | undefined): number => { const s = tagged(w, tag).filter((x) => usable(w, w.places[x])), l = s.length ? s : tagged(w, tag); if (!inc) return l[0]; return l.reduce((a, b) => (metres(w.map, inc as unknown as Place, w.places[a]) <= metres(w.map, inc as unknown as Place, w.places[b]) ? a : b)); };
export const back = (w: World, u: Unit, from: Spot): void => { u.state = 'back'; drive(w, u, from, w.places[u.base]); };
const worstHurt = (w: World, inc: Incident): Person | null => { let b: Person | null = null; for (const i of inc.hurt) { const p = w.people[i]; if (living(p) && p.hurt && p.act !== 'patient' && (!b || p.hurt.sev > b.hurt!.sev)) b = p; } return b; };

const lawWork = (w: World, u: Unit, inc: Incident): void => {
  inc.lawDone = true;
  const take = (p: Person) => { if (p.at >= 0) leavePlace(w, p); p.scene = -1; p.tok++; settle(w, p); p.unit = u.id; p.act = 'jail'; u.load.push(p.id); u.state = 'carry'; drive(w, u, spotOf(inc), w.places[u.base]); };
  if (inc.kind === 'arrest') {
    const p = w.people[inc.by];
    if (living(p) && p.at === inc.at && !p.hurt && p.act !== 'patient') { inc.open = false; take(p); return; }
    if (living(p) && p.at >= 0 && inc.tries++ < 3 && !p.hurt) { const from = spotOf(inc), pl = w.places[p.at]; inc.at = p.at; inc.edge = pl.edge; inc.off = pl.off; u.state = 'go'; drive(w, u, from, pl); return; }
    inc.open = false; w.incs.delete(inc.id); back(w, u, spotOf(inc)); return;
  }
  if (inc.by >= 0 && (inc.kind !== 'crash' || w.log[inc.ev].why.some((x) => x[0] === 'drunk'))) {
    const p = w.people[inc.by];
    if (inc.file < 0) inc.file = openCase(w, inc.kind, inc.ev, inc.by, w.log[inc.ev].who[1] ?? -1, inc.seen, inc.at, inc.kind === 'crash' ? 0.3 : 0.2, inc.kind === 'crash');
    if (living(p) && !p.hurt && (p.scene === inc.id || (inc.at >= 0 && p.at === inc.at)) && (inc.kind === 'crash' || inc.seen.length)) { w.cases[inc.file].done = true; take(p); letGo(w, inc); settleScene(w, inc); return; }
  }
  letGo(w, inc); back(w, u, spotOf(inc)); settleScene(w, inc);
};
/** người không bị thương ở hiện trường được về */
export const letGo = (w: World, inc: Incident): void => {
  if (inc.kind === 'fire' && inc.size > 0) return;
  for (const i of [...w.alive]) { const p = w.people[i]; if (p.scene === inc.id && !p.hurt) depart(w, [p], hhOf(w, p).home, 'home', inc.ev, 'walk', -1, spotOf(inc)); }
};
const towAway = (w: World, inc: Incident): void => { for (const c of inc.cars) { const x = w.cars[c]; x.scene = -1; const g = tagged(w, eraOf(w).rescue.tow.tag)[0]; x.at = g; w.places[g].car.push(c); if (x.cond > 0.25) at(w, w.t + (2 + 3 * roll(w, c, R.team)) * DAY, J.car, c); else x.cond = 0; } inc.cars = []; };
/** đã xong hết thì mở đường, đóng vụ */
export const settleScene = (w: World, inc: Incident): void => {
  if (!inc.open || inc.hurt.some((i) => living(w.people[i]) && w.people[i].hurt)) return;
  if (inc.kind === 'fire' && inc.size > 0) return;
  if (inc.cars.length || ((inc.want.law ?? 0) > 0 && !inc.lawDone && w.t - inc.t < 4 * HOUR)) return;
  if (inc.kind === 'crash' && w.units.some((u) => u.inc === inc.id && u.state === 'go')) return;
  inc.open = false; letGo(w, inc);
  if (inc.blocked) { inc.blocked = false; block(w, inc.edge, false); emit(w, 'clean', [], inc.at, [], [inc.ev], (w.t - inc.t) / MIN); }
  if (!w.units.some((u) => u.inc === inc.id)) w.incs.delete(inc.id);
};
export const block = (w: World, edge: number, on: boolean): void => { const b = w.map.blocked; if (on) b.push(edge); else b.splice(b.indexOf(edge), 1); reroute(w.map); };
/** dọn những vụ đã đóng mà đội cũng đã về */
export const sweep = (w: World): void => { for (const [id, x] of w.incs) if (!x.open && !w.units.some((u) => u.inc === id)) w.incs.delete(id); };
/** sửa xong, xe nằm ở chỗ sửa chờ chủ tới lấy (decide trong life.ts) */
export const fixed = (w: World, c: number): void => { const x = w.cars[c], hh = w.hhs[x.hh]; if (hh.car !== c || !hh.who.length) return; x.cond = 0.9; hh.money -= 45; w.town.cash += 45; w.civ.bud.in.fees += 45; };
