# Báo cáo nhóm `render`

**Làm được, còn dư ngân sách.** Bản thử vẽ 144 ô phố, 1.123 nhà, 3.000 người, 400 xe, zoom liền từ cả thành phố xuống vỉa hè. Nặng nhất **2,8 ms** một khung ở `high`, 1920 x 1080, Apple M5 (ngân sách chung: 5 ms). **Chưa thử trên điện thoại thật**: đó là rủi ro lớn nhất.

Ảnh: [bốn mức zoom, 10 giờ và 21 giờ 30](shots/bon-muc-zoom.jpg) · [phim zoom theo chân một người](shots/zoom-theo-chan.mp4) · [một người ở sáu mức zoom](shots/mot-nguoi-sau-muc-zoom.png) · [căn mở mái ban đêm](shots/nha-mo-dem-tang-2.png).
Phụ lục: [research.md](research.md), [design.md](design.md), [so-do.md](so-do.md).

## 1. Quyết định đề xuất
1. **Người: nướng xương vào texture, tự viết, không thêm thư viện.** 3.000 người hết 0,10 ms CPU; 12 clip chỉ 195 KB.
2. **Một người giữ nguyên quần áo ở mọi mức zoom.** Rất xa thì còn hai tam giác nhưng vẫn đọc đúng màu của người đó, không có người giả.
3. **Nhà ở xa gộp theo ô phố.** 1,74 ms so với 3,57 ms khi vẽ từng nhà.
4. **Không `PointLight` nào.** Đèn đường là một ảnh sáng nhìn từ trên; cửa sổ là 32 bit mỗi nhà, sáng khi có người ở nhà.
5. **Mô phỏng gửi cả chặng đi kèm giờ, không gửi vị trí từng khung.** Tua mấy lần cũng đúng chỗ. Xe gửi ảnh chụp 5 lần một giây mô phỏng.
6. **Tua trên 8 lần thì người đi thành vệt mờ** đúng màu áo; người đứng, ngồi vẫn rõ.
7. **Mỗi lúc mở mái một căn**, cắt nghiêng để tường gần thấp, tường xa cao. Thêm 2 lệnh vẽ, 6,4 nghìn tam giác.
8. **Giữ ngân sách chung**, không xin thêm.

## 2. Bằng chứng
Đều là số **đo** bằng mã cuối. 3.000 người, 400 xe, 1920 x 1080, ban ngày, ms mỗi khung:

| Zoom | `high` | `medium` | `low` | Lệnh vẽ `high` | Nghìn tam giác `high` |
|---|---|---|---|---|---|
| Cả thành phố | 2,82 | 1,89 | 1,90 | 16 | 242 |
| Khu phố | 2,65 | 1,69 | 1,61 | 29 | 176 |
| Con phố | 2,44 | 1,43 | 1,59 | 23 | 77 |
| Vỉa hè | 2,67 | 1,35 | 1,48 | 22 | 64 |

Bảng 1.000 và 3.000 người, `--dpr` 1 và 2, ba mức ở [so-do.md](so-do.md): cao nhất 2,72 ms, 32 lệnh vẽ, 242 nghìn tam giác. Từ 1.000 lên 3.000 người gần như không thêm ms.

| Phép đo khác | Kết quả |
|---|---|
| CPU cập nhật và gửi lệnh vẽ, 3.000 người | 0,30 tới 0,36 ms; giả CPU chậm 6 lần: 1,3 tới 1,6 |
| Zoom 0 → 1 → 0, nhịp 60 Hz | 721 khung, không khung nào trễ |
| Zoom, vẽ hết sức | giữa 2,0 ms. **Khung chậm nhất 19,2 ms**: khung đầu tiên sau khi mở trang. Các lượt sau tối đa 4,7 |
| Ban đêm, 1280 x 720, `high` | 1,27 tới 1,61 ms; mở mái 1,35 |
| Tốn nhất | che khuất `ao` 0,47; nhà gộp 0,42; mặt đất 0,37 |
| Mở trang lần đầu | đứng dài nhất 247 ms (cho phép 300) |
| Đổi bậc chi tiết | ép mọi vật ở ranh đổi cùng lúc: tối đa 0,40% điểm ảnh lệch mạnh |
| Tải về | 1,49 MB, gzip 0,86 MB |
| Bộ nhớ | hình 34 MB, JS 94 tới 98 MB, 16 shader |
| WebKit | 9 cảnh ngày và đêm x 3 mức, không lỗi (không đo được tốc độ) |
| Trượt chân | khoảng 8% lúc bàn chân sát đất |

**Chạy lại**, ở gốc worktree `__REPO__`:
```bash
PORT=5411 SERVER_PORT=5412 NO_HMR=1 pnpm exec vite --bypass-lock
B=http://localhost:5411
games/city/tools/bench.sh $B /tmp/soi chuan     # còn: cost, night, layers, parts, open
node games/city/tools/measure.mjs $B cpu        # còn: cpu --slow 6, zoom, pace, mem, pop <thư mục>, film <file.mp4>
node games/city/tools/bake.mjs                  # nướng lại model, cần ~/git/game-assets-raw/kaykit
```
Mở xem: `http://localhost:5411/games/city/dev-city.html?n=3000&m=400`. Cuộn để zoom, kéo để đi, chuột phải để xoay, bấm vào người để theo, bấm vào nhà để mở mái, `N` ngày đêm, `T` cho giờ trôi, `+` `-` tua, `1` tới `4` nhảy mức zoom.

`games/city/node_modules` là liên kết tạo tay vì không sửa file khoá; dọn thì xoá `games/city`.

**Chỗ xấu, nói thẳng**
- Cả thành phố như bàn cờ, viền cắt phẳng xuống cỏ. Người chỉ cao 2 tới 5 điểm ảnh nên chưa thấy "đang sống"; ban đêm toàn mái xanh, ít thấy cửa sổ sáng.
- Đêm ở con phố và vỉa hè sáng đều như chiều muộn, chưa ra vũng đèn đường.
- Tám mẫu nhà lặp lại lộ rõ. Mặt hông và lưng nhà trống trơn.
- Người mặc áo trung cổ, đầu to; váy rỗng khi nằm; ai nằm cũng hơi nổi trên nệm.
- Nhà hạ thấp để lộ người trông như bị bẹp; cây thì chưa hạ nên vẫn che người.
- Đèn giao thông không đổi màu. Người xuyên qua nhau, qua trụ cứu hoả, một số cắt góc nhà.
- Người trong căn mở mái ngồi chỗ do phần vẽ tự gán, tầng nào cũng hiện cùng những người đó.
- Chưa làm: mưa, tuyết rơi, cháy, khói, đồ cầm tay, chuyển thời kỳ, mô phỏng trong Worker.

## 3. Đã loại
| Phương án | Vì sao |
|---|---|
| `SkinnedMesh` mỗi người (cách repo đang dùng) | Mỗi người một lệnh vẽ và một bộ chạy hoạt hình |
| InstancedMesh2 (MIT) | CPU vẫn tính xương, tải lên khoảng 5,8 MB một khung *(tính, chưa chạy)* |
| three-vat (MIT) | Gần giống cách đã chọn nhưng mới vài tháng, 5 sao *(đọc)* |
| Impostor cho nhà | Nhà bản xa chỉ 38 tới 94 tam giác, không lời *(phán đoán)* |
| Phòng giả sau kính | Trái giả định 4 |
| Mờ mép (`tilt`) | Làm nhoè nửa thành phố ở z = 0 |

## 4. Rủi ro lớn nhất
1. **Điện thoại.** Chưa biết multi-draw và đọc texture xương trong vertex shader chạy ra sao trên iPhone; GPU iPhone từng sập vì một shader (issue #35). Biết sớm: mở trang thử với `q=low` trên một iPhone và một Android tầm trung **trước khi viết game thật**. Đường lui: 1.500 người, bỏ bậc 0.
2. **Model của nhóm `art` nặng hơn KayKit**, hoặc kính không tách mảnh: mất đèn cửa sổ và chuyển bậc êm. Biết sớm: cho một nhà của họ chạy qua `bake.mjs`.
3. **Mức cả thành phố chưa kể được chuyện.** Cần lớp báo hiệu từ nhóm `world`.

## 5. Cần từ nhóm khác
**`sim`**
- Khi ra khỏi cửa hoặc đổi ý: `{ id, path: Float64Array /* x, z, giờ tới */, act, yaw, seat }`, giờ tính bằng giây mô phỏng.
- Người trong nhà: `{ id, house, floor, spot, act }`. Mô phỏng giữ chỗ ngồi, nằm.
- Xe, 5 lần một giây mô phỏng: `x, z, yaw, v` và cờ phanh, còi, đèn. Trên x60 chỉ gửi mật độ theo đường.
- `lit: Uint32Array`, một số mỗi nhà, tối đa 32 cửa sổ có đèn; toà lớn chia nhiều số.
- Danh sách việc (`act`) đóng kín, để chọn clip.

**`art`**
- Nhà: gốc giữa đáy, mặt tiền +Z, kính là mảnh rời, dưới 1.500 tam giác, tối đa 12 mẫu mỗi thời kỳ dưới 1 MB. Kèm mặt bằng trong nhà và chỗ ngồi, đứng, nằm.
- Người: cùng bộ xương KayKit, dưới 2.000 tam giác, vùng màu tách theo da, tóc, áo, quần, giày.
- Bản đồ: nhà, đường, vỉa hè, đèn, chia sẵn theo ô khoảng 44 m. Tránh lưới vuông đều.

**`world`**: người xem cần nhận ra điều gì ở z = 0, và mức tua tối đa.

## 6. Lát cắt đợt đầu
Một thời kỳ hiện đại, 12 x 12 ô, 1.500 người của mô phỏng thật chạy trong Worker; zoom, theo chân, mở mái, ngày đêm, một vụ cứu thương trọn vẹn.

| Nghiệm thu | Ngưỡng |
|---|---|
| ms ở 1920 x 1080, M5 | `high` 4, `medium` 3, `low` 2,5 |
| Lệnh vẽ, tam giác | 45, 280 nghìn |
| iPhone và Android tầm trung, `low` | từ 30 khung/giây, 10 phút không mất hình |
| `measure.mjs pop` | dưới 0,5% điểm ảnh lệch mạnh |
| Theo một người qua đủ mức zoom | cùng số hiệu, quần áo, việc với mô phỏng |
| Mở trang | đứng dài nhất dưới 300 ms, tải dưới 1,5 MB |
