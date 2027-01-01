Vòng 2 cho nhóm `art`. Đọc `/private/tmp/city/ROUND2.md` rồi làm đúng phần của `art`: phản biện ba nhóm kia, lập trường từng mục có tên bạn, thí nghiệm, hợp đồng cuối. Ghi `/private/tmp/city/art/ROUND2.md`, đồ giao cho `render` để trong `/private/tmp/city/art/engine/`.

Làm bản đồ đủ 1.000 người TRƯỚC (nhóm `sim` đang chờ), xong thì gửi tin cho điều phối bằng cách ghi rõ đường dẫn trong ghi chú task, rồi mới tới nhà và người.

`engine/` phải có `README.md` ghi: danh sách file, đơn vị, hướng, tên bậc chi tiết, tên mảnh kính, bảng vùng màu, danh sách dáng người và số khung. Đọc cách nướng của `render` ở `__REPO__/games/city/tools/bake.mjs` để đồ của bạn chạy qua được; chỉ đọc, không sửa worktree đó. Dáng thiếu tối thiểu: nằm (giường và dưới đường), ôm, bế con, loạng choạng, khóc, ngồi bệt. Cho mỗi dáng một ảnh.

Mục 6 đã chốt đủ ba thời kỳ. Ghi danh sách món phải dựng cho trung cổ và cho tương lai (đã có bản thử, sửa từ kho, dựng mới), và cách đưa tỉ lệ nhà tương lai trùng dáng từ 44 tới 50% xuống dưới 10%, có thử trên ít nhất một bản đồ.

Giới hạn: mỗi nhà bản gần dưới 1.500 tam giác, bậc vừa dưới 600, bậc xa dưới 60. Chạy Blender từng việc một.

Xong khi: `ROUND2.md` dưới 900 chữ đủ bốn phần; `check.ts` đạt trên ít nhất 100 seed với bản đồ mới; `engine/` đủ căn hộ, bệnh viện, hai người, các dáng; ảnh so nhà cũ và nhà 1.500 tam giác cùng góc, cùng ánh sáng. Kết thúc bằng worker_done, thân thư dưới 250 chữ.
