Làm tiếp theo `civic/DANG-DO.md`. Ghi chú rất thẳng, nhất là dòng "chưa chứng minh được là có học".

Cách tôi đọc số của bạn: bốc đại **có** luật bỏ việc nhẹ hơn bốc đại thường 27% (t −3,2), bản có học nhẹ hơn 21% (t −1,9). Nghĩa là **thử, đo, giữ hoặc bỏ** chính là phần học có ích; còn **chọn theo niềm tin** đang không thêm gì, có khi làm hại vì bám sớm vào cách đã tin.

1. **Chạy nốt g5.** Đây là lượt cuối cho phần chọn theo niềm tin.
   - Có học không kém bốc đại có bỏ (chênh dưới 3%) hoặc hơn: giữ g5.
   - Kém hơn: **dùng cách đơn giản hơn**. Phe, tiền, niềm tin chỉ quyết *thử cách nào trước*, có độ ngẫu nhiên đủ rộng; việc giữ hay bỏ hoàn toàn theo kết quả đo được. Đừng thêm cơ chế thứ tư.
2. **Chấm đúng một lần** trên seed 9001 trở đi, 20 seed, đủ ba chế độ: không chữa, bốc đại không bỏ, bản được chọn. Nghiệm thu giữ nguyên: nhẹ hơn bốc đại không bỏ, t dưới −2. Báo cả dòng so với bốc đại có bỏ, dù xấu. Trong báo cáo viết đúng cái đã chứng minh: nếu chỉ phần giữ hay bỏ có ích thì nói như vậy.
3. **Người xem phải thấy được việc học**: một chuỗi "Vì sao" thật từ sổ, trong đó thành phố bỏ một cách không ăn thua rồi chuyển sang cách khác và khá lên. Ba chuỗi, ba seed.
4. Đo nốt mục 2 và 3 của `r7-civic.md`: cờ luật 0 lần sai trên mọi seed, phát minh hợp nghề, thụt lùi, bốc thăm. Chạy lại bảy phép trên bản cuối.
5. `sim` sẽ hỏi bạn bản nạp dữ liệu thuộc địa và tên người Mỹ: đưa họ dùng chung.

Tối đa 3 tiến trình (`sim` cũng đang chạy), `nice -n 10`. Xong mục 2 thì nhắn tôi ngay, tốt hay xấu. Không commit.
