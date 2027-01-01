Vòng 2 cho nhóm `render`. Đề đã rộng hơn vòng 1 nhiều, đọc lại theo thứ tự: `/private/tmp/city/SCOPE2.md` (yêu cầu mới, gồm mục Dòng thời gian), `/private/tmp/city/ROUND2.md` (phần `render` và các mục có tên bạn), `/private/tmp/city/art/ROUND2.md` cùng `/private/tmp/city/art/engine/README.md` (đồ giao cho bạn), `/private/tmp/city/world/ROUND2.md` mục 1. Ghi `/private/tmp/city/render/ROUND2.md`; mã vẫn trong worktree của bạn, chỉ dưới `games/city/`, không commit.

## Thí nghiệm, theo thứ tự ưu tiên
1. **Đồ thật trong engine.** Đưa bản đồ hiện đại 1.000 người của `art` (sông, quảng trường, phố không đều), nhà sinh bằng `house()` và người Kenney vào trang thử, thay bàn cờ và KayKit. Chỉ căn hộ và bệnh viện có bản 1.500 tam giác; loại chưa có thì dùng `house()` gần nhất hoặc khối đơn giản có cửa sổ và màu mái việc công, ghi rõ loại nào là tạm. Chép file của `art` vào worktree, không import từ `/private/tmp`.
2. **Ảnh so với ảnh mẫu.** Chụp đúng góc `modern-far` và `modern-near` trong `/private/tmp/city/art/shots/v2/`, đặt cạnh nhau, nói thẳng thua ở đâu rồi sửa ánh sáng, màu, góc chúc 45 tới 50 độ ít nhất hai lượt. Giữ đủ các lượt. Ban đêm làm lại: mức phố đang quá sáng, mức thành phố chưa thấy cửa sổ sáng.
3. **Thành phố đổi hình lúc đang chạy.** Xây, nâng tầng, phá một nhà và mở thêm một đường khi camera đang nhìn. Đo khung dài nhất. Mục tiêu dưới 8 ms cho phần thêm, không nháy. Rồi thử chế độ lướt lịch sử: 12 thay đổi mỗi giây trong 30 giây, ánh sáng đứng yên theo góp ý của `world`.
4. **Ba thời chung một khung.** Phố cổ, nhà hiện đại, nhà tương lai đứng cạnh nhau trong engine, nạp theo món chứ không thay cả bộ.
5. **Mở mái một công trình không phải nhà dân** (bệnh viện hoặc trường), vì 45% chuyện xảy ra ở đó.

Làm được tới đâu thì dừng ở ranh giới mục, đừng bỏ dở giữa hai mục. Mục 1 tới 3 bắt buộc.

Đo như vòng 1: `scenes.mjs --cost` ở ba mức, bốn mức zoom, 1.000 và 2.500 người, `--dpr` 1 và 2, thêm WebKit soi lỗi. Nhóm `sim` và `civic` đang chạy CPU nặng: số nào đo lúc máy bận thì đánh dấu, nhưng không chờ quá 10 phút cho một lượt đo.

Trả lời hai điểm `art` nêu: 48 bit cửa sổ mỗi nhà, và thay một ô gộp khi nhà đổi.

Mục 6: ghi rõ phần vẽ phải thêm gì để đi trọn chặng ba thời, tính bằng số việc.

Chuẩn bị trang thử cho điện thoại: một địa chỉ mở thẳng mức `low`, hiện số khung mỗi giây và lỗi ngay trên màn hình, tự chạy zoom ra vào trong 60 giây rồi in kết quả lên màn hình để người dùng chụp lại. Ghi lệnh mở cho máy cùng mạng Wi-Fi, chưa cần mở.

## Xong khi
`ROUND2.md` dưới 900 chữ đủ bốn phần; ảnh cặp mẫu và engine cho hai góc, ngày và đêm; bảng ms; số đo khung dài nhất khi thành phố đổi hình. Tắt server bạn mở. Kết thúc bằng worker_done, thân thư dưới 250 chữ.
