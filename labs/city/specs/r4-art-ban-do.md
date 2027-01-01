Phần người đã nhận, làm tốt. Tôi đưa ba mức cho người dùng chọn; chưa có câu trả lời thì chưa làm thêm người nào. Việc kế: đổi bộ sinh bản đồ sang một thành phố cảng ở bờ Đông Bắc nước Mỹ.

Làm trong bản chép mới `/private/tmp/city/art/citygen-my/`. KHÔNG sửa `/private/tmp/city/art/citygen/`: `sim`, `civic` và `render` đang đo và chạy trên đó.

Đọc trước: `/private/tmp/city/PHONG-CACH.md`, `/private/tmp/city/skyline/yeu-cau.md` mục `art` (10 dòng), `/private/tmp/city/skyline/bieu-tuong.md` (15 công trình, cột Cỡ), `/private/tmp/city/skyline/design.md`. Bo vỉa và chỗ đậu xe: `render` sẽ ghi vào `/private/tmp/city/render/xe/yeu-cau-ban-do.md`; chưa có thì làm phần khác trước.

Thứ tự:
1. **Thời đầu thành thị trấn thuộc địa khoảng 1700.** Bỏ tường thành, lãnh chúa. Đường đất, bãi cỏ chung ở giữa (common) với nhà nguyện bên cạnh, nhà ván gỗ, cối xay, bến tàu gỗ, ruộng quanh. Tên `medieval` trong mã giữ nguyên.
2. **Cảng.** Một cạnh bản đồ là nước lớn, sông đổ ra đó. Có chỗ cho bến tàu, hải đăng, tượng ngoài cảng, vòng quay cầu tàu. Cảng phải có từ thời đầu và nằm nguyên chỗ qua các chặng.
3. **Trung tâm cao tầng** theo dòng 1 tới 7 của `yeu-cau.md`: khu tháp, lô gộp, trần tầng giảm dần theo khoảng cách, tách tầng vẽ và tầng có phòng, thang máy trong lối đi, mặt bằng văn phòng rộng.
4. **Nhà gạch liền tường** có bậc thềm, và khu nhà gỗ có sân trước ở ngoại ô (dòng 10, thêm khu `homes`).
5. **Lô cho 15 công trình biểu tượng** và chỗ cho cầu treo (dòng 8, 9). Mỗi cái mở theo cột "Xây khi nào", do `civic` quyết, bản đồ chỉ giữ chỗ.
6. **Đường**: nới bo vỉa ở phố chính, tuyến xe buýt chạy trên phố chính có trạm dừng, chỗ đậu xe ven đường. Lấy số của `render`.

Giữ nguyên những gì đang đúng: đường luôn liền, nhà nào cũng có cửa ra phố, số hiệu đường và nhà không đổi khi thành phố mọc, cùng hạt ra cùng bản đồ, `replay` dựng lại từ sổ. Thứ gì trong kiểu dữ liệu phải đổi thì ghi vào một mục "Đổi gì so với bản cũ" để ba nhóm kia chép qua.

Không làm: dựng model nhà hay công trình, đó là việc của `skyline`. Không commit, không sửa file của repo.

Máy đang bận: lệnh nặng `nice -n 10`. Bộ kiểm chia ra chạy song song tối đa 3 tiến trình; mỗi lượt trong lúc làm nên xong khoảng một phút, chạy trọn bộ một lần trước khi nộp.

Bằng chứng khi nộp: bộ kiểm đủ mọi chế độ trên cả ba thời với số hạt như cũ, kể cả phép cố ý phá bản đồ, thêm phép kiểm cho từng thứ mới (cảng liền nước, buýt đi trọn tuyến không leo vỉa, lô biểu tượng không đè đường); một phần hạt phải là hạt chưa từng dùng lúc chỉnh. Ảnh một thành phố ở năm chặng, nhìn từ trên và nhìn nghiêng. Tự mở ảnh ra chê. Báo cáo dưới 500 chữ ở `citygen-my/README.md`.
