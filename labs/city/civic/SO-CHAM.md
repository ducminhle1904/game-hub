# Sổ chấm phép "có học thật không"

**Luật, viết trước khi chấm.** Đo gánh nặng cấp thành phố (trung bình mọi vấn đề `city|`, bỏ 5 năm đầu), 400 người, 60 năm, hiện đại. Đạt khi 20 seed, có học nhẹ hơn bốc đại, t dưới −2. Hai bên chạy cùng một bản mã, cùng seed.

- **Bộ chỉnh**: 1–20, 7001–7006 (điều phối đã xem), 101–112. Xem bao nhiêu lần cũng được, không dùng làm kết quả.
- **Bộ chấm**: mỗi lần chấm lấy 20 seed chưa từng chạy, bắt đầu từ 9001–9020, rồi 9021–9040, 9041–9060. Tối đa ba lần, ứng với ba cách thử. Mỗi lần chạy đủ 20 seed mới đọc số, không dừng sớm khi thấy đẹp.
- Trước mỗi lần chấm ghi mã băm của bản mã. Số xấu cũng ghi.

**Siết lại ngày 1/1, trước lần chấm đầu.** Trên bộ chỉnh, bốc đại *có cùng luật bỏ việc* nhẹ hơn bốc đại thường 27% (t −3,2), tức là riêng luật bỏ việc cũng đủ qua cửa dù không học gì. Nên mỗi lần chấm chạy ba bên trên cùng 20 seed và chỉ gọi là **đạt** khi có học thắng cả hai, t dưới −2:
1. bốc đại thường, đúng chữ của đề;
2. bốc đại có cùng luật bỏ việc: phép so công bằng, chỉ còn khác phần học.
Thắng (1) mà không thắng (2) thì ghi "không đạt".

**Điều phối chốt ngày 1/1, 08:00, trước khi có số g5 và trước lần chấm đầu** (thay phần "siết lại" ở trên):
- Chỉ chấm **đúng một lần**, seed 9001–9020, ba bên: không chữa, bốc đại không bỏ, bản được chọn. Nghiệm thu: nhẹ hơn bốc đại không bỏ, t dưới −2.
- Chạy thêm bốc đại có bỏ trên cùng seed và báo cả dòng đó, dù xấu. Không dùng nó làm cửa nghiệm thu, nhưng lời kết phải nói đúng cái đã chứng minh: nếu chỉ phần giữ hay bỏ có ích thì nói vậy.
- Chọn bản để chấm, chỉ dựa trên g5 (seed chỉnh 101–112): có học nặng hơn bốc đại có bỏ **từ 3% trở lên** thì bỏ phần chọn theo niềm tin, dùng bản đơn giản: niềm tin, phe, tiền chỉ quyết thử cách nào trước, giữ hay bỏ theo kết quả đo. Dưới 3% hoặc nhẹ hơn thì giữ g5. Không thêm cơ chế nào nữa.

| Lần | Bản | Mã băm | Seed | Có học so với bốc đại | Đạt? |
|---|---|---|---|---|---|
| 1 (duy nhất) | `_ban/cham`, có học kiểu g5 | `e0ea3632d533` | 9001–9020, đủ 80 ván, 0 sập, 0 lỗi | nhẹ hơn 4%, t −0,8, 8/20 seed | **KHÔNG ĐẠT** |

Cùng lượt chấm, các dòng còn lại:
- có học so với không chữa: nhẹ hơn 32%, t −6,9, 18/20 seed;
- có học so với bốc đại có bỏ: nhẹ hơn 12%, t −1,8, 15/20 seed;
- bốc đại có bỏ so với bốc đại không bỏ: **nặng hơn** 9%, t 1,0. Trên seed chỉnh nó nhẹ hơn 17% và 27%, nên lợi ích của luật bỏ việc cũng không lặp lại.
- có học hơn bốc đại không bỏ ở bệnh tật, nhà cũ, cứu trễ; thua ở quỹ cạn, thất nghiệp, giàu nghèo.

## Các lượt chỉnh (không phải điểm)
| Bản | Seed | So với bốc đại thường | So với bốc đại có bỏ việc | Ghi chú |
|---|---|---|---|---|
| g1 | 101–112 | bỏ | bỏ | 26/48 ván sập |
| g2 | 101–107 | bỏ | bỏ | mất nghề quá tay, thành phố sụp |
| g4 có học, đủ bộ | 101–112 | nhẹ hơn 21%, t −1,9 | nặng hơn 8%, t 0,7 | |
| g4 không thử ở khu | 101–112 | nhẹ hơn 24%, t −2,4 | nặng hơn 4%, t 0,4 | |
| g4 không thử, không chỉnh (chỉ chọn) | 101–112 | nhẹ hơn 16%, t −1,5 | nặng hơn 15%, t 1,8 | phần chọn đang gây hại |
| g5 có học | 101–112 | nhẹ hơn 23%, t −3,0 | nhẹ hơn 7%, t −0,8 | được giữ theo luật chọn bản |
| g5 bốc đại có bỏ | 101–112 | nhẹ hơn 17%, t −3,2 | | |

## Sau lần chấm 1: sửa nội dung, không sửa bộ học (1/1, từ 08:30)
Lý do: ba phần tư số "chữa được" là tự khỏi (`out/tu-khoi.txt`), và mọi cách chữa đều nhân thẳng vào số đo nên cách nào cũng na ná nhau. Giờ mỗi cách chỉ gỡ một gốc có thật (`civ/root.ts`).

**Luật cho lần chấm 2, viết trước khi có số nào của bản mới:**
- Chấm sau khi ghép vào lõi `sim`, đúng một lần, seed 9021–9040, cùng cách đo và cùng ngưỡng như lần 1: có học nhẹ hơn bốc đại không bỏ việc, t dưới −2. Báo cả dòng so với bốc đại có bỏ, dù xấu.
- Báo cáo ghi cả hai lần chấm. Trước lúc ghép không chạy ván nào từ 9021 trở đi.

Phép thử thẳng (`check/goc-thu.ts`, seed 11–18, không phải điểm): cùng một thành phố chép ra nhiều bản, mỗi bản làm một cách. 'Đỡ thêm' là so với bản không làm gì sau 3 năm.
| Gốc | Cách ăn thua | Chữa được / tự khỏi | Cách dở |
|---|---|---|---|
| kẹt xe | `road-toll` +71% ± 6 | 100 / 25 | `widen-road` −4%, `yellow-bus` −1% |
| khói xưởng | `move-works` +69% ± 6 | 100 / 12 | `inspector` +2%, `slow-zone` −3% |
| khói xe (4 seed) | `road-toll` +35% ± 5 | 75 / 0 | `slow-zone` −7% |
| cha mẹ bận | `nursery` +57% ± 22 | 75 / 50 | `invite-hands` −1% |
| tiền nhà | chưa có: `rent-note` +10 tới +19% | 88–100 / 88 | `add-floor` +1 tới +4% |

### g6: nội dung chữa theo gốc, bộ học giữ nguyên (1/1, seed chỉnh 101–112, không phải điểm)
Mốc là bốc đại không bỏ việc. 0 ván sập.
| Bản | So với bốc đại không bỏ | Ghi chú |
|---|---|---|
| bốc đại có bỏ | 0%, t 0,0, 5/12 seed | luật bỏ việc một mình không giúp gì |
| có học | nhẹ hơn 14%, t −1,5, 9/12 seed | rõ ở bệnh tật (t −6,2) và khói (t −2,8); giàu nghèo nặng hơn (t 1,6) |

**Số trên bị lợi, không dùng (phát hiện 1/1, 09:25).** `content/far.ts` (tin từ nơi khác) sinh từ các ván bốc đại seed 101–112, rồi bản có học lại được đo trên đúng 101–112: thành phố được mách kết quả của chính mình. Dòng g5 (23% và 7%) cũng dính, vì bảng tin khi đó lấy từ g4 cùng seed. Lần chấm 1 không dính: 9001–9020 không có trong bảng tin.
Từ nay: bảng tin lấy từ 101–112 thì số chỉnh chỉ đọc trên 1–20. Luật của lần chấm 2 không đổi.

Đo lại g6 (`_ban/g6b`, không đổi mã) trên seed 1–20, viết trước khi có số: báo cả ba bên, không đổi mã theo kết quả này trước khi ghép lõi.

Kết quả (1/1, 09:43; `_ban/g6b`, 60 ván, 0 sập, 0 lỗi). Vẫn là seed chỉnh: seed 11–18 đã dùng để chỉnh nội dung, nên **không phải điểm chấm**.
| Bản, seed 1–20 | So với bốc đại không bỏ | So với bốc đại có bỏ |
|---|---|---|
| có học | nhẹ hơn 14%, t −2,5, 17/20 seed | nhẹ hơn 15%, t −1,7, 15/20 seed |
| bốc đại có bỏ | nặng hơn 1%, t 0,2, 10/20 seed | |
Hơn rõ ở bệnh nhiều (t −5,2) và khói (t −2,9). Không hơn ở giàu nghèo, quỹ cạn, thất nghiệp, đường, tiền nhà. Ít trẻ: t −0,8, chưa chắc.

Tách phần "được mách" khỏi phần tự học, viết trước khi có số (1/1, 09:46): có học nhưng tắt tin nơi khác (`bao=0`), cùng seed 1–20, cùng bản. Nếu bản này không còn nhẹ hơn bốc đại không bỏ (t trên −2) thì báo cáo phải nói phần đỡ thêm chủ yếu do tin nơi khác, không gọi là tự rút kinh nghiệm.

Kết quả tách tin nơi khác (1/1, 09:59; 20 ván, 0 sập): tắt tin thì vẫn nhẹ hơn bốc đại không bỏ 14%, nhưng t −1,8, 13/20 seed; so thẳng với bản có tin thì chênh 0%, t 0,0.
Theo đúng câu viết trước, t trên −2 nên **chưa được nói là đã chứng minh tự rút kinh nghiệm**. Nhưng vế sau của câu ấy viết sai: số không cho thấy tin nơi khác là phần chính, vì bỏ nó đi thì không mất gì. Báo cáo ghi cả hai ý.
