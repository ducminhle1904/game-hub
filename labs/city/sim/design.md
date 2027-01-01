# Thiết kế mô phỏng thành phố

Mọi điều dưới đây **đã chạy trong `proto/`**, trừ chỗ ghi **[giấy]**. Số đo ở `REPORT.md`. Kiểu đầy đủ ở `proto/core/types.ts`, `proto/era/era.ts`.

## 1. Một trang tóm tắt
- **Động cơ**: một hàng đợi ưu tiên, độ phân giải một giây. Không có nhịp chung. Người chỉ thức dậy khi xong một việc, tới một nơi, hay bị gọi.
- **Việc hằng ngày**: ca làm, giờ học, hẹn trước; lúc rảnh thì chấm điểm các nơi theo nhu cầu, chọn ngẫu nhiên trong ba việc đáng nhất.
- **Sự kiện**: luật đọc trạng thái, gieo xác suất, đổi trạng thái, ghi sổ kèm nguyên nhân. Không luật nào gọi thẳng "bước tiếp theo của câu chuyện".
- **Chuyện**: không ai viết. Là đường đi ngược trong sổ, do bộ chọn nhặt ra, do ngữ pháp kể lại.

```
đồng hồ → hàng đợi → luật (đọc trạng thái, gieo, ghi trạng thái) → sổ sự kiện → bộ chọn → lời kể
                         ↑____________ trạng thái mới ___________|         ↘ dòng gói sang phần vẽ
```

## 2. Mô hình dữ liệu
Dữ liệu trần: không hàm, không tham chiếu vòng. `structuredClone` là chụp được, `JSON` là lưu được.

| Thứ | Giữ gì | Điểm đáng nói |
|---|---|---|
| **Người** | 7 tính nết, 4 nhu cầu, căng thẳng, sức khoẻ, men rượu, độ nghiện, học vấn, tay nghề, việc đang làm | Đúng **một** trong bốn chỗ `at` (nơi), `trip` (đường), `unit` (xe cứu hộ), `scene` (hiện trường) khác -1. Nhờ vậy không thể ở hai nơi |
| **Tính nết** | số 0..1, kèm `trBy`: chuyện nào nặn ra | Bị bỏ bê lúc nhỏ → nóng tính lúc lớn → đánh nhau. Truy được qua 20 năm |
| **Ký ức** | tối đa 8, mỗi cái trỏ tới một sự kiện, vui hay buồn, nhạt dần | Vừa tạo căng thẳng, vừa là nguyên nhân khi căng thẳng đẩy ai đó làm bậy |
| **Quan hệ** | hai chiều riêng: quen, mến, rung động, sự kiện cuối làm đổi hẳn | A yêu B mà B không yêu A. Tối đa 64 người, đầy thì quên người nhạt nhất |
| **Hộ** | tiền, bếp, xe, vì sao túng | Tiền chung một nhà |
| **Nơi** | loại, mét thứ mấy trên đoạn đường nào, ai đang ở, hư hại, đóng tới bao giờ | Tự rao việc làm được (`Offer`) như đồ vật của The Sims |
| **Tổ chức** | chỗ làm, ca, lương, quỹ, lòng oán của thợ | Chỗ trống nhớ **vì sao trống**: người chết để lại việc cho người khác |
| **Đội cứu hộ, vụ việc** | trạng thái đội, ai trực, vụ cần gì, đã cử gì | Mục 4 |
| **Hồ sơ vụ án** | thủ phạm thật, ai thấy | Công an chỉ biết điều nhân chứng biết, nên bắt nhầm được |

```ts
interface Person {
  id: number; name: string; sex: 0 | 1; born: number; died: number;
  mom: number; dad: number; kids: number[]; spouse: number; lover: number; hh: number;
  tr: Traits; trBy: Partial<Record<Trait, number>>;          // tính nết, và chuyện đã nặn ra nó
  need: Needs; stress: number; health: number; drunk: number; addict: number;
  org: number; post: number; edu: number; exp: number; jobEv: number;
  at: number; trip: number; unit: number; scene: number;     // đúng một cái >= 0
  act: Act; ta: number; te: number;                          // đang làm gì, từ, tới (giây)
  rel: Map<number, Rel>; mem: Memory[]; appts: Appt[];
}
interface Ev {
  id: number; t: number; k: string; who: number[]; at: number; // vai chính đứng đầu
  by: number[];                                                // nguyên nhân, cái chính đứng đầu; tối đa 4
  why: [tag: string, mult: number, ev: number][];              // hệ số đã đẩy xác suất lên, và do sự kiện nào
  x: number; n: string; kin: string;                           // số đo, chi tiết, quan hệ với vai chính của nguyên nhân
}
```

## 3. Bộ sinh sự kiện
### Một luật gồm bốn phần
```ts
O.base(0.0005 * km * risk)               // điều kiện và rủi ro nền
 .by(1 + 150 * say * say, 'drunk', buổiNhậu)   // hệ số, tên, sự kiện gây ra
 .by(trờiBão ? 4 : 1, 'storm', cơnBão)
 .tr(p, 'brave', 0.6 + 0.9 * p.tr.brave);      // tính nết: nguyên nhân là chuyện đã nặn ra tính ấy
if (roll(w, p.id, R.crash) < O.p) emit(w, 'crash', vai, nơi, O.why());
```
**Cùng một dòng vừa tính xác suất vừa ghi lý do**, nên lời giải thích không thể lệch với luật. Hệ số nào nhân từ 1,15 trở lên mới được kể. Không hệ số nào đủ mạnh thì ghi thẳng là "rủi ro", không bịa.

- **Vai** lấy từ người đang thật sự ở đó: tai nạn đụng ai là do lúc ấy ai đang đi trên đoạn đường ấy.
- **Ghi sổ trễ**: buổi nhậu thường không vào sổ. Chỉ khi nó dẫn tới chuyện thì mới chép lại, đúng giờ nó đã diễn ra. Cách này áp dụng cho nhậu và lần gặp đầu tiên; sổ nhỏ mà vẫn truy được gốc.
- **Hậu quả** luôn là đổi trạng thái: thêm ký ức, mất tiền, trống việc, nhà cháy, đường chặn.

### Vì sao tổ hợp không cạn
1. Luật nối với nhau **qua trạng thái**, không qua tên nhau. Mỗi trạng thái (căng thẳng, túng, thù, chỗ trống) có nhiều luật ghi và nhiều luật đọc.
2. Chuyện truyền qua **người khác**: chết → bạn thân đau buồn → nhậu → đâm xe → người thứ ba gãy chân → mất việc.
3. Tính nết, quan hệ, vị trí, giờ giấc đổi liên tục nên cùng một luật cho ra vai và lý do khác nhau.
4. Mỗi thế hệ có người mới, và tính nết của họ do đời cha mẹ nặn ra.

**Nói cho đúng**: "vô tận" chỉ đúng với chuỗi dài và chi tiết. Chuỗi 2 mắt chỉ kể loại sự kiện thì gần cạn sau vài chục năm (bảng ở `REPORT.md`). Muốn thêm chất mới thì phải thêm loại sự kiện hoặc thời kỳ.

### Chống lặp
- Trong mô phỏng: miễn dịch sau bệnh, ký ức nhạt dần, việc vừa làm thì nhu cầu đó đã đầy.
- Trong bộ chọn: khung đã kể thì bị chia điểm, một vai chính chỉ lên bảng một lần, một loại cao trào tối đa hai chuyện.

### Chống loạn: chỉ dùng hồi tiếp có thật
| Nguy cơ | Cái kìm lại |
|---|---|
| Dân sập hay phình | Trống việc và còn nhà thì có người dọn tới; thất nghiệp lâu, mất nhà thì đi. Nhà ở có hạn |
| Ai cũng chết | Cấp cứu, giường bệnh, miễn dịch, đóng cửa khi có dịch; dân giận vì cứu trễ thì toà thị chính mua thêm đội |
| Ai cũng giàu hay nghèo | Dư nhiều thì tiêu nhiều; trợ cấp, lương hưu, bạn giúp; lương theo quỹ của chỗ làm |
| Ai cũng yêu một người | Mỗi người một gu cố định theo cặp, chỉ yêu người hay gặp, đã có đôi thì gần như khoá |
| Dây chuyền thù hận | Tù, dọn nhà, lòng mến kéo về giữa, làm lành |

Không có "đạo diễn" thả biến cố từ trên trời như RimWorld. Gốc từ ngoài chỉ có thời tiết, thị trường và mầm bệnh.

## 4. Sự cố nhiều bên
Một vụ việc (`Incident`) có vị trí, người bị nạn, và **cần** bao nhiêu đội mỗi loại. Không có kết cục định trước.

1. **Phải có người thấy**: người trong nhà gần đó còn thức, người đi ngang. Không ai thấy thì không ai gọi.
2. **Phải báo được**: có điện thoại thì 40 tới 120 giây; thời trung cổ thì chạy bộ tới nơi.
3. **Phải còn đội và có người trực**: hết đội thì ghi `nounit`, trỏ tới vụ đang giữ đội đó, hay tới chuyện làm trống chỗ. Không ai trực thì gọi người nghỉ ca, họ phải tự đi tới trạm.
4. **Phải đi hết quãng đường**: tìm đường trên đồ thị, đoạn bị chặn thì vòng.
5. **Thời gian quyết định**: mỗi vết thương có giờ chết nếu không ai cứu (nặng 0,6 là chừng 130 phút, nặng 0,9 là 15 phút). Đội tới thì giờ đó lùi lại, chở tới viện mới dừng.

Máy trạng thái của đội: `idle → go → work → carry → back`. Cùng khung này chạy cho tai nạn, cháy, đánh nhau, đột quỵ, án mạng, bắt người. Dịch và bãi công không có hiện trường nên là trạng thái của thành phố và của tổ chức.

## 5. Hai nhịp thời gian
**Vấn đề**: tai nạn 30 phút, đời người 75 năm, chênh nhau hơn một triệu lần.

**Cách làm: năm ngắn, ngày thật.** Một ngày vẫn 24 giờ và mọi thứ trong ngày đúng cỡ thật. Một năm chỉ có `YEAR_DAYS` ngày. Tuổi, học, sinh nở, mùa tính theo năm; ăn, làm, yêu, bệnh, tù tính theo ngày.

`YEAR_DAYS` đổi được; bản thử cân số ở 24. Nhóm `world` đề nghị 4. Chạy 5 seed, 40 năm, chỉ đổi đúng số này:

| Một năm | Dân, trung bình ba đoạn | Tuổi trung bình ba đoạn | Đám cưới mỗi 10.000 dân mỗi năm | Giới hạn đạt |
|---|---|---|---|---|
| 4 ngày | 331 → 309 → 268 | 34 → 39 → 43 | 14 | 3/6 |
| 8 ngày | 318 → 314 → 291 | 34 → 36 → 38 | 46 | 3/6 |
| 12 ngày | 320 → 317 → 314 | 33 → 36 → 37 | 63 | 5/6 (10% giàu nhất giữ 77%, trần 75%) |

Năm càng ngắn thì càng ít ngày để gặp nhau và yêu, nên dân già rồi co lại. **Đề nghị 12**: một năm bằng hai tuần, mỗi mùa ba ngày, chỉ cần chỉnh nhẹ phần tiền. Muốn xuống 4 thì phải chỉnh lại nhịp yêu, cưới, sinh, chưa làm.

| Tốc độ | 1 giây thật | Một năm 12 ngày | Thấy gì |
|---|---|---|---|
| Xem kỹ | 15 giây | 19 giờ | xe cứu thương chạy, người chạy ra xem |
| Thường | 1 phút | 4,8 giờ | một ngày của một người |
| Nhanh | 8 phút | 36 phút | nhịp thành phố, đêm ngày |
| Tua | 1 giờ | 4,8 phút | một đời 75 năm trong 6 giờ |
| Nhảy | tính nhanh hết sức | xem tốc độ ở `REPORT.md` | "10 năm sau", kèm tóm tắt |

- **Tự chậm lại** khi bộ chọn thấy chuyện đáng xem hay người đang theo gặp chuyện. Đây là việc của người xem, mô phỏng không biết.
- Đổi tốc độ **không đổi lịch sử**, vì tốc độ chỉ là gọi `run(w, giờ)` xa hay gần (đã kiểm: chạy vụn từng phút hay một mạch đều ra cùng mã băm).
- **Chạy sẵn trước khi vào trang**: 20 năm (năm 12 ngày) cho 1.000 người mất 6,8 giây ở máy này, chừng 34 giây ở điện thoại. Không để người xem chờ: phát sẵn vài bản lưu đã nén, hoặc chạy tiếp ở nền.
- **Nhìn trước**: mô phỏng chạy trước phần vẽ vài giờ thì máy quay kịp tới nơi **trước khi** xe đâm, mà không cần báo trước cho ai. [giấy]

## 6. Mức chi tiết: ai cũng tính như nhau
**Quyết định: không tính thưa.** Lý do:
1. Tính thưa theo camera làm lịch sử đổi theo chỗ đang nhìn, phá giả định 1 và 4.
2. Không cần: hàng đợi khiến mỗi người chỉ tốn chừng hai chục việc mỗi ngày.

Mô phỏng không hề nhận vị trí camera. Có người xem hay không đều ra cùng mã băm (đã kiểm).

Khi nào phải nghĩ lại: từ khoảng 3.000 người ở điện thoại lúc tua 1 giờ mỗi giây trở lên (chừng 33 ms mỗi giờ mô phỏng, có lúc giật). Khi đó hạ dân số theo máy lúc **tạo ván**, không hạ giữa chừng.

Phần vẽ thì được tự do bớt chi tiết theo camera, miễn là lấy từ đúng người đó.

## 7. Thời kỳ là dữ liệu
Một thời kỳ là một object `Era`. Lõi tìm nơi theo **thẻ** (`heal`, `law`, `booze`, `make`...), không biết "bệnh viện" hay "tu viện".

| Là dữ liệu | Là lõi |
|---|---|
| Nơi, nghề, ca, lương, số chỗ, giờ mở | Hàng đợi, đi lại, chọn việc |
| Xe: tên, tốc độ, giá, độ nguy hiểm | Quan hệ, ký ức, tính nết |
| Cứu hộ: tên đội, tốc độ, số người, chuẩn bị bao lâu | Máy trạng thái cứu hộ |
| Bệnh: lây, ủ, chết | Lây lan, giường bệnh, đóng cửa |
| Luật: tuổi lớn, tuổi hưu, ly hôn được không, mức tù | Vụ án, nhân chứng, bắt nhầm |
| Báo tin: gọi điện hay chạy bộ | Ai thấy, ai báo |
| Tuổi thọ, y thuật, họ tên, lễ hội, chữ để kể | Bộ chọn chuyện, ngữ pháp |

Đã kiểm: hiện đại, trung cổ, và một thuộc địa quỹ đạo thử cắm thêm bằng dữ liệu, không sửa dòng lõi nào.

**Giới hạn**: luật chỉ có ở một thời (nô lệ, đấu trường, xe tự lái phạm lỗi) vẫn cần một luật mới. Luật mới là một file cộng một dòng ở `sim.ts`, và có dòng số ngẫu nhiên riêng nên không xê dịch luật cũ. Chuyển thời kỳ **giữa ván** (thành phố lớn lên từ trung cổ tới tương lai) thì chưa làm. [giấy]

## 8. Chọn chuyện hay
Không viết mẫu tìm chuyện, vì mẫu chỉ tìm ra thứ mình đã nghĩ tới. Chấm mỗi sự kiện theo chuỗi nguyên nhân của nó:

`điểm = nặng × đa dạng × liền mạch × lạ × đảo chiều × nhiều nguyên nhân`

- **Nặng**: độ nặng của kết và các mắt trước, mắt xa giảm dần.
- **Đa dạng**: số loại khác nhau trên số mắt. Bệnh lây 30 người liền không thành chuyện hay.
- **Liền mạch**: bao nhiêu mắt có chung một người.
- **Lạ**: số bit bất ngờ của từng cặp "nguyên nhân → hệ quả" so với chính ván này (ý của *Select the Unexpected*).
- **Đảo chiều**: vui thành buồn hay ngược lại.

Bộ chọn chỉ đọc sổ, không sửa gì, nên đổi công thức không đổi lịch sử.

**Yếu**: nó thích cái chết và chuyện dài. Chuyện ấm áp nhỏ (được bạn cho tiền, làm lành) hay bị chìm. Nên có ngăn riêng cho chuyện vui khi làm thật.

## 9. Lưu, nạp, tua lại
- **Cùng seed cùng thời kỳ ra cùng lịch sử.** Số ngẫu nhiên là hàm băm của (seed, ai, luật, lúc nào), không có bộ sinh số chạy ngầm. Lõi chỉ dùng `+ - * / sqrt imul floor`, vì `exp`, `log`, `sin` không bắt buộc ra cùng bit giữa các trình duyệt.
- **Lưu**: `pack(w)` ra JSON. 1.000 người sau 10 năm là 14 MB, gzip còn 3,3 MB; sau 40 năm là 26 MB, vì giữ cả người đã mất và cả sổ. Cất ở IndexedDB, không phải localStorage (trần chừng 5 MB). Chơi hàng trăm năm thì phải cắt sổ cũ: giữ sự kiện còn được ai nhớ hay còn là nguyên nhân của chuyện mới. [giấy]
- **Tua lại** [giấy, mới có lưu và nạp]: giữ một ảnh chụp mỗi năm, muốn về lúc nào thì nạp ảnh gần nhất rồi chạy tới. Ảnh cũ thì bỏ bớt, còn mỗi 10 năm một cái; mất hết thì chạy lại từ seed.
- **Rủi ro**: đổi một luật là đổi cả lịch sử. Bản lưu phải kèm số phiên bản; ván cũ mở bằng ảnh chụp, không bằng seed.
- Đã kiểm: V8 (Node) và JavaScriptCore (Safari) ra **cùng mã băm** ở 4 ván. Chưa kiểm Firefox, chưa kiểm trên điện thoại thật.

## 10. Giao diện cho phần vẽ
Mô phỏng ở Web Worker. Nhóm `render` xin cả chặng thay vì vị trí từng khung: đúng với cách `proto/core/feed.ts` đang làm.

```ts
/** Worker → màn hình, một lần lúc vào trang hay khi nhảy thời gian */
interface Snapshot {
  t: number; seed: number; era: string; map: CityMap;
  people: { id: number; name: string; sex: 0 | 1; born: number; hh: number; look: number; // look: hạt giống quần áo, dáng
            at: number; spot: number; act: Act; trip: number }[];
  places: { id: number; kind: string; name: string; edge: number; off: number; side: 1 | -1; cond: number; fire: number; shut: number }[];
  trips: Go[]; units: { id: number; help: Help; base: number; state: UnitState; inc: number }[];
  weather: Weather; scenes: Scene[];
}
/** Worker → màn hình, dòng liên tục. Giờ là giây mô phỏng */
type Msg =
  | Go
  | { k: 'in'; t: number; p: number; at: number; spot: number }   // vào nhà, ngồi chỗ nào
  | { k: 'act'; t: number; p: number; act: Act; until: number }   // đổi việc tại chỗ
  | { k: 'end'; t: number; p: number }                            // mất, hay rời thành phố
  | { k: 'ev'; ev: Ev; score: number }                            // sự kiện, để kể và để máy quay chọn
  | Scene;
interface Go { k: 'go'; id: number; t0: number; t1: number; who: number[]; mode: 'walk' | 'ride' | 'unit'; car: number; unit: number;
               e0: number; o0: number; e1: number; o1: number; nodes: number[]; act: Act }  // cả lộ trình; vẽ tự nội suy
interface Scene { k: 'scene'; id: number; t: number; kind: Incident['kind']; edge: number; off: number; size: number; open: boolean; hurt: number[]; cars: number[] }
/** màn hình → Worker */
type Ask = { k: 'run'; until: number } | { k: 'jump'; until: number } | { k: 'who'; p: number } | { k: 'why'; ev: number }
         | { k: 'best'; from: number; to: number; n: number } | { k: 'soon' } | { k: 'save' };
```

- Trên dây là `Int32Array`, chuyển quyền sở hữu nên không chép. Số byte đo được ở `REPORT.md`.
- Người đi bộ bị chặn giữa đường (tai nạn) thì chặng cũ bị huỷ bằng một `act` tại hiện trường.
- Bên vẽ có cùng `CityMap` và cùng hàm `along`, nên `{x, z, giờ}` mà `render` xin suy ra được tại chỗ.
- **Còn thiếu so với yêu cầu của `render`** [giấy]: chỗ ngồi trong nhà (`spot`), vị trí xe từng 0,2 giây để thấy phanh và nhường nhau, đèn từng cửa sổ. Bản thử coi nhà là một điểm và xe là vận tốc đều. Đèn suy ra được từ `act` của người trong nhà.
- **`world` xin "Sắp tới"**: có sẵn trong hàng đợi (cưới, sinh, ra tù) và lịch hẹn, chưa viết hàm gom. [giấy]

## 11. Bản đồ
Bản thử dùng lưới tự vẽ trong `core/city.ts`. Mô phỏng chỉ cần: nút, đoạn (hai đầu, dài), và mỗi nơi nằm ở mét thứ mấy trên đoạn nào. `CityMap` của nhóm `art` có đủ (`edges`, `doors[].lane`, `doors[].ls`), nên thay bằng một hàm chuyển là xong. Khi chuyển phải đổi thẻ: `tavern → booze`, `worship → pray`, `depot → tow`, `farm`/`factory`/`workshop → make`.

## 12. Chưa làm
- Chính trị, tội phạm có tổ chức, tôn giáo, nghệ thuật, thú nuôi, du khách.
- Tin đồn sai lệch khi truyền: mới có "biết hay không biết", chưa có "biết sai".
- Trò chuyện có nội dung. Hai người gặp nhau chỉ đổi số, không có câu nói.
- Xây nhà mới khi thành phố lớn lên. Số nhà cố định từ đầu, chỉ có dựng lại nhà cháy.
