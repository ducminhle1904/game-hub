# Báo cáo `civic`: thành phố tự nhận ra, tự chữa, tự lớn, tự phát minh

Mã `9eb699f56a4e` (`_tools/sha.sh`), đo ngày 31/12/2026. Ghi chú nguồn: **[đo]** có số chạy lại được, **[đọc]** ở `research.md`, **[đoán]** chưa kiểm.

## 1. Kết luận
1. **Giữ một vòng học chung cho sáu cấp**, một file `learn.ts`, khác nhau ở dữ liệu.
2. **Thành phố chịu chữa thì đỡ khổ thật, nhưng phần học chưa có ích ở cấp thành phố.** Vấn đề nhẹ hơn 19% so với không chữa, còn so với bốc đại thì bằng nhau. Hộ gia đình thì học được thật. Phải sửa trước khi nói "thành phố tự học" với người xem; cách sửa ở mục 6.
3. **Bỏ object `Era`, ghép hằng số từ từng món.** 10/10 seed tự đi từ trung cổ tới tương lai mà lõi không hỏi "đang thời nào".
4. **Thành phố mọc cao nhiều hơn lan rộng.** Phần vẽ nên lo nâng tầng, đổi công năng, phá trước khi lo mở phố mới.
5. **Hình thành phố chỉ đổi qua `Step` của `art`** (`HOP-DONG.md`), kèm sự kiện gây ra. Dựng lại từ gói tin ra đúng thành phố trong lõi.
6. **Mỗi thành phố có độ hợp riêng với từng cách chữa và không ai đọc được số đó.** Nhờ vậy mỗi seed giải một kiểu.
7. **Chấp nhận khủng hoảng hiếm và ngắn** thay vì đòi không năm nào xấu, vì kinh tế giờ có suy thoái thật.

## 2. Bằng chứng
Chạy lại tất cả: `sh _tools/all.sh` (3 tiến trình, ưu tiên thấp, gần 2 giờ). Từng phép chạy trong `proto/`, kết quả ở `out/`. 83/83 ván dài không lỗi trạng thái, tiền lệch sổ 0,00.

| # | Phép đo | Kết quả [đo] | Lệnh |
|---|---|---|---|
| 1 | Cùng seed cùng lịch sử | Đạt, 6 cách chạy | `node check/1-seed.ts` |
| 1 | Nhân quả | Đạt. Cấm buổi nhậu thì 62/62 tai nạn do nó biến mất | `node check/6-cause.ts` |
| 2 | Có học không, 20 seed × 60 năm × 3 chế độ | Một nửa, xem dưới | `node check/m2-learn.ts modern 400 60` |
| 3 | Ngẫu nhiên | Trung bình 72% số lời giải có thể có được chọn làm cách đầu tiên; thứ tự 5 phát minh đầu khác nhau ở 20/20 seed | `node check/m3-random.ts modern 400 60` |
| 4 | Đổi hình | Đạt 10/10 hiện đại, 10/10 trung cổ, 3/3 tương lai | `node check/m4-shape.ts modern 600 100` |
| 5 | Ổn định, 10 seed × 50 năm × 2 thời | Đạt với luật đã sửa, xem dưới | `node check/2-balance.ts [medieval]` |
| 6 | Năm chuỗi thật, một chuỗi dở | `chuyen.md`, đã đối chiếu số hiệu với bản mã này | `node check/m6-chains.ts 1 400 60 modern 8` |
| 7 | Tốc độ | Thêm 0,17 ms mỗi giờ mô phỏng ở 1.109 người, 0,70 ms ở 2.989 người | `node check/m7-speed.ts 1000` |
| + | Gói tin khớp thành phố, 4 seed × 2 thời | Đạt, 260 tới 520 byte mỗi ngày | `node check/m9-step.ts` |

**Phép 2, học.** Gánh nặng chung cấp thành phố (0 tới 1):

| Không chữa | Bốc đại | Có học |
|---|---|---|
| 0,123 | 0,100 | 0,099 |

- Có học so với không chữa: đỡ 19%, t −5,4, đỡ ở 18/20 seed. Trong 16 dòng vấn đề theo cấp: 8 đỡ rõ, 6 nặng rõ, 2 không rõ.
- Có học so với bốc đại: **0%, hơn ở 9/20 seed**.
- 574 việc của thành phố: 52% chữa được, 30% chữa hỏng, 18% không ra gì, 44% đẻ vấn đề mới.
- Chữa có giá: quỹ cạn, thất nghiệp, nhà cũ nát, giàu nghèo đều nặng hơn khi không làm gì.
- Hộ gia đình: 56% chữa được so với 52% của bốc đại; chọn khéo hơn bốc đều 6 điểm trên thang 100 từ năm 20.
- Phép 2 và 3 mới đo ở hiện đại.
- **Vì sao thành phố không học được** (`node check/m2b-why.ts`): trong 60 năm, thành phố thử mỗi cách cho một vấn đề 1,2 lần, hộ thử 75 lần. Niềm tin cuối ván khớp mức đỡ thật ở tương quan 0,46 với thành phố, 0,89 với hộ.

**Ví dụ của người dùng.** Ít trẻ sinh ra: đỡ 22%, t −3,5. Đi lại lâu: chỉ đỡ 9%, t −0,9, **chưa đủ chắc**, vì thành phố hiếm khi kẹt nặng (0,07 khi không chữa). Khi có kẹt thì mở rộng đường đỡ 90%, nhưng mới đo được 9 lần.

**Phép 4, đổi hình.**

| | Hiện đại, năm 1 → 100 | Trung cổ, năm 1 → 350 |
|---|---|---|
| Dân | 601–662 → 944–1.226 | 581–648 → 2.078–2.346 |
| Số nhà | 268–273 → 248–318 | 268–271 → 279–419 |
| Căn hộ | 272–282 → 486–719 | 268–272 → 973–1.141 |
| Xe | 122–145 → 113–187 | 28–46 → 302–468 |
| Dựng / nâng / phá | 67–130 / 6–24 / 30–79 | 231–399 / 50–187 / 137–242 |
| Phát minh | 3–21 | 67–79 |

Dòng thời gian, 10 seed: hiện đại ở năm 150 tới 238 (giữa 202), tương lai ở năm 204 tới 323 (giữa 285). Đình trệ lâu nhất mỗi seed 39 tới 61 năm.

**Phép 5, giới hạn đã sửa so với `sim`:**
- Dân số: sàn từ 0,6 xuống 0,5 số ban đầu, trần từ 1,7 lần thành trần của ván, vì dân không còn cố định.
- Năm giới hạn còn lại giữ số cũ, nhưng được vượt nếu dưới 4% số năm, dưới 6 năm liền và không quá đáy cứng.
- **Theo luật cũ thì hỏng**: hiện đại ở của cải 10% giàu nhất (9/460 năm); trung cổ ở mục ấy (5 năm), hộ túng (1 năm), độc thân (1 năm).

**Phép 7.** Tổng 3,2 và 10,1 ms CPU mỗi giờ; phần mới chiếm 5,3% và 6,9%, chưa kể việc đọc hằng số ghép nằm trong lõi.

**Cỡ bản thử:** 26 vấn đề, 113 cách chữa (gồm 24 luật), 93 phát minh, 7 phe, 4 kiểu cai trị; đề đòi 8, 20, 12.

## 3. Đã loại
- **Đo kẹt đường bằng thời gian tuyệt đối**: thành phố nhỏ không bao giờ thấy kẹt dù xe chậm hơn 2,6 lần. Nay so với lúc đường vắng.
- **Lương cố định**: một hộ năm cơ sở từng giữ 58% tiền cả thành phố.
- **Ghép phát minh tự do kiểu Arthur và Polak**: người xem không hiểu món ra đời. Dùng danh mục có ghép.
- **Gói tin riêng `CityMsg`**: trùng việc với `Step`.

## 4. Rủi ro
1. **"Tự học" chỉ đúng nửa vời ở cấp thành phố.** Biết sớm: luôn so với bốc đại trên ít nhất 20 seed, đừng chỉ so với không chữa.
2. **Chưa có thụt lùi thật.** Đo được nhiều nhất 0,07 bậc và 0 lần mất nghề, dù dân có lúc mất 22% trong mười năm.
3. **Kiểu cai trị tương lai chưa tự xuất hiện lần nào**: mọi ván dừng ở thị trưởng. Ép chạy thì ổn (`check/lots.ts`, 3 seed × 20 năm, 0 lỗi).
4. **Nội dung đã đi trước**: người dùng chọn thuộc địa 1700, bản thử còn dữ liệu trung cổ và lưới phố của `sim`. Đổi bản đồ hay nội dung thì phải đo lại phép 2, 4, 5.
5. **Lời kể đổ lỗi vu vơ**: chuyện thuế 13 năm trước làm một người ngất (chuỗi dở trong `chuyen.md`).

## 5. Cần từ nhóm khác
- **`sim`**:
  - `core/rescue.ts:132` chỉ gỡ người bị thương khỏi vụ đang xử lý. Hai cuộc ẩu đả cùng lúc thì một người có thể bị hai đội bế; bản sửa ở `civic/proto/core/rescue.ts:142`. Dính 2/4 ván 350 năm.
  - Chuyện của cả thành phố phải phai trong 1 tới 2 năm, và không làm nguyên nhân sức khoẻ cho người không trực tiếp chịu thiệt.
- **`art`**: `options(map, need)` trên bản đồ mới để `civic` chấm chỗ xây; kiểu nhà cho nhà trẻ, kho lương, nhà chung, quán trà (đang mượn).
- **`render`**: nhận được 40 gói mỗi ngày thành phố (mức cao nhất đo được).
- **`world`**: `civic` còn nợ ba cờ cho luật (`given`, `once`, `by`) và hai số đo `bill`, `taxload`. Nơi được phép nghĩ ra món còn quá rộng: có nông phu làm ra thang máy.

## 6. Lát cắt đầu
1. **Thử ở một khu trước khi làm cả thành phố.** Thêm lần thử mà không tốn thêm năm. [đoán] Nghiệm thu: 20 seed, có học nhẹ hơn bốc đại, t dưới −2.
2. **Tai hoạ làm mất nghề**: ít nhất 2/10 seed lùi 0,3 bậc rồi gượng lại, vẫn 8/10 seed tới tương lai.
3. **Đường tới bốc thăm**: ít nhất 3/10 seed.
4. Nạp nội dung thuộc địa và bản đồ `citygen-my`, thêm ba cờ và hai số đo, rồi chạy lại `_tools/all.sh`.

Chưa làm: ngân hàng và vay, liên minh phe, thành phố láng giềng, `signal` và `calm`.
