// Hợp đồng giữa main.ts (nối dây), UI (client/src/ui) và âm thanh (client/src/audio).
import type { Controls } from './controls.ts';
import type { Ability, Mode, Phase, RoomInfo, RoomListing, RoomSettings, Team, V3 } from '../../shared/types.ts';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
/** Tuỳ chọn cá nhân, UI lưu vào localStorage. */
export interface Prefs { name: string; skin: number; quality: Quality; /** tự hạ/nâng mức theo máy; `quality` là mức đang dùng */ auto: boolean; master: number; music: number; sfx: number; shake: boolean; showFps: boolean }

export type Screen = 'menu' | 'lobby' | 'loading' | 'game';
export interface HudAbility { id: Ability; key: string; name: string; desc: string; /** giây còn lại */ left: number; /** tổng hồi chiêu */ total: number; /** số lượt còn, -1 = vô hạn */ uses: number }
export interface HudState {
  phase: Phase; timeLeft: number; round: number; rounds: number; mode: Mode;
  team: Team; alive: boolean; hp: number; mhp: number;
  /** tên món đồ đang giả dạng, null = hình người */ disguise: string | null; locked: boolean;
  weapon: number; ammo: number[]; /** 0..1 tiến độ nạp đạn, 0 = không nạp */ reload: number;
  stamina: number; /** giây hồi lướt còn lại */ dashLeft: number;
  abilities: HudAbility[];
  propsLeft: number; propsTotal: number; huntersLeft: number;
  /** gợi ý tương tác gần con trỏ, ví dụ { key:'E', text:'Biến thành Barrel' } */ prompt: { key: string; text: string; ok: boolean } | null;
  /** nhãn của đồ tương tác trong tầm, null = không có; bản chuột báo qua prompt, bản chạm hiện thành nút */ use: string | null;
  /** tên người đang theo dõi khi đã chết */ spectating: string | null;
  /** đã bị hạ, còn ám được đồ; cd = giây hồi còn lại */ ghost?: { cd: number } | null;
  /** thợ săn đang bị bịt mắt trong lúc prop trốn */ blind: boolean;
  /** giây còn lại tới khi hồi sinh, 0 = không */ respawn: number;
  /** giây tới lần huýt sáo tự động kế tiếp, 0 = không hiện */ whistleIn: number;
  ping: number; fps: number;
}
export interface UIHandlers {
  /** nơi các nút chạm trong trận đổ vào */ readonly ctl: Controls;
  /** nút chạm của những việc mà bàn phím có phím riêng: Tab, T, Esc, Enter */ scoreboard(on: boolean): void; wheel(): void; pause(): void; openChat(): void;
  /** gọi khi người chơi đổi bất kỳ tuỳ chọn nào */ prefs(p: Prefs): void;
  refreshRooms(): void;
  create(): void;
  join(code: string): void;
  leave(): void;
  settings(s: Partial<RoomSettings>): void;
  ready(on: boolean): void;
  start(): void;
  /** chủ phòng dừng trận, quay về sảnh */ stop(): void;
  kick(id: number): void;
  chat(text: string): void;
  taunt(n: number): void; emote(n: number): void;
  /** đóng menu tạm dừng */ resume(): void;
  /** phát tiếng UI */ sound(k: 'hover' | 'click' | 'back' | 'open' | 'error'): void;
}
export interface UIApi {
  readonly prefs: Prefs;
  screen(s: Screen): void;
  connected(on: boolean): void;
  /** đang tạo hoặc đang vào phòng: khoá nút và nói rõ, để bấm là thấy có phản hồi */ joining(what: 'create' | 'join' | null): void;
  rooms(list: RoomListing[]): void;
  /** địa chỉ LAN để bạn bè vào, ví dụ http://192.168.1.5:5191 */ lan(urls: string[]): void;
  room(r: RoomInfo, me: number): void;
  loading(progress: number, map: string, tip?: string): void;
  hud(h: HudState): void;
  feed(html: { killer: string | null; victim: string; how: string; killerTeam: Team; victimTeam: Team }): void;
  toast(text: string, kind?: 'info' | 'good' | 'bad'): void;
  /** chữ lớn giữa màn hình */ announce(title: string, sub: string, kind: 'prop' | 'hunter' | 'neutral'): void;
  hitmarker(dmg: number, kill: boolean): void;
  /** viền đỏ; angle = hướng tới nguồn sát thương trên màn hình (rad, 0 = lên), null = không rõ */ hurt(amount: number, angle: number | null): void;
  /** choáng loá trắng, giây */ flash(sec: number): void;
  chat(name: string, text: string, mine: boolean): void;
  scoreboard(show: boolean): void;
  /** bánh xe khiêu khích/biểu cảm: giữ T hiện, thả ra chọn mục đang trỏ */ wheel(show: boolean): void;
  /** bật/tắt menu tạm dừng (Esc), trả về trạng thái mới */ pause(): boolean;
  /** đồ hoạ Tự động vừa đổi mức */ autoQuality(q: Quality): void;
  /** true khi UI đang chiếm phím/chuột (gõ chat, menu, bánh xe) */ readonly busy: boolean;
  /** mở ô chat trong trận */ openChat(): void;
}

export type SoundKey =
  | 'uiHover' | 'uiClick' | 'uiBack' | 'uiOpen' | 'uiError' | 'uiReady' | 'chat'
  | 'bow' | 'scatter' | 'heavy' | 'orb' | 'orbBoom' | 'grenadeBoom' | 'flashBoom' | 'barrelBoom' | 'throw' | 'swing' | 'reload' | 'empty'
  | 'hitWorld' | 'hitProp' | 'hitPlayer' | 'hitmark' | 'killmark' | 'penalty' | 'hurt' | 'death'
  | 'morph' | 'unmorph' | 'lock' | 'decoy' | 'decoyBreak' | 'cloak' | 'swap' | 'shield' | 'scan' | 'scanHit' | 'trapSet' | 'trapSnap' | 'rally' | 'drone' | 'dash' | 'jump' | 'pad' | 'land'
  | 'stepWood' | 'stepGrass' | 'stepConcrete' | 'stepCarpet' | 'stepSnow'
  | 'breakWood' | 'breakGlass' | 'breakMetal' | 'breakSoft'
  | 'door' | 'gate' | 'lever' | 'switch' | 'warp' | 'heal' | 'pickup' | 'pickupSpawn' | 'whistle'
  | 'taunt0' | 'taunt1' | 'taunt2' | 'taunt3' | 'taunt4' | 'taunt5' | 'taunt6' | 'taunt7'
  | 'bell' | 'radio' | 'piano' | 'phone' | 'tap' | 'stove' | 'horn' | 'alarm' | 'engine' | 'ghost' | 'organ' | 'computer' | 'anvil' | 'flush' | 'blender' | 'knock' | 'magic'
  | 'cdTick' | 'hunt' | 'last30' | 'lastProp' | 'roundWin' | 'roundLose' | 'matchEnd' | 'shuffle';
export type Track = 'menu' | 'cozy' | 'spooky' | 'adventure' | 'city' | 'space' | 'kitchen';
export interface AudioApi {
  /** gọi sau cử chỉ đầu tiên của người dùng */ unlock(): void;
  /** pos = null: âm thanh UI không định vị. rate = tốc độ/cao độ. */ play(k: SoundKey, pos?: V3 | null, o?: { vol?: number; rate?: number; range?: number }): void;
  /** vòng lặp gắn vị trí (radio, bếp...), gọi lại cùng id để tắt */ loop(id: string, k: SoundKey | null, pos?: V3): void;
  stopLoops(): void;
  /** cập nhật người nghe mỗi khung: vị trí nhân vật và góc quay camera */ listener(p: V3, camYaw: number): void;
  music(t: Track | null): void;
  /** 0 = yên ắng, 1 = căng thẳng (30 giây cuối) */ intensity(v: number): void;
  volumes(master: number, music: number, sfx: number): void;
  /** nhạc lùi: còn `to` (0..1), giữ `sec` giây */ duck(to: number, sec: number): void;
}
