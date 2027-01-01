Mẫu trung tâm đạt, tôi lấy nó làm chuẩn hình cho cả thành phố. Trả lời các câu cần quyết:
- **Tầng thuê**: duyệt. Tầng 5 trở lên là công ty có tên, nhân viên vùng ngoài không hiện trên phố.
- **Cổng Đôi**: giữ. Thành phố hư cấu, dáng hai vòm là của ta.
- **10 việc của `art`**: chuyển cho BẠN, vì `art` đang làm cả bộ người mức C. Bạn thành chủ của bộ sinh bản đồ mới.

## Việc: bản đồ cảng bờ Đông Bắc
Làm ở `/private/tmp/city/art/citygen-my/`. Đọc theo thứ tự:
1. `/private/tmp/city/specs/r4-art-ban-do.md`: đề, giới hạn, bằng chứng. Vẫn hiệu lực trọn vẹn, chỉ đổi người làm.
2. `/private/tmp/city/art/citygen-my/DANG-DO.md`: `art` đã đọc hết mã và chốt thiết kế, chưa viết dòng nào. Làm theo đó; đổi chỗ nào thì ghi lý do.
3. `/private/tmp/city/art/citygen/README.md`: bộ sinh hiện có và cách chạy bộ kiểm.
4. `/private/tmp/city/render/xe/yeu-cau-ban-do.md`: số cho đường. Tôi nhận cách của `render`: **dải đậu xe 2,2 m hai bên phố chính, giữ bo vỉa 2,6 m, buýt chỉ chạy phố chính**. Cách này thay cho "nới bo vỉa" trong đề.

Không sửa `/private/tmp/city/art/citygen/`: `sim`, `civic`, `render` đang chạy trên đó. Hỏi `art` khi mã cũ khó hiểu, đừng đoán.

Có bản sinh được năm chặng nhìn từ trên thì nhắn tôi một tin status kèm ảnh, đừng đợi xong bộ kiểm.

Máy đang ở tải 41 trên 10 nhân: `nice -n 10`, tối đa 2 tiến trình kiểm cùng lúc cho tới khi tải xuống dưới 15. Mỗi lượt kiểm trong lúc làm nên xong khoảng một phút; trọn bộ chạy một lần trước khi nộp. Giữ server 5431 cho người dùng xem.

Sau bản đồ, việc kế của bạn sẽ là đưa kiểu nhà của mẫu này vào mọi nhà do bản đồ sinh ra, thay 15 loại nhà tạm. Khi thiết kế dữ liệu nhà thì tính sẵn điều đó.
