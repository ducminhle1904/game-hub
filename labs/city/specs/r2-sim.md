Vòng 2 cho nhóm `sim`. Đọc `/private/tmp/city/ROUND2.md` rồi làm đúng phần của `sim`: phản biện ba nhóm kia, lập trường từng mục có tên bạn, thí nghiệm, hợp đồng cuối. Ghi `/private/tmp/city/sim/ROUND2.md`, mã thí nghiệm vẫn trong `/private/tmp/city/sim/`.

Mục 1 (nhịp thời gian và bước chân) là việc quan trọng nhất, làm trước. Không được chữa bằng cách để phần vẽ tự diễn khác mô phỏng: chỗ đứng trên màn hình phải là chỗ đứng trong mô phỏng. Đề xuất tạm sai thì đưa cách khác kèm số.

Bản đồ: dùng bản hiện đại đang có ở `/private/tmp/city/art/citygen/` (đọc `README.md`, `types.ts`). Nhóm `art` đang nới nó lên 1.000 người cùng lúc với bạn; bắt đầu bằng bản hiện có với số dân vừa đủ chỗ, chừa tham số để thay bản đồ, có bản mới thì chạy lại một lượt. Không sửa file của `art`. Chép citygen vào thư mục của bạn trước khi dùng để không bị đổi giữa chừng.

Mục 6 đã chốt đủ ba thời kỳ. Trung cổ và tương lai hiện mới là thay dữ liệu: ghi rõ mỗi thời cần thêm những luật xã hội nào (đối chiếu `/private/tmp/city/world/eras.md`), ước lượng số luật và số file, và trung cổ còn hỏng giới hạn nào.

Giữ các lệnh kiểm chạy theo từng seed song song, không quá 5 tiến trình một lúc vì `art` đang chạy Blender.

Xong khi: `ROUND2.md` dưới 900 chữ đủ bốn phần; bảng đo cho S = 20, 30, 60 kèm lệnh chạy lại; chọn một S và nói rõ phải đổi hằng số nào; mã băm Worker trên Chrome so với Node; kết quả thử mục 10. Kết thúc bằng worker_done, thân thư dưới 250 chữ.
