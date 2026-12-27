// Hợp đồng chơi chung: tin nhắn, trạng thái và số cân bằng, dùng ở cả server lẫn trình duyệt. Không three.js, không DOM.
import type { BaseRoomInfo, BaseRoomListing, CommonClientMsg, CommonServerMsg } from '@hub/core/net/protocol.ts';
import type { BaitId, Catch, FishAction, FishAgent, IsleId, LegendId, RodId, SpeciesId, Weather } from '../src/contracts.ts';

export const TICK = 20, DT = 1 / TICK, MAX_PLAYERS = 4;
/** giây giữa hai lần client gửi Pose */ export const SEND = 1 / 10;
export const INTERP = 0.15;
/** giây server giữ chỗ người rớt mạng */ export const AWAY = 60;
/** giây máy người chơi chờ nối lại rồi mới về chơi một mình: bỏ cuộc trước server một chút, để lần nối cuối vẫn còn chỗ */ export const GIVE_UP = AWAY - 4;
/** cộng vào cửa sổ giật cần để bù trễ mạng */ export const STRIKE_GRACE = 0.25;
/** m: đứng gần người đang kéo để kéo cùng */ export const HELP_R = 2.6;
/** m: từ người cầm vợt tới cá; cá phải cách người câu không quá SCOOP_DIST và đã đuối dưới SCOOP_STAMINA */
export const SCOOP_R = 5, SCOOP_DIST = 6.5, SCOOP_STAMINA = 0.5;
export const CHUM = { r: 6, sec: 45 };
/** Chuỗi cá: người khác nhau câu nối tiếp trong `sec` giây. Mỗi bậc thưởng thêm `bonus` giá cá bằng xu. */
export const STREAK = { sec: 60, max: 5, bonus: 0.1 };
/** Thanh gọi trùm: mỗi con cá, mỗi bậc chuỗi, mỗi lần thả mồi chung. Chỉ đầy khi có từ 2 người. */
export const METER = { fish: 0.08, streak: 0.02, chum: 0.1 };
/** Trùm: quăng cách nó không quá castR thì mắc dây; chỗ nổi lên chung cho mọi đảo vì khu đầu cầu giống nhau. */
export const GIANT = { castR: 6, spot: { x: 0, z: -38 } };
/** Mỗi đảo một trùm. short: tên gọi tắt trong HUD; acts: các đòn nó dùng, đòn cuối là đòn riêng của nó (mực thì không có). Xu = 160 × ISLE_PAY, làm tròn. */
export const GIANTS: Record<IsleId, { kind: GiantKind; name: string; short: string; reward: number; acts: readonly GiantAttack[] }> = {
  bay: { kind: 'squid', name: 'Mực Khổng Lồ', short: 'mực', reward: 160, acts: ['lunge', 'dive', 'heave'] },
  frost: { kind: 'narwhal', name: 'Kỳ Lân Biển', short: 'kỳ lân', reward: 210, acts: ['lunge', 'dive', 'freeze'] },
  ember: { kind: 'crab', name: 'Cua Dung Nham', short: 'cua', reward: 290, acts: ['lunge', 'heave', 'heat'] },
  ruins: { kind: 'turtle', name: 'Rùa Cổ Thành', short: 'rùa', reward: 385, acts: ['dive', 'heave', 'turn'] },
};
/** Đơn hàng chung: một đơn dài một ngày game; `gap` giây nghỉ giữa hai đơn; ai cũng góp thì thưởng nhân `all`. */
export const ORDER = { sec: 720, gap: 20, all: 1.5 };
/** Việc chung bất chợt: chờ `gap` giây (ngẫu nhiên trong khoảng) sau việc trước, chỉ khi có từ 2 người và không có trùm. Xu mỗi người, nhân hệ số đảo; bait = số mồi tặng thêm. */
export const JOB_GAP: readonly [number, number] = [90, 150];
export const JOBS = {
  /** đàn cá về một vùng nước: cả nhóm bắt đủ số con */ rush: { name: 'Đàn cá về', sec: 90, coins: 60, bait: 0 },
  /** thay phiên: đúng người tới lượt mới được tính */ relay: { name: 'Câu tiếp sức', sec: 75, coins: 70, bait: 0 },
  /** quăng dây vào thùng rồi từ 2 người cuốn cùng lúc mới kéo về được */ crate: { name: 'Thùng hàng trôi', sec: 100, coins: 80, bait: 3 },
  /** chỉ một người thấy ánh nhẫn, người khác mới câu được */ ring: { name: 'Chiếc nhẫn vàng', sec: 120, coins: 90, bait: 0 },
  /** mỗi người chỉ biết mình cách kho báu bao xa; từ 2 người cùng đào */ chest: { name: 'Kho báu chôn giấu', sec: 120, coins: 70, bait: 3 },
} as const;
export const ISLE_PAY: Record<IsleId, number> = { bay: 1, frost: 1.3, ember: 1.8, ruins: 2.4 };
/** m: quăng cách thùng không quá castR thì mắc dây; thùng tới gần đầu cầu hơn `dock` là xong */ export const CRATE = { castR: 5, dock: 3 };
/** m: người khác quăng cách nhẫn không quá castR thì con cá ngậm nhẫn tới cắn */ export const RING = { castR: 3.5 };
/** m: đứng gần kho báu để đào (giữ E); giây đào khi đủ người */ export const CHEST = { r: 2.2, sec: 3 };
/** Nồi canh chung: mọi người mỗi người góp một con thì cả nhóm được may mắn base + each × số loài khác nhau (giây); nguội `cool` giây. r = tầm bấm E. */
export const POT = { base: 60, each: 30, cool: 180, r: 2 };
/** chỗ đặt nồi, chung cho mọi đảo vì khu đầu cầu giống nhau */ export const POT_AT = { x: 2.4, z: -3.2 };
/** m: tặng cá cho người đứng gần */ export const GIFT_R = 3;
/** Cấp bậc theo số việc chung đã xong. */
export const RANKS: readonly [need: number, name: string][] = [[0, 'Lính mới'], [3, 'Thuỷ thủ'], [10, 'Thuyền phó'], [25, 'Thuyền trưởng'], [50, 'Sói biển']];
export const rankOf = (done: number): string => RANKS.findLast(([n]) => done >= n)![1];
/** giây chờ mọi người đồng ý đi đảo khác */ export const VOTE_SEC = 20;
/** Biểu cảm, phím 6 tới 9 */ export const EMOTES = ['Vẫy tay', 'Hoan hô', 'Lại đây', 'Nhảy múa'] as const;
/** Nhân vật; số thứ tự là `skin`, cùng thứ tự với Prop Hunt vì hai game chung hồ sơ */ export const SKINS = ['Knight', 'Barbarian', 'Mage', 'Rogue', 'Rogue_Hooded'] as const;

/** Tư thế để người khác vẽ. */
export type PoseKind = 'walk' | 'charge' | 'wait' | 'fight' | 'help' | /** mắc dây vào vật chung: trùm hoặc thùng hàng */ 'giant' | /** đang giữ E đào kho báu */ 'dig' | 'busy';
/** Client tự quyết vị trí của mình (chơi hợp tác, không cần chống gian lận), gửi đều SEND. */
export interface Pose {
  x: number; y: number; z: number; yaw: number; pitch: number; /** m/s */ v: number;
  k: PoseKind; rod: RodId; /** đang cuốn */ reel: boolean; steer: number; lower: boolean;
  /** phao; null = chưa quăng */ lure: { x: number; y: number; z: number } | null;
  /** thuyền của mình; null = chưa có */ boat: { x: number; z: number; h: number; v: number } | null;
  /** id chủ chiếc thuyền đang ngồi (mình = đang lái), 0 = đang đứng */ aboard: number;
  /** id người mình đang kéo cùng, 0 = không */ help: number;
  /** trận của mình, máy mình tính */ f: FightPose | null;
  /** số việc chung đã xong, để hiện cấp bậc */ crew: number;
  /** số lần nhấp chuột từ lúc mắc dây vào trùm; server tính theo hiệu số nên không sót nhịp dù gói tin thưa */ taps: number;
}
export interface FightPose { fish: number; x: number; y: number; z: number; h: number; dist: number; tension: number; stamina: number; action: FishAction; warn: FishAction | null; pull: number }
export interface PState extends Pose { id: number }

export interface FishState extends FishAgent { /** người mà nó đang để ý hoặc mắc câu, 0 = không */ by: number }
export type GiantKind = 'squid' | 'narwhal' | 'crab' | 'turtle';
/** lunge: lao về phía `target`, người đó phải thả, người khác cuốn mạnh; dive: cả nhóm thả; heave: cả nhóm phải cuốn cùng lúc mới gỡ được.
 * freeze (kỳ lân): dây của `target` đông cứng, người đó buông tay, người khác nhấp chuột liên tục để đập băng; không kịp thì đứt dây.
 * heat (cua): dây nóng, từng nhịp chỉ `target` được cuốn, người khác phải thả; hết nhịp thì đổi người.
 * turn (rùa): nó xoay mình, cả nhóm phải cùng ghì cần về phía `dir` thì mới lật được nó. */
export type GiantAttack = 'lunge' | 'dive' | 'heave' | 'freeze' | 'heat' | 'turn';
export type GiantAction = 'roll' | GiantAttack | 'tired';
export interface GiantLine { id: number; /** 0..1 */ tension: number; /** 0..1, 1 = đứt */ wear: number }
export interface GiantState {
  kind: GiantKind;
  x: number; y: number; z: number; h: number; /** 0..1 độ trồi lên */ k: number; /** 0..1 */ hp: number; phase: number;
  action: GiantAction; warn: { action: GiantAction; k: number } | null; /** 0 = không nhắm ai */ target: number;
  /** 0..1. heave: tiến độ cùng cuốn; freeze: phần băng đã vỡ; turn: phần đã lật; heat: phần đã qua của nhịp hiện tại */ heave: number;
  /** turn: phía phải ghì cần, -1 = trái (A), 1 = phải (D); lúc khác 0 */ dir: -1 | 0 | 1;
  lines: GiantLine[]; /** giây còn lại trước khi bỏ đi */ left: number;
}
export interface Zone { x: number; z: number; /** giây còn lại */ left: number }
export interface Voyage { isle: IsleId; by: number; yes: number[]; /** giờ server hết hạn */ ends: number }
/** Một dòng của đơn hàng. species: đúng loài; big: nặng từ `min` kg; night: bắt lúc đêm; kinds: số loài khác nhau. */
export interface OrderLine { kind: 'species' | 'big' | 'night' | 'kinds'; species: SpeciesId | null; min: number; goal: number; have: number }
export interface Order { n: number; lines: OrderLine[]; /** id người đã góp (câu, kéo cùng hoặc vợt) */ by: number[]; /** giờ server hết hạn */ ends: number; /** xu mỗi người */ reward: number }
export type JobKind = keyof typeof JOBS;
/** Việc bất chợt đang diễn ra; mỗi lúc một việc. ends: giờ server hết hạn (relay: hết lượt của người đang câu). */
export type Job = { n: number; ends: number } & (
  | { k: 'rush'; x: number; z: number; have: number; goal: number }
  | { k: 'relay'; /** thứ tự lượt, 2 người thì mỗi người hai lượt */ ids: number[]; i: number }
  | { k: 'crate'; x: number; y: number; z: number; /** 1 = xa nhất, 0 = tới cầu */ far: number; /** sóng sắp giật 0..1, 0 = không */ warn: number; /** đang giật: cuốn là căng dây */ surge: boolean; lines: GiantLine[] }
  | { k: 'ring'; x: number; z: number; spotter: number; /** id người đang nhử được nó, 0 = nó đang bơi tự do */ by: number }
  | { k: 'chest'; x: number; z: number; /** 0..1 */ dig: number; /** số người đang đào */ on: number });
export interface PotState { /** id người đã góp */ by: number[]; kinds: SpeciesId[]; /** giờ server dùng lại được, 0 = đang sẵn */ cool: number }
/** Trạng thái chung của phòng, gửi trong mọi snapshot. */
export interface Shared {
  isle: IsleId; hour: number; day: number; weather: Weather; legend: { id: LegendId; x: number; z: number; k: number } | null;
  /** 0..1 */ meter: number; streak: number; /** giờ server chuỗi hết hạn */ streakEnds: number;
  chum: Zone | null; giant: GiantState | null; voyage: Voyage | null;
  /** null khi mới có một người hoặc đang nghỉ giữa hai đơn */ order: Order | null; job: Job | null; pot: PotState;
}

export type ClientMsg = CommonClientMsg
  | { t: 'me'; p: Pose; /** huyền thoại mình đã đủ điều kiện gặp */ legends: LegendId[]; luck: boolean }
  | { t: 'cast'; x: number; z: number; bait: BaitId } | { t: 'reel' } | { t: 'twitch' } | { t: 'strike' }
  /** trận của mình kết thúc; net = id người vợt được, 0 = tự kéo */
  | { t: 'end'; fish: number; res: 'landed' | 'snapped' | 'escaped'; net: number }
  | { t: 'scoop'; to: number } | { t: 'missed'; from: number }
  | { t: 'chum'; x: number; z: number } | { t: 'point'; x: number; z: number } | { t: 'emote'; n: number }
  /** góp một con vào nồi canh */ | { t: 'pot'; species: SpeciesId } | { t: 'gift'; to: number; c: Catch }
  | { t: 'sail'; isle: IsleId } | { t: 'vote'; on: boolean };

export type CoopEvent =
  /** cá với mồi của `by`; hooked = giật trúng, máy của `by` mở trận với `fish` */
  | { e: 'interest' | 'nibble' | 'bite' | 'missed' | 'spook' | 'hooked'; by: number; fish: FishState } | { e: 'early'; by: number }
  | { e: 'splash'; id: number; x: number; z: number; power: number }
  /** share: id người kéo cùng và người vợt, mỗi người nhận một con y hệt; bonus: xu thưởng chuỗi cho mỗi người nhận */
  | { e: 'landed'; by: number; c: Catch; share: number[]; net: number; streak: number; bonus: number }
  | { e: 'lost'; by: number; res: 'snapped' | 'escaped'; species: FishAgent['species'] }
  /** `from` thò vợt vào trận của `to`; máy của `to` xử rồi trả 'end' hoặc 'missed' */ | { e: 'scoop'; from: number; to: number } | { e: 'scoopMiss'; from: number; to: number }
  | { e: 'chum'; id: number; x: number; z: number } | { e: 'point'; id: number; x: number; z: number } | { e: 'emote'; id: number; n: number }
  | { e: 'giant'; k: 'near' | 'hook' | 'snap' | 'phase' | 'win' | 'gone'; id: number; /** win: id những người từng mắc dây, mỗi người được thưởng */ share: number[] }
  /** line: dòng vừa đủ; done: share = người được trả, all = cả phòng đều góp, coins = xu mỗi người đã tính thưởng */
  | { e: 'order'; k: 'new' | 'line' | 'done' | 'late'; line: number; share: number[]; all: boolean; coins: number }
  /** id: người vừa làm được một bước (step) hoặc đứt dây (snap); win: share = người được thưởng */
  | { e: 'job'; k: 'start' | 'step' | 'hook' | 'snap' | 'win' | 'lose'; job: JobKind; id: number; share: number[]; coins: number; bait: number }
  /** served: sec = giây may mắn cho cả phòng */ | { e: 'pot'; k: 'add' | 'served'; id: number; species: SpeciesId; sec: number }
  | { e: 'gift'; from: number; to: number; c: Catch }
  | { e: 'voyage'; k: 'ask' | 'go' | 'cancel'; isle: IsleId; by: number } | { e: 'thunder' };

export type RoomListing = BaseRoomListing & { isle: IsleId };
export type RoomInfo = BaseRoomInfo & { isle: IsleId };
export type ServerMsg = CommonServerMsg<RoomInfo, RoomListing>
  /** p mỗi tick; f (đàn cá) cách một tick */ | { t: 's'; now: number; p: PState[]; f?: FishState[]; w: Shared }
  | { t: 'ev'; l: CoopEvent[] };
