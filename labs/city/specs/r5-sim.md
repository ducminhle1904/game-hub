Vòng 3 nhận, làm rất chắc. Tôi tự chạy thêm 10 ván 50 năm trên seed bạn chưa thấy (6 ván 300 người, 2 ván 1.000, 2 ván trung cổ 600): 10/10 đạt. Script ở `/private/tmp/city/kiem/seed/la.ts`.

# Việc: thêm chuyện đời thường, câu kể, và chỉnh ba nhịp cho hợp lý

Người dùng muốn "thêm nhiều sự kiện vui, đời thường cho cả 3 thời kỳ", đủ cấp họ hàng, trường, siêu thị, thành phố. Lõi mới có 44 loại của danh mục (và 13 loại chạy thử ở `r2/core/warm.ts`).

Thứ tự:

1. **Vá lỗi `civic` tìm ra**: hai cuộc ẩu đả cùng lúc, một người bị thương nằm trong danh sách của cả hai, hai đội cứu thương cùng đưa đi. Lỗi có từ mã gốc. Thêm phép kiểm bắt được nó.

2. **Chỉnh ba nhịp** theo bảng ở mục 6 của `ROUND3.md`:
   - **Chết vì tai nạn xe**: đưa về khoảng 3 lần Mỹ 1995, tức 40 tới 60 trên 100.000. Giữ số vụ va chạm gần như cũ, giảm phần tử vong: tai nạn là chuyện người dùng muốn xem, còn chết nhiều thì chuyện nào cũng thành bi kịch.
   - **Ly hôn**: lên khoảng 2 tới 3 trên 1.000. Có đường khá hơn sau đó: làm bạn lại, yêu người khác, tái hợp.
   - **Cưới**: lên 6 tới 9 trên 1.000. Thời thuộc địa thì cưới sớm và gần như ai cũng cưới, tìm số sử để đặt; việc này gỡ luôn chỗ độc thân sát trần 80% mà bạn báo.
   Đây là chỉnh số, chỉ dùng bộ TUNE.

3. **Đợt 2 trong `/private/tmp/city/world/them-luat.md`**: 40 loại, 28 cộng thêm nếu còn sức. Luật như cũ: đọc và ghi trạng thái, có lý do trong sổ, không gọi tên nhau, không viết cho riêng một thời nếu dữ liệu làm được. Ưu tiên cho đủ bốn cấp họ hàng, trường, siêu thị, khu phố.

4. **Câu kể của `world`**: ghép `cau/ke.mjs` và `events/cau-ke.json` vào `narrate.ts` theo `cau/DOC.md`, đưa thêm `slave`, `prev`, quan hệ giữa hai người, mùa. Người có trạng thái `mattudo` không được vào `hire`, `quit`, `raise`, `promo`, `heir`, `retire`, `moved`, `leave`. Chuyện hợp mùa: không đi biển giữa mùa đông.

Dạng gói ở `feed.ts`, `ACTS`, `KIND_IDS`: chỉ thêm vào cuối, vì `render` đang ghép. `civic` đang đo trên bản lõi riêng của họ tới khoảng nửa đêm, đừng sửa thư mục của họ; hội đồng tăng, giảm thuế bạn vừa thêm sẽ phải nhường chỗ cho luật của `civic` lúc ghép, nên để nó tách riêng, dễ tháo.

Chấm: bộ 1001 đã cháy, chuyển sang 2001. Chấm một lần khi xong cả bốn mục, đủ ba cỡ như vòng 3.

Bằng chứng khi nộp:
- Bảng nhịp trước và sau so với Mỹ 1995.
- Phần chuyện vui, ấm trên bảng chuyện, trước và sau, đo trên cùng seed. Số kiểu chuyện 2 mắt sau 50 năm, trước và sau.
- 30 câu kể từ sổ thật, lấy ngẫu nhiên không chọn, ghi vào `/private/tmp/city/sim/results/r4/30-cau.md`. `world` sẽ đọc mù.
- Bộ kiểm trọn vẹn đạt, tốc độ mỗi giờ mô phỏng trước và sau.

Xong mục 1 và 2 thì nhắn tôi một tin status. Máy đang bận: `nice -n 10`, tối đa 3 tiến trình; lượt thử trong lúc làm nên xong trong khoảng một phút. Báo cáo dưới 500 chữ ở `sim/ROUND4.md`.
