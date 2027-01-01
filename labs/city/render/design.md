# Thiết kế phần vẽ

Chỗ nào có ở bản thử thì ghi **[có]**, chưa làm thì ghi **[giấy]**. Mã ở `games/city/client/src/` của worktree `city-render-spike`. Số đo ở `REPORT.md`.

## 1. Một trục zoom, không có "màn hình" riêng
Cả camera chạy theo một số `z` từ 0 tới 1. Quãng cách đổi theo cấp số nhân (840 m xuống 15 m) nên cuộn chuột lúc nào cũng thấy nhanh như nhau. **[có]**

| z | Người xem thấy | Cách | Góc chúc | Nhà | Người | Xe |
|---|---|---|---|---|---|---|
| 0 | Cả thành phố | 840 m | 60° | bậc 3, gộp theo ô | 2 tam giác, phóng to 1,7 lần | bậc 2 |
| 0,33 | Khu phố | 222 m | 54° | bậc 2 và 3, gộp theo ô | 2 tam giác hoặc bậc 2 | bậc 1, 2 |
| 0,66 | Con phố | 59 m | 42° | bậc 0, 1, từng nhà | bậc 1, 2 | bậc 0, 1 |
| 1 | Vỉa hè, trong nhà | 15 m | 26° | bậc 0 | bậc 0 | bậc 0 |

- Cuộn vào chỗ đang trỏ. Bấm vào người thì theo chân, bấm vào nhà thì mở mái. **[có]**
- Theo chân thì camera tự xoay về phía lòng đường so với ô phố. Nhà nào vẫn chắn giữa camera và chỗ đang nhìn thì tự hạ còn 7% chiều cao trong 0,35 giây, hết chắn thì mọc lại, bóng giữ nguyên. **[có]**
- Ở z = 0 góc chúc 60° chỉ thấy mái: ban đêm gần như mất hết cửa sổ sáng. Nên hạ còn 45 tới 50°. **[giấy]**
- Mặt cắt gần, xa và sương đều tính từ quãng cách, nên độ sâu đủ mịn ở mọi mức. **[có]**
- Bóng đổ: một bản đồ bóng, vùng phủ theo quãng cách, đổi theo nấc 1,25 lần và bắt vào lưới điểm để mép bóng không bò. Xa hơn 150 m vẽ lại hai khung một lần. **[có]**

## 2. Đổi bậc mà không thấy nhảy
| Vật | Bậc (tam giác) | Ranh |
|---|---|---|
| Nhà | 0: 435 tới 1.333; 1: 166 tới 439; 2: 108 tới 261; 3: 38 tới 94; bóng: 10 tới 42 | 72, 180, 330 m, tính theo ô phố |
| Người | 0: 1.900; 1: 620 tới 860; 2: khoảng 130; 3: 2 | cao 100, 34, 13 điểm ảnh |
| Xe | ba bậc | dài 120, 34 điểm ảnh |

Bốn luật rút ra từ lúc làm, luật nào cũng từng sai rồi mới sửa:
1. **Bậc thấp phải giữ mọi thứ tương phản cao**: cửa sổ, sọc mái hiên, bậu cửa, vạch đường. Mất dáng thì không ai thấy, mất sọc trắng đỏ thì thấy ngay.
2. **Màu trung bình phải bằng nhau** giữa hai bậc. Màu nằm ở đỉnh, lấy trung bình theo diện tích.
3. **Vạch sơn tan dần vào mặt đường** theo quãng cách, tan hết rồi mới bỏ hình.
4. Ranh lên và ranh xuống lệch nhau 6 tới 8% để không nhấp nháy.

Kiểm bằng `measure.mjs pop`: ép mọi vật nằm sát ranh (±6%) đổi bậc cùng lúc rồi đếm điểm ảnh. Lần đầu lệch mạnh 3,75% màn hình, sau khi sửa còn tối đa 0,40%. Chưa cần chuyển mờ dần; nếu sau này cần thì làm bằng chấm lưới trong 0,25 giây.

## 3. Người
- **Danh tính đi cùng ở mọi bậc [có]**: tóc, da, áo, quần, giày đọc từ một texture 8 x số người, theo số của người đó. Hai tam giác ở xa vẽ đầu, áo, quần bằng công thức nhưng vẫn đọc đúng texture ấy, và chân vẫn vung theo nhịp bước. Zoom vào người áo tím từ 840 m thì ra đúng người áo tím.
- **Hoạt hình [có]**: 12 clip nướng 20 khung một giây vào texture 60 x 407, 195 KB. Trộn hai clip trong 0,22 giây khi đổi việc. Bốn dáng người, mỗi dáng một lệnh vẽ ở mỗi bậc.
- **Nhịp chân theo quãng đi thật**, không theo đồng hồ. Dáng đi của KayKit chỉ hợp 0,66 m/s nên trộn 18% dáng chạy để sải chân đủ dài cho 1,15 m/s. Lúc bàn chân sát đất, chân lùi chậm hơn thân tiến khoảng 8%.
- **Việc đang làm** chọn clip: đứng, nói, ngồi, nằm, làm việc, vui, nhặt, ngã. Thêm một việc là thêm một dòng ở `bake.mjs` và khoảng 16 KB.
- Đồ cầm tay (túi, ô, bình tưới): một lưới lặp riêng gắn vào ma trận bàn tay, đọc cùng texture. **[giấy]**

## 4. Trong nhà
- Mở khi người xem bấm vào nhà, hoặc khi người đang theo chân bước vào. Mỗi lúc một căn. **[có]**
- Vỏ nhà thật bị cắt theo mặt nghiêng: tường phía người xem còn 0,5 m, tường xa còn 3,1 m, mặt cắt tô đậm. Mở trong 0,7 giây. Chọn được tầng.
- Trong là phòng khách, bếp ăn, phòng ngủ. Người trong nhà vẫn do lớp đám đông vẽ, chỉ nhận chỗ ngồi, đứng, nằm. **Chỗ hiện do phần vẽ tự gán; bản thật phải do mô phỏng gán.**
- Giá: 2 lệnh vẽ và khoảng 5 nghìn tam giác. Nhà lớn (trường, bệnh viện, nhà máy) cần mặt bằng riêng từ nhóm `art`. **[giấy]**

## 5. Ngày đêm, đèn, thời tiết
| Thứ | Cách | Giá |
|---|---|---|
| Nắng, trời, sương | Bảng 8 mốc giờ, nội suy. Nắng tắt dần tới 0 rồi trăng mới lên nên bóng không nhảy hướng **[có]** | Ảnh trời dựng lại mỗi 7 phút trong game |
| Cửa sổ | 32 bit mỗi nhà, mỗi bit một cửa sổ, texture 64 x 64. Sáng khi có người của căn đó ở nhà **[có]** | Một lần đọc mỗi đỉnh |
| Đèn đường | Nướng một lần thành ảnh 1024 x 1024 nhìn từ trên, vật nào cũng đọc, tắt dần theo độ cao **[có]** | Một lần đọc mỗi điểm ảnh, không `PointLight` nào |
| Đèn pha, đèn hậu, đèn phanh | Mặt đèn tự sáng, cộng một mảng sáng trên đường **[có]** | 1 lệnh vẽ |
| Đèn ưu tiên | Đỏ và xanh luân phiên 1,5 lần một giây mỗi màu, cộng quầng 9 m. Đúng bằng ngưỡng an toàn 3 lần một giây, đừng nhanh hơn **[có]** | Chung lệnh với đèn pha |
| Tuyết | Phủ trắng mặt hướng lên, một số từ 0 tới 1 **[có]**. Phủ 100% thì mất đường: dừng ở 0,6 và chừa lòng đường | Gần 0 |
| Mưa, tuyết rơi | Vệt trong hộp đi theo camera, chỉ khi z > 0,5; xa thì chỉ đổi màu trời và độ bóng mặt đường **[giấy]** | 1 lệnh |
| Cháy, khói | `particles.ts` của core, tối đa 6 đám gần; xa thì một cột khói hai tam giác. Sáng hắt cộng vào bản đồ sáng **[giấy]** | 2 lệnh |

Bẫy: `PointLight` phải tạo đủ từ đầu, thêm hay bớt giữa chừng là hình đứng tới 3 giây. Thiết kế này không dùng cái nào nên không dính.

## 6. Mô phỏng sang màn hình
- **Người gửi cả chặng, không gửi vị trí [có]**: lúc ra khỏi cửa, mô phỏng gửi các điểm gãy kèm giờ tới. Phần vẽ tự tính chỗ đứng ở giờ bất kỳ. Tua mấy lần cũng đúng chỗ, không xuyên nhà, và chỉ có dữ liệu khi có người đổi ý. Bị cắt ngang (tai nạn, gặp người quen) thì gửi chặng mới.
- **Xe gửi ảnh chụp 5 lần một giây mô phỏng [có]**: nội suy Hermite theo vị trí và vận tốc.
- **Mô phỏng ở Web Worker [giấy]**: vẽ trễ 0,2 giây mô phỏng so với ảnh chụp mới nhất.

| Tốc độ | Người | Xe |
|---|---|---|
| x1 tới x4 | Dáng đi chuyển dần sang chạy, nhịp khớp đất **[có]** | Như thường |
| x4 tới x8 | Chạy, nhịp chặn ở 2,6 bước đôi một giây, trượt nhẹ **[có]** | Như thường |
| x8 tới x60 | Người đang đi thành vệt mờ dài tối đa 5 m, đúng màu áo; người đứng, ngồi vẫn rõ **[có]** | Nên thành vệt đèn **[giấy]** |
| trên x60 | Chỉ còn vệt; đèn cửa sổ phải lọc chậm 0,5 giây kẻo nhấp nháy **[giấy]** | Mật độ theo đường thay cho từng xe **[giấy]** |

Người đang theo chân thì không cho tua quá x8; quá thì tự nhả camera về mức con phố.

## 7. Chuyển thời kỳ [giấy]
1. Mỗi thời kỳ một bộ: `city.glb`, `people.glb` cùng khuôn, tối đa 1 MB sau nén. Bộ xương và `people.bin` dùng chung.
2. Mây hoặc sương phủ kín khoảng 1,5 giây ở z = 0. Trong lúc đó tải, dựng, `pipe.guest(...)` cho shader mồi xong, rồi mới đổi.
3. Mọi vật liệu giữ nguyên nên không có shader mới. Hình cũ thì `dispose()` sau khi mây tan; kiểm bằng `renderer.info.memory` phải về đúng số cũ sau 5 lần đổi.
4. Dựng hình gộp theo ô phải chia ra nhiều khung, hoặc làm trong Worker.

## 8. Ngân sách đề nghị
Ngân sách chung (5, 4, 2,5 ms; 60 lệnh vẽ; 280 nghìn tam giác) **đủ dùng, không xin thêm**. Mức riêng cho game này, máy M5, 1920 x 1080:

| | `high` | `medium` | `low` | Điện thoại (`low`) |
|---|---|---|---|---|
| ms một khung | 4 | 3 | 2 | 16, phải đo trên máy thật |
| ms CPU cập nhật người, xe | 0,5 | 0,5 | 0,5 | 3 |
| Lệnh vẽ | 45 | 40 | 35 | 35 |
| Nghìn tam giác | 280 | 260 | 250 | 150: người và nhà bậc 3 nhẹ hơn, 1.500 người |
| MB tải một thời kỳ | 1,5 | 1,5 | 1,5 | 1,5 |
| MB hình trên GPU | 60 | 60 | 60 | 35: không giữ bậc 2 gộp sẵn |

Phần thừa so với số đo là để dành cho mưa, cháy, đồ cầm tay, và nhà cửa nhiều kiểu hơn của nhóm `art`.
