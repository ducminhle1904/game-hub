# Báo cáo nhóm `sim`

Bản thử **đạt đề**: hai ví dụ của người dùng tự nảy ra từ luật, mọi sự kiện truy được về gốc, và đủ nhanh cho điện thoại theo ước lượng. Chỗ yếu nhất: **khung chuyện ngắn lặp nhiều** sau vài chục năm.

File phụ: `research.md`, `design.md`, `proto/`, kết quả thô ở `results/`.

## 1. Kết luận
1. **Hàng đợi sự kiện, không có nhịp chung.** Mỗi người chỉ thức dậy khi xong việc, chừng 18 lần một ngày, nên rẻ.
2. **Ai cũng tính như nhau, dù có được nhìn hay không.** Đủ nhanh để không phải tính thưa, nên giả định 1 và 4 giữ được trọn.
3. **Không viết kịch bản, không có đạo diễn thả biến cố.** Luật đọc và ghi trạng thái; cùng một dòng code vừa tính xác suất vừa ghi lý do.
4. **Cứu hộ có vị trí thật.** Phải có người thấy, còn đội, đi hết đường; tới trễ thì người bị nạn chết.
5. **Năm 12 ngày, ngày đủ 24 giờ.** Không theo đề nghị 4 ngày của `world`: ở mức đó dân co từ 331 còn 268 sau 40 năm.
6. **Thời kỳ là một file dữ liệu.** Đã chạy hiện đại, trung cổ, và một thuộc địa quỹ đạo cắm thêm mà không sửa lõi.
7. **Bộ chọn chuyện là phần bắt buộc.** 1.000 người sinh chừng 100 sự kiện mỗi ngày, trong đó 10 chuyện lớn.
8. **Đợt đầu 1.000 người.** 3.000 người chạy được nhưng sát trần trên điện thoại.

## 2. Bằng chứng
Chạy từ gốc repo. `pnpm exec tsx` như đề ghi **không có** ở gốc, nên dùng:

```sh
P="pnpm --filter @hub/server exec tsx /private/tmp/city/sim/proto/check"
$P/1-seed.ts; $P/2-balance.ts; $P/3-variety.ts; $P/4-stories.ts; $P/5-speed.ts; $P/6-cause.ts
```

Thêm `medieval` cho 2, 3, 4. Lệnh phụ cùng thư mục: `5b-long.ts` (ván dài), `era-plug.ts` (thời kỳ thứ ba), `engine.ts` (máy ảo khác), `audit-run.ts` (soi lỗi).

| # | Phép kiểm | Kết quả |
|---|---|---|
| 1 | Cùng seed cùng lịch sử | **Đạt.** 3 ván × 6 cách chạy (liền, vụn, có người xem, lưu rồi nạp, chép) đều cùng mã băm; 6 ván khác nhau ra 6 mã khác. V8 và JavaScriptCore (Safari) cũng ra cùng mã |
| 2 | Ổn định, hiện đại, 10 seed × 50 năm | **Đạt 6/6.** Dân 279..389, tuổi trung bình 30..41, có việc 81..100%, hộ túng 1..38%. Không trôi: dân 330 → 332 → 336 |
| 2b | Trung cổ, 5 seed × 50 năm | **Hỏng 1/6.** Một năm của seed 3, 10% giàu nhất giữ 76%, trần tôi đặt trước là 75%. Còn lại đạt |
| 3 | Đa dạng | Xem dưới |
| 4 | Chuyện hay và dở | Xem dưới |
| 5 | Tốc độ | Xem dưới |
| 6 | Nhân quả và vật lý | **Đạt.** 41.525 sự kiện, 3,1 triệu lượt đi, 235 nghìn ca làm, 8.235 chuyến cứu hộ: không ai ở hai nơi, không người chết đi làm, không đội nào nhanh hơn quãng đường |

**Gốc của sự kiện**: 77% do sự kiện khác, 12% do tính nết hay hoàn cảnh, 10% là tình cờ gặp nhau, 0,4% từ thời tiết, chợ, mầm bệnh, 0,2% chỉ là rủi ro nền (ghi thẳng, không bịa lý do).

**Nguyên nhân có thật, không chỉ là nhãn**: lấy 69 vụ tai nạn ghi là do nhậu, quay lại cấm đúng buổi nhậu đó thì **69/69 vụ biến mất**. Cấm một người khác thì 63/69 vụ vẫn xảy ra.

### Đa dạng (4 seed, 300 người, 100 năm, 7.500 chuyện đáng kể)
| "Một chuyện" tính theo | Số khung sau 10 / 50 / 100 năm | Trùng ở 10 năm cuối |
|---|---|---|
| 2 mắt, chỉ loại sự kiện | 110 / 165 / 189 | 99,6% |
| 3 mắt, thêm quan hệ | 345 / 999 / 1.421 | 89% |
| Cả chuỗi, thêm yếu tố đẩy | 497 / 1.805 / 2.786 | 71% |

- **Mức thô gần bão hoà, mức chi tiết còn lên** (số khung tăng theo số chuyện mũ 0,76). "Vô tận" đúng với chi tiết, không đúng với kiểu chuyện.
- 10 khung 3 mắt hay gặp nhất chiếm 23,5% ở seed 1, dưới ngưỡng dừng 40% của `world`.

### Chuyện (seed 1, 40 năm; đủ 10 chuyện ở `results/4-stories-modern.md`)
- **Ví dụ 1**: 78 vụ say, tai nạn, cấp cứu, dọn đường đủ bốn khâu. Một vụ: Hoa uống bốn giờ, đâm Phong giữa đường tuyết; xe cứu thương tới sau 4 phút; Hoa đi tù, mất việc; hôm sau bố Hoa cũng ra quán.
- **Ví dụ 2**: 59 đứa trẻ lớn lên từ hai người từng xa lạ. Kiên gặp Linh ở trường, thân, yêu, cưới, sinh Nhung; Nhung lớn, vào nhà máy.
- **Hay**: Mai đánh chết Loan ở đồn cảnh sát; Hùng bị bắt oan vì từng có thù; 20 ngày sau Mai ra đầu thú, Hùng được minh oan.
- **Dở**: "nhà Vân cạn tiền vì lương không đủ sống", hết. 15% chuyện chỉ có một mắt như vậy.
- **Chuỗi dài nhất** 42 mắt, nhưng là cúm lây 41 lượt, không phải chuyện hay. Chuỗi liền mạch người dài nhất là 16 mắt.
- **Lỗi của bộ chọn**: chuyện 2 và 3 trong bảng chung nửa đầu; chuyện buồn lấn chuyện ấm áp.

### Tốc độ (một luồng, máy đang bận, tải 17 trên 10 nhân)
| Người | ms mỗi giờ mô phỏng | p99 | Điện thoại chậm 5 lần (ước lượng) | Gửi sang phần vẽ khi 1 giây = 1 phút |
|---|---|---|---|---|
| 300 | 0,42 | 1,6 | 2,1 | 108 byte/giây |
| 1.000 | 1,18 | 2,8 | 5,9 | 331 byte/giây |
| 3.000 | 6,62 | 32,8 | 33 | 954 byte/giây |

- Chạy bù 4 ngày cho 1.000 người: chừng 0,6 giây trên điện thoại, đạt yêu cầu dưới 5 giây của `world`.
- Ván 40 năm không chậm dần, nhưng bản lưu phình tới 26 MB.
- **Chưa đo trên điện thoại thật, chưa chạy trong Web Worker.** Hệ số 5 là giả định của đề.

## 3. Đã loại
| Phương án | Vì sao |
|---|---|
| LLM điều khiển nhân vật | Bài gốc: 25 nhân vật, 2 ngày, tốn hàng nghìn đô la; không lặp lại được theo seed |
| Kho sự kiện viết sẵn (CK3, storylet) | Số chuyện bằng số chữ mình viết |
| Đạo diễn kiểu RimWorld | Thả chuyện từ trên trời, trái giả định 3. Chỉ dùng ý đó cho máy quay |
| Tính thưa người không được nhìn | Lịch sử đổi theo camera, mà cũng không cần |
| Dùng thẳng Talk of the Town, Neighborly (MIT) | Không có vị trí thật. Chỉ lấy ý, không chép dòng nào |

## 4. Rủi ro
1. **Kiểu chuyện lặp.** Biết sớm: chạy `3-variety.ts` khi thêm luật; mức 2 mắt không tăng là luật mới không thêm chất.
2. **Chỉnh một số, lệch cả thành phố.** `2-balance.ts` phải là cổng bắt buộc khi sửa luật.
3. **Lỗi hiếm.** Lượt soi cuối còn lòi ba lỗi (trẻ bị bỏ quên, xe dọn đường không được gọi lại, đếm sai người bệnh). Đã sửa, 27 ván sau đó sạch. Phải soi lại với bản đồ thật.
4. **Đổi luật là đổi lịch sử**, nên bản lưu phải có số phiên bản.

## 5. Cần từ nhóm khác
- **`world`**: nhận năm 12 ngày, hay cần 4 (khi đó tôi phải cân lại nhịp yêu, cưới, sinh)? Bản thử chưa có cầu hôn, tiệc gia đình, quyên góp, phố đổi màu đèn. Đừng chạy trước 20 năm lúc nạp trang: chừng 34 giây trên điện thoại; nên phát sẵn bản lưu (nén còn 3,3 MB cho 10 năm).
- **`art`**: `CityMap` đủ cho tôi. Cần chỗ ngồi, nằm có số hiệu cố định, và chừng 450 nhà ở cho 1.000 người (dư khoảng 14% để có chỗ cho người mới tới).
- **`render`**: tôi gửi cả lộ trình và giờ, bên vẽ tự nội suy. Phanh và nhường nhau **chưa có**, xe chạy đều; đề nghị để bên vẽ lo, miễn không đổi giờ tới.

## 6. Lát cắt đợt đầu
Hiện đại, 1.000 người, bản đồ của `art`, chạy trong Worker. Chuyển `proto/core`, `proto/era` sang `games/city/shared/`; thêm chỗ ngồi, danh sách "Sắp tới"; sửa bộ chọn cho hết trùng và có ngăn chuyện vui.

| Nghiệm thu | Ngưỡng |
|---|---|
| Phép kiểm 1 và 6 trên bản đồ thật | đạt hết, thêm Firefox |
| Phép kiểm 2 với năm 12 ngày, 10 seed × 50 năm | 6/6 |
| ms mỗi giờ mô phỏng, 1.000 người, một điện thoại tầm trung thật | dưới 10 |
| 10 khung 3 mắt hay gặp nhất | dưới 25% số chuyện đáng kể |
| Mười chuyện trong bảng | không hai chuyện nào chung quá nửa số mắt |
| 5 người đọc 10 chuyện | ít nhất 6 chuyện được cho là hiểu và đáng kể lại |
