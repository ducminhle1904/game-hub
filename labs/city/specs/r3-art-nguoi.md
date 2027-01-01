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

PHẦN CỦA BẠN: NGƯỜI. Để trong /private/tmp/city/art/nguoi/.
1. Nguồn đáng xem trước, tự kiểm giấy phép: Quaternius (Universal Base Characters, Modular Character Outfits, Universal Animation Library), Microsoft Rocketbox, MakeHuman và MPFB, bộ người CC0 trên poly.pizza và Sketchfab. Lý do bạn từng loại người tỷ lệ thật là "ở mức phố không đọc được mặt và nghề". Giờ phải giải chuyện đó bằng màu áo, dáng người, đồ nghề cầm tay, không quay lại đầu to.
2. Tỷ lệ: người lớn 1,55 tới 1,82 m, đầu bằng khoảng 1/7 tới 1/7,5 chiều cao. Trẻ em theo tuổi có đầu to hơn theo tỷ lệ trẻ thật, không phải người lớn thu nhỏ. Người già có dáng riêng.
3. Mỗi mức A, B, C: một nam, một nữ. Riêng mức bạn thấy hợp nhất thêm: một trẻ em, một người già, và một bộ đồ mỗi thời (nông dân trung cổ, y tá hiện đại, người tương lai).
4. Động tác, chỉ bảy: đứng, đi, nói chuyện, ngồi, nằm, ôm, bế con. Chân không trượt. Mặt không nhíu mày. Ngồi thì gối gập.
5. Giữ cách vẽ của render: lưới lặp, xương nướng vào texture, vùng màu ở _BONE.w, các bậc xa gần, mũ rời. Số xương được tăng. Đề nghị số tam giác mỗi bậc, có thể thêm một bậc cận cảnh cho khoảng 12 người gần nhất. Khớp với giường, ghế, cửa 2,1 m hiện có: chỗ nào hụt thì ghi ra.
6. Trả lời thẳng: người tỷ lệ thật đứng cạnh nhà hiện nay thì nhà có bị giống đồ chơi không? Nếu có, nêu ba thay đổi ở nhà đáng làm nhất, chưa làm.
Nộp: README.md dưới 500 chữ, people.glb, people.bin, people.json cho từng mức cùng dạng với art/engine/out, ảnh anh/ba-muc.jpg (ba mức cạnh nhau và cạnh người Kenney cũ), anh/gan.jpg (mặt, tay), anh/dong-tac.jpg. Rồi gửi worker_done. Tôi sẽ chuyển cho render chụp trong engine thật.
