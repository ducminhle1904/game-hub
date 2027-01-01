// Kể bằng tiếng Việt từ dữ kiện trong sổ. Không thêm chi tiết nào mà mô phỏng không ghi.
import type { Act, Ev, World } from './types.ts';
import { DAY, HOUR, MIN, YEAR, YEAR_DAYS } from './types.ts';
import { brief, chain } from './story.ts';
import { callName } from './home.ts';
import { roleFor } from '../era/era.ts';
import { eraOf, venue } from './world.ts';
import { before, ofPerson, sayOne } from './narrate.ts';

const SEASON = ['xuân', 'hạ', 'thu', 'đông'], ACT: Partial<Record<Act, string>> = { home: 'ở nhà', work: 'đang làm', study: 'đi học', drink: 'uống rượu', eat: 'ăn', stroll: 'dạo chơi', shop: 'mua đồ', pray: 'dự lễ', visit: 'tới thăm', mourn: 'đưa tang', feast: 'dự hội', wait: 'chờ', stay: 'đi cùng nhà', patient: 'nằm viện', strike: 'bãi công', date: 'hẹn hò', jail: 'bị giam', duty: 'trực' };
export const when = (t: number): string => { if (t < 0) return before(t); const d = Math.floor(t / DAY), h = Math.floor((t % DAY) / HOUR), m = Math.floor((t % HOUR) / MIN); return `năm ${Math.floor(d / YEAR_DAYS) + 1}, ngày ${((d % YEAR_DAYS) % (YEAR_DAYS / 4)) + 1} mùa ${SEASON[Math.floor(((d % YEAR_DAYS) * 4) / YEAR_DAYS)]}, ${h}:${String(m).padStart(2, '0')}`; };
const gap = (s: number): string => (s < 90 ? 'Ngay lúc ấy' : s < 90 * MIN ? `${Math.round(s / MIN)} phút sau` : s < 20 * HOUR ? `${Math.round(s / HOUR)} giờ sau` : s < 20 * DAY ? `${Math.max(1, Math.round(s / DAY))} ngày sau` : s < 0.9 * YEAR ? `${Math.round((4 * s) / YEAR)} mùa sau` : `${Math.round(s / YEAR)} năm sau`);
/** nghề của một người vào lúc t, tra từ sổ */
export const jobAt = (w: World, p: number, t: number): string => { let s = ''; for (const e of w.log) { if (e.t > t) break; if (e.who[0] !== p) continue; if (e.k === 'hire') s = roleFor(eraOf(w), e.n, w.people[p].sex); else if (e.k === 'fired' || e.k === 'laid' || e.k === 'quit') s = 'thất nghiệp'; else if (e.k === 'retire') s = 'đã nghỉ hưu'; } return s; };

const TAG: Record<string, string> = { nojob: 'chưa tìm được việc', missing: 'đi mãi không thấy về', tax: 'thuế cao', surplus: 'quỹ đã dư', hands: 'đông người tìm việc', drunk: 'đang say', storm: 'trời bão', rain: 'trời mưa', snow: 'đường đóng tuyết', night: 'đêm tối', tired: 'thiếu ngủ', upset: 'đầu óc rối bời', brave: 'tính liều', age: 'tuổi tác', jam: 'đường bị chặn phải đi vòng', stress: 'căng thẳng', hooked: 'nghiện rượu', temper: 'nóng tính', foe: 'thù sẵn', broke: 'đang túng', honest: 'tính không ngay thẳng', cold: 'hôn nhân đã nguội', preg: 'đã có thai', kind: 'tốt bụng', duty: 'thiếu trách nhiệm', told: 'có người mách', jealous: 'ghen', late: 'cứu hộ tới trễ', nohelp: 'không ai tới kịp', worse: 'vết thương quá nặng', nodoc: 'không có thầy thuốc trực', full: 'viện hết giường', weak: 'sức đã yếu', uncared: 'không được chữa', killed: 'bị đánh chết', trapped: 'kẹt trong đám cháy', birth: 'băng huyết khi sinh', infant: 'còn quá nhỏ', shabby: 'chỗ ấy cũ nát', winter: 'mùa đông đốt lửa sưởi', alone: 'trẻ con ở nhà một mình', green: 'tay nghề còn non', cheap: 'xưởng cắt giảm chi phí', jobless: 'mất việc', pension: 'lương hưu ít', bored: 'buồn chán', lonely: 'thèm có bạn', chance: 'rủi ro', clash: 'không hợp tính', mood: 'lời qua tiếng lại', greed: 'nổi lòng tham', loss: 'vừa mất một khoản lớn', mouths: 'đông con', pay: 'lương không đủ sống', debt: 'nợ chồng chất', slump: 'chợ đời ế ẩm', lost: 'mất mối hàng', shut: 'phải đóng cửa vì dịch', strike: 'bãi công kéo dài', anger: 'lòng người đang giận', ambition: 'nhiều tham vọng', busy: 'đội đang lo vụ khác', nocrew: 'trạm thiếu người trực', seen: 'có nhân chứng', neglect: 'tuổi thơ bị bỏ bê', away: 'người lớn đi uống rượu', hope: 'có điều để mong', order: 'đang có đơn hàng lớn', knows: 'quen chủ', market: 'chợ đời đi xuống', jail: 'ngồi tù', cripple: 'thương tật', grave: 'vụ nặng', empty: 'chỗ vắng', boom: 'chợ đời đi lên',
  // thành phố tự học (civ/)
  's-lone': 'nghe dân nói nhiều người chưa gặp được ai', 's-unwed': 'nghe nói nhiều đôi thương nhau mà không đủ tiền cưới', 's-tight': 'nghe dân nói nhà chật, ở chung không dám đẻ', 's-broke': 'nghe dân nói túng quá không dám đẻ', 's-busy': 'nghe dân nói cha mẹ đi làm cả ngày, không ai trông trẻ', 's-jam': 'nghe dân nói đường kẹt xe', 's-far': 'nghe dân nói chỗ làm xa nhà quá', 's-round': 'nghe dân nói thiếu cầu, phải đi vòng', 's-works': 'nghe dân đổ cho ống khói xưởng', 's-cars': 'nghe dân đổ cho khói xe', 's-scarce': 'nghe dân nói không còn nhà trống', 's-hoard': 'nghe dân nói nhà bỏ trống mà chủ vẫn treo giá', 's-thin': 'nghe dân nói lương thấp quá không kham nổi', weary: 'dân đã chán người ngồi lâu', unkept: 'người trước không giữ lời hứa', blame: 'người trước làm dân giận' };
/** chủ ngữ của những câu này là nhà, hãng, đội: trạng thái của người thì phải nói rõ là của ai */
const THING = new Set(['fire', 'spread', 'ruin', 'close', 'broken', 'nounit', 'lost', 'order', 'cut']);
const why = (e: Ev, who: string, n = 2): string => { const own = THING.has(e.k), t = e.why.filter((x) => TAG[x[0]] && (!own || !ofPerson(x[0]) || e.who.length)).map((x) => (own && ofPerson(x[0]) ? `${who} ` : '') + TAG[x[0]]).slice(0, n); return t.length ? ` (${t.join(', ')})` : ''; };
const ILL: Record<string, string> = {};

const n0 = (x: number): string => String(Math.round(x));
export class Teller {
  private seen = new Set<number>(); private fresh = new Set<number>();
  private w: World;
  constructor(w: World) { this.w = w; for (const d of eraOf(w).ills) ILL[d.id] = d.name; }
  /** lần đầu nêu đủ tên, tuổi, nghề; sau đó gọi tên */
  who(i: number, t: number): string {
    if (i === undefined || i < 0) return 'một người';
    const p = this.w.people[i];
    if (this.seen.has(i)) return callName(p) + (this.twin(i) ? ` (${p.name})` : '');
    this.fresh.add(i); const a = Math.floor((t - p.born) / YEAR), j = jobAt(this.w, i, t); return `${p.name} (${a < 1 ? 'mới sinh' : `${a} tuổi`}${j ? `, ${j}` : ''})`;
  }
  private twin(i: number): boolean { const s = (k: number) => callName(this.w.people[k]); for (const k of this.seen) if (k !== i && s(k) === s(i)) return true; return false; }
  place(id: number): string { if (id < 0) return 'ngoài đường'; const p = this.w.places[id]; return p.name; }
  /** `prev`: mắt trước trong chuỗi. Người mới xuất hiện thì nói rõ là gì của người trước, không thì người đọc không hiểu vì sao chuyện nhảy sang họ */
  line(e: Ev, prev?: Ev): string {
    const s = this.draft(e, prev); for (const i of this.fresh) if (s.includes(`${this.w.people[i].name} (`)) this.seen.add(i); this.fresh.clear(); return s; // chỉ coi là đã giới thiệu khi tên thật sự hiện ra
  }
  private kin(e: Ev, prev: Ev): string { const s = this.w.people[e.who[0]].sex; return { spouse: s ? 'vợ của' : 'chồng của', lover: 'người yêu của', parent: s ? 'mẹ của' : 'bố của', child: 'con của', sibling: s ? 'chị em của' : 'anh em của', house: 'người cùng nhà với', friend: 'bạn thân của', foe: 'kẻ thù của', mate: 'đồng nghiệp của', known: 'người quen của' }[e.kin] + ' ' + this.who(prev.who[0], e.t); }
  private draft(e: Ev, prev?: Ev): string {
    const w = this.w, W = eraOf(w).words, tie = prev && prev.who.length && e.who.length && !prev.who.includes(e.who[0]) && e.kin && e.kin !== 'stranger' && e.kin !== '=' && e.k !== 'born' ? `, ${this.kin(e, prev)},` : '', gap = prev && prev.who.length && ['die', 'fired', 'quit', 'retire', 'leave', 'jailed'].includes(prev.k) && !e.who.includes(prev.who[0]) ? `, thế chỗ ${this.who(prev.who[0], e.t)}` : '', guest = prev && (e.k === 'broke' || e.k === 'evict') && prev.who[0] >= 0 && e.who.indexOf(prev.who[0]) > 0 ? `, nơi ${this.who(prev.who[0], e.t)} đang ở,` : '';
    const [a, b, c] = [0, 1, 2].map((i) => (i < e.who.length ? this.who(e.who[i], e.t) + (i === 0 ? guest || tie : '') : 'một người')), P = this.place(e.at), y = why(e, a), n = e.n, min = `${Math.round(e.x)} phút`, R = eraOf(w).rescue, kind = (k: string) => (k === 'home' ? 'căn nhà' : (venue(w, k)?.name ?? k));
    switch (e.k) {
      case 'start': return 'chuyện đã bắt đầu từ trước ngày ghi sổ'; case 'storm': return 'bão đổ vào thành phố'; case 'feast': return `${eraOf(w).feast.name} mở ở ${P}`; case 'boom': return 'chợ đời lên, nhà nhà buôn bán được'; case 'slump': return 'chợ đời xuống, hàng họ ế ẩm'; case 'tax': return `thành phố ${n === 'up' ? 'tăng' : 'giảm'} thuế ${n === 'up' ? 'lên' : 'còn'} ${Math.round(e.x)}%${y}`; case 'grow': return `${P} nhận thêm ${e.x} người${y}`;
      case 'plague': return `${a} mang mầm ${ILL[n] ?? n} vào thành phố`; case 'outbreak': return `${ILL[n] ?? n} bùng thành dịch, ${e.x} người mắc`; case 'shut': return `${e.who.length ? a : 'toà thị chính'} ra lệnh đóng quán xá, trường học${y}`; case 'reopen': return `dịch tan sau ${Math.round(e.x)} ngày, phố mở lại`;
      case 'mayor': return `${a} được chọn đứng đầu thành phố${b !== 'một người' ? ` thay ${b}` : ''}${y}`; case 'unit': return `dân đòi, thành phố lập thêm một đội ${R[n as 'med']?.unit ?? n}`; case 'rebuilt': return `${kind(n)} được dựng lại`;
      case 'come': return `${a}${e.who.length > 1 ? ` cùng gia đình ${e.who.length} người` : ''} tới thành phố nhận việc ${n}${gap}`; case 'back': return `${a} trở về sau thời gian đi xa`; case 'leave': return `${a} rời thành phố`; case 'born': return `${a} chào đời, con của ${b} và ${c}`; case 'school': return `${a} tới tuổi đi học`; case 'grown': return `${a} thành người lớn`;
      case 'shaped': return `${a} lớn lên lầm lì, nóng nảy và ít tin ai${y}`; case 'retire': return `${a} nghỉ hưu`; case 'die': return `${a} qua đời ở tuổi ${Math.floor(e.x)}${y}`; case 'adopt': return `${a} nhận nuôi ${e.who.slice(1).map((i) => this.who(i, e.t)).join(', ')}`; case 'moved': return `${a}${e.who.length > 1 ? ` và ${b}` : ''} dọn tới ${P}${n === 'row' ? ' vì không ở chung được nữa' : ''}`; case 'heir': return `${a} được thừa kế ${Math.round(e.x)} ${W.money}`;
      case 'met': return `${a} gặp ${b} lần đầu ở ${P}, lúc ${ACT[n as Act] ?? n}`; case 'friend': return `${a} và ${b} thành bạn thân`; case 'foe': return `${a} và ${b} thành kẻ thù`; case 'makeup': return `${a} và ${b} làm lành`; case 'date': return `${a} ngỏ lời, ${b} nhận lời yêu, ở ${P}`; case 'refuse': return `${a} từ chối tình cảm của ${b}`; case 'split': return `${a} chia tay ${b}`;
      case 'propose': return `${a} cầu hôn ${b}`; case 'party': return `${a} mở tiệc ở ${P}, ${n0(e.x)} người tới`; case 'repay': return `${a} trả ơn ${b}`; case 'gather': return `${e.n} người góp tiền giúp ${b}`; case 'grad': return `${a} tốt nghiệp`;
      case 'promo': return `${a} được lên chức`; case 'teach': return `${a} nhận kèm nghề cho ${b}`; case 'bury': return `${n0(e.x)} người đưa tang ${a}`; case 'spared': return `${a} qua cơn nguy kịch`; case 'together': return `hàng xóm chung tay dựng lại ${P}`;
      case 'found': return `${a} nhặt được ví của ${b} và đem trả`; case 'contest': return `${a} thắng cuộc thi tài ở ${P}`; case 'atone': return n === 'crash' ? `${a} nộp phạt và bị cấm lái` : `${a} trả lại đồ đã lấy và làm công chuộc lỗi`;
      case 'wed': return `${a} cưới ${b} ở ${P}, ${n} người dự`; case 'affair': return `${a} lén qua lại với ${b}${y}`; case 'exposed': return `${b} phát hiện ${a} ngoại tình với ${c}`; case 'forgive': return `${a} tha thứ cho ${b}`; case 'divorce': return `${a} ly dị ${b}`; case 'preg': return `${a} có thai với ${b}`; case 'quarrel': return `${a} cãi nhau với ${b} ở ${P}${y}`;
      case 'hire': return `${a} nhận việc ${roleFor(eraOf(w), n, w.people[e.who[0]].sex)} ở ${P}${gap}`; case 'quit': return `${a} bỏ việc cũ để sang chỗ tốt hơn${gap}`; case 'fired': return `${a} bị đuổi việc${y}`; case 'laid': return `${a} mất việc vì chỗ làm cắt người${y}`; case 'order': return `${kind(n)} trúng đơn hàng lớn`; case 'lost': return `${kind(n)} mất mối hàng${y}`; case 'cut': return `${kind(n)} cắt lương${y}`; case 'raise': return `${kind(n)} tăng lương`;
      case 'strike': return `${a} cầm đầu bãi công ở ${P}${y}`; case 'won': return `bãi công thắng sau ${Math.round(e.x)} ngày, lương được trả lại`; case 'broken': return `bãi công tan sau ${Math.round(e.x)} ngày${y}`; case 'open': return `${a} mở ${kind(n)}${y}`; case 'close': return `${kind(n)} đóng cửa hẳn${y}`; case 'maimed': return `${a} bị tai nạn khi đang làm ở ${P}${y}`;
      case 'broke': return `nhà ${a} cạn tiền${y}`; case 'aid': return n === 'roof' ? `${a} cho nhà ${b} về ở nhờ` : `${a} đưa ${b} ${Math.round(e.x)} ${W.money}`; case 'evict': return n === 'raze' ? `nhà ${a} phải dọn khỏi ${P} vì toà nhà sắp bị phá hay sửa lại` : `nhà ${a} bị đuổi khỏi ${P}`;
      case 'low': return `${a} suy sụp${y}`; case 'hooked': return `${a} đã nghiện rượu${y}`; case 'sober': return `${a} cai được rượu${y}`; case 'drink': return `${a} ngồi uống ở ${P}${y}`; case 'keys': return `${a} giữ lại không cho ${b} ${eraOf(w).ride.verb} lúc say`; case 'left': return `${a} bị bỏ quên ở ${P} tới tối${y}`;
      case 'brawl': return `${a} đánh ${b} ở ${P}${y}`; case 'theft': return `${a} lấy trộm ${Math.round(e.x)} ${W.money} ở ${P}${y}`; case 'murder': return `${a} đánh chết ${b} ở ${P}${y}`; case 'jailed': return `${a} bị phạt giam ${e.x < 1.5 ? 'một ngày' : `${Math.round(e.x)} ngày`} vì ${{ crash: 'gây tai nạn', brawl: 'đánh người', theft: 'trộm cắp', murder: 'giết người' }[n] ?? n}`; case 'freed': return `${a} mãn hạn tù`; case 'wrong': return `${a} bị bắt oan trong vụ của ${b}${y}`; case 'clear': return `${a} được minh oan sau ${Math.round(e.x)} ngày tù`; case 'cold': return `vụ của ${a} rơi vào bế tắc, không ai bị bắt`; case 'confess': return `${a} ra đầu thú`;
      case 'ill': return `${a} mắc ${ILL[n] ?? n}`; case 'admit': return `${a} được đưa tới ${P}, ${min} sau khi gặp nạn`; case 'heal': return `${a} lành lặn ra viện sau ${Math.max(1, Math.round(e.x))} ngày`; case 'cripple': return `${a} mang tật suốt đời`; case 'collapse': return `${a} lên cơn nguy kịch ở ${P}${y}`;
      case 'crash': return `${a} gây ${n === 'alone' ? `tai nạn khi đang ${eraOf(w).ride.verb}` : n === 'walker' ? `tai nạn, đâm phải người đi đường${e.who.length > 1 ? ` là ${b}` : ''}` : `va chạm với ${b}`}${y}`; case 'call': return `${a} báo tin, ${min} sau khi chuyện xảy ra`; case 'nounit': return `gọi ${R[n as 'med']?.unit ?? n} mà không có đội nào${y}`; case 'reach': return `${R[n as 'med']?.unit ?? n} tới nơi sau ${min}`; case 'clean': return `dọn xong hiện trường, đường thông sau ${min}`;
      case 'fire': return `${kind(n)} bốc cháy${e.at >= 0 ? ` (${P})` : ''}${y}`; case 'spread': return `lửa lan sang ${kind(n)} bên cạnh`; case 'out': return `lửa tắt sau ${min}`; case 'ruin': return `${kind(n)} cháy rụi${y}`; case 'hero': return `${a} lao vào lửa kéo ${b} ra${n === 'foe' ? ', dù hai người là kẻ thù' : ''}`; case 'saved': return `${b} đưa ${a} ra khỏi đám cháy`;
    }
    return sayOne(w, e, prev, (i) => this.who(i, e.t)) + y; // chuyện đời thường: câu của `world`
  }
  /** kể một chuyện từ gốc tới ngọn, kèm nguyên nhân phụ đáng kể */
  story(id: number, max = 12): string {
    const all = chain(this.w, id), c = brief(all).slice(-max), main = new Set(all.map((e) => e.id)), out: string[] = [];
    let last = -1, prev: Ev | undefined;
    for (const e of c) { const run = all.filter((x) => x.k === e.k && x.id <= e.id && (!prev || x.id > prev.id)).length, s = this.line(e, prev) + (run > 1 && e.k === 'ill' ? `, sau ${run} lượt lây` : ''); prev = e; out.push(`${last < 0 ? `[${when(e.t)}]` : `${gap(e.t - last)},`} ${s}.`); last = e.t; for (const b of e.by.slice(1)) if (!main.has(b)) { main.add(b); out.push(`(Góp phần: ${this.line(this.w.log[b])}, ${when(this.w.log[b].t)}.)`); } }
    return out.join(' ');
  }
  /** kể một sự cố cùng mọi hậu quả của nó (cây con), theo thứ tự thời gian */
  aftermath(id: number, max = 18): string {
    const w = this.w, got = new Set([id]), list: Ev[] = [];
    for (let i = id + 1; i < w.log.length && list.length < max; i++) { const e = w.log[i]; if (e.t - w.log[id].t > 20 * DAY) break; const b = e.by.find((x) => got.has(x)); if (b !== undefined) { got.add(e.id); list.push(e); } }
    let last = w.log[id].t; const out = [this.story(id, 6)];
    for (const e of list) { out.push(`${gap(e.t - last)}, ${this.line(e, w.log[e.by.find((x) => got.has(x))!])}.`); last = e.t; }
    return out.join(' ');
  }
}
