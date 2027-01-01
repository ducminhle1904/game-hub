// Lời kể hai vế cho máy quay tự đi: việc người này đang làm thật, rồi chuyện nặng nhất họ đang mang theo. Vế sau lấy từ sổ của lõi, nói đúng lúc xảy ra; không thêm gì sổ không ghi.
import { KINDS } from '../../../sim/core/kinds.ts';
import { callName } from '../../../sim/core/home.ts';
import { mocOf, sayShort, tellers, type Moc } from '../../../sim/core/ve-sau.ts';
import { DAY, HOUR, YEAR, type Act, type Ev, type Person, type World } from '../../../sim/core/types.ts';

/** ai, đang mang chuyện nào, nặng bao nhiêu */ export type Load = [id: number, ev: number, score: number];
/** nhìn thấy trên hình: làm gì, ở chỗ nào, những ai ngay bên cạnh */ export interface Seen { id: number; does: Act; place: number; mates: number[]; /** chuyện đã kể gần đây */ told: number[]; /** câu "đang làm gì" của lõi, cho người đang đi */ doing: string; /** bữa nào: ăn sáng, ăn trưa */ meal: string }
export interface Lines { text: string; ev: number }

/** chuyện của cơ quan, của cả phố: không phải điều một người mang theo */
const COMMON = new Set(['start', 'storm', 'feast', 'boom', 'slump', 'tax', 'grow', 'outbreak', 'shut', 'reopen', 'unit', 'rebuilt', 'order', 'cut', 'lost', 'raise', 'quan-dong', 'reach', 'call', 'nounit', 'clean', 'close', 'fire', 'spread', 'out', 'ruin', 'cold', 'come', 'met']);
/** chuyện lớn nhớ nửa năm (6 ngày), chuyện nhỏ nhớ một ngày rưỡi */ const LONG = 6 * DAY, SHORT = 1.5 * DAY, BIG = 20, SMALL = 12;
/** mất việc mà còn đứng nốt ca thì hai vế cãi nhau */ const JOB = new Set(['fired', 'laid', 'quit']);
/** còn dưới một tháng là sắp sinh */ const SOON = YEAR / 12;
/** chuyện tình cảm giữa hai người ở hai vai đầu */ const LOVE = new Set(['phai-long', 'crush', 'date', 'refuse', 'affair', 'propose', 'wed', 'split', 'divorce']);
const up = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function createCarry(w: World, /** chuyện máy quay không được tự tới */ hushed: (e: Ev) => boolean, /** câu "đang làm gì" của lõi */ now: (p: Person, t: number) => string) {
  const P = w.people, memo = new Map<number, { who: number[]; hush: boolean }>();
  const age = (i: number, t = w.t): number => (t - P[i].born) / YEAR, given = (i: number): string => callName(P[i]), here = (i: number): boolean => i >= 0 && P[i].died < 0 && P[i].left < 0;
  const title = (i: number): string => { const a = age(i), f = P[i].sex; return a < 13 ? 'bé' : a < 18 ? (f ? 'cô bé' : 'cậu') : a >= 55 ? (f ? 'bà' : 'ông') : f ? 'chị' : 'anh'; }, name = (i: number): string => `${title(i)} ${given(i)}`;
  /** hai người yêu nhau thì gọi cùng một vai: không "anh" yêu "bà" chỉ vì một người vừa qua 55 */ const peer = (i: number, p: number): string => (age(i) < 18 || age(p) < 18 || Math.abs(age(i) - age(p)) > 17 ? name(i) : `${age(p) >= 55 ? (P[i].sex ? 'bà' : 'ông') : P[i].sex ? 'chị' : 'anh'} ${given(i)}`);
  /** người này là gì của người đang xem; '' là không nói */
  const kin = (i: number, p: Person): string => { const f = P[i].sex; return p.spouse === i ? (f ? 'vợ' : 'chồng') : p.kids.includes(i) ? (f ? 'con gái' : 'con trai') : p.mom === i ? 'mẹ' : p.dad === i ? 'bố' : p.lover === i ? 'người yêu' : ''; };
  /** những ai kể được chuyện này từ phía mình, và có phải chuyện phải im không */
  const info = (e: Ev): { who: number[]; hush: boolean } => { let m = memo.get(e.id); if (!m) memo.set(e.id, (m = { who: tellers(w, e), hush: hushed(e) })); return m; };
  /** sổ ghi chuyện trong ngày từ sáng sớm; kể "hôm nay" trước khi nó kịp xảy ra thì cãi với hình: đang ăn sáng mà đã trốn học. Bữa trưa chung thì đợi hết bữa */
  const early = (e: Ev, at: number): boolean => mocOf(w, e) === 'ngay' && Math.floor(at / DAY) === Math.floor(e.t / DAY) && (at % DAY) / HOUR < (e.k === 'bua-trua-chung' ? 15 : 12);
  /** kể ra thì cãi với hình, hoặc đã cũ: vừa sinh con mà đang đứng ca hay ngồi quán, thầm thích người nay đã là người yêu */
  const clash = (e: Ev, i: number, at: number): boolean => (e.k === 'jailed' && e.who[0] === i) || /* hai người cùng tên trong một câu, đọc như một */ e.who.some((k) => k >= 0 && k !== i && given(k) === given(i)) || (e.k === 'born' && at - e.t < 3 * DAY && (/làm việc|đi làm/.test(now(P[i], at)) || P[i].at !== w.hhs[P[i].hh]?.home || (at - e.t < DAY && P[i].act !== 'sleep'))) || /* đang ốm mà đi dạo, đi hội */ (e.k === 'ill' && at - e.t < 3 * DAY && P[i].act !== 'patient' && P[i].at !== w.hhs[P[i].hh]?.home) || early(e, at) || ((e.k === 'phai-long' || e.k === 'crush') && e.who.slice(0, 2).some((k) => k !== i && (P[i].lover === k || P[i].spouse === k)));
  /** mỗi người đang mang những chuyện nào, nặng trước */
  function all(at: number, only?: number): Map<number, [ev: number, score: number][]> {
    const M = new Map<number, [number, number][]>(), put = (i: number, ev: number, s: number) => { const l = M.get(i); if (l) l.push([ev, s]); else M.set(i, [[ev, s]]); };
    for (let k = w.log.length - 1; k >= 0; k--) {
      const e = w.log[k]; if (!e || e.t > at || e.k === 'met') continue; /* `met` ghi lùi giờ cả tháng, không được dừng ở đó */ if (e.t < at - LONG) break; const K = KINDS[e.k], old = at - e.t; if (K.w < SMALL || COMMON.has(e.k) || old > (K.w >= BIG ? LONG : SHORT) || (only !== undefined && !e.who.includes(only))) continue;
      const m = info(e); if (m.hush || /* chuyện xấu có trẻ em thì máy quay không kể */ (K.v < 0 && e.who.some((i) => i >= 0 && age(i, e.t) < 16))) continue; for (const i of m.who) if (here(i) && (only === undefined || i === only) && !(JOB.has(e.k) && /làm việc|đi làm/.test(now(P[i], at))) && !clash(e, i, at) && (age(i) >= 16 || (K.v > 0 && age(i) >= 4))) put(i, e.id, K.w * (1 - (0.6 * old) / LONG));
    }
    for (const i of only === undefined ? w.alive : [only]) { // điều đang kéo dài: có thai, túng tiền
      const p = P[i], b = p.preg ?? (p.spouse >= 0 ? P[p.spouse].preg : null); if (b && here(i) && w.log[b.ev]?.t <= at && !info(w.log[b.ev]).hush) put(i, b.ev, /* `t` là ngày dự sinh */ b.t - at < SOON ? 42 : 18);
      const h = w.hhs[p.hh]; if (h && h.brokeEv >= 0 && age(i) >= 18 && w.log[h.brokeEv]?.t <= at && !info(w.log[h.brokeEv]).hush) put(i, h.brokeEv, 27);
    }
    for (const l of M.values()) l.sort((a, b) => b[1] - a[1]); return M;
  }
  /** chuyện nặng nhất chưa kể; loại vừa kể xong thì nhường loại khác */ const pick = (l: [number, number][] | undefined, told: number[]): [ev: number, score: number] | null => { let b: [number, number] | null = null; for (const [ev, s] of l ?? []) { if (told.includes(ev)) continue; const k = s * 0.55 ** told.slice(-6).filter((t) => w.log[t]?.k === w.log[ev].k).length; if (!b || k > b[1]) b = [ev, k]; } return b; };
  /** lúc xảy ra, nói theo lịch của người xem */
  function when(moc: Moc, t: number, at: number, asleep: boolean): string {
    if (moc === 'khong') return ''; if (moc === 'dao') return 'Dạo này';
    const d = Math.floor(at / DAY) - Math.floor(t / DAY), h = (t % DAY) / HOUR; if (moc === 'ngay') return d <= 0 ? 'Hôm nay' : d === 1 ? 'Hôm qua' : d === 2 ? 'Hôm kia' : `${d < 8 ? `Cách đây ${['ba', 'bốn', 'năm', 'sáu', 'bảy'][d - 3]} hôm` : 'Mấy hôm trước'}`; if (at - t < 1.5 * HOUR && !asleep) return 'Vừa nãy'; if (d <= 0) return h < 4 ? 'Đêm qua' : h < 11 ? 'Sáng nay' : h < 13.5 ? 'Trưa nay' : h < 18 ? 'Chiều nay' : (at % DAY) / HOUR >= 21.5 ? 'Hồi tối' : 'Vừa nãy';
    return d === 1 ? (h >= 21.5 ? 'Đêm qua' : h >= 18 ? 'Tối qua' : 'Hôm qua') : d === 2 ? 'Hôm kia' : `${d < 8 ? `Cách đây ${['ba', 'bốn', 'năm', 'sáu', 'bảy'][d - 3]} hôm` : 'Mấy hôm trước'}`;
  }
  /** vế sau */
  function burden(p: Person, ev: number, at: number, asleep: boolean): string {
    const e = w.log[ev], me = title(p.id), b = p.preg ?? (p.spouse >= 0 ? P[p.spouse].preg : null);
    if (b?.ev === ev) { const who = p.preg ? up(me) : `Vợ ${me}`, first = !p.kids.some(here); return b.t - at < SOON ? `${who} sắp sinh${first ? ' con đầu lòng' : ''}.` : `${who} đang mang thai${first ? ' con đầu lòng' : ''}.`; }
    if (w.hhs[p.hh]?.brokeEv === ev) return `Nhà ${me} đang cạn tiền.`;
    const r = sayShort(w, e, p.id, (i, ten) => { if (i === p.id) return me; if (i < 0) return 'một người'; const k = ten ? '' : kin(i, p), twin = given(i) === given(p.id), pair = p.spouse === i || p.lover === i; return k ? `${k} là ${twin ? P[i].name : !pair && (age(i) < 13 || age(i) >= 55) ? name(i) : given(i)}` : twin ? `${title(i)} ${P[i].name}` : pair || LOVE.has(e.k) ? peer(i, p.id) : name(i); });
    return r ? `${up(`${when(r.moc, e.t, at, asleep)} ${r.text}`.trim())}.` : '';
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
    if (go?.[2] && w.places[w.hhs[p.hh]?.home]?.name === go[2]) return `đang đi bộ về nhà${go[1] === 'đi ăn' ? ' ăn cơm' : ''}`; if (go?.[2]?.startsWith('nhà số') && (go[1] === 'đi ăn' || go[1] === 'đi hội')) return `đang đi bộ tới ${go[2]} ${go[1] === 'đi ăn' ? 'ăn cơm' : 'dự tiệc'}`; if (go?.[2]?.startsWith('trạm buýt')) return `đang đi bộ ra ${go[2]} để ${go[1].replace(/^tới /, 'đi ')}`; if (go && s.place < 0) return /^chạy/.test(go[1]) ? `đang ${go[1]}` : `đang đi bộ ${go[2] ? (WALK[go[1]]?.replace('@', go[2]) ?? `${go[1]}, tới ${go[2]}`) : go[1]}`;
    switch (s.does) {
      case 'eat': { const c = company(p, s.mates); return `đang ngồi ${s.meal}${c}${at}`; } case 'drink': return `đang ngồi uống${company(p, s.mates)}${at}`; case 'study': return `đang học${at}`; case 'work': return `đang làm việc${at}`; case 'shop': return `đang mua đồ${at}`; case 'pray': return `đang dự lễ${at}`;
      case 'feast': return `đang dự ${own || pl?.kind === 'home' ? 'tiệc' : pl?.kind === 'temple' || pl?.kind === 'church' ? 'lễ' : 'hội'}${at}`; case 'strike': return `đang đình công${at}`; case 'sleep': return `đang ngủ${at}`; case 'stroll': { const c = company(p, s.mates); return `đang dạo chơi${c === ' một mình' ? '' : c}${at}`; }
      case 'date': { const q = [p.lover, p.spouse].find((i) => i >= 0 && s.mates.includes(i)); /* người ngồi bàn bên không phải người hẹn; không thấy người hẹn bên cạnh thì chỉ nói điều đang thấy */ return q !== undefined ? `đang hẹn hò với ${peer(q, p.id)}${at}` : `đang ngồi${s.mates.length ? '' : ' một mình'}${at}`; }
      default: return s.doing.replace(/^./, (c) => c.toLowerCase());
    }
  }
  return {
    /** mọi người đang mang chuyện, mỗi người chuyện nặng nhất chưa kể */
    loads(at: number, told: number[]): Load[] { const out: Load[] = []; for (const [i, l] of all(at)) { const q = pick(l, told); if (q) out.push([i, q[0], q[1]]); } return out; },
    lines(s: Seen, at: number): Lines { const p = P[s.id], /** đang ngồi cạnh nhau thì đừng kể vừa cạch mặt nhau */ q = pick(all(at, s.id).get(s.id)?.filter(([ev]) => !(w.log[ev]?.k === 'foe' && w.log[ev].who.some((k) => k !== s.id && s.mates.includes(k)))), s.told), a = `${up(name(s.id))} ${doing(p, s)}.`; return q ? { text: `${a} ${burden(p, q[0], at, s.does === 'sleep')}`, ev: q[0] } : { text: a, ev: -1 }; },
  };
}
export type Carry = ReturnType<typeof createCarry>;
