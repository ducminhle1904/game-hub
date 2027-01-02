// Hợp đồng dữ liệu và giao thức của Hầm Ngục, dùng chung client, server và bản chơi một mình.
// Quy ước: mét, giây, sàn phẳng y = 0. yaw: hướng mặt = (sin yaw, cos yaw). Góc trong FloorData là độ, chỗ khác là rad.
import type { ChapterId, LookId } from './chapters.ts';
import type { Leap } from './leap.ts';
import type { BaseRoomInfo, BaseRoomListing, BaseRoomPlayer, CommonClientMsg, CommonServerMsg } from '@hub/core/net/protocol.ts';

export interface V2 { x: number; z: number }
export type ClassId = 'warrior' | 'mage' | 'healer' | 'archer' | 'heracles' | 'orpheus' | 'medusa' | 'perseus' | 'odysseus' | 'circe';
/** a = chuột trái, b = chuột phải, q = phím Q, r = phím R (tuyệt chiêu) */
export type Slot = 'a' | 'b' | 'q' | 'r';
export type Elem = 'fire' | 'ice' | 'shock';

// ── Nhập lệnh ──
/** Mọi chiêu đi trong Input (nút + điểm ngắm), không có tin riêng: ít tin nhắn và đúng thứ tự với bước đi. */
export const BTN = { DASH: 1, A: 2, B: 4, Q: 8, R: 16, USE: 32, /** tay cầm điện thoại: giữ để bỏ phiếu cứu, giết cọp, không cần đứng cạnh món */ SAVE: 64, SLAY: 128 } as const;
export interface Input { /** số thứ tự */ q: number; mx: number; mz: number; yaw: number; b: number; /** điểm ngắm trên sàn */ ax: number; az: number }
export interface MoveState {
  x: number; /** luôn 0, để hợp với core */ y: number; z: number; vx: number; vz: number; yaw: number;
  /** nút đang giữ ở bước trước */ held: number;
  /** giây lướt còn lại, giây hồi lướt */ dash: number; dashCd: number;
  stun: number; slow: number;
  /** vận tốc bị hất, tắt dần */ kx: number; kz: number;
  /** giây còn làm gà; đà chạy của gà 0..1 (shared/smoke.ts). Nằm ở đây để máy mình đoán đúng lúc hết. Thiếu = không phải gà */ hen?: number; flap?: number;
}

// ── Tầng ──
/** Một model đặt tĩnh trong cảnh. m = khoá trong kaykit.json, ví dụ 'dun/wall'. */
export interface Placed { m: string; x: number; y?: number; z: number; /** độ */ r: number; s?: number; /** tường: mờ đi khi che nhân vật */ wall?: boolean }
/** Hộp va chạm quay quanh trục đứng. */
export interface Box { x: number; z: number; hx: number; hz: number; /** độ */ r: number; /** thấp: chặn người, không chặn đạn và tầm nhìn */ low?: boolean; /** gắn với ObjDef.id: tắt/bật theo trạng thái món đó */ obj?: number }
export interface Light { x: number; y: number; z: number; color: number; power: number; /** m */ range: number; flicker?: boolean; /** chỉ sáng khi brazier này cháy */ obj?: number }

/** cell: phòng giam đánh một mình · maze: ngã ba tiếng vọng · crypt: hầm nến dưới ngai · twin: bản sao bên cõi âm. Bốn loại này không nối với đường chính. */
export type RoomKind = 'start' | 'fight' | 'puzzle' | 'camp' | 'boss' | 'exit' | 'secret' | 'cell' | 'maze' | 'crypt' | 'twin';
export type PuzzleKind = 'plates' | 'mirrors' | 'seer' | 'veil' | 'realms' | 'sluice' | 'lure' | 'shadow' | 'ford' | 'fork' | 'guide' | 'putt' | 'turntable' | 'burrow';
export interface FloorRoom {
  id: number; kind: RoomKind; name: string;
  /** mép trong của phòng, m */ x0: number; z0: number; x1: number; z1: number;
  /** id cửa khoá lại khi giao tranh hay giải đố bắt đầu, mở khi xong */ doors: number[];
  waves?: Partial<Record<EnemyKind, number>>[];
  /** đợt sau vào khi đợt trước còn dưới ngần này phần quân số, ở [Vừa, Khó]; bỏ trống = 0.25, mức Dễ luôn 0.25 */ early?: [number, number];
  puzzle?: Puzzle;
  /** phòng kind 'boss': trùm của phòng */ boss?: EnemyKind;
  /** chỗ quái hiện ra; thiếu thì server tự chọn chỗ trống */ spots?: V2[];
  /** cõi của phòng: 0 hoặc thiếu = cõi chung. Phòng tách riêng lấy id của phòng đầu trong cụm (cell và maze chung một cõi). */ realm?: number;
  /** phòng ngủ (Điện Ngủ): thay cho `waves`, quái có sẵn, lấy được chìa là qua */ sleep?: Sleepers;
}
/** cụm ngủ (số lượng cho 1 người mức Vừa) và đường tuần của lính canh, đi vòng qua các điểm; one = luôn đúng một con */
export interface Sleepers { groups: { x: number; z: number; kinds: EnemyKind[] }[]; patrols: { points: V2[] }[] }
/** Mép vào và các món của cụm phòng tách riêng; mỗi tầng có thể thiếu cụm nào đó. */
export interface Pockets {
  /** Bịt Mắt: chỗ tới, phòng đánh, mê lộ, cửa giữa hai phòng, chỗ đứng đầu mê lộ, ba cổng */ cell?: { realm: number; room: number; maze: number; at: V2; door: number; mazeAt: V2; gates: number[] };
  /** hầm nến dưới ngai Vua Xương */ crypt?: { realm: number; room: number; at: V2; candles: number[] };
}
export type Puzzle =
  /** đứng hoặc đặt thùng lên mọi phiến cùng lúc */
  | { kind: 'plates'; plates: number[] }
  /** xoay gương để tia từ src tới crystal; plate: phải có người hoặc thùng đè thì tia mới bật (null = luôn bật) */
  | { kind: 'mirrors'; src: number; mirrors: number[]; crystal: number; plate: number | null }
  /** lưới ô: chỉ người đứng ở altar thấy ô an toàn; tới cần gạt ở đầu kia là xong */
  | { kind: 'seer'; altar: number; lever: number; /** góc nhỏ nhất của lưới */ x0: number; z0: number; nx: number; nz: number; /** m */ size: number; /** lối vào ở cạnh z nhỏ nhất (1) hay z lớn nhất (-1) */ dir: 1 | -1 }
  /** vực tối: cầu ô tàng hình, chỉ người đeo khăn thấy; tới cần gạt là xong. Lưới như `seer`, cloth = món khăn */
  | { kind: 'veil'; cloth: number; lever: number; x0: number; z0: number; nx: number; nz: number; size: number; dir: 1 | -1 }
  /** hai cõi: twin = phòng bản sao, lệch (dx,dz) so với phòng này. steps: đè plate thì grate mở, luân phiên hai cõi; ends = cần gạt cuối mỗi cõi; glass = gương đổi cõi cho người đi một mình */
  | { kind: 'realms'; twin: number; dx: number; dz: number; steps: { plate: number; grate: number }[]; ends: [number, number]; glass: [number, number] }
  /** cửa cống: thùng đặt vào rãnh dưới thì nước đưa tới van, van chỉ trái hay phải thì trôi về phiến bên đó (plates xếp theo x tăng); gates = song quanh phiến */
  | { kind: 'sluice'; valve: number; plates: [number, number]; gates: number[] }
  /** mượn chân lính canh: gây tiếng cho Mõ Canh sau song giẫm lần lượt lên các phiến; walk = đường tuần của nó */
  | { kind: 'lure'; plates: number[]; grates: number[]; walk: V2[] }
  /** bóng in cửa: đặt đèn sao cho bóng hai tượng che ổ 1, 2; ổ 3 che bằng bóng người đứng hoặc thùng (hình học ở shared/lantern.ts) */
  | { kind: 'shadow'; statues: [number, number]; locks: [number, number, number] }
  /** Dựng Lối: thân cây nằm đúng khấc đá thành cầu (links: cây nào, khấc nào, hướng nào theo nấc 15 độ), đủ mọi khấc là xong; thorn = bụi gai chắn chỗ đứng đốn cây thứ hai (luật ở shared/fell.ts) */
  | { kind: 'ford'; trees: number[]; links: { tree: number; notch: number; v: number }[]; thorn: number }
  /** Đưa Cầu: đánh quả cầu từ chỗ đặt của nó vào đủ các hố, dội tường mới tới (luật ở shared/ball.ts) */
  | { kind: 'putt'; ball: number; goals: number[] }
  /** Ngã Rẽ Đá: ba mâm đá trên tuyến của chặng `leg`, theo thứ tự kiệu đi qua. at = mét tâm mâm trên tuyến chính; right = các nấc 90 độ nối đúng đường, wrong = nấc dẫn vào đường cụt, tuyến cụt là tuyến `stub` của chặng (luật ở shared/kieu.ts) */
  | { kind: 'turntable'; leg: number; turns: { obj: number; at: number; right: number[]; wrong: number[]; stub: number }[] }
  /** Chui Lỗ: hoá gà ở `censer`, chui `burrow` qua vách, giẫm `plate` thì song `grate` mở cho cả nhóm (server/puzzle-burrow.ts) */
  | { kind: 'burrow'; censer: number; burrow: number; plate: number; grate: number }
  /** chương 3, giữ chỗ: Ngã Ba Hạc. PR của tầng đó khai thêm trường */
  | { kind: 'fork' }
  /** Dắt Hồn Về: hồn bay theo lưới điểm, gõ tre đổi đường cho chúng vào miếu (luật ở shared/guide.ts) */
  | ({ kind: 'guide'; /** món `soul`, hồn thứ hai chỉ có từ hai người */ souls: number[]; shrine: number } & GuideGrid);

/**
 * Lưới nx x nz điểm cách nhau `size` mét, điểm 0 ở (x0, z0), cột chạy về phía sx, hàng về phía sz (tầng lật thì sx, sz đổi dấu).
 * Hướng 0..3 tính trong lưới: cột tăng, hàng tăng, cột giảm, hàng giảm. starts = [điểm, hướng] của từng hồn, home = điểm trước miếu, walls = [điểm a, điểm b, dãy tre chắn giữa].
 */
export interface GuideGrid { x0: number; z0: number; sx: 1 | -1; sz: 1 | -1; nx: number; nz: number; size: number; starts: [number, number][]; home: number; walls: [a: number, b: number, row: BambooRow][] }

export type ObjKind =
  | 'door' | 'plate' | 'crate' | 'oil' | 'barrel' | 'mirror' | 'beam' | 'crystal' | 'altar' | 'lever' | 'brazier'
  | 'chest' | 'camp' | 'stairs' | 'crack' | 'heart'
  | 'gate' | 'coffin' | 'candle' | 'glass' | 'cloth' | 'grate' | 'pylon' | 'valve'
  | 'key' | 'stand' | 'lureplate' | 'lantern' | 'hook' | 'statue' | 'lock'
  | 'tree' | 'notch' | 'thorn' | 'stalk' | 'bamboo' | 'soul' | 'shrine' | 'drum' | 'bone' | 'blade'
  | 'ball' | 'goal' | 'kieu' | 'turn' | 'censer' | 'burrow' | /** tượng quái hoá đá chết để lại, bê và ném được */ 'idol';
/**
 * Món tương tác. `st` là trạng thái, `v` là giá trị phụ:
 * door: st 0 mở, 1 khoá · plate: st 1 đang bị đè · crate, oil, barrel: st 0 nằm đất, 1 đang được khiêng (v = id người), 2 mất
 * mirror: v = 0..7, hướng pháp tuyến = v * 45° · beam: v = hướng bắn 0..7, st 1 đang bật · crystal: st 1 sáng
 * altar: st 1 có người đứng · lever: st 1 đã gạt · brazier: st 1 cháy · chest: st 1 đã mở, v = 1 là rương tim trong hang cọp (st 2 = hang còn bịt) · camp: st 1 đã dùng
 * stairs: st 0 khoá, 1 mở · crack: st 1 đã vỡ · heart: st 2 đã nhặt
 * lantern: st 0 nằm đất (v = 1 đang ở bàn thờ), 1 đang được khiêng (v = id người), 3 treo trên cột (v = id cột) · hook: cột treo đèn, v = 1 là bàn thờ
 * statue: tượng đá · lock: ổ khoá trên sàn, st 1 đang bị bóng che, v = số lần đã gợi ý
 * gate: v = số thứ tự trong CUES của tiếng nó phát, st 0 tối, 1 đang phát, 2 sáng (đồng đội hoặc giờ chót chỉ giúp)
 * coffin: st 0 đóng, 1 vỡ, 2 không có trong cảnh · candle: st 1 cháy, 0 đã dập · grate: song sắt, st 1 đóng, 0 mở
 * key: st 0 đeo ở thắt lưng Tướng Ngủ (v = phần trăm đã trộm), 1 nằm chờ nhặt, 2 đã lấy, 3 tướng đã dậy · stand: giá để chìa
 * lureplate: st 0 tối, 1 đang sáng, 3 sáng có mũi tên chỉ, 2 đã xong; v = phần trăm lính canh đã đứng
 * glass: gương lớn, st 1 có người kẹt (v = id người), 0 trống, 2 không có trong cảnh · cloth: st 0 nằm đất, 1 đang đeo (v = id người), 2 mất
 * pylon: st 0 tối, 1 đã nạp điện, 2 đang phóng · valve: v 0 gạt về phía x nhỏ, 1 về phía x lớn
 * Chương 3: tree: cây đốn được, st 0 đứng (v = số nhát đã ăn), 1 đang đổ, 3 đã nằm (v = hướng đổ theo nấc 15 độ), 2 đã mất, còn gốc cụt với mầm non
 * notch: khấc đá gác thân cây, st 1 đã có thân làm cầu, v = số lần đã gợi ý · thorn: bụi gai, st 2 đã nát
 * stalk: gốc gõ của luỹ tre, st 0 tre còn nằm yên, 1 gõ được, 3 chờ hồi, 4 gợi ý gõ ngay; v = dãy sẽ mọc khi gõ · bamboo: một vách tre, st 1 đã mọc, 0 đã rút; v = dãy (0 ngà, 1 lam)
 * soul: hồn lạc, st 0 đứng chờ, 1 đang bay (v = hướng trong lưới), 3 đã về miếu, 2 không có · shrine: miếu, st 1 đang vẽ đường gợi ý, v = 1 có mâm cúng · drum: trống hội, st 0 im lìm, 1 đánh được, 3 chờ hồi · bone, blade: rút xương tha cọp, kết liễu cọp, st 2 chưa bày, v = phần trăm đã giữ E
 * Chương 4: ball: quả cầu gỗ lim, st 0 trên sân, 1 vừa rơi xuống hố chờ quả mới; x, z là chỗ nó nằm, đang lăn thì xem `ball` của tin `s` · goal: hố, v 0 hố hội, 1 hố cáo; ở câu đố st 1 là đã có cầu vào · kieu: kiệu hoa, st = số chặng đang đi, v = số tuyến · turn: mâm đá xoay, v & 3 = nấc 90 độ, v >> 2 = số lần đã gợi ý, st 1 = kiệu đang ở trên hoặc đã qua, không xoay được; ở ngã rẽ Đèo Gió là cọc chỉ đường, v = tuyến đã chọn · censer: lư hương, st 0 sẵn sàng, 1 sắp phun (v = giờ server lúc phun), 4 đang phun khói (v = giờ tan), 3 đang hồi (v = giờ sẵn sàng lại) · burrow: lỗ chui, chỉ gà chui lọt, v = số lần đã gợi ý
 */
export interface ObjDef { id: number; kind: ObjKind; x: number; z: number; /** độ */ r: number; st: number; v: number; room: number }
export type ObjState = [id: number, st: number, v: number, x: number, z: number];

export interface FloorData {
  n: number; seed: number; /** số người lúc dựng, câu đố và quái tính theo số này */ size: number;
  name: string; /** chương */ ch: ChapterId; /** diện mạo, khoá của LOOKS phía client */ look: LookId;
  /** quái hiện ra ngoài các đợt của phòng, client nạp sẵn model */ extra?: EnemyKind[];
  /** rãnh nước của Giếng Ngập */ tide?: TideDef;
  /** vỏ rừng: client tự dựng đất, cây rìa, bụi, cửa rễ từ đây; `floor` và đồ tường để trống */ wild?: Wild;
  /** luật của ba tầng chương 3: cây đổ, bè, vách tre */ fell?: FellDef; raft?: RaftDef; bamboo?: BambooDef;
  /** luật của ba tầng chương 4: quả cầu, kiệu, khói hoá gà */ ball?: BallDef; kieu?: KieuDef; smoke?: SmokeDef;
  floor: Placed[]; props: Placed[]; solids: Box[]; lights: Light[];
  rooms: FloorRoom[]; objs: ObjDef[]; pockets: Pockets;
  /** chỗ xuất hiện khi vào tầng, 4 điểm */ spawn: V2[];
  bounds: { x0: number; z0: number; x1: number; z1: number };
}

/** Vật có hộp chắn trong phòng rừng. Cao hơn 1,2 m thì che được đạn: chỉ `boulder`. */
export type ClumpKind = 'bush' | 'rock' | 'boulder' | 'log' | 'stump';
export interface Wild {
  /** ô đất đi được: tâm và nửa cạnh, m */ cells: { x: number; z: number; h: number }[];
  clumps: { kind: ClumpKind; x: number; z: number; /** nửa bề dài, nửa bề dày */ hx: number; hz: number; /** độ */ r: number }[];
  /** hai gốc cây ở hai bên mỗi lối thông */ posts: V2[];
  /** cổng rừng: lối ra khỏi phòng đầu */ gates: { x: number; z: number; r: number }[];
  /** cảnh lớn của riêng một phòng: lán thợ săn, hang cọp; mặt trước quay về +z khi r = 0 */ sets: { kind: 'hut' | 'den'; x: number; z: number; r: number }[];
}

/** Rãnh nước là hình chữ nhật thẳng trục. sunk: chỉ ngập khi bệ giữa đã chìm (đoạn 2 của Cụ Rùa). */
export interface Groove { x0: number; z0: number; x1: number; z1: number; room: number; sunk?: boolean }
export interface TideDef { grooves: Groove[] }
export type TideStep = 'dry' | 'warn' | 'flood';
/** Nước của một phòng; until = giờ server hết bước này, 0 = cạn hẳn. */
export interface TideState { st: TideStep; until: number; sunk?: boolean }

/** rooms: phòng có cây đốn được · soft: cây của câu đố, thân nằm không chắn chân · hide: cây chắn lối vào phòng giấu, đổ là nát · brook: mặt suối của câu đố · dummy: chỗ con lính đứng yên ở phòng đầu, đúng tầm cây đổ */
export interface FellDef { rooms: number[]; soft: number[]; hide: number[]; brook: Brook[]; dummy?: V2 }
export interface Brook { x0: number; z0: number; x1: number; z1: number }
/** Giữ chỗ: PR của từng tầng khai thêm trường vào kiểu của mình. rooms = id phòng có luật đó. */
/** dir: bè trôi về phía z lớn (1) hay z nhỏ (-1); slow: chặng êm, đá thưa */
export interface RaftDef { rooms: number[]; dir: 1 | -1; slow: number }
/** Bè của chặng đang chạy. dist, off: xem shared/raft.ts; end = dist lúc cập bến, 0 = chưa biết */
export interface RaftState { dist: number; off: number; end: number }
/** dãy tre: 0 ngà, 1 lam */
export type BambooRow = 0 | 1;
/** Vách tre: món `obj` nằm giữa vách, dài `len` m dọc trục x (r = 0) hay z (r = 90), vùng khép dày `w` m. */
export interface BambooWall { obj: number; room: number; row: BambooRow; x: number; z: number; r: number; len: number; w: number }
/** Phòng có luật tre: dãy mọc lúc đầu, giây hồi sau mỗi cú gõ. asleep: cả hai dãy nằm yên tới khi có bộ phận gọi `arm` (phòng trùm). */
export interface BambooRoom { room: number; first: BambooRow; cd: number; asleep?: true }
export interface BambooDef {
  rooms: BambooRoom[]; walls: BambooWall[];
  /** lính đứng yên trên luống tre ở Cổng Làng */ dummy?: V2 & { room: number };
  /** mái đình cạnh sân, chỉ để nhìn; r = hướng ra ngoài sân, độ */ hall?: V2 & { r: number };
  /** chỗ đặt của trận Mộc Tinh: bốn gốc cây đốn được, trống hội, mép bìa rừng sau lưng trùm */ treant?: { trees: number[]; drum: number; /** dải đất sát gốc, sụt xuống nước ở đoạn cuối: món vô hình kiểu `bamboo`, st 1 = đã sụt, chắn chân */ brink: number; edge: V2[] };
}
/** Món trang trí của hội đêm, tên node trong `fair.glb` và `pass.glb`; hộp chắn nằm riêng ở `solids`. */
export type FairProp = 'stall_toy' | 'stall_food' | 'stall_lamp' | 'lanterns' | 'flagpole' | 'pennant' | 'fair_gate' | 'mask_rack' | 'hide_rack' | 'drum_big' | 'post' | 'kieu' | 'tea_stall' | 'torii' | 'torii_small' | 'toro' | 'fox_statue';
/** rooms: phòng có quả cầu (mỗi phòng một quả) · row: hàng lính đứng yên ở Cổng Hội, gate: cửa chỉ mở khi cầu vào hố hội · decor: đồ của hội · scene: cảnh cuối tầng: phòng, chỗ kiệu, chỗ cọp bước ra, đường nó đi · white: chỗ người áo trắng đứng hát ở rìa từng phòng */
export interface BallDef { rooms: number[]; row: V2[]; gate: number; decor: { m: FairProp; x: number; z: number; /** độ */ r: number; y?: number }[]; white: (V2 & { room: number })[]; /** path trống = tầng không có cảnh này */ scene: { room: number; kieu: V2 & { r: number }; path: V2[] } }
/** Một chặng đường kiệu: phòng nó chạy qua (-1 = lối nối, kiệu tự lướt) · routes: các tuyến, chung đoạn đầu; tuyến 0 là tuyến chính · marks: mét của các mốc, kiệu không lùi quá mốc đã qua · waves: với mỗi tuyến, mét thả từng đợt quái */
export interface KieuLeg { room: number; routes: V2[][]; marks: number[]; waves?: number[][] }
/** Món trang trí của đèo, tên node trong `pass.glb`; đứng ngoài mép phòng nên không có hộp chắn. Kiệu, mâm xoay, cọc chỉ đường, miệng hang do stage-kieu.ts vẽ. */
export type PassProp = 'cliff_a' | 'cliff_b' | 'ledge' | 'tea_stall' | 'wayside' | 'torii' | 'torii_small' | 'toro' | 'fox_statue' | 'maple' | 'shimenawa';
/** Cửa đá ở Cửa Hang: kiệu đứng chờ ở mét `at` của chặng `leg`, giữ đủ giây thì cửa mở; phần trăm đã mở nằm ở `v` của món `stairs` */
export interface KieuGate { leg: number; at: number; stairs: number }
/** rooms: phòng có luật kiệu · kieu: món kiệu, `st` là số chặng, `v` là số tuyến · start: chặng dạy luật ở phòng đầu: cửa mở khi kiệu tới, lính đứng cạnh đường ở `dummy` · fork: ngã rẽ: mâm chỉ đường `turn`, mét chốt tuyến, rương chỉ hiện khi kiệu đi đường vòng qua mét `chestAt` */
export interface KieuDef { rooms: number[]; kieu: number; legs: KieuLeg[]; start: { gate: number; dummy: V2 }; fork: { leg: number; turn: number; at: number; chest: number; chestAt: number }; gate: KieuGate; decor: { m: PassProp; x: number; z: number; /** độ */ r: number; y?: number; s?: number }[] }
/** Đồ của hang cáo, tên node trong `den.glb`; hộp chắn nằm riêng ở `solids`. */
export type DenProp = 'feast' | 'candle' | 'couplet' | 'lamp_hy' | 'stalac_a' | 'stalac_b' | 'crystal_a' | 'crystal_b' | 'plinth' | 'throne'
  | 'shoji' | 'byobu' | 'tatami' | 'higanbana' | 'kitsunebi' | /** ở pass.glb */ 'torii' | 'torii_small' | 'toro' | 'fox_statue' | 'shimenawa' | 'maple';
/** rooms: phòng có lư hương · row: lính đứng yên quanh lư ở Cửa Hang, gate: cửa mở khi chúng thành gà hay chết · decor: đồ của hang, t = nghiêng quanh trục x, độ
 * hall: chỗ đặt cho trận Hồ Tinh: chỗ thả quả cầu, đường kiệu đi từ cửa tới bệ, các chỗ cao ở rìa cho nó đậu (y = độ cao chân) */
export interface SmokeDef { rooms: number[]; row: V2[]; gate: number; decor: { m: DenProp; x: number; z: number; /** độ */ r: number; y?: number; s?: number }[]; hall: { room: number; ball: V2; route: V2[]; perches: (V2 & { y: number })[] } }
/** số phận con cọp ở cuối tầng 1 chương 3: được rút xương tha, hay bị kết liễu */
export type Fate = 'saved' | 'slain';
export const isFate = (v: unknown): v is Fate => v === 'saved' || v === 'slain';

// ── Quái ──
export const ENEMY_KINDS = ['minion', 'shooter', 'guard', 'caster', 'skull', 'brute', 'king', 'pile', 'mimic', 'lurker', 'eel', 'hooker', 'turtle', 'watch', 'lull', 'general', 'shade', 'moth', 'blower', 'longarm', 'keeper', 'boar', 'tranh', 'tiger', 'frog', 'poler', 'drummer', 'root', 'treant',
  'wrestler', 'masker', 'snatcher', 'roller', 'vixen', 'singer', 'fox'] as const;
/** lính xương, xương nỏ, xương khiên, xương phép, đầu lâu nổ, xương đồ tể (tinh nhuệ), Vua Xương, đống xương của vua, xương đội lốt, bóng ẩn (chỉ người đeo khăn thấy), Cá Xương, Thợ Kéo Chài, Cụ Rùa Đội Bia, Mõ Canh, Bà Ru, Tướng Ngủ, bóng đứng ở cổng (không đánh), thiêu thân xương, kẻ thổi đèn, bóng dài, Kẻ Dắt Hồn, Lợn Lòi, Ma Trành, Ông Ba Mươi, Ếch Ương, Kẻ Chống Sào, Kẻ Gõ Tre, rễ của Mộc Tinh, Mộc Tinh; chương 4: Đô Vật, Kẻ Đeo Mặt Nạ, Kẻ Cướp Dâu, Kẻ Lăn Đá, Cáo Con, Bóng Áo Trắng, Hồ Tinh */
export type EnemyKind = (typeof ENEMY_KINDS)[number];
/** Bit trạng thái của quái trong snapshot. IMMUNE: khiên bóng tối, đánh không mất máu. */
export const EF = { WET: 1, OILED: 2, BURN: 4, FROZEN: 8, MARKED: 16, STUN: 32, IMMUNE: 64, CHILL: 128, GROGGY: 256, SPAWN: 512, BLOCK: 1024,
  /** Điện Ngủ: đang ngủ, cựa mình, lính canh đang gõ mõ, đang thấy người, còn đi canh (vẽ vùng nhìn) */ SLEEP: 2048, STIR: 4096, ALARM: 8192, SEEING: 16384, CONE: 32768,
  /** Cá Xương mắc cạn */ STRANDED: 65536,
  /** Kẻ Dắt Hồn thật đang in bóng (đèn đủ gần lúc hắn chia bóng), đang hở lưng hay đang cúi */ SHADOW: 131072, OPEN: 262144,
  /** chương 3: dính tre hoặc bị cây đè, rễ đang chạy ngầm hoặc là hồn cọp, tim Mộc Tinh đang hở, cọp đã quỵ chờ nhóm chọn */ PINNED: 524288, UNDER: 1048576, HEART: 2097152, FELLED: 4194304,
  /** bị Heracles nhấc trên đầu · hoá đá (kèm FROZEN) · đang ngủ vì khúc ru · dính nọc */ HELD: 8388608, STONE: 16777216, LULL: 33554432, VENOM: 67108864,
  /** đã hoá lợn · bị bẫy dây trói · bị dụ */ PIG: 134217728, SNARE: 268435456, LURED: 536870912,
  /** đang là gà; với Hồ Tinh là đang co nhỏ. Bit cuối cùng còn dùng được (số 32 bit có dấu): trạng thái khác đi bằng sự kiện */ HEN: 1073741824 } as const;
export const ACT = { IDLE: 0, MOVE: 1, WINDUP: 2, STRIKE: 3, CAST: 4 } as const;
/** kind = chỉ số trong ENEMY_KINDS, hp = phần nghìn, stagger = phần trăm thanh choáng */
export type SnapEnemy = [id: number, kind: number, x: number, z: number, yaw: number, hp: number, st: number, act: number, stagger: number];

/** thú của Circe: kind 0 sói, 1 sư tử; bite = vừa cắn */
export type SnapPet = [id: number, kind: 0 | 1, x: number, z: number, yaw: number, bite: 0 | 1];

/** Bit trạng thái của người chơi trong snapshot. */
export const PF = { BLOCK: 1, DOWN: 2, GHOST: 4, STUN: 8, REVIVING: 16, AWAY: 32, SEER: 64, SLOW: 128,
  /** không đi, không đánh, không bị đánh: đang bị dắt, trong quan tài, sau gương (Mind.hold nói rõ) */ STUCK: 256,
  /** mất tầm nhìn, mất tiếng nói, mất tiếng báo đòn */ BLIND: 512, MUTE: 1024, DEAF: 2048,
  /** đang đeo khăn */ VEIL: 4096, /** Mắt Đêm */ EYE: 8192,
  /** đây là xương đội lốt người này: client bỏ bóng, không báo cho người chơi */ FAKE: 16384, /** đang thấy ảo giác */ DREAM: 32768, /** khiên đã nạp đầy: cú Húc kế tiếp choáng lâu hơn */ CHARGED: 65536,
  /** khoác da sư tử · đang đàn giữ nhịp · đang hé mắt · bóng đi theo Orpheus */ LION: 131072, BEAT: 262144, GAZE: 524288, SHADE: 1048576,
  /** đội Mũ Hades · giơ khiên gương · đang bay để bổ xuống */ HIDDEN: 2097152, MIRROR: 4194304, SKY: 8388608, /** đang là gà */ HEN: 16777216, /** đang Gánh Trời */ DOME: 33554432 } as const;
export interface SnapPlayer {
  id: number; cls: ClassId; x: number; y: number; z: number; yaw: number;
  hp: number; mhp: number; /** giáp phép tạm thời */ sh: number; st: number;
  /** nguyên tố đang cầm của pháp sư */ el?: Elem;
  /** dây sáng của trị liệu nối tới: id người (dương) hoặc -id món đồ */ tie?: number;
  /** món đang khiêng */ carry?: ObjKind;
  /** gục: giây còn lại trước khi thành hồn ma; đang được cứu: up = 0..1 */ down?: number; up?: number;
  /** cõi đang đứng, thiếu = cõi chung */ re?: number;
  /** đang bị giữ ở đâu, thiếu = không */ ho?: 'led' | 'coffin' | 'glass';
}
/**
 * Trạng thái riêng của mình, gửi khi đổi và khi nối lại. Người khác chỉ biết qua các bit PF.
 */
export interface Mind {
  /** bị giữ ở đâu; led = đang bị dắt đi trong bóng tối */ hold: '' | 'led' | 'coffin' | 'glass';
  /** món đang nhốt mình (quan tài, gương), -1 = không */ obj: number;
  /** tầm nhìn còn lại, m; 0 = bình thường */ sight: number;
  /** giờ server mà trò hiện tại hết, 0 = không hẹn giờ */ until: number;
  /** đang ở bước nào của mê lộ: số cổng còn phải qua, 0 = không ở mê lộ */ left: number;
}
/** Phần chỉ mình nhận. cd = giờ server mà chiêu dùng lại được. */
export interface SelfState { m: MoveState; cd: Record<Slot, number>; /** sức khiên 0..100 */ guard: number; boons: string[] }

// ── Hình vùng đánh: server tính trúng và client vẽ báo trước bằng cùng dữ liệu ──
export type Shape = { k: 'circle'; r: number } | { k: 'cone'; r: number; /** rad, cả góc */ a: number } | { k: 'line'; l: number; w: number } | { k: 'ring'; r0: number; r1: number };
/** danger: tránh ra · stack: chụm vào chia sát thương · spread: tản ra · ally: của phe mình */
export type TeleKind = 'danger' | 'stack' | 'spread' | 'ally';
export type ZoneKind = 'oil' | 'fire' | 'spring' | 'rain' | 'frost' | 'snare' | 'horse' | 'wine' | 'apple';
export type ReactKind = 'conduct' | 'freeze' | 'shatter' | 'blaze' | 'crit' | 'rupture' | 'resonate' | 'wire' | 'slam';

export type GameEvent =
  /** dùng chiêu; n = nhịp chém 0..2 hoặc 0; q = Input.q để máy mình khỏi diễn lại; el = nguyên tố */
  | { k: 'skill'; id: number; s: Slot; n: number; q: number; x: number; z: number; ax: number; az: number; el?: Elem }
  | { k: 'dash'; id: number; q: number }
  /** đạn bay thẳng từ (x,z) theo yaw; by > 0 người chơi, < 0 quái; heavy = nặng */
  | { k: 'proj'; pid: number; by: number; q: number; look: 'arrow' | 'light' | 'note' | 'charm' | 'fire' | 'ice' | 'shock' | 'bolt' | 'bone'; x: number; z: number; yaw: number; speed: number; range: number }
  | { k: 'projEnd'; pid: number; x: number; z: number; hit: boolean }
  /** vùng báo trước, đánh xuống ở t1; follow = id người bị bám theo */
  | { k: 'tele'; tid: number; kind: TeleKind; shape: Shape; x: number; z: number; yaw: number; t0: number; t1: number; follow?: number; el?: Elem }
  | { k: 'teleEnd'; tid: number; /** false = bị huỷ (quái chết, bị ngắt) */ hit: boolean }
  | { k: 'zone'; zid: number; kind: ZoneKind; x: number; z: number; r: number; until: number; /** hướng nón của ngựa gỗ */ yaw?: number }
  | { k: 'zoneEnd'; zid: number }
  /** quái mất máu; by = id người đánh hoặc 0; crit chữ to; kill = chết */
  | { k: 'hit'; id: number; dmg: number; by: number; x: number; z: number; crit?: boolean; heavy?: boolean; blocked?: boolean; kill?: boolean; el?: Elem }
  | { k: 'react'; id: number; kind: ReactKind; x: number; z: number; /** hai người cùng làm ra */ duo: boolean; by: number; /** cú giật của Trụ Sấm: chỉ con đầu có vòng, nhãn, tiếng */ pylon?: 'first' | 'next'; /** chỗ đứng những con bị lan */ to?: V2[] }
  /** (x,z) chỗ người bị đánh đứng; (fx,fz) chỗ đòn bay tới, không có = không rõ hướng */
  | { k: 'hurt'; id: number; dmg: number; x: number; z: number; fx?: number; fz?: number; blocked?: boolean }
  | { k: 'heal'; id: number; n: number; by: number }
  | { k: 'down'; id: number } | { k: 'ghost'; id: number } | { k: 'up'; id: number; by: number }
  | { k: 'spawn'; id: number; kind: EnemyKind; x: number; z: number; yaw: number }
  /** quái ra đòn; n = số thứ tự đòn của loài đó, dur = giây gồng */
  | { k: 'eatk'; id: number; n: number; dur: number }
  /** quái nhảy bổ; `tid` là vòng báo của cú này, bị huỷ thì quái rơi xuống ngay */
  | ({ k: 'leap'; id: number; tid: number; /** bị hất tung: bay lên rồi rơi đúng chỗ cũ */ toss?: true } & Leap)
  /** đạn `pid` bay qua vùng của phe người chơi và mang theo nó */ | { k: 'infuse'; pid: number; what: 'fire' | 'water' | 'oil' }
  /** khe nứt của Heracles `id`: từ (x,z) theo yaw, dài l rộng w, mũi chạy speed m/giây */ | { k: 'quake'; id: number; x: number; z: number; yaw: number; l: number; w: number; speed: number }
  /** vòm Gánh Trời, đi theo người gánh ((x,z) là chỗ lúc phát tin); until <= giờ hiện tại = bị huỷ */ | { k: 'dome'; id: number; x: number; z: number; r: number; until: number }
  | { k: 'skyfall'; id: number; x: number; z: number; r: number }
  /** Ổ Rắn: sau `dur` giây rắn trồi ở chỗ từng con trong `at` */ | { k: 'asps'; id: number; x: number; z: number; at: { id: number; x: number; z: number }[]; dur: number }
  /** nhịp đàn của Orpheus, n = 0..3; nhịp 3 toả sóng */ | { k: 'beat'; id: number; n: number; x: number; z: number }
  | { k: 'river'; id: number; x: number; z: number; yaw: number; l: number; w: number; until: number }
  /** đoàn hồn đi từ t0 tới until, bám đường Orpheus `id` vừa đi (shared/trail.ts) */ | { k: 'train'; id: number; t0: number; until: number }
  /** các con vừa bị trói vào sợi `knot` tới `until`; `rope`: dây thừng của bẫy, không thì nước sông */ | { k: 'bound'; knot: number; ids: number[]; until: number; rope?: true }
  | { k: 'stagger'; id: number; dur: number }
  /** xương phép dựng lại xác, boss chuyển đoạn: phase 1..3, 'split' rã xương, 'join' ghép lại */
  | { k: 'boss'; id: number; what: 'intro' | 'phase' | 'split' | 'join' | 'dead'; n: number }
  /** chiêu của Kẻ Dắt Hồn: con `id` ở (x,z) diễn trong `dur` giây; 'hand' thì (x,z) là chỗ tay trồi */
  | { k: 'keeper'; what: 'ring' | 'hand' | 'split' | 'burst' | 'found' | 'grab' | 'turn' | 'bend' | 'got' | 'call'; id: number; x: number; z: number; dur: number }
  /** món ném đi bay cung từ from tới to trong dur giây */
  | { k: 'throw'; obj: number; id: number; fx: number; fz: number; x: number; z: number; dur: number }
  /** có `yaw`, `a`: nổ thành nón (ngựa gỗ) */ | { k: 'boom'; x: number; z: number; r: number; yaw?: number; a?: number }
  /** hào của Achilles */ | { k: 'trench'; x: number; z: number; yaw: number; l: number; w: number; dur: number }
  /** tên đuổi dấu của Atalanta vừa cắm ở những chỗ này */ | { k: 'chase'; at: V2[] }
  /** sư tử của Circe lấy đà vồ từ (x, z) tới (tx, tz), trúng sau `dur` giây */ | { k: 'pounce'; x: number; z: number; tx: number; tz: number; dur: number }
  /** thùng gỗ `obj` hoá lợn (on) hay thành thùng lại */
  | { k: 'hexbox'; obj: number; on: boolean }
  /** món mới sinh ra; món có sẵn đổi trạng thái thì server chỉ gửi ObjState, client tự phát sự kiện này */
  | { k: 'obj'; o: ObjDef }
  | { k: 'use'; id: number; obj: number }
  /** ô sai của câu đố nhìn hộ: chông bật lên */
  | { k: 'spike'; i: number }
  | { k: 'room'; id: number; what: 'enter' | 'wave' | 'clear' | 'solved' | 'hint'; n: number }
  | { k: 'wipe'; /** lửa hồn còn lại */ souls: number }
  | { k: 'mark'; id: number; x: number; z: number; /** id quái được chỉ, 0 = chỉ chỗ */ e: number }
  | { k: 'emote'; id: number; n: number }
  // ── Kẻ Dắt Hồn và các trò tách người (shared/tricks.ts) ──
  /** Kẻ Dắt Hồn hiện ở (x,z), rung chuông, tay xương trồi dưới chân người `id`, tới t1 thì kéo đi; how = trò sắp xảy ra */
  | { k: 'bell'; id: number; x: number; z: number; t1: number; how: 'cell' | 'coffin' | 'crypt' }
  /** người `id` biến mất ở (x,z), hiện lại ở (x,z) */
  | { k: 'taken'; id: number; x: number; z: number }
  | { k: 'back'; id: number; x: number; z: number; /** thoát được, hết giờ được thả, được cứu khỏi quan tài hoặc gương */ how: 'free' | 'late' | 'saved' }
  /** tiếng dẫn đường số n trong CUES. led = đang bị dắt (phải nhớ), gate = cổng `obj` phát */
  | { k: 'cue'; n: number; x: number; z: number; led: boolean; obj: number }
  /** bước qua cổng: đúng hay sai, còn mấy cổng */
  | { k: 'gate'; id: number; ok: boolean; left: number }
  /** đồng đội `by` chỉ cổng cho người trong mê lộ */
  | { k: 'guide'; by: number; id: number; obj: number }
  /** người trong quan tài gõ nắp */
  | { k: 'knock'; obj: number; id: number }
  /** quan tài vỡ; full = có người */
  | { k: 'crackOpen'; obj: number; full: boolean }
  /** nến tim tắt, còn mấy cây */
  | { k: 'snuff'; obj: number; left: number }
  /** xương đội lốt `pid` lộ mặt thành quái `id` */
  | { k: 'unmask'; id: number; pid: number; x: number; z: number; /** ai phát hiện, 0 = tự lộ sau đòn lén */ by: number }
  /** ảo giác tan (chỉ người đang thấy nhận) */
  | { k: 'puff'; id: number; x: number; z: number }
  /** bắt đầu, kết thúc một trò trong phòng: để hiện thẻ giải thích */
  | { k: 'trick'; what: TrickId; on: boolean; /** người bị nhắm, 0 = cả nhóm */ id: number }
  /** hai người chạm nhau đổi giác quan đã mất */
  | { k: 'swap'; a: number; b: number }
  /** đeo hoặc cởi khăn */
  | { k: 'cloth'; id: number; on: boolean }
  /** đổi cõi */
  | { k: 'cross'; id: number; realm: number; x: number; z: number }
  /** cuối tầng: lộ ra ai đã nhận lời thì thầm và phép gì */
  | { k: 'whisper'; id: number; boon: string }
  /** nước của phòng đổi bước */
  | ({ k: 'tide'; room: number } & TideState)
  /** Trụ Sấm (obj) được kích: dur giây nữa sét đánh các quái `ids` */
  | { k: 'zap'; obj: number; ids: number[]; dur: number }
  /** thùng trôi theo nước qua các điểm trong dur giây */
  | { k: 'drift'; obj: number; path: V2[]; dur: number }
  // ── Điện Ngủ ──
  /** tiếng ồn ở (x,z) vang tới đúng r mét */
  | { k: 'noise'; x: number; z: number; r: number }
  /** quái ngủ nghe một tiếng, hoặc bắt đầu dậy */
  | { k: 'stir'; id: number; x: number; z: number } | { k: 'wake'; id: number; x: number; z: number }
  /** lính canh gõ mõ: dur giây nữa mọi con trong r mét dậy; dur 0 = đã gọi xong hoặc bị ngắt, ok = gọi được */
  | { k: 'alarm'; id: number; x: number; z: number; r: number; dur: number; ok?: boolean }
  /** Tướng Ngủ gọi lính */
  | { k: 'rage' }
  // ── Chương 3, giữ chỗ: PR dùng tin nào thì chốt trường của tin đó ──
  /** cây `obj` nghiêng từ t0, chạm đất lúc t1 (giờ server), về hướng v (nấc 15 độ); broken = chạm đất là nát, không nằm lại */
  | { k: 'fell'; obj: number; v: number; t0: number; t1: number; broken?: boolean }
  /** phòng `room`: dãy tre `row` mọc lên sau dur giây, dãy kia rút cùng nhịp; cd giây nữa mới gõ lại được. id = người gõ, số âm = quái, 0 = không ai */
  | { k: 'bamboo'; room: number; row: BambooRow; dur: number; cd: number; id: number }
  /** bè của phòng rời bến, vướng bãi bồi, bến đã hiện, cập bến; vớt được hàng; vào đúng hay sai cửa sông (n = ngã 0..2) */
  | { k: 'raft'; room: number; what: 'go' | 'stuck' | 'dock' | 'end' | 'catch' | 'pass' | 'whirl' | 'chest'; n: number }
  /** vệt đá đã chốt: dur giây nữa quét vùng rộng RAFT.rock.w dọc bè, tâm ở x; z là mũi bè */
  | { k: 'rock'; x: number; z: number; dur: number }
  /** chiêu và cảnh kết của cọp (con `id`), chỉ tay của Ma Trành; (x,z) là nơi nó nhắm tới hoặc đang đứng. */
  | { k: 'tiger'; what: TigerAct; id: number; x: number; z: number; dur: number; /** người bị chỉ, người rút xương, người ra nhát kết liễu */ pid?: number; /** chỉ có khi gửi lại cho người vừa vào lại: giờ server lúc bắt đầu */ t?: number }
  /** chiêu và cảnh của Mộc Tinh, bắt đầu lúc t (giờ server), kéo dài dur giây; (x,z) = chỗ rễ trồi, đầu dải quất, chỗ quả gỗ; n = số phụ của từng việc */
  | { k: 'treant'; what: TreantAct; id: number; x: number; z: number; t: number; dur: number; n: number }
  // ── Chương 4 ──
  /** quả cầu `obj` vừa bị đẩy, dội hay thả lại ở (x,z) với vận tốc (vx,vz); id = người đẩy, số âm = quái, 0 = không ai; hot = Đô Vật đánh, làm đau người */
  | { k: 'ball'; obj: number; id: number; x: number; z: number; vx: number; vz: number; hot?: true }
  /** quả cầu `obj` rơi vào hố `hole` (v của hố: 0 hố hội, 1 hố cáo) */
  | { k: 'goal'; obj: number; hole: number; v: 0 | 1 }
  /** kiệu `obj`: đi, dừng vì bị bám (n con), đứng chờ vì không ai bên cạnh, lùi, qua mốc thứ n, rẽ sang tuyến n, tới nơi; roar: cọp gầm trong rèm */
  | { k: 'kieu'; what: 'go' | 'stop' | 'wait' | 'back' | 'mark' | 'turn' | 'end' | 'roar'; obj: number; n: number }
  /** Kẻ Lăn Đá `obj` vừa đẩy tảng đá: lăn từ (x,z) theo `yaw`, dài `len` m, từ giờ `t`; chỗ của nó lúc nào cũng tính ra được (rockAt ở shared/kieu.ts) */
  | { k: 'kieu'; what: 'rock'; obj: number; x: number; z: number; yaw: number; len: number; t: number }
  /** hoá gà tới giờ `until` (giờ server), 0 = trở lại như cũ; id = người, số âm = quái */
  | { k: 'hen'; id: number; until: number }
  /** chiêu và cảnh của Hồ Tinh, bắt đầu lúc t (giờ server), kéo dài dur giây; (x,z) là nơi nó nhắm tới, n = số phụ của từng việc */
  | { k: 'fox'; what: FoxAct; id: number; x: number; z: number; t: number; dur: number; n: number }
  /** hồn lạc `obj` quay đầu vì người `id` đứng chắn, 0 = đã về tới miếu */
  | { k: 'soul'; obj: number; id: number }
  /** cuộc chọn số phận con cọp: gửi mỗi khi có phiếu đổi và khi nối lại; có `fate` là đã chốt */
  | { k: 'fate'; fate?: Fate; votes: [id: number, fate: Fate][]; /** giờ server tự chốt */ ends: number };
/** stalk: chạy rình tới (x,z) · growl: gầm gừ trước khi vồ · call: gọi Ma Trành · point, mute: Ma Trành chỉ tay, bị ngắt · lure: chỉ xong · crash: vồ trúng cây ở (x,z), choáng · pant: thở dốc · fell: quỵ · free: rút xương · bow: đứng dậy cúi đầu · dig: cào mở hang · leave: đi vào sương · slay: nhát kết liễu · die: nằm xuống */
export type TigerAct = 'stalk' | 'growl' | 'call' | 'point' | 'mute' | 'lure' | 'crash' | 'pant' | 'fell' | 'free' | 'bow' | 'dig' | 'leave' | 'slay' | 'die';
/** rise: rễ trồi ở (x,z), n = 1 là chỗ thêm · lash: quất tới (x,z) · sweep: quét gốc · shake: quả gỗ bên n (-1, 1) rung · roll: nó rơi xuống rồi lăn, dur = giây báo · bounce: dội tre, n = quãng tới vách (m) · burst: lăn hết lối rồi vỡ
 * wave: con nước đang dồn tới, dur = còn bao lâu thì xô bãi vào gốc · rake: cọc trượt, rễ quét dải trước mũi bãi
 * open: tim hở, n = nhờ gì (1 cây, 2 quả gỗ, 3 cọc, 4 cọp) · shut: khép lại · gaze: nhìn trống
 * debt: món nợ của con cọp, n = 1 nó tới, 2 xé xong quay đầu đi; -1 hồn nó hiện ra, -2 tan */
export type TreantAct = 'rise' | 'lash' | 'sweep' | 'shake' | 'roll' | 'bounce' | 'burst' | 'wave' | 'rake' | 'open' | 'shut' | 'gaze' | 'debt';
/** sing: người áo trắng hát ở (x,z), id = số thứ tự chỗ đứng, n = phòng · hush: tan vào khói · scene: cảnh cuối tầng 1 ở phòng id, n = 1 đã cứu cọp, 2 đã giết, 0 chưa từng gặp (shared/fair-scene.ts) · song: Bóng Áo Trắng (con `id`) hát vào người n trong dur giây; dur = 0 là thôi: n > 0 bị ngắt, n < 0 đã hát trọn vào người -n */
/** Trận Hồ Tinh (server/fox.ts), id = trùm. toss: quả tú cầu bay từ nó tới (x,z) · open: hở, n = nhờ gì (BY ở server/fox.ts) · shut: khép lại · phase: đang ở đoạn n, chỉ gửi cho người vào lại · ring: gầm vành khăn khi khoác da · hide: tấm da cháy rụng, nằm lại ở (x,z)
 * debt: bước n của cảnh con cọp (DEBT ở shared/fox.ts) · flee: đã thua, chạy trốn · kieu: kiệu đoạn 2 đổi trạng thái (LITTER ở shared/fox.ts) · hush: bóng giả hiện hay tan ở (x,z) */
export type FoxAct = 'sing' | 'hush' | 'scene' | 'song' | 'toss' | 'open' | 'shut' | 'phase' | 'ring' | 'hide' | 'debt' | 'flee' | 'kieu';
/** blind: Bịt Mắt · crypt: Vua Xương bịt mắt · mimic: kẻ giả dạng · coffin: quan tài sống · illusion: ảo giác riêng · senses: mù, câm, điếc. Khăn và hai cõi là câu đố, thì thầm ở vòng chọn phép. */
export type TrickId = 'blind' | 'crypt' | 'mimic' | 'coffin' | 'illusion' | 'senses';

// ── Phòng chơi ──
export type Phase = 'lobby' | 'floor' | 'draft' | 'over';
export interface RoomSettings { /** 0 dễ, 1 vừa, 2 khó */ level: 0 | 1 | 2; chapter: ChapterId }
export interface RunPlayer extends BaseRoomPlayer { cls: ClassId; boons: string[] }
export interface RoomInfo extends BaseRoomInfo { players: RunPlayer[]; settings: RoomSettings; phase: Phase; floor: number; souls: number; chapter: ChapterId }
export interface RoomListing extends BaseRoomListing { floor: number; phase: Phase; chapter: ChapterId }
export interface RunStats { id: number; name: string; cls: ClassId; dmg: number; heal: number; taken: number; kills: number; downs: number; revives: number; combos: number }

export type ClientMsg =
  | CommonClientMsg<RoomSettings>
  | { t: 'in'; i: Input[] }
  /** chọn class, chỉ ở sảnh; gửi cả lúc vừa vào phòng. fate = lần gần nhất người này gặp cọp (hồ sơ trên máy họ), chương 4 đọc */ | { t: 'cls'; c: ClassId; fate?: Fate }
  /** chọn phép ở vòng draft; i = 3 nhận lời thì thầm */ | { t: 'pick'; i: number }
  /** đánh dấu chỗ hay quái cho đồng đội */ | { t: 'mark'; x: number; z: number; e: number }
  | { t: 'emote'; n: number }
  /** hết lượt, về sảnh */ | { t: 'again' }
  /** chủ phòng: thắng rồi, đi tiếp chương sau */ | { t: 'next' };

export type ServerMsg =
  | CommonServerMsg<RoomInfo, RoomListing>
  /** vào tầng (hoặc nối lại giữa tầng): client tự buildFloor(n, seed, size, ch) rồi đặt trạng thái objs */
  | { t: 'floor'; ch: ChapterId; n: number; seed: number; size: number; objs: ObjState[]; /** đồ sinh thêm ngoài FloorData.objs */ extra: ObjDef[]; /** phòng đã xong */ done: number[]; /** phòng đang diễn, cho người vào lại giữa chừng */ active?: number; zones: Extract<GameEvent, { k: 'zone' }>[]; /** số phận con cọp đã chốt ở lượt này */ fate?: Fate; /** chương 4: tên những người từng cứu cọp */ savers?: string[]; now: number }
  | { t: 's'; now: number; ack: number; me: SelfState; p: SnapPlayer[]; e: SnapEnemy[]; /** thú của Circe, chỉ có khi đang có con nào */ pets?: SnapPet[]; /** đèn rước [x, z, bán kính sáng], bán kính 0 = tắt; chỉ có ở tầng có đèn */ lamp?: [number, number, number]; /** bè [đã trôi, lệch ngang, mét cập bến (0 = chưa biết)]; chỉ có khi một chặng đang chạy */ raft?: [number, number, number]; /** quả cầu đang lăn [x, z, vx, vz, id món]; nằm yên thì không gửi, chỗ nằm ở `o` */ ball?: [number, number, number, number, number]; /** chương 4, giữ chỗ: kiệu [mét đã đi, m/giây] */ kieu?: [number, number]; /** chỉ những món vừa đổi */ o?: ObjState[]; ev?: GameEvent[] }
  | { t: 'draft'; list: string[]; ends: number; /** id người đã chọn xong */ done: number[]; /** lời mời riêng, chỉ người được mời nhận */ whisper?: { boon: string; /** lửa hồn cả nhóm mất */ cost: number } }
  | { t: 'mind'; m: Mind }
  /** ô an toàn, chỉ gửi cho người đang được thấy; null = thôi thấy */
  | { t: 'seer'; room: number; safe: number[] | null; /** thấy vì đứng ở bàn thờ: chơi chung thì chỉ hiện trên điện thoại người đó */ altar?: boolean }
  | { t: 'over'; chapter: ChapterId; win: boolean; floor: number; time: number; stats: RunStats[]; /** chương 3, 4: cọp được cứu hay bị giết */ fate?: Fate; /** phòng thử (`?thu=c3:2`): không ghi vào thành tích */ trial?: true };
