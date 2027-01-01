// VÒNG HỌC, một bộ mã cho mọi cấp: có người khổ → có người nêu → chọn một cách theo niềm tin, tiền, phe → làm → đo lại → nhớ → người khác bắt chước.
// Không ai trong thành phố biết cách nào hiệu quả. Tác dụng thật nằm ở effect.ts; ở đây chỉ có niềm tin.
import type { Belief, Level, Problem, Remedy } from '../../schema.ts';
import type { Person, Why, World } from '../core/types.ts';
import { YEAR } from '../core/types.ts';
import { clamp } from '../core/hub.ts';
import { bell } from '../core/rand.ts';
import { adult, emit, feel, fixed, hhOf, living, R, roll, season, tagged, venue } from '../core/world.ts';
import { AT, CURES, LAW, PROB, PUSH, REM } from '../content/index.ts';
import { COMMON, FAR } from '../content/far.ts';
import { enact, undo } from './effect.ts';
import { folkOf, isIn, lately, levelOf, pain, scopesOf, sev, WARDLY } from './gauge.ts';
import { bridgeSite, freeLots, streetSite, UNIT } from './land.ts';
import { rootOf, ROOTS } from './root.ts';
import { REG_OF, support, verdict } from './politics.ts';
import { bump, has, relever, type Action, type Issue } from './state.ts';

/** núm vặn của phép thử: tắt từng số hạng để xem nó đang làm gì. Ván thật để trống, mọi số lấy ở chỗ dùng */
export const KNOB: Record<string, number> = {}, TRUTH: Record<string, number> = {};
const kn = (k: string, x: number): number => KNOB[k] ?? x;
const drops = (w: World): boolean => (w.civ.mode === 'learn' ? kn('drop', 1) : kn('drop', 0)) > 0;
const LEVELS: Level[] = ['kin', 'school', 'market', 'work', 'ward', 'city'];
/** mấy việc cùng lúc, bao lâu thì xét kết quả (năm), nghĩ lại sau bao lâu */
const PACE: Record<Level, { hands: number; watch: number; cool: number }> = { person: { hands: 1, watch: 1, cool: 2 }, kin: { hands: 1, watch: 1, cool: 3 }, school: { hands: 1, watch: 1.5, cool: 4 }, market: { hands: 1, watch: 1, cool: 3 }, work: { hands: 1, watch: 1.5, cool: 4 }, ward: { hands: 2, watch: 2, cool: 4 }, city: { hands: 3, watch: 2, cool: 4 } };
/** Một lần chấm nhiễu gấp hơn hai lần khác biệt thật giữa các cách (đo ở _tools/cham.py). Nên một lần thấy đỡ chỉ kéo niềm tin đi một phần sáu, không phải hơn nửa */
const TRUST = 5;
const seedOf = (s: string): number => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h & 0xfffff; };
const NO = new Map<string, number>(), no = (s: string): number => { let x = NO.get(s); if (x === undefined) NO.set(s, (x = seedOf(s))); return x; };

/** lúc đầu ai cũng chỉ nghe đồn: mỗi thành phố một tin đồn khác nhau */
export const belief = (w: World, l: Level, prob: string, rem: string): Belief => { const T = (w.civ.bel[`${l}|${prob}`] ??= {}); return (T[rem] ??= { m: 0.1 + 0.32 * fixed(w, no(rem), no(prob), R.mind), n: 1, ev: -1 }); };
/** Nối dấu hiệu với cách chữa: cùng là ít trẻ, nhưng dân kêu vì bận thì nhà trẻ từng ăn thua, kêu vì chưa gặp ai thì không. Chưa thử với dấu hiệu này bao giờ thì tạm tin theo kinh nghiệm chung */
const trust = (w: World, l: Level, prob: string, rem: string, sign = ''): Belief => { const g = belief(w, l, prob, rem); if (!sign || !kn('dau', 1)) return g; const s = w.civ.bel[`${l}|${prob}@${sign}`]?.[rem]; return s ? { ...g, m: (LEAN * g.m + s.n * s.m) / (LEAN + s.n), n: 0.5 * g.n + s.n, ev: s.ev } : g; };
const LEAN = 1.5;
/** dân kêu vì lẽ gì: hỏi chừng chín người đang khổ, mỗi người nói lẽ của đời mình. Cứ bốn người thì một người đổ cho lẽ đang được đồn. Chuyện sinh con thì người chưa có đôi ít lên tiếng hơn */
const signOf = (w: World, scope: string, prob: string, k: number): string => {
  const S = ROOTS[prob]; if (!S) return ''; const F = folkOf(w, scope).map((p) => rootOf(w, p, prob)).filter((x): x is string => x !== null), u = (i: number): number => roll(w, no(prob) + k, R.mind, 990 + i); if (F.length < 4) return '';
  const n: Record<string, number> = {}, mad = S[Math.floor(u(0) * S.length)]; for (let i = 0; i < 9; i++) { const r = u(3 * i + 1) < 0.25 ? mad : F[Math.floor(u(3 * i + 2) * F.length)]; if (r === 'lone' && u(3 * i + 3) > 0.35) continue; n[r] = (n[r] ?? 0) + 1; }
  let b = '', m = 0; for (const r of S) if ((n[r] ?? 0) > m) { m = n[r]; b = r; } return b;
};
/** đã thấy tận mắt cách này được việc chắc tới đâu: 0 mới là lời đồn, 1 là vài lần đều tốt. Càng chắc thì phe phái và chuyện 'dùng mãi rồi' càng ít nặng */
const proof = (b: Belief): number => kn('v2', 1) * clamp((b.m - 0.15) / 0.35, 0, 1) * clamp((b.n - 1) / 1.6, 0, 1);
// Cùng một cách chữa, đặt ở đâu, giờ nào, cho ai thì hợp là chuyện riêng của từng thành phố. Kiểu làm là một điểm trên vòng tròn 0..1; kiểu đúng của nơi này có thật, cố định, không ai biết.
// Làm bừa thì tác dụng rải đều từ 0,2 tới 2,1 lần. Người còn khổ kêu ca, nghe rồi chỉnh thì gần dần kiểu đúng.
const rightOf = (w: World, rem: string): number => fixed(w, no(rem), 11, R.mind + 1);
/** từ kiểu này sang kiểu đúng: đi hướng nào, xa bao nhiêu (-0,5..0,5) */
const gapOf = (w: World, rem: string, way: number): number => { const d = rightOf(w, rem) - way; return d - Math.round(d); };
export const fitOf = (w: World, rem: string, way: number): number => KNOB.fit ?? 2.1 - 3.8 * Math.abs(gapOf(w, rem, way));
/** lần này làm kiểu nào: biết rồi thì theo kiểu tốt nhất từng biết, chưa thì làm đại */
const wayFor = (w: World, l: Level, rem: string): number => (w.civ.mode === 'learn' ? w.civ.way[`${l}|${rem}`]?.x : undefined) ?? roll(w, no(rem), R.mind, 970 + (w.civ.uses[`way|${rem}`] ?? 0));

// ---------- 1. nhận ra ----------
/** việc này sinh ra chuyện khác: lần sau cân nhắc */
const blame = (w: World, a: Action, x: number): void => { const l: Level = a.scope === 'c' || a.pilot ? 'city' : a.scope[0] === 'w' ? 'ward' : a.scope[0] === 'h' ? 'kin' : levelOf(w, w.orgs[Number(a.scope.slice(1))]), b = belief(w, l, a.prob, a.rem); b.h = Math.min(1, (b.h ?? 0) + x); };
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
  if (src >= 0) { why.push(['sidefx', 1 + 6 * worst, src]); if (!by.includes(src)) by.push(src); if (sid[0] === 'a') { bump(w, `đẻ vấn đề ${l}`); const a = c.acts.find((q) => `a${q.id}` === sid); if (a && a.prob !== P.id) { bump(w, `đẻ vấn đề mới ${l}`); if (c.mode === 'learn' && kn('v2', 1)) blame(w, a, Math.min(0.4, 4 * worst)); } } }
  const sign = l === 'city' ? signOf(w, scope, P.id, c.nIssue) : ''; if (sign) why.push([`s-${sign}`, 1.6, -1]);
  if (!by.length) { const E = lately(w, P.from, 2, scope); if (E.length) by.push(E[E.length - 1]); }
  const quiet = l === 'kin', ev = quiet ? by[0] ?? -1 : emit(w, 'named', [who.id], scope[0] === 'o' ? w.orgs[Number(scope.slice(1))].at : who.at, why, by, Math.round(100 * s), `${P.id}|${scope}|${how}`);
  c.issues.push({ id: c.nIssue++, prob: P.id, level: l, scope: Number(scope.slice(1)) || 0, state: 'named', ev, t: w.t, sev0: s, track: [s], tried: [], now: '', ...(sign ? { sign } : {}) }); if (!quiet) bump(w, `nêu ${l}`);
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
const testing = (w: World, rem: string): boolean => w.civ.acts.some((a) => a.on && a.pilot === true && a.rem === rem);
const running = (w: World, scope: string, rem: string): boolean => w.civ.acts.some((a) => a.on && a.rem === rem && a.scope === scope);
/** luật chỉ có sẵn từ đầu, hay đã bỏ một lần là hết: không ai, không cấp nào đề xuất được */
export const barred = (w: World, id: string): boolean => LAW[id]?.given === true || id in w.civ.gone;
/** ghi lại lựa chọn khi nó thành việc thật, không phải khi mới nghĩ tới */
let drawn: (() => void) | null = null;
/** Thompson: ai cũng rút thử một con số từ niềm tin của mình rồi chọn cách cao nhất. Chưa thử thì niềm tin rộng, nên thỉnh thoảng cách lạ được chọn */
const choose = (w: World, is: Issue, scope: string): Remedy | null => {
  const c = w.civ, l = is.level, money = purseOf(w, scope), pool = (CURES.get(`${l}|${is.prob}`) ?? []).filter((r) => { if (r.id in LAW && (r.id in c.laws || barred(w, r.id))) return false; const key = `${scope}|${r.id}`; return (c.cool[key] ?? 0) <= w.t && !running(w, scope, r.id) && !(l === 'city' && testing(w, r.id)) && priced(w, r, scope) <= Math.max(0, money) + (r.cost === 0 ? 1e9 : 0) && allowed(w, r, scope) && !(r.id in LAW && l !== 'city'); });
  if (!pool.length) return null;
  // chỉ để phép đo 2 đọc: đã chọn gì, và nếu bốc đều thì mỗi cách được chọn bao nhiêu
  const mark = (r: Remedy | null): Remedy | null => { drawn = r && pool.length > 1 ? () => { const k = `${Math.floor(w.t / YEAR / 20)}|${l}|${is.prob}`; bump(w, `chọn ${k}|${r.id}`); for (const x of pool) bump(w, `có ${k}|${x.id}`, 1 / pool.length); } : null; return r; };
  if (c.mode === 'blind') return mark(pool[Math.floor(roll(w, is.id, R.mind, 920) * pool.length)]);
  if (l === 'city' && is.tried.length) { const x = signOf(w, scope, is.prob, is.id * 7 + is.tried.length); if (x) is.sign = x; }
  let best: Remedy | null = null, s = l === 'city' || l === 'ward' ? kn('san', -0.3) : 0.04; const who = is.level === 'city' ? 1 : 0;
  for (const r of pool) {
    const b = trust(w, l, is.prob, r.id, is.sign), tr = KNOB.oracle && l !== 'kin' ? TRUTH[`${l}|${is.prob}|${r.id}`] : undefined, wide = tr !== undefined ? 0 : l === 'kin' ? 0.62 / Math.sqrt(b.n + 0.6) : kn('wide', 0.33) * Math.sqrt((TRUST + 1) / (TRUST + b.n)), x = (tr !== undefined ? tr * (0.3 + 0.7 * fitOf(w, r.id, wayFor(w, l, r.id)) / 1.15) : b.m) + (bell(w.seed, no(r.id) + is.id * 13, R.mind + 2, w.t) - 0.5) * 2 * wide, cost = priced(w, r, scope) / Math.max(200, money), again = Math.min(0.5, kn('again', 0.12) * (c.uses[`${scope}|${r.id}`] ?? 0));
    const sure = l === 'kin' ? 0 : proof(b), yearly = r.upkeep ? (r.upkeep * UNIT * (l === 'city' ? 1 : 0.35)) / Math.max(400, l === 'city' ? c.bud.years.at(-1)?.in ?? 30000 : money * 4) : 0;
    const v = x - kn('cost', 0.22) * cost - kn('year', 3) * yearly - again * (1 - sure) + who * kn('bloc', 0.16) * support(w, r).net * (1 - 0.7 * sure) - (l === 'kin' ? 0 : kn('v2', 1) * kn('hai', 0.5) * (b.h ?? 0)); if (v > s) { s = v; best = r; }
  }
  return mark(best);
};

// ---------- 3. làm ----------
export const act = (w: World, is: Issue, r: Remedy, scope: string, from = -1): void => {
  const c = w.civ, pilot = is.level === 'city' && scope !== 'c', cost = priced(w, r, scope) * (pilot ? 0.5 : 1), n = Number(scope.slice(1)), P = PROB[is.prob], law = r.id in LAW && !pilot;
  if (is.level === 'city' && !pilot && !kn('ep', 0)) { const v = verdict(w, r, is); if (!v.ok) { c.cool[`${scope}|${r.id}`] = w.t + 3 * YEAR; is.track.push(sev(P, c.g[scope]?.[P.gauge])); return; } }
  if (scope[0] === 'h') { w.hhs[n].money -= cost; w.civ.ext.out += cost; } else if (scope[0] === 'o' && venue(w, w.orgs[n].kind).income !== 'public') { w.orgs[n].cash -= cost; c.ext.out += cost; } else { const direct = r.effects.some((e) => e.do === 'build' || e.do === 'road') ? 0.15 : 1; w.town.cash -= cost * direct; c.bud.out.schemes += cost * direct; c.ext.out += cost * direct; }
  const seen = c.acts.some((a) => a.rem === r.id && a.scope !== scope && a.t > w.t - 12 * YEAR && belief(w, is.level, is.prob, r.id).m > 0.3) ? belief(w, is.level, is.prob, r.id).ev : -1, last = is.tried[is.tried.length - 1];
  const boss = scope === 'c' ? w.town.mayor : scope[0] === 'o' ? w.orgs[n].owner : -1, F = folkOf(w, scope), lead = boss >= 0 && living(w.people[boss]) ? w.people[boss] : [...F].filter((p) => p.act !== 'jail').sort((a, b) => Number(adult(w, b)) - Number(adult(w, a)) || b.tr.duty + b.tr.social - a.tr.duty - a.tr.social)[0]; if (!lead) return;
  const B = trust(w, is.level, is.prob, r.id, is.sign), why: Why[] = [['belief', 1 + 2 * Math.max(0, B.m), B.ev]]; if (is.sign) why.push([`s-${is.sign}`, 1.6, -1]); if (seen >= 0) why.push(['copy', 2, seen]); if (last && last.got < 0.1) why.push(['retry', 1.5, w.civ.acts.find((a) => a.rem === last.id && a.scope === scope)?.ev ?? -1]); if (from >= 0) why.unshift(['pilot', 3, from]); if (scope === 'c' && c.head?.vow === is.prob) why.push(['vow', 2, c.head.ev]);
  const kin = is.level === 'kin', way = wayFor(w, is.level, r.id), ev = emit(w, kin ? 'own' : 'act', [lead.id], scope[0] === 'o' ? w.orgs[n].at : scope[0] === 'h' ? w.hhs[n].home : -1, why, (is.ev >= 0 ? [is.ev] : []).concat(from >= 0 ? [from] : []), cost, `${r.id}|${scope}|${is.prob}`), at = w.t + Math.round(r.delay * YEAR), a: Action = { id: c.acts.length ? c.acts[c.acts.length - 1].id + 1 : 1, rem: r.id, issue: is.id, prob: is.prob, scope, ev, t: w.t, at, paid: cost, on: true, way, luck: fitOf(w, r.id, way), posts: [], units: [], sites: [], before: pilot ? wardLevel(w, scope, is.prob) : long(w, is), peers: base(w, is), due: w.t + Math.round((r.delay + PACE[is.level].watch) * YEAR), done: false, ...(is.sign ? { sign: is.sign } : {}), ...(pilot ? { pilot } : {}) }; if (pilot) { a.peers = others(w, a); a.due -= 0.5 * YEAR; }
  drawn?.(); drawn = null; c.acts.push(a); c.uses[`way|${r.id}`] = (c.uses[`way|${r.id}`] ?? 0) + 1; c.uses[`${scope}|${r.id}`] = (c.uses[`${scope}|${r.id}`] ?? 0) + 1; if (!pilot) { is.state = 'doing'; is.now = r.id; } bump(w, `làm ${is.level}`);
  if (law) { for (const x of LAW[r.id].excludes) if (x in c.laws) repeal(w, x, ev); c.laws[r.id] = { ev, t: w.t, act: a.id }; }
  const x = { src: `a${a.id}`, ev, scope: scope[0] === 'c' ? 'c' : scope, at, act: a, fit: (i: number) => (i === 0 || r.effects.length === 1 ? a.luck : 0.5 + 0.5 * a.luck) }; enact(w, r.effects, { ...x, side: false }); enact(w, r.side, { ...x, side: true });
};
export const repeal = (w: World, id: string, ev: number): void => { const c = w.civ, L = c.laws[id]; if (!L) return; delete c.laws[id]; if (LAW[id].once) c.gone[id] = ev; c.mods = c.mods.filter((m) => m.src !== `l:${id}`); const a = c.acts.find((x) => x.id === L.act); if (a?.on) undo(w, a); emit(w, 'repeal', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, [], [ev, L.ev], 0, `${id}|c`); bump(w, 'bỏ luật'); };

// ---------- 4. đo lại, 5. nhớ ----------
/** nơi giữ sổ kỹ thì so với cả ba năm qua, nơi giữ sổ kém chỉ nhớ năm vừa rồi, nên hay tưởng việc tự đỡ là do mình */
const long = (w: World, is: Issue): number => { const b = is.level === 'city' ? REG_OF(w).blur : 0.4, t = is.track; return b * level(is) + (1 - b) * (t.reduce((a, x) => a + x, 0) / Math.max(1, t.length)); };
const level = (is: Issue): number => { const t = is.track.slice(-4); return t.reduce((a, b) => a + b, 0) / Math.max(1, t.length); };
const base = (w: World, is: Issue): number => { const b = w.civ.base[`${is.level}|${is.prob}`] ?? [], t = b.slice(-3); return t.reduce((a, x) => a + x, 0) / Math.max(1, t.length); };
const judge = (w: World, a: Action, is: Issue): void => {
  const c = w.civ, l = is.level, now = level(is), r = REM[a.rem], ref = Math.max(0.15, a.before); let got = (a.before - now) / ref; a.done = true;
  // so với nơi không làm gì: cả thành phố cùng khá lên thì không phải công của cách này. Cấp thành phố không có ai để so nên dễ nhầm hơn
  if (l !== 'city') got -= clamp((a.peers - base(w, is)) / Math.max(0.15, a.peers), -0.6, 0.6) * 0.7;
  if (a.pilot) got = apart(w, a, is); else if (l === 'city' && kn('troi', 1)) { const e = c.ease[a.prob]; if (e) got -= (e.m * e.n) / (e.n + 2); } // trừ phần mà mấy lần trước để yên nó cũng tự đỡ
  const mates = a.pilot ? [] : c.acts.filter((x) => x !== a && x.scope === a.scope && x.prob === a.prob && x.on && Math.abs(x.t - a.t) < 2 * YEAR); if (mates.length) got *= Math.max(0.35, belief(w, l, a.prob, a.rem).m) / (Math.max(0.35, belief(w, l, a.prob, a.rem).m) + mates.reduce((s, x) => s + Math.max(0.35, belief(w, l, a.prob, x.rem).m), 0)) * 1.3;
  // chưa rõ thì xem thêm một năm rồi hãy nói, lấy trung bình hai lần đo
  if (c.mode === 'learn' && kn('them', 0) && l !== 'kin') { if (a.more === undefined && got > -0.25 && got < 0.2) { a.more = got; a.done = false; a.due = w.t + YEAR; if (!a.pilot) is.state = 'watch'; bump(w, 'xem thêm một năm'); return; } if (a.more !== undefined) got = (got + a.more) / 2; }
  const blur = l === 'city' ? REG_OF(w).blur * (a.pilot ? 0.5 : 1) : 0.3, said = clamp(got + blur * 0.5 * (2 * roll(w, a.id, R.mind, 930) - 1), -1, 1), k = said > 0.2 ? 'worked' : said < -0.02 ? 'failed' : 'meh', true_ = got > 0.15;
  bump(w, `${k} ${l}`); bump(w, `thử ${l}|${a.prob}|${a.rem}`); bump(w, `đỡ ${l}|${a.prob}|${a.rem}`, got); a.got = said; if ((k === 'worked') !== true_ && k !== 'meh') bump(w, 'học nhầm'); is.tried.push({ id: a.rem, t: a.t, got: Math.round(said * 100) / 100 });
  const F = folkOf(w, a.scope), who = l === 'city' && w.town.mayor >= 0 ? [w.town.mayor] : F.slice(0, 1).map((p) => p.id), ev = l === 'kin' ? a.ev : emit(w, k, who, a.scope[0] === 'o' ? w.orgs[Number(a.scope.slice(1))].at : -1, a.sites.length ? [['built', 1.5, -1]] : [], [a.ev], Math.round(said * 100), `${a.rem}|${a.scope}|${a.prob}`);
  if (c.mode === 'learn') { const b = belief(w, l, a.prob, a.rem), g = l === 'kin' ? 0.35 : 1; b.m += ((said - b.m) * g) / (l === 'kin' ? b.n * 0.7 + g : TRUST + b.n); b.n = Math.min(16, b.n + g); if (k !== 'meh' || b.ev < 0) b.ev = ev; if (a.sign) { const T = (c.bel[`${l}|${a.prob}@${a.sign}`] ??= {}), s = (T[a.rem] ??= { m: 0, n: 0, ev }); s.n = Math.min(8, s.n + 1); s.m += (said - s.m) / s.n; s.ev = ev; } }
  // chuyện này cũng rơi vào lòng người: làm được thì nguôi, làm hỏng thì giận người ký
  if (l === 'city') { const P = PROB[a.prob]; c.appr = clamp(c.appr + (k === 'worked' ? 7 : k === 'failed' ? -9 : -2), 0, 100); if (k === 'failed') { w.town.anger = Math.min(100, w.town.anger + 12); w.town.angerEv = ev; } for (const p of F) if (pain(w, p, P) !== -2 && roll(w, p.id, R.mind, 931) < 0.3) feel(w, p, ev, k === 'worked' ? 1 : -1, 12); }
  if (a.pilot) { verdictOf(w, a, is, k, ev); return; }
  // Một lần chấm chỉ đáng tin một phần mười (đo ở _tools/cham.py), nên chấm hỏng thì chỉnh cách làm chứ không gỡ. Gỡ là việc của `weed`, vì lẽ ai cũng thấy
  if (kn('giu', 1) && (c.mode === 'learn' || drops(w)) && l !== 'kin') c.cool[`${a.scope}|${a.rem}`] = w.t + PACE[l].cool * YEAR;
  else if (drops(w) && (k === 'failed' || (k === 'meh' && r.upkeep > 40))) { c.cool[`${a.scope}|${a.rem}`] = w.t + PACE[l].cool * YEAR * (1 + 0.5 * (c.uses[`${a.scope}|${a.rem}`] ?? 1)); if (r.undo || l === 'kin') { if (l !== 'kin') { emit(w, 'repeal', who, -1, [], [ev], 0, `${a.rem}|${a.scope}`); bump(w, 'bỏ cách chữa'); } undo(w, a); } } else c.cool[`${a.scope}|${a.rem}`] = w.t + PACE[l].cool * YEAR;
  is.state = 'watch'; is.now = '';
};
// ---------- cải thiện: nghe người còn khổ, chỉnh cách làm ----------
/** mỗi nửa năm, việc nào còn người khổ thì có người chỉ ra chỗ chưa ổn. Lệch nhiều thì ai cũng thấy, gần đúng rồi thì lời kêu trái nhau. Chỉnh hướng nào thì ghi lại, lần sau và nơi khác làm luôn theo kiểu ấy */
const tune = (w: World): void => {
  const c = w.civ; if (c.mode !== 'learn' || !kn('chinh', 1)) return;
  for (const a of c.acts) {
    if (!a.on || a.scope[0] === 'h' || w.t < Math.max(a.at, a.tunedAt ?? a.t) + (a.pilot ? 0.25 : 0.5) * YEAR || (a.tuned ?? 0) > 9) continue; const r = REM[a.rem], P = PROB[a.prob]; if (!r.effects.some((e) => e.do === 'lever')) continue;
    a.tunedAt = w.t; const F = folkOf(w, a.scope).filter((p) => adult(w, p) && pain(w, p, P) !== -2); if (!F.length) continue; const who = F[Math.floor(roll(w, a.id, R.mind, 980) * F.length)], g = gapOf(w, a.rem, a.way), l: Level = a.scope === 'c' || a.pilot ? 'city' : a.scope[0] === 'w' ? 'ward' : levelOf(w, w.orgs[Number(a.scope.slice(1))]);
    const heard = 0.5 + 0.42 * clamp(Math.abs(g) / 0.15, 0, 1), dir = (roll(w, a.id, R.mind, 981) < heard ? 1 : -1) * Math.sign(g), n = (a.tuned = (a.tuned ?? 0) + 1), x = a.way + dir * Math.max(0.03, 0.2 / (1 + 0.3 * n));
    a.way = x - Math.floor(x); refit(w, a, fitOf(w, a.rem, a.way)); c.way[`${l}|${a.rem}`] = { x: a.way, n: (c.way[`${l}|${a.rem}`]?.n ?? 0) + 1 }; bump(w, `chỉnh ${l}`);
    if (l !== 'kin') emit(w, 'tweak', [who.id], a.scope[0] === 'o' ? w.orgs[Number(a.scope.slice(1))].at : who.at, [['gripe', 1 + who.stress / 60, pain(w, who, P)]], [a.ev], n, `${a.rem}|${a.scope}|${a.prob}`);
  }
};
/** đổi hệ số hợp của một việc đang chạy: nhân lại đúng những hằng số nó đã vặn */
const refit = (w: World, a: Action, k: number): void => {
  const L = REM[a.rem].effects, old = a.luck, part = (i: number, x: number) => (i === 0 || L.length === 1 ? x : 0.5 + 0.5 * x), M = w.civ.mods.filter((m) => m.src === `a${a.id}` && !m.side); let j = 0; a.luck = k;
  L.forEach((e, i) => { if (e.do !== 'lever') return; const m = M[j++]; if (!m) return; const f = part(i, k) / part(i, old); m.mul = 1 + (m.mul - 1) * f; m.add *= f; }); relever(w);
};
// ---------- thử ở một khu trước ----------
/** cách này làm riêng được trong một khu không, và vấn đề ấy có đếm được theo khu không */
const local = (r: Remedy, P: Problem): boolean => WARDLY.gauges.has(P.gauge) && r.effects.every((e) => e.do === 'gather' || (e.do === 'lever' && WARDLY.levers.has(e.lever)));
const wardLevel = (w: World, k: string, prob: string): number => { const t = (w.civ.wt[`${k}|${prob}`] ?? []).slice(-4); return t.reduce((a, x) => a + x, 0) / Math.max(1, t.length); };
const others = (w: World, a: Action): number => { const S = scopesOf(w, 'ward').filter((k) => k !== a.scope && !w.civ.acts.some((x) => x.on && x.scope === k && x.prob === a.prob)); return S.length ? S.reduce((t, k) => t + wardLevel(w, k, a.prob), 0) / S.length : -1; };
/** chọn khu khổ nhất chưa thử gì. Khu khác đứng ngoài để so */
const trial = (w: World, is: Issue, r: Remedy): boolean => {
  const c = w.civ, P = PROB[is.prob], b = belief(w, 'city', is.prob, r.id); if (c.mode !== 'learn' || !kn('thu', 1) || !local(r, P) || b.n > 2.2 || level(is) > 0.85) return false;
  const S = scopesOf(w, 'ward').filter((k) => !c.acts.some((a) => a.on && a.scope === k && a.prob === is.prob)); if (S.length < 2) return false; const at = S.map((k) => ({ k, s: wardLevel(w, k, is.prob) + 0.1 * roll(w, no(k), R.mind, 960) })).sort((x, y) => y.s - x.s)[0]; if (at.s < 0.12) return false;
  act(w, is, r, at.k); bump(w, 'thử ở một khu'); return true;
};
/** khu làm thử đỡ hơn khu không làm bao nhiêu */
const apart = (w: World, a: Action, _is: Issue): number => { const now = wardLevel(w, a.scope, a.prob), o = others(w, a), mine = a.before - now, them = o < 0 || a.peers < 0 ? 0 : a.peers - o; return (mine - them) / Math.max(0.15, a.before); };
/** thử xong: được thì làm cho cả thành phố, không được thì gỡ. Khu nào cũng thấy tận mắt */
const verdictOf = (w: World, a: Action, is: Issue, k: string, ev: number): void => {
  const c = w.civ; undo(w, a); bump(w, `thử khu ${k}`); if (k === 'failed' && (belief(w, 'city', a.prob, a.rem).h ?? 0) > 0.2) { c.cool[`c|${a.rem}`] = w.t + 6 * YEAR; emit(w, 'repeal', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, [], [ev], 0, `${a.rem}|${a.scope}`); return; }
  const r = REM[a.rem]; if (is.state !== 'closed' && !running(w, 'c', a.rem) && priced(w, r, 'c') <= Math.max(0, purseOf(w, 'c')) && allowed(w, r, 'c') && makeRoom(w, is, r)) act(w, is, r, 'c', ev);
};
/** cách chữa đã xong việc mà còn tốn tiền, hay chính nó đang làm nặng một chuyện khác hơn cả chuyện nó chữa: có người đòi bỏ */
const is0 = (L: Issue[], a: Action): number => L.find((x) => x.id === a.issue)?.tried.findLast((x) => x.id === a.rem)?.got ?? 0;
const review = (w: World): void => {
  const c = w.civ; if (kn('v2', 1)) { weed(w); return; } let n = 0;
  for (const a of c.acts) {
    if (!a.on || !a.done || a.scope !== 'c' || w.t - a.t < 6 * YEAR || n >= 1) continue; const r = REM[a.rem], P = PROB[a.prob], s = sev(P, c.g.c?.[P.gauge]); if (!r.undo && w.t - a.t < 30 * YEAR) continue;
    let hurt = 0, hid = -1; for (const is of c.issues) { if (is.state === 'closed' || is.level !== 'city' || is.prob === a.prob) continue; const push = PUSH[PROB[is.prob].gauge]; for (const m of c.mods) if (m.src === `a${a.id}`) { const d = push[m.lever]; if (d && d * (m.mul - 1 + m.add) > 0.03) { const x = level(is) * d * (m.mul - 1 + m.add) * 2.5; if (x > hurt) { hurt = x; hid = is.ev; } } } }
    const poor = sev(PROB['empty-purse'], c.g.c?.purse), good = Math.max(0, is0(c.issues, a)) * a.before, paid = r.upkeep > 0 && !(a.rem in LAW), idle = paid && s < 0.04 ? 0.004 + 0.25 * poor : paid && poor > 0.5 ? 0.3 * poor * Math.max(0, 1 - 2 * good) : 0; if (roll(w, a.id, R.mind, 940) > 0.3 * (Math.max(0, hurt - 1.5 * good) + idle)) continue; n++; emit(w, 'repeal', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, hurt > idle ? [['sidefx', 1 + hurt, hid]] : [[s < 0.04 ? 'done' : 'empty', 2, s < 0.04 ? -1 : c.issues.find((x) => x.prob === 'empty-purse' && x.state !== 'closed')?.ev ?? -1]], [a.ev], 0, `${a.rem}|c`); bump(w, 'bỏ cách chữa'); undo(w, a);
  }
};

/** việc đã xong thì cứ để yên, trừ hai lẽ ai cũng hiểu: hai năm liền nó đẩy một chuyện khác nặng hơn phần nó đỡ, hay quỹ cạn thật và nó là thứ ít đáng tiền nhất */
const weed = (w: World): void => {
  const c = w.civ, poor = sev(PROB['empty-purse'], c.g.c?.purse), L = c.acts.filter((a) => a.on && a.done && !a.pilot && a.scope === 'c' && REM[a.rem].undo), good = (a: Action): number => Math.max(0, a.got ?? 0) * a.before, drop = (a: Action, why: Why[]): void => { emit(w, 'repeal', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, why, [a.ev], 0, `${a.rem}|c`); bump(w, `bỏ vì ${why[0][0]}`); bump(w, 'bỏ cách chữa'); undo(w, a); c.cool[`c|${a.rem}`] = w.t + 2 * YEAR; };
  let worst: Action | null = null, wx = 0, wid = -1;
  for (const a of L) {
    let hurt = 0, hid = -1; for (const is of c.issues) { if (is.state === 'closed' || is.level !== 'city' || is.prob === a.prob) continue; const push = PUSH[PROB[is.prob].gauge]; for (const m of c.mods) if (m.src === `a${a.id}`) { const d = push[m.lever]; if (d && d * (m.mul - 1 + m.add) > 0.03) { const x = level(is) * d * (m.mul - 1 + m.add) * 2.5; if (x > hurt) { hurt = x; hid = is.ev; } } } }
    a.bad = hurt > 1.5 * good(a) + 0.03 ? (a.bad ?? 0) + 0.25 : 0; if (a.bad >= 2 && hurt - good(a) > wx) { worst = a; wx = hurt - good(a); wid = hid; }
  }
  if (worst) { blame(w, worst, 0.3); drop(worst, [['sidefx', 1 + wx, wid]]); return; }
  if (poor > 0.4 && roll(w, -11, R.mind, 941) < 0.35) { const a = L.filter((x) => REM[x.rem].upkeep > 0 && !(x.rem in LAW)).sort((x, y) => (good(x) + 0.02) / REM[x.rem].upkeep - (good(y) + 0.02) / REM[y.rem].upkeep)[0]; if (a && good(a) < 0.35) drop(a, [['empty', 2, c.issues.find((x) => x.prob === 'empty-purse' && x.state !== 'closed')?.ev ?? -1]]); }
};

// ---------- có hạn người trông việc ----------
/** Chính sách nào cũng cần người trông. Toà thị chính ít người thì chỉ trông nổi chừng ấy việc: muốn thêm việc mới thì phải thôi một việc cũ. Đường, cầu, nhà xây xong thì thôi không tính. Luật cũng không tính: luật sống nhờ người tuân, không nhờ người trông */
export const deskOf = (w: World): number => { const n = (w.byTag.hall ?? []).reduce((s, i) => s + (w.orgs[w.places[i].org]?.posts.filter((p) => p.who >= 0).length ?? 0), 0); return kn('ban', clamp(Math.round(4 + n / 3), 4, 12)); };
const held = (w: World): Action[] => w.civ.acts.filter((a) => a.on && a.scope === 'c' && !a.pilot && !(a.rem in LAW) && REM[a.rem].undo);
/** thành phố tin việc này đang đỡ được bao nhiêu, trừ phần nó sinh chuyện */
const worth = (w: World, prob: string, rem: string, s: number, sign = ''): number => { const b = trust(w, 'city', prob, rem, sign); return b.m * Math.max(0.1, s) - 0.3 * (b.h ?? 0); };
/** còn chỗ thì thôi; hết chỗ thì bỏ việc đáng giá kém nhất, nếu việc mới đáng hơn. Bốc đại thì bỏ bừa một việc */
const makeRoom = (w: World, is: Issue, r: Remedy): boolean => {
  if (r.id in LAW || !r.undo) return true; const c = w.civ, L = held(w); if (L.length < deskOf(w)) return true; if (!drops(w)) return false;
  const old = L.filter((a) => a.done && w.t - a.t > 2 * YEAR); if (!old.length) return false; let out = old[0];
  if (c.mode === 'blind') out = old[Math.floor(roll(w, is.id, R.mind, 921) * old.length)]; else { for (const a of old) if (worth(w, a.prob, a.rem, a.before, a.sign) < worth(w, out.prob, out.rem, out.before, out.sign)) out = a; if (worth(w, out.prob, out.rem, out.before, out.sign) >= worth(w, is.prob, r.id, level(is), is.sign)) return false; }
  emit(w, 'repeal', w.town.mayor >= 0 ? [w.town.mayor] : [], -1, [['room', 2, is.ev]], [out.ev], 0, `${out.rem}|c`); bump(w, 'bỏ vì nhường chỗ'); bump(w, 'bỏ cách chữa'); undo(w, out); c.cool[`c|${out.rem}`] = w.t + 4 * YEAR; return true;
};
// ---------- nghe từ nơi khác ----------
/** Mỗi mùa có khi có tin: người mới dọn tới, báo, điện tín kể nơi khác đã làm gì với đúng chuyện mình đang khổ. Tin gộp từ nhiều nơi nên đáng hơn một lần tự chấm, nhưng cứ sáu tin thì một tin sai hẳn. Số của nơi khác đo từ các thành phố bốc đại (content/far.ts) */
const hearsay = (w: World): void => {
  const c = w.civ; if (c.mode !== 'learn' || !kn('bao', 1)) return; const come = c.recent.come?.at(-1) ?? -1, u = (k: number): number => roll(w, -12, R.mind, 985 + k);
  if (u(0) > 0.2 + (has(w, 'print') ? 0.15 : 0) + (has(w, 'newspaper') ? 0.15 : 0) + (has(w, 'telegraph') || has(w, 'radio') ? 0.15 : 0)) return;
  const open = c.issues.filter((x) => x.level === 'city' && x.state !== 'closed' && level(x) > 0.08); if (!open.length) return; const is = open[Math.floor(u(1) * open.length)], pool = (CURES.get(`city|${is.prob}`) ?? []).filter((r) => !barred(w, r.id) && allowed(w, r, 'c')); if (!pool.length) return;
  const r = pool[Math.floor(u(2) * pool.length)], b = belief(w, 'city', is.prob, r.id), real = FAR[`${is.prob}|${r.id}`] ?? COMMON, lie = u(3) < 1 / 6, said = clamp(lie ? COMMON - 1.5 * (real - COMMON) : real + 0.5 * (u(4) + u(5) - 1), -1, 1), g = 3;
  b.m += ((said - b.m) * g) / (TRUST + b.n + g - 1); b.n = Math.min(16, b.n + g); const teller = come >= 0 ? w.people[w.log[come].who[0]] : null, ev = emit(w, 'heard', teller && living(teller) ? [teller.id] : [], tagged(w, 'hall')[0] ?? -1, [['news', 1, come]], come >= 0 ? [is.ev, come] : [is.ev], Math.round(100 * said), `${r.id}|c|${is.prob}`); b.ev = ev; bump(w, lie ? 'nghe tin sai' : 'nghe tin');
};

// ---------- để yên thì sao ----------
/** Chuyện gì rồi cũng nguôi bớt. Lần nào thành phố để yên hai năm thì nhớ lại nó tự đỡ bao nhiêu, để sau này khỏi tưởng nhầm là công của mình */
const idle = (w: World): void => {
  const c = w.civ; for (const P of AT.city) {
    const b = (c.base[`city|${P.id}`] ?? []).slice(-4), now = b.reduce((a, x) => a + x, 0) / Math.max(1, b.length), e = (c.ease[P.id] ??= { m: 0, n: 0, t: -1, s: 0 });
    if (c.acts.some((a) => a.on && a.prob === P.id && a.scope === 'c' && w.t - a.t < 3 * YEAR)) { e.t = -1; continue; }
    if (e.t < 0) { if (now > 0.15) { e.t = w.t; e.s = now; } } else if (w.t - e.t >= 2 * YEAR) { e.n = Math.min(12, e.n + 1); e.m += ((e.s - now) / Math.max(0.15, e.s) - e.m) / e.n; e.t = -1; }
  }
};
/** mỗi mùa một lượt cho mọi cấp */
export const learnTick = (w: World): void => {
  const c = w.civ; if (c.mode === 'off') return; drawn = null;
  const by = new Map<string, Issue[]>(); for (const is of c.issues) if (is.state !== 'closed') { const k = scopeOf(is); (by.get(k) ?? by.set(k, []).get(k)!).push(is); }
  for (const is of c.issues) { if (is.state === 'closed') continue; const k = scopeOf(is), g = c.g[k]; if (!g) { is.state = 'closed'; for (const a of c.acts) if (a.issue === is.id && a.on) undo(w, a); continue; } is.track.push(sev(PROB[is.prob], g[PROB[is.prob].gauge])); if (is.track.length > 12) is.track.shift(); }
  for (const a of c.acts) { if (a.done || w.t < a.due) continue; const is = c.issues.find((x) => x.id === a.issue); if (!is || is.state === 'closed') { a.done = true; if (a.pilot) undo(w, a); continue; } if (a.sites.some((s) => c.sites.some((x) => x.id === s))) { a.due = w.t + YEAR; if (w.t - a.t < 8 * YEAR) continue; } judge(w, a, is); }
  tune(w); hearsay(w); idle(w);
  for (const is of c.issues) if (is.state !== 'closed' && is.state !== 'doing' && w.t - is.t > YEAR && is.track.slice(-4).every((x) => x < 0.05)) { is.state = 'closed'; const ok = is.tried.filter((x) => x.got > 0.15); if (is.level !== 'kin') { bump(w, ok.length ? `tự chữa được ${is.level}` : `tự hết ${is.level}`); emit(w, 'solved', [], -1, ok.length ? [] : [['luck', 1.5, -1]], [ok.length ? c.acts.find((a) => a.rem === ok[0].id && a.issue === is.id)?.ev ?? is.ev : is.ev], (w.t - is.t) / YEAR, `${is.prob}|${scopeOf(is)}`); } }
  for (const l of LEVELS) for (const k of scopesOf(w, l)) {
    const open = by.get(k) ?? []; if (l === 'kin' && (roll(w, Number(k.slice(1)), R.mind, 950) > 0.4 || w.hhs[Number(k.slice(1))].leaving > -2)) continue;
    for (const P of AT[l]) if (!open.some((x) => x.prob === P.id && x.state !== 'closed') && open.filter((x) => x.state !== 'closed').length < (l === 'city' ? 14 : l === 'kin' ? 2 : 4)) { const n0 = c.issues.length; notice(w, l, P, k); if (c.issues.length > n0) open.push(c.issues[n0]); }
    const busy = open.filter((x) => x.state === 'doing').length; if (busy >= (l === 'city' ? kn('tay', PACE.city.hands) : PACE[l].hands)) continue;
    const ready = open.filter((x) => (x.state === 'named' || x.state === 'watch') && !(l === 'city' && c.acts.filter((a) => a.on && a.pilot && a.issue === x.id).length >= 2)).filter((x) => level(x) > 0.08 && w.t - x.t > 0.2 * YEAR).map((x) => ({ x, s: level(x) + (l === 'city' ? care(w, x) : 0) + 0.25 * roll(w, x.id, R.mind, 951) - (x.tried.length > 3 ? 0.15 : 0) })).sort((a, b) => b.s - a.s)[0]; if (!ready) continue;
    const r = choose(w, ready.x, k); if (r) { if (!(l === 'city' && (trial(w, ready.x, r) || !makeRoom(w, ready.x, r)))) act(w, ready.x, r, k); } else if (l !== 'kin') { if (!ready.x.stuck) { ready.x.stuck = true; bump(w, `bó tay ${l}`); } petition(w, ready.x); }
  }
  if (drops(w) && kn('review', 1)) review(w);
  if (c.issues.length > 600) c.issues = c.issues.filter((x) => x.state !== 'closed'); if (c.acts.length > 900) c.acts = c.acts.filter((a) => a.on || !a.done);
  for (const a of c.acts) if (a.on && a.done && a.scope[0] === 'h' && w.t - a.t > 5 * YEAR) undo(w, a);
};
/** người đứng đầu lo chuyện mình hứa và chuyện phe mình đau */
const care = (w: World, is: Issue): number => { const c = w.civ, h = c.head; return (h?.vow === is.prob ? 0.35 : 0) + (h && h.bloc >= 0 && support(w, null, is.prob).mine ? 0.15 : 0); };
/** tiền nuôi các cách chữa đang chạy, mỗi ngày */
export const upkeepDay = (w: World): void => { const c = w.civ, share = (y: number): void => { c.pot += y * 0.75; c.ext.out += y * 0.25; }; for (const a of c.acts) { if (!a.on || w.t < a.at) continue; const r = REM[a.rem]; if (!r.upkeep) continue; const n = Number(a.scope.slice(1)), x = (r.upkeep * UNIT * (a.scope[0] === 'c' ? clamp(w.alive.length / 600, 0.5, 3.5) : 0.35)) / 12 * (0.45 + 0.55 * c.P); if (a.scope[0] === 'o' && venue(w, w.orgs[n].kind).income !== 'public') { if (!w.orgs[n].dead) { w.orgs[n].cash -= x; share(x); } } else if (a.scope[0] === 'h') { w.hhs[n].money -= x * 0.5; share(x * 0.5); } else { w.town.cash -= x; c.bud.out.schemes += x; share(x); } } };
