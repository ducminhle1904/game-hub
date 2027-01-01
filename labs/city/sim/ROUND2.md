# Vòng 2: `sim`

**Chọn S = 30**: 1 giây thật là 30 giây thành phố, một ngày xem hết 48 phút. Người đi 2,5 m, xe 9 m mỗi giây thật.

## 1. Phản đối
**`render`**
1. Xe gửi 5 lần mỗi giây mô phỏng (`REPORT.md:85`) là 150 lần mỗi giây thật. Gửi cả chuyến: 0,38 KB/giây.
2. `path` thiếu tin cắt chuyến (`REPORT.md:83`): người bị xe đâm vẫn đi tiếp.

**`art`**
1. Thừa mặt bằng: 30% đóng cửa ở hiện đại, 68% ở trung cổ.
2. Cửa hàng thiếu chỗ đứng: 30% lượt người.

**`world`**
1. "S = 60 mất 13%, sát trần" (`ROUND2.md:22`): đo được 19,5%, vượt trần.
2. 253 loại sự kiện viết thành luật là thêm 215 KB vào lõi 310 KB. Phải là dữ liệu.

## 2. Lập trường
- **1, 2, 5: đồng ý.** Năm 12 ngày, 1.000 người.
- **`art` báo mất căn hộ trên tiệm: đúng, đã sửa**, đủ 540/540 và 456/456 căn.
- **6: đồng ý.** Phải thêm, ước lượng từ `eras.md`:
  - Trung cổ 9 luật, 2 file mới, sửa 8: thề, dấu phá thề, huỷ thề, bảo lãnh xin việc, làm công trừ nợ, học nghề, xóm chuyền xô, thầy lang tới nhà, đói mùa đông.
  - Hiện đại 3 luật, 1 file mới, sửa 5: mọi thứ bị ghi lại, siết nhà, xe buýt.
  - Tương lai 9 luật, 3 file mới, sửa 8: khí là tiền, cắt khí, suất sinh, chép ký ức, ký ức làm chứng, bản lưu, tranh bản lưu, thủng vòm, cửa chặn.
- **8, 9: đồng ý**, đã đưa 13 luật ấm, bộ chọn, lời kể của `world` vào lõi. Từng ngồi tù: 24% còn 9,1%; trẻ dưới 16 đánh nhau: 0/339. Còn dở: ngăn vui lẫn chuyện buồn.
- **10: đạt.**

## 3. Thí nghiệm
**Nhịp S**, 6 seed, 20 năm:

| S | 20 | 30 | 60 |
|---|---|---|---|
| Ngày đi đường (seed tệ nhất) | 8,4% (9,5) | **11,9% (12,9)** | 19,5% (21,3) |
| Cứu thương tới, giây thật, giữa / p90 | 37 / 63 | **34 / 62** | 31 / 60 |
| Tai nạn do nhậu / đủ cứu, viện, dọn | 626 / 473 | **683 / 535** | 735 / 572 |
| Cưới (93% vốn người lạ) / có con | 409 / 232 | **389 / 228** | 353 / 195 |

**Ba thời ở S = 30** (trần 15%): trung cổ 10,7% (tệ nhất 12,0), hiện đại 11,9% (12,9), **tương lai 14,3% (14,8)**. 50 năm đạt cả sáu giới hạn ở ba thời, trung cổ không còn hỏng gì; tương lai mới là dữ liệu tạm.

**Tương lai sát trần: đề nghị vỉa hè trượt**, đi 3 m mỗi giây: đổi số `walk`, `art` vẽ băng chuyền. Thử 3 seed, một tuần, mốc 13,8%:
- Vỉa hè trượt: 11,9%; ước 12,4% nếu hành lang không trượt.
- Dự phòng, xe bay cho 60% số hộ: 12,1%.
- Thang máy: 13,6%, gần như vô ích.

**Hằng số phải đổi**: `S` 60→30; đi bộ 1,35→2,5; cứu thương, cảnh sát 12→14; cứu hoả 10→12; xe kéo 8→9; xe riêng giữ 9. Giờ chết, trễ cứu hộ, cháy lan cộng thêm S/2 phút.

**Màn hình = mô phỏng**: 10,9 triệu lượt so, lệch tối đa 0,04 m. Đã trả nợ nhảy chỗ: ép cháy gấp 40, có 26 người lao vào cứu, 6 người được lính cứu hoả dìu ra; **nhảy dài nhất 0,08 m**, ở tai nạn 0,04 m.

**Worker**: Chrome 159, WebKit 27.2, Node trùng mã băm cả 4 ván (seed 1: `5d54043766244340`). Máy không có Firefox.

**Mục 10** (số giây đo **lúc máy bận**, chờ đo lại)
- Tải 20 năm quá khứ: 868 KB hiện đại, 489 KB trung cổ; nạp 0,3 giây. Chưa đo điện thoại.
- 300 năm: 30 ảnh chụp 29 MB, sử 1,3 MB; đủ gia phả và nguyên nhân tới gốc. Nạp ảnh rồi chạy tiếp luôn trùng mã băm.
- Lướt một năm, 600 / 1.500 / 2.500 người: 1,6 / 3,4 / 4,7 giây CPU.

**Chạy lại**, trong `sim/r2`: `node check/pace.ts --seeds 6 --years 20` (bảng S), `check/worker.mjs --days 24`; tất cả: `zsh check/all.sh` (22 phút, ghi vào `results/r2/`). Đều đạt; phép 6 phải sửa rồi chạy lại vì tính người chạy cứu cháy theo tốc độ đi bộ.

## 4. Hợp đồng cuối
- **Gói** (`core/feed.ts`), gói mới đè gói cũ: `go` cả chuyến; `in`, `out`; `act` kèm giờ hết, ghế, việc, quãng đi trong nhà; `end` là người không còn; `ev` kèm nguyên nhân.
- **Giữ**: cùng seed cùng lịch sử, không phụ thuộc chỗ nhìn.
- **Vị trí**: phần vẽ gọi `onWay`, `posIn` ở `core/inside.ts`, đừng tự nội suy.
- **Đổi giữa ván** chỉ ở mốc cuối năm hoặc qua hàng đợi; số hiệu không dùng lại.

Chỗ đang coi là cố định:
- Hằng số thời kỳ (`world.ts:11`): đã thử đổi. Tách `Era` thành từng món thì sửa `era.ts`, `world.ts`, `gen.ts`, `health.ts`, `money.ts`.
- Bệnh gọi theo thứ tự (`health.ts:109`, `money.ts:216`): đổi sang mã riêng.
- Nơi chốn, ghế (`gen.ts:27`, `frame.ts:67`): thêm hàm mở nơi. Đường (`plan.ts:15`): gọi lại `wire`. Chưa thử.
- Xe, đội cứu hộ, số người: đổi được sẵn.

**Luật hai bộ seed (thêm ở vòng 3, `check/seeds.ts`)**: 1 tới 20 để chỉnh, 1001 tới 1020 chỉ để chấm bằng `--score`. Nhìn kết quả chấm rồi sửa lõi thì đổi bộ chấm mới. Mọi số trong file này đo trên lõi vòng 2 với seed đã nhìn (bản lưu `r2-truoc/`); lõi nay đã đổi, xem `ROUND3.md`.

**Dạng gói cho `render`**: từ đây `core/feed.ts` và `ACTS` chỉ thêm vào cuối. Vòng 3 không đổi gì ở hai chỗ đó; `KIND_IDS` thêm vào cuối `tax` (thành phố đổi thuế) và `grow` (hãng nhận thêm người), từ 102 lên 104 loại. Đừng nạp ảnh chụp của lõi vòng 2 vào lõi vòng 3: `Town` có thêm `was`, `taxEv`, ảnh cũ thiếu hai số đó.
