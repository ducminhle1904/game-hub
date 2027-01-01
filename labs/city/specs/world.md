Nhóm `world`: thị trường, thời kỳ, danh mục sự kiện, trải nghiệm người xem, bản một trang.

Đọc `/private/tmp/city/BRIEF.md` trước, đó là đề bài và luật chung. Bạn làm phần `world`, ghi vào `/private/tmp/city/world/`. Nạp skill `game-keywords` (phần design.md và search.md) và `product-design-rules` khi thiết kế giao diện người xem.

## Việc 1: khảo sát thị trường (ra `market.md`)
Ít nhất 15 game hoặc tác phẩm có yếu tố "ngồi xem thế giới sống": gợi ý WorldBox, Tomodachi Life, The Sims, RimWorld, Dwarf Fortress, Cities: Skylines (theo chân dân), SimTower, Project Highrise, Townscaper, Kairosoft, The Universim, BitLife, Little Alchemist kiểu idle, Mini Motorways, Watch Dogs Legion (lý lịch người qua đường), Shadows of Doubt (thành phố dân thật), cùng dự án mở và bản web. Mỗi cái: lấy được gì cho mình, họ sai ở đâu (đọc lời chê của người chơi, ghi nguồn). Kết luận: vì sao người ta xem lâu, vì sao họ bỏ, và khoảng trống mà game này lấp.

## Việc 2: thời kỳ (ra `eras.md`)
Đề xuất 4 tới 6 thời kỳ từ quá khứ tới tương lai giả tưởng. Đây là thế giới giả tưởng: có thể pha chút hư cấu nhưng mỗi thời phải có luật xã hội riêng làm sự kiện khác hẳn, không chỉ thay áo. Với mỗi thời: nơi chốn, nghề, phương tiện, ai cứu hộ khi có sự cố, bệnh và mối nguy, luật lệ, tiền, yêu đương và gia đình, tin tức lan ra sao. Lập bảng tương đương giữa các thời (ví dụ xe cứu thương bằng gì ở thời trung cổ, ở tương lai). Trả lời: chuyển thời thì cùng một thành phố lớn lên qua các thời hay mỗi thời một thành phố riêng? Chọn một cho đợt đầu, nêu lý do. Kho model đang có trên máy: `~/git/game-assets-raw/kaykit/` (Medieval Hexagon, City Builder, Space Base, Restaurant, Furniture, Halloween, nhân vật Adventures); nhóm `art` kiểm chi tiết.

## Việc 3: danh mục sự kiện (ra `events.md`)
Tối thiểu 80 loại sự kiện gốc, viết thành luật chứ không thành kịch bản: điều kiện, vai, hậu quả lên trạng thái, có thể gây ra loại nào khác, thấy gì ở mức phố, thấy gì ở mức cả thành phố, tần suất hợp lý. Phủ đủ: hằng ngày, tình cảm, gia đình, tiền bạc, công việc, tội phạm, sức khoẻ, tai nạn, thiên tai, chính trị, lễ hội, chuyện kỳ ảo riêng từng thời. Vẽ đồ thị "gây ra": loại nào thành ngõ cụt, loại nào là đầu mối nối nhiều nhánh. Chọn 25 loại cho đợt đầu, ưu tiên loại nối nhau nhiều nhất. Có chuyện buồn, bạo lực (chết, án mạng) thì nêu mức thể hiện phù hợp với hub cho nhóm bạn và gia đình.

## Việc 4: trải nghiệm người xem (ra `viewer.md` và ảnh dựng giao diện)
- Người xem làm gì mỗi 30 giây, 5 phút, và vì sao mai quay lại. Không chơi nhưng không được trống rỗng.
- Zoom liền mạch: cả thành phố, khu phố, con phố, trong nhà. Mỗi mức thấy gì, chữ và biểu tượng gì hiện, cái gì ẩn.
- Tìm chuyện: bảng tin, dấu hiệu trên bản đồ, theo chân một người, gia phả, "vì sao chuyện này xảy ra" (truy nguyên nhân), máy quay tự động đi tìm chuyện hay khi người xem không làm gì.
- Tốc độ thời gian, tua, ngắt quãng khi có chuyện lớn. Mở lại sau một ngày thì thế giới đã sống thêm chưa, tóm tắt gì.
- Người xem có được tác động nhẹ không (thả một biến cố, đặt tên một người)? Người dùng nói là không chủ động chơi: mặc định là không, nếu đề xuất thì để riêng thành lựa chọn.
- Chuột, phím và chạm một tay trên điện thoại.
- Dựng 4 tấm giao diện tĩnh bằng HTML rồi chụp PNG (máy tính 1600x900 và điện thoại dọc): toàn thành phố, mức phố đang theo một người, một sự cố lớn, hồ sơ một người kèm chuỗi nguyên nhân. Nền có thể là khối màu, đánh giá bố cục và chữ.

## Việc 5: bản một trang (ra `onepager.md`)
Theo mẫu trong skill `game-keywords`, dưới 450 chữ, chỉnh mẫu cho hợp game chỉ xem. Đề xuất 5 tên tiếng Việt kèm id thư mục.

## Xong khi
Đủ các file trên cùng `REPORT.md`; mỗi nhận định về game khác có nguồn; ảnh giao diện đã mở ra xem và sửa ít nhất một lượt. Kết thúc bằng worker_done, thân thư tóm tắt dưới 300 chữ.
