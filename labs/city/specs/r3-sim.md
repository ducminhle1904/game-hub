Người dùng hỏi mã có bị khớp quá vào vài ván thử hay viết cứng cho trường hợp riêng không. Tôi đã tự thử trên bản chép ở /private/tmp/city/kiem/overfit/ (drive.mjs, A.txt tới E.txt):
- Mọi phép kiểm của bạn đều dùng seed 1 trở đi, tức là seed bạn đã nhìn thấy lúc chỉnh số.
- Seed 1001, 300 người, 50 năm: HỎNG, dân tụt còn 149, sàn là 180, 11 trên 46 năm nằm ngoài giới hạn.
- Seed 1001 tới 1006, 1.000 người: đạt nhưng có năm dân chỉ còn 642, sàn là 600. Seed quen 1 tới 4 cùng cỡ thì thấp nhất là 997.
- Nhân mọi xác suất nền với 0,7 hay 1,4 (seed 1 tới 4, 300 người): vẫn đạt cả sáu giới hạn.

Việc cần làm:
1. Tìm vì sao dân tụt ở seed lạ: ai đi, ai chết, thiếu việc, thiếu nhà hay do hình dạng bản đồ. Trả lời bằng số.
2. Sửa bằng hồi tiếp có nguyên nhân thật trong thành phố, không nâng sàn, không nới giới hạn, không thêm nhánh riêng cho seed hay thời kỳ.
3. Từ nay tách hai bộ seed: 1 tới 20 để chỉnh, 1001 tới 1020 chỉ để chấm. Chỉnh xong mới được chạy bộ chấm. Phải nhìn vào bộ chấm để sửa tiếp thì đổi sang bộ chấm mới. Ghi luật này vào check/ và ROUND2.md.
4. Chạy bộ chấm: 20 seed 300 người ở hiện đại, 10 seed 1.000 người ở hiện đại, 10 seed 600 người ở thời đầu, mỗi ván 50 năm. Ghi cả số ván hỏng, không chỉ đạt hay hỏng.
5. Thử độ nhạy: nhân 0,7 và 1,4 cho xác suất nền, và cho riêng từng nhóm luật tình yêu, sinh nở, việc làm, đi và đến. Nhóm nào chỉ cần lệch nhẹ là thành phố hỏng thì nêu tên.
6. Liệt kê các hằng số lớn nhất trong lõi mà bạn tự đặt, và cái nào nên đối chiếu với thống kê thật của Mỹ: tai nạn, ly hôn, sinh, chết, án mạng. Chưa đổi, chỉ lập bảng kèm nguồn.
Dùng tối đa 4 tiến trình, chạy bằng nice, vì civic vẫn đang đo. Nộp ROUND3.md dưới 600 chữ rồi gửi worker_done.
