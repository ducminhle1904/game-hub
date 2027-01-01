Người dùng đã chọn mức C cho xe (31/12, 20 giờ 30). Người thì chưa chọn, đợi `art`. Việc này nối tiếp phần xe của bạn: làm con phố xứng với xe, và làm đủ xe cho ví dụ gốc của người dùng ("có xe cứu thương đưa đi bệnh viện, và có 1 đội giải quyết hiện trường").

Đọc lại trước khi làm: `/private/tmp/city/PHONG-CACH.md`, `/private/tmp/city/LUAT-ENGINE.md` (trần tam giác mới ở cuối), skill `game-engine` và `look.md`, skill `surgical-coding`; model tự dựng thì thêm `blender-model`.

Làm theo thứ tự, xong phần nào chụp phần đó:

1. **Xe mức C thành mặc định** ở `games/city/dev-city.html`: không có `looks` thì xe là C, người là mẫu mới tạm đang có. Giữ `looks=cu` để mở bản cũ khi cần so. Thời thuộc địa không được có xe hơi. `games/city-xem/` để nguyên.
2. **Mặt đường và vỉa hè kiểu Mỹ, bờ Đông Bắc**: nhựa xám trung tính (nay ngả xanh), vạch vàng đôi giữa đường hai chiều, vạch trắng giữa các làn cùng chiều và ở vạch sang đường; vỉa hè bê tông ô khoảng 1,5 m (nay viên quá to), bó vỉa sáng màu, nắp cống. Đường thời thuộc địa vẫn là đất.
3. **Đêm**: đèn pha hắt sáng xuống mặt đường, đèn đường rọi tới lòng đường, mặt đường đọc được mà không sáng như ngày. Không dùng PointLight. Kiểm cả ở `low`.
4. **Thêm bốn xe mức C**: xe cứu hoả, xe kéo cứu hộ, xe buýt thành phố, xe bán tải hoặc SUV. Cùng luật nguồn và giấy phép như bảy xe trước, đủ các bậc xa gần, đèn, bánh quay. Biển số khác nhau giữa các xe.
5. **Số cho bản đồ**: ghi vào `/private/tmp/city/render/xe/yeu-cau-ban-do.md` bán kính bo vỉa nhỏ nhất để xe buýt và xe cứu hoả rẽ phải không leo vỉa, theo từng bề rộng đường, và kích thước chỗ đậu ven đường. Tôi nghiêng về: nới bo vỉa ở phố chính, buýt chỉ chạy tuyến trên phố chính. Bạn thấy cách khác rẻ hơn thì nói kèm số. KHÔNG sửa `citygen`, `art` sẽ làm sau khi xong phần người.

Không làm: cây, cỏ, mặt tiền tiệm. Nhóm `skyline` đang làm các thứ đó ở `games/city-skyline/`. Không sửa thư mục của họ. Cần thống nhất màu mặt đường, vỉa hè thì xem ảnh ở `/private/tmp/city/skyline/anh/` rồi chọn cho hai bên khớp nhau.

Giới hạn:
- Máy đang có năm nhóm khác chạy: lệnh nặng để `nice -n 10`, Blender tối đa 2 luồng, một trình duyệt thử một lúc. Phép kiểm tự viết nên xong trong khoảng một phút.
- Chưa đo ms. Báo lệnh vẽ và tam giác ở 2.500 người, 400 xe, cả ba mức, so với trần mới. `low` đang sát trần (246 trên 250 nghìn): thêm xe thì phải bớt chỗ khác.
- Server cổng 5421 và 5431 đang mở cho người dùng: không tắt, và đừng để trang hỏng giữa chừng lâu.
- Không commit, không sửa file có sẵn của repo.

Bằng chứng khi nộp: ảnh trước và sau cùng góc cho mặt đường ngày, mặt đường đêm (high và low); ảnh bốn xe mới cạnh người 1,7 m; soi Chrome và WebKit không lỗi; `NGUON.md` cập nhật. Tự mở ảnh ra chê trước khi nộp. Báo cáo dưới 400 chữ trong `/private/tmp/city/render/xe/README.md`, kèm link mở ngay trên cổng 5421.
