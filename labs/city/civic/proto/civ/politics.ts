// Chính trị: phe gom từ quyền lợi thật, ai cầm quyền, lá phiếu, phủ quyết, biểu tình, tham nhũng, đổi kiểu cai trị.
// Ba thời chung một bộ mã, khác dữ liệu: `Regime` và `BLOCS` ở content/.
import type { Bloc, Regime, Remedy, Stance } from '../../schema.ts';
import type { Person, Why, World } from '../core/types.ts';
import { DAY, HOUR, YEAR } from '../core/types.ts';
import { clamp } from '../core/hub.ts';
import { invite } from '../core/life.ts';
import { adult, affOf, age, day, emit, eraOf, feel, hhOf, living, R, roll, tagged } from '../core/world.ts';
import { BLOCS, LAW, PROB, REG, REGIMES } from '../content/index.ts';
import { GROUPS, isIn, pain} from './gauge.ts';
import { undo } from './effect.ts';
import { bump, has, lv, relever, type Issue } from './state.ts';

export const REG_OF = (w: World): Regime => REG[w.civ.regime];
const alive = (w: World, b: Bloc): boolean => (b.need ?? []).every((n) => has(w, n)) && !(b.until && has(w, b.until));
const dot = (a: Stance, b: Stance): number => a.share * b.share + a.rule * b.rule + a.fresh * b.fresh;
/** mỗi người lớn ngả về phe hợp cảnh mình nhất. Thói quen giữ người ta lại một chút */
export const sortBlocs = (w: World): void => {
  const c = w.civ, on = BLOCS.map((b) => alive(w, b)), n = BLOCS.map(() => 0), m = BLOCS.map(() => 0); let N = 0, M = 0;
  for (const i of w.alive) {
    const p = w.people[i]; if (!adult(w, p)) { p.bloc = -1; continue; } let b = -1, s = 0.55;
    BLOCS.forEach((B, k) => { if (!on[k]) return; let x = p.bloc === k ? 0.18 : 0; for (const g of GROUPS) { const y = B.pull[g]; if (y && isIn(p, g)) x += y; } x += 0.25 * (roll(w, i, R.mayor, 70 + k) - 0.5); if (x > s) { s = x; b = k; } });
    p.bloc = b; const h = hhOf(w, p), z = Math.max(0, h.money) / h.who.length; N++; M += z; if (b >= 0) { n[b]++; m[b] += z; }
  }
  c.blocs = n.map((x) => x / Math.max(1, N)); c.coins = m.map((x) => x / Math.max(1, M));
};
/** tiếng nói: kiểu cai trị quyết định đầu người hay túi tiền nặng hơn */
const voice = (w: World, k: number): number => { const r = REG_OF(w), t = r.heads + r.coins; return (r.heads * (w.civ.blocs[k] ?? 0) + r.coins * (w.civ.coins[k] ?? 0)) / t; };
const likes = (b: Bloc, r: Remedy): number => { let s = 0.75 * dot(b.stance, r.stance) + (b.cares.some((x) => r.for.includes(x)) ? 0.4 : 0); for (const g in r.like ?? {}) s += 0.45 * r.like![g] * (g === b.id ? 1 : b.pull[g as keyof Bloc['pull']] ?? 0); return s; };
export const support = (w: World, r: Remedy | null, prob = ''): { net: number; pro: number; con: number; foe: number; mine: boolean } => {
  let pro = 0, con = 0, foe = -1, top = 0; const h = w.civ.head, mine = !!h && h.bloc >= 0 && BLOCS[h.bloc].cares.includes(prob); if (!r) return { net: 0, pro, con, foe, mine };
  BLOCS.forEach((b, k) => { const v = voice(w, k); if (v <= 0) return; const s = clamp(likes(b, r), -1, 1); if (s > 0) pro += v * s; else { con -= v * s; if (-v * s > top) { top = -v * s; foe = k; } } });
  const will = REG_OF(w).will, own = h ? clamp(dot(h.stance, r.stance), -1, 1) : 0; return { net: will * own + (1 - will) * clamp(3 * (pro - con), -1, 1), pro, con, foe, mine };
};
const spokes = (w: World, k: number): Person | null => { let b: Person | null = null, s = -1; for (const i of w.alive) { const p = w.people[i]; if (p.bloc !== k || p.act === 'jail') continue; const x = p.tr.ambition + p.tr.social + p.edu + 0.3 * roll(w, i, R.mayor, 80); if (x > s) { s = x; b = p; } } return b; };
/** trình ra: phe chống đủ mạnh thì chặn. Lần chặn nào cũng vào sổ, có tên người đứng ra */
export const verdict = (w: World, r: Remedy, is: Issue): { ok: boolean } => {
  const s = support(w, r), R0 = REG_OF(w), bar = R0.veto * (0.75 + 0.5 * roll(w, is.id, R.mayor, 81)), share = s.con / Math.max(0.02, s.con + s.pro); if (share < bar || s.con < 0.05) return { ok: true };
  const p = s.foe >= 0 ? spokes(w, s.foe) : null; emit(w, 'reject', p ? [p.id] : [], tagged(w, 'hall')[0] ?? -1, [['foes', 1 + 3 * share, -1]], [is.ev], Math.round(100 * share), `${r.id}|c|${is.prob}|${s.foe >= 0 ? BLOCS[s.foe].id : ''}`); bump(w, 'bị chặn'); w.civ.heat += 2; return { ok: false };
};

// ---------- ai cầm quyền ----------
const seat = (w: World, p: Person, why: Why[], by: number[], share = 0): void => {
  const c = w.civ, T = w.town, old = T.mayor, own = p.bloc >= 0 ? BLOCS[p.bloc].stance : { share: 0, rule: 0, fresh: 0 }, j = (k: number) => 0.5 * (roll(w, p.id, R.mayor, 82 + k) - 0.5); if (old === p.id && c.head) { c.head.since = w.t; }
  T.mayor = p.id; const st = { share: clamp(own.share + j(0) + 0.3 * (p.tr.kind - 0.5), -1, 1), rule: clamp(own.rule + j(1) + 0.3 * (p.tr.duty - 0.5), -1, 1), fresh: clamp(own.fresh + j(2) + 0.3 * (p.tr.ambition - 0.5), -1, 1) }, vow = pledge(w, p);
  T.mayorEv = emit(w, 'mayor', old >= 0 && old !== p.id ? [p.id, old] : [p.id], tagged(w, 'hall')[0] ?? -1, why, by, Math.round(share * 100), `${c.regime}|${vow?.prob ?? ''}`); c.head = { terms: old === p.id && c.head ? c.head.terms + 1 : 1, who: p.id, since: w.t, ev: T.mayorEv, bloc: p.bloc, stance: st, vow: vow?.prob ?? '', vowEv: vow?.ev ?? -1 }; feel(w, p, T.mayorEv, 1, 34); c.appr = clamp(50 + 0.3 * (c.appr - 50) + 10 * share, 20, 80); T.anger = 0; bump(w, 'lên cầm quyền');
};
/** hứa chữa chuyện mà phe mình đau và cả phố đang nói tới */
const pledge = (w: World, p: Person): Issue | null => { let b: Issue | null = null, s = 0; for (const x of w.civ.issues) { if (x.level !== 'city' || x.state === 'closed') continue; const v = (x.track[x.track.length - 1] ?? 0) + (p.bloc >= 0 && BLOCS[p.bloc].cares.includes(x.prob) ? 0.35 : 0) + (pain(w, p, PROB[x.prob]) !== -2 ? 0.3 : 0) + 0.2 * roll(w, x.id, R.mayor, 90); if (v > s) { s = v; b = x; } } return b; };
export const elect = (w: World, by: number, why: Why[]): void => {
  const c = w.civ, reg = REG_OF(w), T = w.town, L = eraOf(w).law;
  if (reg.pick === 'heir') { const old = T.mayor >= 0 ? w.people[T.mayor] : c.head ? w.people[c.head.who] : null, kid = old ? [...old.kids, old.spouse, ...(old.mom >= 0 ? w.people[old.mom].kids : [])].filter((k) => k >= 0 && k !== old.id && living(w.people[k]) && age(w, w.people[k]) >= L.adult)[0] : undefined, p = kid !== undefined ? w.people[kid] : w.alive.map((i) => w.people[i]).filter((q) => adult(w, q) && age(w, q) < 70 && q.act !== 'jail').sort((a, b) => hhOf(w, b).money * (0.5 + b.tr.ambition) - hhOf(w, a).money * (0.5 + a.tr.ambition))[0]; if (p) seat(w, p, kid !== undefined ? [['heir', 3, by]] : [['wealth', 2, -1]], by >= 0 ? [by] : []); return; }
  if (reg.pick === 'lot') { const A = w.alive.map((i) => w.people[i]).filter((q) => adult(w, q) && age(w, q) < 75 && q.act !== 'jail'); if (A.length) seat(w, A[Math.floor(roll(w, -5, R.mayor, 91) * A.length)], [['lot', 1, -1]], by >= 0 ? [by] : []); return; }
  const top = c.blocs.map((x, k) => ({ k, x: reg.coins > 0.5 ? voice(w, k) : x })).filter((q) => q.x > 0.03).sort((a, b) => b.x - a.x).slice(0, 4), run = [...new Set(top.map((q) => spokes(w, q.k)).filter((q): q is Person => !!q).concat(T.mayor >= 0 && living(w.people[T.mayor]) && age(w, w.people[T.mayor]) < 74 && reg.term > 1 ? [w.people[T.mayor]] : []))]; if (!run.length) { const p = w.alive.map((i) => w.people[i]).find((q) => adult(w, q)); if (p) seat(w, p, [['only', 1, -1]], [by]); return; }
  const vow = run.map((p) => pledge(w, p)?.prob ?? ''), got = run.map(() => 0); let all = 0; const st = run.map((p) => (p.id === c.head?.who ? c.head.stance : p.bloc >= 0 ? BLOCS[p.bloc].stance : { share: 0, rule: 0, fresh: 0 }));
  // ngồi lâu thì dân chán, lời hứa chưa giữ thì dân nhớ
  const h = c.head, own = h?.vow ? c.issues.find((x) => x.level === 'city' && x.prob === h.vow && x.state !== 'closed') : undefined, broke = !!own && (own.track.at(-1) ?? 0) > 0.3, tired = h ? 0.17 * h.terms + (broke ? 0.2 : 0) : 0;
  for (const i of w.alive) { // từng người đi bầu: gần quan điểm, lo đúng chỗ mình đau, quen mặt, và người đang làm thì tính công tội
    const p = w.people[i]; if (!adult(w, p) || p.act === 'jail') continue; const me = p.bloc >= 0 ? BLOCS[p.bloc].stance : { share: 0, rule: 0, fresh: 0 }; let b = 0, s = -9;
    run.forEach((q, k) => { const d = Math.abs(me.share - st[k].share) + Math.abs(me.rule - st[k].rule) + Math.abs(me.fresh - st[k].fresh), x = -0.5 * d + (vow[k] && pain(w, p, PROB[vow[k]]) !== -2 ? 0.45 : 0) + clamp(affOf(p, q.id) / 90, -0.5, 0.6) + (q.id === h?.who ? (c.appr - 50) / 55 - tired : 0) + 0.6 * roll(w, i, R.mayor, 92 + k); if (x > s) { s = x; b = k; } });
    const v = reg.coins > 0.5 ? 0.2 + Math.max(0, hhOf(w, p).money) / 200 : 1; got[b] += v; all += v;
  }
  const k = got.indexOf(Math.max(...got)), win = run[k]; if (h && win.id !== h.who && run.some((q) => q.id === h.who)) { why = [...why, c.appr < 45 ? ['blame', 2, T.angerEv] : broke ? ['unkept', 2, h.vowEv] : ['weary', 1 + 0.5 * h.terms, h.ev]]; bump(w, 'người đang làm thua'); if (broke || c.appr < 45) doubt(w, 0.6, broke ? h.vowEv : T.angerEv); } seat(w, win, why.length ? why : [['ambition', 1 + win.tr.ambition, win.trBy.ambition ?? -1]], by >= 0 ? [by] : [], got[k] / Math.max(1, all)); bump(w, 'bầu cử');
};

/** mỗi lần người được bầu bốc của công, nuốt lời hay bị kéo xuống là một lần dân bớt tin vào lá phiếu */
const doubt = (w: World, x: number, ev: number): void => { const c = w.civ; if (REG_OF(w).pick !== 'vote') return; c.n.cynic = (c.n.cynic ?? 0) + x; if (ev >= 0) c.n.cynicEv = ev; };
// ---------- mỗi mùa ----------
const HEAT = 62;
export const politicsTick = (w: World): void => {
  const c = w.civ, T = w.town, reg = REG_OF(w), g = c.g.c?.grudge ?? 30, last = (k: string) => w.civ.recent[k]?.at(-1) ?? -1; sortBlocs(w);
  c.appr = clamp(c.appr + (36 - g) * 0.12 + (50 - c.appr) * 0.05 - (T.anger > 20 ? 2 : 0), 0, 100);
  // áp lực đòi đổi cách trị: oán, bị chặn, và đã có ý tưởng mới mà chưa ai làm
  const next = REGIMES.filter((r) => r.id !== c.regime && REGIMES.indexOf(r) > REGIMES.indexOf(reg) && r.from.every((f) => has(w, f))).at(-1), idea = next ? next.from.map((f) => c.tech[f].ev).at(-1)! : -1, hot = next ? 1.1 + 5 * (1 - reg.heads) * 0.5 + (reg.pick === 'vote' && next.pick === 'lot' ? 0.55 * (c.n.cynic ?? 0) : 0) : 0;
  c.n.cynic = (c.n.cynic ?? 0) * 0.985; /* chuyện cũ nguôi dần, chừng mười năm còn một nửa */
  const up = Math.max(0, g - 33) * 0.35 + hot - 1.6; if (up > 0.5 && g > 40) c.heatEv = Math.max(last('strike'), last('wrong'), last('rally'), T.angerEv, idea);
  else if (hot > 2) c.heatEv = c.n.cynicEv ?? c.heatEv; c.heat = clamp(c.heat + up, 0, 120);
  if (T.mayor < 0 || !living(w.people[T.mayor])) { elect(w, c.head ? last('die') : -1, []); }
  const term = reg.term > 0 && c.head && w.t - c.head.since >= reg.term * YEAR - DAY; if (term) elect(w, -1, []);
  // phe đang đau mà không được đoái hoài thì xuống đường, xuống đường thật: người ta kéo tới toà quyền
  for (const x of c.issues) {
    if (x.level !== 'city' || x.state === 'closed' || w.t - x.t < 1.5 * YEAR || (x.track[x.track.length - 1] ?? 0) < 0.45) continue; const k = c.blocs.findIndex((s, i) => s > 0.08 && BLOCS[i].cares.includes(x.prob) && BLOCS[i].press.some((q) => q === 'rally' || q === 'strike' || q === 'petition')); if (k < 0 || roll(w, x.id, R.mayor, 100) > 0.06) continue;
    const p = spokes(w, k); if (!p) continue; const e = emit(w, 'rally', [p.id], tagged(w, 'hall')[0] ?? -1, [['anger', 1 + (x.track.at(-1) ?? 0) * 2, x.tried.length ? c.acts.find((a) => a.issue === x.id && a.rem === x.tried.at(-1)!.id)?.ev ?? -1 : -1]], [x.ev], c.blocs[k] * 100, `${BLOCS[k].id}|${x.prob}`), t = (day(w.t) + 1) * DAY + 17 * HOUR; let n = 0; for (const i of w.alive) { const q = w.people[i]; if (q.bloc === k && n < 80 && roll(w, i, R.mayor, 101) < 0.2 + 0.4 * q.tr.brave) { n++; invite(q, { t: t + 1800 * roll(w, i, R.mayor, 102), end: t + 2 * HOUR, at: tagged(w, 'hall')[0], act: 'feast', ev: e }); } } c.heat += 6; c.heatEv = e; c.appr -= 4; bump(w, 'biểu tình'); break;
  }
  if (c.head && c.head.vow) { const v = c.issues.find((x) => x.prob === c.head!.vow && x.level === 'city' && x.state !== 'closed'); if (!v && w.t - c.head.since > YEAR) { c.appr = clamp(c.appr + 8, 0, 100); c.head.vow = ''; } }
  graft(w); lawTick(w);
  if (c.heat > HEAT && next && roll(w, -6, R.mayor, 110) < 0.3) change(w, next, idea); else if (g > reg.fall && c.appr < 30 && reg.pick === 'vote' && roll(w, -6, R.mayor, 111) < 0.4) { const e = emit(w, 'rally', [], tagged(w, 'hall')[0] ?? -1, [['anger', 2, c.heatEv]], c.heatEv >= 0 ? [c.heatEv] : [T.mayorEv], g, 'recall|'); bump(w, 'mất ghế giữa chừng'); doubt(w, 1, e); elect(w, e, [['anger', 3, e]]); }
};
/** Luật nào cũng có người đòi, người chống. Người chống đông hơn thì sức ép tích dần: có đơn, có người đứng tên, tới ngưỡng thì bỏ. Luật có `by` thì sức ép tự lớn theo năm và năm ấy là hạn cuối */
export const lawTick = (w: World): void => {
  const c = w.civ, A = w.alive.map((i) => w.people[i]).filter((p) => adult(w, p)), n = Math.max(1, A.length); let done = false;
  for (const id of Object.keys(c.laws)) {
    const L = c.laws[id], D = LAW[id]; if (!D || (!D.by && w.t - L.t < 6 * YEAR)) continue; const against = A.filter((p) => D.oppose.some((g) => isIn(p, g as 'poor'))), pro = A.filter((p) => D.ask.some((g) => isIn(p, g as 'poor'))).length, y = w.t / YEAR, was = L.press ?? 0;
    const lean = (against.length - pro * (D.by ? 0.5 : 1)) / n, sore = against.reduce((s, p) => s + p.stress, 0) / Math.max(1, against.length) / 40; let x = clamp(was + (lean > 0 ? (D.by ? 0.006 : 0.035) * lean * (0.4 + sore) : -0.02) * (0.6 + 0.8 * roll(w, n + id.length, R.mayor, 130)), 0, 1);
    if (D.by) x = Math.max(x, y >= D.by - 1 ? 1 : (y / D.by) * (y / D.by) * 0.9); L.press = x; // hạn cuối nằm trong năm trước năm ghi trong luật, để không bao giờ trễ
    const mark = Math.floor(x * 4) > Math.floor(was * 4); if (mark && x < 1 && against.length) { const p = against.sort((a, b) => b.tr.brave + b.tr.duty - a.tr.brave - a.tr.duty || a.id - b.id)[Math.floor(roll(w, id.length, R.mayor, 131) * Math.min(5, against.length))]; L.plea = emit(w, 'plea', [p.id], tagged(w, 'hall')[0] ?? -1, [['unjust', 1 + 2 * Math.max(0, lean), L.ev || -1]], [L.plea ?? L.ev], Math.round((100 * against.length) / n), id); bump(w, 'đơn đòi bỏ luật'); }
    if (x < 1 || (done && !(D.by && y >= D.by - 1.3))) continue; done = true; const h = w.town.mayor, e = emit(w, 'struck', h >= 0 ? [h] : [], tagged(w, 'hall')[0] ?? -1, [['plea', 3, L.plea ?? -1]], [L.plea ?? L.ev], Math.round(10 * y) / 10, id), a = c.acts.find((q) => q.id === L.act); if (a?.on) undo(w, a); delete c.laws[id]; if (D.once) c.gone[id] = e; c.mods = c.mods.filter((m) => m.src !== `l:${id}`); c.cool[`c|${id}`] = w.t + 15 * YEAR; relever(w); bump(w, 'bỏ luật vì dân đòi');
  }
};
/** đổi kiểu cai trị: người đứng đầu chịu nhường, hoặc người ta nổi dậy, có khi thua */
const change = (w: World, next: Regime, idea: number): void => {
  const c = w.civ, T = w.town, h = T.mayor >= 0 ? w.people[T.mayor] : null, k = BLOCS.map((b, i) => ({ i, x: dot(b.stance, { share: 0.3, rule: -0.2, fresh: 0.8 }) * c.blocs[i] })).sort((a, b) => b.x - a.x)[0], lead = (k && spokes(w, k.i)) ?? w.alive.map((i) => w.people[i]).filter((p) => adult(w, p)).sort((a, b) => b.tr.brave - a.tr.brave)[0], why: Why[] = [['anger', 1 + c.heat / 40, c.heatEv], ['idea', 2, idea]]; if (!lead) return;
  const yielding = h ? 0.2 + 0.5 * h.tr.kind + 0.2 * (1 - h.tr.ambition) : 1, from = c.regime;
  if (roll(w, lead.id, R.mayor, 112) > yielding) {
    const e = emit(w, 'revolt', h ? [lead.id, h.id] : [lead.id], tagged(w, 'hall')[0] ?? -1, why, [idea], c.heat, `${from}>${next.id}`), win = 0.35 + c.heat / 220 - 0.2 * (REG_OF(w).coins > 0.6 ? c.coins[0] ?? 0 : 0); bump(w, 'nổi dậy');
    if (roll(w, lead.id, R.mayor, 113) > win) { emit(w, 'crushed', [lead.id], tagged(w, 'hall')[0] ?? -1, [], [e], 0, from); bump(w, 'nổi dậy thua'); c.heat = 22; for (const i of w.alive) { const p = w.people[i]; if (p.bloc === lead.bloc) feel(w, p, e, -1, 18); } return; }
    why.unshift(['revolt', 3, e]);
  }
  const e = emit(w, 'regime', h && h !== lead ? [lead.id, h.id] : [lead.id], tagged(w, 'hall')[0] ?? -1, why, [idea], 0, `${from}>${next.id}`); c.regime = next.id; c.heat = 0; c.rev++; bump(w, 'đổi kiểu cai trị'); const r = REG_OF(w); T.tax = clamp(T.tax, r.tax[0], r.tax[1]); elect(w, e, [['regime', 2, e]]);
};
/** người cầm quyền kém thật thà thì có lúc bốc của công; người giữ sổ thật thà thì có lúc lộ */
const graft = (w: World): void => {
  const c = w.civ, h = c.head && living(w.people[c.head.who]) ? w.people[c.head.who] : null; if (!h) return;
  if (h.tr.honest < 0.45 && w.town.cash > 1500 && roll(w, h.id, R.mayor, 120) < 0.12 * (1 - h.tr.honest)) { const x = Math.min(500, w.town.cash * 0.05); w.town.cash -= x; hhOf(w, h).money += x; c.graft += x; c.bud.out.graft += x; bump(w, 'bốc của công'); }
  if (c.graft > 0 && roll(w, h.id, R.mayor, 121) < 0.05 * Math.min(2, lv(w, 'catch')) * (has(w, 'newspaper') ? 1.8 : 1) * (c.mods.some((m) => m.src === 'l:public-record') ? 1.6 : 1)) {
    const clerk = w.alive.map((i) => w.people[i]).filter((p) => isIn(p, 'official') && p.id !== h.id).sort((a, b) => b.tr.honest + b.tr.brave - a.tr.honest - a.tr.brave)[0], e = emit(w, 'scandal', clerk ? [h.id, clerk.id] : [h.id], tagged(w, 'hall')[0] ?? -1, [['honest', 1 + 2 * (1 - h.tr.honest), h.trBy.honest ?? -1]], [c.head!.ev], c.graft); bump(w, 'tai tiếng'); const back = Math.min(c.graft, Math.max(0, hhOf(w, h).money)); hhOf(w, h).money -= back; w.town.cash += back; c.graft = 0; c.appr = clamp(c.appr - 26, 0, 100); c.heat += 10; c.heatEv = e; doubt(w, 1.4, e); w.town.angerEv = e; feel(w, h, e, -1, 44);
    if (REG_OF(w).pick !== 'heir') { w.town.mayor = -1; elect(w, e, [['scandal', 3, e]]); }
  }
};
/** mỗi năm: thu chi lệch thì người giữ sổ nhích thuế trong khung của kiểu cai trị. Nhích thuế cũng vào sổ */
export const taxYear = (w: World): void => {
  const c = w.civ, T = w.town, r = REG_OF(w), days = T.cash / Math.max(20, c.n.spend ?? 100), want = lv(w, 'tax'); let base = (c.n.tax0 ??= T.tax);
  if (days < 6) base += 0.01; else if (days > 10) base -= days > 16 ? 0.03 : 0.014; // để dành cỡ nửa năm tới một năm chi tiêu (năm 12 ngày)
  c.n.tax0 = clamp(base, r.tax[0], r.tax[1]); const t = clamp(c.n.tax0 * clamp(want, 0.7, 1.5), r.tax[0], r.tax[1]); if (Math.abs(t - T.tax) > 0.02) { emit(w, 'tax', T.mayor >= 0 ? [T.mayor] : [], -1, [[days < 8 ? 'empty' : 'full', 2, -1]], [T.mayorEv], Math.round(1000 * t) / 10, t > T.tax ? 'up' : 'down'); T.tax = t; c.rev++; } else if (t !== T.tax) { T.tax = t; c.rev++; }
};
