Vòng 8 đạt. Tôi xem hai phim và để máy quay tự chạy buổi sáng, buổi tối: hình khớp lời. Vòng này làm đúng điều người dùng đòi từ đầu: **chọn thời kỳ, và đi lại trên dòng thời gian của một thành phố**. Thiết kế đã có ở `/private/tmp/city/world/viewer.md`, mục "Chọn thời điểm", "Dòng thời gian", "Lướt lịch sử"; ảnh mẫu `/private/tmp/city/world/ui/shots/5-dong-thoi-gian-*.png`.

Làm lần lượt, xong mục nào chép sang 5421 và nhắn tôi một tin status kèm link, đừng đợi hết.

1. **Ba thời trên `dev-live.html`.** Cả ba chạy bằng mô phỏng thật trên bản đồ cảng: thuộc địa 1700 (chặng 0), hiện đại (chặng 3), tương lai (chặng 4), thêm tham số địa chỉ để mở thẳng. Nguồn lõi: `sim/giao-cang-2b/`, trong đó `era/medieval.ts` đã là thị trấn cảng thuộc địa (khoá vẫn tên `medieval`). Bản này `sim` đang chấm cân bằng, chưa được tôi nhận: ghép trên nhánh làm việc trước, nhưng chỉ chép lên 5421 khi tôi nhắn là đạt. Ghép xong đối chiếu mã băm với `sim`. Bản này có thêm buýt, chỗ đậu, tên người Mỹ (tên gọi đứng trước họ, dùng `callName`), đọc ghi chú giao của `sim` trước.
   - Người thuộc địa và tương lai mức C `art` chưa giao: tạm dùng bản đang có của đúng thời, không để người mặc đồ hiện đại đi giữa phố 1700.
   - Lời kể, tên nơi, đội cứu hộ, xe phải đúng thời: 1700 không có xe hơi, không có chữ "taxi", "TV".
2. **Màn chọn thời điểm** khi vào lần đầu: ba ngôi nhà trên một dãy phố, chỉ vào nhà nào thì thành phố phía sau hiện thời đó, chạm là vào. Dùng được bằng chuột, chạm, bàn phím. Bấm đồng hồ thì mở lại. Nạp skill `product-design-rules` trước khi vẽ.
3. **Dòng thời gian và lướt.** Chụp lại trạng thái bằng `core/save.ts` theo mốc; kéo về một mốc đã qua thì xem lại đúng lúc đó, nút vàng đưa về hiện tại; xem lại rồi về hiện tại thì mã băm của hiện tại không đổi. Lướt tới: người và xe ẩn, ánh sáng đứng ở trưa, không nháy. Vòng này nhà cửa chưa tự xây phá và thành phố chưa tự sang thời khác, vì phần của `civic` chưa ghép: chừa sẵn chỗ nhận, và đừng vẽ như thể đã có.
4. **Hai lỗi hình tôi thấy**, ban đêm trong `dev-live.html?t=2232000`: lúc 20:05 người đang theo (Sơn) bị cụm lá đen che gần hết; lúc 20:20 người đang theo (Hoa) chìm trong bóng tối cạnh xe. Người đang theo phải nhìn ra được ở mọi giờ. Đo 20 cảnh đêm.

Không làm vòng này: âm thanh, lưu thành phố giữa các lần mở, tóm tắt lúc đi vắng.

Ràng buộc: `LUAT-ENGINE.md`, trần 800 / 450 / 250 nghìn tam giác và trần phần nền cũ, luật che chuyện trẻ em và khối `quiet` áp dụng cho cả ba thời. Không sửa lõi của `sim`, không commit. Tối đa 2 tiến trình, `nice -n 10`.

Bằng chứng: mỗi thời ảnh ngày và đêm ở cỡ máy tính và điện thoại; phép đúng chỗ và hình khớp lời cho từng thời, không kém mốc hiện đại (3.928 trên 4.000; 20 trên 20); Chrome và WebKit 0 lỗi; mã băm trước và sau khi xem lại. ms chỉ đo khi tải máy dưới 4, không thì ghi là chưa đo. Báo cáo dưới 500 chữ trong `render/GHEP.md`.
