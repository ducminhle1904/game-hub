// Giao thức và dữ liệu dùng chung hai phía. Toạ độ mét, y lên; yaw: hướng mặt = (sin yaw, cos yaw).
import type { BaseRoomInfo, BaseRoomListing, CommonClientMsg, CommonServerMsg } from '@hub/core/net/protocol.ts';

export interface V2 { x: number; z: number }
export interface V3 extends V2 { y: number }
/** ship: màn mở đầu trong tàu Hải Âu; reu: hành tinh Rêu */ export type Place = 'ship' | 'reu';

/** USE giữ hoặc bấm: xem shared/use.ts (server tự tìm cạnh lên giữa hai input). */
export const BTN = { RUN: 1, JUMP: 2, AIM: 4, FIRE: 8, USE: 16 } as const;
export interface Input {
  q: number; b: number;
  /** hướng đi trong thế giới, dài tối đa 1 */ mx: number; mz: number;
  /** hướng ngắm: ngang và ngẩng (rad, dương = lên) */ yaw: number; pit: number;
  /** mốc giờ đang nhìn quái (net.view - INTERP), để server lùi quái về đúng chỗ khi bắn */ v: number;
}
export interface MoveState extends V3 { vx: number; vy: number; vz: number; yaw: number; air: 0 | 1; stun: number }

/** Cờ của SnapPlayer. DRAG: kéo đồ nặng một mình; DUO: khiêng đôi; HELP: đang cứu bạn; CRATE: ôm thùng; WORK: đang giữ E làm việc; BED: nằm ngủ; SEAT: ngồi trong tàu; DIG: việc đó là đào mạch (đi cùng WORK). */
export const F = { RUN: 1, AIR: 2, AIM: 4, DOWN: 8, DRAG: 16, DUO: 32, HELP: 64, CRATE: 128, WORK: 256, BED: 512, SEAT: 1024, DIG: 2048 } as const;
export interface SnapPlayer extends V3 {
  id: number; yaw: number; pit: number; vx: number; vz: number; f: number;
  /** máu, oxy, pin: 0..100 */ hp: number; o2: number; en: number;
}
/** k: chỉ số FOES. st: 0 đứng, 1 đi, 2 báo trước đòn, 3 ra đòn, 4 choáng vì trúng đạn, 5 chết */
export interface SnapFoe extends V3 { id: number; k: number; yaw: number; st: 0 | 1 | 2 | 3 | 4 | 5; /** 0..1 */ hp: number }
/** k: chỉ số LOADS. a, b: id hai người đang cầm, 0 = trống. strain 0..1: đầy là tuột tay. */
export interface SnapLoad extends V3 { k: number; vx: number; vz: number; a: number; b: number; strain: number; docked: 0 | 1 }
/** Việc đang giữ E: t 0..1 tiến độ của lần này */
export interface Act { k: UseKind; id: number; t: number }
export interface SelfState {
  m: MoveState; /** 0..1 đang được cứu */ rev: number; /** giờ server tự tỉnh ở trại, 0 = đang đứng */ wake: number;
  /** số món trong ba lô, theo thứ tự ITEMS */ pack: number[]; act: Act | null; /** thùng đang ôm (chỉ số trong ShipState.crates), -1 = không */ crate: number;
}

// ── Trạng thái trại và hành trình: gửi nguyên khối ở tin `w` mỗi khi đổi, không quá 5 lần mỗi giây ──
/** pool: vũng nhựa của quái bay, `r` mét, tới giờ `until` */
export interface Laid extends V2 { id: number; k: 'hop' | 'lamp' | 'pool'; until: number }
export interface Drop extends V2 { id: number; /** chỉ số ITEMS */ k: number; n: number }
export interface Plot { /** chỉ số ITEMS, -1 = trống */ k: number; /** 0..1, đủ 1 là chín */ g: number }
/** got: số món đã góp, theo thứ tự ITEMS */
export interface SiteState { got: number[]; done: 0 | 1 }
export interface ShipState {
  /** giờ server tàu nổ */ until: number;
  /** chỉ số trong ShipMap.fires; hp 0..1, bị dập thì giảm */ fires: { i: number; hp: number }[];
  /** chỉ số trong ShipMap.leaks còn hở */ leaks: number[];
  /** k: chỉ số CRATES. by: id người đang ôm, 0 = nằm đất, -1 = đã vào khoang, -2 = cháy mất */ crates: (V2 & { k: number; by: number })[];
}
export interface CampState {
  place: Place;
  /** ngày thứ mấy (từ 1) và giờ trong ngày 0..1 (0 = bình minh) ở giờ server `at`; trôi đều DAY giây một ngày */ day: number; clock: number; at: number;
  /** giờ server; at > now là đang báo trước; null = không có bão */ storm: { at: number; until: number } | null;
  /** quái đợt tấn công còn sống; 0 = không có đợt nào */ raid: number;
  /** kho của trại, theo ITEMS */ stock: number[];
  /** mỗi ký tự là số lần đào còn lại của map.nodes[i] */ nodes: string;
  /** theo SITES */ sites: SiteState[]; plots: Plot[];
  /** bit theo UPGRADES */ ups: number;
  /** bit i: tảng map.rocks[i] đã vỡ */ rocks: number;
  /** bit i: kho giấu map.caches[i] đã mở */ caches: number;
  laid: Laid[]; drops: Drop[];
  /** 0..100, 0 = tắt hoặc chưa có */ shield: number;
  /** id người đang nằm ngủ, đang ngồi trong tàu */ beds: number[]; seats: number[];
  /** 0 chưa, 1 đang hâm máy (left giây còn lại, đứng lại khi quái sát tàu), 2 sẵn sàng: lên tàu, 3 đã bay */ launch: 0 | 1 | 2 | 3; left: number;
  ship: ShipState | null;
}

/** Việc của phím E. Bấm: store, bench, crate, load, letgo, bed, seat, cache, drop. Giữ: mate, node, site, plot, fire, leak, pod, lever, mend. */
export type UseKind = 'letgo' | 'mate' | 'fire' | 'leak' | 'crate' | 'pod' | 'load' | 'lever' | 'seat' | 'bench' | 'store' | 'bed' | 'plot' | 'site' | 'mend' | 'cache' | 'drop' | 'node';

export type GameEvent =
  /** từ nòng súng tới chỗ trúng */
  | { e: 'shot'; id: number; from: V3; to: V3; hit: 'foe' | 'ground' | 'none' }
  | { e: 'foeHit'; id: number; dmg: number } | { e: 'foeDie'; id: number } | { e: 'foeTele'; id: number; for: number }
  /** quái bay phun: cục nhựa bay vòng cung, rơi xuống `to` sau `for` giây */ | { e: 'spit'; id: number; from: V3; to: V3; for: number }
  /** quái mẹ giậm: vòng `r` mét quanh nó sau `for` giây */ | { e: 'slam'; id: number; r: number; for: number }
  | { e: 'hurt'; id: number; /** 0 = lửa, nhựa, nổ */ foe: number; dmg: number }
  | { e: 'down'; id: number; why: 'foe' | 'o2' } | { e: 'up'; id: number; by: number } | { e: 'wake'; id: number }
  | { e: 'grab'; k: number; id: number; duo: boolean } | { e: 'drop'; k: number; why: 'let' | 'strain' | 'hurt' } | { e: 'dock'; k: number }
  /** nhận món: vào ba lô của id */ | { e: 'got'; id: number; k: number; n: number; at: V2 }
  | { e: 'full'; id: number } | { e: 'store'; id: number; n: number }
  | { e: 'put'; site: number; k: number; /** người góp */ id: number } | { e: 'built'; site: number } | { e: 'made'; up: number; id: number }
  | { e: 'plant'; plot: number } | { e: 'pick'; plot: number; id: number }
  | { e: 'lay'; id: number; k: 'hop' | 'lamp'; x: number; z: number } | { e: 'eat'; id: number }
  /** hạt nổ bay từ `from` tới `to` trong `for` giây rồi nổ */ | { e: 'toss'; id: number; from: V3; to: V3; for: number } | { e: 'boom'; at: V3 } | { e: 'rock'; i: number }
  | { e: 'bounce'; id: number } | { e: 'steal'; k: number; n: number } | { e: 'cache'; i: number }
  | { e: 'day'; day: number } | { e: 'storm'; k: 'warn' | 'start' | 'end' } | { e: 'raid'; k: 'warn' | 'start' | 'end'; boss: boolean } | { e: 'shield'; k: 'up' | 'down' }
  | { e: 'fireOut'; i: number } | { e: 'patched'; i: number } | { e: 'flare'; /** thêm một đám cháy hay chỗ thủng */ i: number }
  | { e: 'stowed'; i: number; id: number } | { e: 'burnt'; i: number }
  /** chuyển cảnh: crash = tàu nổ và khoang rơi, liftoff = Tàu Nhảy bay. Server đứng yên CINE giây. */ | { e: 'cine'; k: 'crash' | 'liftoff' };

/** Bản lưu hành trình: server gửi xuống, mỗi máy giữ một bản, ai mở phòng cũng chơi tiếp được. */
export interface SaveData {
  v: 1; /** mã hành trình, giữ nguyên suốt */ id: string; /** ms */ at: number; seed: number; names: string[];
  day: number; clock: number; stock: number[]; nodes: string; sites: SiteState[]; plots: Plot[]; ups: number; rocks: number; caches: number;
  loads: { x: number; z: number; docked: 0 | 1 }[]; lamps: V2[];
  /** đã bay khỏi Rêu */ won: boolean; stats: Stats;
}
export interface Stats { /** giây chơi */ sec: number; kills: number; mined: number; downs: number; carried: number }

/** Cài đặt lúc tạo phòng. solo: có robot đi cùng. skip: bỏ màn mở đầu. */
export interface Setup { save?: SaveData; solo?: boolean; skip?: boolean }
export type RoomInfo = BaseRoomInfo;
export type RoomListing = BaseRoomListing;
export type ClientMsg = CommonClientMsg<Setup> | { t: 'in'; i: Input[] }
  /** dùng món TOOLS[i] */ | { t: 'item'; i: number; yaw: number; pit: number } | { t: 'craft'; /** chỉ số UPGRADES */ i: number }
  /** bỏ n món ITEMS[k] từ ba lô xuống đất cho bạn */ | { t: 'toss'; k: number; n: number }
  /** chủ phòng bỏ qua màn mở đầu */ | { t: 'skip' };
export type ServerMsg = CommonServerMsg<RoomInfo, RoomListing>
  /** vào phòng, nối lại hoặc đổi nơi: dựng bản đồ từ hạt giống */ | { t: 'map'; place: Place; seed: number }
  | { t: 'w'; s: CampState }
  | { t: 's'; now: number; ack: number; me: SelfState; p: SnapPlayer[]; f: SnapFoe[]; c: SnapLoad[] }
  | { t: 'ev'; l: GameEvent[] }
  /** lúc bình minh, xong một công trình, và mỗi phút */ | { t: 'save'; s: SaveData }
  | { t: 'end'; stats: Stats; day: number };
