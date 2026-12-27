// Hợp đồng giữa main.ts (nối dây) và các phần: cảnh, nhân vật, hiệu ứng, giao diện, âm thanh.
import type * as THREE from 'three';
import type { MapData } from '../../shared/map.ts';
import type { RoomInfo, SnapCore, SnapFoe, SnapPlayer, V3 } from '../../shared/types.ts';

export type Quality = 'low' | 'medium' | 'high';
export interface Prefs { name: string; crew: number; quality: Quality; master: number; music: number; sfx: number; /** độ nhạy chuột */ sens: number; shake: boolean }
/** Thứ tự là `skin` gửi lên server (lấy dư cho 3). Màu dùng cho viền tên, vạch màu trên ba lô. */
export const CREW = [
  { id: 'flamingo', name: 'Hồng hạc', color: '#FF8FB3' }, { id: 'bee', name: 'Ong', color: '#FFC53D' }, { id: 'frog', name: 'Ếch', color: '#6FD66B' },
] as const;

// ── render/gfx.ts: class Gfx implements GfxApi; class Rig implements RigApi ──
export interface GfxApi {
  readonly renderer: THREE.WebGLRenderer; readonly scene: THREE.Scene; readonly camera: THREE.PerspectiveCamera; readonly pixelRatio: number;
  setQuality(q: Quality): void; resize(): void; adapt(): void;
  /** 0 hoàng hôn .. 1 đêm: trời, nắng, sương, ánh sáng môi trường. Gọi mỗi khung được. */ night(k: number): void;
  render(dt: number, focus: V3): void;
}
/** Camera sau vai: chuột xoay, giữ chuột phải thì áp sát và lệch vai. Không chui xuống đất, không xuyên nhà. */
export interface RigApi {
  yaw: number; pitch: number; /** 0..1 đang ngắm */ aim: number;
  /** px chuột */ look(dx: number, dy: number, sens: number): void;
  shake(a: number): void; snap(p: V3): void;
  update(cam: THREE.PerspectiveCamera, to: V3, aiming: boolean, dt: number): void;
}
// ── render/stage.ts: class Stage implements StageApi. Đất, trời, trại, cây ──
export interface StageApi {
  readonly root: THREE.Group;
  build(map: MapData, onProgress?: (k: number) => void): Promise<void>;
  /** trại lên đèn: chạy hiệu ứng lan từ ổ cắm ra; instant khi vào giữa chừng */ power(on: boolean, instant?: boolean): void;
  /** t: giây; night như Gfx.night; walkers: cỏ rạp quanh người */ update(t: number, dt: number, night: number, walkers: readonly V3[]): void;
  dispose(): void;
}
// ── render/actors.ts: class Actors implements ActorsApi. Phi hành gia, quái, lõi lò ──
/** Mọi thứ đã nội suy hoặc dự đoán xong, main.ts đưa vào mỗi khung. */
export interface Frame { players: SnapPlayer[]; foes: SnapFoe[]; core: SnapCore; me: number }
export interface ActorsApi {
  readonly root: THREE.Group;
  load(onProgress?: (k: number) => void): Promise<void>;
  /** id -> chỉ số CREW */ cast(crew: ReadonlyMap<number, number>): void;
  update(f: Frame, dt: number): void;
  /** đầu nòng súng lúc này, trong thế giới phẳng */ muzzle(id: number, out: THREE.Vector3): THREE.Vector3;
  shoot(id: number): void; hurt(id: number): void; foeHit(id: number): void;
  /** vẫy tay ở menu */ wave(id: number): void;
  /** độ cao mặt đất của bản đồ đang chơi: vòng báo đòn, vệt lê, bóng tròn ôm theo dốc */ ground(h: (x: number, z: number) => number): void;
  clear(): void;
}
// ── render/fx.ts: class Fx implements FxApi. Bể hạt cỡ cố định, không tạo mesh giữa trận ──
export interface FxApi {
  readonly root: THREE.Group;
  bolt(from: V3, to: V3, hit: 'foe' | 'ground' | 'none'): void;
  splat(p: V3): void; dust(p: V3, n?: number): void; dock(p: V3): void; land(p: V3): void;
  update(dt: number, cam: THREE.PerspectiveCamera): void;
}
// ── ui/index.ts: export function createUI(root, cb): UIApi ──
export interface UICallbacks {
  solo(): void; create(): void; join(code: string): void; leave(): void; resume(): void; again(): void;
  prefs(p: Prefs): void; sound(k: SoundKey): void;
}
export interface HudState {
  hp: number; o2: number; en: number; inCamp: boolean;
  /** việc tiếp theo, một câu */ goal: string; /** hướng tới đích so với hướng nhìn (rad, dương = bên phải) và số mét */ goalDir: number; goalDist: number;
  /** lời nhắc cạnh phím E; null = ẩn */ prompt: string | null; /** 0..1 vòng tiến độ của việc giữ E, 0 = ẩn */ hold: number;
  aiming: boolean; /** 0..1, -1 = không khiêng đôi */ strain: number;
  /** giây còn lại trước khi tự tỉnh, 0 = đang đứng */ down: number;
}
export interface Tag { id: number; name: string; color: string; x: number; y: number; down: boolean; seen: boolean }
export interface UIApi {
  readonly prefs: Prefs; /** đang mở menu, tạm dừng: đừng nhận phím chơi */ readonly busy: boolean;
  screen(s: 'menu' | 'loading' | 'game'): void; loading(k: number): void; joining(k: 'create' | 'join' | null): void;
  room(r: RoomInfo | null, me: number): void; hud(h: HudState): void; tags(l: readonly Tag[]): void;
  hitmarker(kill: boolean): void; hurt(dir: number): void; toast(text: string, kind?: 'good' | 'bad'): void; banner(title: string, sub: string): void;
  pause(on: boolean): void; connected(up: boolean): void;
  /** bấm thẳng vào phi hành gia đứng trong cảnh menu: đổi prefs.crew và báo lại qua cb.prefs */ pick(crew: number): void;
  /** vẽ ba lô 3D ở góc màn hình, sau khi cảnh chính vẽ xong */ render(renderer: THREE.WebGLRenderer, dt: number): void;
}
// ── audio/index.ts: export function createAudio(): AudioApi ──
export type SoundKey = 'uiHover' | 'uiClick' | 'uiBack' | 'step' | 'jump' | 'land' | 'shot' | 'empty' | 'hitFoe' | 'hitGround' | 'foeTele' | 'foeDie' | 'hurt' | 'down' | 'up' | 'grab' | 'drop' | 'creak' | 'dock' | 'lowO2' | 'breath';
export interface AudioApi {
  play(k: SoundKey, at?: V3 | null, o?: { vol?: number; rate?: number }): void;
  listener(p: V3, yaw: number): void; volumes(master: number, music: number, sfx: number): void;
  /** nền gió và nhạc: 0 im .. 1 căng */ mood(k: number): void; /** trại có điện: thêm tiếng máy ấm */ power(on: boolean): void;
}
