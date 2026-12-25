// Kiểu dữ liệu và giao thức mạng dùng chung cho server, client và map.
export interface V3 { x: number; y: number; z: number }

export type Team = 'prop' | 'hunter' | 'spec';
export type Phase = 'lobby' | 'hide' | 'hunt' | 'roundEnd' | 'matchEnd';
export type Mode = 'classic' | 'infection' | 'chaos';

// ───────────────────────── MAP ─────────────────────────
/** Một model đặt trong map. (x,y,z) là TÂM ĐÁY của model, r = độ quay quanh trục y (độ). */
export interface Placed {
  m: string; x: number; y: number; z: number; r: number; s: number;
  /** Có chắn đường không. */
  solid: boolean;
  /** Prop có thể biến thành món này (và thợ săn bắn nhầm sẽ bị phạt). */
  prop: boolean;
  /** Bắn/đập là vỡ. */
  fragile?: boolean;
  /** Bắn là nổ (gây choáng + sát thương quanh đó). */
  explosive?: boolean;
  /** Nhân màu, ví dụ 0xffeecc. */
  tint?: number;
  /** Vật cao che tầm nhìn: client khoét lỗ mờ quanh người chơi. */
  occlude?: boolean;
}
/** Khối hình học màu trơn (bệ, mặt nước, đường, thảm cỏ...). Tâm đáy tại (x,y,z). */
export interface Block {
  shape: 'box' | 'cyl' | 'ramp';
  x: number; y: number; z: number; r: number;
  /** Kích thước đầy đủ (rộng x, cao y, sâu z). ramp: cao dần từ -z tới +z (theo hướng quay r). */
  w: number; h: number; d: number;
  color: number; solid: boolean;
  mat?: 'matte' | 'water' | 'lava' | 'glow' | 'glass' | 'grass' | 'wood' | 'stone' | 'metal' | 'snow' | 'sand' | 'dirt' | 'tile' | 'slime';
  occlude?: boolean;
}
export type InteractKind = 'door' | 'lever' | 'light' | 'toggle' | 'sound' | 'teleport' | 'heal';
export type LoopFx = 'fire' | 'water' | 'steam' | 'music' | 'spark' | 'bubble' | 'confetti' | 'glow' | 'smoke';
export interface Interactable {
  id: number; kind: InteractKind;
  x: number; y: number; z: number; r: number; s: number;
  /** Model hiển thị; bỏ trống = điểm tương tác vô hình (gắn lên đồ có sẵn). */
  m?: string;
  label: string;
  /** Tầm với (m). */
  reach: number;
  cooldown: number;
  /** Trạng thái ban đầu: 0 tắt/đóng, 1 bật/mở. */
  init: 0 | 1;
  /** Tự về trạng thái ban đầu sau n giây (0 = không). */
  autoOff: number;
  /** door: swing = bản lề, slide = thụt xuống đất. */
  motion?: 'swing' | 'slide';
  /** door: chỉ mở được bằng cần gạt. */
  locked?: boolean;
  /** lever: id các cửa được điều khiển. */
  targets?: number[];
  /** light: nhóm đèn được bật/tắt. */
  group?: string;
  /** teleport: điểm đến. */
  to?: V3;
  /** Khoá âm thanh khi dùng (xem SOUNDS trong config.ts). */
  sound?: string;
  /** Hiệu ứng lặp khi state = 1, toạ độ tương đối so với (x,y,z). */
  fx?: { kind: LoopFx; dx: number; dy: number; dz: number };
  /** Nhấp nháy/quay khi bật (quạt, jukebox...). */
  anim?: 'spin' | 'shake' | 'bounce';
}
export interface LightDef { x: number; y: number; z: number; color: number; power: number; range: number; group?: string; flicker?: boolean }
export type ZoneKind = 'pad' | 'mud' | 'ice' | 'wind' | 'water' | 'hurt';
/** Vùng hiệu ứng hình hộp trục thẳng. pad: hất lên (power = vận tốc y). wind: đẩy (dx,dz)*power. hurt: power hp/giây. */
export interface Zone { kind: ZoneKind; x: number; z: number; hx: number; hz: number; y0: number; y1: number; power: number; dx?: number; dz?: number }
/** Vật chạy theo đường khép kín hoặc qua lại, tông vào ai thì hất văng. */
export interface Mover { m: string; s: number; y: number; path: [number, number][]; loop: boolean; speed: number; knock: number; dmg: number; rot: number; sound?: string }
export type Ambient = 'none' | 'dust' | 'snow' | 'leaves' | 'fireflies' | 'embers' | 'stars' | 'petals' | 'rain';
export interface Env {
  skyTop: number; skyBottom: number;
  fog: { color: number; near: number; far: number };
  sun: { color: number; power: number; dir: [number, number, number] };
  hemi: { sky: number; ground: number; power: number };
  exposure: number; saturation: number; contrast: number;
  ambient: Ambient;
  /** Màu đế diorama (hông) và mặt đất. */
  base: { side: number; top: number; mat: NonNullable<Block['mat']> };
  music: 'cozy' | 'spooky' | 'adventure' | 'city' | 'space' | 'kitchen';
  /** Âm bước chân mặc định. */
  step: 'wood' | 'grass' | 'concrete' | 'carpet' | 'snow';
}
export interface MapData {
  id: string; name: string; desc: string; seed: number;
  bounds: { x0: number; z0: number; x1: number; z1: number };
  gravity: number; env: Env;
  placed: Placed[]; blocks: Block[]; solids: { x: number; z: number; y0: number; y1: number; hx: number; hz: number; r: number }[];
  interact: Interactable[]; lights: LightDef[]; zones: Zone[]; movers: Mover[];
  hunterSpawns: V3[]; propSpawns: V3[]; pickups: V3[];
}

// ───────────────────────── NGƯỜI CHƠI / VẬT LÝ ─────────────────────────
export const BTN = { JUMP: 1, SPRINT: 2, DASH: 4 } as const;
/** Một khung input 60Hz. mx,mz = hướng đi trong thế giới (độ dài ≤ 1). yaw = hướng mặt (rad). */
export interface Input { q: number; b: number; mx: number; mz: number; yaw: number }
/** Trạng thái di chuyển đầy đủ – client dự đoán và server cùng chạy step() trên cấu trúc này. */
export interface MoveState {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number;
  ground: boolean;
  /** 0..1 */ stamina: number;
  /** giây còn lại của cú lướt / hồi chiêu lướt */ dash: number; dashCd: number;
  /** nút nhảy ở khung trước (chống giữ nút), số lần nhảy trên không đã dùng */ held: number; air: number;
  /** giây còn lại: choáng (không điều khiển), chậm, nhanh */ stun: number; slow: number; fast: number;
}
/** Cờ trạng thái trong snapshot. */
export const F = { GROUND: 1, STUN: 2, CLOAK: 4, DEAD: 8, SPRINT: 16, LOCK: 32, RELOAD: 64, SLOW: 128, FAST: 256, DASH: 512, SHIELD: 1024, REVEAL: 2048, GHOST: 4096, /** món đang giả dạng là loại đi xuyên qua được */ SOFT: 8192 } as const;

export interface SnapPlayer {
  id: number; x: number; y: number; z: number; yaw: number;
  /** model đang giả dạng, null = hình người */ d: string | null;
  f: number; hp: number; mhp: number;
  /** vũ khí (chỉ số trong WEAPONS) */ w: number;
  /** màu nhuộm của món gốc đã biến theo, bỏ trống = không nhuộm */ tint?: number;
}
/** Thông tin riêng của người chơi, chỉ gửi cho chính họ. */
export interface SelfState {
  m: MoveState; ammo: number[]; /** giây nạp đạn còn lại */ reload: number;
  /** thời điểm server (giây) mỗi kỹ năng dùng lại được */ cd: Partial<Record<Ability, number>>;
  /** số lượt còn lại */ uses: Partial<Record<Ability, number>>;
  /** giờ server mà hồn ma ám được món kế tiếp */ haunt: number;
}

export type Ability =
  | 'morph' | 'random' | 'decoy' | 'flash' | 'cloak' | 'swap' | 'taunt' | 'shield'      // prop
  | 'scan' | 'grenade' | 'trap' | 'hammer' | 'rally' | 'drone';                          // hunter
export type PickupKind = 'heal' | 'speed' | 'charge' | 'cloak' | 'xray' | 'armor';

// ───────────────────────── PHÒNG ─────────────────────────
export interface RoomSettings {
  map: string; mode: Mode;
  /** số vòng (mỗi vòng đổi vai) */ rounds: number;
  hideTime: number; huntTime: number;
  /** giây giữa hai lần huýt sáo tự động */ whistle: number;
  /** số lượt biến hình (0 = không giới hạn) */ morphs: number;
  /** máu thợ săn mất khi bắn nhầm đồ thật */ penalty: number;
  /** số thợ săn (0 = tự động ~1/3) */ hunters: number;
  /** thêm bot cho đủ số người này */ fill: number;
  botLevel: 0 | 1 | 2;
}
export interface RoomPlayer { id: number; name: string; team: Team; skin: number; ready: boolean; bot: boolean; score: number; kills: number; finds: number; survived: number; alive: boolean; ping: number; /** đang rớt mạng, còn giữ chỗ */ away: boolean }
export interface RoomInfo {
  code: string; host: number; settings: RoomSettings; players: RoomPlayer[];
  phase: Phase; /** giờ server (giây) phase kết thúc, 0 = vô hạn */ ends: number;
  round: number; /** số vòng đã thắng theo id đội cố định A/B không dùng; tổng kết vòng gần nhất */ last: { winner: 'prop' | 'hunter'; reason: string } | null;
}
export interface RoomListing { code: string; host: string; map: string; mode: Mode; players: number; phase: Phase }

export interface Decoy { id: number; m: string; x: number; y: number; z: number; yaw: number; owner: number; tint?: number; /** đi xuyên qua được, giống món gốc */ soft?: boolean }
export interface Trap { id: number; x: number; y: number; z: number; owner: number }
export interface Pickup { id: number; kind: PickupKind; x: number; y: number; z: number }

/** Sự kiện một lần, client dùng để phát hiệu ứng/âm thanh/HUD. */
export type GameEvent =
  | { e: 'shot'; id: number; w: number; from: V3; /** đạn bay vòng qua đồ thấp thì đổi hướng ở đây */ via?: V3; hits: { x: number; y: number; z: number; k: 'world' | 'prop' | 'player' | 'decoy' | 'none' }[] }
  | { e: 'proj'; pid: number; id: number; kind: 'orb' | 'grenade' | 'flash'; x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; /** đổi hướng sau s giây */ turn?: { s: number; vx: number; vy: number; vz: number } }
  | { e: 'boom'; pid: number; kind: 'orb' | 'grenade' | 'flash' | 'barrel'; x: number; y: number; z: number; r: number }
  | { e: 'hit'; by: number; id: number; dmg: number; kill: boolean; x: number; y: number; z: number }
  | { e: 'kill'; by: number; id: number; how: string }
  | { e: 'penalty'; id: number; dmg: number; x: number; y: number; z: number; prop: number }
  | { e: 'morph'; id: number; d: string | null; x: number; y: number; z: number }
  | { e: 'decoy'; decoy: Decoy } | { e: 'decoyGone'; id: number; broke: boolean }
  | { e: 'trap'; trap: Trap } | { e: 'trapGone'; id: number; victim: number }
  | { e: 'pickup'; pickup: Pickup } | { e: 'pickupGone'; id: number; by: number; kind: PickupKind }
  | { e: 'taunt'; id: number; k: number; x: number; y: number; z: number }
  | { e: 'whistle'; at: V3[] }
  | { e: 'emote'; id: number; k: number }
  | { e: 'ability'; id: number; k: Ability; x: number; y: number; z: number }
  | { e: 'scan'; id: number; x: number; y: number; z: number; r: number; found: V3[] }
  | { e: 'swing'; id: number; x: number; y: number; z: number }
  | { e: 'use'; id: number; st: 0 | 1; by: number }
  | { e: 'break'; i: number; by: number }
  | { e: 'warp'; id: number; from: V3; to: V3 }
  | { e: 'respawn'; id: number }
  | { e: 'knock'; id: number }
  | { e: 'dash'; id: number }
  | { e: 'jump'; id: number; pad: boolean }
  | { e: 'haunt'; id: number; /** chỉ số trong MapData.placed */ i: number; x: number; y: number; z: number }
  | { e: 'announce'; k: 'hide' | 'hunt' | 'last30' | 'last10' | 'lastProp' | 'propWin' | 'hunterWin' | 'shuffle' | 'infected'; n?: number };

/** Hành động rời rạc từ client. Toạ độ aim là điểm ngắm trong thế giới. */
export type Act =
  | { k: 'fire'; w: number; aim: V3; /** giờ server mà client đang nhìn thấy (giây) */ at: number }
  | { k: 'reload' } | { k: 'weapon'; w: number }
  | { k: 'morph'; i: number }                       // i = chỉ số trong MapData.placed
  | { k: 'unmorph' }
  | { k: 'haunt'; i: number }                       // đồ vật đã bị hạ làm rung món placed[i] để đánh lừa thợ săn
  | { k: 'use'; id: number }
  | { k: 'lock'; on: boolean }
  | { k: 'taunt'; n: number } | { k: 'emote'; n: number }
  | { k: 'ability'; a: Ability; aim: V3 };

export type ClientMsg =
  | { t: 'hello'; name: string; skin: number; /** mã phiên của tab, để vào lại đúng chỗ sau khi rớt mạng hoặc tải lại trang */ token?: string }
  | { t: 'rooms' }
  | { t: 'create'; settings?: Partial<RoomSettings> }
  | { t: 'join'; code: string }
  | { t: 'leave' }
  | { t: 'profile'; name: string; skin: number }
  | { t: 'settings'; settings: Partial<RoomSettings> }
  | { t: 'ready'; on: boolean }
  | { t: 'start' } | { t: 'stop' }
  | { t: 'kick'; id: number }
  | { t: 'chat'; text: string }
  | { t: 'loaded'; round: number }
  | { t: 'in'; i: Input[] }
  | { t: 'act'; a: Act }
  | { t: 'ping'; c: number };

export type ServerMsg =
  | { t: 'welcome'; id: number; lan: string[]; /** đã nối lại vào người chơi cũ, server gửi tiếp room và round */ resumed: boolean }
  | { t: 'deny'; /** lý do hành động bị từ chối, hiện thẳng cho người chơi */ why: string }
  | { t: 'rooms'; list: RoomListing[] }
  | { t: 'room'; room: RoomInfo | null }
  | { t: 'round'; map: string; seed: number; round: number; now: number; used: [number, 0 | 1][]; broken: number[]; decoys: Decoy[]; traps: Trap[]; pickups: Pickup[] }
  | { t: 's'; now: number; ack: number; me: SelfState | null; p: SnapPlayer[] }
  | { t: 'ev'; l: GameEvent[] }
  | { t: 'chat'; id: number; name: string; text: string }
  | { t: 'pong'; c: number; now: number }
  | { t: 'error'; msg: string };
