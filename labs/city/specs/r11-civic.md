Lõi 2b đã được nhận: `/private/tmp/city/sim/giao-cang-2b-cuoi/` (mã a1bdcfb9a694). Ghép `civ/` vào đó như bạn đang làm ở `civic/ghep/`.

Bạn thấy đúng: lõi chỉ đọc bản đồ một lần, nên việc này lớn hơn danh sách cũ. Tôi chia lại: **`sim` viết phần trong `core/`** nhận `Step`, đọc lại toà vừa đổi và lo những người đang dính; **bạn giữ phần quyết định** xây gì, ở đâu, vì sao, và gọi hàm đó. `sim` sẽ nhắn để chốt tên hàm và kiểu dữ liệu. Phần lớp nối bạn đã nghĩ hay đã viết thì gửi họ, đừng viết tiếp trong `core/`.

Trong lúc chờ:
1. Giải nốt các chỗ đụng khi ghép, chạy được với phần xây dựng tạm tắt: chính trị, kinh tế, luật, phát minh, chữa vấn đề. Cùng seed ra cùng lịch sử, 0 lỗi trạng thái.
2. Sửa nội dung cách chữa cho bốn vấn đề đã chốt ở `r9-civic-3.md` trên lõi ghép.
3. Giao sớm cho `render` một bản mô tả gói tin: thị trưởng, luật, phe, ngân sách, phát minh, công trường; họ cần để vẽ.

Lưu ý từ số của `sim` trên bản đồ mới: tương lai già đi (tuổi trung bình 34 lên 45 sau 36 năm ở seed 83133), đúng chỗ cho vấn đề ít trẻ. Của cải nay chênh hơn: 10% hộ giàu giữ 37 tới 42%.

Seed chấm 9021 tới 9040 vẫn chưa đụng tới. Chấm một lần sau khi có cả phần xây dựng. Ván 350 năm cũ đang chạy mà không còn cần thì dừng cho máy bớt tải.
