Vòng 6 nhận, đạt. Tôi đã mở cháy, mưa, tuyết trên cổng 5421: 0 lỗi, và xem hết ảnh trước sau. Đính chính về phép "đúng chỗ" là đúng cách làm, cứ giữ như vậy.

Trả lời hai câu cần quyết:
1. Nhà hàng, quán nhiều chỗ đứng: đã nhắn `sim`. Khi lõi mới có thì bỏ phần tự tản.
2. Bộ người mới của `art`: ghép ở mục 2 dưới đây.

# Việc kế, làm theo thứ tự

Trang người dùng đang mở ở cổng 5421: làm ở cổng 5411, chạy ổn mới chép sang.

## 1. Chặn ngay ở phần hiện: chuyện trẻ em qua đời (làm trước, chép sang 5421 luôn)
Ảnh `truoc-sau-dem.jpg` vẫn có "Bé Oanh qua đời vì không được chữa". Luật đã chốt: trẻ em bị đánh hoặc qua đời không bao giờ lên bảng chuyện, không có dấu trên phố, máy quay không tự tới. Chặn tạm ở `live/`, xét theo tuổi của người trong sự kiện (dưới 16), không xét theo chữ "Bé". `sim` đang chặn ở bộ chọn; có lõi mới thì bỏ phần tạm. Chuỗi Vì sao của chuyện khác mà đi qua sự kiện đó thì chỉ ghi một câu, không có nút bay tới. Bằng chứng: chạy ít nhất 20 ngày thành phố có trẻ em qua đời trong sổ, đếm số lần lọt ra bảng phải bằng 0.

## 2. Động tác
Chép bộ 27 động tác của `art` (lúc 22:59 hoặc mới hơn). Trước khi chép, kiểm bản đó không làm vệt đỏ quay lại ở 3, 6, 10 m, `low` và `high`. Nối `ACTS` của lõi với đúng động tác: người ở nhà hàng ngồi ăn, người ở chỗ làm làm việc, người bị nạn nằm, đội cứu thương quỳ và khiêng cáng, lính cứu hoả cầm vòi. Động tác nào lõi có mà `art` chưa làm thì ghi ra danh sách và nhắn `art`, đừng tự chế.

## 3. Phần vẽ của bản đồ cảng `citygen-my`
Đọc `/private/tmp/city/art/citygen-my/README.md`, nhất là bảng "Đổi gì so với bản cũ" (`real`, `rise`, `base`, `park`, `water[1]`, `piers`, `held`, `stops`, `buses`).

Chia việc với `skyline` (đang làm `games/city-nha/`):
- **Bạn**: mặt đất, biển, sông, bờ, cầu tàu, đường, dải đậu xe và xe đậu theo `slots(m)`, vỉa hè, trạm và xe buýt theo `busPath`, cầu, cây, ruộng, bãi cỏ chung, đường chân trời của biển, sương xa.
- **`skyline`**: mọi ngôi nhà và 15 công trình biểu tượng, qua một hàm sinh nhà cùng dạng lưới bạn đang nhận.

Nhắn thẳng `skyline` (dispatch:ctx_a63b3a3faed8) để chốt chỗ nối trước khi viết: ai giữ mã nền đất, đừng để hai bản. Trong lúc chờ nhà của họ thì dùng nhà tạm.

Làm ở `dev-city.html?map=cang`, người và xe giả lập như cũ. `dev-live.html` giữ bản đồ cũ tới khi `sim` chuyển lõi sang bản đồ mới. Thứ tự: hiện đại, thuộc địa, rồi ba chặng còn lại. Nước dùng `render/water` của core, soi cảnh ở `high`.

Đẹp theo mẫu `city-skyline` ở cổng 5431, đó là chuẩn hình. Phải đẹp ở ba mức: cả thành phố nhìn từ biển, khu, vỉa hè.

## Trần
Cả cảnh 800 / 450 / 250 nghìn tam giác, 60 lệnh vẽ, gồm cả nhà. Phần nền đất, nước, đường, cây, xe đậu của bạn không quá 180 / 100 / 60 nghìn.

## Bằng chứng
- Mục 1 và 2: ảnh trước và sau cùng giờ, cùng góc; chạy lại phép đúng chỗ, không kém 3.841 trên 4.000.
- Mục 3: ảnh ở ba mức nhìn, ngày và đêm, `high` và `low`, hiện đại và thuộc địa; buýt chạy trọn một tuyến không leo vỉa hè, không xuyên xe đậu, đo bằng số.
- Chrome và WebKit 0 lỗi; lệnh vẽ và tam giác ba mức.
- Tải máy đã xuống khoảng 11. Khi dưới 6 thì đo lại ms thật bằng `tools/bench.sh`; chưa dưới 6 thì ghi rõ là chưa đo.

Xong mỗi mục nhắn tôi một tin status kèm link và ảnh, không đợi xong hết. Phép kiểm trong lúc làm nên xong khoảng một phút; việc độc lập thì chạy song song, tối đa 3 tiến trình. `nice -n 10`. Báo cáo dưới 400 chữ, nối vào `GHEP.md`. Không commit.
