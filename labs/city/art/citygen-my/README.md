# Bộ sinh bản đồ cảng Đông Bắc

Thành phố cảng lớn từ làng 600 người năm 1700 tới 2.500 người có tháp hơn 45 tầng, trên cùng một mạng đường. Luật chung và cách gọi hàm: `../citygen/README.md`. Bản cũ không bị sửa.

Ảnh `anh/`: `tren-hat8.jpg`, `nghieng-hat8.jpg` (năm chặng), `trong-nha.jpg` (thang máy, nhà gạch, nghị viện). Vẽ lại: `./ve-anh.sh 8 27`.

## Kết quả
`./check-all.sh 2`, 31/12/2026, 58/58 phần đạt (`check-output.txt`):
- 983/983 thành phố không lỗi, dựng lại ra đúng bản đồ cả 983. 143 hạt (từ 2001) chưa dùng lúc chỉnh.
- 122/122 phép cố ý phá bị bắt, có đủ bến, biểu tượng, buýt, ô đậu, nhà cao.
- Lượt trước hỏng 5 hạt, lọt 1 phép phá; đã sửa.
- Sinh một thành phố: giữa 0,15 tới 0,54 giây, máy đang bận.

## Đổi gì so với bản cũ
| Chỗ | Mới |
|---|---|
| `Building` | `sub`: `row`, `frame`, `tower` hoặc tên biểu tượng. `floors` để vẽ, **`real` là số tầng có phòng**, `deck` tầng ngắm cảnh. `rise` cao một tầng (đừng lấy `FLOOR[thời]` nữa), `base` nền cao |
| `Kind` | thêm `station`, `stadium`, `landmark` |
| `NavNode.lift` | đi thang máy; `len` = 12 m chờ + 0,5 m mỗi mét cao. Đồ vật mới: `lift` |
| `Edge` | `park` 2,2 m nằm trong `road`; `walk` tính từ vỉa tới mép lô, tim lối đi lấy bằng `footOf` |
| `Block` | `rank` 0, 1, 2 là khu tháp; `held` giữ cho biểu tượng; vùng `pier` |
| `CityMap` | bỏ `wall`; thêm `shore`, `piers`, `marks`, `stops`, `buses`; `water[0]` sông, `water[1]` biển |
| Việc cho `civic` | `{op:'mark'}`, `{op:'pier'}`, `{op:'bus'}`; `Need` thêm `towers`, `marks`, `piers`, `buses`, `pave` |
| `street.ts` | `slots(m)` ô đậu xe, `busPath(m, tuyến)` đường xe chạy và chỗ dừng |

Kiểu nhà của mẫu trung tâm chọn từ `sub`, `kind`, `phase`, `w`, `d`, `floors`, `rise`, `seed`; không cần thêm trường.

## Khác thiết kế của `art`
- Ba thời chung một lưới dải ô, thay cho lục giác, chữ nhật và quạt: khu tháp, sân bóng luôn đủ đất, phố chính luôn liền một mạch để buýt chạy.
- Bậc thềm nằm trong lô, không lấn vỉa hè.
- Khu đỉnh nhận dần 1, 2, 3 nhà cao theo chặng; nhà 12 tầng thời hơi nước nhường đất cho tháp hiện đại.
- Không đậu xe ở khúc phố gãy góc: đuôi buýt quét vào.

## Tự chê
- Ngoại ô còn nhiều chung cư gạch xen nhà gỗ, vì phải đủ căn cho 2.500 người.
- Cổng Đôi thường khuất sau cụm tháp khi nhìn từ biển.
- Bẻ lái buýt gấp nhất 43 độ (đo 122 thành phố); ngưỡng 48 là số `render` ước, chưa phải số xe thật.
- Bản đồ mới giữ chỗ cho tàu, buýt và người đợi; ai đi, đi lúc nào là việc của `sim`.
