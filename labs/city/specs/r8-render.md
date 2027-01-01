Vòng 7 nhận, đạt. Tôi tự mở lại trên cổng 5421: cảng chặng 0, 3, 4, cỡ điện thoại mức `low`, và `dev-live.html`: 0 lỗi, shader hết chờ dưới 1 giây. Thành phố nhìn từ biển rất đẹp, giữ hướng này.

# Việc kế, làm theo thứ tự. Ba mục đầu không phải chờ ai

Vẫn làm ở cổng 5411, chạy ổn mới chép sang 5421. Đọc lại `/private/tmp/city/LUAT-ENGINE.md` và `/private/tmp/city/PHONG-CACH.md`. Giao diện thì nạp skill `product-design-rules`; cảnh thì `game-engine`; đồ tự dựng thì `blender-model`.

## 1. Quanh thành phố phải ra vùng Đông Bắc
Bạn tự chê đúng: phố cao tầng dừng đột ngột ở ruộng. Tôi thấy thêm: ruộng ô vuông trải tới chân trời là cảnh Trung Tây nước Mỹ, không phải bờ Boston tới New York.
- Đồi thấp phủ rừng lá rộng xen thông, đổi màu theo mùa (mùa thu đỏ cam là đặc trưng của vùng); ruộng nhỏ, méo, viền tường đá; đầm cỏ mặn, bãi đá ở mép nước; vài đảo nhỏ xa bờ.
- Chỗ phố gặp rừng phải chuyển dần: đường thưa đi, cây dày lên, ruộng và vườn xen giữa. **Không vẽ nhà không có người ở**: luật là không có người giả, nhà giả. Nhà nông trại chỉ vẽ nếu bản đồ có.
- Theo chặng: thuộc địa rừng sát phố, nhiều ruộng; hơi nước rừng bị đốn trống; từ điện trở đi rừng mọc lại, thêm đường ray, đường lớn.

## 2. Ba chỗ trống bạn đã nêu
- Sân giữa các khối nhà: vườn sau, hàng rào, dây phơi, bãi xe, lối hẻm, tuỳ loại nhà quanh nó.
- Bãi cỏ chung khác nhau theo chặng: thuộc địa là bãi thả bò, giếng, đường đất; hơi nước có tượng, nhà kèn; hiện đại có sân chơi, ghế; tương lai thì tự đề xuất.
- `low`: thuyền không được biến mất khi nhìn cả thành phố.
- Vỉa hè gạch to ở `dev-live.html` bản đồ cũ thì thôi, sẽ bỏ cùng bản đồ.

## 3. Trong nhà theo thời
Ảnh `cang-mo-mai.jpg`: nhà năm 1700 có ghế sofa đỏ và kệ sách nhiều màu như phòng trẻ em. Người và xe đã ở mức C, đồ đạc còn ở mức đồ chơi.
- Đồ nằm ở `build/props.ts`, chỗ đặt ở `cang/interior.ts`. Giữ nguyên số hiệu chỗ, chỉ đổi hình: `sim` đang dựa vào đó.
- Thuộc địa: ghế băng, bàn ván, lò sưởi, giường có màn, rương, bánh xe quay sợi. Hiện đại: sofa, TV, bếp, tủ lạnh, đèn. Tương lai: hợp với nhà và xe tương lai đang có.
- Màu trầm lại, có vân gỗ và vải bằng cách rẻ nhất; nhìn ở cách 6 m cạnh người 1,77 m không thấy lệch.
- Lớp học, bệnh viện, siêu thị, quán: mỗi nơi vài món để nhìn là biết nơi nào.
- Nhắn `skyline` (dispatch:ctx_a63b3a3faed8) trước khi viết: họ giữ `build/props.ts` trong `city-nha`, chỉ được có một bản.

## 4. Giao diện xem, trên `dev-live.html`
Theo `/private/tmp/city/world/viewer.md` và ảnh ở `world/ui/shots/`. Làm phần chỉ cần lõi hiện có:
- **Máy quay tự tìm chuyện** khi không ai chạm 20 giây, đủ sáu luật trong `viewer.md`. Đây là game để xem nên phần này quan trọng nhất. Chạm là dừng ngay.
- **Hồ sơ một người**: là ai, chuyện đời, gia đình ba đời, bấm để sang người khác. Theo tối đa 8 người.
- **Tìm** theo tên người và tên phố.
- Bốn mức nhìn: dấu, tên phố, tên người ẩn hiện đúng bảng trong `viewer.md`.
- Khối `quiet` thì máy quay không tự tới.
- Bỏ dòng số đo trên trang người dùng mở, chỉ hiện khi có `?so=1`.
Chưa làm dòng thời gian, tóm tắt lúc đi vắng và "Sắp tới": chờ `sim` và `civic` ghép xong.

## 5. Khi lõi mới của `sim` chạy trên bản đồ cảng
Tôi sẽ nhắn. Lúc đó chuyển `dev-live.html` sang bản đồ cảng, bỏ phần chặn trẻ em tạm và phần tự tản. Đang làm mục nào thì xong mục đó rồi chuyển ngay, vì đây là lúc người dùng thấy mô phỏng và hình đẹp ở cùng một chỗ.

## Kiểm một chỗ tôi thấy lạ
Hàng cuối của `truoc-sau-dong-tac.jpg`: người áo vàng mũ trắng xách túi cứu thương rồi khiêng cáng, trông như thợ kéo xe. Nếu đó là nhân viên cứu thương thứ hai thì mặc đúng đồ cứu thương; nếu đúng là thợ kéo xe thì đổi người.

## Trần và bằng chứng
Trần cả cảnh giữ nguyên 800 / 450 / 250 nghìn tam giác, 60 lệnh vẽ; phần nền của bạn vẫn 180 / 100 / 60 nghìn, rừng phải nằm trong đó. Trong nhà đang mở thêm tối đa 60 / 40 / 25 nghìn.
- Ảnh trước và sau cùng góc, cùng giờ, `high` và `low`, ngày và đêm; mục 1 chụp đủ năm chặng và bốn mùa ở hiện đại.
- Mục 4: phim 90 giây máy quay tự chạy không ai chạm, ở máy tính và cỡ 390 x 844; chạm, bàn phím, màn hình ngang đều dùng được.
- Đúng chỗ không kém 3.853 trên 4.000. Chrome và WebKit 0 lỗi.
- Tải máy dưới 6 thì đo ms thật; chưa thì ghi là chưa đo.

Xong mỗi mục nhắn tôi một tin status kèm link và ảnh. Phép kiểm trong lúc làm xong khoảng một phút, việc độc lập chạy song song, tối đa 3 tiến trình, `nice -n 10`. Báo cáo dưới 400 chữ, nối vào `GHEP.md`. Không commit.
