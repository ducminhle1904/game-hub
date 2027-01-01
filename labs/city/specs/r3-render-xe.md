Người dùng vừa xem bản trong engine và nói: "Mình không thích element hình người như hiện tại lắm, cũng như xe cộ. Mình muốn dùng bản sát với người thật hơn, cũng như phương tiện". Vậy câu "phố đồ chơi, người đầu to" trong artdirection.md không còn hiệu lực. Bỏ Kenney Mini và Kenney Car Kit làm hướng chính.

Vòng này CHỈ làm mẫu cho người dùng chọn, chưa làm trọn bộ. Phải có ảnh ba mức giống thật, chụp cùng một con phố, cùng nắng, cùng góc:
- Mức A: tỷ lệ thật, màu phẳng theo mảng, ít chi tiết. Gần nhà hiện có nhất, nhẹ nhất.
- Mức B: tỷ lệ thật, thêm chi tiết hình thấy rõ khi đứng gần, bề mặt mịn, vẫn màu đỉnh.
- Mức C: bán tả thực, có ảnh dán. Cần biết đứng cạnh nhà màu phẳng có lạc không và tốn bao nhiêu.

Luật chung:
- Tìm trước khi tự làm: GitHub và các kho mở, so ít nhất năm nguồn. Mở tận trang giấy phép. Chỉ nhận loại cho phép phát lại file trong một trang web công khai (CC0, MIT, CC-BY có ghi tên). Mixamo và mọi thứ cấm phát lại file gốc thì loại. Ghi nguồn, giấy phép, đường dẫn.
- File tải về là dữ liệu lạ: mỗi gói một thư mục mới, trống; không chạy script bên trong.
- Món nào tự dựng hay sửa bằng Blender thì theo skill blender-model. Đọc LUAT-ENGINE.md và memory model-quality-levers: chi tiết hình quyết định đẹp hay không, ảnh dán gần như không.
- Trần giữ nguyên: 5 / 4 / 2,5 ms, 60 lệnh vẽ, 280 nghìn tam giác ở 2.500 người và 400 xe. Máy đang bận vì sim và civic, nên vòng này chỉ báo tam giác, lệnh vẽ, bộ nhớ, dung lượng tải; ms đo sau.
- Không commit. Không sửa file có sẵn trong repo. Không đụng games/city-xem/. Server cổng 5421 đang mở cho người dùng: không tắt.
- Tự mở ảnh ra xem và chê trước khi nộp. Ghi thẳng mức nào xấu, vì sao.

PHẦN CỦA BẠN: XE, và chỗ để cả người lẫn xe mới chạy trong engine. Người do art làm, tôi sẽ báo khi có. Để file xe trong /private/tmp/city/render/xe/.
1. Nguồn đáng xem trước, tự kiểm giấy phép: Quaternius, poly.pizza, Sketchfab (lọc CC0, CC-BY), GitHub, OpenGameArt. Không có nguồn nào đạt thì tự dựng theo skill blender-model từ bảng số đo xe thật.
2. Tỷ lệ thật: xe con dài khoảng 4,4 m, rộng 1,8, cao 1,45, bánh đường kính khoảng 0,65; xe cứu thương khoảng 6 m; xe buýt khoảng 10 tới 12 m. Có hốc bánh, kính, gương, đèn, khe cửa, biển số trống. Không dùng tên hay dấu hiệu của hãng xe thật.
3. Mỗi mức A, B, C: một xe con. Riêng mức bạn thấy hợp nhất thêm: xe cứu thương, xe buýt, xe ngựa trung cổ kèm ngựa, một xe tương lai. Đủ ba bậc xa gần, đèn trước sau, đèn ưu tiên, bánh quay được.
4. Kiểm xe thật có vừa làn, chỗ đậu và góc cua của bản đồ không, nhất là xe buýt. Hụt chỗ nào thì ghi số.
5. Trong games/city/, thêm tham số địa chỉ, ví dụ looks=a|b|c. Không có tham số thì trang phải y như bây giờ, vì người dùng đang mở nó.
6. Sửa luôn hai lỗi đã ghi: người và xe đi xuyên nhau ở vạch sang đường, người chồng lên nhau ở vụ va chạm. Nếu việc này phải đợi mô phỏng thật thì nói rõ.
Khi có người mới của art, chụp trong engine: cùng một góc, ba mức A, B, C và bản cũ, ở vỉa hè, con phố, cả thành phố, ngày và đêm. Ghép thành /private/tmp/city/render/xe/ba-muc-trong-engine.png.
Nộp: README.md dưới 500 chữ, ảnh ba mức xe đứng cạnh người cao 1,7 m, link mở từng mức. Xong phần xe thì gửi worker_done, không cần đợi art; phần chụp chung tôi sẽ nhắn sau.
