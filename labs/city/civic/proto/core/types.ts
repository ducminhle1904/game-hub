import type { Civic } from '../civ/state.ts';
// Dữ liệu của thế giới. Mọi thứ là dữ liệu trần (không hàm, không tham chiếu vòng) để structuredClone là lưu được.
export const MIN = 60, HOUR = 3600, DAY = 86400;
/** Một năm có mấy ngày: bốn mùa, mỗi mùa một tuần sáu ngày (năm ngày làm, một ngày nghỉ). Đổi được (chia hết cho 4): già, sinh, học, mùa tính theo năm; ăn, làm, yêu, bệnh, tù tính theo ngày. Xem design.md mục Hai nhịp thời gian */
export const WEEK = 6, YEAR_DAYS = 12, YEAR = DAY * YEAR_DAYS;

/** tính nết, 0 tới 1 */
export interface Traits { temper: number; social: number; duty: number; brave: number; kind: number; honest: number; ambition: number }
export type Trait = keyof Traits;
/** no đói, sức, có bạn, vui: 0 cạn, 100 đầy */
export interface Needs { food: number; rest: number; company: number; fun: number }
export type Need = keyof Needs;

export type Act = 'home' | 'sleep' | 'eat' | 'work' | 'study' | 'drink' | 'shop' | 'stroll' | 'pray' | 'visit' | 'date' | 'mourn' | 'patient' | 'jail' | 'strike' | 'feast' | 'wait' | 'stay' | 'duty' | 'leave';

/** điều đọng lại trong lòng: sự kiện nào, vui hay buồn, nặng bao nhiêu (0 tới 100, nhạt dần) */
export interface Memory { e: number; v: 1 | -1; w: number; t: number }
/** p nghĩ gì về người kia. Hai chiều giữ riêng */
export interface Rel {
  /** quen bao nhiêu 0..100 */ fam: number; /** mến hay ghét -100..100 */ aff: number; /** rung động 0..100 */ spark: number;
  /** lần gần nhất gặp */ t: number; /** gặp lần đầu: lúc nào, ở đâu, đang làm gì (chưa ghi sổ) */ t0: number; p0: number; a0: Act;
  /** sự kiện cuối làm đổi hẳn quan hệ */ by: number; kind: 'none' | 'friend' | 'foe';
}
/** một buổi đang diễn ra, chưa ghi sổ. Chỉ khi có chuyện dính tới nó mới ghi (promote) */
export interface Session { act: Act; t: number; at: number; by: number[]; why: Why[]; ev: number; x: number }
/** hệ số đã đẩy xác suất lên: tên, nhân mấy lần, do sự kiện nào (-1: tính nết, giờ giấc, thời tiết) */
export type Why = [tag: string, mult: number, ev: number];

export interface Injury { sev: number; t: number; ev: number; /** chết lúc nào nếu không ai cứu */ die: number; kind: 'hurt' | 'stroke'; /** lý do nếu không qua khỏi */ why: Why[] }
export interface Sick { ill: number; ev: number; /** lây được từ, tới */ from: number; to: number; sev: number; /** đang lây (turnSick bật, unSick tắt) */ on: boolean }
export interface Appt { t: number; end: number; at: number; act: Act; ev: number }

export interface Person {
  id: number; name: string; sex: 0 | 1; born: number; died: number; left: number;
  mom: number; dad: number; kids: number[]; spouse: number; lover: number; /** người ngoài hôn nhân */ affair: number; affairEv: number; loveEv: number;
  hh: number; tr: Traits; /** tính nết này do chuyện gì mà ra */ trBy: Partial<Record<Trait, number>>;
  need: Needs; tn: number; stress: number; health: number; drunk: number; td: number; addict: number;
  org: number; post: number; edu: number; exp: number; jobEv: number; /** đi làm trễ, vắng */ slack: number; idleFrom: number; idleEv: number; retired: boolean;
  /** đúng một trong bốn cái này >= 0 khi còn sống trong thành phố */
  at: number; trip: number; unit: number; scene: number;
  act: Act; ta: number; te: number; slot: number; tok: number; sess: Session | null; /** buổi nhậu gần nhất, giữ qua đường về */ booze: Session | null; /** ngày đã xong ca, đã nghỉ */ workDay: number; skipDay: number;
  hurt: Injury | null; sick: Sick | null; immune: number[]; jailTo: number; jailEv: number; noDrive: number;
  appts: Appt[]; rel: Map<number, Rel>; mem: Memory[]; know: number[]; fav: Record<string, number>;
  /** trẻ con: điểm được chăm, số lần tính */ care: number; careN: number; /** phe, một lượt đi làm quy ra mét đi bộ, các nhóm đang thuộc (bit), đã qua lễ thành người lớn */ bloc: number; comm: number; g: number; big: boolean; preg: { t: number; dad: number; ev: number } | null;
}
export interface Household { id: number; home: number; who: number[]; money: number; /** ngày ăn còn trong bếp */ pantry: number; /** vì sao hết tiền; -1 là chưa túng */ brokeEv: number; /** khoản mất lớn gần nhất */ lossEv: number; car: number; debtDays: number; /** civic: thu nhập mỗi ngày, tiền nhà trên thu nhập, vợ chồng chờ con từ khi nào */ inc: number; burden: number; since: number; /** viện phí và thuế nhà đất, trung bình mỗi ngày trong một năm qua */ med: number; levy: number; /** sắp dọn khỏi thành phố, vì chuyện gì (-2: không) */ leaving: number }
export interface Place {
  id: number; kind: string; edge: number; off: number; side: 1 | -1; n: number; name: string; occ: number[]; org: number; hhs: number[]; cap: number;
  /** 1 mới, 0 đổ nát */ cond: number; closed: boolean; shut: number; shutEv: number; ill: number; fire: number; car: number[]; ruinEv: number;
  /** civic: bậc tầng, năm dựng (giây), chặng của kiểu nhà, chủ (-1 thành phố, -2 người ngoài), tiền thuê mỗi căn mỗi ngày, lô, công trường đang mở, từ khi nào bỏ trống */ tier: number; born: number; phase: number; own: number; rent: number; lot: number; site: number; idle: number;
}
export interface Post { role: string; wage: number; shift: number; off: number; who: number; /** vì sao trống */ ev: number; since: number }
export interface Org {
  id: number; at: number; kind: string; cash: number; owner: number; posts: Post[]; wageK: number; wageEv: number; bad: number; strike: number; strikeEv: number; ev: number; dead: boolean;
  /** lòng oán của thợ 0..100 và chuyện gây ra */ anger: number; angerEv: number; today: number; demand: number; demandEv: number;
  /** civic: hệ số giá bán, khách trung bình mỗi ngày, bỏ việc trong năm, tai nạn trong năm */ priceK: number; sold: number; quits: number; hurts: number;
}
export interface Car { id: number; hh: number; at: number; trip: number; scene: number; cond: number }
export interface Route { nodes: number[]; e0: number; o0: number; e1: number; o1: number; len: number }
export interface Trip { id: number; who: number[]; mode: 'walk' | 'ride' | 'unit'; car: number; unit: number; from: number; to: number; route: Route; v: number; t0: number; t1: number; act: Act; ev: number; why: Why[]; drive: number }
export type Help = 'med' | 'law' | 'fire' | 'tow';
export interface Unit { id: number; help: Help; base: number; crew: number[]; state: 'idle' | 'go' | 'work' | 'carry' | 'back' | 'off'; inc: number; trip: number; load: number[]; car: number }
export interface Incident {
  id: number; kind: 'crash' | 'fire' | 'brawl' | 'collapse' | 'murder' | 'arrest'; ev: number; at: number; edge: number; off: number; t: number;
  found: number; callEv: number; hurt: number[]; /** kẻ gây ra (sự thật) */ by: number; seen: number[]; cars: number[];
  want: Partial<Record<Help, number>>; sent: Partial<Record<Help, number>>; firstMed: number; blocked: boolean; size: number; open: boolean; /** sự kiện làm cứu hộ tới trễ */ lateEv: number; /** hồ sơ vụ án liên quan */ file: number; tries: number; lawDone: boolean; /** đã gọi người nghỉ ca của đội nào */ paged: Help[];
}
export interface Case { ev: number; kind: string; culprit: number; victim: number; seen: number[]; t: number; days: number; at: number; done: boolean; /** đang ngồi tù vì vụ này */ jailed: number; jailEv: number; sev: number; known: boolean }

export interface Ev { id: number; t: number; k: string; who: number[]; at: number; by: number[]; why: Why[]; /** số đo kèm (phút, tiền, mức) */ x: number; n: string; /** quan hệ giữa vai chính của nguyên nhân chính và vai chính ở đây */ kin: string }

export interface Node { x: number; y: number }
export interface Edge { a: number; b: number; len: number }
export interface CityMap { nodes: Node[]; edges: Edge[]; adj: number[][]; dist: Float64Array; next: Int16Array; blocked: number[]; onEdge: number[][]; /** civic: đường đã mở, đoạn qua sông, sức chứa, xe mới qua (tắt dần) và lúc đếm */ open: boolean[]; wet: boolean[]; lanes: number[]; flow: number[]; ft: number[]; /** xe qua mỗi đoạn, tắt dần theo ngày */ cnt: number[] }

export interface Town { cash: number; tax: number; mayor: number; mayorEv: number; anger: number; angerEv: number; weather: 'clear' | 'rain' | 'storm' | 'snow'; weatherEv: number; outbreak: number; outbreakEv: number; market: number; marketEv: number; curfew: number; curfewEv: number }

export interface QueueData { t: number[]; n: number[]; k: number[]; a: number[]; b: number[]; seq: number }
export interface World {
  v: number; seed: number; era: string; t: number; people: Person[]; alive: number[]; hhs: Household[]; places: Place[]; orgs: Org[]; cars: Car[]; units: Unit[];
  trips: Map<number, Trip>; incs: Map<number, Incident>; cases: Case[]; log: Ev[]; map: CityMap; q: QueueData; town: Town; byTag: Record<string, number[]>;
  /** thành phố tự học: xem civ/state.ts */ civ: Civic;
  nTrip: number; nInc: number; stat: Record<string, number>;
}
