// Kiểu dữ liệu chung cho thành phố tự học và tự đi từ trung cổ tới tương lai.
// NỘI DUNG viết theo file này (nhóm `world`), LÕI đọc theo file này (`proto/civ/`). Lõi không biết tên một vấn đề, một phát minh hay một thời kỳ nào:
// thêm nội dung mà phải sửa lõi thì là lỗi của kiểu này, báo cho `civic`.
//
// BẢN 2, 31/12/2026, sau khi người dùng chốt "một thành phố đi từ trung cổ tới tương lai". Khác bản 1:
//   - Không còn trường `era` để bật tắt nội dung. Một thứ dùng được hay không là do ĐÃ CÓ GÌ (`from`, `need`), không do đang ở thời nào.
//   - Object `Era` của `sim` tách thành từng món (`Piece`), món nào cũng có nguồn gốc. Phát minh và luật bật món mới, món cũ rút dần.
//   - Chỉ có MỘT bộ hằng số gốc (trung cổ). Hiện đại, tương lai = gốc + tác dụng của mọi phát minh đã có. Ba thời kỳ là ba điểm xuất phát (`Start`).
//   - `phase` chỉ để xếp nội dung và để suy ra cái nhãn thời kỳ. Lõi không bao giờ hỏi "đang là phase mấy" để quyết định việc gì.
// Chỉ mượn một kiểu `Step` của `art` (bị xoá khi chạy), nên dùng được từ .ts lẫn .mjs (`/** @type {import('../../civic/schema.ts').Remedy[]} */`).
import type { Step } from './proto/citygen/types.ts';

// ---------- từ vựng chung ----------
/** Ba điểm xuất phát chọn được lúc tạo ván */
export type EraId = 'medieval' | 'modern' | 'future';
/** Chặng của một món nội dung: 0 trung cổ, 1 hơi nước và xưởng máy, 2 điện và đường ray, 3 hiện đại, 4 tương lai. Hai chặng giữa không chọn được lúc tạo ván nhưng PHẢI có nội dung */
export type Phase = 0 | 1 | 2 | 3 | 4;
/** Cấp. Vòng học chạy ở mọi cấp trừ `person`. kin: hộ gia đình, họ hàng; market: chợ, cửa hàng, siêu thị; work: chỗ làm; ward: khu phố */
export type Level = 'person' | 'kin' | 'school' | 'market' | 'work' | 'ward' | 'city';
/** vui, ấm, thường, căng, buồn */
export type Mood = 'joy' | 'warm' | 'plain' | 'tense' | 'sad';

/** Nhóm người theo hoàn cảnh THẬT của họ lúc này, lõi tự tính. Dùng để nói "ai khổ", "tiền tới tay ai", và để gom phe */
export type Group =
  | 'renter' | 'owner' | 'landlord'                   // ở thuê, có nhà, có nhà cho thuê
  | 'worker' | 'boss' | 'official' | 'jobless'        // làm công, chủ, ăn lương thành phố, thất nghiệp
  | 'parent' | 'young' | 'single' | 'elder' | 'pupil' // có con dưới 15, dưới 30 tuổi, chưa có đôi, tuổi nghỉ, đang đi học
  | 'driver' | 'walker' | 'devout' | 'drinker' | 'newcomer' | 'poor' | 'rich' | 'learned' | 'all';

/** Số đo của một phạm vi. Vấn đề đọc số này. Mỗi số là một hàm trong lõi (`proto/civ/gauge.ts`), cần số mới thì xin `civic`. Trong ngoặc: cấp đo được, đơn vị */
export type GaugeId =
  | 'bill' /* viện phí một năm trên thu nhập */ | 'taxload' /* thuế nhà đất trên thu nhập của nhà có chủ ở */
  | 'births'   // [city] số con một phụ nữ sẽ sinh cả đời theo nhịp hai năm qua. Đủ thay thế là chừng 2,1
  | 'commute'  // [city, ward, work, kin] một lượt đi làm, quy ra mét đi bộ (để không phụ thuộc nhịp thời gian)
  | 'rent'     // [city, ward, kin] tiền nhà trên thu nhập, 0..1
  | 'roof'     // [city, ward, kin] tỉ lệ hộ ở tạm hay chật quá sức chứa
  | 'jobless'  // [city, ward] tỉ lệ người trong tuổi làm mà không có việc
  | 'hands'    // [city, work] tỉ lệ chỗ làm bỏ trống vì không có người
  | 'crime'    // [city, ward] trộm và đánh nhau mỗi 100 dân mỗi năm
  | 'rescue'   // [city] phút chờ cứu thương, trung bình một năm qua
  | 'deaths'   // [city] người chết trước 60 tuổi mỗi 1.000 dân mỗi năm
  | 'sick'     // [city, school, work] tỉ lệ đang ốm
  | 'pupils'   // [city, school] học trò trên mỗi thầy
  | 'purse'    // [city, kin, market, work] tiền còn đủ chi mấy ngày
  | 'dear'     // [city] giá hàng so với tiền công, 1 là lúc lập thành phố
  | 'crashes'  // [city, ward] tai nạn xe mỗi 100 dân mỗi năm
  | 'fires'    // [city, ward] cháy mỗi 100 dân mỗi năm
  | 'alone'    // [city, ward] tỉ lệ người già ở một mình
  | 'smoke'    // [city, ward] tỉ lệ dân sống sát xưởng khói
  | 'gap'      // [city] một phần mười giàu nhất giữ bao nhiêu phần của cải
  | 'ruins'    // [city, ward] tỉ lệ nhà bỏ trống hay cũ nát
  | 'childless'// [kin] vợ chồng trong tuổi sinh mà chưa có con, số năm chờ
  | 'custom'   // [market] khách mỗi ngày so với sức bán, 0..1
  | 'maim'     // [work] tai nạn lao động mỗi 100 thợ mỗi năm
  | 'grudge'   // [work, city] lòng oán trung bình, 0..100
  | 'quits';   // [work, school] tỉ lệ người bỏ đi trong một năm

/** Hằng số của lõi mà cách chữa và phát minh vặn được. Số gốc ở `BASE`, mọi thay đổi về sau là tích các tác dụng, nên luôn truy được "vì sao số này đổi" */
export type LeverId =
  | 'tax' | 'dole' | 'pension' | 'healfee' | 'landtax' // thuế lương, trợ cấp thất nghiệp, lương hưu, viện phí, thuế đất
  | 'fare' | 'toll'                                    // vé xe công, phí vào phố bằng xe riêng (gốc 0, dùng `add`)
  | 'fert' | 'childcost'                               // ý muốn có con, tiền nuôi một đứa trẻ mỗi ngày
  | 'roadcap' | 'ridev' | 'walkv' | 'own'              // sức chứa đường, tốc độ xe riêng, tốc độ người không xe (xe công làm tăng), độ ham mua xe
  | 'crash' | 'wound'                                  // nguy cơ tai nạn xe, độ nặng vết thương
  | 'blaze' | 'medicine' | 'health' | 'spread' | 'rescuev' // nguy cơ cháy, tài chữa bệnh (0..1), sức sống chung (0 trung cổ, 1 hiện đại, 1,4 tương lai), độ lây, tốc độ cứu hộ
  | 'yield' | 'goods' | 'living' | 'risk'              // năng suất xưởng, giá vốn hàng hoá, chi tiêu ngoài tiền nhà, nguy cơ tai nạn lao động
  | 'buildcost' | 'buildv' | 'floors' | 'decay' | 'rentup' // giá xây, tốc độ xây, bậc tầng tối đa (dùng `add`), tốc độ xuống cấp, mức tăng tiền nhà được phép
  | 'soot' | 'fume' | 'aid'                             // khói xưởng, khói xe, phần tiền nhà thành phố trả thay cho nhà nghèo (gốc 0, dùng `add`)
  | 'theft' | 'catch' | 'booze'                        // lòng tham, tài điều tra, sức hút quán rượu
  | 'learn' | 'meet' | 'calm' | 'shifts' | 'come' | 'wit'; // học mau, dịp gặp gỡ, thư thả, giờ vào ca rải ra, người ngoài muốn tới, sức nghĩ ra cái mới

/** Luật có hay không, hay lấy số nào. Đổi bằng `{ do: 'law' }`, đi kèm người ký và lý do */
export type LawId = 'adult' | 'wed' | 'retire' | 'school' | 'divorce' | 'jail';

// ---------- tác dụng: một ngôn ngữ chung cho cách chữa, tác dụng phụ, phát minh ----------
/** `mul` nhân, `add` cộng. `vary` 0,3: tác dụng THẬT rút ngẫu nhiên trong ±30% quanh số này, không ai trong thành phố biết */
export type Effect =
  | { do: 'lever'; lever: LeverId; mul?: number; add?: number; vary?: number }
  | { do: 'law'; law: LawId; to: number }                             // 0/1 cho luật có hay không
  | { do: 'piece'; id: string }                                       // bật một món (`Piece`): kiểu nhà, nghề, xe, đội cứu hộ mới. Món nó thay thì rút dần
  | { do: 'build'; tag: string; n?: number }                          // dựng thêm nơi mang thẻ này, theo kiểu mới nhất đang có, qua công trường thật
  | { do: 'road'; op: 'widen' | 'bridge' | 'street' | 'bus' | 'calm' } // mở rộng đoạn tắc nhất, bắc cầu, mở phố ra đất trống, mở tuyến buýt, cấm xe một phố
  | { do: 'staff'; tag: string; n: number }                           // thêm chỗ làm ở nơi mang thẻ này
  | { do: 'unit'; help: 'med' | 'law' | 'fire' | 'tow'; n: number }   // thêm đội cứu hộ
  | { do: 'pay'; to: Group; amount: number; when: 'day' | 'birth' | 'wed' | 'once' } // ngày lương, từ quỹ của cấp quyết tới tay từng người
  | { do: 'gather'; who: Group; every: number }                       // mở buổi gặp mỗi `every` ngày: người ta tới thật, gặp nhau thật
  | { do: 'hours'; tag: string; open: number; close: number }         // giờ mở cửa của nơi mang thẻ
  | { do: 'own'; what: OwnAct };                                      // việc riêng của một hộ, cửa hàng, chỗ làm
/** Việc một hộ, cửa hàng, chỗ làm tự làm được. Danh sách đóng, mỗi cái là một hàm nhỏ trong lõi */
export type OwnAct =
  | 'move-near' | 'move-cheap' | 'move-big' | 'extend' | 'with-parents' | 'buy-ride' | 'sell-ride' | 'borrow' | 'leave' // hộ
  | 'price-up' | 'price-down' | 'longer' | 'fix-up'                                                                    // cửa hàng
  | 'wage-up' | 'wage-down' | 'expand' | 'layoff' | 'stagger' | 'guard'                                                // chỗ làm
  | 'hire-teacher' | 'meet-parents';                                                                                   // trường

/** Thấy gì trên phố. `what` là chữ cho người dựng hình; `where` nói nó bám vào đâu */
export interface Look { kind: 'building' | 'road' | 'vehicle' | 'prop' | 'people' | 'light' | 'sign'; what: string; where: 'lot' | 'road' | 'home' | 'work' | 'market' | 'school' | 'ward' | 'city' }

// ---------- món: object `Era` cũ tách rời ----------
/** Một món của đời sống, bật tắt được giữa ván. Bật nhờ phát minh, luật, hay có sẵn ở điểm xuất phát. `out`: món nó thay thế; món cũ không biến mất ngay
 *  mà rút dần: xe cũ chạy tới khi hỏng, nhà cũ giữ kiểu tới khi sửa lớn hay phá, nghề cũ còn tới khi chỗ làm đổi kiểu */
export interface Piece { id: string; name: string; phase: Phase; out?: string[]; look: Look[]; is: PieceData }
export type PieceData =
  | { slot: 'venue'; def: VenueShape }                              // kiểu nơi chốn: nhà thương tu viện, bệnh viện, buồng ghép mô đều mang thẻ `heal`
  | { slot: 'ride'; v: number; price: number; risk: number; age: number; own: number; verb: string } // xe riêng. m/s, giá (ngày lương), nguy hiểm, tuổi được lái, tỉ lệ nhà muốn có
  | { slot: 'rescue'; help: 'med' | 'law' | 'fire' | 'tow'; v: number; ready: number; crew: number; seats: number }  // kiểu đội cứu hộ
  | { slot: 'call'; how: 'run' | 'phone' }                          // báo tin
  | { slot: 'ill'; spread: number; days: [number, number]; kill: number; season: number; perYear: number; immune: boolean }
  | { slot: 'words'; words: Record<string, string> };               // chữ để kể, vd say mà cưỡi ngựa hay lái xe
/** Trùng `VenueDef` của `sim`, thêm `n` là bậc tầng lúc mới dựng và `smoke` */
export interface VenueShape {
  kind: string; tag: string; names?: string[]; per: number; min: number; zone: number; cap: number; income: 'retail' | 'export' | 'public' | 'build' | 'none'; yield?: number; costK?: number; rest?: true; smoke?: number;
  offers: { act: string; give: Record<string, number>; cost: number; dur: [number, number]; hours: [number, number]; booze?: number }[];
  posts: { role: string; n: number; per100?: number; wage: number; shifts: number[]; hours: number; edu?: number; risk?: number; help?: 'med' | 'law' | 'fire' | 'tow' }[];
}

// ---------- phát minh và ý tưởng: cái mạng nối trung cổ tới tương lai ----------
export type Field = 'power' | 'move' | 'craft' | 'food' | 'health' | 'home' | 'word' | 'rule'; // sức máy, đi lại, tay nghề, ăn uống, chữa bệnh, nhà cửa, tin tức, cách trị
export interface Invention {
  id: string; name: string; phase: Phase; field: Field;
  /** Ghép từ những thứ thành phố ĐANG CÓ. Mỗi phần tử là một thứ bắt buộc; phần tử là mảng thì có một trong số đó là đủ, nhờ vậy mỗi thành phố đi một đường.
   *  Rỗng chỉ khi có sẵn ở trung cổ. Thứ của chặng sau phải nối được về chặng trước, không nhảy cóc quá một chặng */
  from: (string | string[])[];
  /** vấn đề nào đang bức bách thì người ta nghĩ tới nó (id của Problem) */ need: string[];
  /** ai nghĩ ra được: làm ở nơi mang thẻ nào, học vấn 0..1, tay nghề (năm). Ý tưởng về cách trị thì `tags` là nơi hay tụ họp, vd ['hall','pray','booze'] */
  who: { tags?: string[]; edu: number; exp: number };
  /** khó cỡ nào: số lần thử trung bình trước khi chạy được */ tries: number; /** tiền mỗi lần thử, ngày lương */ cost: number;
  /** thử hỏng thì xảy ra gì */ fail: 'nothing' | 'fire' | 'wound' | 'debt' | 'shame'; failSay: string;
  /** ai dùng, mua bao nhiêu (ngày lương). city: cả thành phố dùng chung ngay khi có; kin, work, market, school: lan từng nhà */ user: 'kin' | 'work' | 'market' | 'school' | 'city'; price: number;
  /** tác dụng khi AI CŨNG dùng; mới một phần dùng thì được một phần. `piece`, `law` thì bật ngay */ effects: Effect[];
  /** tác dụng phụ, cũng lớn dần theo số người dùng. Bắt buộc có */ side: Effect[]; sideSay: string;
  /** nghề truyền tay: không ai còn biết làm (dịch, chết hết thợ) thì mất, tới khi có `book` */ craft?: true;
  /** mốc lớn, để kể sử và để đo. Vd 'steam', 'light', 'ballot' */ mark?: string;
  look: Look[]; /** {ai} là người nghĩ ra */ say: string;
}

// ---------- vấn đề ----------
/** Nhận ra bằng cách nào. Có thể trễ, có thể nhầm */
export type Notice =
  | { by: 'gripe'; share: number }                          // đủ `share` số người trong phạm vi đang tự mình khổ vì nó, rồi có người đứng ra nói
  | { by: 'count'; noise: number }                          // có người làm sổ: mỗi năm đếm một lần, sai ±noise. Cấp thành phố cần viên chức còn làm việc
  | { by: 'event'; k: string[]; n: number; years: number }; // đủ `n` sự kiện loại này trong `years` năm thì cả phố nói tới
export interface Problem {
  id: string; name: string; levels: Level[];
  /** `ok` là ổn, `bad` là rất tệ. Mức độ = (số - ok) / (bad - ok), kẹp 0..1. `bad` nhỏ hơn `ok` nghĩa là càng thấp càng tệ */ gauge: GaugeId; ok: number; bad: number;
  hurts: Group[];
  /** chuyện riêng nào (loại sự kiện trong sổ) làm người ta bực vì vấn đề này. Đây là chỗ nối từ đời một người lên việc chung */ from: string[];
  notice: Notice[]; /** lời dân nói, theo chặng nếu cần. {ai} thay bằng tên */ say: { phase?: Phase; line: string }[];
}

// ---------- cách chữa ----------
export interface Remedy {
  id: string; name: string; /** chỉ để xếp nội dung */ phase: Phase; level: Level; for: string[];
  /** tiền một lần, và mỗi năm. Tính bằng ngày lương của một thợ thường, để tiền mất giá hay đổi thời không phải viết lại. Quỹ của cấp quyết trả */ cost: number; upkeep: number;
  /** bao lâu mới có hiệu lực, năm. Công trình thì còn phải đợi xây xong */ delay: number;
  /** điều kiện, tất cả phải đúng. Đây là thứ duy nhất quyết định dùng được hay không */ need: Need[];
  effects: Effect[];
  /** Bắt buộc có. Người quyết định KHÔNG biết trước, chỉ biết khi nó thành vấn đề mới */ side: Effect[]; sideSay: string;
  /** -1..1 mỗi trục: share (của ai nấy giữ ↔ góp chung), rule (tự do ↔ luật chặt), fresh (giữ nếp cũ ↔ đổi mới). Phe tự suy ra thích hay ghét */ stance: Stance;
  /** phe nào thích hay ghét khác hẳn mức suy ra, -2..2 */ like?: Record<string, number>;
  /** luật thì bỏ được, cái cầu thì không */ undo: boolean;
  look: Look[]; say: string;
}
export interface Stance { share: number; rule: number; fresh: number }
export type Need =
  | { tech: string }                                   // đã có phát minh hay ý tưởng này
  | { no: string }                                     // chưa có: cách chữa thời cũ, có thứ tốt hơn thì thôi
  | { gauge: GaugeId; above?: number; below?: number } // số đo của phạm vi
  | { has: 'lot' | 'river' | 'home' | 'wild' }         // còn đất trống, còn chỗ bắc cầu, còn nhà trống, còn đất chưa có đường
  | { regime: string[] };                              // đang theo một trong các kiểu cai trị này

// ---------- sự kiện: giữ nguyên các trường của `world/events/data.mjs`, thêm `level`, `mood` và ba trường tuỳ chọn ----------
export interface EventDef {
  id: string; ten: string; nhom: string; /** 0 nhịp sống, 1 chuyện nhỏ, 2 chuyện lớn, 3 cả thành phố */ co: 0 | 1 | 2 | 3; /** lần mỗi 1.000 dân mỗi năm */ nhip: number;
  /** trạng thái: cần đủ, cần một trong, dễ hơn khi, ghi vào, xoá đi */ can: string[]; mot: string[]; de: string[]; ghi: string[]; xoa: string[];
  vai: string; pho: string; xaxem: string; muc: 0 | 1 | 2 | 3; /** bỏ: thay bằng `khi` */ thoi?: null;
  level: Level; mood: Mood;
  /** chỉ xảy ra khi thành phố có (hoặc không có, viết '!id') phát minh, món, luật này. Thay cho việc ghi "thời nào" */ khi?: string[];
  /** người trong cuộc bực vì vấn đề nào (id của Problem), nặng 0..1 */ gripe?: Record<string, number>;
}

// ---------- phe, chính quyền ----------
/** Phe là hệ quả của quyền lợi: mỗi người lớn ngả về phe hợp hoàn cảnh mình nhất, đổi hoàn cảnh thì đổi phe. `need`: phe chỉ hình thành khi có thứ này (công đoàn cần xưởng máy) */
export interface Bloc { id: string; name: string; need?: string[]; until?: string; pull: Partial<Record<Group, number>>; stance: Stance; cares: string[]; press: ('rally' | 'strike' | 'money' | 'petition' | 'sermon')[] }
/** Kiểu cai trị. Đổi kiểu khi đã có ý tưởng (`from`) VÀ lòng dân oán hay phe mới đủ mạnh: người đứng đầu chịu nhường, hoặc nổi dậy (có thể thua) */
export interface Regime {
  id: string; name: string; head: string; from: string[];
  /** vote: ai gần quan điểm và lo đúng chỗ đau thì được bầu; heir: con nối cha; lot: bốc thăm trong dân, có máy khuyên */ pick: 'vote' | 'heir' | 'lot';
  /** nhiệm kỳ, năm; 0 là tới khi mất hay bị lật */ term: number;
  /** tiếng nói của phe = người^heads × của cải^coins */ heads: number; coins: number;
  /** phe chống nắm quá phần này thì chặn được */ veto: number; /** người đứng đầu theo ý mình (1) hay ý các phe (0) */ will: number;
  /** dân oán tới mức nào (0..100) thì mất ghế trước hạn */ fall: number;
  /** đo sai cỡ nào khi xét kết quả một chính sách, 0..1. Sổ sách kém thì học sai nhiều */ blur: number;
  tax: [min: number, max: number];
}

// ---------- điểm xuất phát và nhãn thời kỳ ----------
/** Bắt đầu ở hiện đại hay tương lai = có sẵn mọi phát minh tới chặng ấy, đã dùng rộng. `old`: phần nhà cửa còn giữ kiểu các chặng trước (phố cổ). Sổ sử tóm tắt do lõi bịa theo đúng thứ tự `from` và ghi rõ là "trước ngày ghi sổ" */
export interface Start { id: EraId; name: string; upto: Phase; except: string[]; regime: string; laws: string[]; old: number; year: number }
/** Nhãn không phải công tắc. Mỗi lĩnh vực (`Field`) có bậc 0..4 = chặng cao nhất mà ít nhất một nửa phát minh của chặng ấy đang được dùng thật. Chỉ số = trung bình các lĩnh vực */
export const LABELS: { from: number; name: string; look: EraId }[] = [
  { from: 0, name: 'Trung cổ', look: 'medieval' }, { from: 0.8, name: 'Hơi nước', look: 'medieval' }, { from: 1.7, name: 'Điện khí', look: 'modern' }, { from: 2.5, name: 'Hiện đại', look: 'modern' }, { from: 3.4, name: 'Tương lai', look: 'future' },
];

// ---------- ngân sách (trạng thái lúc chạy) ----------
export type Income = 'wagetax' | 'landtax' | 'fees' | 'toll' | 'grant';
export type Spend = 'wages' | 'dole' | 'pension' | 'works' | 'schemes' | 'graft' | 'outside';
export interface Budget { /** cộng dồn trong năm đang chạy */ in: Record<Income, number>; out: Record<Spend, number>; years: { y: number; in: number; out: number; cash: number }[] }

// ---------- đất và công trường (trạng thái lúc chạy; hợp đồng với `art` và `render`) ----------
/** 0 cắm mốc và dọn chỗ, 1 móng, 2 khung, 3 tường mái, 4 xong */
export type Stage = 0 | 1 | 2 | 3 | 4;
/** việc của `art` mà phải có thợ làm. `fit`: chỉ sửa sang bên trong, bản đồ không đổi */
export type SiteOp = Exclude<Step['op'], 'stage' | 'phase'> | 'fit';
/** Một công trường. Lô đất không có bảng riêng: `art` giữ (`w.map.art.lots`), giá đất nằm ở từng nơi chốn (`Place.val`) */
export interface Site {
  id: number; op: SiteOp; /** việc `art` sẽ làm lên bản đồ; null là `fit` */ step: Step | null; /** xong thì mở ra làm gì: kiểu nơi chốn, 'home', hay '' cho đường sá, khu mới */ kind: string;
  /** nơi chốn đang sửa; -1: dựng mới hay là đường */ place: number; /** toà đang xây, -1: chưa khởi công hay là đường */ b: number; /** chủ về sau: -1 thành phố, -2 người ngoài */ own: number; /** số căn được thêm */ homes: number;
  /** giờ công cần và đã làm */ need: number; done: number; stage: Stage; cost: number; paid: number;
  /** ai trả: số hiệu hộ, -1 thành phố, -2 người ngoài, -10 trừ số hiệu chỗ làm */ client: number; ev: number; t0: number; /** ngày bắt đầu dọn chỗ, -1: chưa */ clear: number;
}
/** Gói tin sang phần vẽ khi thành phố đổi hình, theo `/HOP-DONG.md`. Hình chỉ đổi qua `Step` của `art`; `ev` là sự kiện gây ra nó (cho nút "Vì sao"), `at` là giây mô phỏng.
 *  Một công trình: lúc khởi công phát đúng một việc, rồi ba lần `stage` thì xong (hoặc biến mất nếu là `raze`). Cắm mốc mà chưa khởi công thì không phát gì.
 *  `building` luôn là số nhà trên bản đồ của `art`. `wear`: 0 đổ nát, 1 nát, 2 cũ, 3 lành; chỉ phát khi đổi mức. `tech`: món của phát minh gắn lên một nhà, -1 là mọi nhà hợp loại */
export type CityMsg =
  | { at: number; ev: number; step: Step }
  | { k: 'wear'; at: number; building: number; level: 0 | 1 | 2 | 3 }
  | { k: 'tech'; at: number; ev: number; id: string; building: number; on: boolean };

// ---------- bản chụp cho giao diện ----------
/** Mọi thứ giao diện cần về chính quyền, tiền, phát minh, công trường. Đổi nhiều nhất mỗi ngày một lần (4 giờ sáng), nên `render` gọi `viewOf(w)` khi mở bảng hay khi sang ngày, không gọi mỗi khung.
 *  `ev` ở đâu cũng là số hiệu sự kiện trong sổ: đưa cho nút "Vì sao". -1 là có từ trước ngày mở sổ. Thời điểm là giây mô phỏng; `share` là phần 0..1 */
export interface CityView {
  t: number; /** thời đại đang sống */ age: { label: string; /** 0..4, lẻ được */ idx: number; /** bậc từng lĩnh vực 0..4 */ fields: Record<Field, number> };
  /** kiểu cai trị và người cầm quyền. `who` là số hiệu người; null khi ghế đang trống */
  rule: { id: string; name: string; /** gọi người đứng đầu là gì */ title: string; pick: Regime['pick']; /** giây tới kỳ chọn người kế; -1: không có kỳ hạn */ next: number };
  head: { who: number; since: number; /** kỳ thứ mấy liên tiếp */ terms: number; ev: number; /** phe, '' là không theo phe nào */ bloc: string; /** hứa chữa chuyện gì, '' là không hứa hay đã xong */ vow: string; vowName: string } | null;
  /** lòng dân với người cầm quyền 0..100; sức ép đòi đổi cách trị 0..100 */ mood: { trust: number; heat: number; heatEv: number };
  blocs: { id: string; name: string; /** phần người lớn theo phe */ share: number; /** phần của cải */ coins: number; cares: string[] }[];
  laws: { id: string; name: string; ev: number; t: number; /** sức ép đòi bỏ 0..1 */ press: number; /** lá đơn gần nhất */ plea: number }[]; /** luật đã bỏ hẳn */ gone: { id: string; name: string; ev: number }[];
  money: { cash: number; /** thuế lương */ tax: number; in: Record<Income, number>; out: Record<Spend, number>; /** từng năm đã chốt, cũ trước */ years: Budget['years']; /** giá chung, 1 là ngày lập thành phố; giá thuê nhà, 1 là ngày ấy */ price: number; rent: number };
  tech: { id: string; name: string; field: Field; phase: Phase; /** phần người dùng được đang dùng thật */ share: number; /** người nghĩ ra, -1: có sẵn */ by: number; /** nơi nghĩ ra */ at: number; t: number; ev: number; /** đang hỏng dần vì thiếu thợ hay thiếu tiền giữ */ rot: boolean }[];
  /** ai đang mày mò món gì, đã thử mấy lần trên mấy lần ước chừng */ tries: { id: string; name: string; who: number; n: number; of: number; ev: number }[];
  /** chuyện thành phố đang nói tới. `level` c: cả thành phố, w: khu `ward`. `sev` 0..1, `was` là lúc mới nêu */
  issues: { id: number; prob: string; name: string; level: Level; ward: number; sev: number; was: number; state: IssueState; t: number; ev: number; /** đang chữa bằng cách nào, '' là chưa */ now: string; nowName: string; /** đã thử, cũ trước: đỡ được bao nhiêu phần, âm là tệ hơn */ tried: { id: string; name: string; got: number }[] }[];
  /** việc thành phố và các khu đang làm */ doing: { id: number; rem: string; name: string; prob: string; /** -1 là cả thành phố */ ward: number; /** đang làm thử ở một khu */ pilot: boolean; t: number; ev: number; /** có hiệu lực chưa */ live: boolean }[];
  /** công trường đang mở. `building` là số nhà trên bản đồ của `art`, `place` là nơi chốn đang sửa, `edge` là con đường; cái nào không có thì -1. `done` 0..1 */
  sites: { id: number; op: SiteOp; kind: string; building: number; place: number; edge: number; floors: number; stage: Stage; done: number; /** ai trả: số hiệu hộ, -1 thành phố, -2 người ngoài */ client: number; /** hết tiền, đang đứng */ stuck: boolean; t: number; ev: number }[];
}

// ---------- vòng học (trạng thái lúc chạy) ----------
/** Niềm tin về một cách chữa: giảm được bao nhiêu phần của vấn đề, và chắc tới đâu */
export interface Belief { m: number; /** số lần thử tương đương */ n: number; /** sự kiện cuối làm đổi niềm tin */ ev: number; /** hay sinh chuyện khác tới đâu, 0..1 */ h?: number }
export type IssueState = 'named' | 'doing' | 'watch' | 'closed';
export interface Issue {
  id: number; prob: string; level: Level; /** số hiệu hộ, nơi, khu; -1 là cả thành phố */ scope: number; state: IssueState; ev: number; t: number;
  /** mức độ lúc nêu, và chuỗi số đo theo mùa */ sev0: number; track: number[]; tried: { id: string; t: number; got: number }[]; now: string; /** đã gửi đơn lên cấp trên */ asked?: boolean; /** đã có lúc không còn cách nào làm được */ stuck?: boolean; /** nghe dân kêu thì đoán gốc ở đâu (civ/root.ts). Đoán có thể sai */ sign?: string;
}

// =====================================================================================================================
// VÍ DỤ THẬT, mỗi loại hai cái
// =====================================================================================================================
export const EX_PROBLEMS: Problem[] = [
  { id: 'few-births', name: 'Ít trẻ sinh ra', levels: ['city'], gauge: 'births', ok: 2.1, bad: 1.1, hurts: ['elder', 'young'], from: ['leave', 'retire'],
    notice: [{ by: 'count', noise: 0.15 }], say: [{ phase: 0, line: 'Cha xứ ghi sổ: năm nay chôn nhiều hơn rửa tội.' }, { phase: 3, line: 'Lớp mẫu giáo năm nay có mỗi bốn đứa.' }] },
  { id: 'slow-roads', name: 'Đi lại lâu', levels: ['city', 'work', 'kin'], gauge: 'commute', ok: 450, bad: 1200, hurts: ['worker', 'driver'], from: ['fired', 'crash', 'nounit'],
    notice: [{ by: 'gripe', share: 0.12 }, { by: 'event', k: ['nounit'], n: 3, years: 1 }], say: [{ line: '{ai} lại vào ca trễ vì kẹt ở đầu cầu.' }] },
];
export const EX_REMEDIES: Remedy[] = [
  { id: 'nursery', name: 'Mở nhà trẻ của thành phố', phase: 3, level: 'city', for: ['few-births'], cost: 240, upkeep: 120, delay: 0, need: [{ tech: 'welfare' }, { has: 'lot' }],
    effects: [{ do: 'build', tag: 'care' }, { do: 'lever', lever: 'childcost', mul: 0.6, vary: 0.4 }], side: [{ do: 'lever', lever: 'tax', mul: 1.06 }, { do: 'lever', lever: 'spread', mul: 1.08 }], sideSay: 'Thuế nhích lên, và trẻ gửi chung thì lây bệnh cho nhau.',
    stance: { share: 0.7, rule: 0, fresh: 0.4 }, undo: false, look: [{ kind: 'building', what: 'nhà thấp sơn màu, sân có cầu trượt', where: 'lot' }, { kind: 'people', what: 'ông bà, cha mẹ dắt trẻ lúc bảy giờ', where: 'road' }], say: 'Thành phố dựng nhà trẻ' },
  { id: 'bridge', name: 'Bắc thêm một cây cầu', phase: 0, level: 'city', for: ['slow-roads'], cost: 900, upkeep: 20, delay: 0, need: [{ has: 'river' }],
    effects: [{ do: 'road', op: 'bridge' }], side: [{ do: 'lever', lever: 'own', mul: 1.15 }], sideSay: 'Đường thông thì thêm người mua xe, vài năm sau lại đông.',
    stance: { share: 0.4, rule: 0, fresh: 0.5 }, undo: false, look: [{ kind: 'road', what: 'trụ cầu mọc lên từ hai bờ rồi nối nhịp giữa', where: 'road' }], say: 'Khởi công cầu mới qua sông' },
];
export const EX_INVENTIONS: Invention[] = [
  { id: 'steam', name: 'Máy hơi nước', phase: 1, field: 'power', from: ['pump', ['blast', 'coal']], need: ['no-hands', 'dear-goods'], who: { tags: ['make'], edu: 0.4, exp: 6 }, tries: 18, cost: 20, fail: 'wound', failSay: 'Nồi hơi nổ, {ai} bị bỏng.',
    user: 'work', price: 120, effects: [{ do: 'lever', lever: 'yield', mul: 1.35 }, { do: 'piece', id: 'mill' }], side: [{ do: 'lever', lever: 'risk', mul: 1.5 }], sideSay: 'Thợ tay mất việc, khói phủ khu xưởng.', mark: 'steam',
    look: [{ kind: 'building', what: 'ống khói gạch cao hơn mái, phun khói trắng theo ca', where: 'work' }], say: '{ai} cho cỗ máy hơi nước đầu tiên chạy được' },
  { id: 'ballot', name: 'Lá phiếu kín', phase: 1, field: 'rule', from: ['charter', ['print', 'pamphlet']], need: ['high-tax', 'unrest'], who: { tags: ['hall', 'teach', 'booze', 'pray'], edu: 0.5, exp: 2 }, tries: 14, cost: 4, fail: 'shame', failSay: '{ai} đọc bản thảo giữa quán, bị cười rồi bị canh chừng.',
    user: 'city', price: 0, effects: [{ do: 'lever', lever: 'wit', mul: 1.05 }], side: [{ do: 'lever', lever: 'calm', mul: 0.97 }], sideSay: 'Quán nào cũng cãi nhau chuyện bầu bán.', mark: 'ballot',
    look: [{ kind: 'people', what: 'hàng người trước hòm gỗ ở toà thị chính', where: 'city' }], say: '{ai} viết ra cách chọn người cầm quyền bằng phiếu kín' },
];
export const EX_PIECES: Piece[] = [
  { id: 'horse', name: 'ngựa', phase: 0, look: [{ kind: 'vehicle', what: 'ngựa có yên, buộc trước cửa', where: 'road' }], is: { slot: 'ride', v: 5, price: 14, risk: 2.4, age: 15, own: 0.16, verb: 'cưỡi ngựa' } },
  { id: 'car', name: 'xe hơi', phase: 3, out: ['horse', 'carriage'], look: [{ kind: 'vehicle', what: 'xe bốn bánh nhiều màu, đậu sát vỉa hè', where: 'road' }], is: { slot: 'ride', v: 9, price: 14, risk: 1, age: 18, own: 0.5, verb: 'lái xe' } },
];
export const EX_EVENTS: EventDef[] = [
  { id: 'chia-banh', ten: 'Chia bánh cho cả dãy nhà', nhom: 'Khu phố', co: 1, nhip: 12, can: [], mot: [], de: ['vui', 'du', 'doanket'], ghi: ['than', 'vui'], xoa: ['gian'], vai: 'người nướng, hàng xóm', pho: 'Bưng khay đi gõ từng cửa', xaxem: 'Không hiện', muc: 0, level: 'ward', mood: 'warm' },
  { id: 'ket-cau', ten: 'Kẹt cứng ở đầu cầu', nhom: 'Đi lại', co: 1, nhip: 20, can: ['tac'], mot: [], de: ['muabao', 'le'], ghi: ['met', 'gian'], xoa: [], vai: 'người lái xe, người đi bộ', pho: 'Xe nối đuôi, có người xuống đi bộ', xaxem: 'Vệt đỏ ở đầu cầu', muc: 0, level: 'city', mood: 'tense', khi: ['car'], gripe: { 'slow-roads': 0.4 } },
];
export const EX_BLOCS: Bloc[] = [
  { id: 'guilds', name: 'Các phường thợ', until: 'union', pull: { boss: 1.2, worker: 0.6, owner: 0.4 }, stance: { share: -0.2, rule: 0.5, fresh: -0.4 }, cares: ['dear-goods', 'no-hands'], press: ['money', 'petition'] },
  { id: 'union', name: 'Công đoàn', need: ['union'], pull: { worker: 1, renter: 0.6, poor: 0.5, jobless: 0.4 }, stance: { share: 0.7, rule: 0.1, fresh: 0.1 }, cares: ['high-rent', 'no-jobs'], press: ['strike', 'rally'] },
];
export const EX_REGIMES: Regime[] = [
  { id: 'lord', name: 'Lãnh chúa và phường hội', head: 'lãnh chúa', from: [], pick: 'heir', term: 0, heads: 0.4, coins: 0.9, veto: 0.7, will: 0.75, fall: 62, blur: 0.5, tax: [0.08, 0.4] },
  { id: 'mayor', name: 'Thị trưởng và hội đồng', head: 'thị trưởng', from: ['ballot'], pick: 'vote', term: 4, heads: 1, coins: 0.3, veto: 0.55, will: 0.4, fall: 55, blur: 0.25, tax: [0.1, 0.32] },
];
export const EX_BUDGETS: Budget[] = [
  { in: { wagetax: 5200, landtax: 640, fees: 210, toll: 0, grant: 900 }, out: { wages: 4300, dole: 380, pension: 700, works: 900, schemes: 120, graft: 0, outside: 0 }, years: [{ y: 1, in: 6950, out: 6400, cash: 8400 }] },
  { in: { wagetax: 1900, landtax: 1100, fees: 60, toll: 0, grant: 0 }, out: { wages: 2100, dole: 90, pension: 210, works: 1500, schemes: 0, graft: 140, outside: 0 }, years: [] },
];
export const EX_SITES: Site[] = [
  { id: 3, op: 'raise', step: { op: 'raise', building: 41, floors: 3 }, kind: 'home', place: 96, b: 41, own: 17, homes: 1, need: 190, done: 130, stage: 2, cost: 1400, paid: 950, client: 17, ev: 5120, t0: 9331200, clear: 9417600 },
  { id: 4, op: 'bridge', step: { op: 'bridge', edge: 61 }, kind: '', place: -1, b: -1, own: -1, homes: 0, need: 460, done: 0, stage: 0, cost: 3400, paid: 0, client: -1, ev: 5344, t0: 9504000, clear: -1 },
];
