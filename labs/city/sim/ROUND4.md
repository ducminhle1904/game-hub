# Vòng 4: chuyện đời thường, câu kể, ba nhịp

**Xong cả bốn mục.** Chấm một lần trên bộ seed mới 2001: **0/40 ván hỏng**. Bộ kiểm 28/28. Lõi `c2f12d3c8eab`.

## 1. Lỗi hai cuộc ẩu đả
Phép kiểm `two-brawls`: trước 128/251 lần sai, nay 0/245. Mọi nơi ghi người bị thương đi qua một hàm.

## 2. Ba nhịp
6 seed, 25 năm, cùng một công cụ cho hai lõi.

| | Trước | Sau | Mỹ 1995 | Đề |
|---|---|---|---|---|
| Chết vì xe /100.000 | 170,8 | **41,5** | 15,9 | 40–60 |
| Số vụ va xe /100.000 | 833 | 740 | | gần cũ |
| Ly hôn /1.000 | 0,6 | **2,2** | 4,4 | 2–3 |
| Cưới /1.000 | 3,6 | **7,1** | 8,9 | 6–9 |

Thời đầu: nữ cưới lần đầu ở 24,7 tuổi (Andover 19,0 rồi 22,3), 10% qua 45 tuổi chưa cưới. Độc thân cao nhất 69%, trước 78%, trần 80%. Yêu và cưới chỉ từ 18 tuổi, mọi thời.

## 3. 65 loại mới
Khu phố 17, họ hàng 13, trường 12, chợ 7, người 7, chỗ làm 6, thành phố 2, thêm làm mai. Ba ván 50 năm, cùng seed:

| | Trước | Sau |
|---|---|---|
| Chuyện vui, ấm trên bảng | 63–64% | 61–64% |
| Loại vui lên bảng | 26–28 | 51–52 |
| Kiểu chuyện 2 mắt | 172–178 | 421–457 |

**Phần vui không tăng**, chỉ đa dạng hơn: bộ chọn chia chỗ theo loại.

## 4. Câu kể
Ghép đủ dữ liệu của `world`. 30 câu bốc ngẫu nhiên: `results/r4/30-cau.md`. Người bị bắt làm nô lệ không vào chuyện trái luật: 0 lần.

## 5. Việc từ bản ghép
- Xe 6 m/s, chậm ở chỗ rẽ. Ngày đi đường 12,3%, 11,1%, 13,1% ở ba thời, trần 15%.
- Cứu thương tới nơi, phút giữa: hiện đại 16 thành 19, thời đầu 49 thành 54, tương lai 12 thành 15.
- Công viên, quán có nhiều chỗ đứng. Trẻ qua đời không lên bảng chuyện.
- Ra phố lúc 12 giờ ngày thường: 114 lên 192 người trên 1.080.
- Vụ say rượu chỉ có hai mắt: 31/40 xuống 22/40. Còn lại không có gốc thật nên để vậy.
- Dòng ngày nghỉ toàn số 0 ở seed 3 là **lỗi phép đo**: lượt ấy chỉ chạy 5 ngày, không gặp ngày nghỉ. Chạy 12 ngày thì có 126 tới 276 người ở ngoài.

## 6. Chấm, 50 năm

| Bộ | Hỏng | Dân | Giới hạn |
|---|---|---|---|
| Hiện đại 300 | 0/20 | 246..431 | 180..510 |
| Hiện đại 1.000 | 0/10 | 939..1.328 | 600..1.700 |
| Thời đầu 600 | 0/10 | 476..714 | 360..1.020 |

## 7. Còn yếu
- Mỗi giờ mô phỏng tốn thêm 32–40% lệnh máy. Chưa đo ms lúc máy rảnh.
- Người bị thương vì xe chỉ bằng 1/7 Mỹ.
- Trẻ dưới 14 tuổi bệnh nặng không ai đưa đi viện. Đây là một gốc của chuyện trẻ chết vì `dust`; đang sửa ở vòng sau.

**Chạy lại**, trong `sim/r2`: `zsh check/all4.sh`; `node check/rates.ts --seeds 6 --years 25`; `zsh check/score.sh` (bộ 2001 đã cháy).
