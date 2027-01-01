Nhóm `skyline`: đường chân trời, nhà cao tầng và công trình biểu tượng cho game thành phố tự hành.

Đọc theo thứ tự trong /private/tmp/city/: PHONG-CACH.md, BRIEF.md, LUAT-ENGINE.md, HOP-DONG.md, TINH-TRANG.md, render/ROUND2.md, art/citygen/README.md, art/engine/README.md. Trong repo: skill game-engine, blender-model, packages/core/CLAUDE.md. Ghi mọi thứ vào /private/tmp/city/skyline/.

GIAI ĐOẠN 1, làm ngay, không chạy Blender hay trình duyệt nặng vì máy đang quá tải:
1. research.md, dưới 900 chữ. SimCity 2013 trông đẹp nhờ những gì cụ thể, kèm nguồn thật. Cách làm mặt tiền nhiều cửa sổ mà ít tam giác: vẽ cửa sổ bằng shader, interior mapping, mô-đun lặp. Tìm trên GitHub ít nhất sáu dự án three.js hay WebGL dựng nhà cao tầng, thành phố thủ tục; so cách làm, giấy phép, lấy gì.
2. design.md, dưới 1.200 chữ, trả lời bằng số:
   a. Bản đồ hiện cao nhất 13 tầng, dân 600 tới 3.000. Một toà 50 tầng chứa cả nghìn người. Muốn có đường chân trời thì bao nhiêu toà, cao bao nhiêu tầng, rộng bao nhiêu, đứng ở đâu? Tầng nào có người thật của mô phỏng, tầng nào không? Luật đang có: người thấy trên phố là người mô phỏng thật, cửa sổ nhà ở sáng khi có người thức. Đề nghị cách giữ luật đó mà trung tâm vẫn sáng đèn, ví dụ cửa sổ văn phòng sáng theo giờ làm của công ty. Nêu hai phương án và chọn một.
   b. Nhà cao che phố: camera, làm mờ hay cắt nhà phía trước thế nào khi zoom xuống vỉa hè.
   c. Dáng nhà theo thời kỳ kiến trúc Mỹ: gạch và gang cuối thế kỷ 19, art deco thụt bậc, hộp kính giữa thế kỷ 20, tháp kính hiện nay, tháp tương lai. Mỗi loại thay phần nào để không lặp.
   d. Ngoại ô và khu giữa: nhà gỗ có hiên, dãy nhà gạch có bậc thềm và thang sắt, quán ven đường, trạm xăng, trường có sân bóng, bồn nước trên mái.
   e. 12 tới 16 công trình biểu tượng, mỗi thời có ít nhất ba: tượng đài bến cảng, cầu treo, nhà vòm, tháp art deco, cổng vòm, tháp ngắm cảnh, sân bóng, vòng quay bến tàu, chữ lớn trên đồi, ga trung tâm... Mỗi cái ghi: gốc cảm hứng, tình trạng bản quyền kiểm ở đâu, dáng riêng, cỡ, ai dùng nó để làm gì trong mô phỏng, và sự kiện nào khiến thành phố xây nó.
   f. Trần: 5 / 4 / 2,5 ms, 60 lệnh vẽ, 280 nghìn tam giác, nặng nhất hiện nay đã 258 nghìn. Chỉ ra chỗ cho nhà cao lấy từ đâu.
3. Gửi tôi một tin ngắn khi xong giai đoạn 1, rồi làm tiếp giai đoạn 2 khi tải máy (lệnh uptime, số đầu) dưới 12.

GIAI ĐOẠN 2, mẫu chạy trong engine:
- Trang riêng games/city-skyline/dev-skyline.html trong worktree này, theo mẫu của skill game-engine, chỉ createPipeline của core. Không sửa games/city/ (nhóm render đang làm), không đụng games/city-xem/, không tắt cổng 5421. Dùng cổng 5431, 5432.
- Một trung tâm kiểu Mỹ: ít nhất 12 nhà cao đủ các kiểu ở mục c, 3 công trình biểu tượng, một dãy phố ngoại ô, sông có cầu treo. Ngày, hoàng hôn, đêm.
- Ảnh ba mức nhìn: cả thành phố có đường chân trời, khu phố, vỉa hè nhìn lên. Mở ảnh ra tự chê theo look.md, sửa ít nhất ba lượt.
- Số: tam giác, lệnh vẽ, bộ nhớ, dung lượng tải. ms đo sau, lúc máy rảnh.

Luật: không commit, không sửa file có sẵn trong repo, model tự dựng theo skill blender-model. Mỗi điều nêu ra ghi rõ đã đo, đã đọc hay phán đoán. Việc trùng với bản đồ của art (cao tầng, lô, đường) thì ghi thành danh sách yêu cầu, đừng tự sửa citygen.
Nộp: REPORT.md dưới 700 chữ, ảnh, link mở trang, rồi gửi worker_done.
