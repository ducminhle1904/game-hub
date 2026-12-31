// Hợp đồng giữa các module. Đơn vị: mét, giây; Y hướng lên, mặt nước y = 0; bắc = -Z (hướng ra biển).
import type { Flare } from '@hub/core/render/flare.ts';
import type { Shaker } from '@hub/core/render/shake.ts';
import type { Nag } from './ui/cue.ts';
import type * as THREE from 'three';
import type { IsleId } from './sim/island.ts';
export type { IsleId };

/** Cá huyền thoại, mỗi đảo một con. */
export type LegendId = 'kingSword' | 'ghostShark' | 'fireAngler' | 'starManta';
/** Id trùng tên model trong actors.glb, trừ LegendId (xem Species.legend.model). */
export type SpeciesId = 'clownfish' | 'butterfly' | 'tang' | 'snapper' | 'puffer' | 'swordfish'
  | 'crab' | 'yellowtang' | 'parrotfish' | 'grouper' | 'lionfish' | 'fishA' | 'fishB' | 'fishC' | 'mackerel' | 'tuna' | 'tuna2' | 'turbot' | 'flatfish'
  | 'sunfish' | 'squid' | 'manta' | 'piranha' | 'anglerfish' | 'blobfish' | 'goblinshark' | 'shark' | 'shark2' | LegendId;
export type RodId = 'bamboo' | 'willow' | 'carbon' | 'captain' | 'abyss';
export type BaitId = 'worm' | 'shrimp' | 'lure' | 'spinner' | 'glow';
export type Weather = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog';
/** Trời đất lúc này. Mọi giá trị 0..1 đã được làm mượt, dùng thẳng để pha màu. */
export interface Env {
  /** 0..24 */ hour: number; /** số ngày đã qua, cộng khi qua nửa đêm; quyết định tuần trăng */ day: number; weather: Weather; /** 1 = đêm hẳn */ night: number;
  cloud: number; /** mưa, trên Đảo Băng là tuyết */ rain: number; wind: number; fog: number; /** chớp, tắt nhanh */ flash: number;
}
export type ClockEvent = 'thunder' | 'weather' | 'dawn' | 'dusk';
export interface Clock { readonly env: Env; update(dt: number): readonly ClockEvent[] }
/** Kiểu đánh trả riêng của từng loài, xem sim/fight.ts. */
export type FightStyle = 'dash' | 'zigzag' | 'sprint' | 'dive' | 'puff' | 'runner' | 'anchor' | 'thrash' | 'leaper';

export interface Species {
  id: SpeciesId; name: string; /** 1 câu mô tả + mẹo câu */ note: string;
  rarity: 1 | 2 | 3 | 4 | 5;
  /** cm nhỏ nhất, lớn nhất */ cm: [number, number]; /** kg tại cm lớn nhất, kg ∝ cm³ */ kgMax: number;
  /** xu cho con cỡ trung bình */ price: number;
  /** độ sâu đáy nơi cá sống [nông, sâu] mét dương */ depth: [number, number];
  /** số con cùng lúc trong vịnh */ count: number; /** tốc độ bơi thường m/s */ speed: number;
  /** mức thích mồi 0..1 */ taste: Record<BaitId, number>;
  isles: readonly IsleId[]; /** giờ hoạt động */ when: 'any' | 'day' | 'night' | 'twilight'; /** rain gồm cả bão */ sky: 'any' | 'clear' | 'rain' | 'fog';
  style: FightStyle; /** lực kéo tương đối, cá hề = 1 */ power: number; /** sức bền tương đối */ stamina: number;
  /** chỉ cá huyền thoại mới có; không sinh như cá thường */ legend?: Legend;
}
export interface Legend {
  /** model gốc và màu phủ */ model: SpeciesId; tint: number;
  /** các hiệp đấu, mỗi hiệp một kiểu đánh */ phases: readonly FightStyle[]; /** mồi duy nhất nó chịu cắn */ bait: BaitId;
  /** số loài thường của đảo này phải có trong sổ thì nó mới xuất hiện */ need: number;
  /** nơi nước xoáy, chỉ tới được bằng thuyền */ spot: { x: number; z: number }; /** lời đồn của thuyền trưởng, gợi ý giờ + trời + mồi */ clue: string;
}
export interface Rod { id: RodId; name: string; note: string; price: number; /** tầm quăng tối đa m */ cast: number; /** chịu lực tương đối, cần tre = 1 */ strength: number; /** tốc độ cuốn m/s */ reel: number; model: string }
export interface Bait { id: BaitId; name: string; note: string; /** xu mỗi con; 0 = vô hạn */ price: number; model: string }

/** Một con cá thật trong vịnh: bóng dưới nước nhìn thấy chính là con sẽ cắn câu. */
export interface FishAgent {
  id: number; species: SpeciesId; cm: number; kg: number;
  x: number; z: number; /** y thân cá, âm */ y: number; /** hướng bơi rad: tiến theo (sin h, -cos h) trên (x, z) */ heading: number; speed: number;
  state: 'wander' | 'approach' | 'nibble' | 'bite' | 'hooked' | 'flee';
  /** người mà cá đang để ý hoặc mắc câu, 0 = không ai */ by: number;
}
/** Một người câu trong đàn cá; chơi một mình là id 1. */
export interface Angler { id: number; x: number; z: number; lure: Lure | null; /** 0..1 bùa may mắn từ mèo, tăng cơ hội cá hiếm bị thu hút */ luck: number }
export interface Lure { x: number; z: number; bait: BaitId }
export type SchoolEvent = { type: 'interest' | 'nibble' | 'bite' | 'missed' | 'spook'; fish: FishAgent; by: number };

export interface School {
  readonly agents: readonly FishAgent[];
  update(dt: number, /** ai đang câu: cá chỉ sống quanh họ */ anglers: readonly Angler[], env: Env,
    /** huyền thoại đang đủ điều kiện, từ activeLegend() */ legend: LegendId | null, /** đang hướng dẫn: chỉ cá bậc 1 để ý mồi */ gentle: boolean): SchoolEvent[];
  /** xoáy nước báo có huyền thoại; k 0..1 hiện dần; null = không có. Cùng một object, cập nhật tại chỗ */ readonly omen: { id: LegendId; x: number; z: number; k: number } | null;
  /** Giật nhẹ mồi: kích thích cá gần đó; giật dồn dập làm cá bỏ chạy. */
  twitch(id: number): SchoolEvent[];
  /** Mồi rơi xuống nước: cá quá gần điểm rơi giật mình. */
  splash(x: number, z: number): void;
  /** Người chơi giật cần. Trả cá nếu đang 'bite' (chuyển sang 'hooked'), ngược lại doạ cá đang rỉa và trả null. grace: con vừa nhả mồi chưa quá ngần ấy giây vẫn tính trúng. */
  strike(id: number, grace?: number): FishAgent | null;
  /** Bắt được / sổng: bỏ con cá, loài đó sẽ sinh con khác ở xa sau ít giây. escaped = cá bơi trốn thay vì biến mất. */
  release(id: number, escaped: boolean): void;
  /** vùng thả mồi chung; null = hết */ setChum(z: { x: number; z: number; r: number } | null): void;
}

export interface FightInput { reel: boolean; /** lái cần: -1 trái … 1 phải */ steer: number; /** hạ cần xuống */ lower: boolean }
/** anchor: bám đáy, phải nhấp cuốn từng nhịp; thrash: lắc đầu, phải giữ dây căng vừa. */
export type FishAction = 'rest' | 'pull' | 'dive' | 'puff' | 'jump' | 'anchor' | 'thrash' | 'tired';
export interface Fight {
  readonly fish: FishAgent;
  /** khoảng cách cá tới người m */ readonly dist: number; /** góc lệch quanh người rad, dương = phải */ readonly angle: number;
  /** 0..1, giữ 1 quá lâu là đứt */ readonly tension: number; /** 0..1 */ readonly stamina: number;
  readonly action: FishAction; /** hành động sắp tới + tiến độ báo trước 0..1 */ readonly warn: { action: FishAction; k: number } | null;
  /** hướng cá lôi ngang: -1 trái … 1 phải */ readonly pull: number;
  /** 0..1 sắp tuột lưỡi vì dây chùng */ readonly slack: number;
  /** 0..1 dây mòn vì nằm lâu trong vùng đỏ (> 0.72); 1 = đứt */ readonly wear: number;
  /** hiệp hiện tại, từ 0 */ readonly phase: number; /** tổng số hiệp; cá thường = 1 */ readonly phases: number;
  readonly result: null | 'landed' | 'snapped' | 'escaped';
  /** crew: số người đang kéo cùng và trong đó mấy người đang cuốn */ step(dt: number, i: FightInput, crew?: { n: number; reel: number }): FightEvent[];
  /** vợt: cá gần, đuối và đang nghỉ thì bắt luôn ('landed'); hụt thì cá tỉnh lại */ scoop(): boolean;
}
export type FightEvent = 'warn' | 'pull' | 'dive' | 'puff' | 'jump' | 'anchor' | 'thrash' | 'tired' | 'recover' | /** sang hiệp mới */ 'phase' | 'landed' | 'snapped' | 'escaped';

export interface Catch { species: SpeciesId; cm: number; kg: number; value: number }
/** Việc thuyền trưởng nhờ. */
export interface Quest {
  kind: 'catch' | 'size' | 'weight' | 'night' | 'rain' | 'value'; /** null = loài nào cũng được */ species: SpeciesId | null; isle: IsleId | null;
  /** ngưỡng: cm (size), kg (weight), xu (value); 0 nếu không dùng */ min: number; goal: number; have: number; reward: number;
}
/** Thuyền nhỏ. heading như cá: tiến theo (sin h, -cos h). */
export interface Boat { x: number; z: number; heading: number; /** m/s, âm = lùi */ speed: number }
/** Hướng dẫn người mới, xem sim/tutor.ts. */
export type TutorSignal = 'look' | 'move' | 'cast' | 'reel' | 'nibble' | 'early' | 'hook' | /** đã giữ cuốn đủ lâu trong trận */ 'reeled' | 'lose' | 'land' | 'keep' | 'shop' | 'sell' | 'buy';
export interface TutorStep { id: string; title: string; text: string; /** lời khi chơi bằng cảm ứng; thiếu = dùng text */ touch?: string; /** thứ cần chỉ mũi tên tới */ target: 'fish' | 'lure' | 'shop' | null; /** bước hiện tại, tổng số */ n: number; of: number }
export interface Tutor { /** null = đã xong hoặc bỏ qua */ readonly step: TutorStep | null; /** true nếu bước vừa đổi */ signal(s: TutorSignal): boolean; skip(): void }
export interface SaveData {
  v: 3; /** đã xong hướng dẫn */ tutored: boolean; /** đã xem đoạn kết */ ended: boolean; isle: IsleId; boat: boolean; /** đảo đã mua hải đồ, luôn có 'bay' */ charts: IsleId[]; quests: Quest[]; /** số việc đã trả */ questsDone: number; hour: number; day: number; weather: Weather; /** số lần cùng hạ mực khổng lồ */ giants: number; /** số việc chung đã xong (đơn hàng, việc bất chợt), tính cấp bậc */ crew: number;
  coins: number; rod: RodId; rods: RodId[]; bait: BaitId; baits: Record<BaitId, number>;
  /** cá trong xô, chưa bán */ bucket: Catch[]; /** kỷ lục + số con từng loài */ log: Partial<Record<SpeciesId, { n: number; bestCm: number }>>;
  /** đã xem hướng dẫn */ taught: string[]; settings: { sound: number; music: number; sens: number; quality: Quality; /** tự hạ/nâng chất lượng theo máy; người chơi tự chọn thì tắt */ auto: boolean; /** rung màn hình */ shake: boolean };
}
export type Quality = 'low' | 'medium' | 'high';

export type Phase = 'title' | 'walk' | 'charge' | 'flight' | 'wait' | 'fight' | 'caught' | 'shop' | 'map' | 'chart' | 'book' | 'sail' | 'ending' | 'pause' | /** đang mắc dây vào mực khổng lồ (chơi chung) */ 'giant';

// ─── Hình ảnh ───
export interface Assets { /** hình học tĩnh của prop, đã ở đơn vị mét, có màu đỉnh, gốc ở tâm đáy */ prop(name: string): THREE.BufferGeometry; actor(name: string): Actor; /** vật liệu dùng chung màu đỉnh */ solid: THREE.MeshStandardMaterial }
export interface Actor { root: THREE.Object3D; mixer: THREE.AnimationMixer; /** chuyển mượt sang clip, ví dụ 'Idle' */ play(clip: string, fade?: number): void }

export interface WorldView {
  group: THREE.Group;
  update(dt: number, t: number, camera: THREE.Camera, env: Env, /** đàn cá câu được, cho cá mồi biết kẻ săn */ agents?: readonly FishAgent[]): void;
  /** dựng lại theo ISLE hiện tại (gọi ngay sau setIsle của sim/island.ts), kể cả đẩy OBSTACLES */ rebuild(): void;
  /** đổi đảo: 0 = đảo ở nguyên chỗ, 1 = đã chìm khuất hẳn; chỉ gọi khi setDiorama(1) */ setSwap(k: number): void;
  /** 0 = góc nhìn thứ nhất (biển vô tận), 1 = sa bàn: biển thu thành khối tròn cắt rời có thành bên */ setDiorama(k: number): void;
  /** xoáy nước huyền thoại; null = tắt */ setOmen(o: { x: number; z: number; k: number; color: number } | null): void;
  /** pháo hoa + hoa giấy; big = bắt được huyền thoại; có cam thì hoa giấy bắn ra từ hai bên khung nhìn, sau lưng con cá đang khoe */ celebrate(x: number, z: number, big: boolean, cam?: THREE.Camera): void;
  /** một quả pháo hoa vừa bay lên ở (x, z), chừng 0,6 giây sau thì nở: để phát tiếng đúng lúc */ onShell?(x: number, z: number): void;
  /** toé nước, power 0..1; floor = mặt ván đỡ nước (đứng trên cầu) */ splash(x: number, z: number, power: number, floor?: number): void;
  /** cá vọt khỏi nước: màn nước, vương miện, bọt; k 0..1 theo cỡ và độ hiếm */ burst(x: number, z: number, k: number): void;
  ripple(x: number, z: number, size: number, floor?: number): void;
  /** mèo ăn cá: diễn hoạt vui + tim bay lên */ feedCat(): void;
}
export interface Gfx {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  /** picked: người chơi vừa tự chọn mức này */ setQuality(q: Quality, picked?: boolean): void; resize(): void; render(dt: number): void;
  /** trình duyệt đang giữ mất WebGL context, chưa vẽ được */ readonly lost: boolean;
  /** nắng, trăng, sương, độ phơi sáng theo giờ và thời tiết */ setEnv(e: Env): void;
  /** rung và ánh chớp của core, cho `createJuice` */ readonly shaker: Shaker; readonly flare: Flare;
  /** đo vài giây gần nhất: mức chất lượng nên chuyển sang, null = giữ nguyên */ suggest(): Quality | null;
  /** chờ cảnh đang có đủ shader, canvas giữ hình cũ; `all`: cả vật đang ẩn, ngoài tầm nhìn */ settle(o?: { all?: boolean; progress?(k: number): void }): Promise<void>;
  /** mồi trước shader của đồ chưa có trong cảnh: `put` bày ra rồi trả hàm dọn, null = lúc này chưa bày được */ guest(put: () => (() => void) | null): void;
  stats(): { calls: number; tris: number; scale: number };
}

export interface Pulled { at: THREE.Vector3; /** 0..1 */ tension: number }
export interface RigState {
  phase: Phase; /** lực quăng 0..1 */ charge: number;
  /** vị trí phao/mồi trong thế giới; null = mồi treo ở đầu cần */ lure: THREE.Vector3 | null;
  tension: number; reeling: boolean; steer: number; lower: boolean; /** đang ngồi thuyền */ aboard: boolean; /** đang kéo cùng bạn: dây nối tới cá của bạn */ helping: boolean;
  /** dây do coop/view vẽ từ đầu cần (trùm, thùng, cá của bạn): điểm dây chạy tới và lực căng để uốn cần; không có thì null */ pulled: Pulled | null;
  /** 0..1 cú nhấp phao khi cá rỉa/cắn */ dip: number; /** tốc độ đi bộ m/s, để lắc tay */ walk: number;
}
export interface RigView {
  /** gắn vào camera */ root: THREE.Object3D; /** đối tượng ở thế giới: dây, phao */ world: THREE.Group;
  setRod(id: RodId): void; setBait(id: BaitId): void;
  /** đầu cần trong thế giới, cập nhật sau update */ tip: THREE.Vector3;
  /** vung cần khi thả */ swing(): void; /** giật cần */ jerk(power: number): void;
  /** đứt dây: dây văng ngược về, một lúc sau mới có mồi mới */ snap(): void; /** cá nhả mồi: phao bật nảy lên mặt nước */ pop(): void;
  update(dt: number, t: number, s: RigState): void;
}
export interface FishView {
  group: THREE.Group;
  /** vẽ mọi cá trong vịnh; con 'hooked' vẽ bằng model có xương */ update(dt: number, t: number, agents: readonly FishAgent[], fight: Fight | null, hooked: THREE.Vector3 | null): void;
  /** cá nhảy khỏi mặt nước tại vị trí câu */ jump(): void;
  /** cá vọt khỏi nước ở from, bay về trước camera để khoe; trả số giây tới khi về tay */ present(c: Catch, camera: THREE.Camera, from: { x: number; z: number }): number;
  /** cất cá: bay vào điểm to trên màn hình (0..1, gốc trên trái); null = quăng về biển, chỗ đã bắt. Trả số giây tới khi tới nơi */ stow(to: { x: number; y: number } | null): number;
}

export interface BoatView {
  group: THREE.Group;
  /** b = null: chưa có thuyền, ẩn. aboard: người chơi đang ngồi trong */ update(dt: number, t: number, b: Boat | null, aboard: boolean, throttle: number): void;
}

// ─── Giao diện ───
/** Lời nhắc có nói tới phím hay chuột thì phải có thêm bản cho cảm ứng. */
export type Words = string | { keys: string; touch: string };
export interface HudState {
  phase: Phase; coins: number; bucket: number; rod: Rod; bait: Bait; baitLeft: number;
  charge: number; /** m, tầm quăng ước tính khi giữ lực */ castDist: number;
  fight: Fight | null; /** gợi ý tương tác, ví dụ "E · Mở sạp" */ prompt: string | null; luck: number;
  /** cá đang cắn: nhắc giật, thay cho prompt */ bite?: boolean;
  /** bước hướng dẫn + vị trí đích trên màn hình 0..1 (đã kẹp vào mép, off = ngoài khung) */ tutor: { step: TutorStep; x: number; y: number; off: boolean; show: boolean } | null;
  env: Env; isle: IsleId; quests: readonly Quest[]; /** m/s, null = không ở trên thuyền */ boatSpeed: number | null;
}
export interface UiEvents {
  play(): void; resume(): void; buyRod(id: RodId): void; useRod(id: RodId): void; buyBait(id: BaitId, n: number): void; useBait(id: BaitId): void;
  sell(index: number | 'all'): void; /** mở sảnh chơi chung */ coop(): void; /** đóng thẻ cá: giữ vào xô hoặc thả */ keep(): void; free(): void; close(): void;
  buyBoat(): void; buyChart(id: IsleId): void; /** nhận thưởng việc đã xong */ claim(index: number): void; /** chọn đảo trên hải đồ */ sail(id: IsleId): void;
  settings(s: SaveData['settings']): void; reset(): void; skipTutor(): void; /** sắp rời trang về sảnh */ home(): void;
}
export interface Ui {
  update(dt: number, s: HudState): void;
  showTitle(on: boolean, hasSave: boolean): void; showPause(on: boolean, s: SaveData['settings']): void; /** sa bàn và hàng chọn đảo; null = đóng */ showMap(save: SaveData | null): void;
  /** gọi lại sau mỗi giao dịch để vẽ mới; null = đóng */ showShop(save: SaveData | null): void;
  /** sổ sưu tập; null = đóng */ showBook(save: SaveData | null): void; /** hải đồ chọn đảo; null = đóng */ showChart(save: SaveData | null): void; /** đoạn kết sau khi có đủ 4 huyền thoại; đóng bằng ev.close(); null = đóng */ showEnding(save: SaveData | null): void;
  showCatch(c: Catch | null, info: { isNew: boolean; isRecord: boolean }): void;
  /** thông báo ngắn */ toast(text: Words, tone?: 'good' | 'bad' | 'info'): void;
  /** dòng hướng dẫn theo ngữ cảnh; null = ẩn */ hint(text: Words | null): void;
  /** chữ lớn giữa màn hình vài trăm ms: "CẮN CÂU!"; bad = thua, soft = hụt nhẹ, chữ nhỏ hơn */ shout(text: Words, tone?: 'good' | 'bad' | 'soft'): void;
  /** gỡ chữ lớn này nếu nó vẫn là chữ đang hiện */ unshout(text: Words): void;
  /** nhắc người rê chuột: tấm chuột hay tấm phím ghìm chớp kèm gợi ý; null = đã làm đúng, thôi ngay */ nag(what: Nag | null): void;
  /** tâm biểu tượng xô trên màn hình, 0..1 */ bucketAt(): { x: number; y: number }; /** cá vừa rơi vào xô: xô nảy */ stowed(): void;
  /** nhận xu: xu bay vào ví, kèm "+n" cạnh ví. Số xu tự chạy dần mỗi khi HudState.coins đổi */ pay(n: number): void;
}
export type Sfx = /** cá vọt khỏi nước */ 'launch' | /** cá rơi vào xô */ 'stow' | /** cá nhả mồi, hụt */ 'miss' | /** một nắm xu đổ vào ví */ 'coins' | 'charge' | 'cast' | 'plop' | 'nibble' | 'bite' | 'strike' | 'warn' | 'jump' | 'splash' | 'snap' | 'escape' | 'land' | 'coin' | 'buy' | 'click' | 'open' | 'step' | 'stepWood' | 'meow' | 'purr' | 'newfish' | 'thunder' | 'page' | 'quest' | 'board' | 'horn' | /** huyền thoại xuất hiện */ 'omen' | /** sang hiệp mới */ 'phase' | 'firework' | /** bắt được huyền thoại */ 'legend';
export interface GameAudio {
  /** gọi sau tương tác đầu tiên */ unlock(): void; volume(sound: number, music: number): void;
  play(s: Sfx, o?: { gain?: number; rate?: number; /** chỗ phát ra tiếng; bỏ trống = ngay tai */ at?: { x: number; z: number } }): void;
  /** âm liên tục: tiếng guồng, dây căng, sóng */ update(dt: number, s: { /** tai người chơi, để tiếng có hướng; bỏ trống = không hướng */ ear?: { x: number; z: number; yaw: number }; reel: number; tension: number; /** 0..1 gần mép nước */ shore: number; map: boolean; env: Env; isle: IsleId; /** 0..1 tốc độ thuyền */ boat: number; /** nhạc nền: 0 thường, 1 đang kéo cá, 2 đấu huyền thoại, 3 đoạn kết */ mood: 0 | 1 | 2 | 3 }): void;
}
