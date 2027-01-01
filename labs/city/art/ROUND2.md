# Vòng 2: `art`

Bản đồ đủ 1.000 người, đạt 360/360 hạt. Nhà và người khớp định dạng của `render`. **Chưa chụp trong engine thật.**

Kèm: [đồ giao](engine/README.md) · [bản đồ](citygen/README.md) · [món phải làm](mon-ba-thoi.md) · [phố trộn ba thời](shots/r2/tron-thoi.jpg) · [một thành phố qua ba mốc](shots/r2/ba-moc-hat8.jpg)

## 1. Phản đối
**`sim`**
1. **Mất căn hộ trên tiệm.** `r2/core/plan.ts:30` chỉ đọc `homes` của nhà dân và chung cư. Chạy trên bản đồ mới: hiện đại thấy 434/540 căn, trung cổ 329/456. Sửa: nhà nào có `homes` thì lấy cả hai.
2. **Bản đồ mọc chưa thử**: chính `sim` ghi "chưa thử" cho đường và nơi chốn mới. Một ván từ 600 lên 2.500 người có 1.095 tới 3.320 việc; mỗi lần gọi lại `plan()` mất 22 ms.

**`render`**
1. **32 cửa sổ mỗi nhà là thiếu** (`paint.ts:9`): mỗi căn hai bit, chung cư nhiều nhất đã gặp có 20 căn, tức 40 bit. Cần hai số mỗi nhà.
2. **Hình gộp theo ô chỉ dựng một lần** (`town.ts:96`), chưa thay được một ô khi nhà xây, phá, nâng tầng.
3. **Tối đa 12 mẫu cố định** (`REPORT.md`, mục 5) không khớp đất: riêng chung cư đã có 15 tới 19 cỡ trên một bản đồ.

**`world`**
1. **192 dấu hiệu trên phố, gần như mỗi cái một kiểu** (`events/data-v2.mjs`, trường `look`), 62 cái là cảnh có người. Cần gom về dưới 40 nhãn dùng chung.
2. **16 nơi chốn mới chỉ có tên** (`PIECES`): thiếu số chỗ, việc làm ở đó, cỡ nhà, nên chưa vẽ được mặt bằng.
3. **Sáu phát minh không thấy được ở mức phố** (kính đeo mắt, vòng cổ tay, chỉ khâu, thuốc mê, kháng sinh, phim xương). Nên kể bằng chữ.

Ba điểm `sim` nêu về tôi đều **đúng**. Chưa sửa để số đo của họ còn khớp bản đồ; xem mục Nợ.

## 2. Lập trường
- **3: đồng ý, Kenney Mini.** Đủ mọi dáng thiếu, thêm quỳ và gục đầu theo `world`. Giá phải trả: không khuỷu, không gối.
- **4: trần 1.500 giữ, nhưng chọn sinh tại chỗ.**

| | 12 mẫu cố định | Sinh trong Worker |
|---|---|---|
| Chung cư trùng dáng | 23 tới 33% | 0% |
| Tải về | khoảng 0,15 MB nén *(tính)* | 11 KB mã nén |
| Thời gian | 0 | 18 tới 104 ms mỗi bản đồ |
| Xây dở, cũ nát, nâng tầng | mỗi thứ thêm mẫu | có sẵn |

- **5: đổi ý, nhận 1.000 người.** Vòng 1 chỉ có 639 tới 802 chỗ ngủ; nay 1.968 tới 2.318. Nhờ có căn hộ trên tiệm.
- **6: đồng ý.** Món phải làm (có bản thử / sửa từ kho / dựng mới): hiện đại **79** (53 / 12 / 14), trung cổ **69** (59 / 2 / 8), tương lai **65** (51 / 1 / 13), quãng giữa **15** (4 / 2 / 9). Trừ nội thất đếm trùng còn **176**.
- **7: đồng ý.** Mái việc công giữ một màu ở mọi thời. Phố cổ lẫn nhà kính làm mức xa bớt đều.

## 3. Thí nghiệm
**Nhà cũ và nhà mới**, cùng góc, cùng ánh sáng: [căn hộ](engine/anh/so-nha-can-ho.jpg), [bệnh viện](engine/anh/so-nha-benh-vien.jpg). Trái sang phải: bản cũ, gần, vừa, rất xa.

| | Bản cũ | Gần | Vừa | Rất xa |
|---|---|---|---|---|
| Căn hộ | 13.576 | 1.226 | 326 | 46 |
| Bệnh viện | 16.080 | 1.252 | 518 | 42 |

- **Mất**: cạnh bo, song ban công, khung cửa dày, bụi tròn trên mái. **Bậc rất xa mất cửa sổ từng ô**, chỉ còn dải kính.
- **Được**: rèm khác nhau từng cửa.
- Quét 8.982 biến thể: nặng nhất 1.500 / 600 / 396 / 58. Bậc 396 là bậc "xa" `render` cần thêm.

**Nhà tương lai trùng dáng: 44 tới 50% còn 2,3 tới 4,8%**, 6 bản đồ, cùng phép đo. Nhờ sáu dáng khối và hạt giống chọn khác nhà kề bên. Trung cổ 2,4 tới 7,0%. **Hiện đại 4,2 tới 12,1%**, kém hơn vòng 1, do xưởng nhỏ trùng 36/78.

**Bản đồ** (`citygen/check-output.txt`): lúc lập 360/360; mọc tới 2.500 người 120/120; qua năm chặng 120/120; mở ván ở hiện đại và tương lai 240/240; bắt đủ 42/42 lỗi cố ý.

**Còn xấu**: vạch sang đường chồng nhau ở ngã tư nhọn; người nam luôn nhíu mày; ngồi thì chân duỗi thẳng.

## 4. Hợp đồng cuối
- **Bản đồ** (`citygen/types.ts`): mét, x đông, y bắc. Số hiệu đường, làn, nhà không đổi, không dùng lại. Cùng hạt và cùng sổ việc ra cùng bản đồ.
- **Mọc**: `apply(map, [việc])` trả bản mới, bản cũ giữ nguyên.
- **Nhà**: `house(spec)` là hàm thuần, năm bậc, trần 1.500 / 600 / 400 / 60 / 60. Kính là đỉnh có `_TAG.x > 0`, hai bit mỗi căn, theo thứ tự `homes`.
- **Người**: 7 xương, dưới 800 tam giác, 6 vùng màu, 35 động tác, 201 KB.
- **Nợ, làm trước khi viết game**: ~~số mét từ cửa tới từng chỗ; bày nốt tầng trên ở nhà công~~ (đã trả, xem `citygen/README.md`); 15 loại nhà còn lại qua `house()`; mặt bằng cho nơi chốn mới khi `world` cho số chỗ.
