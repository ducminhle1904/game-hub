Nhận, đạt. Báo cáo thẳng, và việc tự so với bốc đại là phép đo quan trọng nhất của vòng này. Tôi đã tự kiểm thêm, kết quả ở mục 0.

# Việc kế, làm theo thứ tự

## 0. Điều tôi thấy khi đọc số thô của bạn
Tôi chạy lại phép 2 bằng mã của bạn (chép sang `/private/tmp/city/kiem/civic/`, không sửa) trên 6 seed lạ 7001 tới 7006, rồi gộp với 20 seed của bạn. Lệnh gộp: `python3 /private/tmp/city/kiem/gop.py`.

| Gánh nặng cấp thành phố | 20 seed của bạn | 6 seed lạ | Gộp 26 |
|---|---|---|---|
| có học so với không chữa | đỡ 19%, t −5,4 | đỡ 18%, t −2,3 | đỡ 19%, t −5,9 |
| có học so với bốc đại | 0%, t 0,0 | đỡ 16%, t −2,3 | **đỡ 4%, t −1,0** |
| ít trẻ sinh ra, có học so với không chữa | đỡ 22% | đỡ 1% | đỡ 18%, t −3,1 |

Vậy chữa có ích thì chắc, học có ích thì chưa chắc, và sáu seed là quá ít để kết luận.

Tôi từng ngờ phần bỏ việc: có học bỏ 66% việc, trong đó có 155 trên 301 việc đã chữa được. **Phỏng đoán này sai.** Tắt hẳn phần bỏ (`review` và gỡ trong `judge`, bản ở `kiem/civic-kbo/`) trên 20 seed của bạn thì gánh nặng tăng 8% so với có bỏ (t 1,9) và nặng hơn bốc đại 8% (t 1,2). Phần bỏ đang giúp, hoặc ít nhất không hại. Chỗ yếu là **phần chọn**: bỏ phần gỡ đi thì chọn có học không hơn gì bốc đại.

## 1. Làm cho thành phố học được thật
Người dùng yêu cầu đúng điều này: "cơ chế tự học hỏi, cải thiện", nên không hạ xuống thành "thành phố chịu chữa". Tách riêng từng nguyên nhân, mỗi lần đổi một thứ, có số:
1. **Phần chọn**: điểm chọn trừ giá, trừ tiền nuôi, trừ số lần đã dùng, cộng độ ưa của phe, nên niềm tin về tác dụng có thể bị lấn át. Đo từng số hạng bằng cách tắt lần lượt. Phe và tiền là chính trị thật nên vẫn giữ, nhưng cách đã nhiều lần chữa được phải thắng thế rõ dần theo năm. Thêm chế độ bốc đại **có** bỏ việc, để tách phần chọn khỏi phần bỏ. Giữ phần bỏ, nhưng lý do bỏ một việc đang chữa được phải là thứ người xem hiểu.
2. **Thử ở một khu trước**, rồi mới làm cả thành phố: thêm lần thử, và có khu khác để so nên đo đúng hơn. Đây cũng là chuyện hay để xem: khu bên này được đường mới, khu bên kia phản đối.
3. **Nghe từ nơi khác**: báo và người mới tới mang theo tin về cách đã làm ở thành phố khác, có thể sai. Chỉ làm nếu 1 và 2 chưa đủ.
4. **Đo cả chặng dài**: người dùng xem một thành phố đi từ thời đầu tới tương lai, không phải 60 năm. So có học với bốc đại trên 150 năm.

Nghiệm thu: 20 seed, có học nhẹ hơn bốc đại, t dưới −2, **chấm trên seed chưa dùng lúc chỉnh**. Làm như `sim`: một bộ để chỉnh, một bộ chỉ để chấm, mỗi lần chấm ghi vào sổ. Bộ 1 tới 20 từ nay là bộ chỉnh; 7001 tới 7006 tôi đã xem, cũng coi là bộ chỉnh.
Không đạt sau ba cách thử thì dừng, báo số, đừng nới ngưỡng.

## 2. Nội dung thuộc địa và nước Mỹ
Thay dữ liệu trung cổ bằng dữ liệu mới của `world`: `world/ROUND3.md`, `ROUND4.md`, `events/data-v2.mjs`, `events/ten-nguoi.mjs`, `events/vung.json`, `thoi-dau.md`. Thêm ba cờ luật `given`, `once`, `by` và hai số đo `bill`, `taxload`. Cờ này là chỗ giữ cho luật nô lệ bị bỏ đúng hạn, không ai đề xuất lại được: viết phép kiểm riêng, 0 lần sai trên mọi seed.
Sửa luôn: nơi được phép nghĩ ra một phát minh phải hợp nghề. Nông phu không làm ra thang máy.

## 3. Thụt lùi và kiểu cai trị tương lai
Như mục 6 báo cáo của bạn: tai hoạ làm mất nghề (ít nhất 2/10 seed lùi 0,3 bậc rồi gượng lại, vẫn 8/10 seed tới tương lai); đường tới bốc thăm (ít nhất 3/10 seed). Phải do nguyên nhân trong thành phố, không thả biến cố.

## 4. Chuẩn bị ghép vào lõi thật
Lõi của bạn đã lệch lõi `sim/r2` nhiều (tôi so từng file: chỉ `hub.ts`, `queue.ts`, `rand.ts` còn giống). `sim` đang thêm chuyện đời thường, sau đó chuyển sang bản đồ `art/citygen-my`. Khi họ xong thì bạn ghép `civ/` vào `sim/r2`, từ đó chỉ còn **một lõi**. Bây giờ chỉ viết danh sách: `civ/` cần gì ở lõi, móc vào hàm nào, số nào phải đo lại. Đừng ghép trước, kẻo làm hai lần.
Ghi vào danh sách luôn: chuyện của cả thành phố phải phai trong 1 tới 2 năm và không làm nguyên nhân sức khoẻ cho người không trực tiếp chịu thiệt.
Lỗi hai đội cùng bế một người: `sim/r2` đã chặn sẵn ở `listHurt` (`core/rescue.ts:30`), người đã nằm trong một vụ đang mở thì không vào vụ khác. Lúc ghép giữ bản của họ.

## Cách làm
- Trong lúc chỉnh thì dùng phép thử khoảng một phút: ít seed, ít năm, chạy song song. Phép chấm cuối mới chạy dài, để nền.
- `nice -n 10`, tối đa 4 tiến trình khi tải máy dưới 20, 2 khi trên.
- Xong mỗi mục nhắn tôi một tin status ngắn kèm số. Báo cáo cuối dưới 500 chữ. Không commit.
