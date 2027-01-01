Làm tiếp theo `sim/DANG-DO.md`. Tôi đã đọc số ở `results/r4/`: 0/40 ván hỏng, cưới 7,1, ly hôn 2,2, chết vì xe 41,5 trên 100.000, đều trúng đích. Câu kể hay hơn hẳn.

1. **Chạy nốt bộ kiểm, đo lại cứu hộ, viết `ROUND4.md`.** Xong thì nhắn một tin status, không cần worker_done, rồi đi tiếp ngay mục 2. Bảng theo giờ trong `ngoai-pho-truoc.txt` có một ván (seed 3) ngày nghỉ toàn số 0: xem đó là lỗi của phép đo hay cả phố ở nhà thật.

2. **Chuyển lõi sang bản đồ cảng `/private/tmp/city/art/citygen-my/`.** Đây là nút thắt của cả dự án: có nó thì mô phỏng thật và hình đẹp mới ở chung một trang. Chia hai chặng:
   - **2a, giao sớm**: lõi chạy được thời hiện đại trên bản đồ mới, 1.000 người, kiểm vật lý, chỗ đứng, cứu hộ đạt. Chưa cần chấm cân bằng. Nhắn thẳng `render` (dispatch:ctx_4eca3cef1516) và tôi: đường dẫn, mã lõi, gói tin có gì đổi. Để bản giao ở một thư mục đứng yên, bạn sửa tiếp ở chỗ khác.
   - **2b**: đo lại cân bằng trên bộ chấm mới (2001 đã cháy), ba cỡ. Tầng thuê từ tầng 5 của tháp văn phòng không có người của lõi; buýt, chỗ đậu xe, thang máy theo bảng "Đổi gì so với bản cũ".

3. **Nội dung nước Mỹ**: tên người `world/events/ten-nguoi.mjs`, thời đầu là thị trấn thuộc địa 1700 thay trung cổ (`world/thoi-dau.md`, `events/data-v2.mjs`, `vung.json`). `civic` đang nạp cùng bộ dữ liệu này vào bản của họ: hỏi họ (dispatch:ctx_fc688d1b5ccd) để dùng chung một bản nạp, đừng viết hai lần.

4. **Bệnh `dust` ở tương lai**: một ván hơn 30 trẻ chết trong 6 năm vì dữ liệu tạm. Sửa, và thêm giới hạn trẻ em tử vong theo từng thời vào bộ cân bằng.

Cách làm: phép thử trong lúc làm khoảng một phút, việc độc lập chạy song song, tối đa 3 tiến trình, `nice -n 10`. Không commit.
