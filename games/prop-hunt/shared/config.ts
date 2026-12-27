// Mọi con số cân bằng game nằm ở đây.
import type { Ability, PickupKind, RoomSettings } from './types.ts';

export const TICK = 60;                  // Hz mô phỏng (client dự đoán cùng nhịp)
export const DT = 1 / TICK;
export const SNAP_EVERY = 2;             // gửi snapshot mỗi n tick → 30Hz
export const INTERP = 0.09;              // giây client vẽ trễ người chơi khác, khi mạng đều
export const INTERP_MAX = 0.16;          // trần khi gói tới chập chờn; cộng ping 140 ms vẫn trong MAX_REWIND
export const MAX_REWIND = 0.3;           // bù trễ khi bắn
export const MAX_PLAYERS = 12;

export const MOVE = {
  walk: 6, sprint: 8.8, accel: 60, airAccel: 22, friction: 50,
  gravity: 24, jump: 9.2, airJump: 8, step: 0.55,
  dashSpeed: 19, dashTime: 0.17, dashCdProp: 4, dashCdHunter: 5,
  staminaUse: 0.28, staminaGain: 0.22, fast: 1.35, slow: 0.45,
};
export const HUMAN = { radius: 0.5, height: 2.2, eye: 1.4 };
export const HUNTER_HP = 100;
export const PROP_HP = 100;              // khi chưa giả dạng
export const RESPAWN = 6;                // giây thợ săn hồi sinh
export const MORPH_REACH = 7;
export const USE_REACH = 2.6;
export const MORPH_CD = 1.2;
export const HAUNT_CD = 6;               // giây giữa hai lần hồn ma ám đồ
export const AWAY_GRACE = 90;            // giây giữ chỗ cho người rớt mạng giữa trận
export const AWAY_GRACE_LOBBY = 30;

export interface Weapon {
  id: string; name: string; desc: string;
  dmg: number; pellets: number; spread: number; rate: number; mag: number; reload: number; range: number;
  auto: boolean; proj?: { speed: number; radius: number };
}
export const WEAPONS: Weapon[] = [
  { id: 'bow', name: 'Nỏ liên thanh', desc: 'Bắn nhanh, dễ dò', dmg: 11, pellets: 1, spread: 0.02, rate: 0.13, mag: 24, reload: 1.4, range: 40, auto: true },
  { id: 'scatter', name: 'Nỏ hoa cải', desc: 'Cực mạnh tầm gần', dmg: 9, pellets: 8, spread: 0.13, rate: 0.75, mag: 6, reload: 1.9, range: 16, auto: false },
  { id: 'heavy', name: 'Nỏ hạng nặng', desc: 'Một phát thấu tim', dmg: 65, pellets: 1, spread: 0, rate: 1.1, mag: 4, reload: 2.2, range: 70, auto: false },
  { id: 'orb', name: 'Gậy cầu phép', desc: 'Nổ lan, đẩy lùi', dmg: 38, pellets: 1, spread: 0, rate: 0.8, mag: 5, reload: 2.0, range: 40, auto: false, proj: { speed: 24, radius: 2.6 } },
];

export interface AbilityDef { name: string; key: string; cd: number; uses: number; desc: string }
/** uses = 0 nghĩa là không giới hạn. key là phím mặc định. */
export const ABILITIES: Record<Ability, AbilityDef> = {
  morph: { name: 'Biến hình', key: 'Chuột trái', cd: MORPH_CD, uses: 0, desc: 'Biến thành món đồ đang trỏ' },
  random: { name: 'Ngẫu nhiên', key: 'R', cd: 8, uses: 0, desc: 'Biến thành món bất kỳ trong map' },
  decoy: { name: 'Mồi nhử', key: 'Q', cd: 6, uses: 3, desc: 'Để lại bản sao y hệt' },
  flash: { name: 'Bom choáng', key: 'F', cd: 10, uses: 2, desc: 'Làm choáng thợ săn quanh điểm rơi' },
  cloak: { name: 'Tàng hình', key: 'C', cd: 28, uses: 0, desc: 'Gần như vô hình 4 giây' },
  swap: { name: 'Hoán đổi', key: 'X', cd: 14, uses: 0, desc: 'Đổi chỗ với mồi nhử gần nhất' },
  shield: { name: 'Hoá đá', key: 'V', cd: 24, uses: 0, desc: 'Giảm 75% sát thương trong 3 giây' },
  taunt: { name: 'Khiêu khích', key: 'T', cd: 3, uses: 0, desc: 'Gây tiếng động để ăn điểm' },
  scan: { name: 'Sóng dò', key: 'Q', cd: 18, uses: 0, desc: 'Lộ prop trong 9m xung quanh' },
  grenade: { name: 'Lựu đạn', key: 'G', cd: 9, uses: 4, desc: 'Nổ lan, không bị phạt máu' },
  trap: { name: 'Bẫy kẹp', key: 'C', cd: 12, uses: 3, desc: 'Prop dẫm phải bị giữ và lộ' },
  hammer: { name: 'Bổ rìu', key: 'V', cd: 0.7, uses: 0, desc: 'Đánh gần, phạt nhẹ khi nhầm' },
  rally: { name: 'Thần tốc', key: 'X', cd: 22, uses: 0, desc: 'Cả đội gần đó chạy nhanh 5 giây' },
  drone: { name: 'Chim mồi', key: 'F', cd: 26, uses: 0, desc: 'Buộc prop gần điểm ngắm phát tiếng' },
};
export const PROP_ABILITIES: Ability[] = ['decoy', 'random', 'flash', 'cloak', 'swap', 'shield', 'taunt'];
export const HUNTER_ABILITIES: Ability[] = ['scan', 'grenade', 'trap', 'drone', 'rally', 'hammer'];

export const FX = {
  flash: { r: 6, stun: 2.6 }, grenade: { r: 4.2, dmg: 55, fuse: 1.1 }, barrel: { r: 4.5, dmg: 45 },
  cloak: 4, shield: 3, scan: { r: 9, show: 2.2 }, trap: { r: 0.9, hold: 2.2, dmg: 15 }, rally: { r: 10, time: 5 }, drone: { r: 7 },
  hammer: { range: 2.8, arc: 1.9, dmg: 45 },
};
export const PICKUPS: Record<PickupKind, { name: string; color: number }> = {
  heal: { name: 'Hồi máu', color: 0x6ee787 }, speed: { name: 'Tăng tốc', color: 0x5cc8ff }, charge: { name: 'Nạp kỹ năng', color: 0xffd54a },
  cloak: { name: 'Tàng hình', color: 0xb79bff }, xray: { name: 'Mắt thần', color: 0xff7ac8 }, armor: { name: 'Hoá đá', color: 0xffa05c },
};
export const TAUNTS = ['Huýt sáo', 'Meo~', 'Bíp bíp', 'Cười khúc khích', 'Tới đây nè!', 'Boing', 'Chuông leng keng', 'Fanfare'];
export const EMOTES = ['Ăn mừng', 'Vẫy gọi', 'Ngồi nghỉ', 'Nằm lăn'];
export const HUNTER_SKINS = ['Knight', 'Barbarian', 'Mage', 'Rogue', 'Rogue_Hooded'];
export const PROP_SKINS = ['Skeleton_Minion', 'Skeleton_Mage', 'Skeleton_Rogue', 'Skeleton_Warrior'];

export const SCORE = { kill: 100, assist: 40, surviveTick: 5 /* mỗi 10s */, surviveWin: 150, taunt: 15, decoyBroken: 20, hunterWin: 80 };
export const DEFAULTS: RoomSettings = {
  map: 'apartment', mode: 'classic', rounds: 4, hideTime: 25, huntTime: 180, whistle: 25,
  morphs: 0, penalty: 6, hunters: 0, fill: 6, botLevel: 1,
};
export const ROUND_END = 8;
export const MATCH_END = 14;
