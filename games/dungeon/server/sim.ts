// Hợp đồng bên trong server: game.ts (người chơi, chiêu, vùng, món đồ) cài Sim; foes.ts, boss.ts, puzzles.ts, encounters.ts chỉ nói chuyện qua Sim.
// Không dùng API riêng của Node: code này chạy ở Node, Cloudflare và ngay trong trình duyệt.
import type { ChapterId } from '../shared/chapters.ts';
import type { Elem, EnemyKind, Fate, FloorData, FloorRoom, GameEvent, RaftState, TideState, Input, Mind, ObjDef, ReactKind, Shape, TeleKind, V2, ZoneKind } from '../shared/types.ts';
import type { World } from '../shared/world.ts';
import type { Leap } from '../shared/leap.ts';
import type { Player } from './player.ts';
import type { TrickId } from '../shared/types.ts';

export interface Foe {
  id: number; kind: EnemyKind; x: number; z: number; yaw: number; vx: number; vz: number;
  /** vận tốc bị hất */ kx: number; kz: number;
  hp: number; mhp: number; r: number; /** id phòng */ room: number; act: number; dead: boolean;
  /** giờ hết hạn của từng trạng thái, 0 = không có */
  wet: number; oiled: number; burn: number; frozen: number; mark: number; chill: number; stun: number; groggy: number; spawn: number;
  /** ai tạo trạng thái, để tính thưởng hai người */ wetBy: number; oiledBy: number; frozenBy: number; markBy: number; burnBy: number;
  /** 0..100, chỉ elite */ stagger: number;
  immune: boolean; /** đang giơ khiên phía trước (xương khiên) */ block: boolean;
  /** bị khiêu khích: id người, tới giờ */ taunt: number; tauntUntil: number;
  /** vị trí các tick gần đây để bù trễ, do game.ts ghi */ hist: { t: number; x: number; z: number }[];
  /** bộ nhớ riêng của AI, game.ts không đụng vào */ ai: Record<string, any>;
  /** cú nhảy gần nhất; còn bay khi now < t1, bị ngắt thì bỏ */ leap?: Leap;
  /** bị trói tới giờ nào, ai trói, mã sợi dây (chung cho cả đám một lần trói) */ bound?: number; boundBy?: number; knot?: number;
  /** đang bị hất tung tới giờ nào, ai hất */ tossed?: number; tossedBy?: number;
  /** hệ số sát thương ăn thêm (Cá Xương mắc cạn) */ frail?: number; /** mai chắn mọi đòn trong nửa góc này phía trước (rad) */ shell?: number;
  /** hệ số sát thương của đòn đánh từ sau lưng (Kẻ Dắt Hồn đang quay đi) */ back?: number;
  /** hệ số tốc độ do luật của tầng (ngoài ánh đèn) */ pace?: number;
  /** id người đang nhấc con này, 0 = không */ held?: number; /** giờ hết ngủ vì khúc ru, và ai ru */ lull?: number; lullBy?: number;
  /** giờ hết nọc, ai cắn */ venom?: number; venomBy?: number; /** giờ hết hoá đá (đi cùng `frozen`), giây đã bị nhìn */ stone?: number; gaze?: number;
  /** giờ hết làm lợn, ai hoá, máu đã mất khi làm lợn */ pig?: number; pigBy?: number; pigHurt?: number;
  /** giờ hết làm gà vì khói, lần gần nhất bị hoá (server/smoke.ts) */ hen?: number; henAt?: number;
  /** giờ hết bị bẫy trói */ snare?: number; /** đang bị dụ tới điểm này */ lure?: { x: number; z: number; until: number };
}
export interface Hit {
  by: Player | null; dmg: number; heavy?: boolean; elem?: Elem; stun?: number;
  /** đòn xuyên, đòn âm: kích phản ứng riêng */ pierce?: boolean; sound?: boolean; /** đòn Tháo Khăn: quái nhỏ chết vì nó để lại tượng */ petrify?: boolean;
  /** hướng hất đơn vị và lực (m/giây), chia cho mass */ push?: { x: number; z: number; v: number };
  /** nơi đòn xuất phát, để xét khiên chắn phía trước */ from?: V2;
  /** thanh choáng cộng thay cho mức đòn nặng thường */ stagger?: number;
  /** đòn lan từ phản ứng hay vùng: không kích phản ứng tiếp */ chained?: boolean;
}
export interface TeleOpts {
  kind: TeleKind; shape: Shape; x: number; z: number; yaw?: number; /** giây tới lúc đánh */ delay: number; dmg: number;
  /** chủ đòn: chết hoặc choáng thì đòn bị huỷ */ foe?: Foe; follow?: Player; /** giây choáng, lực hất */ stun?: number; push?: number;
  /** gọi lúc đánh xuống, sau khi đã gây sát thương; hit = những người trúng */ then?: (hit: Player[]) => void;
}
export interface Sim {
  readonly now: number; readonly floor: FloorData; readonly world: World;
  /** số người tính cân bằng của tầng này, 1..4 */ readonly size: number;
  /** người còn đứng ở một cõi (không gục, không là hồn ma, không vắng, không bị giữ); bỏ trống = cõi chung */ alive(realm?: number): Player[];
  /** mọi người ở một cõi, gồm cả gục, hồn ma, vắng, bị giữ; bỏ trống = cõi chung */ all(realm?: number): Player[];
  /** người còn đứng ở mọi cõi */ up(): Player[];
  /** cả nhóm ở mọi cõi */ party(): Player[];
  /** cõi của một phòng */ realmOf(room: number): number;
  readonly foes: Map<number, Foe>;
  /** nước của từng phòng (Giếng Ngập) */ readonly tides: Map<number, TideState>;
  /** ngẫu nhiên có hạt, 0..1 */ rand(): number;
  ev(e: GameEvent): void;
  /** chỉ một người nhận */ evTo(p: Player, e: GameEvent): void;
  /** chỉ người ở một cõi nhận */ evRealm(realm: number, e: GameEvent): void;

  // ── do combat.ts lo ──
  /** Gây sát thương lên quái, tự xét khiên, trạng thái, phản ứng, thanh choáng, chết. Trả máu đã mất. */
  hurtFoe(f: Foe, h: Hit): number;
  /** Đánh người: xét miễn thương khi lướt, khiên của mình và khiên che của dũng sĩ. */
  hurtPlayer(p: Player, dmg: number, o?: { from?: V2; foe?: Foe; stun?: number; push?: number; /** không chặn được */ pure?: boolean }): number;
  heal(p: Player, n: number, by?: Player | null): number;
  react(f: Foe, kind: ReactKind, by: Player | null, setter: number): void;
  tele(o: TeleOpts): number;
  /** Huỷ mọi đòn đang gồng của một con quái. */ cancel(f: Foe): void;
  /** Đạn của quái: bay theo yaw, trúng người đầu tiên hoặc tường. */
  shoot(f: Foe, o: { yaw: number; speed: number; range: number; dmg: number; look: 'bolt' | 'bone'; delay?: number }): void;
  zone(kind: ZoneKind, x: number, z: number, r: number, dur: number, by: Player | null): number;

  // ── do foes.ts lo ──
  spawn(kind: EnemyKind, x: number, z: number, room: number): Foe;

  // ── món đồ: game.ts giữ trạng thái, puzzles.ts và boss.ts đổi qua setObj ──
  obj(id: number): ObjDef;
  /** Đổi trạng thái, cập nhật va chạm và gửi xuống client. */ setObj(o: ObjDef, st: number, v?: number): void;
  addObj(o: Omit<ObjDef, 'id'>): ObjDef;
  room(id: number): FloorRoom;
  /** Phòng đang có giao tranh hay giải đố, null = đang đi lại tự do. */ active: FloorRoom | null;
  readonly done: Set<number>;
  /** Phòng xong: mở cửa, dựng lại người gục và hồn ma, gửi sự kiện room. */ clear(r: FloorRoom, what: 'clear' | 'solved'): void;
  /** Gửi ô an toàn cho một người (null = thôi). altar: thấy vì đang đứng ở bàn thờ. */ seer(p: Player, room: number, safe: number[] | null, altar?: boolean): void;

  // ── tách người (tricks/) ──
  /** Đưa sang cõi khác hoặc dời chỗ: đặt món đang khiêng xuống, bỏ dây sáng, xoá vận tốc. */ place(p: Player, realm: number, at: V2): void;
  /** Đổi trạng thái riêng và gửi cho người đó. */ mind(p: Player, m: Partial<Mind>): void;
  /** Bật tắt các bit PF của trò. */ flag(p: Player, bits: number, on: boolean): void;
  /** Dựng người đang gục, hồn ma dậy với phần máu này. */ standUp(p: Player, frac: number, by: Player | null): void;
  /** id người thật → con quái đang đội lốt: người khác thấy nó ở chỗ người thật, người thật thấy nó là quái */ readonly fakes: Map<number, Foe>;
  /** id người → ảo giác chỉ người đó thấy; không nằm trong foes */ readonly dreams: Map<number, Foe[]>;
  /** nhớ qua các tầng của một lượt */ readonly memo: { seen: TrickId[]; /** người vừa bị bắt */ last: number; /** số lần mỗi người bị bắt */ taken: Map<number, number>; /** lời thì thầm chưa lộ */ pact: { id: number; boon: string } | null };
  /** ép một trò hay câu đố khi thử, '' = bốc thường */ readonly force: string;
  /** chương của lượt */ readonly chapter: ChapterId;
  /** chương 3, 4: số phận con cọp, theo cả lượt và cả bản lưu; undefined = chưa chọn, chưa từng gặp */ fate?: Fate;
  /** chương 4: tên những người từng cứu cọp, chốt lúc bắt đầu lượt */ readonly savers: readonly string[];
  /** chung một màn hình */ readonly couch: boolean;
  readonly n: number; readonly level: 0 | 1 | 2;
  /** đèn rước của tầng, bán kính 0 = tắt; null = tầng không có đèn */ lamp: { x: number; z: number; r: number } | null;
  /** bè của chặng đang chạy (server/raft.ts), null = không ở chặng nào */ raft: RaftState | null;
  /** quả cầu đang lăn (server/ball.ts), null = không có quả nào đang lăn; obj = id món */ ball: { x: number; z: number; vx: number; vz: number; obj: number } | null;
  /** kiệu hoa (server/kieu.ts): chỗ đứng, m/giây đang đi (âm = lùi), mét đã đi trong chặng; null = tầng không có kiệu */ kieu: { x: number; z: number; v: number; dist: number } | null;
  /** (x,z) có nằm trong ánh đèn không; tầng không có đèn thì chỗ nào cũng sáng */ lit(x: number, z: number): boolean;
}
/** Đòn trúng món đồ: nặng hay không, đánh từ đâu tới (thiếu = chỗ người đánh đang đứng), hướng của đòn (chỉ quả cầu đọc). */
export interface Blow { heavy?: boolean; from?: V2; yaw?: number }
/** Bộ phận chạy theo tầng: tạo khi vào tầng, bỏ khi sang tầng. */
export interface Part {
  tick(dt: number): void;
  /** người chơi bấm E lên món đồ; true = đã xử lý */ use?(p: Player, o: ObjDef): boolean;
  /** món chưa cho dùng lúc này: bấm E không ăn, máy người chơi tự nói vì sao */ bars?(o: ObjDef): boolean;
  /** bấm E khi đang khiêng; true = đã cất món theo cách riêng, khỏi đặt xuống */ putDown?(p: Player): boolean;
  /** món ném vừa chạm đất; true = đã lo */ landed?(o: ObjDef, by: Player): boolean;
  /** đạn hoặc đòn của người chơi trúng món đồ (cần gạt, chậu than, thùng nổ, tường nứt) */ struck?(o: ObjDef, by: Player | null, elem?: Elem, blow?: Blow): void;
  /** cả nhóm gục: đặt lại phòng đang đánh về lúc chưa vào */ reset?(r: FloorRoom): void;
  /** cả nhóm gục, gọi cả khi không ở phòng nào, trước khi mọi người đứng dậy ở cõi chung */ wiped?(): void;
  /** một phòng vừa xong */ cleared?(r: FloorRoom): void;
  /** một người vừa hết máu; true = đã lo, đừng cho gục (phải tự đặt lại máu) */ fell?(p: Player): boolean;
  /** input của người đang bị giữ (đã bị khoá đi, khoá đánh) */ held?(p: Player, i: Input, pressed: number): void;
  /** người rời hẳn phòng chơi */ left?(p: Player): void;
  /** người chơi bấm G đánh dấu */ marked?(p: Player, at: V2, foe: number): void;
  /** người vừa nối lại: gửi lại trạng thái chỉ sống trong sự kiện */ resync?(p: Player): void;
}
/** Một trò: director chọn lúc và gọi start, trò tự lo tới hết. */
/** trùm: vào phòng thì `start`, còn lại như mọi Part (`tick`, `reset`…) */
export interface BossPart extends Part { start(r: FloorRoom): void }
export interface Trick extends Part {
  readonly id: TrickId;
  /** đang diễn */ readonly on: boolean;
  /** ra được ở phòng này với nhóm lúc này không */ can(r: FloorRoom): boolean;
  start(r: FloorRoom): void;
}
