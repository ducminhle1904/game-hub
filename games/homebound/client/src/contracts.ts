// Hợp đồng giữa main.ts (nối dây) và các phần: cảnh, nhân vật, hiệu ứng, giao diện, âm thanh.
import type * as THREE from 'three';
import type { MapData } from '../../shared/map.ts';
import type { ShipMap } from '../../shared/ship.ts';
import type { CampState, Place, RoomInfo, SaveData, SnapFoe, SnapLoad, SnapPlayer, Stats, V2, V3 } from '../../shared/types.ts';

export type Quality = 'low' | 'medium' | 'high';
export interface Prefs { name: string; crew: number; quality: Quality; master: number; music: number; sfx: number; /** độ nhạy chuột */ sens: number; shake: boolean }
/** Thứ tự là `skin` gửi lên server. Màu dùng cho viền tên, vạch màu trên ba lô. Con cuối là robot, người không chọn được. */
export const CREW = [
  { id: 'flamingo', name: 'Hồng hạc', color: '#FF8FB3' }, { id: 'bee', name: 'Ong', color: '#FFC53D' }, { id: 'frog', name: 'Ếch', color: '#6FD66B' }, { id: 'robot', name: 'Mít', color: '#8FD3FF' },
] as const;
export const HUMANS = 3;

/** Trời lúc này. inside: trong tàu, không có nắng và sương. */
export interface Sky { /** 0..1 giờ trong ngày */ clock: number; /** 0..1 */ night: number; storm: number; inside: boolean }

// ── render/gfx.ts: class Gfx implements GfxApi; render/rig.ts: class Rig implements RigApi ──
export interface GfxApi {
  readonly renderer: THREE.WebGLRenderer; readonly scene: THREE.Scene; readonly camera: THREE.PerspectiveCamera; readonly pixelRatio: number;
  setQuality(q: Quality): void; resize(): void; adapt(): void;
  /** nắng, trời, sương, ánh sáng môi trường theo giờ và bão. Gọi mỗi khung được. */ sky(s: Sky): void;
  render(dt: number, focus: V3): void;
}
/** Camera sau vai: chuột xoay, giữ chuột phải thì áp sát và lệch vai. Không chui xuống đất, không xuyên nhà, trong tàu không vượt trần. */
export interface RigApi {
  yaw: number; pitch: number; /** 0..1 đang ngắm */ aim: number;
  /** px chuột */ look(dx: number, dy: number, sens: number): void;
  snap(p: V3): void;
  update(cam: THREE.PerspectiveCamera, to: V3, aiming: boolean, dt: number): void;
}
// ── render/stage.ts: class Stage implements StageApi. Phần đứng yên của Rêu: đất, trời, nước, cây, khoang, xác khoang, trại cũ, Rùa Núi, mưa bào tử ──
export interface StageApi {
  readonly root: THREE.Group;
  build(map: MapData, onProgress?: (k: number) => void): Promise<void>;
  /** t: giây; walkers: cỏ rạp quanh người */ update(t: number, dt: number, sky: Sky, cam: V3, walkers: readonly V3[]): void;
  /** Rùa Núi: 0 ngủ .. 1 thức (ngẩng đầu, mở mắt) khi pin tinh thể rời lưng */ turtle(awake: boolean): void;
  dispose(): void;
}
// ── render/camp.ts: class Camp implements CampApi. Phần đổi theo CampState ở trại ──
/** Công trình (khung mờ, món còn thiếu, đã dựng), ổ cắm và đèn, khiên, luống cây, củ đèn và nấm nhún đã đặt, trạm oxy, Tàu Nhảy với các phần đã lắp. */
export interface CampApi {
  readonly root: THREE.Group;
  build(map: MapData, onProgress?: (k: number) => void): Promise<void>;
  /** gọi mỗi khi có tin `w`; first: dựng thẳng, không diễn hiệu ứng */ sync(s: CampState, first: boolean): void;
  /** đèn lan từ ổ cắm ra */ power(on: boolean, instant: boolean): void;
  docked(k: number, on: boolean): void;
  /** món bay từ người vào khung */ put(site: number, item: number, from: V3): void;
  bounce(p: V3): void;
  /** quái cắn khiên ở chỗ này: loé lưới. Gọi khi khiên giảm, p là con đang ra đòn gần mép khiên nhất */ bite(p: V3): void;
  update(t: number, dt: number, now: number, sky: Sky, me: V3): void;
  /** Tàu Nhảy để đoạn phim điều khiển */ readonly ship: THREE.Object3D;
  dispose(): void;
}
// ── render/props.ts: class Props implements PropsApi. Mạch tài nguyên, đá chắn, đồ rơi, kho giấu, vũng nhựa ──
export interface PropsApi {
  readonly root: THREE.Group;
  build(map: MapData, onProgress?: (k: number) => void): Promise<void>;
  sync(s: CampState, first: boolean): void;
  /** nhát đào: rung mạch gần nhất, văng mảnh */ dig(at: V2): void;
  /** sáng viền vật mà phím E đang trỏ tới, null = tắt */ focus(at: V3 | null): void;
  update(t: number, dt: number, now: number, sky: Sky): void;
  dispose(): void;
}
// ── render/shipstage.ts: class ShipStage implements ShipStageApi. Trong tàu Hải Âu: màn mở đầu và cũng là cảnh menu ──
/** góc máy ở menu: deck toàn cảnh, helm cần gạt (chơi), radio (vào phòng), locker (nhân vật), panel (cài đặt) */
export type MenuSpot = 'deck' | 'helm' | 'radio' | 'locker' | 'panel';
export interface ShipStageApi {
  readonly root: THREE.Group;
  build(map: ShipMap, onProgress?: (k: number) => void): Promise<void>;
  /** null = menu: tàu còn lành, đèn ấm */ sync(s: CampState | null): void;
  /** players: để vẽ thùng trên tay người đang ôm */ update(t: number, dt: number, now: number, cam: V3, players: readonly SnapPlayer[]): void;
  /** đặt camera cho góc máy; k 0..1 đang bay từ góc trước */ shot(spot: MenuSpot, t: number, aspect: number, outPos: THREE.Vector3, outLook: THREE.Vector3): void;
  /** vật bấm được và chỗ đứng của phi hành gia ở menu */ readonly hot: Readonly<Record<Exclude<MenuSpot, 'deck'>, V3>>; readonly heroes: readonly (V3 & { yaw: number })[];
  dispose(): void;
}
// ── render/cine.ts: class Cine implements CineApi. Đoạn phim: tàu nổ và khoang rơi; Tàu Nhảy bay ──
export interface CineApi {
  readonly root: THREE.Group; readonly active: 'crash' | 'liftoff' | null;
  load(): Promise<void>;
  /** ship: CampApi.ship khi bay lên */ play(k: 'crash' | 'liftoff', at: V3, ship: THREE.Object3D | null): void;
  /** true khi vừa xong; tự đặt camera. fade 0..1: màn che để đổi cảnh, main vẽ bằng UI */ update(dt: number, cam: THREE.PerspectiveCamera): boolean; readonly fade: number;
  /** cảnh thường phải ẩn (đang ở ngoài không gian) */ readonly space: boolean;
}
// ── render/actors.ts: class Actors implements ActorsApi. Phi hành gia, robot, bốn loại quái, bốn món nặng ──
/** Mọi thứ đã nội suy hoặc dự đoán xong, main.ts đưa vào mỗi khung. loads: theo LOADS, món đã cắm ở bệ tàu thì Camp vẽ. */
export interface Frame { players: SnapPlayer[]; foes: SnapFoe[]; loads: SnapLoad[]; me: number }
export interface ActorsApi {
  readonly root: THREE.Group;
  load(onProgress?: (k: number) => void): Promise<void>;
  /** id -> chỉ số CREW */ cast(crew: ReadonlyMap<number, number>): void;
  update(f: Frame, dt: number): void;
  /** đầu nòng súng lúc này, trong thế giới phẳng */ muzzle(id: number, out: THREE.Vector3): THREE.Vector3;
  shoot(id: number): void; hurt(id: number): void; foeHit(id: number): void; /** màu tia theo loài quái gần `p` */ hueAt(p: V3): number; /** chỗ Mẹ Gai vừa vỡ xác, trả một lần */ popped(): V3 | null; /** ném hạt nổ */ toss(id: number): void;
  /** Mẹ Gai sắp giậm: nhảy lên rồi rơi xuống sau sec giây */ slam(id: number, sec: number): void;
  /** vẫy tay ở menu */ wave(id: number): void;
  /** độ cao mặt đất của bản đồ đang chơi: vòng báo đòn, vệt lê, bóng tròn ôm theo dốc */ ground(h: (x: number, z: number) => number): void;
  clear(): void;
}
// ── render/fx.ts: class Fx implements FxApi. Bể hạt cỡ cố định, không tạo mesh giữa trận ──
export interface FxApi {
  readonly root: THREE.Group;
  bolt(from: V3, to: V3, hit: 'foe' | 'ground' | 'none', hue?: number): void;
  splat(p: V3, size?: number, hue?: number): void; /** Mẹ Gai vỡ xác */ wreck(p: V3): void; /** người trúng đòn, `from` là quái đánh */ hit(p: V3, from: V3 | null): void; /** sóng và bụi cú giậm */ quake(p: V3, r: number): void; /** tia lửa hàn */ weld(p: V3): void; dust(p: V3, n?: number): void; dock(p: V3): void; land(p: V3): void;
  /** vật bay vòng cung rồi rơi đúng `to` sau `sec` giây, kèm vòng báo chỗ rơi */ lob(k: 'spit' | 'boom', from: V3, to: V3, sec: number, r: number): void;
  /** vòng báo đòn nở dần tới r trong sec giây */ ring(p: V3, r: number, sec: number): void;
  boom(p: V3, r: number): void; /** mảnh nhỏ màu của món đồ */ chips(p: V3, color: string, n?: number): void; sparkle(p: V3, color: string): void; steam(p: V3): void;
  ground(h: (x: number, z: number) => number): void;
  update(dt: number, cam: THREE.PerspectiveCamera): void;
}
// ── ui/index.ts: export function createUI(root, cb): UIApi ──
export interface UICallbacks {
  /** save null = hành trình mới */ solo(save: SaveData | null): void; create(save: SaveData | null): void; join(code: string): void; leave(): void; resume(): void;
  prefs(p: Prefs): void; sound(k: SoundKey): void; /** menu: bay tới góc máy */ spot(s: MenuSpot): void;
  craft(i: number): void; /** dùng TOOLS[i] */ item(i: number): void; /** bỏ món ra cho bạn */ toss(k: number, n: number): void; skip(): void;
}
export interface HudState {
  hp: number; o2: number; en: number; /** đang ở chỗ có oxy */ air: boolean;
  /** việc tiếp theo, một câu */ goal: string; /** hướng tới đích so với hướng nhìn (rad, dương = bên phải) và số mét, 0 = không chỉ */ goalDir: number; goalDist: number;
  /** lời nhắc cạnh phím E; null = ẩn */ prompt: string | null; /** 0..1 vòng tiến độ của việc giữ E, 0 = ẩn */ hold: number;
  aiming: boolean; /** tâm ngắm bị vật gần chắn */ blocked: boolean; /** 0..1, -1 = không khiêng đôi */ strain: number;
  /** giây còn lại trước khi tự tỉnh, 0 = đang đứng */ down: number;
  /** ba lô của mình, theo ITEMS */ pack: readonly number[];
  day: number; /** 0..1 giờ trong ngày, -1 = đang trong tàu: ẩn đồng hồ, thời tiết và khay đồ */ clock: number; /** giây tới bão, 0 = đang bão, -1 = không */ storm: number; stormLeft: number;
  /** quái còn lại của đợt tấn công */ raid: number; /** 0..1 máu Mẹ Gai, -1 = không có */ boss: number; /** 0..100, -1 = chưa có máy khiên */ shield: number;
  /** đếm ngược lớn: tàu nổ, hâm máy; -1 = ẩn */ count: number; countText: string;
}
export interface Tag { id: number; name: string; color: string; x: number; y: number; down: boolean; seen: boolean }
export interface UIApi {
  readonly prefs: Prefs; /** đang mở menu, bàn chế tạo, ba lô, tạm dừng: đừng nhận phím chơi */ readonly busy: boolean;
  screen(s: 'menu' | 'loading' | 'cine' | 'game' | 'end'): void; loading(k: number): void; joining(k: 'create' | 'join' | null): void;
  /** các hành trình đã lưu, mới nhất trước */ saves(l: readonly SaveData[]): void;
  /** toạ độ màn hình của vật bấm được ở menu */ hot(l: readonly { spot: MenuSpot; x: number; y: number }[]): void; /** đang ở góc máy nào */ at(s: MenuSpot): void;
  room(r: RoomInfo | null, me: number): void; hud(h: HudState): void; tags(l: readonly Tag[]): void;
  /** mở hoặc đóng bàn chế tạo, ba lô */ panel(p: 'bench' | 'bag' | null): void; /** dữ liệu cho hai bảng đó */ camp(s: CampState): void;
  /** nhận món: bay vào ba lô */ got(k: number, n: number): void;
  hitmarker(kill: boolean): void; hurt(dir: number): void; toast(text: string, kind?: 'good' | 'bad'): void; banner(title: string, sub: string): void;
  pause(on: boolean): void; connected(up: boolean): void; /** 0..1 màn che đen khi đổi cảnh */ fade(k: number): void; end(s: Stats, day: number): void;
  /** bấm thẳng vào phi hành gia đứng trong cảnh menu: đổi prefs.crew và báo lại qua cb.prefs */ pick(crew: number): void;
  /** vẽ các vật 3D của giao diện, sau khi cảnh chính vẽ xong */ render(renderer: THREE.WebGLRenderer, dt: number): void;
}
// ── audio/index.ts: export function createAudio(): AudioApi ──
export type SoundKey = 'uiHover' | 'uiClick' | 'uiBack' | 'step' | 'jump' | 'land' | 'shot' | 'empty' | 'hitFoe' | 'hitGround' | 'foeTele' | 'foeDie' | 'hurt' | 'down' | 'up' | 'grab' | 'drop' | 'creak' | 'dock' | 'lowO2' | 'breath'
  | 'dig' | 'got' | 'full' | 'store' | 'put' | 'built' | 'made' | 'plant' | 'pick' | 'lay' | 'eat' | 'hop' | 'toss' | 'boom' | 'rock' | 'spit' | 'splash' | 'slam' | 'roar' | 'steal' | 'thunder' | 'horn' | 'shieldUp' | 'shieldDown' | 'shieldHit'
  | 'douse' | 'patch' | 'stow' | 'flare' | 'crash' | 'liftoff' | 'day' | 'bag' | 'lever' | 'splashStep';
/** Nền âm thanh: main đưa vào mỗi khung, bên trong tự hoà êm. */
export interface Ambience { place: Place | 'menu'; night: number; storm: number; /** 0..1 đang bị đuổi, đang đánh */ danger: number; /** còi báo động trong tàu */ alarm: number; power: boolean }
export interface AudioApi {
  play(k: SoundKey, at?: V3 | null, o?: { vol?: number; rate?: number }): void;
  listener(p: V3, yaw: number): void; volumes(master: number, music: number, sfx: number): void;
  ambience(a: Ambience, dt: number): void;
  /** nhạc lùi cho cú lớn: còn `to` (0..1), giữ `sec` giây */ duck(to: number, sec: number): void;
}
