# Vòng 4, nhóm world

**Mọi loại sự kiện đã có câu kể, vùng bờ Đông Bắc đã vào dữ liệu, 13 chuyện đã viết lại.** Hai bộ kiểm đạt hết. Bản cũ: `ban-truoc-r4/`.

## 1. Vùng
`events/vung.json`: bốn mùa, lịch lễ, món ăn và nghề biển theo từng chặng, 10 khu, tên phố, tên quán và nơi làm.
- Dân tộc bản địa: **người Wampanoag**. Tên là thật; người, giấy tờ, vụ kiện trong game là hư cấu, màn giới thiệu phải nói câu đó.
- **Port Lantern hợp vùng** (cạnh Newburyport, Rockport). Chưa tra nhãn hiệu.
- Thêm 5 loại sự kiện (nay 384) và gốc Bồ Đào Nha, Cabo Verde của các bến cá.
- Tôi đã mở từng nguồn của phần lịch sử. Nguồn bị chặn thì đã thay hoặc bỏ. Sửa một chỗ sai: giấy đất năm 1685 còn đòi nghị viện cho phép, không chỉ người Wampanoag đồng ý.

## 2. Mười ba chuyện
Trước và sau: `13-chuyen.md`. Chuyện nào cũng phải viết lại. Nặng nhất: "thành phố **trả lại** đất" thành "người Wampanoag **lấy lại** đất"; chuyện tìm người nhà chuyển từ ấm sang buồn vì phần lớn không bao giờ tìm được; vụ kiện do người đứng kiện thắng, không phải toà ban cho. Con theo mẹ có khối câu riêng.

## 3. Câu kể
`events/cau-ke.json`, cách đọc ở `cau/DOC.md`: **1.382 cách nói**. 434 loại có câu riêng, 53 loại dùng chung câu với `sim`; khối nào cũng từ ba cách nói.

## 4. Bộ kiểm
`node cau/kiem.mjs [số bộ] [hạt giống]`: chủ ngữ, xưng hô theo tuổi và giới, lặp từ, chỗ trống, từ cấm, độ dài. Đạt với 200 bộ, và với 5 lượt 2.000 bộ.

Đọc mù 40 câu, ba lượt, giữa hai lượt có sửa và đổi hạt giống:

| Lượt | Câu gượng |
|---|---|
| 1 | 5/40 |
| 2 | 5/40 |
| 3 | **2/40 (5%)** |

Gộp ba lượt là 12/120, tức 10%. Tôi vừa viết vừa chấm nên số thật có thể cao hơn.

Lỗi lớn nhất lúc đầu không ở câu mà ở **lý do gắn sai người** ("xưởng bén lửa vì đã quá chén"). Đã chặn bằng `ly-do-hop.txt`.

## Việc cho nhóm khác
- **sim**: chép luật ghép ở `cau/ke.mjs` vào `narrate.ts`; đưa thêm `slave`, `prev`, quan hệ giữa hai người. Người đang bị bắt làm nô lệ không được vào các loại thuê, bỏ việc, tăng lương, thừa kế, dọn đi.
- **render**: khối có `quiet` thì không chuông, không nhạc vui, máy quay không tự bay tới.

## Còn hở
- Câu thử bằng dữ kiện bịa, chưa chạy trên sổ thật của `sim`.
- Khả năng tuyết, mưa, sương là tôi đặt, không phải số đo.
- Chưa có người Mỹ gốc Phi hay người Wampanoag nào đọc 13 chuyện.
