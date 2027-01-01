// Phát minh: người có tay nghề, đúng chỗ làm, đang có chuyện bức bách, ghép những thứ thành phố đã có thành thứ mới. Phần lớn lần thử là hỏng.
// Được rồi còn phải có người dùng: lan từng nhà, từng xưởng. Mới một phần người dùng thì mới có một phần tác dụng, cả mặt tốt lẫn mặt xấu.
import type { Invention } from '../../schema.ts';
import type { Person, Why, World } from '../core/types.ts';
import { YEAR } from '../core/types.ts';
import { clamp } from '../core/hub.ts';
import { ignite } from '../core/fire.ts';
import { help } from '../core/rescue.ts';
import { adult, age, emit, feel, fixed, hhOf, living, R, roll, tagged, venue } from '../core/world.ts';
import { FADES, INV, INVENTIONS } from '../content/index.ts';
import * as W from '../content/world/data-v2.mjs';
import { VENUES } from '../content/pieces.ts';
import { doOwn } from './effect.ts';
import { meets, PIECE } from './era.ts';
import { breakGround, tell, UNIT } from './land.ts';
import { bump, dropped, ext, has, lv, relever, type Mod, type Tech } from './state.ts';

/** cùng lúc nhiều nhất mấy món hỏng, vắng thợ mấy năm thì bắt đầu hỏng, mỗi mùa còn lại bao nhiêu (0,92 là chừng chín năm thì mất hẳn, đủ lâu để mở lại xưởng) */
const ROTTING = 3, IDLE = 2, FADE = 0.92;
/** đồ khó cỡ nào so với số lần thử `world` ghi: vặn số này là vặn nhịp đi qua các thời */
export const HARD = [6, 7, 8, 9, 10];
/** món đã dùng rộng thì có người cải tiến tiếp: khó dần theo đời, không bao giờ hết việc để nghĩ */
const better = (w: World): Invention[] => INVENTIONS.filter((x) => { const T = w.civ.tech[x.id]; return T && T.share > 0.9 && T.faded < 0.3 && T.gen < 9 && x.from.length > 0 && x.effects.some((e) => e.do === 'lever'); });
const OUT: Record<string, string[]> = { ...(W.OUT as Record<string, string[]>), ...FADES };
const NEWER: Record<string, string[]> = {}; for (const k in OUT) for (const o of OUT[k]) (NEWER[o] ??= []).push(k);
const owned = (w: World, f: string | string[]): boolean => (Array.isArray(f) ? f.some((x) => (w.civ.tech[x]?.share ?? 0) > 0.12) : (w.civ.tech[f]?.share ?? 0) > 0.12);
/** thứ nào ghép được ngay bây giờ */
export const ready = (w: World): Invention[] => INVENTIONS.filter((x) => !(x.id in w.civ.tech) && x.from.length > 0 && x.from.every((f) => owned(w, f)));
export const modsOf = (x: Invention, ev: number): Mod[] => { const o: Mod[] = []; for (const [list, side] of [[x.effects, false], [x.side, true]] as const) for (const e of list) if (e.do === 'lever') o.push({ src: `t:${x.id}`, ev, scope: 'c', lever: e.lever, mul: e.mul ?? 1, add: e.add ?? 0, k: 1, at: 0, side }); return o; };
/** chuyện bức bách trong phố: mức độ những vấn đề đang có người nêu */
const urge = (w: World, x: Invention): { s: number; ev: number } => { let s = 0, ev = -1; for (const is of w.civ.issues) if (is.state !== 'closed' && is.level !== 'kin' && x.need.includes(is.prob)) { const v = is.track[is.track.length - 1] ?? 0; if (v > s) { s = v; ev = is.ev; } } if (!s) for (const n of x.need) { const g = w.civ.n[`sev ${n}`] ?? 0; s = Math.max(s, g * 0.6); } return { s, ev }; };
/** Chỗ làm nào chạm tay vào thứ gì thì mới nghĩ ra được món thuộc thứ ấy. `world` chỉ ghi thẻ `make` cho cả ruộng lẫn xưởng, nên ở đây chia tiếp theo dòng nơi chốn: người làm ruộng nghĩ ra cách trồng và cái cối, không nghĩ ra thang máy */
const HANDS: Record<string, string[]> = { land: ['food'], craft: ['craft', 'move', 'power', 'home', 'food', 'word', 'health', 'rule'], desk: ['word', 'rule', 'power', 'craft'], build: ['home', 'move'] }, FARM = new Set(['windmill', 'sawmill', 'fertilizer', 'almanac']);
export const fitsTrade = (x: Invention, tag: string, line: string): boolean => (!x.who.tags?.length || x.who.tags.includes(tag) || (tag === 'works' && x.who.tags.includes('make'))) && (!(line in HANDS) || HANDS[line].includes(x.field) || (line === 'land' && FARM.has(x.id)));
/** ai nghĩ ra nổi: đúng chỗ làm, đủ học vấn, đủ năm nghề. Học vấn cả thành phố thời đầu còn thấp nên ngưỡng tính theo người giỏi nhất đang có */
const maker = (w: World, x: Invention, busy: Set<number>): Person | null => {
  let b: Person | null = null, s = 0; for (const i of w.alive) {
    const p = w.people[i]; if (p.org < 0 || busy.has(i) || age(w, p) > 72 || p.act === 'jail') continue; const k = w.orgs[p.org].kind; if (!fitsTrade(x, venue(w, k).tag, PIECE[k]?.line ?? '')) continue; if (p.edu < x.who.edu * 0.92 || p.exp < x.who.exp * 0.7) continue;
    const v = p.edu + p.tr.ambition * 0.8 + Math.min(0.5, p.exp / 30) + roll(w, i, R.org, 202); if (v > s) { s = v; b = p; }
  } return b;
};
export const inventTick = (w: World): void => {
  const c = w.civ, wit = clamp(lv(w, 'wit'), 0.6, 2.2) * clamp(0.8 + 0.2 * lv(w, 'learn'), 0.7, 1.6), size = clamp(w.alive.length / 700, 0.55, 2), busy = new Set(c.proj.map((p) => p.who));
  // nghĩ ra ý
  const slots = 1 + Math.round(1.5 * size); if (c.proj.length < slots) {
    const R0 = ready(w).concat(better(w)).filter((x) => !c.proj.some((p) => p.inv === x.id)); if (R0.length) { let sum = 0; const A = R0.map((x) => { const u = urge(w, x), v = (0.12 + u.s) * (0.35 + 1.3 * fixed(w, x.tries * 131 + x.id.length * 17 + x.id.charCodeAt(0), x.id.charCodeAt(1), R.mind + 5)) / (1 + 0.5 * Math.max(0, x.phase - c.idx - 1)) / (x.id in c.tech ? 6 * c.tech[x.id].gen : c.n[`từng có ${x.id}`] ? 0.4 : 1); sum += v; return { x, v, u }; }); if (roll(w, -7, R.org, 203) < clamp(0.12 + sum * 0.2, 0, 0.5) * wit) { let r = roll(w, -7, R.org, 204) * sum, pick = A[0]; for (const a of A) { r -= a.v; if (r <= 0) { pick = a; break; } } const p = maker(w, pick.x, busy); if (p) { const own = p.mem.filter((m) => m.v < 0).sort((a, b) => b.w - a.w)[0], why: Why[] = [['ambition', 1 + p.tr.ambition, p.trBy.ambition ?? -1]]; if (pick.u.ev >= 0) why.unshift(['need', 1 + 2 * pick.u.s, pick.u.ev]); else if (own && w.log[own.e].k !== 'low') why.unshift(['grief', 1.5, own.e]); const known = pick.x.from.flat().map((f) => c.tech[f]).filter((t) => t && t.ev > 0).sort((a, b) => b.t - a.t)[0]; const e = emit(w, 'idea', [p.id], p.at, why, [pick.u.ev, known?.ev ?? -1], 0, pick.x.id); c.proj.push({ inv: pick.x.id, who: p.id, ev: e, t: w.t, tries: 0, spent: 0, helped: false }); bump(w, 'ý tưởng'); } else bump(w, 'không ai đủ sức nghĩ'); } }
  }
  // thử
  for (const q of [...c.proj]) {
    const x = INV[q.inv], p = w.people[q.who], drop = () => { c.proj.splice(c.proj.indexOf(q), 1); }, T = c.tech[q.inv];
    if (!living(p) || p.org < 0) { // người nghĩ ra mất hay đi: đồng nghiệp thân nối tiếp, không có ai thì dở dang
      const mate = [...p.rel].filter(([, r]) => r.aff > 25).map(([i]) => w.people[i]).find((m) => living(m) && adult(w, m) && m.org >= 0 && m.edu >= x.who.edu * 0.8 && fitsTrade(x, venue(w, w.orgs[m.org].kind).tag, PIECE[w.orgs[m.org].kind]?.line ?? '')); if (mate && !busy.has(mate.id)) { q.ev = emit(w, 'idea', [mate.id, p.id], mate.at, [['heir', 2, q.ev]], [q.ev], q.tries, x.id); q.who = mate.id; busy.add(mate.id); bump(w, 'nối tiếp dở dang'); } else { drop(); bump(w, 'dở dang bỏ đó'); } continue;
    }
    const tries = roll(w, p.id, R.org, 205) < 0.7 ? 1 : 0; for (let k = 0; k < tries; k++) {
      const h = hhOf(w, p), o = w.orgs[p.org], cost = x.cost * UNIT * 0.35, pub = venue(w, o.kind).income === 'public'; if (pub ? w.town.cash > cost * 3 : o.cash > cost * 3) { if (pub) { w.town.cash -= cost; c.bud.out.schemes += cost; } else o.cash -= cost; ext(w, -cost); } else if (h.money > cost * 1.5) { h.money -= cost; ext(w, -cost); } else { q.helped = true; bump(w, 'hết tiền thử'); if (w.t - q.t > 8 * YEAR) drop(); break; }
      q.tries++; q.spent += cost; const luck = (wit * (0.7 + 0.6 * p.edu) * (1 + 0.06 * Math.min(14, q.tries))) / (x.tries * HARD[x.phase] * (T ? 1.2 + 0.5 * T.gen : c.n[`từng có ${x.id}`] ? 0.25 : 1));
      if (roll(w, p.id, R.org, 206 + k) < luck) { if (T) { T.gen++; const e = emit(w, 'improve', [p.id], o.at, [['skill', 1 + p.exp / 12, p.jobEv]], [q.ev], T.gen, x.id); feel(w, p, e, 1, 36); bump(w, 'cải tiến'); relever(w); } else succeed(w, x, p, q.ev, q.tries); drop(); break; }
      if (x.fail !== 'nothing' && roll(w, p.id, R.org, 216 + k) < 0.22) { const e = emit(w, 'fiasco', [p.id], p.at >= 0 ? p.at : o.at, [], [q.ev], q.tries, `${x.id}|${x.fail}`), pl = w.places[o.at]; bump(w, 'thử hỏng có chuyện'); feel(w, p, e, -1, 16); if (x.fail === 'fire' && roll(w, p.id, R.org, 226) < 0.35) ignite(w, pl, [['trial', 5, e]], [e], p.id); else if (x.fail === 'wound' && p.at >= 0 && !p.hurt && p.act !== 'patient' && p.act !== 'jail') { help(w, 'collapse', e, p.at, [{ p, sev: 0.18 + 0.5 * roll(w, p.id, R.org, 227) }]); break; } else if (x.fail === 'debt') { const l = 60 + 60 * roll(w, p.id, R.org, 228); h.money -= l; ext(w, -l); h.lossEv = e; } if (roll(w, p.id, R.org, 229) < 0.06) { drop(); bump(w, 'nản lòng bỏ'); break; } }
    }
  }
  rust(w); adopt(w); replace(w); crafts(w);
};
const succeed = (w: World, x: Invention, p: Person, idea: number, tries: number): void => {
  bump(w, `người nghĩ ${x.id}|${p.org >= 0 ? w.orgs[p.org].kind : '-'}`); // chỉ để phép kiểm nghề đọc lại
  const c = w.civ, e = emit(w, 'invent', [p.id], p.org >= 0 ? w.orgs[p.org].at : p.at, [['skill', 1 + p.exp / 12, p.jobEv], ['ambition', 1 + p.tr.ambition, p.trBy.ambition ?? -1]], [idea], tries, x.id); c.tech[x.id] = { ev: e, t: w.t, by: p.id, at: p.org >= 0 ? w.orgs[p.org].at : -1, share: x.user === 'city' && x.price === 0 ? 0.35 : 0.02, users: x.user === 'kin' ? [p.hh] : p.org >= 0 && x.user !== 'city' ? [p.org] : [], wait: x.user === 'city' && x.price > 0, faded: 0, gen: 1 };
  c.mods.push(...modsOf(x, e)); feel(w, p, e, 1, 70); hhOf(w, p).money += 120; ext(w, 120); w.civ.appr = clamp(c.appr + 1, 0, 100); bump(w, 'phát minh'); relever(w);
};
/** ai dùng: nhà giàu và người ham mới trước, rồi người ta nhìn nhau mà mua */
const adopt = (w: World): void => {
  const c = w.civ, H = w.hhs.filter((h) => h.who.length), O = w.orgs.filter((o) => !o.dead && o.posts.length); let moved = false; const lane = new Set(['make', 'works']);
  for (const id in c.tech) {
    const T = c.tech[id], x = INV[id]; if (T.share >= 1 || (T.idle ?? 0) > IDLE) continue; const was = T.share;
    if (x.user === 'city') { if (T.wait) { const cost = x.price * UNIT * clamp(w.alive.length / 900, 0.4, 2) * (0.45 + 0.55 * c.P); if (w.town.cash > cost * 1.25 + 4 * (c.n.spend ?? 0) && roll(w, T.by, R.org, 230) < 0.5) { w.town.cash -= cost; c.bud.out.works += cost; ext(w, -cost); T.wait = false; emit(w, 'took', w.town.mayor >= 0 ? [w.town.mayor] : [], tagged(w, 'hall')[0] ?? -1, [], [T.ev], cost, `${id}|city`); } else continue; } T.share = Math.min(1, T.share + 0.09); }
    else {
      const L: { id: number; cash: number; push: number; pay: (n: number) => void }[] = x.user === 'kin' ? H.map((h) => ({ id: h.id, cash: h.money, push: w.people[h.who[0]].tr.ambition, pay: (n: number) => { h.money -= n; } })) : O.filter((o) => { const v = venue(w, o.kind); return x.user === 'market' ? v.income === 'retail' : x.user === 'school' ? v.tag === 'teach' : lane.has(v.tag); }).map((o) => ({ id: o.id, cash: venue(w, o.kind).income === 'public' ? w.town.cash * 0.2 : o.cash, push: o.owner >= 0 ? w.people[o.owner].tr.ambition : 0.5, pay: (n: number) => { if (venue(w, o.kind).income === 'public') { w.town.cash -= n; c.bud.out.schemes += n; } else o.cash -= n; } })), put = (u: number): number => (x.user === 'kin' ? w.hhs[u].home : w.orgs[u].at);
      const set = new Set(T.users), pr = x.price * UNIT * 0.28 * (0.45 + 0.55 * c.P); let n = 0; T.users = T.users.filter((u) => L.some((q) => q.id === u));
      for (const q of L) { if (set.has(q.id)) { n++; continue; } if (q.cash < pr * 1.5) continue; if (roll(w, q.id, R.org, 231 + (x.tries * 37 + id.charCodeAt(0)) % 400) < (0.012 + 0.22 * was) * (0.5 + q.push)) { q.pay(pr); ext(w, -pr * 0.9); const m = w.people[T.by]; if (m && living(m)) hhOf(w, m).money += pr * 0.1; else ext(w, -pr * 0.1); T.users.push(q.id); n++; tell(w, { k: 'tech', at: w.t, ev: T.ev, id, building: w.places[put(q.id)].b, on: true }); if (x.user !== 'kin') for (const e of [...x.effects, ...x.side]) if (e.do === 'own') doOwn(w, e.what, `o${q.id}`, T.ev, null); } }
      T.share = L.length ? Math.max(Math.min(1, n / L.length), 0.02) : T.share; if (T.share > 0.93) { T.share = 1; T.users = []; tell(w, { k: 'tech', at: w.t, ev: T.ev, id, building: -1, on: true }); }
    }
    for (const k of [0.25, 0.75]) if (was < k && T.share >= k) { emit(w, 'took', T.by >= 0 && living(w.people[T.by]) ? [T.by] : [], T.at, [], [T.ev], Math.round(100 * T.share), id); } if (T.share !== was) moved = true;
  }
  for (const id in c.tech) { const N = NEWER[id]; if (!N) continue; let f = 0; for (const k of N) f = Math.max(f, c.tech[k]?.share ?? 0); if (c.tech[id].faded !== f) { const was = c.tech[id].faded; c.tech[id].faded = Math.max(was, f * 0.9); moved = true; if (was < 0.85 && c.tech[id].faded >= 0.85) tell(w, { k: 'tech', at: w.t, ev: c.tech[id].ev, id, building: -1, on: false }); } } if (moved) relever(w);
};
/** Máy phải có người biết giữ. Hơn nửa số thợ của nghề ấy đã đi, hay quỹ cạn lâu không ai trả tiền giữ, thì có món hỏng dần, rồi mất.
 *  Mất thợ tới đâu thì hỏng tới đó: người còn lại bỏ món khó nhất trước để giữ món cần nhất, và cùng lúc chỉ vài món hỏng. Không có chuyện cả thành phố quên hết trong một mùa. Thợ đông lại thì dựng lại được: còn sách, còn người nhớ */

const rust = (w: World): void => {
  const c = w.civ, crew = new Map<string, number>(); let moved = false; for (const i of w.alive) { const p = w.people[i]; if (p.org < 0 || p.exp < 2) continue; const k = w.orgs[p.org].kind; crew.set(k, (crew.get(k) ?? 0) + 1); }
  const empty = w.town.cash < 1.5 * (c.n.spend ?? 100); c.n.lean = empty ? (c.n.lean ?? 0) + 0.25 : Math.max(0, (c.n.lean ?? 0) - 0.25);
  const L: { id: string; hands: number; few: boolean; gap: number }[] = [];
  for (const id in c.tech) {
    const T = c.tech[id], x = INV[id]; if (!x.who.tags?.length || !x.from.length || T.faded > 0.5 || T.wait) continue; let hands = 0; for (const [k, n] of crew) if (fitsTrade(x, venue(w, k).tag, PIECE[k]?.line ?? '')) hands += n;
    T.peak = Math.max(hands, (T.peak ?? hands) * 0.98); const few = hands < 0.5 * T.peak && T.peak > 6; L.push({ id, hands, few, gap: few ? 1 - hands / (0.5 * T.peak) : x.user === 'city' && x.price > 0 && c.n.lean > 1.5 ? 0.25 : 0 });
  }
  const weak = L.filter((q) => q.gap > 0).sort((a, b) => INV[b.id].phase - INV[a.id].phase || INV[b.id].tries - INV[a.id].tries || (a.id < b.id ? -1 : 1)), going = new Set(weak.filter((q) => (c.tech[q.id].idle ?? 0) > 0).map((q) => q.id));
  weak.forEach((q, i) => { if (going.size < ROTTING && i < q.gap * weak.length) going.add(q.id); });
  for (const { id, hands, few } of L) {
    const T = c.tech[id], x = INV[id], dry = going.has(id); T.idle = dry ? (T.idle ?? 0) + 0.25 : Math.max(0, (T.idle ?? 0) - 0.5); if (T.idle <= IDLE) { if (!T.idle && T.rot !== undefined && T.share > 0.6) { emit(w, 'mended', [], T.at, [], [T.rot], 0, id); bump(w, 'dựng lại món đã hỏng'); T.rot = undefined; } continue; }
    if (T.share >= 1 && x.user !== 'city') T.users = (x.user === 'kin' ? w.hhs.filter((h) => h.who.length) : w.orgs.filter((o) => !o.dead && o.posts.length)).map((o) => o.id);
    if (T.rot === undefined) { T.rot = emit(w, 'decay', [], T.at, [few ? ['nohands', 2, c.recent.bust?.at(-1) ?? c.recent.outbreak?.at(-1) ?? c.recent.leave?.at(-1) ?? -1] : ['nomoney', 2, c.issues.find((q) => q.prob === 'empty-purse' && q.state !== 'closed')?.ev ?? -1]], [T.ev], Math.round((100 * hands) / Math.max(1, T.peak ?? 0)), id); bump(w, 'món hỏng dần'); }
    T.share *= FADE; T.users = T.users.filter((u) => roll(w, u, R.org, 260 + id.length) < FADE); moved = true; if (T.share < 0.05) { emit(w, 'lost2', [], T.at, [[few ? 'nohands' : 'nomoney', 2, T.rot]], [T.rot], 0, id); delete c.tech[id]; c.n[`từng có ${id}`] = 1; dropped(w, `t:${id}`); tell(w, { k: 'tech', at: w.t, ev: w.log.length - 1, id, building: -1, on: false }); bump(w, 'mất nghề'); }
  }
  if (moved) relever(w);
};
/** nơi chốn kiểu cũ đổi sang kiểu mới: từng nơi một, khi có tiền. Kiểu cũ và kiểu mới đứng cạnh nhau nhiều năm */
const replace = (w: World): void => {
  let n = 0; for (const o of w.orgs) {
    if (o.dead || n >= 2 || o.strike >= 0) continue; const now = PIECE[o.kind], pl = w.places[o.at]; if (pl.job >= 0) continue; const best = VENUES.filter((v) => v.line === now.line && v !== now && v.out.includes(now.def.kind) && meets(w, v.need)).at(-1); if (!best || roll(w, o.id, R.org, 240) > 0.07) continue; const pub = best.def.income === 'public' || best.def.income === 'none', cost = pub ? 900 : 700; if ((pub ? w.town.cash : o.cash) < cost * (pub ? 2.2 : 1.05)) continue; n++;
    const why = best.need.map((k) => w.civ.tech[k]?.ev ?? -1).filter((e) => e > 0), e = emit(w, 'site', o.owner >= 0 ? [o.owner] : [], o.at, [], why.length ? why.slice(-1) : [w.town.mayorEv], 0, 'convert'); // cùng kiểu toà thì chỉ sửa sang bên trong; khác kiểu thì phải dựng lại mặt tiền, ai ở trên lầu phải dọn đi
    const other = pl.b >= 0 && best.def.site !== pl.site; if (!breakGround(w, { step: other ? { op: 'convert', building: pl.b, kind: best.def.site as 'shop' } : null, place: o.at, kind: best.def.kind, client: pub ? -1 : -10 - o.id, own: pl.own, ev: e, cost })) continue;
  }
};
/** nghề truyền tay mà chưa có sách: hết người biết thì mất nghề */
const crafts = (w: World): void => { const c = w.civ; if (has(w, 'print')) return; for (const id in c.tech) { const x = INV[id]; if (!x.craft || !x.from.length || c.tech[id].ev <= 0) continue; const T = c.tech[id], ok = w.alive.some((i) => { const p = w.people[i]; return p.org >= 0 && p.exp >= x.who.exp && (x.who.tags ?? []).includes(venue(w, w.orgs[p.org].kind).tag); }); if (ok || T.share > 0.8 && roll(w, T.by, R.org, 250) > 0.02) continue; const last = c.recent.die?.at(-1) ?? T.ev; emit(w, 'lost2', [T.by], T.at, [['lastone', 2, last]], [T.ev], 0, id); delete c.tech[id]; dropped(w, `t:${id}`); relever(w); tell(w, { k: 'tech', at: w.t, ev: last, id, building: -1, on: false }); bump(w, 'mất nghề'); } };
export type { Tech }; 