import type { Civic } from '../civ/state.ts';
// Dữ liệu của thế giới. Mọi thứ là dữ liệu trần (không hàm, không tham chiếu vòng) để structuredClone là lưu được.
import type { CityMap as Art, Step } from '../citygen/types.ts';
import type { Gathering } from './daily.ts';
import type { Site } from './plan.ts';
export const MIN = 60, HOUR = 3600, DAY = 86400;
/** Một năm có mấy ngày: bốn mùa, mỗi mùa ba ngày; tuần sáu ngày (năm ngày làm, một ngày nghỉ). Đổi được (chia hết cho 4): già, sinh, học, mùa tính theo năm; ăn, làm, yêu, bệnh, tù tính theo ngày. Xem design.md mục Hai nhịp thời gian */
export const WEEK = 6, YEAR_DAYS = 12, YEAR = DAY * YEAR_DAYS;

/** tính nết, 0 tới 1 */
export interface Traits { temper: number; social: number; duty: number; brave: number; kind: number; honest: number; ambition: number }
export type Trait = keyof Traits;
/** no đói, sức, có bạn, vui: 0 cạn, 100 đầy */
export interface Needs { food: number; rest: number; company: number; fun: number }
export type Need = keyof Needs;

export type Act = 'home' | 'sleep' | 'eat' | 'work' | 'study' | 'drink' | 'shop' | 'stroll' | 'pray' | 'visit' | 'date' | 'mourn' | 'patient' | 'jail' | 'strike' | 'feast' | 'wait' | 'stay' | 'duty' | 'leave' | 'save';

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
  mom: number; dad: number; kids: number[]; spouse: number; lover: number; /** người ngoài hôn nhân */ affair: number; affairEv: number; loveEv: number; /** đang phải lòng ai mà chưa ngỏ; -1: không */ crush: number;
  hh: number; tr: Traits; /** tính nết này do chuyện gì mà ra */ trBy: Partial<Record<Trait, number>>;
  need: Needs; tn: number; stress: number; health: number; drunk: number; td: number; addict: number;
  org: number; post: number; edu: number; exp: number; jobEv: number; /** đi làm trễ, vắng */ slack: number; idleFrom: number; idleEv: number; retired: boolean; /** số lần có án */ rap: number; /** luật thời đó giữ người này làm nô lệ, từ sự kiện nào; -1: tự do. Con theo mẹ */ bound: number;
  /** đúng một trong bốn cái này >= 0 khi còn sống trong thành phố */
  at: number; trip: number; unit: number; scene: number;
  act: Act; ta: number; te: number; slot: number; /** chỗ ngồi đứng nằm trên bản đồ, -1: không giữ được chỗ */ spot: number; /** quen từ lúc mình chưa đủ 18 mà người ấy hơn mình trên 3 tuổi: không bao giờ thành chuyện yêu. Giữ suốt đời, kể cả khi đã quên nhau */ elder: number[]; /** đang hẹn hò, hay đang trên đường tới chỗ hẹn với ai; -1: không */ mate: number; /** còn đi tiếp bằng buýt */ onward: Onward | null; /** đang ở đâu trong nhà; null: ngoài phố, hay nơi không có nhà */ step: Indoor | null; /** đứng, nằm chỗ nào ngoài trời: ở hiện trường, ở công viên; null: ngay điểm xảy ra vụ việc hay giữa khu */ pos: Vec | null; tok: number; sess: Session | null; /** buổi nhậu gần nhất, giữ qua đường về */ booze: Session | null; /** ngày đã xong ca, đã nghỉ */ workDay: number; skipDay: number; /** nghỉ trưa rồi quay lại làm lúc nào; -1: chưa nghỉ trưa bao giờ */ back: number;
  hurt: Injury | null; sick: Sick | null; immune: number[]; jailTo: number; jailEv: number; noDrive: number;
  appts: Appt[]; rel: Map<number, Rel>; mem: Memory[]; know: number[]; fav: Record<string, number>;
  /** trẻ con: điểm được chăm, số lần tính */ care: number; careN: number; /** phe, một lượt đi làm quy ra mét đi bộ, các nhóm đang thuộc (bit), đã qua lễ thành người lớn */ bloc: number; comm: number; /** lên đường đi làm từ lúc nào */ out: number; g: number; big: boolean; preg: { t: number; dad: number; ev: number } | null;
}
export interface Household { id: number; home: number; who: number[]; money: number; /** ngày ăn còn trong bếp */ pantry: number; /** vì sao hết tiền; -1 là chưa túng */ brokeEv: number; /** khoản mất lớn gần nhất */ lossEv: number; car: number; debtDays: number; /** sắp dọn khỏi thành phố, vì chuyện gì (-2: không) */ leaving: number; /** con vật nhà nuôi, từ sự kiện nào; -1: không */ pet: number; /** civic: thu nhập mỗi ngày, tiền nhà trên thu nhập, vợ chồng chờ con từ khi nào */ inc: number; burden: number; since: number; /** viện phí và thuế nhà đất, trung bình mỗi ngày trong một năm qua */ med: number; levy: number }
/** Quãng đi trong nhà số `b` của bản đồ: từ nút `n` lùi `o` mét về phía cửa, tới nút `m` lùi `q` mét, từ giây `t0` tới `t1`. Đứng yên thì `t0` = `t1` */
export interface Indoor { b: number; n: number; o: number; m: number; q: number; t0: number; t1: number }
/** Cây lối đi của một nhà. `up`: nút cha, về phía cửa. `len`: mét tới nút cha. `deep`: mét tới cửa */
export interface Tree { up: number[]; len: number[]; deep: number[] }
export type Vec = readonly [x: number, y: number];
/** Một điểm mà người đi bộ (vỉa hè `wl`, mét `wo`, cách ngưỡng cửa `stub` mét) và xe (làn `rl`, mét `ro`) đều tới được */
export interface Spot { road: number; x: number; y: number; wl: number; wo: number; stub: number; rl: number; ro: number }
export interface Place extends Spot {
  id: number; kind: string; /** loại mặt bằng, số nhà trên bản đồ của art, số thứ tự trong `Plan.sites` */ site: string; b: number; lot: number; /** chỗ ngồi đứng nằm theo công dụng: số hiệu trên bản đồ */ seats: Record<string, number[]>; /** từ cửa tới một chỗ trong nhà, trung bình, mét */ deep: number; n: number; name: string; occ: number[]; org: number; hhs: number[]; cap: number;
  /** 1 mới, 0 đổ nát */ cond: number; closed: boolean; shut: number; shutEv: number; ill: number; fire: number; car: number[]; ruinEv: number; /** nhà đã phá: chỉ còn cái tên để sổ nhắc lại */ gone?: true;
  /** công viên, quảng trường, nghĩa trang: từng chỗ đứng, chỗ ngồi, ghế băng ở đầu danh sách, chỗ đứng sát để dành lúc đông ở cuối, sau chỗ thứ `roomy` */ nooks?: Spot[]; roomy?: number;
  /** trong nhà: chỗ đứng cho người không có ghế, từng cặp [nút, lùi mấy mét về phía cửa], gần cửa trước */ stands?: number[]; /** số người đang trên đường tới */ due: number;
  /** civic: khu, giá đất (100 là thường), chủ (-1 thành phố, -2 người ngoài), tiền thuê mỗi ngày, năm dựng (giây), chặng của kiểu nhà, công trường đang mở, từ khi nào bỏ trống */ ward: number; val: number; own: number; rent: number; born: number; phase: number; job: number; idle: number;
}
export interface Post { role: string; wage: number; shift: number; off: number; who: number; /** vì sao trống */ ev: number; since: number }
export interface Org {
  id: number; at: number; kind: string; cash: number; owner: number; posts: Post[]; wageK: number; wageEv: number; bad: number; strike: number; strikeEv: number; ev: number; dead: boolean;
  /** lòng oán của thợ 0..100 và chuyện gây ra */ anger: number; angerEv: number; today: number; demand: number; demandEv: number;
  /** civic: hệ số giá bán, khách trung bình mỗi ngày, bỏ việc trong năm, tai nạn trong năm */ priceK: number; sold: number; quits: number; hurts: number;
}
export interface Car { id: number; hh: number; at: number; trip: number; scene: number; cond: number; /** số hiệu ô đậu đang giữ, -1: trong sân */ bay: number }
/** ô đậu trên bản đồ: số hiệu, hướng xe; `x`, `y` là tâm ô, `rl`, `ro` là chỗ trên làn mà xe tạt vào ô */
export interface Bay extends Spot { id: number; yaw: number }
/** Tuyến buýt. `path`: vòng kín xe chạy; `at[i]`: mét thứ mấy thì dừng ở trạm `sites[i]`; `lane[i]`: trạm đó ở làn thứ mấy của tuyến; `turn[i]`: số lần rẽ tới trạm kế. Giờ giấc do `timetable` điền: `on[i]` giây tới trạm, `go[i]` giây chạy tới trạm kế, `stay` giây đỗ, `n` xe */
export interface Line { /** tuyến số mấy trên bản đồ */ bus: number; path: Vec[]; len: number; at: number[]; sites: number[]; lanes: number[]; turns: number[]; lane: number[]; turn: number[]; roads: number[]; on: number[]; go: number[]; stay: number; loop: number; n: number }
/** đang đi buýt: cuối cùng tới đâu làm gì, tuyến nào, lên trạm `i` xuống trạm `j` */
export interface Onward { to: number; act: Act; ev: number; why: Why[]; l: number; i: number; j: number }
/** `seg`: bộ ba (liên kết, từ mét, tới mét) nối nhau, đi lùi thì mét giảm. `net` 0 vỉa hè, 1 làn xe. `s0`, `s1`: từ ngưỡng cửa `a`, `b` ra vỉa hè hay ra xe */
export interface Route { net: 0 | 1; seg: number[]; s0: number; s1: number; len: number; a: Vec; b: Vec }
export interface Trip { id: number; who: number[]; mode: 'walk' | 'ride' | 'unit' | 'bus'; car: number; unit: number; /** xem `code` trong bus.ts; -1: không đi buýt */ bus: number; /** chuyến đi bộ ra xe: tới nơi thì lái chiếc này đi tiếp; -1: không */ then: number; from: number; to: number; route: Route; v: number; /** ra khỏi chỗ ngồi lúc `tb`, ra khỏi cửa lúc `t0` */ tb: number; t0: number; t1: number; /** quãng từ chỗ ngồi ra cửa, mỗi người bốn số: nhà số mấy, nút, lùi mấy mét, tới cửa lúc nào. Nhà -1: đã đứng sẵn ở đầu lộ trình; -2: đang ở ngoài phố, hai số giữa là toạ độ */ ex: number[]; act: Act; ev: number; why: Why[]; drive: number }
export type Help = 'med' | 'law' | 'fire' | 'tow';
export interface Unit { id: number; help: Help; base: number; crew: number[]; state: 'idle' | 'go' | 'work' | 'carry' | 'back' | 'off'; inc: number; trip: number; load: number[]; car: number }
export interface Incident extends Spot {
  id: number; kind: 'crash' | 'fire' | 'brawl' | 'collapse' | 'murder' | 'arrest'; ev: number; at: number; t: number;
  found: number; callEv: number; hurt: number[]; /** kẻ gây ra (sự thật) */ by: number; seen: number[]; cars: number[];
  want: Partial<Record<Help, number>>; sent: Partial<Record<Help, number>>; firstMed: number; blocked: boolean; size: number; open: boolean; /** sự kiện làm cứu hộ tới trễ */ lateEv: number; /** hồ sơ vụ án liên quan */ file: number; tries: number; lawDone: boolean; /** đã gọi người nghỉ ca của đội nào */ paged: Help[];
}
export interface Case { ev: number; kind: string; culprit: number; victim: number; seen: number[]; t: number; days: number; at: number; done: boolean; /** đang ngồi tù vì vụ này */ jailed: number; jailEv: number; sev: number; known: boolean }

export interface Ev { id: number; t: number; k: string; who: number[]; at: number; by: number[]; why: Why[]; /** số đo kèm (phút, tiền, mức) */ x: number; n: string; /** quan hệ giữa vai chính của nguyên nhân chính và vai chính ở đây */ kin: string }

/** `n` nút; liên kết có đường vẽ, mét, thuộc phố nào. Lưới xe: nút là làn, liên kết từ `n` trở đi là chỗ rẽ. `bend`: 0 đi thẳng, 1 rẽ, 2 quay đầu */
export interface Net { n: number; lane: boolean; bend: number[]; path: Vec[][]; len: number[]; road: number[]; a: number[]; b: number[]; arc: [to: number, cost: number, link: number][][]; dist: Float64Array; next: Int32Array }
export interface CityMap { era: string; seed: number; /** bản đồ của `art` lúc này. Không lưu: dựng lại từ seed rồi phát lại `World.steps` */ art: Art; /** mọi mặt bằng từng có; nơi đã phá thì `b` là -1 */ sites: Site[]; walk: Net; ride: Net; /** phố đang bị chặn */ blocked: number[]; /** nơi chốn trên mỗi phố */ onEdge: number[][]; /** lối đi trong từng nhà, theo số nhà của bản đồ */ tree: Tree[]; /** mỗi chỗ ngồi đứng nằm ở nút nào của cây lối đi */ node: number[]; /** ghế chung: các ghế cùng nơi cách không quá hai mét, gần trước */ beside: number[][]; /** ô đậu xe theo số hiệu */ bays: Map<number, Bay>; lines: Line[]; /** từng tuyến: đã trễ bao nhiêu giây so với bảng giờ, đang dừng từ lúc nào (-1: đang chạy) */ lag: number[]; held: number[] }

export interface Town { cash: number; /** quỹ lúc hội đồng họp thu chi lần trước */ was: number; tax: number; taxEv: number; mayor: number; mayorEv: number; anger: number; angerEv: number; weather: 'clear' | 'rain' | 'storm' | 'snow'; weatherEv: number; outbreak: number; outbreakEv: number; market: number; marketEv: number; curfew: number; curfewEv: number; /** lần gần nhất cả phố làm chung một việc */ bondEv: number }

/** một việc làm đổi hình thành phố: lúc nào, do sự kiện nào, việc gì */
export interface Built { at: number; ev: number; step: Step }
export interface QueueData { t: number[]; n: number[]; k: number[]; a: number[]; b: number[]; seq: number }
export interface World {
  v: number; seed: number; era: string; t: number; /** một giây thật ở nhịp 1x là mấy giây thành phố */ S: number; people: Person[]; alive: number[]; hhs: Household[]; places: Place[]; orgs: Org[]; cars: Car[]; units: Unit[];
  trips: Map<number, Trip>; incs: Map<number, Incident>; cases: Case[]; log: Ev[]; /** sổ đã làm tròn tới đâu */ mark: number; map: CityMap; q: QueueData; town: Town; byTag: Record<string, number[]>; /** thành phố tự học: xem civ/state.ts */ civ: Civic;
  nTrip: number; nInc: number; /** mốc cuối năm kế tiếp */ yearEnd: number; stat: Record<string, number>; /** ai đang giữ chỗ ngồi nào, -1 trống */ seat: number[]; /** buổi đã hẹn, chưa tới giờ */ plans: Gathering[]; /** mọi lần thành phố đổi hình, theo thứ tự */ steps: Built[];
}
