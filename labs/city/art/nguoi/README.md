# Bộ người hiện đại, mức C

25 người: 6 nam, 6 nữ, 2 trai, 2 gái, 2 ông, 2 bà, và y tá, cảnh sát, cứu hoả, cứu thương, thợ. Giao ở `muc-c/`, đúng dạng `render/nguoi-c-dang-file.md`. Ảnh dưới đây vẽ bằng Blender.

## Năm điểm phải hết
| Điểm | Kết quả |
|---|---|
| Áo loang | Mảng loang cỡ 4 cm (độ sáng, thang 100): bản đầu 9,1, nay lớn nhất 3,2, giữa 2,0. Lệch sắc 0. Đo 20 thường dân, bốn màu |
| Tóc | Đổi được đen, nâu, hung, vàng, bạc. `toc` ghi màu hợp với da từng người |
| Da giả | Da thật của từng người mẫu, chỉ nhích sáng tối 0,92 tới 1,06 |
| Ít mặt | 25 mặt. Ở 6 m, cặp giống nhất lệch 8,4, cặp ở giữa lệch 19,9: không phải thay ai |
| Bộ nhớ | GPU ảnh 35,0 / 19,7 / 7,7 MB (trần 40 / 20 / 8). Tải 3,84 MB (trần 4) |

## Kiểm
`tools/kiem-c.sh`, khoảng 1 phút: động tác 25/25 (750 phép đo), mặt lưới 25/25, dạng file 215/215. Dựng lại từ đầu ra trùng từng byte cả 28 file. Đế giày trượt lúc chạm đất: giữa 0,7 mm, xấu nhất 17,3 mm (hai bé gái).

Tam giác lớn nhất `~c` / `~0` / `~1` / `~2`: 4.148 / 1.349 / 696 / 138. Với 2.500 người chia bậc 12/50/200/600: 300 nghìn ở `high`, 151 ở `medium`, 77 ở `low`, tính trên giấy.

## Lỗi tìm ra ở lượt cuối, đã sửa
- `nam5` mắt đen kịt vì mảnh mắt bị nhuộm màu mũ. Nay có phép kiểm mắt cho mọi người.
- Bậc vừa: `nu3` mất khuỷu tay khi ngồi. Bước rút lưới nay tính cả dáng ngồi và ôm.
- Gấu áo `nu2`, `nu4`, `yta` nhìn xuyên vào trong.
- Ảnh gốc có nhãn hiệu ("roberto martino", "out of the ordinary", "FUNK", mác đỏ): đã xoá ở `nam2`, `nam5`, `gai1`, `tho`.

Tôi đổi phép kiểm mặt lưới: chỗ có mặt lót che ngay sau không còn tính là thủng, trần hạ từ 2 tới 4% xuống 1 tới 1,6% ở ba bậc gần. Phép mới vẫn bắt được `nu3`, `nu4` của bản lỗi.

## Còn xấu
- `cuuthuong`: đỉnh đầu có vệt đen, thấy khi lại rất gần.
- Tóc xoăn `nam4`, `nu3` có viền xám nhạt trong ảnh Blender. Chưa rõ trong engine có không, nhờ `render` nhìn giúp.
- Tóc vàng, bạc trên da sẫm trông giả: chỉ dùng màu trong `toc`.
- Em bé vẫn là khối đơn giản, cổ tay người bế xuyên chăn.
- Váy dài `nu6` cứng thành tấm khi ngồi. Trẻ ngồi ghế 0,48 m thì chân lơ lửng.

## Cho `render`
- **Chép lại cả thư mục `muc-c/`**: bậc `~0`, `~1` của mọi người đã đổi, dạng file không đổi. Đã bỏ `m.webp`, `f.webp` cũ.
- Phát hành phải kèm `GIAY-PHEP-ROCKETBOX.txt`.

## Chưa làm
Người thuộc địa, người tương lai, 28 động tác còn lại.

Ảnh ở `anh/`: `c-ca-bo`, `c-mat`, `c-doi-mau`, `c-truoc-sau`, `c-dong-tac`. Dựng: `tools/tai-c.sh`, `tools/lam-c.sh`; ảnh: `tools/anh-c.sh`. Nguồn: `NGUON.md`. So ba mức cũ: `BA-MUC.md`.
