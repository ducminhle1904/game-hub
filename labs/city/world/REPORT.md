# Báo cáo nhóm `world`

> **Vòng 1. Phần đã đổi ở vòng 2** (`ROUND2.md`): kết luận 3, 4, 6 và dòng "Tua lùi" ở mục 3 không còn hiệu lực. Nay là một thành phố đi từ trung cổ tới tương lai, đủ ba thời ở bản đầu, năm 12 ngày, 1× là 30 giây, có dòng thời gian.

## 1. Kết luận
1. **Tên đề xuất: Ngàn Ô Cửa (`windows`).** Ô cửa sáng là thứ để chạm, ô cửa tắt là có người ra đi.
2. **Nút "Vì sao" là lý do game này đáng làm.** Trong 23 tác phẩm đã xem, không cái nào có đủ ba thứ: chỉ xem, hỏi được nguyên nhân tới gốc, zoom liền từ thành phố tới một người giữ nguyên danh tính.
3. **Đợt đầu một thời, Phố Đèn.** Đúng các nơi chốn và hai ví dụ người dùng nêu. Thời thứ hai nên là Thành Luỹ vì kho model đủ nhất.
4. **Mỗi thời một thành phố riêng**, chung khúc sông, ngọn đồi và vài họ lớn. Qua 100 năm mất 160 giờ xem ở 1×, nên lớn lên qua các thời là thứ gần như không ai thấy.
5. **Sự kiện chỉ đọc và ghi trạng thái, không gọi tên nhau.** 115 loại dùng chung 55 trạng thái; ở Phố Đèn, trung bình một loại dẫn tới 21,5 loại khác.
6. **1 năm = 4 ngày; 1× là một phút thành phố mỗi giây.** Tự chậm còn ¼× khi nhìn gần chuyện lớn. Ở 8×, đứa trẻ lớn tới 18 tuổi sau 3,6 giờ xem.
7. **Đi vắng thì thế giới sống tiếp, tối đa một năm**, mở lại có tóm tắt 5 dòng.
8. **Không cho tác động vào thế giới ở đợt đầu.** Nếu thêm thì bắt đầu bằng đặt tên, vì không đổi lịch sử.

## 2. Bằng chứng
| Việc | Kết quả | Loại | Chạy lại |
|---|---|---|---|
| Danh mục có nối nhau không | 463 nối mạnh, 1.792 nối nhẹ; 101/105 loại ở Phố Đèn nằm trong một vòng lớn, 4 loại ngoài vòng là thời tiết và đất rung; không có ngõ cụt hoàn toàn | Đo | `node events/check.mjs` (4 giây) |
| Các thời có khác nhau thật không | Khác 14% tới 31% số nối | Đo | như trên |
| 25 loại đợt đầu | Điểm nối 144; 200 bộ ngẫu nhiên cùng điều kiện: giữa 133, cao nhất 144. 19/25 thấy được từ mức thành phố | Đo | như trên |
| Sinh và mất | 14,6 và 12,7 mỗi 1.000 dân mỗi năm | Đo trên nhịp tự đặt | như trên |
| Vì sao người chơi bỏ | Lặp kiểu chuyện: 8 trong 19 game thương mại | Đọc, có link từng dòng | `market.md` |
| Câu trích có đúng nguyên văn không | 33/37 chuỗi trong ngoặc kép khớp bản đã tải. 4 chuỗi còn lại: 2 câu đọc trên màn hình Polis, 1 câu CK3 chỉ thấy qua trích đoạn tìm kiếm, 1 là cụm từ của đề bài | Đo | `python3 -I data/verify-quotes.py` |
| Giao diện | 8 ảnh, mở ra xem và sửa hai lượt. Máy dò: không nút nào dưới 44 điểm, không chữ tràn. Còn hai dấu bản đồ nằm ngoài khung ở bản điện thoại, vì vật nằm ngoài khung hình | Đo và xem | `cd ui && node build.mjs` |

![Máy tính](ui/shots/_tat-ca-may-tinh.jpg)
![Điện thoại](ui/shots/_tat-ca-dien-thoai.jpg)

**Là phán đoán, chưa có gì chứng minh**: mọi nhịp sự kiện, mức che chuyện buồn, luật máy quay tự động, tốc độ thời gian. Đồ thị chỉ cho thấy các loại nối được trên giấy, không cho thấy chuyện hay. Chưa có người thật nào xem giao diện.

**Giới hạn khảo sát**: bài chê trên Steam là nhóm chê được bình chọn cao, không đại diện. Diễn đàn The Sims và CK3 chặn máy đọc nên chỉ dùng trích đoạn, có đánh dấu [T]. Không khảo sát "Little Alchemist kiểu idle".

File: `market.md`, `eras.md`, `events.md`, `viewer.md`, `onepager.md`; dữ liệu danh mục ở `events/data.mjs`.

## 3. Đã loại
| Phương án | Vì sao loại |
|---|---|
| Một thành phố lớn lên qua các thời | 160 giờ mới qua 100 năm; 55 trạng thái phải có luật chuyển ở mỗi lần đổi thời; người dùng nói "chọn thời kỳ" |
| Để máy chọn trọn 25 loại theo số nối | Điểm cao hơn nhưng bộ đó thiếu đánh nhau và mất việc, tức thiếu mồi của ví dụ 1 |
| Bộ sáu thời | Thời Khói đã chỉ khác Phố Đèn 14%; thêm nữa là thay áo |
| Cho thả biến cố ngay đợt đầu | Người dùng nói không chủ động chơi; làm tách nhánh lịch sử |
| Tua lùi | Cần lưu ảnh chụp trạng thái; chuỗi "vì sao" đã trả lời phần lớn nhu cầu |
| Diễn cảnh án mạng | Hub cho nhóm bạn và gia đình; chỉ cho thấy sau đó |

## 4. Rủi ro lớn nhất
| Rủi ro | Biết sớm bằng cách |
|---|---|
| **Lặp kiểu**: nhiều loại mà chuỗi nào cũng giống nhau | Chạy không hình 10 năm, đếm kiểu chuỗi 3 bước. Dừng lại nếu 10 kiểu phổ biến nhất chiếm quá 40% số chuyện lớn |
| **Người rỗng**: có lịch mà không ai để tâm | Bản thử khối xám, 5 người xem 10 phút, hỏi tên và chuyện của một người |
| **Đi chậm hơn đồng hồ**: ở 1×, người đi 1,4 m/s qua 120 m mất 86 phút thành phố | Tính ngay khi có bản đồ: nhà tới chỗ làm trung bình dưới 120 m với người đi 2,5 m/s |
| **Quá nhiều chuyện**: ở 8×, 1.000 dân có một chuyện lớn mỗi 10 giây, một cảnh cần 12 giây | Bộ chọn chuyện phải có từ bản thử đầu, không để sau |
| **Trôi về phía xấu**: loại mở nhiều nhánh nhất đa số là chuyện xấu | Theo dõi số người nợ, giận, mất nhà qua 20 năm; phải đi ngang, không đi lên |

## 5. Cần từ nhóm khác
**`sim`**
- Mỗi sự kiện: `{ id, type, t, place, roles: {vai: personId}, causes: [{ id, strong }], effects, score, scale: 0..3, veil: 0..3 }`. `causes` là thứ màn "vì sao" vẽ.
- Danh sách việc đã hẹn: `{ t, type, people }`, để làm "Sắp tới".
- Chạy bù 4 ngày cho 1.000 dân dưới 5 giây trên điện thoại tầm trung. Không đạt thì cho tôi con số để hạ trần.
- Đọc `events/data.mjs`, báo loại nào không mô phỏng được bằng trạng thái đang có. Trả lại phân bố kiểu chuỗi thật để tôi chỉnh nhịp.

**`render`**
- Toạ độ màn hình của người và nơi mỗi khung, để đặt thẻ tên. Tối đa 5 dấu cùng lúc ở mức thành phố.
- Vật chắn giữa ống kính và người đang theo phải mờ đi; hai cảnh phố của tôi hỏng đúng vì cây che.
- Chụp được khung hình nhỏ khi có chuyện lớn, để làm album.
- Đèn xe ưu tiên giữ dưới ngưỡng nháy.

**`art`**
- Bệnh viện, trường, nhà máy, xe cứu thương, xe dọn đường, người mặc đồ thường: chưa thấy trong gói City Builder.
- Bản đồ trộn nhà và chỗ làm (trung bình 120 m), và tách được đất khỏi nhà để các thời chung một địa hình.
- Chân dung từ chính model, đọc được ở cỡ 30 điểm.

## 6. Lát cắt đợt đầu
Bản thử: một khu phố Phố Đèn, 200 dân, 12 loại của hai ví dụ, khối xám. Đạt thì mới lên 25 loại và 1.000 dân.

Nghiệm thu phần của tôi:
1. Mọi sự kiện cỡ lớn có ít nhất một nguyên nhân mạnh hoặc câu "tình cờ" rõ ràng: 100%.
2. Từ lúc vào trang tới lúc có câu kể đầu tiên: dưới 5 giây sau màn tải.
3. Lúc nào cũng có ít nhất 1 việc ở "Sắp tới", đo trên 10 hạt giống, mỗi hạt giống 5 năm.
4. Theo một người, lùi ra thành phố, vào lại 20 lần: đúng người, đúng áo 20/20.
5. 5 người xem 10 phút: ít nhất 4 người kể lại được chuyện của một người và nói đúng một nguyên nhân.
6. Mọi thao tác chính làm được bằng một ngón cái ở 390x844.
