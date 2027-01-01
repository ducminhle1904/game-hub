// Lời kể hai vế cho máy quay tự đi: việc người này đang làm thật, rồi chuyện nặng nhất họ đang mang theo. Vế sau lấy từ sổ của lõi, nói đúng lúc xảy ra; không thêm gì sổ không ghi.
import { KINDS } from '../../../sim/core/kinds.ts';
import { sayOne } from '../../../sim/core/narrate.ts';
import { DAY, HOUR, YEAR, type Act, type Ev, type Person, type World } from '../../../sim/core/types.ts';
import { callName } from '../../../sim/core/home.ts';

/** ai, đang mang chuyện nào, nặng bao nhiêu */ export type Load = [id: number, ev: number, score: number];
/** nhìn thấy trên hình: làm gì, ở chỗ nào, những ai ngay bên cạnh */ export interface Seen { id: number; does: Act; place: number; mates: number[]; /** chuyện đã kể gần đây */ told: number[]; /** câu "đang làm gì" của lõi, cho người đang đi */ doing: string; /** bữa nào: ăn sáng, ăn trưa */ meal: string }
export interface Lines { text: string; ev: number }

/** chuyện của cơ quan, của cả phố: không phải điều một người mang theo */
const COMMON = new Set(['start', 'storm', 'feast', 'boom', 'slump', 'tax', 'grow', 'outbreak', 'shut', 'reopen', 'unit', 'rebuilt', 'order', 'cut', 'lost', 'raise', 'quan-dong', 'reach', 'call', 'nounit', 'clean', 'close', 'fire', 'spread', 'out', 'ruin', 'cold', 'come', 'met']);
/** chuyện lớn nhớ nửa năm (6 ngày), chuyện nhỏ nhớ một ngày rưỡi */ const LONG = 6 * DAY, SHORT = 1.5 * DAY, BIG = 20, SMALL = 12;
/** mất việc mà còn đứng nốt ca thì hai vế cãi nhau */ const JOB = new Set(['fired', 'laid', 'quit']);
/** còn dưới một tháng là sắp sinh */ const SOON = YEAR / 12;
const A = '\u0001', Z = '\u0002', up = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function createCarry(w: World, /** chuyện máy quay không được tự tới */ hushed: (e: Ev) => boolean, /** câu "đang làm gì" của lõi */ now: (p: Person, t: number) => string) {
  const P = w.people, memo = new Map<number, { who: number[]; hush: boolean }>();
  const age = (i: number, t = w.t): number => (t - P[i].born) / YEAR, given = (i: number): string => callName(P[i]), here = (i: number): boolean => i >= 0 && P[i].died < 0 && P[i].left < 0;
  const title = (i: number): string => { const a = age(i), f = P[i].sex; return a < 13 ? 'bé' : a < 18 ? (f ? 'cô bé' : 'cậu') : a >= 55 ? (f ? 'bà' : 'ông') : f ? 'chị' : 'anh'; }, name = (i: number): string => `${title(i)} ${given(i)}`;
  /** người này là gì của người đang xem; '' là không nói */
  const kin = (i: number, p: Person): string => { const f = P[i].sex; return p.spouse === i ? (f ? 'vợ' : 'chồng') : p.kids.includes(i) ? (f ? 'con gái' : 'con trai') : p.mom === i ? 'mẹ' : p.dad === i ? 'bố' : p.lover === i ? 'người yêu' : ''; };
  /** những ai được câu của chuyện này nhắc tới, và có phải chuyện phải im không */
  const info = (e: Ev): { who: number[]; hush: boolean } => { let m = memo.get(e.id); if (!m) { const who = new Set<number>(); sayOne(w, e, undefined, (i) => { if (i >= 0) who.add(i); return ''; }); memo.set(e.id, (m = { who: [...who], hush: hushed(e) })); } return m; };
  /** mỗi người đang mang những chuyện nào, nặng trước */
  function all(at: number, only?: number): Map<number, [ev: number, score: number][]> {
    const M = new Map<number, [number, number][]>(), put = (i: number, ev: number, s: number) => { const l = M.get(i); if (l) l.push([ev, s]); else M.set(i, [[ev, s]]); };
    for (let k = w.log.length - 1; k >= 0; k--) {
      const e = w.log[k]; if (!e || e.t > at || e.k === 'met') continue; /* `met` ghi lùi giờ cả tháng, không được dừng ở đó */ if (e.t < at - LONG) break; const K = KINDS[e.k], old = at - e.t; if (K.w < SMALL || COMMON.has(e.k) || old > (K.w >= BIG ? LONG : SHORT) || (only !== undefined && !e.who.includes(only))) continue;
      const m = info(e); if (m.hush || /* chuyện xấu có trẻ em thì máy quay không kể */ (K.v < 0 && m.who.some((i) => age(i, e.t) < 16))) continue; for (const i of m.who) if (here(i) && (only === undefined || i === only) && !(JOB.has(e.k) && /làm việc|đi làm/.test(now(P[i], at))) && (age(i) >= 16 || (K.v > 0 && age(i) >= 4))) put(i, e.id, K.w * (1 - (0.6 * old) / LONG));
    }
    for (const i of only === undefined ? w.alive : [only]) { // điều đang kéo dài: có thai, túng tiền
      const p = P[i], b = p.preg ?? (p.spouse >= 0 ? P[p.spouse].preg : null); if (b && here(i) && w.log[b.ev]?.t <= at && !info(w.log[b.ev]).hush) put(i, b.ev, /* `t` là ngày dự sinh */ b.t - at < SOON ? 42 : 18);
      const h = w.hhs[p.hh]; if (h && h.brokeEv >= 0 && age(i) >= 18 && w.log[h.brokeEv]?.t <= at && !info(w.log[h.brokeEv]).hush) put(i, h.brokeEv, 27);
    }
    for (const l of M.values()) l.sort((a, b) => b[1] - a[1]); return M;
  }
  /** chuyện nặng nhất chưa kể; loại vừa kể xong thì nhường loại khác */ const pick = (l: [number, number][] | undefined, told: number[]): [ev: number, score: number] | null => { let b: [number, number] | null = null; for (const [ev, s] of l ?? []) { if (told.includes(ev)) continue; const k = s * 0.55 ** told.slice(-6).filter((t) => w.log[t]?.k === w.log[ev].k).length; if (!b || k > b[1]) b = [ev, k]; } return b; };
  /** lúc xảy ra, nói theo lịch của người xem */
  function when(t: number, at: number): string {
    const d = Math.floor(at / DAY) - Math.floor(t / DAY), h = (t % DAY) / HOUR; if (at - t < 1.5 * HOUR) return 'Vừa nãy'; if (d <= 0) return h < 4 ? 'Đêm qua' : h < 11 ? 'Sáng nay' : h < 13.5 ? 'Trưa nay' : h < 18 ? 'Chiều nay' : 'Tối nay';
    return d === 1 ? (h >= 21.5 ? 'Đêm qua' : h >= 18 ? 'Tối qua' : 'Hôm qua') : d === 2 ? 'Hôm kia' : `${['Ba', 'Bốn', 'Năm', 'Sáu', 'Bảy'][d - 3] ?? 'Mấy'} hôm trước`;
  }
  /** vế sau */
  function burden(p: Person, ev: number, at: number): string {
    const e = w.log[ev], me = title(p.id), b = p.preg ?? (p.spouse >= 0 ? P[p.spouse].preg : null);
    if (b?.ev === ev) { const who = p.preg ? up(me) : `Vợ ${me}`, first = !p.kids.some(here); return b.t - at < SOON ? `${who} sắp sinh${first ? ' con đầu lòng' : ''}.` : `${who} đang mang thai${first ? ' con đầu lòng' : ''}.`; }
    if (w.hhs[p.hh]?.brokeEv === ev) return `Nhà ${me} đang cạn tiền.`;
    const s = sayOne(w, e, undefined, (i) => (i >= 0 ? `${A}${i}${Z}` : 'một người')), /** còn ai khác cũng gọi là "anh", "chị" thì phải nói tên */ clear = ![...s.matchAll(/\u0001(\d+)\u0002/g)].some((m) => +m[1] !== p.id && title(+m[1]) === me), lead = s.indexOf(`${A}${p.id}${Z}`) === s.indexOf(A); let out = '', from = 0, met = false;
    for (const m of s.matchAll(/\u0001(\d+)\u0002/g)) {
      out += s.slice(from, m.index); from = m.index + m[0].length; const i = +m[1], k = i === p.id ? '' : kin(i, p), twin = i !== p.id && given(i) === given(p.id), call = twin ? `${title(i)} ${P[i].name}` : name(i);
      out += i === p.id ? (lead || met || clear ? me : name(i)) : k && !/(?:^|\s)(?:là|nhà|của|tên)\s*$/.test(out) ? `${k} là ${twin ? P[i].name : age(i) < 13 || age(i) >= 55 ? name(i) : given(i)}` : call; if (i === p.id) met = true;
    }
    return `${when(e.t, at)} ${(out + s.slice(from)).replace(/^./, (c) => c.toLowerCase()).replace(/\s+/g, ' ').replace(/[.\s]+$/, '')}.`;
  }
  /** đang ở cùng ai: chỉ nói người thân, bạn; không ai ngồi cạnh thì nói một mình */
  function company(p: Person, mates: number[]): string {
    const near = mates.filter((i) => i !== p.id && here(i)), has = (i: number) => i >= 0 && near.includes(i), kids = p.kids.filter(has), f = (i: number) => (P[i].sex ? 'vợ' : 'chồng');
    if (has(p.spouse)) return kids.length ? ` với ${f(p.spouse)} con` : ` với ${f(p.spouse)}`; if (kids.length) return kids.length > 1 ? ' với các con' : ` với ${P[kids[0]].sex ? 'con gái' : 'con trai'}`; if (has(p.lover)) return ' với người yêu'; if (has(p.mom) || has(p.dad)) return has(p.mom) && has(p.dad) ? ' với bố mẹ' : has(p.mom) ? ' với mẹ' : ' với bố';
    const pal = near.find((i) => p.rel.get(i)?.kind === 'friend'); return pal !== undefined ? ` với bạn là ${age(pal) < 13 || age(pal) >= 55 ? name(pal) : given(pal)}` : near.length ? '' : ' một mình';
  }
  const WALK: Record<string, string> = { 'đi mua đồ': 'tới @ mua đồ', 'đi dạo': 'tới @ dạo chơi', 'đi ăn': 'tới @ để ăn', 'đi uống rượu': 'tới @ uống rượu', 'đi học': 'tới @', 'đi làm': 'tới chỗ làm ở @', 'đi lễ': 'tới @ dự lễ', 'đi hội': 'tới @ dự hội', 'đi đám tang': 'tới @ dự đám tang', 'tới chỗ hẹn': 'tới chỗ hẹn ở @', 'tới ca trực': 'tới ca trực ở @', 'tới thăm bạn': 'tới thăm bạn ở @' };
  /** vế trước: đúng việc đang thấy */
  function doing(p: Person, s: Seen): string {
    const pl = w.places[s.place], own = pl && w.hhs[p.hh]?.home === s.place, at = !pl ? '' : own ? ' ở nhà' : ` ở ${pl.name}`, go = /^Đang đi bộ (.+?)(?:, tới (.+))?$/.exec(s.doing);
    if (go?.[2] && w.places[w.hhs[p.hh]?.home]?.name === go[2]) return `đang đi bộ về nhà${go[1] === 'đi ăn' ? ' ăn cơm' : ''}`; if (go && s.place < 0) return /^chạy/.test(go[1]) ? `đang ${go[1]}` : `đang đi bộ ${go[2] ? (WALK[go[1]]?.replace('@', go[2]) ?? `${go[1]}, tới ${go[2]}`) : go[1]}`;
    switch (s.does) {
      case 'eat': { const c = company(p, s.mates); return `đang ngồi ${s.meal}${c}${at}`; } case 'drink': return `đang ngồi uống${company(p, s.mates)}${at}`; case 'study': return `đang học${at}`; case 'work': return `đang làm việc${at}`; case 'shop': return `đang mua đồ${at}`; case 'pray': return `đang dự lễ${at}`;
      case 'feast': return `đang dự hội${at}`; case 'strike': return `đang đình công${at}`; case 'sleep': return `đang ngủ${at}`; case 'stroll': { const c = company(p, s.mates); return `đang dạo chơi${c === ' một mình' ? '' : c}${at}`; }
      case 'date': { const q = [p.lover, p.spouse].find((i) => i >= 0 && s.mates.includes(i)); /* người ngồi bàn bên không phải người hẹn; không thấy người hẹn bên cạnh thì chỉ nói điều đang thấy */ return q !== undefined ? `đang hẹn hò với ${name(q)}${at}` : `đang ngồi${s.mates.length ? '' : ' một mình'}${at}`; }
      default: return s.doing.replace(/^./, (c) => c.toLowerCase());
    }
  }
  return {
    /** mọi người đang mang chuyện, mỗi người chuyện nặng nhất chưa kể */
    loads(at: number, told: number[]): Load[] { const out: Load[] = []; for (const [i, l] of all(at)) { const q = pick(l, told); if (q) out.push([i, q[0], q[1]]); } return out; },
    lines(s: Seen, at: number): Lines { const p = P[s.id], q = pick(all(at, s.id).get(s.id), s.told), a = `${up(name(s.id))} ${doing(p, s)}.`; return q ? { text: `${a} ${burden(p, q[0], at)}`, ev: q[0] } : { text: a, ev: -1 }; },
  };
}
export type Carry = ReturnType<typeof createCarry>;
