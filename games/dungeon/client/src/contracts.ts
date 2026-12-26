// Hợp đồng giữa main.ts (nối dây) và các phần: cảnh, nhân vật, hiệu ứng, giao diện, âm thanh.
import type * as THREE from 'three';
import type { ClassId, Elem, FloorData, GameEvent, ObjDef, ObjState, Phase, RoomInfo, RoomListing, RoomSettings, RunStats, Slot, SnapEnemy, SnapPlayer, TrickId, Mind, V2 } from '../../shared/types.ts';
import type { World } from '../../shared/world.ts';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export interface Prefs { name: string; quality: Quality; master: number; music: number; sfx: number; shake: number; /** giảm rung, chớp */ calm: boolean; showFps: boolean }

// ── render/gfx.ts: xuất class Gfx implements GfxApi và class IsoRig implements RigApi ──
export interface GfxApi {
  readonly renderer: THREE.WebGLRenderer; readonly scene: THREE.Scene; readonly camera: THREE.PerspectiveCamera;
  /** số điểm ảnh của bộ đệm trên một điểm CSS */ readonly pixelRatio: number;
  setBiome(f: FloorData): void; setQuality(q: Quality): void; resize(): void; adapt(dt: number): void;
  /** 0..1, boss đoạn 2 làm phòng tối đi; chuyển mượt */ darkness(k: number): void;
  /** chỉ còn thấy trong vòng bán kính r quanh nhân vật, 0 = bình thường; black = ngoài vòng đen hẳn (đang bị dắt đi). Gọi mỗi khung, tự chuyển mượt */ sight(r: number, black: boolean): void;
  /** tông màu phủ: cõi âm, đang đeo khăn, Mắt Đêm */ shade(k: 'none' | 'twin' | 'veil' | 'eye'): void;
  render(dt: number, focus: THREE.Vector3, dist: number): void;
}
export interface RigApi {
  yaw: number; dist: number; readonly focus: THREE.Vector3;
  yawTo: number; distTo: number;
  /** a 0..1; hướng (đơn vị) thì rung giật theo hướng đó, không có thì rung đều */ shake(a: number, dir?: V2): void;
  snap(p: V2): void; update(cam: THREE.PerspectiveCamera, to: V2, dt: number): void;
}
// ── render/stage.ts: class Stage implements StageApi ──
export interface StageApi {
  readonly root: THREE.Group;
  build(f: FloorData, w: World, onProgress?: (p: number) => void): Promise<void>;
  /** áp trạng thái món đồ; snap = đặt ngay, không diễn */ setObj(s: ObjState, snap?: boolean): void;
  addObj(o: ObjDef): void;
  /** món đang được khiêng bám theo tay người này */ carry(obj: number, at: THREE.Vector3 | null): void;
  /** cung ném */ fly(obj: number, from: V2, to: V2, dur: number): void;
  /** ô an toàn của câu đố nhìn hộ, null = tắt */ safe(room: number, tiles: number[] | null): void;
  spike(i: number): void;
  /** phòng đã vào: bỏ lớp tối che phòng */ reveal(room: number, snap?: boolean): void;
  /** đèn chớp ngắn của phép, vụ nổ (dùng bể đèn cố định) */ flash(x: number, y: number, z: number, color: number, power: number, dur: number): void;
  /** món đồ đang trỏ tới hoặc gần để bấm E: viền sáng, null = tắt */ highlight(obj: number | null): void;
  /** me: để tường che nhân vật mờ đi */ update(dt: number, t: number, me: V2, cam: THREE.Camera): void;
  dispose(): void;
}
/** dim: bóng mờ của đồng đội ở cõi kia, không đổ bóng, không tính là mục tiêu */
export interface ViewPlayer extends SnapPlayer { dim?: boolean }
// ── render/actors.ts: class Actors implements ActorsApi ──
export interface ActorsApi {
  readonly root: THREE.Group;
  /** nạp sẵn model, clip của các class và loài quái */ load(foes: Iterable<string>, onProgress?: (p: number) => void): Promise<void>;
  /** vị trí đã nội suy (mình thì đã dự đoán) */ players(list: ViewPlayer[], me: number): void;
  foes(list: SnapEnemy[]): void;
  /** diễn hoạt theo sự kiện: skill, dash, eatk, hit, down, up, spawn, stagger, boss, emote… */ event(e: GameEvent): void;
  /** khựng đòn: chỉ dừng hoạt hình của hai bên, không dừng mô phỏng */ hitstop(ids: { player?: number; foe?: number }, sec: number): void;
  /** toạ độ tay phải hoặc đầu gậy để bắn hiệu ứng */ hand(player: number, out: THREE.Vector3): THREE.Vector3;
  /** đỉnh đầu, để đặt tên và thanh máu */ head(id: number, foe: boolean, out: THREE.Vector3): THREE.Vector3 | null;
  foeAt(ray: THREE.Ray): number;
  update(dt: number, t: number, cam: THREE.Camera): void;
  clear(): void;
}
// ── render/fx.ts: class Fx implements FxApi ──
export interface FxCtx { actors: ActorsApi; stage: StageApi; rig: RigApi; me: number; clsOf(id: number): ClassId; /** giờ server để vẽ */ now(): number }
export interface FxApi {
  readonly root: THREE.Group;
  event(e: GameEvent, c: FxCtx): void;
  /** đường tia sáng câu đố gương */ beam(pts: V2[] | null, lit: boolean): void;
  /** dây sáng của trị liệu, gọi mỗi khung cho từng dây đang nối */ tether(key: number, a: THREE.Vector3, b: THREE.Vector3): void;
  /** vòng ngắm đặt chiêu ở điểm ngắm, null = tắt */ aim(o: { x: number; z: number; r: number; ok: boolean } | null): void;
  update(dt: number, now: number, cam: THREE.PerspectiveCamera, pixelRatio: number): void;
  clear(): void;
}

// ── ui/index.ts: export function createUI(h: UIHandlers): UIApi ──
export type Screen = 'menu' | 'lobby' | 'loading' | 'game' | 'draft' | 'over';
export interface HudSkill { slot: Slot; key: string; name: string; /** giây còn lại */ left: number; total: number; /** đang giữ */ held: boolean }
export interface HudMate { id: number; name: string; cls: ClassId; hp: number; mhp: number; sh: number; st: number; down: number; /** 0..1 đang được cứu */ up: number; ping: number; /** mũi tên ở mép màn hình khi ở ngoài khung: px và góc rad; null = đang thấy */ off: { x: number; y: number; a: number } | null }
export interface HudState {
  floor: number; floors: number; room: string; souls: number;
  me: { cls: ClassId; hp: number; mhp: number; sh: number; st: number; guard: number; el: Elem | null; dash: number; carry: string | null; boons: string[]; down: number; up: number };
  skills: HudSkill[]; mates: HudMate[];
  boss: { name: string; hp: number; stagger: number; phase: number; immune: boolean } | null;
  /** gợi ý phím E cạnh món đồ; hold = 0..1 tiến độ giữ */ prompt: { key: string; text: string; hold: number } | null;
  /** nhắc việc của phòng, ví dụ "Đè đủ 2 phiến đá: 1/2" */ goal: string | null;
  ping: number; fps: number;
}
/** Nhãn bám theo toạ độ màn hình: tên đồng đội, thanh máu quái, biểu tượng trạng thái. */
export interface Tag { id: number; foe: boolean; x: number; y: number; name?: string; hp: number; sh?: number; st: number; elite: boolean; color?: number }
/** Dữ liệu thô cho thẻ của các trò, main.ts gọi mỗi khung; giao diện tự soạn chữ và tự nhớ tiếng đã nghe qua event(). */
export interface TrickView {
  /** trò đang diễn trong phòng, null = không */ what: TrickId | null;
  mind: Mind; /** các bit PF của mình */ st: number; now: number;
  /** đồng đội đang bị giữ hoặc ở cõi khác */ gone: { id: number; name: string; cls: ClassId; ho: string; re: number }[];
  /** cổng của mê lộ và vị trí trên màn hình, chỉ khi mình ở trong mê lộ */ gates: { obj: number; cue: number; st: number; x: number; y: number }[];
}
export interface UIHandlers {
  prefs(p: Prefs): void;
  /** chơi một mình, chạy ngay trong máy */ solo(level: RoomSettings['level']): void;
  create(): void; join(code: string): void; leave(): void; refreshRooms(): void;
  cls(c: ClassId): void; settings(s: Partial<RoomSettings>): void; ready(on: boolean): void; start(): void; kick(id: number): void; chat(text: string): void;
  pick(i: number): void; emote(n: number): void; again(): void; resume(): void;
  sound(k: 'hover' | 'click' | 'back' | 'open' | 'error'): void;
}
export interface UIApi {
  readonly prefs: Prefs;
  screen(s: Screen): void;
  connected(on: boolean): void; joining(what: 'create' | 'join' | null): void;
  rooms(list: RoomListing[]): void; lan(urls: string[]): void;
  room(r: RoomInfo, me: number, solo: boolean): void;
  loading(p: number, floor: number, name: string, tip: string): void;
  hud(h: HudState): void;
  tags(list: Tag[]): void;
  /** số sát thương, hồi máu bay lên ở điểm màn hình */ number(x: number, y: number, text: string, kind: 'dmg' | 'crit' | 'mine' | 'heal' | 'block' | 'react'): void;
  toast(text: string, kind?: 'info' | 'good' | 'bad'): void;
  /** chữ lớn giữa màn hình: tên tầng, boss, phòng xong */ announce(title: string, sub: string, kind: 'floor' | 'boss' | 'good' | 'bad'): void;
  /** viền đỏ khi trúng đòn; angle trên màn hình, 0 = lên */ hurt(k: number, angle: number | null): void;
  chat(name: string, text: string, mine: boolean): void;
  draft(list: string[], ends: number, now: () => number, picked: number | null, done: string[], whisper?: { boon: string; cost: number }): void;
  /** mọi sự kiện trận đấu, để hiện phụ đề tiếng động và thẻ trò */ event(e: GameEvent, c: { me: number; nameOf(id: number): string }): void;
  tricks(v: TrickView): void;
  over(o: { win: boolean; floor: number; time: number; stats: RunStats[] }, me: number): void;
  /** bánh xe biểu cảm: giữ T hiện, thả ra chọn */ wheel(show: boolean): void;
  /** bật/tắt menu tạm dừng, trả trạng thái mới */ pause(): boolean;
  openChat(): void;
  /** UI đang chiếm phím hoặc chuột */ readonly busy: boolean;
}

// ── audio/index.ts: export function createAudio(): AudioApi ──
export type SoundKey =
  | 'uiHover' | 'uiClick' | 'uiBack' | 'uiOpen' | 'uiError' | 'uiReady' | 'chat' | 'pick'
  | 'swing' | 'swingHeavy' | 'shieldUp' | 'shieldHit' | 'shieldBreak' | 'bash' | 'roar' | 'bow' | 'light' | 'castFire' | 'castIce' | 'castShock' | 'swapElem' | 'meteor' | 'rain' | 'spring' | 'dawn' | 'tether' | 'oil' | 'mark' | 'dash'
  | 'hitBone' | 'hitHeavy' | 'hitBlock' | 'crit' | 'freeze' | 'shatter' | 'conduct' | 'blaze' | 'boom'
  | 'boneStep' | 'boneRise' | 'boneDie' | 'foeSwing' | 'foeShoot' | 'foeCast' | 'skullFuse' | 'stagger' | 'bossRoar' | 'bossSlam' | 'bossSplit' | 'bossJoin' | 'bossDie'
  | 'hurt' | 'down' | 'ghost' | 'revive' | 'heal' | 'heart' | 'step'
  | 'doorLock' | 'doorOpen' | 'plate' | 'mirror' | 'crystal' | 'lever' | 'brazier' | 'spike' | 'chest' | 'carry' | 'throw' | 'break' | 'stairs' | 'solved' | 'roomClear' | 'wipe' | 'win' | 'ping' | 'camp'
  | 'bell' | 'taken' | 'back' | 'cueDrip' | 'cueChain' | 'cueFire' | 'cueWind' | 'cueRat' | 'cueChoir' | 'gateOk' | 'gateBad' | 'guide' | 'knock' | 'coffinBreak' | 'snuff' | 'unmask' | 'puff' | 'swap' | 'clothOn' | 'clothOff' | 'cross' | 'grate' | 'whisper' | 'heartbeat';
export type Track = 'menu' | 'explore' | 'fight' | 'puzzle' | 'boss' | 'camp' | 'dark';
export interface AudioApi {
  /** gọi sau cử chỉ đầu tiên */ unlock(): void;
  /** at = null: tiếng giao diện, không định vị */ play(k: SoundKey, at?: V2 | null, o?: { vol?: number; rate?: number }): void;
  /** ánh xạ sự kiện trận đấu sang tiếng, main.ts gọi cho mọi sự kiện */ event(e: GameEvent, clsOf: (id: number) => ClassId, at: (id: number, foe: boolean) => V2 | null, me: number): void;
  track(t: Track): void; listener(p: V2, yaw: number): void; volume(p: Prefs): void;
  /** mất tiếng báo đòn: nghe như bịt tai */ muffle(on: boolean): void;
}
export type { Phase };
