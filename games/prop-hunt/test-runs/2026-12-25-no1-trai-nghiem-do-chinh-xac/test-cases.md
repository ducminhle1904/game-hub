# Kết quả từng ca

| Ca | Kết quả | Quan sát | Bằng chứng |
|---|---|---|---|
| T01 Ngắm bắn | **fail** | 850 lần trỏ đúng món: đạn tới món đó 63,7%, trúng món thật khác 18,5%, trúng tường/vật chắn 17,9%. Dưới 7 m: 75,2% của 265 | aim-*.log, shots-*.log |
| T02 Bắn người chạy | **fail** | Tính cả vật chắn: ping 3 ms 29/33, ~75 ms 19/82, ~153 ms 24/62, ~315 ms 30/52. Khi thoáng: 29/29, 19/19, 24/24, 30/38. Bù trễ đúng, lỗi nằm ở T01 | net-*.log |
| T03 Vùng trúng đạn | **fail** | 379 model: không trượt chỗ thấy rõ (0%). 42% vùng trúng là khoảng trống (trung vị), 109 model >50%. 42 model đồ thật cho đạn lọt qua >20% phần thấy rõ, đồ giả thì chặn | shape.log |
| T04 Giả dạng | **fail** | Món thường giống hệt. Lộ: 23 món nhuộm màu, 8 món cỡ 0,9 (trên 1257). 44 món đi xuyên được, giả dạng thì cản hoặc nâng thợ săn | guise-*, soft.log |
| T05 Kỹ năng, vũ khí | **fail** | 14/14 kỹ năng, 4/4 vũ khí chạy. Tiếng khiêu khích số 0 ra tiếng ngẫu nhiên. Bấm lúc hồi chiêu chỉ kêu, không hiện gì | sim-ability.log, keys-*.log |
| T06 Tương tác, biến hình | **fail** | Tương tác 180/182, còn 2 là cổng sau kho hầm ngục không phản hồi khi đứng sát. Biến hình: 41/2503 lần giao diện báo được nhưng server từ chối, không báo gì. Hầm ngục có 1 vật phẩm chỉ tới được khi mở cổng | sim-reach.log |
| T07 Ba chế độ | pass | 288 vòng, 0 sai người thắng, chia vai chênh tối đa 1 lần | sim-modes.log |
| T08 Chạy ngẫu nhiên | pass | 7,2 giờ giả lập, 0 kẹt, 0 lọt map | sim-walk.log |
| T09 Người mới | **fail** | Vào trận 1,7 giây. Lỗi: địa chỉ mời không kèm mã phòng, bỏ trống mã không báo chữ, nút Sẵn sàng không có tác dụng, HUD không chỉ cách biến hình | ux.log, ux-*.png |
| T10 Camera, HUD | pass | Thấy mình ≥99,8% chỗ đứng. Không chữ đè/cắt ở 4 cỡ. Ở 1280x720 có 18/28 chữ dưới 12px | cam-*.log, hud-*.png |
| T11 Âm thanh | pass | 96/96 tiếng, trái/phải đúng. Nhỉnh quá ngưỡng (1,13) khi 5 vụ nổ cùng lúc. sound.log đo sai huýt sáo bên trái do dư âm, sound2.log là số đúng | sound*.log |
| T12 Phím, fps | pass | Phím → hình p90 20 ms. 12 người, nổ liên tục, 1080p: 59,5–60 fps | keys-*.log, perf-heavy.log |
| T13 Chơi lâu | **fail** | 24 trận liên tục, 3 lượt qua 8 map: fps giữ 60, heap 78 MB ổn định, nhưng texture 155 → 1.649 và geometry 104 → 360, tăng đều khoảng 64 texture mỗi trận | soak.log |
| T14 Nhịp, cân bằng | có điểm yếu | Người bị hạ ngồi xem 55–81 giây. Mức Vừa: đồ vật thắng 38% (góc phố, làng) tới 71% (nhà kho), 24 vòng/map nên sai số ~±10 điểm. Bot thợ săn tự chết 2,7–3,5 lần/vòng ở góc phố, 1,7–2,5 ở hầm ngục. Bot đồ vật luôn nấp cạnh món cùng loại và thẳng hàng (240/240) | pacing-*.log, observe.log |
| T15 Độ bền | **fail** | 12 máy, gói xấu, chủ thoát, treo tab đều ổn. Rớt mạng 1,3 giây: vào lại thành khán giả, 0 điểm. Chơi một mình với bot: phòng bị xoá, màn hình đứng im | robust.log, drop-solo.png |
| T16 Cài đặt | **fail** | Số vòng: giao diện cho tới 12, server giữ 10, nút + vẫn bấm được | sim-settings.log, ux.log |
| T17 Người thật | skipped | Chờ người dùng chơi | phieu-choi-thu.md |
| T18 Lặp, tải lại | **fail** | Bấm đúp không sinh phòng thừa, tên còn lưu. Tải lại trang thì văng khỏi phòng | ux.log |
