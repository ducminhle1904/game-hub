// Hợp đồng giữa main.ts (nối dây) và các phần: cảnh, nhân vật, hiệu ứng, giao diện, âm thanh.
import type { ChapterId, LookId } from '../../shared/chapters.ts';
import type { Juice } from '@hub/core/juice.ts';
import type { MomentName } from './feel.ts';
import type * as THREE from 'three';
import type { ClassId, Elem, EnemyKind, Fate, FloorData, GameEvent, ObjDef, ObjKind, ObjState, Phase, RoomInfo, RoomListing, RoomSettings, RunStats, Slot, SnapEnemy, SnapPlayer, TrickId, Mind, V2 } from '../../shared/types.ts';
import type { FateView } from './ui/fate.ts';
import type { Sign } from './ui/signs.ts';
import type { World } from '../../shared/world.ts';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export interface Prefs { name: string; quality: Quality; master: number; music: number; sfx: number; shake: number; /** giảm rung, chớp */ calm: boolean; showFps: boolean }

// ── render/gfx.ts: xuất class Gfx implements GfxApi và class IsoRig implements RigApi ──
export interface GfxApi {
  readonly renderer: THREE.WebGLRenderer; readonly scene: THREE.Scene; readonly camera: THREE.PerspectiveCamera;
  /** số điểm ảnh của bộ đệm trên một điểm CSS */ readonly pixelRatio: number;
  /** 'camp' = trại trước cổng hầm, 'win' 'lose' = màn kết ngoài rừng */ setBiome(f: FloorData | CampSky): void; setQuality(q: Quality): void; resize(): void; adapt(): void; /** trời đã đổi sang `after` của diện mạo */ readonly cleared: boolean;
  /** 0..1, boss đoạn 2 làm phòng tối đi; chuyển mượt */ darkness(k: number): void;
  /** chỉ còn thấy trong vòng bán kính r quanh nhân vật, 0 = bình thường; black = ngoài vòng đen hẳn (đang bị dắt đi). Gọi mỗi khung, tự chuyển mượt */ sight(r: number, black: boolean): void;
  /** tông màu phủ: cõi âm, đang đeo khăn, Mắt Đêm */ shade(k: 'none' | 'twin' | 'veil' | 'eye'): void;
  render(dt: number, focus: THREE.Vector3, dist: number): void;
}
export interface RigApi {
  yaw: number; dist: number; readonly focus: THREE.Vector3;
  yawTo: number; distTo: number;
  snap(p: V2): void; update(cam: THREE.PerspectiveCamera, to: V2, dt: number): void;
}
// ── render/stage.ts: class Stage implements StageApi ──
/** một cú cây chạm đất hay mọc lại: gốc ở (x, z), nằm về hướng yaw dài len mét */
export interface TimberFx { x: number; z: number; yaw: number; len: number; broken: boolean; leaf: number }
export interface StageApi {
  readonly root: THREE.Group;
  build(f: FloorData, w: World, onProgress?: (p: number) => void): Promise<void>;
  /** áp trạng thái món đồ; snap = đặt ngay, không diễn */ setObj(s: ObjState, snap?: boolean): void;
  addObj(o: ObjDef): void;
  /** món còn trong tay, chưa ném đi */ held(obj: number): boolean;
  /** món đang được khiêng: đáy món ở at, quay theo yaw; gọi mỗi khung */ carry(obj: number, at: THREE.Vector3, yaw: number): void;
  /** ném: wait giây nữa mới rời tay, chạm đất sau dur giây */ fly(obj: number, from: V2, to: V2, dur: number, wait: number): void;
  /** gọi khi món chạm đất; hard = bị ném, không phải đặt xuống */ onLand(f: (kind: ObjKind, x: number, z: number, hard: boolean) => void): void;
  /** cây bắt đầu nghiêng */ fell(e: Extract<GameEvent, { k: 'fell' }>): void;
  /** gọi đúng khung cây chạm đất, cây mọc lại */ onTimber(f: (what: 'land' | 'grow', o: TimberFx) => void): void;
  /** ô an toàn của câu đố nhìn hộ, null = tắt */ safe(room: number, tiles: number[] | null): void;
  spike(i: number): void;
  /** bè trôi về phía z nào, 0 = tầng không có bè */ readonly flow: -1 | 0 | 1;
  /** phòng đã vào: bỏ lớp tối che phòng */ reveal(room: number, snap?: boolean): void;
  /** vụ nổ ở (x, z): dơi bay, mạng nhện rung */ boom(x: number, z: number): void;
  /** thân Mộc Tinh của tầng này, null = tầng không có */ readonly treant: object | null;
  /** điện của Hồ Tinh: chỗ kiệu đang đứng, null = tầng không có */ readonly hall: { readonly litter: V2 } | null;
  /** (x,z) là điểm đầu vùng khép của một luống tre */ reed(x: number, z: number): boolean;
  /** món đồ đang trỏ tới hoặc gần để bấm E: viền sáng, null = tắt */ highlight(obj: number | null): void;
  /** me: để tường che nhân vật mờ đi */ update(dt: number, t: number, me: V2, cam: THREE.Camera): void;
  dispose(): void;
}
/** dim: bóng mờ của đồng đội ở cõi kia, không đổ bóng, không tính là mục tiêu */
export interface ViewPlayer extends SnapPlayer { dim?: boolean }
// ── render/actors.ts: class Actors implements ActorsApi ──
export interface ActorsApi {
  /** hoá đá: fx nghe để kêu */ onStone(fn: (x: number, z: number) => void): void;
  stoned(foe: number): boolean; holding(player: number): boolean; has(player: number, relic: string): boolean;
  /** khoảnh khắc của tướng đợt 3: vào bóng, đâm lén, đáp đất, đỡ gương, hoá lợn, thú hiện */ onMoment(fn: (what: 'cloak' | 'ambush' | 'land' | 'parry' | 'pig' | 'unpig' | 'pet', x: number, z: number, y: number) => void): void;
  /** thú của Circe và thùng lợn, đã nội suy */ pets(list: readonly { id: number; kind: 'pig' | 'wolf' | 'lion'; x: number; z: number; yaw: number; bite: boolean; size?: number }[]): void;
  /** đồ của vùng: bẫy, ngựa, táo */ prop(kind: 'snare' | 'horse' | 'apple', x: number, z: number, r: number, age: number, left: number, dying: number, fx: number, fz: number): void;
  behind(foe: number, player: number): boolean;
  /** một nốt nhạc bay ở chỗ này trong khung kế */ glyph(x: number, y: number, z: number, size: number): void;
  readonly root: THREE.Group;
  /** nạp sẵn model, clip của quái và các class nêu tên */ load(foes: Iterable<string>, onProgress?: (p: number) => void, classes?: readonly ClassId[]): Promise<void>;
  /** nạp thêm model class; chưa về thì `players` chưa hiện người đó */ want(classes: readonly ClassId[]): Promise<void>;
  /** vị trí đã nội suy (mình thì đã dự đoán) */ players(list: ViewPlayer[], me: number): void;
  foes(list: SnapEnemy[]): void;
  /** cùng đồng hồ với vòng báo, để cú nhảy của quái chạm đất đúng lúc đòn đánh */ now: () => number;
  /** quái đang ở cao bao nhiêu khỏi mặt đất */ lift(foe: number): number;
  /** thú bốn chân diễn một clip của chính nó; đổi dáng đi (xem actors.ts) */ act(id: number, clip: string, o?: { dur?: number; loop?: boolean; hold?: number; fade?: number }): void; gait(id: number, clip?: string): void;
  /** khoác tấm da cọp (Hồ Tinh, người áo trắng): 0 chưa có, 1 đã phủ hẳn */ cloak(foe: number, k: number): void;
  /** con thú này theo phe mình: viền vàng ấm, vòng vàng dưới chân */ kin(foe: number): void;
  /** Hồ Tinh còn mấy đuôi; snap: không diễn cảnh mất đuôi */ tails(foe: number, n: number, snap?: boolean): void;
  /** di vật của các phép đã chọn bay quanh từng người; hàm tra theo id, gọi mỗi khung nên không cấp phát */ relics(of: (id: number) => readonly string[]): void;
  /** diễn hoạt theo sự kiện: skill, dash, eatk, hit, down, up, spawn, stagger, boss, emote… */ event(e: GameEvent): void;
  /** khựng đòn: chỉ dừng hoạt hình của hai bên, không dừng mô phỏng */ hitstop(ids: { player?: number; foe?: number }, sec: number): void;
  /** toạ độ tay phải hoặc đầu gậy để bắn hiệu ứng */ hand(player: number, out: THREE.Vector3): THREE.Vector3;
  /** ôm món trước ngực: ghi chỗ đáy món vào out, trả hướng mặt; gọi mỗi khung còn ôm. null = không thấy người này */ hold(player: number, kind: ObjKind, out: THREE.Vector3): number | null;
  /** nhún rồi hất món đi, sure = server đã báo ném; trả số giây nữa món rời tay */ heave(player: number, sure: boolean): number;
  /** tâm bè đang trôi: quái bị đá quét chết thì văng qua mạn gần nhất, chạm nước thì gọi `onSplash`; null = không có bè */ deck: number | null; /** bờ sông xê dịch khung này */ bank: V2; onSplash: (x: number, z: number) => void;
  /** Orpheus: gảy một tiếng theo nhịp */ pluck(player: number): void;
  /** đỉnh đầu, để đặt tên và thanh máu */ head(id: number, foe: boolean, out: THREE.Vector3): THREE.Vector3 | null;
  foeAt(ray: THREE.Ray): number;
  update(dt: number, t: number, cam: THREE.Camera): void;
  clear(): void;
}
// ── render/fx.ts: class Fx implements FxApi ──
export interface FxCtx { actors: ActorsApi; stage: StageApi; juice: Juice<MomentName>; me: number; /** chỗ đứng của mọi người chơi còn trên sân */ people(): V2[]; clsOf(id: number): ClassId; /** giờ server để vẽ */ now(): number; /** đi được bao xa từ (x,z) theo hướng (dx,dz) trước khi đụng tường */ ray?(x: number, z: number, dx: number, dz: number, max: number): number; /** tiếng của cú nổ mà `fx.ts` tự hẹn giờ: phát cùng khung với hình */ play(k: SoundKey, at: V2): void }
export interface FxApi {
  readonly root: THREE.Group;
  event(e: GameEvent, c: FxCtx): void;
  /** nước bắn lên ở (x, z) */ splash(x: number, z: number, k?: number): void;
  /** bụi tung khi món chạm đất */ thud(x: number, z: number, hard: boolean): void;
  /** bụi quả cầu hất lên lúc lăn, dội; k 0..1 */ dust(x: number, z: number, k: number): void;
  /** bụi, lá khi cây chạm đất hay mọc lại */ timber(what: 'land' | 'grow', o: TimberFx): void;
  /** đường tia sáng câu đố gương */ beam(pts: V2[] | null, lit: boolean): void;
  /** dây sáng của trị liệu, gọi mỗi khung cho từng dây đang nối */ tether(key: number, a: THREE.Vector3, b: THREE.Vector3): void;
  /** vòng ngắm đặt chiêu ở điểm ngắm, null = tắt */ aim(o: { x: number; z: number; r: number; ok: boolean; /** chiêu chạy thẳng: dải từ (x, z) thay cho vòng */ line?: { yaw: number; l: number; w: number } } | null): void;
  update(dt: number, now: number, cam: THREE.PerspectiveCamera, pixelRatio: number): void;
  clear(): void;
}

// ── render/camp.ts: class Camp implements CampApi, constructor(fx: FxApi) ──
/**
 * Trại trước cổng hầm: cảnh nền của mọi màn ngoài trận, chuyển màn là camera bay sang góc khác (snap thì nhảy, đã có màn đen của giao diện che).
 * relics: chọn phép · descend: cả nhóm cầm đuốc xuống cầu thang · win: ăn mừng bên rương vàng · lose: cả nhóm nằm, Vua Xương cười.
 * Chương 3 (`outdoors`): win là sớm hửng nắng ở bìa rừng, lose là đêm mưa dưới gốc chiên đàn. Chương 4: win là bình minh trên hồ, lose là cửa hang mõm cáo.
 */
export type CampView = 'menu' | 'lobby' | 'relics' | 'descend' | 'win' | 'lose';
/** trời của cảnh: trong trại và hầm, hai màn kết ngoài rừng (chương 3), bình minh trên hồ và cửa hang cáo (chương 4) */
export type CampSky = 'camp' | 'win' | 'lose' | 'lake' | 'cave';
export interface CampSeat { id: number; cls: ClassId; ready: boolean; me: boolean; away: boolean }
/** chỗ treo biển tên ở sảnh, px trên màn hình: (x, y) chân bệ phía trước, (hx, hy) đỉnh đầu; id 0 = bệ trống */
export interface SeatMark { id: number; x: number; y: number; hx: number; hy: number; /** model còn đang tải */ wait?: boolean }
/** chỗ đặt thẻ phép, px trên màn hình: (x, y) ngay dưới chân bệ, (tx, ty) đỉnh di vật; w = khoảng cách giữa hai bệ. i = thứ tự gửi lên server, 3 là lời thì thầm */
export interface RelicMark { i: number; x: number; y: number; tx: number; ty: number; w: number }
export interface CampApi {
  readonly root: THREE.Group;
  /** tiêu điểm và khoảng cách camera, cho bóng đổ */ readonly focus: THREE.Vector3; readonly dist: number;
  load(onProgress?: (p: number) => void): Promise<void>;
  /** bật tắt cả cảnh; bật thì đặt lại uniform dùng chung (U) cho trại */ show(on: boolean): void;
  view(v: CampView, snap?: boolean): void;
  /** menu, sảnh: song sắt kéo lên, camera lao vào cổng tới lúc tối đen, xong trong 1,2 giây. descend: cả nhóm bước vào vầng sáng cuối cầu thang rồi tối đen, 0,6 giây */ enter(): Promise<void>;
  /** descend: tầng tải tới đâu (0..1), nhóm xuống sâu tới đó */ depth(p: number): void;
  /** relics: bày di vật của các phép được mời lên bệ (id trong BOONS); whisper = lời thì thầm chỉ mình thấy, bày ở bệ tối riêng */ offer(list: readonly string[], whisper: string | null): void;
  /** relics: đang trỏ thẻ này, null = thôi */ hover(i: number | null): void;
  /** relics: nhân vật của mình bước tới cầm di vật này */ take(i: number): void;
  relicMarks(): readonly RelicMark[];
  /** gọi trước khi sang win, lose: màn kết ở ngoài rừng kèm số phận con cọp, null = trong hầm */ outdoors(e: { chapter: ChapterId; fate?: Fate; floor: number } | null): void;
  /** camera đang lùi xa thêm bao nhiêu mét, để đẩy sương ra theo */ readonly far: number;
  /** tải sẵn model của màn kết ngoài rừng */ loadEnds(floor: number, ch: ChapterId): Promise<void>;
  /** người trong phòng, dùng cho mọi góc; relics: ready = đã chọn xong */ seats(list: CampSeat[], solo: boolean): void;
  /** nhân vật của mình diễn chiêu lên bù nhìn; null = thôi */ demo(s: Slot | null): void;
  /** sảnh: chỗ treo biển tên. win, lose: chân và đỉnh đầu từng người, id 0 không có */ marks(): readonly SeatMark[];
  /** tải trước model một tướng */ preload(c: ClassId): void;
  /** đặt luôn camera */ update(dt: number, t: number, cam: THREE.PerspectiveCamera): void;
}

// ── ui/index.ts: export function createUI(h: UIHandlers): UIApi ──
/** dive: camera đang lao vào cổng, không hiện màn nào */
export type Screen = 'menu' | 'lobby' | 'dive' | 'loading' | 'game' | 'draft' | 'over';
export interface HudSkill { slot: Slot; key: string; name: string; /** giây còn lại */ left: number; total: number; /** đang giữ */ held: boolean }
export interface HudMate { id: number; name: string; cls: ClassId; hp: number; mhp: number; sh: number; st: number; down: number; /** 0..1 đang được cứu */ up: number; ping: number; /** mũi tên ở mép màn hình khi ở ngoài khung: px và góc rad; null = đang thấy */ off: { x: number; y: number; a: number } | null }
export interface HudState {
  floor: number; floors: number; room: string; souls: number; /** lửa hồn lúc đầu lượt */ soulsMax: number;
  me: { cls: ClassId; hp: number; mhp: number; sh: number; st: number; guard: number; el: Elem | null; dash: number; carry: string | null; /** giây còn làm gà */ hen?: number; boons: string[]; down: number; up: number; /** còn đồng đội đứng để cứu */ help: boolean };
  skills: HudSkill[]; mates: HudMate[];
  boss: { kind: EnemyKind; name: string; hp: number; stagger: number; phase: number; immune: boolean } | null;
  /** gợi ý phím E cạnh món đồ; hold = 0..1 tiến độ giữ */ prompt: { key: string; text: string; hold: number } | null;
  /** đang chọn số phận con cọp */ fate: FateView | null;
  /** biển chỉ chỗ của câu đố đang giải */ signs: readonly Sign[];
  /** nhắc việc của phòng, ví dụ "Đè đủ 2 phiến đá: 1/2" */ goal: string | null;
  ping: number; fps: number;
}
/** Nhãn bám theo toạ độ màn hình: tên đồng đội, thanh máu quái, biểu tượng trạng thái. */
export interface Tag { id: number; foe: boolean; x: number; y: number; name?: string; hp: number; sh?: number; st: number; elite: boolean; color?: number; /** ẩn thanh máu */ bare?: boolean; /** việc làm được ở gần, hiện dưới tên; prog 0..1 = đang làm */ act?: string; prog?: number }
/** Dữ liệu thô cho thẻ của các trò, main.ts gọi mỗi khung; giao diện tự soạn chữ và tự nhớ tiếng đã nghe qua event(). */
export interface TrickView {
  /** trò đang diễn trong phòng, null = không */ what: TrickId | null;
  mind: Mind; /** các bit PF của mình */ st: number; now: number;
  /** đồng đội đang bị giữ hoặc ở cõi khác */ gone: { id: number; name: string; cls: ClassId; ho: string; re: number }[];
  /** cổng của mê lộ và vị trí trên màn hình, chỉ khi mình ở trong mê lộ */ gates: { obj: number; cue: number; st: number; x: number; y: number }[];
}
export interface UIHandlers {
  prefs(p: Prefs): void;
  /** chơi một mình, chạy ngay trong máy */ solo(level: RoomSettings['level'], chapter: ChapterId): void;
  create(): void; /** một màn hình, điện thoại làm tay cầm */ couch(): void; join(code: string): void; leave(): void; refreshRooms(): void;
  /** trỏ hoặc bấm vào một chiêu ở sảnh; null = rời ra */ demo(s: Slot | null): void;
  cls(c: ClassId): void; /** trỏ hay chạm vào thẻ, trước khi bấm */ peek(c: ClassId): void; settings(s: Partial<RoomSettings>): void; ready(on: boolean): void; start(): void; kick(id: number): void; chat(text: string): void;
  pick(i: number): void; /** trỏ, focus vào thẻ phép; null = rời ra */ hover(i: number | null): void; emote(n: number): void; again(): void; /** chủ phòng: đi tiếp chương sau */ next(): void; resume(): void;
  sound(k: 'hover' | 'click' | 'back' | 'open' | 'error'): void;
}
export interface UIApi {
  readonly prefs: Prefs;
  screen(s: Screen): void;
  /** chương và độ khó đang chọn ở menu: phòng mới và chơi chung bắt đầu bằng hai thứ này */ chosen(): RoomSettings;
  connected(on: boolean): void; joining(what: 'create' | 'join' | null): void;
  rooms(list: RoomListing[]): void; lan(urls: string[]): void;
  room(r: RoomInfo, me: number, solo: boolean): void;
  /** mỗi khung ở sảnh và tổng kết: chỗ đặt biển tên theo cảnh 3D */ seats(list: readonly SeatMark[]): void;
  /** mỗi khung ở màn chọn phép: chỗ đặt thẻ dưới từng bệ */ relics(list: readonly RelicMark[]): void;
  /** màn đen che lúc đổi cảnh: bật thì che ngay, tắt thì mờ dần */ curtain(on: boolean): void;
  portraits(p: Record<ClassId, string>): void;
  loading(p: number, floor: number, name: string, tip: string, ch: ChapterId): void;
  hud(h: HudState): void;
  tags(list: Tag[]): void;
  /** số sát thương, hồi máu bay lên ở điểm màn hình */ number(x: number, y: number, text: string, kind: 'dmg' | 'crit' | 'mine' | 'heal' | 'block' | 'react'): void;
  toast(text: string, kind?: 'info' | 'good' | 'bad'): void;
  /** chữ lớn giữa màn hình: tên tầng, boss, phòng xong */ announce(title: string, sub: string, kind: 'floor' | 'boss' | 'good' | 'bad', /** tên ô icon; thiếu thì đoán theo tin */ art?: string, /** nằm ở dải dưới, chữ nhỏ hơn: lúc giữa màn hình có thứ phải nhìn */ low?: boolean): void;
  /** viền đỏ khi trúng đòn; angle trên màn hình, 0 = lên */ hurt(k: number, angle: number | null): void;
  chat(name: string, text: string, mine: boolean): void;
  draft(list: string[], ends: number, now: () => number, picked: number | null, done: string[], whisper?: { boon: string; cost: number }): void;
  /** mọi sự kiện trận đấu, để hiện phụ đề tiếng động và thẻ trò */ event(e: GameEvent, c: { me: number; nameOf(id: number): string }): void;
  tricks(v: TrickView): void;
  over(o: { chapter: ChapterId; win: boolean; floor: number; time: number; stats: RunStats[]; fate?: Fate }, me: number): void;
  /** bánh xe biểu cảm: giữ T hiện, thả ra chọn */ wheel(show: boolean): void;
  /** bật/tắt menu tạm dừng, trả trạng thái mới */ pause(): boolean;
  openChat(): void;
  /** UI đang chiếm phím hoặc chuột */ readonly busy: boolean;
}

// ── audio/index.ts: export function createAudio(): AudioApi ──
export type SoundKey =
  | 'uiHover' | 'uiClick' | 'uiBack' | 'uiOpen' | 'uiError' | 'uiReady' | 'chat' | 'pick'
  | 'swing' | 'swingHeavy' | 'shieldUp' | 'shieldHit' | 'shieldBreak' | 'bash' | 'bow' | 'light' | 'castFire' | 'castIce' | 'castShock' | 'swapElem' | 'sunCall' | 'rain' | 'spring' | 'dawn' | 'tether' | 'oil' | 'mark' | 'dash'
  | 'hitBone' | 'hitHeavy' | 'hitBlock' | 'crit' | 'freeze' | 'shatter' | 'conduct' | 'blaze' | 'boom' | 'burstFire' | 'burstIce' | 'burstShock' | 'chariot' | 'thunder'
  | 'boneStep' | 'boneRise' | 'boneDie' | 'foeSwing' | 'foeShoot' | 'foeCast' | 'warn' | 'skullFuse' | 'stagger' | 'bossRoar' | 'roar' | 'bossSlam' | 'bossSplit' | 'bossJoin' | 'bossDie' | 'bossCrash' | 'bossBlast'
  | 'hurt' | 'down' | 'ghost' | 'revive' | 'heal' | 'heart' | 'step' | 'stepGrass' | 'stepWood'
  | 'doorLock' | 'doorOpen' | 'plate' | 'mirror' | 'crystal' | 'lever' | 'brazier' | 'spike' | 'chest' | 'chop' | 'timberCrack' | 'timberFall' | 'sprout' | 'grunt' | 'carry' | 'throw' | 'break' | 'stairs' | 'solved' | 'roomClear' | 'wipe' | 'win' | 'ping' | 'camp'
  | 'surge' | 'flood' | 'charge' | 'bell' | 'taken' | 'back' | 'cueDrip' | 'cueChain' | 'cueFire' | 'cueWind' | 'cueRat' | 'cueChoir' | 'gateOk' | 'gateBad' | 'guide' | 'knock' | 'coffinBreak' | 'snuff' | 'unmask' | 'puff' | 'swap' | 'clothOn' | 'clothOff' | 'cross' | 'grate' | 'whisper' | 'heartbeat'
  | 'hush' | 'muyu' | 'wake' | 'stir' | 'drum' | 'bamboo' | 'rootDig' | 'woodCreak' | 'fruitRoll' | 'fruitBonk' | 'heartOpen' | 'soulTurn' | 'soulHome'
  /** Hội Cầu: gậy nện cầu gỗ, cầu dội, trống hội vang, cáo cười, người áo trắng hát */ | 'ballHit' | 'ballKnock' | 'goalDrum' | 'foxLaugh' | 'whiteSong'
  /** Đèo Rước Dâu: chuông suzu treo trên kiệu, đá nặng lăn dọc dốc, cửa đá nghiến */ | 'suzu' | 'rockRoll' | 'stoneGrind'
  /** Hang Cáo: lư hương rung, lư phun, cục tác lúc hoá gà, gáy lúc trở lại, tiếng hát nhắm vào một người, cáo con nhổ lửa */ | 'censer' | 'smoke' | 'cluck' | 'crow' | 'lureSong' | 'foxSpit'
  /** Orpheus: một nốt (cao độ theo `rate`), một hợp âm đàn; Medusa: rắn rít, hoá đá */ | 'note' | 'lyre' | 'snake' | 'petrify'
  /** Perseus: gió mũ, kính vang, rít bổ; Odysseus: dây bật, gỗ kẽo kẹt; Circe: lợn, sói; táo rơi */ | 'cloak' | 'parry' | 'plunge' | 'snap' | 'creak' | 'pig' | 'growl' | 'apple'
  /** vũ khí: tiếng ra đòn và tiếng trúng riêng từng tướng (`weapons.ts`) */ | 'spear' | 'spearSweep' | 'staff' | 'hunt' | 'club' | 'clubSmash' | 'fang' | 'harpe' | 'ithaca' | 'wand'
  | 'hitSpear' | 'hitFire' | 'hitIce' | 'hitZap' | 'hitBowl' | 'hitThud' | 'hitClub' | 'hitString' | 'hitBite' | 'hitSlice' | 'hitDeep' | 'hitPop'
  /** Hồ Tinh: hát hoá gà, kêu lúc hở, rèm kiệu rách */ | 'foxSong' | 'foxYelp' | 'curtainRip'
  /** chiêu R và hai chiêu Circe tách riêng */ | 'warcry' | 'lionRoar' | 'echo' | 'pour' | 'hex'
  /** bộ chiêu mới của Heracles, Medusa, Orpheus */ | 'quake' | 'dome' | 'skyfall' | 'domeBlock' | 'tossUp' | 'tossDown' | 'fangLash' | 'asps' | 'unveil' | 'gorgon' | 'idolBreak' | 'beat' | 'beatRing' | 'river' | 'train'
  /** phản ứng mới; `infuse`: đạn mang theo vùng */ | 'rupture' | 'resonate' | 'wire' | 'slam' | 'infuse';
export type Track = 'menu' | 'explore' | 'fight' | 'puzzle' | 'boss' | 'camp' | 'dark' | 'sleep' | 'wake';
/** tiếng nền chương 3: rừng sớm có chim, rừng im chỉ còn gió, sông, làng đêm mưa */
export type Bed = 'dawn' | 'hush' | 'river' | 'rain' | 'fest' | 'pass' | 'den' | 'lake';
export interface AudioApi {
  /** gọi ở mỗi cử chỉ */ unlock(): AudioContext;
  /** at = null: tiếng giao diện, không định vị */ play(k: SoundKey, at?: V2 | null, o?: { vol?: number; rate?: number }): void;
  /** ánh xạ sự kiện trận đấu sang tiếng, main.ts gọi cho mọi sự kiện */ event(e: GameEvent, clsOf: (id: number) => ClassId, at: (id: number, foe: boolean) => V2 | null, me: number, /** giờ server */ now?: number): void;
  /** tắt gọn tiếng kéo dài và tiếng hẹn giờ: đổi tầng, rời phòng */ hush(): void;
  /** `last`: trùm đã sang đoạn cuối */ track(t: Track, last?: boolean): void; listener(p: V2, yaw: number): void; volume(p: Prefs): void;
  /** tiếng nền đang chạy, null = không có; main.ts gọi mỗi khung */ bed(b: Bed | null): void;
  /** diện mạo tầng đang chơi (null = ở ngoài tầng): chọn bài, vang, tiếng hang; `tracks` = các cảnh của tầng, để tải sẵn bài */ place(look: LookId | null, tracks?: Track[]): void;
  /** tướng của chính mình đang ở `p` (null = không bước): phát tiếng chân */ walk(p: V2 | null): void;
  /** nhạc lùi còn `to` (0..1) trong `sec` giây */ duck(to: number, sec: number): void;
  /** mất tiếng báo đòn: nghe như bịt tai */ muffle(on: boolean): void;
}
export type { Phase };
