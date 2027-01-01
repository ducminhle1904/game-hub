# Việc cho bản lõi sau 2b (đừng sửa 2b nữa)
1. Bối cảnh Mỹ, hiện đại và tương lai: tuổi uống rượu là 21, lõi đang dùng `law.adult` 18 (600 người, 40 ngày, 4 lần dò mỗi ngày: 144 tới 244 lượt người 18 tới 20 tuổi đang uống). Tách thành một luật riêng, thời thuộc địa giữ như cũ.
2. Em bé được bố bế theo mang luôn việc `drink` của bố trên đường (modern seed 83121, ngày 17, 18 giờ, 0,4 tuổi). Không say, nhưng thẻ tên có thể ghi sai: người đi cùng nên có việc riêng.
Script: `/private/tmp/city/kiem/cang/tre-uong.ts`. Người mang thai: 0 đêm uống trên ba ván, đạt.
3. Chữ sai, sửa ở cả `world/events/cau-ke.json` lẫn bản trong `core/` (hai file đang trùng từng byte, giữ trùng):
   - 1700 còn "bệnh viện không còn chỗ" (`cau-ke.json:1`, khoá có `vì viện hết giường`) và "nghỉ hưu" (`tell.ts:49`). Trang đang tự thay, sửa ở gốc rồi báo `render` bỏ phần thay.
   - "thêm một đội {u}" khi `{u}` đã có chữ "đội": ra "một đội đội gánh nước" (`cau-ke.json:91`, `tell.ts:47`).
   - `spared` phát lúc người đó KHỎI và ra về (`health.ts:165`), nhưng dạng ngắn đọc "Hôm nay bà suýt chết, may mà qua khỏi" (`cau-ke.json:509`), nên trang kể bà Imani chiều cùng ngày đang đi dạo. Đổi thành nghĩa vừa khỏi, vừa được về nhà sau cơn nguy kịch.
   - Thêm phép kiểm: không câu nào ở 1700 chứa bệnh viện, nghỉ hưu, đội lặp.
