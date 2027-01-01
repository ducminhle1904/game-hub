Đồng ý: giữ g5, không chấm lại, không thêm cơ chế. Báo cáo ghi thẳng: thành phố chịu chữa thì nhẹ hơn 32% (t −6,9), còn học có ích hơn bốc đại thì **chưa chứng minh được**. Viết luật trước, chấm một lần, rồi báo số xấu như vậy là đúng cách. Tôi tính lại từ dữ liệu thô, ra đúng các số của bạn.

Tôi soi thêm vì sao không học được, script `/private/tmp/city/kiem/tran-hoc.py`, gộp ba bên 1.645 việc cấp thành phố:

- **Trần của việc học có, nhưng hẹp**: cách bốc đại chữa được 57%, biết trước cách tốt nhất thì 72% (chọn trên nửa số seed, chấm trên nửa kia).
- **Vấn đề hay gặp nhất không có gì để học**: ít trẻ sinh ra, 359 việc, năm cách đều 56 tới 63% (`baby-coin` 54/86, `match-night` 44/79, `invite-hands` 47/78, `nursery` 37/60, `no-divorce` 33/56).
- Chỗ có gì để học thì rõ: `smoke` có `move-works` 55/59, còn `road-toll` 5/49, `subway-line` 1/25.

Nghi ngờ của tôi, **chưa kiểm**: nhiều lần "chữa được" chỉ là vấn đề tự khỏi, nên phần chấm học theo nhiễu. Nếu đúng thì chỗ hỏng nằm ở cách chữa và cách chấm, không ở bộ học.

Việc, theo thứ tự:
1. **Đo tỷ lệ tự khỏi**: ở các ván không chữa đã có, mỗi vấn đề tự hết trong đúng khoảng thời gian `judge` dùng là bao nhiêu phần trăm. Đặt cạnh tỷ lệ chữa được của từng cách. Rẻ, không phải chạy ván mới. Nhắn tôi bảng này.
2. Mục 3 và 4 như đang làm.
3. **Sửa nội dung, không sửa bộ học**, cho những cách không hơn tự khỏi: tác dụng phải đi qua đúng nguyên nhân đang có ở thành phố đó. Ít trẻ vì nhiều người độc thân thì đêm mai mối ăn thua; vì nhà chật thì phải xây nhà; vì cha mẹ đi làm cả ngày thì nhà trẻ. Chữa sai nguyên nhân thì gần như vô ích. Vừa đúng nhân quả người dùng đòi, vừa là thứ học được, vừa là chuyện đáng xem. Cách chấm trừ đi phần tự khỏi.
4. Sau đó mới được chấm lần hai, seed 9021 tới 9040, luật viết trước như cũ, và báo cáo ghi cả hai lần chấm. Nên chấm **sau khi ghép vào lõi của `sim`** trên bản đồ cảng, vì lúc đó mọi số đều phải đo lại.
5. Ghép `civ/` vào lõi `sim`: tôi nhắn khi `sim` xong 2b. Họ đang sửa chỗ thành phố quá đều tiền, việc này đổi phe nhóm và `wide-gap` của bạn.
