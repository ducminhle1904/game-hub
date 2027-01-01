Nhận phần xe, đường, đêm: đạt. Dải đậu xe 2,2 m đã chốt, `skyline` đang đưa vào bản đồ mới. Người dùng từng hỏi "có xem được game bây giờ không". Việc này là câu trả lời.

# Việc: bản ghép thử đầu tiên, mô phỏng thật điều khiển thành phố

Làm trong worktree của bạn, `games/city/`, trang mới `dev-live.html`. Trang `dev-city.html` giữ nguyên. Vẫn là bản thử: không commit, không sửa file có sẵn của repo.

Đọc: `/private/tmp/city/sim/ROUND2.md` (mục Gói và mục Worker), `sim/r2/core/feed.ts`, `inside.ts`, `sim/r2/web/worker.ts`, `/private/tmp/city/HOP-DONG.md`, `/private/tmp/city/render/viec-ba-thoi.md` (việc 1, 2), `/private/tmp/city/world/viewer.md`, `/private/tmp/city/world/cau/DOC.md`. Skill: `game-engine`, `surgical-coding`; phần giao diện thêm `product-design-rules`.

`sim` vẫn đang sửa `r2/`. Chép một bản đứng yên của `r2/core`, `r2/citygen`, `r2/era` vào `games/city/sim/`, ghi giờ chép và mã băm seed 1. Đừng sửa lõi. Thấy lỗi của lõi thì nhắn tôi kèm cách làm lại.

## Phải có
1. Lõi chạy trong Web Worker. Bản đồ hiện đại đang có, 1.000 người. 1 giây xem bằng 30 giây thành phố, có dừng, x1, x4, x16.
2. Mọi người và xe trên phố đến từ gói `go`, `in`, `out`, `act`, `end`. Không còn ai đi lại ngẫu nhiên. Người ngồi, nằm, đứng đúng chỗ của họ trong nhà. Đèn cửa sổ theo người có trong nhà.
3. Xe cứu thương, cứu hoả, cảnh sát, xe kéo chạy theo chuyến cứu hộ thật, có đèn ưu tiên. Xe hỏng nằm lại đường tới khi được dọn. Giữ luật nhường đường bạn đã viết.
4. Bấm một người: tên, tuổi, nghề, đang làm gì, và camera theo. Bấm một nhà: ai ở trong.
5. Danh sách chuyện đang xảy ra lấy từ sự kiện của lõi, bấm vào thì camera tới nơi. Mỗi chuyện có nút **Vì sao**, mở chuỗi nguyên nhân tới gốc. Dùng câu kể có sẵn của `sim` (`narrate.ts`); câu của `world` ghép sau.
6. Giao diện tiếng Việt, chạy được trên máy tính và điện thoại (chạm một ngón kéo, hai ngón zoom). Dùng `packages/core/src/ui/` và `input/`.

## Không làm ở vòng này
Chính trị, kinh tế, xây phá, dòng thời gian, hai thời kia, bản đồ mới, tiếng, mưa, cháy, khói. Ghi vào danh sách việc sau.

## Bằng chứng
- **Đúng người**: lấy 200 người ngẫu nhiên ở 20 thời điểm, chỗ vẽ trên màn hình cách chỗ lõi nói dưới 0,5 m; người trong nhà nằm đúng nhà. Ghi số.
- **Một vụ trọn vẹn**: tua tới một vụ tai nạn do say rượu, quay phim liền từ lúc rời quán tới khi đường được dọn, kèm ảnh chuỗi Vì sao của đúng vụ đó. Đây là ví dụ đầu tiên người dùng nêu.
- **Không khựng**: đo khung dài nhất khi chạy x1 và x16; lõi không chiếm luồng vẽ. Máy đang bận thì ghi kèm cảnh mốc như trước.
- Chrome và WebKit không lỗi. Tam giác và lệnh vẽ trong trần.
- Ảnh máy tính và cỡ điện thoại, tự mở ra chê.

Có trang mở được với mục 1 và 2 thì nhắn tôi ngay bằng một tin status kèm link ở cổng 5421, đừng đợi đủ sáu mục. Báo cáo cuối dưới 500 chữ ở `/private/tmp/city/render/GHEP.md`.

Lệnh nặng `nice -n 10`, một trình duyệt thử một lúc; phép kiểm tự viết nên xong trong khoảng một phút.
