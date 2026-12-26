// Hợp đồng chơi chung: tin nhắn, trạng thái và số cân bằng, dùng ở cả server lẫn trình duyệt. Không three.js, không DOM.
import type { BaseRoomInfo, BaseRoomListing, CommonClientMsg, CommonServerMsg } from '@hub/core/net/protocol.ts';
import type { BaitId, Catch, FishAction, FishAgent, IsleId, LegendId, RodId, Weather } from '../src/contracts.ts';

export const TICK = 20, DT = 1 / TICK, MAX_PLAYERS = 4;
/** giây giữa hai lần client gửi Pose */ export const SEND = 1 / 15;
export const INTERP = 0.15;
/** cộng vào cửa sổ giật cần để bù trễ mạng */ export const STRIKE_GRACE = 0.25;
/** m: đứng gần người đang kéo để kéo cùng */ export const HELP_R = 2.6;
/** m: từ người cầm vợt tới cá; cá phải cách người câu không quá SCOOP_DIST và đã đuối dưới SCOOP_STAMINA */
export const SCOOP_R = 5, SCOOP_DIST = 6.5, SCOOP_STAMINA = 0.5;
export const CHUM = { r: 6, sec: 45 };
/** Chuỗi cá: người khác nhau câu nối tiếp trong `sec` giây. Mỗi bậc thưởng thêm `bonus` giá cá bằng xu. */
export const STREAK = { sec: 60, max: 5, bonus: 0.1 };
/** Thanh gọi mực khổng lồ: mỗi con cá, mỗi bậc chuỗi, mỗi lần thả mồi chung. Chỉ đầy khi có từ 2 người. */
export const METER = { fish: 0.08, streak: 0.02, chum: 0.1 };
export const GIANT = { name: 'Mực Khổng Lồ', reward: 160, castR: 6, spot: { x: 0, z: -38 } };
/** giây chờ mọi người đồng ý đi đảo khác */ export const VOTE_SEC = 20;
/** Biểu cảm, phím 6 tới 9 */ export const EMOTES = ['Vẫy tay', 'Hoan hô', 'Lại đây', 'Nhảy múa'] as const;
/** Nhân vật; số thứ tự là `skin`, cùng thứ tự với Prop Hunt vì hai game chung hồ sơ */ export const SKINS = ['Knight', 'Barbarian', 'Mage', 'Rogue', 'Rogue_Hooded'] as const;

/** Tư thế để người khác vẽ. */
export type PoseKind = 'walk' | 'charge' | 'wait' | 'fight' | 'help' | 'giant' | 'busy';
/** Client tự quyết vị trí của mình (chơi hợp tác, không cần chống gian lận), gửi đều SEND. */
export interface Pose {
  x: number; y: number; z: number; yaw: number; pitch: number; /** m/s */ v: number;
  k: PoseKind; rod: RodId; /** đang cuốn */ reel: boolean; steer: number; lower: boolean;
  /** phao; null = chưa quăng */ lure: { x: number; y: number; z: number } | null;
  /** thuyền của mình; null = chưa có */ boat: { x: number; z: number; h: number; v: number } | null;
  /** id chủ chiếc thuyền đang ngồi (mình = đang lái), 0 = đang đứng */ aboard: number;
  /** id người mình đang kéo cùng, 0 = không */ help: number;
  /** trận của mình, máy mình tính */ f: FightPose | null;
}
export interface FightPose { fish: number; x: number; y: number; z: number; h: number; dist: number; tension: number; stamina: number; action: FishAction; warn: FishAction | null; pull: number }
export interface PState extends Pose { id: number }

export interface FishState extends FishAgent { /** người mà nó đang để ý hoặc mắc câu, 0 = không */ by: number }
/** roll: nằm yên; lunge: lao về phía `target`, người đó phải thả, người khác cuốn mạnh; dive: cả nhóm thả; heave: cả nhóm phải cuốn cùng lúc mới gỡ được. */
export type GiantAction = 'roll' | 'lunge' | 'dive' | 'heave' | 'tired';
export interface GiantLine { id: number; /** 0..1 */ tension: number; /** 0..1, 1 = đứt */ wear: number }
export interface GiantState {
  x: number; y: number; z: number; h: number; /** 0..1 độ trồi lên */ k: number; /** 0..1 */ hp: number; phase: number;
  action: GiantAction; warn: { action: GiantAction; k: number } | null; /** 0 = không nhắm ai */ target: number;
  /** 0..1 tiến độ khi cả nhóm đang cùng cuốn trong heave */ heave: number;
  lines: GiantLine[]; /** giây còn lại trước khi bỏ đi */ left: number;
}
export interface Zone { x: number; z: number; /** giây còn lại */ left: number }
export interface Voyage { isle: IsleId; by: number; yes: number[]; /** giờ server hết hạn */ ends: number }
/** Trạng thái chung của phòng, gửi trong mọi snapshot. */
export interface Shared {
  isle: IsleId; hour: number; day: number; weather: Weather; legend: { id: LegendId; x: number; z: number; k: number } | null;
  /** 0..1 */ meter: number; streak: number; /** giờ server chuỗi hết hạn */ streakEnds: number;
  chum: Zone | null; giant: GiantState | null; voyage: Voyage | null;
}

export type ClientMsg = CommonClientMsg
  | { t: 'me'; p: Pose; /** huyền thoại mình đã đủ điều kiện gặp */ legends: LegendId[]; luck: boolean }
  | { t: 'cast'; x: number; z: number; bait: BaitId } | { t: 'reel' } | { t: 'twitch' } | { t: 'strike' }
  /** trận của mình kết thúc; net = id người vợt được, 0 = tự kéo */
  | { t: 'end'; fish: number; res: 'landed' | 'snapped' | 'escaped'; net: number }
  | { t: 'scoop'; to: number } | { t: 'missed'; from: number }
  | { t: 'chum'; x: number; z: number } | { t: 'point'; x: number; z: number } | { t: 'emote'; n: number }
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
  | { e: 'voyage'; k: 'ask' | 'go' | 'cancel'; isle: IsleId; by: number } | { e: 'thunder' };

export type RoomListing = BaseRoomListing & { isle: IsleId };
export type RoomInfo = BaseRoomInfo & { isle: IsleId };
export type ServerMsg = CommonServerMsg<RoomInfo, RoomListing>
  /** p mỗi tick; f (đàn cá) cách một tick */ | { t: 's'; now: number; p: PState[]; f?: FishState[]; w: Shared }
  | { t: 'ev'; l: CoopEvent[] };
