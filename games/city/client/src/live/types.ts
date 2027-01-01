// Gói giữa lõi mô phỏng (chạy trong worker) và trang. Đường đi của người, xe dùng nguyên gói của `sim` (sim/core/feed.ts); `Note` là phần gói đó không mang: đội nào, xe nào hỏng, chữ kể.
import type { Seen } from './carry.ts';
export type Sky = 'clear' | 'rain' | 'storm' | 'snow';
export type Help = 'med' | 'law' | 'fire' | 'tow';
export interface Who { id: number; name: string; sex: 0 | 1; age: number; role: string; /** tên chỗ làm */ place: string }
export interface Spot2 { x: number; y: number; /** làn xe và mét trên làn */ lane: number; off: number }
export interface PlaceInfo extends Spot2 { id: number; b: number; name: string; kind: string; /** căn này ở tầng mấy */ floor: number }
/** một vụ đang mở */
export interface Scene extends Spot2 { id: number; ev: number; kind: string; at: number; t: number; open: boolean; say: string; /** đang nằm chờ cứu */ down: number[]; by: number; /** lửa lớn cỡ nào, 0 tới 1; việc khác thì 0 */ size: number; /** chuyện trẻ em bị hại: không dấu, không quầng sáng, không lên bảng */ hush: boolean }
export type Note =
  | { k: 'unit'; t: number; trip: number; unit: number; help: Help; state: 'go' | 'carry' | 'back'; inc: number }
  | { k: 'park'; t: number; unit: number; help: Help; inc: number; lane: number; off: number }
  | { k: 'wreck'; t: number; inc: number; cars: number[]; lane: number; off: number; x: number; y: number }
  | { k: 'clear'; t: number; inc: number; cars: number[]; unit: number }
  | { k: 'scene'; t: number; scene: Scene }
  | { k: 'sky'; t: number; sky: Sky }
  | { k: 'stand'; t: number; id: number; x: number; y: number }
  | { k: 'news'; t: number; news: News }
  | { k: 'hush'; t: number; /** rút khỏi bảng mọi tin có người này */ id: number };
export interface News { id: number; t: number; kind: string; /** nặng cỡ nào với người ngoài cuộc, 0 tới 100 */ w: number; /** vui hay buồn */ v: number; text: string; who: number[]; at: number; x: number; y: number; b: number; /** chuỗi nguyên nhân dài mấy mắt */ links: number; /** máy quay không tự tới, không kèm nhạc vui */ quiet: boolean; /** do chuyện nào mà ra */ by: number[] }
/** chữ và luật riêng của thời đang xem */ export type EraId = 'medieval' | 'modern' | 'future';
/** một tuyến buýt: vòng xe chạy và bảng giờ, xem sim/core/line.ts */ export interface Line2 { path: [number, number][]; len: number; at: number[]; lanes: number[]; turns: number[]; lane: number[]; on: number[]; go: number[]; stay: number; loop: number; n: number; lag: number; held: number }
/** ô đậu: tâm, hướng xe, làn và mét trên làn chỗ xe tạt vào */ export interface Bay2 { id: number; x: number; y: number; yaw: number; lane: number; off: number }
/** một mốc lớn của thành phố, đứng trên nóc dãy phố. `ev` -1: tính từ số dân chứ không phải một chuyện trong sổ */ export interface Peak { ev: number; t: number; kind: string; text: string; x: number; y: number }
/** dãy phố của dòng thời gian: mỗi nhà một mốc */ export interface Strip { /** một nhà là bao nhiêu giây thành phố */ unit: number; /** hiện tại */ now: number; list: { t: number; pop: number; /** đã có bản chụp, tới được ngay */ ready: boolean }[]; peaks: Peak[] }
/** đang lướt: thành phố tới đâu rồi. `build`: chỗ để dành cho việc xây, phá, mở đường khi phần của `civic` ghép vào (dạng `Step` của bản đồ); bây giờ lõi chưa gửi */ export interface Skim { t: 'skim'; now: number; pop: number; peak: Peak | null; build?: readonly unknown[] }
export interface Named { b: number; loai: string; bien: string; shop: string }
export interface Open { t: 'open'; /** biển hiệu: nhà nào treo tên gì */ signs: Named[]; /** đang xem lại quá khứ; hiện tại đang ở giờ nào */ past: boolean; present: number; /** những người từng ở đây, nay đã mất hay đi xa: để lúc xem lại họ có sẵn hình */ gone: Who[]; era: EraId; /** năm của mốc 0 */ year: number; lines: Line2[]; bays: Bay2[]; /** từng xe riêng đang đậu ở ô nào, -1 là không thấy ngoài phố */ parked: number[]; now: number; sky: Sky; seed: number; S: number; people: Who[]; places: PlaceInfo[]; cars: number; bases: { help: Help; at: number; /** kíp mấy người */ crew: number }[]; data: Int32Array; notes: Note[]; hash: string; ms: number }
export interface Pack { t: 'pack'; to: number; /** biển vừa đổi: tiệm mở, tiệm đóng */ signs?: Named[]; data: Int32Array; notes: Note[]; fresh: Who[]; ms: number }
export interface Card { id: number; name: string; age: number; sex: 0 | 1; job: string; doing: string; b: number; from: number; /** đang thấy sao, một câu; trống là bình thường */ mood: string }
export interface HouseCard { b: number; names: string[]; who: { id: number; name: string; age: number; sex: 0 | 1; doing: string }[] }
export interface Step2 { id: number; t: number; when: string; kind: string; text: string; who: { id: number; name: string; sex: 0 | 1; age: number }[]; /** góp phần: chuyện phụ hay hoàn cảnh */ side: string[] }
export interface Why { id: number; title: string; story: string; steps: Step2[]; x: number; y: number; b: number }
/** một người trong gia phả */ export interface Kin { id: number; name: string; rel: string; sex: 0 | 1; age: number; /** đã mất, hay đã rời thành phố */ gone: '' | 'mất' | 'đi xa' }
export type FactIcon = 'house' | 'first-aid' | 'smiley' | 'smiley-sad' | 'heart' | 'handshake' | 'hand-fist' | 'coins' | 'wine' | 'lock-key' | 'person' | 'baby';
/** hồ sơ một người */ export interface Life extends Card { /** trống là đang sống ở đây */ gone: string; facts: { icon: FactIcon; text: string }[]; /** ba đời liền nhau, trên xuống */ kin: Kin[][]; story: { id: number; when: string; kind: string; text: string }[] }
export interface Found { people: { id: number; name: string; age: number; sex: 0 | 1; job: string }[]; places: { at: number; b: number; name: string }[] }
/** cho phép kiểm: cả sổ, thô */ export interface Ledger { ev: { id: number; t: number; k: string; who: number[]; by: number[] }[]; born: number[]; died: number[]; name: string[] }
export type Stand2 = { b: number; n: number; o: number } | { x: number; y: number };
export type Tell2 = Open | Pack | Skim | { t: 'load'; done: number } | { t: 'reply'; n: number; v: unknown };
export type Ask2 = { t: 'open'; era: EraId; seed: number; people: number; from: number } | { t: 'until'; to: number; /** trang đang xem tới giờ nào */ seen: number } | { t: 'skip'; to: number } | { t: 'seek'; to: number } | { t: 'now' } | { t: 'skim'; on: boolean } | { t: 'strip'; n: number } | { t: 'digest'; n: number }
  | { t: 'who'; n: number; id: number; at: number } | { t: 'life'; n: number; id: number; at: number } | { t: 'loads'; n: number; at: number; told: number[] } | { t: 'lines'; n: number; at: number; seen: Omit<Seen, 'doing'> } | { t: 'search'; n: number; text: string } | { t: 'house'; n: number; b: number; ids: number[]; at: number } | { t: 'why'; n: number; ev: number } | { t: 'probe'; n: number; ids: number[] } | { t: 'find'; n: number; kind: string; tag: string; after: number } | { t: 'ledger'; n: number };
