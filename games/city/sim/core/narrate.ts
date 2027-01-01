// Luật kể (mục 9). Câu lấy từ cau-ke.json của `world` (luật đọc ở world/cau/DOC.md), dữ kiện lấy từ sổ. Không viết tay từng chuyện, không thêm điều sổ không ghi.
//  1. Tối đa 3 người có tên. Xếp theo số lần có mặt, càng gần kết càng nặng. Người còn lại gọi bằng quan hệ hoặc nghề.
//  2. Trùng tên gọi thì chỉ một người giữ tên, người kia gọi bằng quan hệ suốt chuyện.
//  3. Lần đầu nêu tên kèm đúng MỘT điều: quan hệ với người đã biết, không có thì nghề. Không nêu tuổi. Từ 55 và dưới 13 tuổi luôn kèm danh xưng.
//  4. Không ngoặc. Mỗi mắt một lý do, bỏ lý do mà mắt trước đã nói. Lý do của riêng một người chỉ gắn khi câu mở bằng người đó. "Góp phần" chuyển sang bảng Vì sao.
//  5. Giữ 6 mắt cuối. Việc phụ (gọi xe, xe tới, dọn đường) chỉ kể khi là kết. Gặp rồi thân gộp một câu.
//  6. Giờ theo lịch: dưới một mùa đếm ngày, dưới một năm đếm mùa, rồi đếm năm.
//  7. Chuyện nhảy sang người không liên quan thì phải có câu nối. Chết người thì nói nhẹ, không tả.
import type { Ev, World } from './types.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS } from './types.ts';
import { brief, chain } from './story.ts';
import { KINDS } from './kinds.ts';
import { callName } from './home.ts';
import { roleFor } from '../era/era.ts';
import { eraOf, venue } from './world.ts';
import BOOK from './cau-ke.json' with { type: 'json' };

interface Block { if?: Record<string, true | string[] | { over: number }>; v: string[]; cast: string[]; bare?: boolean; quiet?: boolean }
/** chuyện tình cảm giữa hai người ở hai vai đầu */ const LOVE = new Set(['phai-long', 'crush', 'date', 'refuse', 'affair', 'propose', 'wed', 'split', 'divorce']);
/** sau những chuyện này thì ", rồi qua đời" mới rõ là ai */ const HURT = new Set(['collapse', 'crash', 'brawl', 'fire', 'maimed', 'ill', 'nounit', 'cripple']);
interface Book { vi: Record<string, { c: 'n' | 'c' | 'p'; v: string[]; sim?: boolean }>; ly: Record<string, string[]>; same: Record<string, string>; say: Record<string, Block[]>; /** hai chuyện không chung ai: vế giải thích, '' là tự rõ, 'x' là cắt dù có chung người, không có thì cắt chuỗi */ noi: Record<string, string> }
const J = BOOK as unknown as Book;
/** loại mà danh mục của `world` chưa có câu */
const MORE: Record<string, Block[]> = { start: [{ cast: [], bare: true, v: ['thành phố mở trang sổ đầu tiên'] }], 'lam-mai': [{ cast: ['l', 'l'], bare: true, v: ['{0} mời {1} và {2} cùng tới nhà ăn cơm', '{0} làm mai {1} cho {2}', '{0} kéo {1} và {2} ngồi chung một bàn'] }] };
/** trạng thái nào được nói thành "vì" ở loại này: danh mục ghi theo tên gọi của `world` */
const LY: Record<string, Set<string>> = {}; for (const [id, tags] of Object.entries(J.ly)) for (const t of tags) (LY[J.same[id] ?? id] ??= new Set()).add(t);
/** ba loại này chỉ xảy ra giữa hai nhà cùng phố, nên gọi là hàng xóm được dù sổ không ghi chỗ ở lúc đó */
const NEXT = new Set(['tuan-dem', 'thang-ba-nam', 'xuc-tuyet-ho']);
/** lý do mà mắt trước đã nói rồi */
const SAID: Record<string, string[]> = { drink: ['drunk', 'say'], exposed: ['jealous', 'upset'], fired: ['jobless', 'thatnghiep'], laid: ['jobless', 'thatnghiep'], slump: ['slump', 'khan'], lost: ['lost'], storm: ['storm'], shut: ['shut'], crash: ['upset'], die: ['mat'] };
const SIDE = new Set(['call', 'reach', 'clean', 'admit', 'school', 'moved', 'come', 'quit', 'hire', 'grown', 'heir', 'ill', 'out', 'preg', 'quarrel', 'foe', 'retire', 'bury', 'friend', 'met', 'party']);
const N = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười'], num = (n: number) => N[n] ?? String(n), SEASON = ['xuân', 'hạ', 'thu', 'đông'], cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const span = (s: number): string => { const d = Math.max(1, Math.round(s / DAY)), q = Math.round((4 * s) / YEAR); return s < YEAR / 4 ? `${num(d)} ngày` : s < 0.88 * YEAR ? (q === 2 ? 'nửa năm' : q >= 4 ? 'một năm' : `${num(Math.max(1, q))} mùa`) : `${num(Math.round(s / YEAR))} năm`; };
/** chuyện có từ trước khi mở sổ */
/** "tám năm trước" rồi "nửa năm sau", "tám năm sau" thì cộng quá hiện tại: có phần lẻ thì nói "hơn" */ const ago = (s: number): string => { const y = Math.max(1, Math.floor(s / YEAR + 0.05)); return `${s / YEAR - y > 0.15 ? 'hơn ' : ''}${num(y)} năm trước`; };
export const before = (t: number): string => `${span(-t)} trước ngày mở sổ`;
/** chọn cách nói theo số hiệu sự kiện, để mở lại vẫn ra đúng câu cũ */
const pickOf = (e: Ev): number => (Math.imul(e.id + 1, 2654435761) >>> 0) >>> 9;

// ---------- chọn câu và điền chi tiết ----------
interface Line { e: Ev; b: Block; /** câu còn chỗ trống {0}, {1}, {2} */ s: string; /** vai mở câu, -1: câu không mở bằng người */ lead: number; /** câu nhiều vế thì lý do phải đứng đầu */ long: boolean }
const LONG = /[,;:]|\s(?:mà|rồi|thì|lúc|khi|trước|sau|để)\s/, LATER = /^sau /;
/** `when`: mốc giờ sẽ đứng trước câu. Mốc kết bằng "sau" thì không lấy cách nói mở bằng "sau" */
const line = (w: World, e: Ev, prev: Ev | undefined, deep: boolean, when: string, samePlace = false): Line => {
  const E = eraOf(w), thing = (k: string) => (e.at >= 0 && w.places[e.at].kind === k ? w.places[e.at].name : k === 'home' ? (e.at >= 0 ? w.places[e.at].name : 'căn nhà') : (venue(w, k)?.name ?? k)), days = span(e.x * DAY), sick = ['ill', 'plague', 'outbreak'].includes(e.k);
  const v: Record<string, string | undefined> = { Q: e.at >= 0 ? w.places[e.at].name : undefined, n: sick ? (E.ills.find((x) => x.id === e.n)?.name ?? e.n) : e.k === 'feast' ? E.feast.name : e.k === 'hire' ? roleFor(E, e.n, w.people[e.who[0]].sex) : thing(e.n), t: days, u: E.rescue[e.n as 'med']?.unit ?? e.n, xe: E.ride.verb, nx: num(+e.n), x: e.k === 'tax' ? String(Math.round(e.x)) : num(Math.max(1, Math.round(e.x))) };
  const f: Record<string, unknown> = { deep, prev: prev?.k ?? '', same: prev !== undefined && prev.who[0] === e.who[0], other: prev !== undefined && prev.who[0] !== e.who[0], slave: e.k === 'born' && e.who[1] >= 0 && w.people[e.who[1]].bound >= 0, n: e.n, who: e.who };
  const all = J.say[J.same[e.k] ?? e.k] ?? MORE[e.k] ?? [], b = all.find((x) => !x.if || Object.entries(x.if).every(([k, c]) => (c === true ? f[k] === true : 'over' in c ? (f[k] as unknown[]).length > c.over : c.includes(f[k] as string)))) ?? { cast: [], v: [e.k], bare: true };
  const pick = pickOf(e), ok = (s: string) => !(/sau$/.test(when) && LATER.test(s)) && !(when && /^\{x\} phút sau/.test(s)) && [...s.matchAll(/\{(\w+)\}/g)].every(([, k]) => k === 'P' || (/\d/.test(k) ? e.who[+k] >= 0 : v[k] !== undefined));
  const raw = [0, 1, 2].map((k) => b.v[(pick + k) % b.v.length]).find(ok) ?? b.v[0], P = samePlace ? '' : e.at < 0 ? ' ngoài đường' : ` ở ${w.places[e.at].name}`;
  return { e, b, s: raw.replace(/\s*\{P\}/g, P).replace(/\{([a-zQ]\w*)\}/g, (m, k) => v[k] ?? m).replace(/đội (?=đội )/g, ''), lead: /^\{\d\}/.test(raw) ? +raw[1] : /^nhà \{\d\}/.test(raw) ? +raw[5] : -1, long: LONG.test(raw) };
};
/** lý do này là trạng thái của riêng một người (say, mệt, túng), không phải của nơi chốn */
export const ofPerson = (code: string): boolean => J.vi[code]?.c === 'n';
/** một sự kiện thành một câu, người gọi bằng `who`. Dùng cho bảng Vì sao */
export const sayOne = (w: World, e: Ev, prev: Ev | undefined, who: (i: number) => string): string => line(w, e, prev, false, '').s.replace(/\{(\d)\}/g, (_, k) => who(e.who[+k]));

const syl = (s: string): string[] => s.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const STOP = new Set('và với của cho ở là có thì mà rồi vì nhờ sau trước khi lúc giữa trong ngoài lên xuống ra vào tới về đi lại được bị không ai một hai ba cả nhà người còn thêm nhau mình cái con chỗ đã đang ấy nay này đó hết nào cũng như để từ đầu ngày năm mùa trên dưới đúng quá vẫn mới nhiều những các'.split(' '));
/** Lý do của một mắt, theo thứ tự sổ ghi. Lớp n (của riêng một người) chỉ gắn khi câu mở bằng {0}; lớp c (của một chỗ) khi câu nói tới chỗ đó; chữ đã có trong câu thì thôi */
const reason = (L: Line, prev: Ev | undefined, when: string, said: string): string => {
  if (L.b.bare || /(?:^|\s)(?:vì|nhờ)\s/i.test(said)) return ''; const had = new Set(syl(said)), k = L.e.k;
  for (const [code] of L.e.why) {
    const r = J.vi[code]; if (!r || !(r.sim || LY[k]?.has(code)) || (prev && SAID[prev.k]?.includes(code)) || (r.c === 'n' && L.lead !== 0) || (r.c === 'c' && L.e.at < 0)) continue;
    const v = r.v.filter((s) => !had.has(syl(s)[0]) && !(/sau$/.test(when) && LATER.test(s)) && !syl(s).some((x) => !STOP.has(x) && had.has(x))); if (v.length) return v[pickOf(L.e) % v.length];
  }
  return '';
};

export class Narrator {
  private of = new Map<number, Ev[]>();
  private w: World;
  constructor(w: World) { this.w = w; for (const e of w.log) if (e) for (const i of e.who) { let a = this.of.get(i); if (!a) this.of.set(i, (a = [])); a.push(e); } }
  private given(i: number): string { return callName(this.w.people[i]); }
  private age(i: number, t: number): number { return (t - this.w.people[i].born) / YEAR; }
  /** người từ 55 tuổi yêu người dưới 55: gọi cùng một vai trong cả chuyện */ private young = new Set<number>();
  private title(i: number, t: number): string { const a = Math.min(this.age(i, t), this.young.has(i) ? 54 : 999), f = this.w.people[i].sex; return a < 13 ? 'bé' : a < 18 ? (f ? 'cô bé' : 'cậu') : a >= 55 ? (f ? 'bà' : 'ông') : f ? 'chị' : 'anh'; }
  private name(i: number, t: number): string { const a = Math.min(this.age(i, t), this.young.has(i) ? 54 : 999); return (a < 13 || a >= 55 ? this.title(i, t) + ' ' : '') + this.given(i); }
  private job(i: number, t: number): string { let s = ''; for (const e of this.of.get(i) ?? []) { if (e.t > t) break; if (e.who[0] !== i) continue; if (e.k === 'hire') s = roleFor(eraOf(this.w), e.n, this.w.people[i].sex); else if (['fired', 'laid', 'quit', 'retire', 'jailed'].includes(e.k)) s = ''; } return s; }
  /** q là gì của x vào lúc t: đọc từ sổ và gia phả */
  private kin(q: number, x: number, t: number, ev: Ev): [number, string] {
    const w = this.w, Q = w.people[q], X = w.people[x], f = Q.sex; if (Q.mom === x || Q.dad === x) return [9, f ? 'con gái' : 'con trai']; if (X.mom === q || X.dad === q) return [9, f ? 'mẹ' : 'bố'];
    const over = (a: typeof Q, b: number) => [a.mom, a.dad].some((i) => i >= 0 && (w.people[i].mom === b || w.people[i].dad === b)); if (over(Q, x)) return [7, 'cháu']; if (over(X, q)) return [7, f ? 'bà' : 'ông'];
    const mine = this.of.get(q) ?? [], two = (e: Ev) => e.who.slice(0, 2).includes(q) && e.who.slice(0, 2).includes(x), knot = mine.filter((e) => (e.k === 'wed' || e.k === 'divorce') && two(e)), was = knot.filter((e) => e.t <= t && e.id !== ev.id).at(-1), next = knot.find((e) => e.t > t || e.id === ev.id), wed = was ? was.k === 'wed' : next ? next.k === 'divorce' : Q.spouse === x || Q.kids.some((k) => X.kids.includes(k) && w.people[k].born <= t) || (ev.k === 'exposed' && two(ev)); let foe = false, pal = false, love = false, gone = false;
    for (const e of mine) { if (e.t > t) break; if (e.id === ev.id) continue; if (e.k === 'leave') gone = true; else if (e.k === 'back') gone = false; if (!two(e)) continue; if (e.k === 'divorce') love = false; else if (e.k === 'friend') pal = true; else if (e.k === 'foe') { foe = true; pal = false; } else if (e.k === 'makeup') foe = false; else if (e.k === 'date') love = true; else if (e.k === 'split') love = false; }
    const BEFORE = ['met', 'friend', 'phai-long', 'crush', 'date', 'propose', 'hai-nha-gap', 'lam-mai'].includes(ev.k); if (wed && !BEFORE) return [8, f ? 'vợ' : 'chồng']; if ((Q.mom >= 0 && Q.mom === X.mom) || (Q.dad >= 0 && Q.dad === X.dad)) return [7, Q.born < X.born ? (f ? 'chị gái' : 'anh trai') : f ? 'em gái' : 'em trai']; if (love && !['met', 'friend', 'phai-long', 'crush', 'date'].includes(ev.k)) return [6, 'người yêu']; if (pal) return [5, gone ? 'bạn cũ ở xa' : 'bạn thân'];
    const k = ev.who[0] === q ? ev.kin : ''; if (k === 'house') return [4, 'người ở cùng nhà']; if (foe || k === 'foe') return [3, 'người vẫn có thù']; if (NEXT.has(ev.k) && ev.who.includes(q) && ev.who.includes(x)) return [2, 'hàng xóm']; const a = this.job(q, t), b = this.job(x, t); return (a && a === b) || k === 'mate' ? [2, 'đồng nghiệp'] : k === 'known' ? [1, 'người quen'] : [0, '']; }
  /** `quiet`: có mắt không được đi kèm chuông, nhạc vui, và máy quay không tự bay tới */
  story(id: number, keep = 6): { text: string; named: number[]; cast: number; links: number; quiet: boolean } {
    const w = this.w; let c = brief(chain(w, id)).slice(-12); this.young = new Set(c.filter((e) => LOVE.has(e.k) && e.who[1] >= 0).flatMap((e) => { const [a, b] = e.who, A = this.age(a, e.t), B = this.age(b, e.t); return A >= 55 && B < 55 && A - B < 18 ? [a] : B >= 55 && A < 55 && B - A < 18 ? [b] : []; })); const deep = new Set<number>(); if (c.length > 1) c = c.filter((e) => e.k !== 'start'); c = c.filter((e, i) => !(e.k === 'die' && c[i - 1]?.k === 'murder' && c[i - 1].who.includes(e.who[0]) && i === c.length - 1));
    c = c.filter((e, i) => { const n = c[i + 1]; if (e.k === 'friend' && c[i - 1]?.k === 'met') return !n; if (e.k === 'met' && n?.k === 'friend') deep.add(e.id); return true; });
    c = c.filter((e, i) => i === c.length - 1 || i === 0 || !SIDE.has(e.k) || (e.k === 'met' && c.slice(i + 1).some((x) => ['date', 'wed', 'affair', 'refuse', 'propose', 'phai-long'].includes(x.k)))); if (c.length > keep) c = c.slice(-keep);
    while (c.length > 2 && !c[0].who.length && c[1].who.length && KINDS[c[0].k].w < 30) c = c.slice(1);
    const whenOf = (e: Ev, prev: Ev | undefined): string => { if (!prev) return e.t < 0 ? /* "ngày mở sổ" là chữ của người làm game; tính lùi từ chuyện đang kể */ ago(w.log[id].t - e.t) : `Mùa ${SEASON[Math.floor(((Math.floor(e.t / DAY) % YEAR_DAYS) * 4) / YEAR_DAYS)]} năm ${Math.floor(e.t / YEAR) + 1}`; const d = e.t - prev.t; return e.k === 'freed' && prev.k === 'jailed' && prev.who[0] === e.who[0] ? 'hết hạn' : d < 3 * HOUR ? '' : d < 20 * HOUR ? 'cùng ngày' : d < 1.6 * DAY ? 'hôm sau' : `${span(d)} sau`; };
    // hai mắt liền nhau không chung ai, không phải người nhà hay bạn, mà cũng không có vế giải thích: người xem không hiểu vì sao cái này sinh ra cái kia, nên kể từ đó trở đi thôi
    const cite = (e: Ev, prev: Ev | undefined): number[] => [...new Set([...line(w, e, prev, deep.has(e.id), '').s.matchAll(/\{(\d)\}/g)].map((m) => e.who[+m[1]]))].filter((i) => i >= 0), tied = (a: Ev, b: Ev, pa: Ev | undefined): boolean => { const A = cite(a, pa), B = cite(b, a); const n = J.noi[`${a.k}>${b.k}`]; /* x: có chung người nhưng chẳng dính gì tới nhau */ if (n === 'x') return false; return n !== undefined || B.some((i) => A.includes(i) || A.some((x) => this.kin(i, x, b.t, b)[0] >= 5)); };
    for (let i = c.length - 1; i > 0; i--) if (!tied(c[i - 1], c[i], c[i - 2])) { c = c.slice(i); break; }
    let place = -1; const T = c.map((e, i) => { const l = line(w, e, c[i - 1], deep.has(e.id), whenOf(e, c[i - 1]), i > 0 && e.at >= 0 && e.at === place); if (e.at >= 0) place = e.at; return l; });
    // ai có tên
    const rank = new Map<number, number>(); T.forEach((l, i) => { const k = 1 + (0.6 * i) / c.length; for (const m of new Set([...l.s.matchAll(/\{(\d)\}/g)].map((x) => +x[1]))) { const p = l.e.who[m]; if (p >= 0) rank.set(p, (rank.get(p) ?? 0) + k * (m === l.lead ? 1.3 : 1)); } });
    const named: number[] = [], used = new Set<string>(); for (const [i] of [...rank].sort((a, b) => b[1] - a[1])) { if (named.length >= 3) break; const g = this.given(i); if (used.has(g)) continue; used.add(g); named.push(i); }
    const met = new Set<number>(), alias = new Map<number, string>(); let subj = -1, out = '', open = false;
    /** gọi một người. `here`: những ai đã được gọi trong chính câu này; `front`: chữ đứng ngay trước; `said`: cả câu, đã nói tới nghề nào thì không gắn nghề ấy vào tên nữa */
    const ref = (i: number, e: Ev, here: number[], front: string, said: string): string => {
      if (i === undefined || i < 0) return 'một người'; const t = e.t, nm = this.name(i, t), ttl = this.title(i, t), has = named.includes(i), twin = (g: number[]) => g.some((x) => x !== i && this.title(x, t) === ttl);
      if (here.includes(i)) return has && (twin(here) || this.age(i, t) >= 55 || this.age(i, t) < 13) ? nm : ttl;
      if (met.has(i)) return !here.length && i === subj && !twin([...met]) ? ttl : has ? nm : alias.get(i)!;
      const free = !/(?:^|\s)(?:là|nhà|của|tên|mộ|bia|tang)$/.test(front.trimEnd()); let best: [number, string, number] = [0, '', -1]; for (const g of [here, [subj, ...met]]) if (!best[0]) for (const x of g) if (x >= 0 && x !== i && (named.includes(x) || here.includes(x))) { const [s, k] = this.kin(i, x, t, e); if (s > best[0]) best = [s, k, x]; }
      if (!best[0] && !has) for (const x of named) { const [s, k] = this.kin(i, x, t, e); if (s > Math.max(4, best[0])) best = [s, k, x]; } // người không tên mà sau này mới tới người có tên: "bố anh Hải", đừng gọi là người lạ
      const near = here.includes(best[2]), early = best[2] >= 0 && !near && !met.has(best[2]), k = best[1], whose = best[2] < 0 ? '' : best[2] === subj && !near ? this.title(best[2], t)   : early ? `${this.title(best[2], t)} ${this.given(best[2])}` : this.name(best[2], t), own = near ? (k === 'ông' || k === 'bà' ? `${k} mình` : k) : k === 'người vẫn có thù' || k === 'người ở cùng nhà' ? `${k} với ${whose}` : /^(?:bạn|đồng|người|hàng|cháu|ông|bà)/.test(k) ? `${k} của ${whose}` : `${k} ${whose}`, work = this.job(i, t), j = said.includes(work) ? '' : work, a = this.age(i, t); met.add(i); if (early) met.add(best[2]);
      if (has) return k && free ? `${own} là ${nm}` : `${ttl} ${j && free && a >= 18 && a < 65 && !here.length ? j.replace(/^người /, '') + ' ' : ''}${this.given(i)}`;
      alias.set(i, k ? (/^(?:đồng nghiệp|người quen|bạn thân|người ở cùng nhà|hàng xóm)$/.test(k) ? `người ${k.replace(/^người /, '')} ấy` : `${k} ${this.given(best[2])}`) : `người ${j || (a < 13 ? 'nhỏ' : 'kia')} ấy`); return k ? (/^(?:đồng nghiệp|người quen|hàng xóm)$/.test(k) ? `một ${own}` : own) : a < 13 ? 'một đứa trẻ' : j ? `một ${j}` : 'một người lạ'; };
    T.forEach((l, i) => {
      const e = l.e, prev = c[i - 1], sId = l.lead >= 0 ? e.who[l.lead] : -1, turn = l.s.startsWith('nhưng '), when = turn ? '' : whenOf(e, prev), same = sId >= 0 && sId === subj && l.s.startsWith('{');
      // câu nối khi chuyện sang người khác
      let bridge = ''; const why2 = prev && !prev.who.some((i) => i >= 0 && i === sId) ? J.noi[`${prev.k}>${e.k}`] : undefined; if (why2 !== undefined) bridge = why2; else if (prev && sId >= 0 && !prev.who.includes(sId)) { if (['fired', 'laid', 'cut', 'jailed', 'lost'].includes(prev.k) && e.k === 'strike') bridge = 'thợ trong xưởng bất bình'; else if (prev.k === 'die' && e.k !== 'hire') { const [s, k] = this.kin(prev.who[0], sId, e.t, e); bridge = s >= 5 ? `sau khi mất ${k}` : ''; if (!bridge && s) bridge = 'sau đám tang'; } } else if (prev?.k === 'die' && e.k === 'hire') bridge = 'chỗ làm ấy trống';
      const join = same && !when && !bridge && open && !l.long && /* "đón con gái, rồi qua đời": không rõ ai mất */ (e.k !== 'die' || (!!prev && HURT.has(prev.k))) && !/^\{\d\} (?:và|với) /.test(l.s), src = join ? l.s.replace(/^\{\d\} /, '') : l.s, here: number[] = join ? [sId] : []; let body = '', from = 0;
      for (const m of src.matchAll(/\{(\d)\}/g)) { body += src.slice(from, m.index); const p = e.who[+m[1]]; body += ref(p, e, here, body, l.s); if (p >= 0 && !here.includes(p)) here.push(p); from = m.index + m[0].length; } body += src.slice(from); if (sId >= 0) subj = sId;
      const ly = reason(l, prev, when, body);
      if (join) { out = `${out.slice(0, -1)}, rồi ${body}${ly ? ' ' + ly : ''}.`; open = false; return; }
      const head = [[when, bridge].filter(Boolean).join(when && bridge.startsWith('sau') ? ' ' : ', ').replace(/ sau sau khi/, ' sau khi').replace(/^(cùng ngày|hôm sau) sau khi/, '$1, sau khi'), ly && l.long ? ly : ''].filter(Boolean).join(', '); out += `${out ? ' ' : ''}${cap(`${head ? head + ', ' : ''}${body}${ly && !l.long ? ' ' + ly : ''}`)}.`; open = sId >= 0;
    });
    return { text: out.replace(/\s+/g, ' ').replace(/ ,/g, ','), named: named.filter((i) => met.has(i)), cast: met.size, links: c.length, quiet: T.some((l) => l.b.quiet === true) }; }
}
