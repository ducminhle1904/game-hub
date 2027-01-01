// Kiểu dữ liệu bản đồ, dùng chung cho `sim` (đọc nút, làn, cửa, chỗ đứng) và `render` (đọc lô, công trình, đồ đạc).
// Mét. x sang đông, y sang bắc (three.js: x, 0, -y). Góc `yaw` là radian ngược chiều kim đồng hồ, 0 = mặt trước nhìn về -y (nam).
// Mọi `id` là chỉ số trong mảng của nó: `map.lanes[i].id === i`. Muốn thay đổi thì gọi `apply` ở grow.ts: ra bản đồ mới, bản cũ không đổi.

export type Era = 'medieval' | 'modern' | 'future';
/** Chặng của thành phố, trùng `Phase` ở civic/schema.ts: 0 trung cổ, 1 hơi nước, 2 điện và đường ray, 3 hiện đại, 4 tương lai. */
export type Phase = 0 | 1 | 2 | 3 | 4;
export type Vec = readonly [x: number, y: number];

/** Việc của công trình, giống nhau ở mọi thời kỳ. Tên gọi và hình dáng theo thời kỳ là việc của bảng chữ và bảng model. */
export type Kind =
  | 'home' | 'flats' | 'shop' | 'eatery' | 'tavern' | 'workshop' | 'office'
  | 'school' | 'hospital' | 'police' | 'fire' | 'hall' | 'worship' | 'factory' | 'market' | 'inn' | 'depot' | 'farm'
  /** công trình biểu tượng: món nào thì xem `Building.sub` */ | 'station' | 'stadium' | 'landmark';
/** 15 công trình biểu tượng, đúng thứ tự `skyline/bieu-tuong.md`: nhà nguyện, hải đăng, cối xay, cầu treo, tượng, bồn nước, nghị viện, ga, tháp Kim Tuyến, cổng đôi, Mũi Kim, sân bóng, vòng quay, vườn đứng, cột thang trời. */
export type MarkId = 'steeple' | 'light' | 'mill' | 'bridge' | 'lady' | 'tank' | 'capitol' | 'station' | 'gilded' | 'arches' | 'needle' | 'stadium' | 'wheel' | 'garden' | 'ladder';
/** Kiểu nhà, để chọn bộ dựng hình. '' là nhà thường theo `kind`. `row`: nhà gạch liền tường có bậc thềm; `frame`: nhà gỗ có hiên và sân trước; `tower`: nhà cao ở trung tâm; còn lại là công trình biểu tượng. */
export type Sub = '' | 'row' | 'frame' | 'tower' | MarkId;
export type Zone = 'plaza' | 'core' | 'mixed' | 'homes' | 'industry' | 'park' | 'graveyard' | 'water' | /** bến, cầu tàu, mỏm đá, đảo nhỏ: nằm trên nước, không có đường xe */ 'pier' | /** đất chưa mở: ruộng, đồng cỏ; mở ra thì đổi vùng, không bao giờ quay lại */ 'field';

/** Ngã rẽ hoặc điểm cụt. */
export interface Node { id: number; at: Vec; edges: number[]; /** cổng ra ngoài thành phố: người mới đến, hàng nhập, khách trọ */ gate: boolean; /** đèn đỏ (chỉ `modern`, ngã có đường chính) */ signal: boolean }
export type RoadClass = 'main' | 'street' | 'alley';
/** Một đoạn đường giữa hai nút. `path` là tim đường, đi từ `a` tới `b`. */
export interface Edge { id: number; a: number; b: number; cls: RoadClass; path: Vec[]; len: number; /** bề rộng lòng đường, vỉa tới vỉa, kể cả hai dải đậu xe */ road: number; /** dải đậu xe mỗi bên, nằm trong `road`; 0 là không có */ park: number; /** từ vỉa tới mép lô mỗi bên. Lối đi rộng `ROAD` của chặng, nằm sát mép lô; phần còn lại giữa lối đi và vỉa là dải cỏ */ walk: number; bridge: boolean; /** đã làm chưa; chưa thì chỉ là dự kiến, không vẽ, không đi */ open: boolean; /** false: phố đi bộ */ cars: boolean; lanes: [ahead: number, back: number]; walks: [left: number, right: number] }
/** Một làn xe, đi bên phải. `path` đã cắt bớt ở hai đầu cho ngã rẽ. */
export interface Lane { id: number; edge: number; dir: 1 | -1; path: Vec[]; len: number; /** m/s */ speed: number; /** đi tiếp được qua các chỗ rẽ này */ turns: number[] }
/** Đường cong nối hai làn trong lòng ngã rẽ. */
export interface Turn { id: number; node: number; from: number; to: number; side: 'left' | 'right' | 'straight' | 'back'; path: Vec[]; len: number }

/** Điểm trên lưới đi bộ: góc phố, giữa quảng trường, giữa công viên. */
export interface WalkNode { id: number; at: Vec; walks: number[] }
/** Đoạn đi bộ. `cross` cắt qua lòng đường nên phải nhường xe. */
export interface Walk { id: number; a: number; b: number; path: Vec[]; len: number; kind: 'side' | 'cross' | 'plaza' | 'path' | 'pier'; edge: number; /** nút chứa đoạn này (vạch sang đường, góc phố), -1 nếu chạy dọc đường */ node: number; /** khu chứa đoạn này (lối trong quảng trường, công viên, trên bến), -1 nếu không */ block: number }

export interface Block { id: number; poly: Vec[]; area: number; zone: Zone; open: boolean; lots: number[]; edges: number[]; /** mặt phố: các cạnh nối nhau chưa gãy góc, `edge[i]` là đường của cạnh thứ i */ sides: Side[]; /** khu tháp: 0 là đỉnh, 1 kề đỉnh, 2 kề khu 1; -1 là không phải. Trần tầng giảm theo số này */ rank: number; /** cả khu giữ cho một công trình biểu tượng, nhà thường không được mở */ held: boolean }
export interface Side { edge: number[]; pts: Vec[]; len: number }
/** Lô đất: hình chữ nhật quay theo mặt đường. Gốc `at` ở giữa mặt tiền, `w` dọc theo đường, `d` sâu vào trong. */
export interface Lot { id: number; block: number; at: Vec; yaw: number; w: number; d: number; edge: number; /** -1: lô trống */ building: number; /** cỡ nhà hợp nhất với lô, chia sẵn lúc mở khu */ plan: { kind: Kind; w: number; d: number; floors: number; back: number; sub: Sub }; /** đã gộp vào lô khác, không dùng nữa */ gone: boolean }

/** Cửa ra đường. Người đi từ `at` (ngưỡng) ra `out` (trên vỉa hè `walk`, cách đầu `a` của nó `s` mét); xe dừng ở làn `lane`, mét thứ `ls`. */
export interface Door { id: number; building: number; at: Vec; out: Vec; walk: number; s: number; lane: number; ls: number }
/** `hall` là phòng chung để đi lại: sảnh, hành lang, buồng thang. Hai phòng chung vách thì cửa ở chỗ có nút `nav` nằm đúng trên vách. */
export type RoomKind = 'living' | 'kitchen' | 'bed' | 'hall' | 'counter' | 'dining' | 'ward' | 'class' | 'office' | 'floor' | 'cell' | 'garage' | 'nave' | 'yard';
/** Phòng, toạ độ trong nhà: gốc ở giữa mặt tiền, x dọc mặt tiền, y sâu vào trong. */
export interface Room { id: number; building: number; kind: RoomKind; floor: number; x: number; y: number; w: number; d: number }
export type Pose = 'stand' | 'sit' | 'lie';
export type Use = 'sleep' | 'cook' | 'eat' | 'rest' | 'wash' | 'work' | 'serve' | 'buy' | 'learn' | 'teach' | 'treat' | 'heal' | 'pray' | 'lead' | 'hold' | 'store' | 'drink' | 'play';
/** Chỗ đứng, ngồi, nằm cho đúng một người. `item`: món đồ đi kèm (giường, ghế, quầy). */
export interface Spot { id: number; building: number; room: number; at: readonly [x: number, y: number, z: number]; yaw: number; pose: Pose; use: Use; item: number; /** căn hộ chứa chỗ này, -1 nếu là chỗ chung */ home: number; /** nút của chỗ này trong `building.nav` */ nav: number; /** số mét từ ngưỡng cửa ra đường (`Door.at`) tới đây theo lối đi thật, bội của 1/16, luôn trên 0; bằng tổng `len` từ `nav` về nút 0. Có đi thang máy thì cộng cả lúc chờ, quy ra mét đi bộ */ walk: number; gone: boolean }
/** Một điểm trên lối đi trong nhà. Nút 0 là ngưỡng cửa ra đường. `at`: x, y như `Room`, z là số mét trên sàn tầng trệt (tầng f ở f x `rise`; ở giữa hai tầng là đang trên thang). `up`: nút cha, về phía cửa, luôn có số nhỏ hơn (nút 0 ghi -1). `len`: số mét tới nút cha, tính cả dốc thang. */
export interface NavNode { at: readonly [x: number, y: number, z: number]; up: number; len: number; /** lên từ nút cha bằng thang máy: đứng yên trong buồng, `len` = 12 m lúc chờ cộng nửa mét mỗi mét cao */ lift?: true }
/** Một căn cho một hộ. Nhà nhiều tầng có nhiều căn dùng chung cửa ra đường. `beds`: các chỗ ngủ, mỗi người một chỗ, thứ tự cố định (hai chỗ đầu là giường đôi). */
export interface Home { id: number; building: number; floor: number; rooms: number[]; spots: number[]; beds: number[]; gone: boolean }
/** Đồ đạc trong nhà, toạ độ trong nhà như `Room`. `model` là tên chung, mỗi thời kỳ trỏ tới một model khác nhau. */
export interface Item { id: number; building: number; room: number; model: string; at: readonly [x: number, y: number, z: number]; yaw: number }

export interface Building {
  id: number; lot: number; kind: Kind; sub: Sub; at: Vec; yaw: number; w: number; d: number;
  /** số tầng nhìn thấy: để vẽ, để tính đèn tầng thuê */ floors: number; /** số tầng có phòng, có người của mô phỏng, đếm từ dưới lên. Bằng `floors` trừ tháp văn phòng (4) và công trình biểu tượng */ real: number; /** tầng ngắm cảnh hay nhà hàng trên cao, có phòng; -1 là không có */ deck: number;
  /** cao một tầng, mét */ rise: number; /** sàn trệt cao hơn vỉa hè, mét: nhà gạch có bậc thềm là 1,2 */ base: number; /** cao tới diềm mái, tính từ mặt đất */ h: number;
  /** chặng lúc xây (hay lúc sửa lớn gần nhất): nhà giữ kiểu này tới khi đổi việc, xây lại hay bị phá */ phase: Phase;
  /** chọn mô-đun, màu, đồ trên mái: cùng số thì cùng dáng */ seed: number;
  doors: number[]; rooms: number[]; spots: number[]; items: number[]; homes: number[];
  /** cây lối đi trong nhà. Chỉ thêm vào cuối: nâng tầng, đổi việc không đổi số hiệu nút cũ (đổi việc thì nút của mặt bằng cũ nằm lại, không chỗ nào trỏ tới) */ nav: NavNode[];
  /** chỗ làm một ca tính theo quy hoạch, `grow` dựa vào đây để biết thành phố thiếu bao nhiêu việc. Số chỗ thật trong `spots` có thể nhiều hơn */ posts: number;
  /** đang thi công: `stage` 0 móng, 1 khung, 2 bọc tường; `floors` là số tầng dùng được trong lúc làm (0: chưa vào được). null: xong */ work: Work | null;
  /** biển hiệu của nơi đang mở trong nhà: ô chữ nào, mặt tiệm kiểu gì. null: mặt bằng trống. Không có: bản thử không có mô phỏng */ sign?: { slot: number; shop: string } | null;
  /** đã phá. Số hiệu không dùng lại; phòng, chỗ, đồ, căn, cửa của nó coi như mất theo */ gone: boolean;
}
export interface Work { op: 'build' | 'raise' | 'convert' | 'raze'; stage: 0 | 1 | 2; floors: number }
/** Một việc làm thay đổi thành phố. Đủ tham số để làm lại y hệt: bản lưu chỉ cần hạt giống và danh sách này. */
export type Step =
  | { op: 'open'; block: number; zone: Zone } | { op: 'build'; lot: number; kind: Kind; floors: number } | { op: 'civic'; kind: Kind; block: number; side: number; t: number; k: number }
  /** gộp mấy lô nhỏ thành một nền lớn: nhà đang đứng trên đó bị phá, đất thừa chia lại */ | { op: 'merge'; block: number; side: number; t: number; kind: Kind; sub?: 'tower'; w: number; d: number; back: number; floors: number }
  | { op: 'renew'; lot: number; kind: Kind; floors: number } | { op: 'raise'; building: number; floors: number } | { op: 'convert'; building: number; kind: Kind } | { op: 'raze'; building: number }
  | { op: 'stage'; building: number } | { op: 'widen'; edge: number } | { op: 'bridge'; edge: number } | { op: 'signal'; node: number } | { op: 'calm'; edge: number }
  /** xây công trình biểu tượng ở chỗ đã giữ: mở đường tới, phá nhà ở tạm, mở bến */ | { op: 'mark'; mark: number } | /** mở một bến tàu */ { op: 'pier'; pier: number } | /** tuyến buýt bắt đầu chạy: đường trên tuyến lên bề rộng của chặng này, có trạm */ { op: 'bus'; route: number }
  /** thành phố sang chặng mới: nhà cũ, đường cũ giữ nguyên, chỉ thứ làm từ nay theo kiểu mới */ | { op: 'phase'; phase: Phase };
/** Chỗ giữ cho một công trình biểu tượng, có từ ngày lập thành phố và không bao giờ dời. `at`, `yaw`, `w`, `d` như `Building`. */
export interface Mark { id: number; sub: MarkId; /** chặng sớm nhất được xây */ phase: Phase; at: Vec; yaw: number; w: number; d: number; h: number; /** phần đất trống phải giữ thêm quanh nền */ pad: number; /** khu chứa nó (đảo, bến cũng là khu); cầu treo ghi -1 */ block: number; /** đường mà mặt tiền nhìn ra; cầu treo: chính cây cầu */ edge: number; /** `soft`: nhà nhỏ được ở tạm, lúc xây thì phá. `hard`: để trống */ hold: 'hard' | 'soft'; built: boolean; /** -1 khi chưa xây; cầu treo không có nhà */ building: number }
/** Bến: `wharf` bến gỗ cho tàu, `long` cầu tàu dài, `rock` mỏm đá hải đăng, `mole` đê chắn sóng dẫn ra đảo tượng. */
export interface Pier { id: number; kind: 'wharf' | 'long' | 'rock' | 'mole'; /** lối ra: từ bờ tới đầu bến */ path: Vec[]; w: number; /** mặt sàn hay mặt đá, đa giác lồi từng mảnh */ parts: Vec[][]; /** khu của bến trong `blocks` */ block: number; walk: number; edge: number; open: boolean; /** chỗ tàu đậu: giữa thân tàu, hướng mũi tàu */ berths: { at: Vec; yaw: number; len: number }[] }
/** Trạm buýt: xe dừng ở làn `lane`, mét thứ `s`, sát vỉa; người đợi ở `at` trên lối đi `walk`, mét thứ `ws`. */
export interface Stop { id: number; lane: number; s: number; at: Vec; walk: number; ws: number }
/** Tuyến buýt: vòng kín, chỉ gồm phố chính. `lanes[i]` rẽ qua `turns[i]` sang `lanes[i+1]`, làn cuối về làn đầu. */
export interface Bus { id: number; lanes: number[]; turns: number[]; stops: number[]; open: boolean }
/** Đồ ngoài trời: cây, đèn, ghế, giếng, sạp, bia mộ. */
export interface Prop { model: string; at: Vec; yaw: number; k: number }

export interface CityMap {
  /** thời lúc lập thành phố: quyết định mạng đường, địa hình. Không bao giờ đổi */ era: Era; /** chặng đang sống */ phase: Phase; seed: number; /** nửa cạnh khung bao */ half: number;
  nodes: Node[]; edges: Edge[]; lanes: Lane[]; turns: Turn[]; walkNodes: WalkNode[]; walks: Walk[];
  blocks: Block[]; lots: Lot[]; buildings: Building[]; doors: Door[]; rooms: Room[]; spots: Spot[]; items: Item[]; homes: Home[]; /** mọi việc đã làm từ ngày lập thành phố */ log: Step[]; people: number;
  /** `water[0]` là sông, `water[1]` là biển; hai mảnh gối lên nhau ở cửa sông */ water: Vec[][]; /** mép bờ biển trong lòng thành phố, đi từ đầu tới cuối */ shore: Vec[]; piers: Pier[]; marks: Mark[]; stops: Stop[]; buses: Bus[];
  /** đường từ cổng ra chân trời: chỗ xe, người vào và rời thành phố */ exits: { node: number; path: Vec[] }[];
  /** nút trung tâm trên lưới đi bộ: nơi họp chợ, hội, cưới */ plaza: number;
}
