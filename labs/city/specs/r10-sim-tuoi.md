Tôi nhận vòng 5 của `world`: ghép `sim.patch`, `cau-ke.json`, `noi-chon.json` vào bản 2b như bạn đang làm. Luật tuổi trong chuyện yêu là bắt buộc trước khi bản 2b lên trang sống:

1. Cặp quen nhau từ lúc một người dưới 18 mà lệch hơn 3 tuổi thì không bao giờ có chuyện tình cảm, kể cả ngoại tình, làm mai, thầm thích. Cờ phải sống qua `forget()` và có cả ở những quan hệ dựng sẵn lúc mở ván. Cách chắc nhất: cặp nào từng mang cờ thì đừng quên hẳn, hoặc tính lại từ ngày sinh và lần gặp đầu.
2. Tôi thấy thêm một kẽ: `la-thu-gio-hoc` (daily.ts:145) chỉ đòi hai bên từ 12 tới dưới 19, nên 12 ghép được với 18. Đo trên `giao-cang-2b`, 12 năm, 600 người: modern seed 83106 có 13 trên 67 lá thư lệch hơn 3 tuổi, lệch nhất 5,3; future 83108 là 10 trên 38, lệch nhất 4,9; medieval 83107 là 0 trên 17. Sửa: lệch tối đa 2 tuổi, và không có ai đủ 18 ghép với người dưới 18.
3. Người dưới 18 trong chuyện yêu: cả ba ván trên 0 trường hợp. Giữ vậy, kể cả thời đầu có `law.adult` là 15.
4. Thêm một phép kiểm vào bộ kiểm cho cả ba điều, chạy ba thời, có ván mở sẵn và ván dài, và một phép cố ý phá để biết nó bắt được. Script của tôi: `/private/tmp/city/kiem/cang/thu-tinh.ts`.

Gộp hết sửa lõi vào một lần rồi mới chấm, để khỏi cháy thêm bộ seed. Bộ kiểm còn hỏng `outdoor` (13 và 2 lượt trùng điểm) thì sửa cùng lượt. Ở thời đầu có một ván thử vượt giới hạn trẻ qua đời (`hen/can-trung2.txt`, 28,6 trên trần 25): chấm đủ ván rồi báo thật, đừng nới trần.
