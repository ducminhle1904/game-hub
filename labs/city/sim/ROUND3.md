# Vòng 3: `sim` có khớp quá vào seed đã nhìn không

**Có, ở lõi cũ.** Đã sửa, chấm một lần trên seed lạ: **0/40 ván hỏng**. Còn mong manh: tỉ lệ độc thân trung cổ.

## 1. Vì sao dân tụt
Thiếu việc, không phải thiếu nhà hay chết nhiều. Seed 1001, 300 người, lõi cũ:
- 50 năm sinh 152, chết 164; vào 48, đi 124. Mất chính là do dọn đi.
- Bản đồ ít nơi làm: năm 5 có 122 chỗ cho 263 dân, 43 người thất nghiệp, 39 nhà trống.
- Vòng xoáy: ít người làm, ít thuế, quỹ âm 39.920. Luật cũ ngừng tuyển khi quỹ âm quá 4.000, nên năm 35 có 34 chỗ trống, tất cả là việc công.

## 2. Đã sửa bằng hồi tiếp có lý do trong sử
1. Hãng đang lời, kín chỗ, trên 4% dân tìm việc: nhận thêm, tới khi hết chỗ đứng trong nhà.
2. Mỗi năm hội đồng họp: nợ còn phình thì tăng thuế 2 điểm, dư thì giảm. Chỉ ngừng tuyển khi nợ đang phình.
3. Nhà chật mà hết căn trống: nửa số đôi hoãn sinh (chặn phía trần).
4. Lỗi gặp dọc đường: xe hỏng ở phố vắng nằm mãi. Nay sau 12 giờ có người đi tìm.

Sau sửa 1 và 2, số người dọn đi mỗi ván 300 người giảm từ 29 còn 7. Không đổi giới hạn, không nhánh riêng.

## 3. Hai bộ seed
Luật ở `check/seeds.ts` và `ROUND2.md`. Mỗi lần chấm tự ghi vào `check/SO-CHAM.txt`. Seed 1001 cỡ 300 tôi đã nhìn lúc tìm nguyên nhân, nên chỉ 39 ván là chấm mù.

## 4. Chấm, 50 năm, lõi `07ea2ee42294`
| Bộ | Hỏng | Dân | Sàn |
|---|---|---|---|
| Hiện đại 300 | 0/20 | 235..407 | 180 |
| Hiện đại 1.000 | 0/10 | 816..1.196 | 600 |
| Trung cổ 600 | 0/10 | 463..640 | 360 |

Seed 1001: đáy 149 lên 275. Độc thân trung cổ tới 78%, trần 80%.

## 5. Độ nhạy (bộ chỉnh)
- **Hiện đại**, 4 seed: không nhóm nào hỏng ở 0,7 và 1,4. Tình yêu, sinh nở, đi và đến, xác suất nền chịu được cả 0,5 và 2. Yếu nhất: tình yêu × 0,5, đáy 217.
- **Trung cổ**, 2 seed: **tình yêu × 0,7** và **xác suất nền × 1,4** hỏng 1/2 ván vì độc thân quá 80%; dân vẫn đứng.

## 6. Hằng số tự đặt, so với Mỹ 1995
6 seed, 25 năm. Chưa đổi gì.

| Hằng số | Mục | Game | Mỹ |
|---|---|---|---|
| `PER_KM` 0,0005; rượu `1+150d²` | chết vì xe /100.000 | 171 | 15,9 [1] |
| cưới 1,2/năm | cưới /1.000 | 3,6 | 8,9 [2] |
| nguội tình 0,05 | ly hôn /1.000 | 0,6 | 4,4 [2] |
| `fertility` 0,72 | sinh /1.000 | 16,6 | 14,8 [2] |
| `mortality` | chết /1.000 | 13,9 | 8,8 [2] |
| đánh chết 0,002 | án mạng /100.000 | 2,3 (4 vụ) | 8,2 [3] |
| `blaze` 0,00006 | cháy /1.000 hộ | 4,6 | 4,3 [4] |

Nên đối chiếu trước: **tai nạn xe (gấp 11)**, ly hôn (1/8), cưới.

[1] NHTSA, Traffic Safety Facts 1995. [2] NCHS, Monthly Vital Statistics 1995. [3] Bảng FBI chép ở disastercenter.com; trang FBI không mở được. [4] Số vụ cháy từ báo cáo liên bang, chỉ đọc qua kết quả tìm kiếm; số hộ từ FRED.

**Chạy lại**, trong `sim/r2`: `zsh check/score.sh`; `node check/gain.ts --from 17`; `node check/rates.ts --seeds 6 --years 25`; `node check/flow.ts`.
