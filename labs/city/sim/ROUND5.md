# Vòng 5: lõi trên bản đồ cảng

**Xong cả bốn mục của chặng này.** Bản giao `sim/giao-cang-2b-cuoi/`, lõi `a1bdcfb9a694`, đã gửi `render` và `civic`. Bộ kiểm 42/42. Chấm một lần trên bộ seed mới 4001: **0/50 ván hỏng**.

## 1. Chấm, mỗi ván 50 năm

| Bộ | Hỏng | Dân | Giới hạn |
|---|---|---|---|
| Hiện đại 1.000 | 0/10 | 958..1.264 | 600..1.700 |
| Hiện đại 300 | 0/20 | 313..437 | 180..510 |
| Thời đầu 600 | 0/10 | 477..854 | 360..1.020 |
| Tương lai 600 | 0/10 | 593..803 | 360..1.020 |

Chấm ở lõi `48cb3e22de9b`. Sau đó chỉ đổi năm hiện đại từ 1995 thành 2025: mã băm lịch sử của ba thời không đổi. Số liệu đối chiếu vẫn là Mỹ 1995.

Bộ 3001 bỏ giữa chừng: tôi đã thấy hai cỡ hiện đại đạt rồi mới sửa luật hẹn hò.

## 2. Bản đồ cảng
- Ngày đi đường: hiện đại 11,5%, thời đầu 12,7%, tương lai 13,2%. Trần 15%.
- Buýt: 10 và 27 lượt khách mỗi ngày ở hai ván 1.000 người. Ít, nhưng là người thật, đợi ở trạm thật.
- 54% và 60% số xe đang đậu có ô; số còn lại vào sân.
- Chỗ đứng ngoài trời: 0 chỗ sai trên 60 bản đồ, không ai trùng điểm.

## 3. Sửa theo tin các nhóm
- **Hẹn hò** (`render`): hai người hẹn nhau thật, ngồi cạnh nhau, về cùng lúc. 18 ván 40 ngày: 0 lượt hẹn hò một mình trong khoảng 85.400 lượt đôi; 70 lượt ngồi xa nhau vì quán trọ kín.
- **Tuổi trong chuyện yêu** (`world`, điều phối): không ai dưới 18; cặp quen từ lúc một người chưa đủ 18 mà lệch hơn 3 tuổi thì không bao giờ yêu; thư giờ học lệch tối đa 2 tuổi. Phép `love-age` sạch ở 12 ván, cố ý phá thì bắt được 18/18.
- **Đội chạy bộ thời đầu** (`render`): đi lối đi bộ thay vì làn xe. Tới nơi, phút giữa: 62 và 79 còn 45 và 46.
- Chữ và tên nơi của `world` đã ghép.

## 4. Nước Mỹ và trẻ qua đời
Tên người, thị trấn thuộc địa 1700 dùng chung bản nạp với `civic`, trùng từng byte.

Trẻ dưới 15 tuổi qua đời, trên 1.000 trẻ mỗi năm, nay là giới hạn thứ bảy của phép cân bằng:

| | Đo | Trần |
|---|---|---|
| Hiện đại 1.000 / 300 | 1,1 / 0,7 | 2,3 |
| Tương lai | 0,9 | 2,3 |
| Thời đầu | 20,0 | 25 |

Thời đầu có ván tới 26,9; phép kiểm coi là may rủi của một ván, trần không nới.

## 5. Còn yếu
- **Chết vì xe thấp hơn đề:** 26 trên 100.000 (17 vụ, 6 ván 10 năm), đề là 40–60. Bản đồ cảng ít va xe hơn: 457 vụ trên 100.000, vòng 4 là 740. Chưa chỉnh, vì chỉnh là cháy bộ chấm.
- Cưới 6,6 và ly hôn 2,6 trên 1.000: trúng khoảng đề.
- Thời đầu: khoảng một nửa số ca qua đời vẫn ghi là do cứu trễ.
- Mọi số ms đo lúc máy bận. Chưa thử điện thoại và Firefox. Mã băm thời tương lai mới so trên Node.
- Tuổi uống rượu 21 và việc riêng cho em bé được bế: để bản sau.

**Chạy lại**, trong `sim/my`: `zsh check/all4.sh` (12 phút), `zsh check/score.sh` (bộ 4001 cháy ngay khi sửa lõi), `node check/rates.ts --seeds 6 --years 10`.
