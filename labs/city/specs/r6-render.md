Bản ghép nhận, rất tốt: tôi đã mở cả cỡ máy tính và điện thoại, bấm Vì sao, 0 lỗi; phim đủ vụ say rượu từ quán tới lúc dọn xong đường.

Bốn câu cần quyết:
1. Giờ xe: `sim` sẽ tính khoảng 6 m/s trong phố. Đã nhắn họ.
2. Công viên, quảng trường nhiều chỗ đứng, chỗ ngồi: `sim` và bản đồ mới của `skyline` lo.
3. Dáng `nu6`: bỏ đúng rồi, giữ bỏ tới khi có tín ngưỡng từng người.
4. Hai lỗi chữ: đã nhắn `sim`. Giữ phần vá tạm.

# Việc kế, vẫn ở `dev-live.html`
Trang này người dùng đang mở ở cổng 5421: làm ở cổng 5411, chạy ổn mới chép sang.

1. **Đêm đọc được**: xe sẫm không chìm vào mặt đường, người bị nạn thấy ngay ở mức Phố (ánh đèn đội cứu hộ, vệt sáng quanh hiện trường, viền sáng nhẹ). Không dùng PointLight.
2. **Cây che hiện trường**: ẩn cả gốc lẫn tán, bóng mờ theo; ở điện thoại không thành chấm thô.
3. **Trong nhà giờ đông**: người đứng tản ra quanh quầy và bàn, không túm giữa phòng.
4. **Cháy, khói, mưa, tuyết** theo sự kiện và thời tiết của lõi: skill `game-vfx`, hạt bằng `render/particles.ts` của core, đường ướt bằng `gloss`. Kiểm bằng `film.mjs`: không HỎNG, dưới 3 nháy một giây. Quay phim một vụ cháy trọn vẹn như vụ say rượu.
5. **Màu nhà tạm**: mái tím, hồng, xanh đậm đang gắt. Lấy bảng màu ở `/private/tmp/city/skyline/anh/` cho nhà tạm; không dựng lại nhà, vì `skyline` sẽ thay.

Bằng chứng: ảnh trước và sau cùng giờ, cùng góc; hai phim; lệnh vẽ, tam giác ba mức; Chrome và WebKit; chạy lại phép kiểm đúng chỗ (3.841 trên 4.000 là mốc, không được kém đi). Báo cáo dưới 400 chữ, nối vào `GHEP.md`. Giới hạn máy như trước.
