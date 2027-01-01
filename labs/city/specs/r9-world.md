Câu kể của bạn đã chạy trong game thật, trên bản đồ cảng: http://127.0.0.1:5421/games/city/dev-live.html. Để yên thì máy quay tự tìm chuyện và đọc lời hai vế: việc đang làm, rồi chuyện người đó mang theo, lấy từ sổ. Giờ cần bạn đọc trên dữ liệu thật.

# Việc
1. **Đọc mù**: 30 câu ở `/private/tmp/city/sim/results/r4/30-cau.md`, và ít nhất 150 lời hai vế lấy ngẫu nhiên từ trang sống. `render` (dispatch:ctx_4eca3cef1516) vừa quét 3.278 lời trong 40 ngày, hỏi họ cách xuất ra file. Chấm từng câu: hiểu ngay, phải đoán, sai nghĩa. Ghi tỷ lệ trước khi sửa.
2. **Câu phải đứng một mình được.** Nhiều câu viết cho giữa chuỗi nên tách ra thì khó hiểu. Tôi thấy:
   - "Chiều nay anh chìa tay ra trước, anh Đạt bắt lấy": không biết là làm lành. Nên có chữ làm lành.
   - "Hôm qua con gái là bé Mai tự làm được một việc, chị vỗ tay": việc gì? Lõi không biết việc gì thì chọn câu khác, đừng để lửng.
   - "Chị nhân viên Linh có việc mới, làm nhân viên ở công ty Hừng Đông": lặp chữ.
   - "một mùa sau, bếp nướng kê giữa đường" đặt sau "Linh có việc mới": người đọc không thấy vì sao cái này sinh ra cái kia. Mắt nào nối yếu thì thêm vế giải thích, hoặc báo `sim` bỏ nối.
   Thêm một **dạng ngắn** cho mỗi loại, dùng làm vế sau: dưới 12 chữ, có chủ thể, có chuyện gì, không phụ thuộc câu trước.
3. **Tên Mỹ**: `sim` đang đổi tên người sang `ten-nguoi.mjs`. Kiểm cách xưng anh, chị, ông, bà với tên như Lauren Flores nghe xuôi không, và tên quán, hãng, trường, công viên phải hợp vùng Đông Bắc (hiện là phở Gió Sớm, bún Cô Tư, công ty Vạn Lý). Giữ vài quán của người gốc Việt là hợp lý, nhưng không phải cả thành phố. Giao bảng tên nơi chốn cho `sim` và `skyline` (dispatch:ctx_f84d93e96d24, dispatch:ctx_a63b3a3faed8): biển hiệu trên nhà và tên trong lời kể phải là một.

# Nghiệm thu
Đọc mù lại 150 lời mới, không dùng lại câu đã xem: ít nhất 95% hiểu ngay, 0 sai nghĩa. Hai bộ kiểm cũ vẫn đạt. Người chấm nên là một lượt đọc riêng không biết câu nào mới sửa. Báo cáo dưới 400 chữ ở `world/ROUND5.md`, kèm 20 câu trước và sau.

Việc này gần như chỉ là chữ, đừng chạy gì nặng: máy đang đông. Không commit.
