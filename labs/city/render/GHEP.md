# Bản ghép thử: mô phỏng thật điều khiển thành phố

**Mở ngay:** http://127.0.0.1:5421/games/city/dev-live.html (17:24, giờ đông nhất).
**Vụ say rượu:** `?t=2232210`, bấm chuyện đầu tiên lúc 20:10. Phim 84 giây: `ghep/vu-say-ruou.mp4`; chuỗi Vì sao: `ghep/vi-sao.jpg`.

Đủ sáu mục. Lõi `07ea2ee42294` chép lúc 21:21, không sửa dòng nào; seed 1 sau 24 ngày ra `114e8bad27c01d5a`.

## Bằng chứng (mã cuối, log ở `ghep/do/`)
| Kiểm | Kết quả |
|---|---|
| Đúng chỗ, 200 người × 20 lúc | 3.841/4.000 lượt lệch dưới 0,5 m |
| – trong nhà | 3.534 lượt, đúng nhà cả; lệch 0 m là so nút của lõi, chưa phải chỗ vẽ (đính chính ở vòng 6) |
| – đi bộ | 305 lượt, nhiều nhất 0,41 m |
| Thẻ người khớp hình | 2.400/2.400 |
| Khung hình ở Dừng, 1×, 4×, 16×, cả lúc zoom | 2.519 khung, dài nhất 16,8 ms; luồng vẽ tối đa 1,2 ms |
| Nặng nhất, 1080p | 17 lệnh; `high` 190, `medium` 143, `low` 121 nghìn tam giác |
| Chrome, WebKit | ba mức ban ngày, `high` và `low` ban đêm: 0 lỗi |
| Chạm, kéo, zoom hai ngón, phím | đạt |

Máy bận (tải 42); mốc `dungeon/3` cũng 16,8 ms.

## Chưa đạt
- **158 lượt lệch quá 0,5 m**: 106 người ở công viên (tới 14 m, vì lõi chỉ có một điểm cho cả công viên) và 52 người ngồi xe.
- **Xe tới trễ hơn lõi**: giữa 22 m, 10% trễ trên 124 m. Lõi cho xe chạy đều 9 m/s; trên hình xe phải nhường, rẽ chậm. Xe cứu thương trong phim trễ 2 phút thành phố.
- 196 chuyến xe: không quệt người, 11 lần quệt xe khác, đa số ở ngã rẽ.
- **Chưa thử trên điện thoại thật.**

## Tự chê
- Phố vắng: đông nhất khoảng 360 trên 1.107 người ở ngoài, trưa khoảng 80.
- Xe đỗ hiện ra rồi tan đi: bản đồ chưa có chỗ đậu.

## Cần quyết
1. `sim` tính giờ xe theo khoảng 6 m/s thay vì 9, rẻ nhất để khớp hình.
2. `sim` cho công viên nhiều chỗ đứng, chỗ ngồi.
3. Dáng `nu6` đội khăn trùm đã rơi trúng người lái xe say. Tạm bỏ tới khi lõi có tín ngưỡng từng người.
4. `narrate.ts` có hai lỗi chữ, phần vẽ đang vá tạm: "Start." chưa dịch; "được đưa tới ở bệnh viện".

## Việc sau
Chính trị, kinh tế, xây phá, dòng thời gian, hai thời kia, bản đồ mới, tiếng, câu kể của `world`.

## Chạy lại
`games/city/tools/live-*.mjs --base http://127.0.0.1:5421` (`live-tay.mjs` nhận thẳng địa chỉ; `live-the.mjs` chỉ chạy ở cổng 5411). Ảnh: `ghep/may-tinh.jpg`, `ghep/dien-thoai.jpg`. Chưa commit.

---

# Vòng 6: đêm, cháy, mưa, trong nhà

Cùng link. **Vụ cháy:** `?t=7596300`, chờ 2 giây rồi bấm chuyện đầu tiên. **Mưa:** `?t=2289600`. **Tuyết:** `?t=3067200`.
Phim: `ghep/vu-chay.mp4` (49 giây), `ghep/vu-say-ruou.mp4` (84 giây, quay lại). Ảnh cùng giờ, cùng góc: `ghep/truoc-sau-*.jpg`; riêng hiện trường trên điện thoại đổi góc cho lọt khung.

1. **Đêm:** vệt sáng ở hiện trường, đèn ưu tiên hắt xuống đường, viền sáng cho xe sẫm. Không thêm đèn nào.
2. **Cây che:** gốc, tán, bóng tan cùng nhau, chỉ cây đang chắn.
3. **Trong nhà:** người không có ghế đứng quanh bàn, quầy.
4. **Thời tiết, cháy:** lửa, khói, vòi nước, mưa, tuyết, đường ướt, đều theo lõi.
5. **Màu nhà tạm** theo bảng của `skyline`; dáng nhà giữ nguyên.

| Kiểm bằng mã cuối (`ghep/do/v7-*`) | Kết quả |
|---|---|
| Đúng chỗ (mốc 3.841) | 3.841/4.000, 0 lượt sai nhà |
| Người đứng trong 24 lượt mở mái | chồng nhau 52 → 0 trên 100 người; không ai sai phòng |
| `film.mjs`, cháy và đèn ưu tiên | không HỎNG, 0 nháy |
| Nặng nhất, 1080p | 17 lệnh, chưa kể hậu kỳ; `high` 208, `medium` 158, `low` 122 nghìn tam giác (trần 60; 800, 450, 250) |
| Cháy dưới mưa, 1× và 16× | dài nhất 24,5 ms, không khung nào quá 33 ms (tải máy 27) |
| Chrome, WebKit | ba mức; ngày, đêm, mưa, tuyết, cháy: 0 lỗi |

**Đính chính:** phép "đúng chỗ" so với nút của lõi, không so chỗ vẽ, kể cả vòng trước. Lõi dồn người không có ghế vào một điểm sát cửa; tôi vẽ họ cách điểm đó 1,2 m (giữa), xa nhất 4,2 m. Trừ hết 130 lượt đứng kiểu này thì còn 3.711/4.000.

## Sửa thêm khi soi phim
- Xe cứu hộ nhận lệnh về từng nhảy 12,6 m xuyên xe cảnh sát; nay đánh lái vượt.
- Người mặc đồng phục đứng xa bị trắng toát, mất mũ; nay đúng màu, cả ở `dev-city.html`.

## Chưa đạt
- Nhà hàng 34 người vẫn chật: 20 người không có ghế.
- Lửa của vụ quay nhỏ: lõi chỉ cho cỡ 0,12. Chưa quay vụ lớn.
- 196 chuyến xe vẫn 11 lần quệt xe khác.
- Chưa thử trên điện thoại thật.

## Cần quyết
1. `sim` cho nhà hàng, quán nhiều chỗ đứng, như công viên. Có rồi thì bỏ phần tự tản.
2. `art` có bộ người mới lúc 22:59 (27 động tác). Chưa ghép vì ngoài đề.

---

# Vòng 7: trẻ em, động tác, bản đồ cảng

- Mô phỏng thật: http://127.0.0.1:5421/games/city/dev-live.html
- Bản đồ cảng: http://127.0.0.1:5421/games/city/dev-city.html?map=cang&phase=3 (`phase` 0 thuộc địa tới 4 tương lai; `&h=21` là đêm)

1. **Trẻ em:** xét tuổi dưới 16. 24 ngày thành phố có 7 trẻ qua đời: 0 lần lên bảng, 0 dấu trên phố (bản cũ lọt 12 dòng). Vì sao đi qua chuyện đó chỉ còn một câu, không nút. Trong 24 ngày không có trẻ bị đánh, nên nhánh này chỉ thử bằng sổ dựng sẵn.
2. **Động tác:** bộ 22:59 của `art` đã cắm, mặt không còn vệt đỏ ở 3, 6, 10 m. Người ăn, làm việc, nằm, quỳ cứu, khiêng cáng, cầm vòi đúng việc.
3. **Bản đồ cảng:** đủ năm chặng, nhà và cầu treo của `skyline`, phần còn lại của tôi.

| Kiểm bằng mã cuối (`ghep/do/v8-*`, `v9-*`) | Kết quả |
|---|---|
| Đúng chỗ (mốc 3.841) | 3.853/4.000 |
| Cả cảnh, nặng nhất, `high`/`medium`/`low` | 448 / 340 / 209 nghìn (trần 800 / 450 / 250) |
| Phần nền của tôi | 150 / 85 / 49 nghìn (trần 180 / 100 / 60) |
| Lệnh vẽ | tối đa 24 (trần 60) |
| Buýt, chặng 2, 3, 4, mỗi xe ít nhất hai vòng | bánh leo vỉa 0,00 m, chạm xe đậu 0, thân chờm vỉa tối đa 0,21 m |
| Chrome (năm chặng), WebKit (chặng 0, 3) | 0 lỗi |

Đo 84 chỗ mỗi mức, 2.500 người, 400 xe. **Chưa đo ms:** tải máy 21 tới 35.

Ảnh ở `ghep/`: `truoc-sau-tre-em`, `truoc-sau-dong-tac`, `cang-hien-dai`, `cang-thuoc-dia`, `cang-ba-chang-con-lai`, `cang-nhin-ra-bien`, `cang-cau-treo`, `cang-mo-mai`.

## Tự chê
- Phố cao tầng dừng đột ngột ở ruộng, chưa có vùng ngoại ô.
- Sân giữa các khối nhà là bê tông trống.
- Ở `low`, thuyền biến mất khi nhìn cả thành phố.
- Bãi cỏ chung giống nhau ở cả năm chặng.
- Chưa thử trên điện thoại thật.

## Đang chờ
- `art`: bảy động tác còn thiếu, nhiều nhất là ngủ ngồi. Đã nhắn.
- `sim`: lõi chặn chuyện trẻ em, nhiều chỗ đứng trong quán. Có thì bỏ hai phần tạm.
- `sim`: lõi chạy trên bản đồ cảng, để `dev-live.html` chuyển sang.

---

# Vòng 8: quanh thành phố, giao diện xem, lõi thật trên bản đồ cảng

- **Mô phỏng thật, máy quay tự tìm chuyện:** http://127.0.0.1:5421/games/city/dev-live.html
- **Năm chặng, bốn mùa:** http://127.0.0.1:5421/games/city/dev-city.html?map=cang&phase=3&mua=2 (`phase` 0 tới 4; `mua` 0 xuân tới 3 đông)

1. **Quanh thành phố:** đồi rừng theo mùa, ruộng viền tường đá, đầm mặn, đảo, đường ray. Sân sau, bãi cỏ chung đổi theo chặng. `low` còn thuyền.
2. **Giao diện:** máy quay tự tìm chuyện, lời hai vế lấy từ sổ của lõi, hồ sơ và gia đình ba đời, tìm người và phố, theo tối đa 8 người.
3. **Lõi của `sim` trên bản đồ cảng** đã vào `dev-live.html`.
4. **Bộ 29 người, 42 động tác của `art`:** người bị thương nhẹ được dìu ra xe. Người áo vàng khiêng cáng đúng là thợ kéo xe; nay chọn cứu thương, cứu hoả, rồi cảnh sát.

| Kiểm bằng mã cuối (`ghep/do/v14-*`) | Kết quả |
|---|---|
| Hình khớp lời kể, 20 cảnh liên tiếp | 20/20 máy tính, 20/20 điện thoại |
| Cảnh gần có vế hai | 29/29 |
| Đúng chỗ (mốc 3.853/4.000) | 3.928/4.000, 0 lượt sai nhà |
| Trẻ em qua đời: bảng và dấu (5 em), lời kể (6 em) | 0 lần lọt |
| Trang sống, `high`/`medium`/`low` | 446 / 273 / 153 nghìn tam giác, tối đa 27 lệnh vẽ |
| Bản đồ cảng, 2.500 người, 400 xe | 483 / 359 / 239 nghìn; phần nền 175 / 98 / 59 (trần 180 / 100 / 60) |
| Trượt chân đi, chạy | 0 tới 1% |
| Phím, chạm, màn hình ngang | đạt |
| Chrome, WebKit | 0 lỗi (bản đồ cảng trên WebKit: ba chặng) |

**Chưa đo ms:** tải máy 20 tới 35. Nhịp lúc quay phim: điện thoại 0/5.521 khung trễ; máy tính 31/5.419 khung trên 33 ms, dài nhất 50.

Ảnh, phim ở `ghep/`: `tu-quay-may.mp4`, `tu-quay-dien-thoai.mp4`, `cang-bon-mua`, `cang-nam-chang-truoc-sau`, `cang-san-bai-co`, `song-tren-cang`, `nguoi-29`.

## Chưa đạt
- Máy quay bay vẫn lướt qua tường nhà khoảng 1 trên 1.000 khung (trước là 5).
- Đồ trong nhà còn kiểu đồ chơi, chờ `skyline`.
- Chưa thử trên điện thoại thật.
- Lõi chưa có vụ trẻ bị đánh: chỉ thử bằng sổ dựng sẵn.

## Đang chờ
- `sim`: đôi hẹn hò chỉ ngồi cạnh nhau 236 trên 922 lượt.
- `art`: gấu áo `gai3` răng cưa.
- `skyline`: đồ trong nhà theo thời.
