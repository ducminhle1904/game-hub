// Luật ấm (nhóm world, vòng 2). Cùng cách viết với luật của sim: đọc trạng thái, gieo, ghi trạng thái, ghi sổ kèm vì sao. Tắt bật bằng biến môi trường WARM để so.
import type { Org, Person, Place, Rel, World } from './types.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS } from './types.ts';
import { invite } from './life.ts';
import { adult, affOf, age, at, close, day, emit, feel, hhOf, hour, J, later, living, O, orgAt, R, rel, restDay, roll, tagged, usable } from './world.ts';
import { KINDS } from './kinds.ts';
export const WARM = process.env.WARM === '1';
const K2: Record<string, [number, number]> = { propose: [0.9, 34], party: [0.7, 26], repay: [0.9, 55], gather: [0.9, 58], grad: [0.8, 36], promo: [0.6, 30], teach: [0.6, 32], bury: [-0.2, 26], spared: [0.9, 56], together: [0.8, 46], found: [0.5, 26], contest: [0.5, 30] };
if (WARM) { for (const [k, [v, w]] of Object.entries(K2)) KINDS[k] = { v, w }; KINDS.makeup = { v: 0.8, w: 55 }; }
const good = (k: string) => k === 'aid' || k === 'hero' || k === 'saved' || k === 'adopt' || k === 'keys' || k === 'gather' || k === 'found' || k === 'teach';

/** 1. Làm lành: hai người giận nhau gặp lại ở nơi có cớ (đám tang, lễ, phòng bệnh), hay một bên mang ơn. Thời gian cũng giúp */
export const mend = (w: World, p: Person, q: Person, r: Rel, s: Rel, pl: Place): boolean => {
  if (!WARM || r.by < 0 || (r.kind !== 'foe' && r.aff > -18)) return false;
  const L = w.log[r.by], old = (w.t - L.t) / YEAR; if (old < 0.25 || L.k === 'murder') return false;
  const cause = (x: Person) => x.sess && x.sess.by.length ? x.sess.by[0] : -1, c = cause(p) >= 0 ? cause(p) : cause(q), act = p.act;
  O.base(0.0011).by(act === 'mourn' ? 14 : act === 'feast' ? 7 : 1, act === 'mourn' ? 'grief' : 'joy', c).by(q.act === 'patient' || p.act === 'patient' ? 12 : 1, 'sickbed', (q.act === 'patient' ? q : p).hurt?.ev ?? (q.act === 'patient' ? q : p).sick?.ev ?? -1).by(1 + Math.min(4, old), 'years').tr(p, 'kind', 0.5 + 1.5 * Math.max(p.tr.kind, q.tr.kind)).by(1 / (1 + Math.max(0, -r.aff - 40) / 30), '');
  if (roll(w, p.id, R.warm, q.id) > O.p) return false;
  const e = emit(w, 'makeup', [p.id, q.id], pl.id, O.why(), [r.by]); r.kind = s.kind = 'none'; r.aff = Math.max(r.aff, 12); s.aff = Math.max(s.aff, 12); r.by = s.by = e; feel(w, p, e, 1, 34); feel(w, q, e, 1, 34); return true;
};
/** 2. Cầu hôn: mắt nối giữa yêu và cưới, nhìn thấy được ở mức phố */
export const propose = (w: World, p: Person, q: Person, by: number): number => { if (!WARM) return by; const a = p.tr.brave >= q.tr.brave ? p : q, b = a === p ? q : p, e = emit(w, 'propose', [a.id, b.id], a.at, [], [by]); feel(w, a, e, 1, 30); feel(w, b, e, 1, 30); return e; };

/** mỗi sáng, mỗi người lớn */
export const warmDay = (w: World, p: Person): void => {
  if (!WARM || p.act === 'jail' || p.act === 'patient' || p.at < 0) return;
  const hh = hhOf(w, p), home = w.places[hh.home];
  // 3. Tiệc nhà: nhà vừa có tin vui, có tiền, tới ngày nghỉ thì mời bạn
  if (restDay(w.t) && home.kind === 'home' && hh.money > 120 && p.appts.length < 2) {
    const m = p.mem.filter((x) => x.v > 0 && w.t - x.t < 7 * DAY && x.w >= 20 && w.log[x.e].k !== 'party' && w.log[x.e].who.slice(0, 3).some((i) => w.people[i].hh === p.hh)).sort((a, b) => b.w - a.w)[0];
    if (m && roll(w, p.id, R.warm, 1) < 0.03 + 0.1 * p.tr.social) { const g = close(w, p).filter((q) => q.hh !== p.hh && q.at >= 0 && q.act !== 'jail' && q.act !== 'patient').slice(0, 12); if (g.length >= 3) {
      const t = day(w.t) * DAY + 17.5 * HOUR, e = emit(w, 'party', [p.id, ...g.map((q) => q.id)], home.id, [], [m.e], g.length, '', w.t); hh.money -= 6 * g.length; for (const x of [p, ...g]) invite(x, { t, end: t + 3.5 * HOUR, at: home.id, act: 'feast', ev: e }); feel(w, p, e, 1, 12); } } }
  // 4. Trả ơn: người từng giúp mình nay gặp khó, mà mình đã khá lên
  if (hh.money > 260) for (const [id, r] of p.rel) { if (r.by < 0) continue; const b = w.log[r.by], q = w.people[id]; if (!good(b.k) || !living(q) || q.hh === p.hh || b.who.indexOf(id) !== 0 && b.k !== 'saved' || w.t - b.t < 6 * DAY) continue;
    const h2 = hhOf(w, q), need = h2.brokeEv >= 0 ? h2.brokeEv : q.hurt ? q.hurt.ev : q.org < 0 && !q.retired && q.idleEv > 0 && ['fired', 'laid', 'close'].includes(w.log[q.idleEv].k) ? q.idleEv : -1; if (need < 0 || roll(w, p.id, R.warm, 10 + id) > 0.12 + 0.3 * p.tr.duty) continue;
    const x = Math.min(320, hh.money * 0.35), e = emit(w, 'repay', [p.id, id], h2.home, [], [r.by, need], x); hh.money -= x; h2.money += x; if (h2.money > 0) h2.brokeEv = -1; const s = rel(w, q, p); s.aff = Math.min(100, s.aff + 30); s.by = r.by = e; r.kind = s.kind = 'friend'; feel(w, q, e, 1, 45); feel(w, p, e, 1, 25); break; }
};
/** 5. Quyên góp: nhà gặp nạn mà có nhiều người mến thì mỗi người một ít. Nguyên nhân là nạn đó */
export const gather = (w: World, hh: number, ev: number): void => {
  if (!WARM) return; const H = w.hhs[hh], v = H.who.map((i) => w.people[i]).find((x) => adult(w, x)); if (!v) return;
  const g = w.alive.map((i) => w.people[i]).filter((q) => q.hh !== hh && adult(w, q) && affOf(q, v.id) > 12 && hhOf(w, q).money > 60).sort((a, b) => b.tr.kind + affOf(b, v.id) / 90 - a.tr.kind - affOf(a, v.id) / 90).slice(0, 14); if (g.length < 5 || roll(w, v.id, R.warm, 2) > 0.25 + 0.04 * g.length) return;
  let sum = 0; for (const q of g) { const x = Math.min(40, hhOf(w, q).money * 0.08); hhOf(w, q).money -= x; sum += x; } H.money += sum; const e = emit(w, 'gather', [g[0].id, v.id, ...g.slice(1, 6).map((q) => q.id)], -1, [['kind', 1 + g[0].tr.kind, g[0].trBy.kind ?? -1]], [ev], sum, String(g.length));
  for (const i of H.who) feel(w, w.people[i], e, 1, 34); const r = rel(w, v, g[0]); r.aff = Math.min(100, r.aff + 25); r.by = e; };
/** 6. Tốt nghiệp: đứa trẻ được chăm và học được. `by`: chuyện vui nhất thời nhỏ */
export const grad = (w: World, p: Person, grown: number): void => { if (!WARM || p.care < 0.6 || p.edu < 0.5) return; const m = p.mem.filter((x) => x.v > 0).sort((a, b) => b.w - a.w)[0], par = [p.mom, p.dad].filter((i) => i >= 0 && living(w.people[i])), e = emit(w, 'grad', [p.id, ...par], tagged(w, 'teach')[0] ?? -1, [['cared', 1 + p.care, m?.e ?? -1]], [grown], p.care); p.edu = Math.min(1, p.edu + 0.08); p.idleEv = e; feel(w, p, e, 1, 36); for (const i of par) feel(w, w.people[i], e, 1, 30); };
/** 7 và 8. Trong xưởng: lên chức khi có chỗ trống phía trên; thợ già kèm thợ trẻ */
export const shop = (w: World, o: Org): void => {
  if (!WARM || o.strike >= 0 || o.dead) return; const s = o.posts.filter((x) => x.who >= 0).map((x) => w.people[x.who]); if (s.length < 3) return;
  const old = s.find((x) => x.exp > 14 && age(w, x) > 44), kid = s.filter((x) => x.exp < 4 && age(w, x) < 32).sort((a, b) => (old ? affOf(old, b.id) - affOf(old, a.id) : 0))[0];
  if (old && kid && affOf(old, kid.id) > 22 && kid.rel.get(old.id)?.by !== undefined && w.log[Math.max(0, kid.rel.get(old.id)!.by)].k !== 'teach' && roll(w, o.id, R.warm, 3) < 0.05) { const r = rel(w, kid, old), e = emit(w, 'teach', [old.id, kid.id], o.at, [['kind', 1 + old.tr.kind, old.trBy.kind ?? -1]], [kid.jobEv > 0 ? kid.jobEv : r.by]); kid.exp += 4; r.aff = Math.min(100, r.aff + 22); r.by = e; feel(w, kid, e, 1, 22); }
  const star = s.filter((x) => x.exp > 5 && x.slack < 1 && x.id !== o.owner && x.tr.duty > 0.5).sort((a, b) => b.exp * b.tr.duty - a.exp * a.tr.duty)[0];
  if (star && o.cash > 400 && roll(w, o.id, R.warm, 4) < 0.012 && !star.mem.some((m) => w.log[m.e].k === 'promo')) { const t = star.mem.find((m) => ['teach', 'won', 'grad', 'hire'].includes(w.log[m.e].k)), e = emit(w, 'promo', [star.id], o.at, [['duty', 1 + star.tr.duty, star.trBy.duty ?? -1]], [t?.e ?? -1, o.demand > 1 ? o.demandEv : -1, star.jobEv], 0); hhOf(w, star).money += 90; star.exp += 2; feel(w, star, e, 1, 40);
    const riv = s.filter((x) => x !== star && x.tr.ambition > 0.6 && x.exp > star.exp * 0.7)[0]; if (riv) { const r = rel(w, riv, star); r.aff -= 26; r.by = e; feel(w, riv, e, -1, 18); } }
};
/** 9. Đám tang có người đếm: đông hay vắng nói lên một đời, và là chỗ người giận nhau gặp lại */
export const bury = (w: World, dead: number, ev: number): void => { const g = tagged(w, 'grave')[0], n = w.places[g].occ.filter((i) => w.people[i].act === 'mourn'); if (!n.length) return; emit(w, 'bury', [dead, ...n.slice(0, 5)], g, [], [ev], n.length); };
/** 10. Qua cơn nguy kịch: vết nặng mà về được. Nhớ ơn người gọi giúp */
export const spared = (w: World, p: Person, ev: number, sev: number): void => { if (!WARM || sev < 0.5) return; const call = w.log.slice(Math.max(0, ev)).find((e) => e.k === 'call' && e.by[0] === ev && e.who[0] !== p.id), e = emit(w, 'spared', call ? [p.id, call.who[0]] : [p.id], p.at, [], [ev, call?.id ?? -1], sev); feel(w, p, e, 1, 48); for (const q of close(w, p, false)) feel(w, q, e, 1, 42); if (call) { const r = rel(w, p, w.people[call.who[0]]); r.aff = Math.min(100, Math.max(0, r.aff) + 35); r.by = call.id; } };
/** 11. Chung tay dựng lại: hàng xóm tốt bụng quanh đó, làm chung nên quen nhau */
export const together = (w: World, pl: Place, ev: number): boolean => { if (!WARM) return false; const c = w.map.onEdge[pl.edge].flatMap((i) => w.places[i].hhs.flatMap((h) => w.hhs[h].who)).concat(pl.hhs.flatMap((h) => w.hhs[h].who)).map((i) => w.people[i]).filter((q) => adult(w, q) && q.at >= 0 && age(w, q) < 70 && q.tr.kind > 0.4).sort((a, b) => b.tr.kind - a.tr.kind).slice(0, 7); if (c.length < 3) return false; const e = emit(w, 'together', c.map((q) => q.id), pl.id, [['kind', 1 + c[0].tr.kind, c[0].trBy.kind ?? -1]], [ev], c.length, pl.kind); for (const a of c) { feel(w, a, e, 1, 16); for (const b of c) if (a !== b) { const r = rel(w, a, b); r.aff = Math.min(100, r.aff + 16); r.fam += 12; if (r.kind === 'foe' && r.aff > -10) r.kind = 'none'; if (r.by < 0) r.by = e; } } return true; };
/** 12. Nhặt được ví của người say: người thật thà đem trả. Một cách quen nhau */
export const found = (w: World, p: Person, booze: () => number): void => { if (!WARM || p.at < 0 || hhOf(w, p).money < 40) return; const pl = w.places[p.at], q = pl.occ.map((i) => w.people[i]).find((x) => x.id !== p.id && adult(w, x) && x.act !== 'sleep' && x.hh !== p.hh && x.tr.honest > 0.6); if (!q || roll(w, p.id, R.warm, 5) > 0.006) return; const r = rel(w, p, q, p.act, pl.id), s = rel(w, q, p, q.act, pl.id), e = emit(w, 'found', [q.id, p.id], pl.id, [['honest', 1 + q.tr.honest, q.trBy.honest ?? -1]], [booze()], 0); r.aff = Math.min(100, r.aff + 26); s.aff = Math.min(100, s.aff + 12); r.fam += 14; s.fam += 14; if (r.by < 0) { r.by = s.by = e; } feel(w, p, e, 1, 20); };
/** 13. Thi tài giữa hội: người giỏi có tiếng, người thua có khi ấm ức */
export const contest = (w: World, feast: number): void => { if (!WARM) return; const pl = w.places[w.log[feast].at], c = pl.occ.map((i) => w.people[i]).filter((q) => q.act === 'feast' && adult(w, q)); if (c.length < 8) return; const s = c.map((q) => ({ q, s: q.exp / 20 + q.tr.ambition + roll(w, q.id, R.warm, 6) })).sort((a, b) => b.s - a.s), [a, b] = [s[0].q, s[1].q], e = emit(w, 'contest', [a.id, b.id], pl.id, [], [feast], c.length); feel(w, a, e, 1, 45); const r = rel(w, b, a); if (b.tr.temper > 0.55) { r.aff -= 22; r.by = e; } else { r.aff += 14; if (r.by < 0) r.by = e; } for (const q of c.slice(0, 30)) if (q !== a) { const x = rel(w, q, a); x.fam += 4; x.aff += 6; } };
void hour; void at; void later; void orgAt; void usable; void YEAR_DAYS; void J;
