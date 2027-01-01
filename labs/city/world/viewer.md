# Trải nghiệm người xem

> **Vòng 2 (31/12/2026)**: năm 12 ngày, một thành phố đi từ thuộc địa tới tương lai, chọn được thời điểm xem. Bản cũ ở `r2/viewer-v1.md`.

Người xem không điều khiển ai. Việc của họ là **nhìn, tò mò, hỏi vì sao, rồi lo cho một người**. Bốn tấm ảnh đầu ở cuối file kể chung một chuyện: nhà máy đèn hết đơn hàng, Tuấn mất việc, uống, đâm phải Huy; Huy nằm viện gặp Lan; hai năm sau họ cưới. Tức là ví dụ 1 của người dùng *gây ra* ví dụ 2.

## Nhịp xem
| Khoảng | Người xem làm gì | Được gì | Vì sao làm tiếp |
|---|---|---|---|
| **30 giây** | Thấy một dấu lạ, chạm vào | Máy quay bay tới, một câu kể cho biết chuyện gì và với ai | Câu kể luôn hở một điều: "Minh lại về sớm hơn giờ tan học" |
| **5 phút** | Chạm "Vì sao xảy ra", lần ngược, rồi chọn theo một người trong đó | Một chuỗi có đầu có đuôi | Mục "Sắp tới" của người đó có việc chưa ngã ngũ |
| **Hôm sau** | Mở lại, xem người mình theo giờ ra sao | Tóm tắt lúc đi vắng, tối đa 5 dòng | Đứa trẻ hôm qua mới sinh nay đã biết đi |

**Phút đầu tiên**: thành phố nạp từ bản lưu sẵn có quá khứ, không chạy trước lúc nạp trang (`sim` đo 34 giây trên điện thoại cho 20 năm). Vào là có sẵn người nợ nhau, giận nhau. Máy quay rơi từ trời xuống đúng một người đang có chuyện dở. Không bảng hướng dẫn; ba câu nhắc hiện đúng lúc (chạm để theo, chạm để hỏi vì sao, chụm để lùi ra).

**"Sắp tới"** là lý do quay lại mạnh nhất, vì mô phỏng biết trước vài việc: đám cưới đã định, ngày sinh, phiên xử, hạn nợ. Chỉ nói *khi nào*, không nói *kết quả*.

## Bốn mức nhìn
Zoom liền một mạch, không màn chờ. Mức đổi theo bề cao vùng nhìn thấy; khoảng gối 15% để không nhấp nháy khi đứng ở ranh giới.

| Mức | Bề cao nhìn thấy | Thấy gì | Chữ và biểu tượng | Ẩn |
|---|---|---|---|---|
| **Thành phố** | trên 300 m | Khói, đèn, dòng xe, chỗ đông, màu tâm trạng từng phố | Tối đa 5 dấu cùng lúc: 1 lớn có chữ, 4 nhỏ chỉ hình. Người đang theo luôn có thẻ tên vàng | Từng người (gom thành chấm), tên phố |
| **Khu** | 80 tới 300 m | Từng xe, từng nhóm người, nhà sáng hay tối | Tên phố, tên nơi đang có chuyện | Tên người, trừ người đang theo |
| **Phố** | 15 tới 80 m | Từng người, tay cầm gì, đi với ai | Tên người trong chuyện, biểu tượng nhỏ trên đầu khi đang nói, yêu, giận. Người khác chạm mới hiện tên | Dấu của khu khác, trừ chuyện lớn (thành mũi tên ở mép) |
| **Trong nhà** | dưới 15 m | Mái và tường gần nhất mờ đi, thấy phòng và đồ | Không dấu nào, chỉ câu kể | Mọi thứ ngoài nhà tối lại |

Hai luật giữ lời hứa của game:
- **Một thẻ tên, một người, suốt đời.** Lùi ra còn một chấm rồi vào lại vẫn đúng người đó, đúng áo đó. Cities: Skylines 2 hỏng chỗ này và bị nêu đích danh (`market.md`, dòng 6).
- **Mức xa phải suy ra được từ mức gần.** Chấm đông ở công viên thì zoom vào phải có đúng đám cưới.

## Tìm chuyện
| Cách | Làm gì |
|---|---|
| **Bản tin** | 5 dòng, xếp theo độ đáng xem rồi mới tới giờ. Mỗi dòng một câu, chạm là bay tới. Người đang theo nằm hàng trên cùng, có chấm vàng khi có tin |
| **Dấu trên bản đồ** | Chỉ chuyện đang diễn ra. Xong thì dấu tắt, chuyện vào bản tin. Đỏ chỉ dành cho lúc có người cần cứu |
| **Theo một người** | Vòng vàng dưới chân, máy quay đi cùng, thẻ nhỏ nói đang làm gì và thấy sao. Theo tối đa 8 người |
| **Hồ sơ và gia phả** | Ba phần: người này là ai, chuyện đời, gia đình. Gia phả vẽ ba đời quanh người đang xem, chạm để đổi người ở giữa |
| **"Vì sao"** | Xem mục dưới |
| **Tìm** | Gõ tên người, tên phố |
| **Tự tìm chuyện** | Máy quay tự đi, xem mục dưới |

### "Vì sao chuyện này xảy ra"
- Câu hỏi ở trên, đọc xuống là lùi về quá khứ, nối bằng chữ "vì". Tối đa 6 nút; dài hơn thì gộp đoạn giữa thành "và 3 chuyện nữa".
- Mỗi nút một nguyên nhân **mạnh** (không có nó thì không xảy ra). Nguyên nhân **nhẹ** (mưa làm đường trơn) treo bên cạnh, nét đứt, tối đa 1.
- Chạm một nút để xem nó còn sinh ra chuyện gì khác. Từ đây người xem rẽ sang đời người khác.
- Gốc cùng phải là thứ hiểu được: "nhà máy hết đơn hàng", "Tuấn tính nóng". Không bao giờ kết bằng "ngẫu nhiên"; nếu gốc là may rủi thì nói thẳng "tình cờ đi ngang".
- Ảnh trong hồ sơ là ảnh chụp lúc xảy ra, chỉ có khi người xem đã ở đó. Vì vậy hồ sơ thành cuốn album của riêng mình.

### Máy quay tự động
Bật khi vào trang, và khi không ai chạm gì 20 giây. Chạm một cái là dừng ngay, không giật về.
1. Chọn chuyện theo điểm của `sim`; ưu tiên người đang theo, rồi tới chuyện nối với cảnh vừa xem.
2. Mỗi cảnh ít nhất 12 giây. Chuyện lớn thì ở lại tới khi ngã ngũ.
3. Không chiếu cùng một kiểu chuyện hai lần trong 4 cảnh.
4. Cứ 3 cảnh gần thì một cảnh lùi ra cả thành phố để thở.
5. Không tự tìm tới chuyện mức 3 (án mạng) hay chuyện trẻ em bị hại.
6. Người bật "giảm chuyển động" thì đổi cảnh bằng mờ dần, không bay.

## Chọn thời điểm
**Lần đầu vào**: một màn duy nhất, ba ngôi nhà trên cùng một dãy phố: Thuộc địa, Hiện đại, Tương lai. Chỉ vào nhà nào thì thành phố phía sau hiện ra ở thời đó, chạm là vào. Lần sau vào thẳng thành phố đang xem dở; muốn thành phố khác thì bấm vào đồng hồ.

Ba lựa chọn là ba **điểm xuất phát của cùng một thành phố**, không phải ba game. Vào ở Hiện đại vẫn có phố cổ, vẫn có họ lớn từ thời thuộc địa. Quá khứ trước lúc bạn tới chỉ có **sổ sử tóm tắt**: trên dòng thời gian nó là các ngôi nhà vẽ nét mờ, đọc được mốc nhưng không bay về xem được.

### Dòng thời gian
Bấm vào đồng hồ thì dãy phố hiện ra ở dưới (ảnh số 5).
- **Mỗi ngôi nhà là mười năm.** Cao thấp theo số dân, dáng nhà theo chặng: mái dốc, mái răng cưa có ống khói, nhà tầng, tháp. Nhìn một cái là thấy lúc nào thành phố phất lên, lúc nào tàn.
- **Biểu tượng trên nóc là mốc lớn.** Chỉ năm loại được lên: phát minh đầu tiên của một lĩnh vực, luật ra đời hay bị bỏ, đổi cách cai trị, tai hoạ làm mất trên 5% dân, dân gấp đôi. Nhắm chừng 20 mốc cho 300 năm; nhiều hơn thì giữ mốc có nhiều hậu quả nhất.
- **Kéo thì nhảy từng nấc**: đầu mỗi thập niên và mỗi mốc. Nấc nào cũng có ảnh chụp sẵn nên tới ngay. Muốn đúng một ngày ở giữa thì chạy tiếp từ nấc gần nhất.
- **Đang xem lại** thì đồng hồ đổi màu và ghi rõ; nút vàng đưa về hiện tại. Xem lại không đổi lịch sử, nên đi đâu cũng được, không có gì để làm hỏng.
- Phần chưa tới vẽ sọc. Chạm vào đó là bật chế độ lướt.

### Lướt lịch sử
Nhanh hết sức máy, trần **một năm mỗi giây**. Thứ cần xem là **thành phố**, không phải người:
- Người và xe ẩn hẳn, chỉ còn độ đậm của dòng đi lại trên đường. Nhà mọc, nâng, đổ; ống khói, rồi đèn, rồi mái vòm.
- **Ánh sáng đứng ở giữa trưa.** Một giây có 12 ngày đêm; để đèn chạy theo là nháy 12 lần mỗi giây, gấp bốn ngưỡng an toàn 3 lần ([WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)).
- Tới mốc thì chậm lại 2 giây, hiện tên mốc và người gây ra nó. Chạm là dừng ở đó.
- Nếu đang theo một họ, góc dưới có một dòng đếm đời: "đời thứ tư, thợ rèn".

| Cỡ | Một năm tốn (máy tính, điện thoại) | 300 năm |
|---|---|---|
| 1.000 người | 0,34 giây, 1,7 giây | 5 phút (trần 1 năm/giây), 8,5 phút |
| 3.000 người | 1,9 giây, 9,5 giây | 9,5 phút, 48 phút |

Tính từ số ms của `sim` vòng 1; máy bận thì tôi đo 0,94 giây mỗi năm ở 1.000 người. Vì vậy thành phố đông trên điện thoại nên lướt lúc rảnh rồi xem lại, hoặc phát sẵn vài thành phố đã đi trọn chặng.

### Gia phả nối các thời
300 năm là khoảng 12 đời. Vẽ hết thì không ai đọc.
- Mặc định ba đời quanh người đang xem, cộng **những người đáng nhớ** ở các đời trên, giữa họ là một nét ghi "bốn đời".
- **Ba sợi chỉ** chạy dọc cây, bật từng cái: nghề truyền đời, ngôi nhà cũ, món nợ hay lời thề cũ.
- Chạm một người đã mất là bay về thời của họ. Đây là đường đi tự nhiên nhất vào quá khứ.
- Người đã mất phải giữ: tên, năm sinh năm mất, nghề, nhà, cha mẹ, vợ chồng, con, ba chuyện nặng nhất đời kèm nguyên nhân. Cắt sổ tới đâu cũng không cắt phần này.

## Thời gian
Đi lại tính theo nhịp màn hình: ở 1× người đi 2,5 m, xe đi 9 m mỗi giây thật. Bảng dưới lấy **S = 30** (một giây thật bằng 30 giây thành phố), năm 12 ngày.

| Nút | Một giây thật bằng | Một ngày | Một năm | Dùng khi |
|---|---|---|---|---|
| **1×** | 30 giây | 48 phút | 9,6 giờ | Mặc định ở mức phố, trong nhà |
| **8×** | 4 phút | 6 phút | 72 phút | Mặc định ở mức thành phố, khu |
| **Tua** | 1 giờ | 24 giây | 4,8 phút | Xem một đứa trẻ lớn lên: 18 năm mất 86 phút |
| **Lướt** | tối đa 1 năm | | 1 giây | Xem thành phố lớn lên |

- **Vì sao S = 30**: một người lớn đi chừng bốn chặng 120 m mỗi ngày, tức 192 giây thật. Ở S = 60 đó là 13% ngày, sát trần 15% và vỡ ngay khi thành phố lớn thêm. Ở S = 30 còn 6,7%, thành phố rộng gấp đôi vẫn vừa. S = 20 thì một ngày dài 72 phút, không ai xem hết.
- **Bỏ nút ¼×.** Ở vòng 1 nó cần vì 1× quá nhanh. Nay 1× đã đúng nhịp mắt nhìn.
- **Nhịp chuyện**: `sim` đo chừng 10 chuyện lớn mỗi ngày với 1.000 người. Ở 8× là một chuyện mỗi 36 giây, vừa khớp vòng 30 giây.
- **Có chuyện lớn**: đang ở mức phố thì tự về 1×, xong thì trả lại tốc độ cũ. Đang tua thì chỉ dừng vì người mình theo. Tắt được.
- **Tua khi đang theo một người**: máy quay không chạy theo bước chân mà đứng ở nhà họ, thẻ tên cho biết đang làm gì. Nhờ vậy không cần khoá ở 8× như `render` đề nghị.

### Mở lại sau khi đi vắng
**Hai giờ thật bằng một ngày, tối đa 12 ngày: vắng một ngày là đúng một năm**, vắng một tuần cũng chỉ một năm. Đứa trẻ bạn theo lớn thêm một tuổi mỗi ngày bạn quay lại, và một đời người dài chừng hai tháng rưỡi ghé xem.

Trần này không đưa thành phố đi hết 300 năm (sẽ mất gần một năm ghé mỗi ngày), và không nên: đi vắng mà mất cả một thế hệ thì không ai dám thương ai. Đi hết chặng là việc của chế độ lướt, do người xem tự bật.

**Không có màn chờ**: mở ra ở đúng ngày bạn rời đi, rồi năm vừa rồi lướt qua trước mắt tới hôm nay (1,7 giây tính trên điện thoại ở 1.000 người, 9,5 giây ở 3.000). Sau đó là tóm tắt, tối đa 5 dòng: người đang theo; chuyện hôm trước bỏ dở nay ra sao; một thay đổi thấy được trên bản đồ; một việc sắp tới. Chạm dòng nào bay tới dòng đó. Không có quà điểm danh.

## Tác động nhẹ: để riêng, mặc định tắt
Người dùng nói rõ không chủ động chơi, nên đợt đầu **không có**. Nếu sau này muốn:
1. **Đặt tên** cho một đứa trẻ hoặc một quán. Chỉ đổi chữ, không đổi lịch sử. Nên làm đầu tiên, vì SimTower cho thấy đặt tên là đủ để gắn bó.
2. **Thả một thứ nhỏ**: một cơn mưa, một chiếc ví rơi, một lá thư. Có đổi lịch sử, nên tách thành bản lưu khác, có dấu "đã chạm tay".
3. Không đề xuất: ra lệnh cho người, cho tiền, cứu người. Vào tới đó là thành game khác.

## Điều khiển
| Việc | Chuột và phím | Chạm |
|---|---|---|
| Đi | Kéo chuột trái, WASD | Kéo một ngón |
| Lại gần, lùi ra | Lăn chuột (theo con trỏ), `+` `-`, phím 1 tới 4 nhảy mức | Chụm hai ngón; hoặc một ngón: **chạm đúp, giữ, kéo lên xuống** |
| Xoay | Kéo chuột phải, Q, E | Hai ngón xoay |
| Chọn, theo | Bấm; bấm đúp để theo luôn | Chạm; chạm lần nữa để theo |
| Lùi một mức | Esc | Nút tròn góc phải dưới |
| Dừng, đổi tốc độ | Space, `,` `.` | Thanh dưới cùng |
| Tự tìm chuyện | F | Nút vàng dưới cùng |
| Dòng thời gian | T, rồi mũi tên trái phải | Chạm đồng hồ, kéo dãy phố |
| Chuyện kế tiếp | Tab | Vuốt ngang trên thẻ |

Một tay trên điện thoại: mọi nút dùng thường xuyên nằm trong nửa dưới, chỉ đồng hồ và ô tìm ở trên. Nút nào cũng từ 44 điểm trở lên (WCAG 2.2 đòi tối thiểu 24, [nguồn](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). Tấm thẻ kéo được ba nấc: ló, nửa, đầy.

Trợ năng: đỏ và vàng luôn đi kèm hình; phố buồn màu lam phải có thêm đèn thưa hơn để người mù màu vẫn thấy.

## Năm tấm giao diện
Dựng bằng HTML (`ui/*.html`), nền là thành phố ghép từ KayKit City Builder (CC0) và người bằng khối đơn giản, **không phải hình của game**. Vẽ lại: `cd ui && node render-bg.mjs && node build.mjs`. Nút và thẻ viết bằng CSS thuần theo cỡ của core, chưa lấy từ bộ thành phần nào.

![Máy tính](ui/shots/_tat-ca-may-tinh.jpg)
![Điện thoại](ui/shots/_tat-ca-dien-thoai.jpg)

| Tấm | Máy tính | Điện thoại |
|---|---|---|
| Toàn thành phố | [1600x900](ui/shots/1-toan-thanh-pho-may-tinh.jpg) | [390x844](ui/shots/1-toan-thanh-pho-dien-thoai.jpg) |
| Phố, đang theo Lan | [1600x900](ui/shots/2-pho-theo-mot-nguoi-may-tinh.jpg) | [390x844](ui/shots/2-pho-theo-mot-nguoi-dien-thoai.jpg) |
| Sự cố lớn | [1600x900](ui/shots/3-su-co-lon-may-tinh.jpg) | [390x844](ui/shots/3-su-co-lon-dien-thoai.jpg) |
| Dòng thời gian (vòng 2) | [1600x900](ui/shots/5-dong-thoi-gian-may-tinh.jpg) | [390x844](ui/shots/5-dong-thoi-gian-dien-thoai.jpg) |
| Hồ sơ và nguyên nhân | [1600x900](ui/shots/4-ho-so-va-nguyen-nhan-may-tinh.jpg) | [390x844](ui/shots/4-ho-so-va-nguyen-nhan-dien-thoai.jpg) |

**Đã sửa sau khi mở ra xem** (hai lượt):
- Cây che kín nhân vật ở hai cảnh phố: máy quay thật phải tự làm mờ vật chắn giữa ống kính và người đang theo.
- Trên điện thoại câu kể đè lên chính người đang theo: chuyển lên trên, dưới đồng hồ.
- Cột bốn mức nhìn che người ở giữa cạnh trái: hạ xuống góc dưới; điện thoại bỏ hẳn, thay bằng một nút lùi ra.
- Nút "Tự tìm chuyện" xuống dòng, chân dung bị cắt đỉnh đầu, hồ sơ trống nửa dưới: đã sửa.

**Còn thấy yếu**: chữ "vì" lặp năm lần, có thể bỏ nếu người thử vẫn hiểu; đêm có đèn đỏ rất gắt, cần nhóm `render` giữ dưới ngưỡng nháy; chưa thử với người thật; mục "Sắp tới", màn tóm tắt, màn chọn thời điểm và gia phả nhiều đời mới có chữ, chưa vẽ. Nền tấm 5 vẫn là phố hiện đại, chưa phải phố thời hơi nước.
