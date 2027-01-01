# Vòng 3: `world`, thành phố ở nước Mỹ

Kèm: [danh mục đổi gì](my-hoa.md) · [tên và xưng hô, năm chuyện mẫu](ten-nguoi.md) · [thời đầu tiên](thoi-dau.md) · [15 công trình](cong-trinh.md) · [một trang](onepager.md) · [danh mục đầy đủ](events-v2.md). Bản cũ: `ban-truoc-my/`.

## Kết quả
1. **Dữ liệu đã chuyển xong**, mọi mục trong `events/check-v2.mjs` đạt, `events/run-v2.txt` là kết quả. Sự kiện 310 → **379**, cách chữa 89 → 103, luật 24 → 36, phát minh cả món có sẵn 93 → 116, vấn đề giữ 26. Vui, ấm **63%** số loại. Ba phần tư sự kiện cũ không phải đổi chữ nào.
2. **Tên người**: 12 gốc, 588 tên và họ, người Việt 4% ở hiện đại. Xưng hô: anh John, chị Maria, ông Walter, bà Rosa; lần hai gọi trơn, riêng người từ 55 luôn giữ ông, bà. Gốc gác không vào hàm tính nghề, tiền hay phạm tội.
3. **Thời đầu: chọn thuộc địa 1700**, khớp điều người dùng đã chốt. Giữ trung cổ thì đỡ công nhưng đứt mạch "vì sao".
4. **Nô lệ và người bản địa**: 13 chuyện. Người bị bắt làm nô lệ là người hành động (viết đơn, kiện, bỏ trốn, chuộc nhau). Luật này không cho lợi ích nào, không ai đề xuất lại được, bỏ chậm nhất năm 83. Người bản địa có mặt ở cả năm chặng, có đòi được đất.
5. **Công trình**: đủ 15 cái của `skyline`, mỗi cái một chuỗi nguyên nhân và hai chuyện đời thường. Bộ kiểm xác nhận từng mắt nối được bằng dữ liệu.
6. **Tên game**: giữ **Ngàn Ô Cửa** (`windows`), hợp hơn trước nhờ đường chân trời ban đêm. Đề nghị tên thành phố là Port Lantern, tức Bến Đèn.

## Cần nhóm khác
- **`civic`**: ba cờ cho luật (`given` chỉ có sẵn, `once` bỏ là hết, `by` năm chậm nhất) và hai số đo `bill` (viện phí trên thu nhập), `taxload` (thuế nhà đất trên thu nhập).
- **`sim`**: đọc `events/ten-nguoi.mjs`; hàm `title()` đổi "em" thành "cậu", "cô bé"; bài kiểm chuyện xấu không lệch theo gốc; thân phận con theo mẹ, tắt khi luật bị bỏ.
- **`art`**: nhà ván, nhà họp, bến, tàu buồm, xe mui vải; xe buýt vàng, bãi cỏ, hiên nhà.
- **`skyline`**: khung thép và vách kính là phát minh mở tầng cao, nên nối số tầng vào đó.

## Cần người dùng quyết
1. Con sinh ra theo thân phận của mẹ, đúng luật thời đó: tôi đề nghị **giữ và nói thẳng**.
2. Thành phố ở vùng nào. Chưa chọn vùng thì chưa gọi tên được dân tộc bản địa ở đó.
3. Ai là người Mỹ gốc Phi và người bản địa đọc 13 chuyện trước khi phát hành. Chưa có thì khoá nhóm này.

## Chưa chắc
- Đồ thị là **khả năng**. Nhịp của 379 loại chưa chạy trong mô phỏng.
- Còn phải viết câu kể cho 322 loại.
- Năm chuyện mẫu viết tay, chưa do máy sinh. Chưa ai ngoài nhóm nghe thử.
- Phần trăm gốc gác là tôi đặt.
- Ba nguồn (lá đơn 1773, NK360, tích Lễ Tạ ơn) chặn máy đọc, mới xem qua kết quả tìm kiếm.
