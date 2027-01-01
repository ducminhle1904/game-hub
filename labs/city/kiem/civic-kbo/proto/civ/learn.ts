// VÒNG HỌC, một bộ mã cho mọi cấp: có người khổ → có người nêu → chọn một cách theo niềm tin, tiền, phe → làm → đo lại → nhớ → người khác bắt chước.
// Không ai trong thành phố biết cách nào hiệu quả. Tác dụng thật nằm ở effect.ts; ở đây chỉ có niềm tin.
import type { Belief, Level, Problem, Remedy } from '../../schema.ts';
import type { Person, Why, World } from '../core/types.ts';
import { YEAR } from '../core/types.ts';
import { clamp } from '../core/hub.ts';
import { bell } from '../core/rand.ts';
import { adult, emit, feel, fixed, hhOf, living, R, roll, season, venue } from '../core/world.ts';
import { AT, CURES, LAW, PROB, PUSH, REM } from '../content/index.ts';
import { enact, undo } from './effect.ts';
import { folkOf, isIn, lately, pain, scopesOf, sev } from './gauge.ts';
import { bridgeSite, freeLots, streetSite, UNIT } from './land.ts';
import { REG_OF, support, verdict } from './politics.ts';
import { bump, has, type Action, type Issue } from './state.ts';

const LEVELS: Level[] = ['kin', 'school', 'market', 'work', 'ward', 'city'];
/** mấy việc cùng lúc, bao lâu thì xét kết quả (năm), nghĩ lại sau bao lâu */
const PACE: Record<Level, { hands: number; watch: number; cool: number }> = { person: { hands: 1, watch: 1, cool: 2 }, kin: { hands: 1, watch: 1, cool: 3 }, school: { hands: 1, watch: 1.5, cool: 4 }, market: { hands: 1, watch: 1, cool: 3 }, work: { hands: 1, watch: 1.5, cool: 4 }, ward: { hands: 2, watch: 2, cool: 4 }, city: { hands: 5, watch: 2, cool: 4 } };
const seedOf = (s: string): number => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h & 0xfffff; };
const NO = new Map<string, number>(), no = (s: string): number => { let x = NO.get(s); if (x === undefined) NO.set(s, (x = seedOf(s))); return x; };

/** lúc đầu ai cũng chỉ nghe đồn: mỗi thành phố một tin đồn khác nhau */
export const belief = (w: World, l: Level, prob: string, rem: string): Belief => { const T = (w.civ.bel[`${l}|${prob}`] ??= {}); return (T[rem] ??= { m: 0.1 + 0.32 * fixed(w, no(rem), no(prob), R.mind), n: 1, ev: -1 }); };
/** nơi này hợp với cách này tới đâu: có thật, cố định cho mỗi thành phố, và không ai biết. Đây là thứ mà vòng học dò ra */
export const fitOf = (w: World, rem: string): number => 0.2 + 1.9 * fixed(w, no(rem), 11, R.mind + 1);

// ---------- 1. nhận ra ----------
const speaker = (w: World, F: Person[], P: Problem): { p: Person; ev: number; share: number } | null => { let b: Person | null = null, s = -1, e = -1, n = 0, m = 0; for (const p of F) { if (!isIn(p, 'worker') && !isIn(p, 'boss') && !isIn(p, 'jobless') && !isIn(p, 'elder') && !isIn(p, 'parent')) continue; m++; const x = pain(w, p, P); if (x === -2) continue; n++; const k = p.tr.brave + p.tr.social + p.stress / 90 + (x >= 0 ? 0.6 : 0) + 0.4 * roll(w, p.id, R.mind, 910); if (k > s) { s = k; b = p; e = x; } } return b ? { p: b, ev: e, share: n / Math.max(1, m) } : null; };
/** trẻ con không đứng tên nêu chuyện của cả phố: người lớn trong nhà nói thay */
const voice = (w: World, p: Person): Person | undefined => (living(p) && adult(w, p) ? p : hhOf(w, p)?.who.map((i) => w.people[i]).find((q) => living(q) && adult(w, q)));
const notice = (w: World, l: Level, P: Problem, scope: string): void => {
  const c = w.civ, x = c.g[scope]?.[P.gauge], s = sev(P, x), F = l === 'kin' && s < 0.15 ? null : folkOf(w, scope); if (!F || !F.length) return;
  let how = '', who: Person | null = null, by: number[] = [], why: Why[] = [];
  for (const n of P.notice) {
    if (n.by === 'gripe') { const z = s > 0.02 || roll(w, no(P.id), R.mind, 911 + no(scope) % 97) < 0.2 ? speaker(w, F, P) : null; if (z && z.share >= n.share * (l === 'kin' ? 0.5 : 1)) { how = 'gripe'; who = z.p; if (z.ev >= 0) by.push(z.ev); why.push(['gripe', 1 + 3 * z.share, z.ev]); break; } }
    else if (n.by === 'count') { if (season(w.t) !== 0 && l === 'city') continue; const seen = (x ?? 0) * (1 + n.noise * (2 * roll(w, no(P.id), R.mind, 912) - 1)), clerk = F.find((p) => isIn(p, 'official')) ?? F.find((p) => adult(w, p)) ?? F[0]; if (sev(P, seen) > 0.16) { how = 'count'; who = clerk; why.push(['count', 1 + sev(P, seen), -1]); break; } }
    else { const E = lately(w, n.k, n.years, scope), need = l === 'city' ? Math.max(n.n, Math.ceil((n.n * w.alive.length) / 600)) : n.n; if (E.length >= need) { how = 'event'; by = E.slice(-3).reverse(); const G = F.filter((p) => adult(w, p)), m = w.log[by[0]].who.map((i) => voice(w, w.people[i])).find((p) => p); who = m ?? G[Math.floor(roll(w, no(P.id), R.mind, 913) * G.length)] ?? null; why.push(['often', E.length / n.n, by[0]]); break; } }
  }
  if (!how || !who || (s < 0.03 && how !== 'gripe')) return;
  // nói thật: vấn đề này có phần nào do một việc trước đây gây ra không
  const push = PUSH[P.gauge]; let worst = 0, src = -1, sid = ''; for (const m of c.mods) { const d = push[m.lever]; if (!d || m.ev <= 0 || w.t < m.at || (m.scope !== 'c' && m.scope !== scope)) continue; const k = d * (m.mul - 1 + m.add); if (k > worst && k > 0.03) { worst = k; src = m.ev; sid = m.src; } }
  if (src >= 0) { why.push(['sidefx', 1 + 6 * worst, src]); if (!by.includes(src)) by.push(src); if (sid[0] === 'a') { bump(w, `đẻ vấn đề ${l}`); const a = c.acts.find((q) => `a${q.id}` === sid); if (a && a.prob !== P.id) bump(w, `đẻ vấn đề mới ${l}`); } }
  if (!by.length) { const E = lately(w, P.from, 2, scope); if (E.length) by.push(E[E.length - 1]); }
  const quiet = l === 'kin', ev = quiet ? by[0] ?? -1 : emit(w, 'named', [who.id], scope[0] === 'o' ? w.orgs[Number(scope.slice(1))].at : who.at, why, by, Math.round(100 * s), `${P.id}|${scope}|${how}`);
  c.issues.push({ id: c.nIssue++, prob: P.id, level: l, scope: Number(scope.slice(1)) || 0, state: 'named', ev, t: w.t, sev0: s, track: [s], tried: [], now: '' }); if (!quiet) bump(w, `nêu ${l}`);
};
/** cấp dưới bó tay thì gửi đơn lên thành phố */
const petition = (w: World, is: Issue): void => {
  const c = w.civ, P = PROB[is.prob]; if (is.asked || !P.levels.includes('city') || is.level === 'kin') return; is.asked = true; bump(w, 'gửi đơn lên thành phố'); if (c.issues.some((x) => x.level === 'city' && x.prob === is.prob && x.state !== 'closed')) return;
  const s = sev(P, c.g.c?.[P.gauge]); if (s < 0.03) return; const F = folkOf(w, scopeOf(is)), z = speaker(w, F, P)?.p ?? F.find((p) => adult(w, p)); if (!z) return;
  c.issues.push({ id: c.nIssue++, prob: P.id, level: 'city', scope: 0, state: 'named', ev: emit(w, 'named', [z.id], z.at, [['petition', 2, is.ev]], [is.ev], Math.round(100 * s), `${P.id}|c|petition`), t: w.t, sev0: s, track: [s], tried: [], now: '' }); bump(w, 'nêu city');
};
const scopeOf = (i: Issue): string => (i.level === 'city' ? 'c' : (i.level === 'kin' ? 'h' : i.level === 'ward' ? 'w' : 'o') + i.scope);

// ---------- 2. chọn ----------
const purseOf = (w: World, scope: string): number => { const n = Number(scope.slice(1)); return scope[0] === 'c' ? w.town.cash - 6 * (w.civ.n.spend ?? 0) : scope[0] === 'w' ? Math.min(w.town.cash * 0.25, 40 * 60) : scope[0] === 'h' ? w.hhs[n].money : venue(w, w.orgs[n].kind).income === 'public' ? w.town.cash * 0.15 : w.orgs[n].cash; };
export const priced = (w: World, r: Remedy, scope: string): number => r.cost * UNIT * (scope[0] === 'c' ? clamp(w.alive.length / 600, 0.5, 3.5) : scope[0] === 'w' ? 0.6 : scope[0] === 'h' ? 0.7 : 0.5) * (0.45 + 0.55 * w.civ.P);
export const allowed = (w: World, r: Remedy, scope: string): boolean => r.need.every((n) => {
  if ('tech' in n) return has(w, n.tech); if ('no' in n) return !has(w, n.no); if ('regime' in n) return n.regime.includes(w.civ.regime);
  if ('gauge' in n) { const x = w.civ.g[scope]?.[n.gauge] ?? 0; return (n.above === undefined || x > n.above) && (n.below === undefined || x < n.below); }
  return n.has === 'lot' ? freeLots(w).length > 0 : n.has === 'river' ? bridgeSite(w) >= 0 : n.has === 'wild' ? streetSite(w) >= 0 : true;
});
const running = (w: World, scope: string, rem: string): boolean => w.civ.acts.some((a) => a.on && a.rem === rem && a.scope === scope);
/** Thompson: ai cũng rút thử một con số từ niềm tin của mình rồi chọn cách cao nhất. Chưa thử thì niềm tin rộng, nên thỉnh thoảng cách lạ được chọn */
const choose = (w: World, is: Issue, scope: string): Remedy | null => {
  const c = w.civ, l = is.level, money = purseOf(w, scope), pool = (CURES.get(`${l}|${is.prob}`) ?? []).filter((r) => { if (r.id in LAW && r.id in c.laws) return false; const key = `${scope}|${r.id}`; return (c.cool[key] ?? 0) <= w.t && !running(w, scope, r.id) && priced(w, r, scope) <= Math.max(0, money) + (r.cost === 0 ? 1e9 : 0) && allowed(w, r, scope) && !(r.id in LAW && l !== 'city'); });
  if (!pool.length) return null;
  // chỉ để phép đo 2 đọc: đã chọn gì, và nếu bốc đều thì mỗi cách được chọn bao nhiêu
  const mark = (r: Remedy | null): Remedy | null => { if (r && pool.length > 1) { const k = `${Math.floor(w.t / YEAR / 20)}|${l}|${is.prob}`; bump(w, `chọn ${k}|${r.id}`); for (const x of pool) bump(w, `có ${k}|${x.id}`, 1 / pool.length); } return r; };
  if (c.mode === 'blind') return mark(pool[Math.floor(roll(w, is.id, R.mind, 920) * pool.length)]);
  let best: Remedy | null = null, s = 0.04; const who = is.level === 'city' ? 1 : 0;
  for (const r of pool) {
    const b = belief(w, l, is.prob, r.id), wide = 0.62 / Math.sqrt(b.n + 0.6), x = b.m + (bell(w.seed, no(r.id) + is.id * 13, R.mind + 2, w.t) - 0.5) * 2 * wide, cost = priced(w, r, scope) / Math.max(200, money), again = Math.min(0.5, 0.12 * (c.uses[`${scope}|${r.id}`] ?? 0));
    const yearly = r.upkeep ? (r.upkeep * UNIT * (l === 'city' ? 1 : 0.35)) / Math.max(400, l === 'city' ? c.bud.years.at(-1)?.in ?? 30000 : money * 4) : 0;
    const v = x - 0.22 * cost - 3 * yearly - again + who * 0.16 * support(w, r).net; if (v > s) { s = v; best = r; }
  }
  return mark(best);
};

// ---------- 3. làm ----------
const act = (w: World, is: Issue, r: Remedy, scope: string): void => {
  const c = w.civ, cost = priced(w, r, scope), n = Number(scope.slice(1)), P = PROB[is.prob], law = r.id in LAW;
  if (is.level === 'city') { const v = verdict(w, r, is); if (!v.ok) { c.cool[`${scope}|${r.id}`] = w.t + 3 * YEAR; is.track.push(sev(P, c.g[scope]?.[P.gauge])); return; } }
  if (scope[0] === 'h') { w.hhs[n].money -= cost; w.civ.ext.out += cost; } else if (scope[0] === 'o' && venue(w, w.orgs[n].kind).income !== 'public') { w.orgs[n].cash -= cost; c.ext.out += cost; } else { const direct = r.effects.some((e) => e.do === 'build' || e.do === 'road') ? 0.15 : 1; w.town.cash -= cost * direct; c.bud.out.schemes += cost * direct; c.ext.out += cost * direct; }
  const seen = c.acts.some((a) => a.rem === r.id && a.scope !== scope && a.t > w.t - 12 * YEAR && belief(w, is.level, is.prob, r.id).m > 0.3) ? belief(w, is.level, is.prob, r.id).ev : -1, last = is.tried[is.tried.length - 1];
  const boss = scope === 'c' ? w.town.mayor : scope[0] === 'o' ? w.orgs[n].owner : -1, F = folkOf(w, scope), lead = boss >= 0 && living(w.people[boss]) ? w.people[boss] : [...F].filter((p) => p.act !== 'jail').sort((a, b) => Number(adult(w, b)) - Number(adult(w, a)) || b.tr.duty + b.tr.social - a.tr.duty - a.tr.social)[0]; if (!lead) return;
  const why: Why[] = [['belief', 1 + 2 * Math.max(0, belief(w, is.level, is.prob, r.id).m), belief(w, is.level, is.prob, r.id).ev]]; if (seen >= 0) why.push(['copy', 2, seen]); if (last && last.got < 0.1) why.push(['retry', 1.5, w.civ.acts.find((a) => a.rem === last.id && a.scope === scope)?.ev ?? -1]); if (scope === 'c' && c.head?.vow === is.prob) why.push(['vow', 2, c.head.ev]);
  const kin = is.level === 'kin', ev = emit(w, kin ? 'own' : 'act', [lead.id], scope[0] === 'o' ? w.orgs[n].at : scope[0] === 'h' ? w.hhs[n].home : -1, why, is.ev >= 0 ? [is.ev] : [], cost, `${r.id}|${scope}|${is.prob}`), at = w.t + Math.round(r.delay * YEAR), a: Action = { id: c.acts.length ? c.acts[c.acts.length - 1].id + 1 : 1, rem: r.id, issue: is.id, prob: is.prob, scope, ev, t: w.t, at, paid: cost, on: true, luck: fitOf(w, r.id), posts: [], units: [], sites: [], before: long(w, is), peers: base(w, is), due: w.t + Math.round((r.delay + PACE[is.level].watch) * YEAR), done: false };
  c.acts.push(a); c.uses[`${scope}|${r.id}`] = (c.uses[`${scope}|${r.id}`] ?? 0) + 1; is.state = 'doing'; is.now = r.id; bump(w, `làm ${is.level}`);
  if (law) { for (const x of LAW[r.id].excludes) if (x in c.laws) repeal(w, x, ev); c.laws[r.id] = { ev, t: w.t, act: a.id }; }
  const x = { src: `a${a.id}`, ev, scope: scope[0] === 'c' ? 'c' : scope, at, act: a, fit: (i: number) => (i === 0 || r.effects.length === 1 ? a.luck : 0.5 + 0.5 * a.luck) }; enact(w, r.effects, { ...x, side: false }); enact(w, r.side, { ...x, side: true });
};
export const repeal = (w: World, id: string, ev: number): void => { const c = w.civ, L = c.laws[id]; if (!L) return; delete c.laws[id]; c.mods = c.mods.filter((m) => m.src !== `l:${id}`); const a = c.acts.find((x) => x.id === L.act); if (a?.on) undo(w, a); emit(w, 'repeal', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, [], [ev, L.ev], 0, `${id}|c`); bump(w, 'bỏ luật'); };

// ---------- 4. đo lại, 5. nhớ ----------
/** nơi giữ sổ kỹ thì so với cả ba năm qua, nơi giữ sổ kém chỉ nhớ năm vừa rồi, nên hay tưởng việc tự đỡ là do mình */
const long = (w: World, is: Issue): number => { const b = is.level === 'city' ? REG_OF(w).blur : 0.4, t = is.track; return b * level(is) + (1 - b) * (t.reduce((a, x) => a + x, 0) / Math.max(1, t.length)); };
const level = (is: Issue): number => { const t = is.track.slice(-4); return t.reduce((a, b) => a + b, 0) / Math.max(1, t.length); };
const base = (w: World, is: Issue): number => { const b = w.civ.base[`${is.level}|${is.prob}`] ?? [], t = b.slice(-3); return t.reduce((a, x) => a + x, 0) / Math.max(1, t.length); };
const judge = (w: World, a: Action, is: Issue): void => {
  const c = w.civ, l = is.level, now = level(is), r = REM[a.rem], ref = Math.max(0.15, a.before); let got = (a.before - now) / ref; a.done = true;
  // so với nơi không làm gì: cả thành phố cùng khá lên thì không phải công của cách này. Cấp thành phố không có ai để so nên dễ nhầm hơn
  if (l !== 'city') got -= clamp((a.peers - base(w, is)) / Math.max(0.15, a.peers), -0.6, 0.6) * 0.7;
  const mates = c.acts.filter((x) => x !== a && x.scope === a.scope && x.prob === a.prob && x.on && Math.abs(x.t - a.t) < 2 * YEAR); if (mates.length) got *= Math.max(0.35, belief(w, l, a.prob, a.rem).m) / (Math.max(0.35, belief(w, l, a.prob, a.rem).m) + mates.reduce((s, x) => s + Math.max(0.35, belief(w, l, a.prob, x.rem).m), 0)) * 1.3;
  const blur = l === 'city' ? REG_OF(w).blur : 0.3, said = clamp(got + blur * 0.5 * (2 * roll(w, a.id, R.mind, 930) - 1), -1, 1), k = said > 0.2 ? 'worked' : said < -0.02 ? 'failed' : 'meh', true_ = got > 0.15;
  bump(w, `${k} ${l}`); bump(w, `thử ${l}|${a.prob}|${a.rem}`); bump(w, `đỡ ${l}|${a.prob}|${a.rem}`, got); if ((k === 'worked') !== true_ && k !== 'meh') bump(w, 'học nhầm'); is.tried.push({ id: a.rem, t: a.t, got: Math.round(said * 100) / 100 });
  const F = folkOf(w, a.scope), who = l === 'city' && w.town.mayor >= 0 ? [w.town.mayor] : F.slice(0, 1).map((p) => p.id), ev = l === 'kin' ? a.ev : emit(w, k, who, a.scope[0] === 'o' ? w.orgs[Number(a.scope.slice(1))].at : -1, a.sites.length ? [['built', 1.5, -1]] : [], [a.ev], Math.round(said * 100), `${a.rem}|${a.scope}|${a.prob}`);
  if (c.mode === 'learn') { const b = belief(w, l, a.prob, a.rem), g = l === 'kin' ? 0.35 : 1; b.m += ((said - b.m) * g) / (b.n * 0.7 + g); b.n = Math.min(l === 'kin' ? 16 : 6, b.n + g); if (k !== 'meh' || b.ev < 0) b.ev = ev; }
  // chuyện này cũng rơi vào lòng người: làm được thì nguôi, làm hỏng thì giận người ký
  if (l === 'city') { const P = PROB[a.prob]; c.appr = clamp(c.appr + (k === 'worked' ? 7 : k === 'failed' ? -9 : -2), 0, 100); if (k === 'failed') { w.town.anger = Math.min(100, w.town.anger + 12); w.town.angerEv = ev; } for (const p of F) if (pain(w, p, P) !== -2 && roll(w, p.id, R.mind, 931) < 0.3) feel(w, p, ev, k === 'worked' ? 1 : -1, 12); }
  if (c.mode === 'learn' && (k === 'failed' || (k === 'meh' && r.upkeep > 40))) { c.cool[`${a.scope}|${a.rem}`] = w.t + PACE[l].cool * YEAR * (1 + 0.5 * (c.uses[`${a.scope}|${a.rem}`] ?? 1)); if ((r.undo && !process.env.KBO) || l === 'kin') { if (l !== 'kin') { emit(w, 'repeal', who, -1, [], [ev], 0, `${a.rem}|${a.scope}`); bump(w, 'bỏ cách chữa'); } undo(w, a); } } else c.cool[`${a.scope}|${a.rem}`] = w.t + PACE[l].cool * YEAR;
  is.state = 'watch'; is.now = '';
};
/** cách chữa đã xong việc mà còn tốn tiền, hay chính nó đang làm nặng một chuyện khác hơn cả chuyện nó chữa: có người đòi bỏ */
const is0 = (L: Issue[], a: Action): number => L.find((x) => x.id === a.issue)?.tried.findLast((x) => x.id === a.rem)?.got ?? 0;
const review = (w: World): void => {
  const c = w.civ; let n = 0;
  for (const a of c.acts) {
    if (!a.on || !a.done || a.scope !== 'c' || w.t - a.t < 6 * YEAR || n >= 1) continue; const r = REM[a.rem], P = PROB[a.prob], s = sev(P, c.g.c?.[P.gauge]); if (!r.undo && w.t - a.t < 30 * YEAR) continue;
    let hurt = 0, hid = -1; for (const is of c.issues) { if (is.state === 'closed' || is.level !== 'city' || is.prob === a.prob) continue; const push = PUSH[PROB[is.prob].gauge]; for (const m of c.mods) if (m.src === `a${a.id}`) { const d = push[m.lever]; if (d && d * (m.mul - 1 + m.add) > 0.03) { const x = level(is) * d * (m.mul - 1 + m.add) * 2.5; if (x > hurt) { hurt = x; hid = is.ev; } } } }
    const poor = sev(PROB['empty-purse'], c.g.c?.purse), good = Math.max(0, is0(c.issues, a)) * a.before, paid = r.upkeep > 0 && !(a.rem in LAW), idle = paid && s < 0.04 ? 0.004 + 0.25 * poor : paid && poor > 0.5 ? 0.3 * poor * Math.max(0, 1 - 2 * good) : 0; if (roll(w, a.id, R.mind, 940) > 0.3 * (Math.max(0, hurt - 1.5 * good) + idle)) continue; n++; emit(w, 'repeal', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, hurt > idle ? [['sidefx', 1 + hurt, hid]] : [[s < 0.04 ? 'done' : 'empty', 2, s < 0.04 ? -1 : c.issues.find((x) => x.prob === 'empty-purse' && x.state !== 'closed')?.ev ?? -1]], [a.ev], 0, `${a.rem}|c`); bump(w, 'bỏ cách chữa'); undo(w, a);
  }
};

/** mỗi mùa một lượt cho mọi cấp */
export const learnTick = (w: World): void => {
  const c = w.civ; if (c.mode === 'off') return;
  const by = new Map<string, Issue[]>(); for (const is of c.issues) if (is.state !== 'closed') { const k = scopeOf(is); (by.get(k) ?? by.set(k, []).get(k)!).push(is); }
  for (const is of c.issues) { if (is.state === 'closed') continue; const k = scopeOf(is), g = c.g[k]; if (!g) { is.state = 'closed'; for (const a of c.acts) if (a.issue === is.id && a.on) undo(w, a); continue; } is.track.push(sev(PROB[is.prob], g[PROB[is.prob].gauge])); if (is.track.length > 12) is.track.shift(); }
  for (const a of c.acts) { if (a.done || w.t < a.due) continue; const is = c.issues.find((x) => x.id === a.issue); if (!is || is.state === 'closed') { a.done = true; continue; } if (a.sites.some((s) => c.sites.some((x) => x.id === s))) { a.due = w.t + YEAR; if (w.t - a.t < 8 * YEAR) continue; } judge(w, a, is); }
  for (const is of c.issues) if (is.state !== 'closed' && is.state !== 'doing' && w.t - is.t > YEAR && is.track.slice(-4).every((x) => x < 0.05)) { is.state = 'closed'; const ok = is.tried.filter((x) => x.got > 0.15); if (is.level !== 'kin') { bump(w, ok.length ? `tự chữa được ${is.level}` : `tự hết ${is.level}`); emit(w, 'solved', [], -1, ok.length ? [] : [['luck', 1.5, -1]], [ok.length ? c.acts.find((a) => a.rem === ok[0].id && a.issue === is.id)?.ev ?? is.ev : is.ev], (w.t - is.t) / YEAR, `${is.prob}|${scopeOf(is)}`); } }
  for (const l of LEVELS) for (const k of scopesOf(w, l)) {
    const open = by.get(k) ?? []; if (l === 'kin' && (roll(w, Number(k.slice(1)), R.mind, 950) > 0.4 || w.hhs[Number(k.slice(1))].leaving > -2)) continue;
    for (const P of AT[l]) if (!open.some((x) => x.prob === P.id && x.state !== 'closed') && open.filter((x) => x.state !== 'closed').length < (l === 'city' ? 14 : l === 'kin' ? 2 : 4)) { const n0 = c.issues.length; notice(w, l, P, k); if (c.issues.length > n0) open.push(c.issues[n0]); }
    const busy = open.filter((x) => x.state === 'doing').length; if (busy >= PACE[l].hands) continue;
    const ready = open.filter((x) => x.state === 'named' || x.state === 'watch').filter((x) => level(x) > 0.08 && w.t - x.t > 0.2 * YEAR).map((x) => ({ x, s: level(x) + (l === 'city' ? care(w, x) : 0) + 0.25 * roll(w, x.id, R.mind, 951) - (x.tried.length > 3 ? 0.15 : 0) })).sort((a, b) => b.s - a.s)[0]; if (!ready) continue;
    const r = choose(w, ready.x, k); if (r) act(w, ready.x, r, k); else if (l !== 'kin') { if (!ready.x.stuck) { ready.x.stuck = true; bump(w, `bó tay ${l}`); } petition(w, ready.x); }
  }
  if (c.mode === 'learn' && !process.env.KBO) review(w);
  if (c.issues.length > 600) c.issues = c.issues.filter((x) => x.state !== 'closed'); if (c.acts.length > 900) c.acts = c.acts.filter((a) => a.on || !a.done);
  for (const a of c.acts) if (a.on && a.done && a.scope[0] === 'h' && w.t - a.t > 5 * YEAR) undo(w, a);
};
/** người đứng đầu lo chuyện mình hứa và chuyện phe mình đau */
const care = (w: World, is: Issue): number => { const c = w.civ, h = c.head; return (h?.vow === is.prob ? 0.35 : 0) + (h && h.bloc >= 0 && support(w, null, is.prob).mine ? 0.15 : 0); };
/** tiền nuôi các cách chữa đang chạy, mỗi ngày */
export const upkeepDay = (w: World): void => { const c = w.civ, share = (y: number): void => { c.pot += y * 0.75; c.ext.out += y * 0.25; }; for (const a of c.acts) { if (!a.on || w.t < a.at) continue; const r = REM[a.rem]; if (!r.upkeep) continue; const n = Number(a.scope.slice(1)), x = (r.upkeep * UNIT * (a.scope[0] === 'c' ? clamp(w.alive.length / 600, 0.5, 3.5) : 0.35)) / 12 * (0.45 + 0.55 * c.P); if (a.scope[0] === 'o' && venue(w, w.orgs[n].kind).income !== 'public') { if (!w.orgs[n].dead) { w.orgs[n].cash -= x; share(x); } } else if (a.scope[0] === 'h') { w.hhs[n].money -= x * 0.5; share(x * 0.5); } else { w.town.cash -= x; c.bud.out.schemes += x; share(x); } } };
