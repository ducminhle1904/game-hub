# Vòng 2: `world`

Kèm: [mười chuyện kể lại](r2/10-chuyen.md) · [loại phải thêm, theo thứ tự](them-luat.md) · [danh mục v2](events-v2.md) · [người xem](viewer.md) · [một trang](onepager.md).

## 1. Phản đối
**`sim`**
1. **Ảnh chụp quá nặng để kéo dòng thời gian**: 1.000 người là 2,23 MB nén dù đã bỏ sổ, 50 nấc là 112 MB. 81% là bảng quan hệ (`proto/core/types.ts:18`); làm tròn và xếp theo cột thì cả bộ còn chừng 50 MB.
2. **Tù quá nhiều**: 24% người lớn từng ngồi tù trong 40 năm, một nửa số lần vì trộm vặt. Trộm lần đầu nên trả lại và làm công.
3. **Trẻ em chưa được chừa ra**: 5/152 vụ đánh nhau có người dưới 16.

**`render`**
1. **Chỉ mở mái nhà dân** (`REPORT.md:15`). Chuyện đáng kể xảy ra ở nhà 45%, trong công trình khác 45%, ngoài trời 10%.
2. **Chuyển thời bằng mây che rồi thay cả bộ** (`design.md:78`) trái quyết định mới: các thời đứng cạnh nhau, phải nạp theo món.
3. **Lướt một năm mỗi giây là 12 ngày đêm mỗi giây**, gấp bốn ngưỡng nháy an toàn. Đèn phải đứng yên.

**`art`**
1. **Quãng giữa chưa có hướng hình** cho 26 phát minh hơi nước và điện.
2. **Nhà tương lai trùng dáng 44 tới 50%** (`REPORT.md:27`): không nhận ra nhà người mình theo.
3. **Khung 7 xương**: 12 loại sự kiện cần dáng còn thiếu (ôm, bế, nằm, quỳ, gục đầu, loạng choạng), có cả hai ví dụ gốc.

## 2. Lập trường
- **1: đồng ý, chọn S = 30.** Ước mỗi người đi 480 m một ngày: mất 6,7% ngày; S = 60 mất 13%, sát trần.
- **2: đổi ý, nhận 12 ngày.** Ở 4 ngày dân co 331 còn 268.
- **7, 9: đồng ý.** Ở z = 0 phải nhận ra: chỗ đang có chuyện (tối đa 5 dấu), giờ trong ngày, phố vui hay buồn qua đèn, chỗ đang xây.
- **6: phải viết thêm** 253 loại sự kiện, mỗi loại hai câu:

| | Chung | Trung cổ | Quãng giữa | Hiện đại | Tương lai |
|---|---|---|---|---|---|
| Loại sự kiện | 188 | 22 | 5 | 16 | 22 |
| Câu kể | 376 | 44 | 10 | 32 | 44 |
| Tên người (đủ 80 mỗi giới) | | 116 | | 108 | 160 |
| Loại nơi chốn | | 4 | 6 | 1 | 19 |
| Tên quán, xưởng | | 21 | | 14 | 47 |
| Từ thay (xe, tiền, ngục) | | 12 | | 12 | 18 |

Luật có sẵn lúc bắt đầu (5, 8, 11) đã viết xong.

- **8: đồng ý sửa bộ chọn trước.** Mỗi bảng: **5 vui ấm** (ít nhất 2 vui trọn), **3 gay cấn, 2 buồn**, tối đa hai chuyện một đề tài.

| Mức che | Loại | Cách hiện |
|---|---|---|
| 0 | 247 | Hiện trọn |
| 1: chia tay, túng | 52 | Giữ khoảng cách |
| 2: đâm xe, cháy, mất người | 10 | Không máu; nhìn người tới giúp |
| 3: án mạng | 1 | Kéo rèm, chỉ kể một câu |

Trẻ em bị đánh, bị giết hay qua đời: không bao giờ lên bảng.

## 3. Thí nghiệm
**Bộ chọn** (4 seed, 40 năm, 320 chuyện mỗi cột):

| | Cũ | Mới | Mới, thêm 13 luật ấm |
|---|---|---|---|
| Vui ấm (vui trọn) | 22% (2%) | 50% (20%) | 50% (20%) |
| Có tù | 44% | 19% | 18% |
| Có ngoại tình | 7% | 3% | 5% |
| Cặp trùng quá nửa | 10 | 0 | 1 |

**13 luật ấm**: khung 2 mắt 125 lên 159, 3 mắt 242 lên 323; kết vui trong kho 24% lên 43%; cân bằng 5/6 lên 6/6.

**Đồ thị**: 10/27 loại buồn, căng chưa có đường về chuyện vui; sau 13 luật còn 2, sau 40 còn 0. Đầu danh sách: làm lành, trả ơn, quyên góp, chung tay dựng lại, tiệc gia đình.

**Kể lại 10 chuyện**: 127 chữ mỗi chuyện còn 59; 4,1 người có tên còn 2,5; 9,5 dấu ngoặc còn 0; hai chuyện trùng tên còn 0.

**Còn dở**: vài chỗ nhảy sang người lạ chỉ nối bằng "cũng vì chuyện ấy"; ngăn vui còn lẫn chuyện bị oan rồi được thả. Chưa ai ngoài nhóm đọc thử.

## 4. Hợp đồng cuối
- **Dữ liệu** `events/data-v2.mjs`, theo `civic/schema.ts`: 310 sự kiện, 26 vấn đề, 89 cách chữa, 24 luật, 79 phát minh. Điều kiện trỏ tới món, không tới thời. Bản `civic` đang chép đã cũ.
- **Kể**: tối đa 3 tên, 6 mắt, mỗi mắt một lý do (`r2/tell2.ts`). **Bảng** 5/3/2, chỉ đọc sổ (`r2/board.ts`).
- **Tốc độ**: 1× 30 giây, 8× 4 phút, tua 1 giờ, lướt tối đa một năm mỗi giây.
- **Đi vắng**: 2 giờ thật bằng một ngày, trần 12 ngày.
- **Dòng thời gian**: nấc ở mỗi thập niên và mỗi mốc.
- **Người đã mất** giữ tên, năm, nghề, nhà, họ hàng, ba chuyện nặng nhất.
