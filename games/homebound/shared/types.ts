// Giao thức và dữ liệu dùng chung hai phía. Toạ độ mét, y lên; yaw: hướng mặt = (sin yaw, cos yaw).
import type { BaseRoomInfo, BaseRoomListing, CommonClientMsg, CommonServerMsg } from '@hub/core/net/protocol.ts';

export interface V2 { x: number; z: number }
export interface V3 extends V2 { y: number }

/** USE giữ: cứu đồng đội; bấm: cầm hoặc thả lõi (server tự tìm cạnh lên giữa hai input). */
export const BTN = { RUN: 1, JUMP: 2, AIM: 4, FIRE: 8, USE: 16 } as const;
export interface Input {
  q: number; b: number;
  /** hướng đi trong thế giới, dài tối đa 1 */ mx: number; mz: number;
  /** hướng ngắm: ngang và ngẩng (rad, dương = lên) */ yaw: number; pit: number;
  /** mốc giờ đang nhìn quái (net.view - INTERP), để server lùi quái về đúng chỗ khi bắn */ v: number;
}
export interface MoveState extends V3 { vx: number; vy: number; vz: number; yaw: number; air: 0 | 1; stun: number }

/** Cờ của SnapPlayer. DRAG: kéo lõi một mình; DUO: khiêng đôi; HELP: đang cứu bạn. */
export const F = { RUN: 1, AIR: 2, AIM: 4, DOWN: 8, DRAG: 16, DUO: 32, HELP: 64 } as const;
export interface SnapPlayer extends V3 {
  id: number; yaw: number; pit: number; vx: number; vz: number; f: number;
  /** máu, oxy, pin: 0..100 */ hp: number; o2: number; en: number;
}
/** st: 0 đứng, 1 đi, 2 báo trước đòn, 3 lao tới, 4 choáng vì trúng đạn, 5 chết */
export interface SnapFoe extends V3 { id: number; yaw: number; st: 0 | 1 | 2 | 3 | 4 | 5; /** 0..1 */ hp: number }
/** a, b: id hai người đang cầm, 0 = trống. strain 0..1: đầy là tuột tay. */
export interface SnapCore extends V3 { vx: number; vz: number; a: number; b: number; strain: number; docked: 0 | 1 }
export interface SelfState { m: MoveState; /** 0..1 đang được cứu */ rev: number; /** giờ server tự tỉnh ở trại, 0 = đang đứng */ wake: number }

export type GameEvent =
  /** từ nòng súng tới chỗ trúng */
  | { e: 'shot'; id: number; from: V3; to: V3; hit: 'foe' | 'ground' | 'none' }
  | { e: 'foeHit'; id: number; dmg: number } | { e: 'foeDie'; id: number } | { e: 'foeTele'; id: number; for: number }
  | { e: 'hurt'; id: number; foe: number; dmg: number }
  | { e: 'down'; id: number; why: 'foe' | 'o2' } | { e: 'up'; id: number; by: number } | { e: 'wake'; id: number }
  | { e: 'grab'; id: number; duo: boolean } | { e: 'drop'; why: 'let' | 'strain' | 'hurt' } | { e: 'dock' } | { e: 'reset' };

export type RoomInfo = BaseRoomInfo;
export type RoomListing = BaseRoomListing;
export type ClientMsg = CommonClientMsg | { t: 'in'; i: Input[] } | { t: 'again' };
export type ServerMsg = CommonServerMsg<RoomInfo, RoomListing>
  /** vào phòng hoặc nối lại: dựng bản đồ từ hạt giống; born: giờ mở phòng, để trời tối giống nhau */ | { t: 'map'; seed: number; born: number }
  | { t: 's'; now: number; ack: number; me: SelfState; p: SnapPlayer[]; f: SnapFoe[]; c: SnapCore }
  | { t: 'ev'; l: GameEvent[] };
