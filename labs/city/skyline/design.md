# Thiết kế: đường chân trời

Nhãn: **[đo]**, **[đọc]**, **[tính]** suy từ số đã có, **[đoán]**. Kèm: [15 công trình biểu tượng](bieu-tuong.md) · [yêu cầu cho nhóm khác](yeu-cau.md) · [nghiên cứu](research.md).

## a. Bao nhiêu toà, ai ở trong
**Hiện trạng** [đo, `generate('modern', 1, 2500)`]: 291 nhà, bán kính 260 m, cao nhất 8 tầng (tương lai 12); 1.248 chỗ làm văn phòng trên 18.800 m² sàn, tức 15 m² một chỗ. Dồn hết vào một toà 26 x 26 m chỉ được 28 tầng [tính]: người thật không lấp nổi một đường chân trời.

**Đề nghị cho 2.500 người: 14 toà.**

| | Số toà | Tầng | Nền, m | Chỗ đứng |
|---|---|---|---|---|
| Văn phòng | 11 | 44, 38, 34, 32, 30, 28, 26, 24, 20, 14, 12 | 22 tới 30 mỗi cạnh | ba khu `core` liền nhau một phía quảng trường, đỉnh cao nhất ở giữa |
| Chung cư | 3 | 24, 20, 18 | 18 x 18 | rìa trung tâm, nhìn ra sông |

- Cách đỉnh một khu còn tối đa 30 tầng, hai khu 16, sau đó về 3 tới 8 như nay.
- Toà 44 tầng cao 167 m, chiếm 33% chiều cao hình ở góc cả thành phố; toà 8 tầng nay chiếm 5% [tính].
- Lớn dần: 600 người 0 toà, 1.000 người 4, 1.500 người 8, 3.000 người 16. Theo chặng: hơi nước cao nhất 12 tầng (cần phát minh thang máy), điện 38, hiện đại 48, tương lai 60.

**Phương án 1, chỉ người thật.** Mỗi ô sáng là một người: được ba toà 9 tầng, tối om sau 18 giờ. Loại.

**Phương án 2, tầng thuê: chọn.** Mỗi toà có hai phần:

| Tầng | Ai | Đèn sáng khi |
|---|---|---|
| Sảnh tới tầng 4, đài ngắm, nhà hàng nóc | **người của mô phỏng**, 113 chỗ mỗi toà | có người trong phòng |
| Tầng 5 trở lên | **công ty thuê**: tên, số tầng, giờ làm, số nhân viên vùng ngoài. Là con số | công ty đang mở cửa |
| Ba chung cư, 320 căn | **người thật 100%** | có người thức trong căn |

Giữ được luật vì:
1. Người vùng ngoài (chừng 8.800) **không bao giờ hiện trên phố**: họ tới bằng tàu và hầm xe. Bấm vào toà thì ghi rõ: "Tầng 9 tới 34: Bảo hiểm Bờ Đông, 620 người ở ngoài thành phố, tan ca 18 giờ".
2. Đèn vẫn có nghĩa: công ty sập thì tầng đó tối nhiều tháng; trúng đơn hàng thì sáng tới khuya.
3. Sau 20 giờ, **người lau dọn thật** đi từng tầng: một dải sáng leo dần lên toà nhà là một người có tên.
4. Lương của họ chảy ra cổng thành (`civ.ext`), không lệch sổ.

**Dữ liệu**: mỗi toà 64 tầng x 4 bit = phần đèn còn sáng, bằng hai ô texture RGBA32UI, đổi mỗi giờ. Shader chia tầng thành cụm 3 tới 9 ô cho từng phòng ban. Ô sáng: 11 giờ 85%, 19 giờ 45%, 21 giờ 30 còn 25%, 2 giờ còn 4%; sảnh và đỉnh tắt lúc 24 giờ [đoán].

## b. Nhà cao che phố
Toà 165 m che 149 m phía sau ở góc chếch 48°, che 389 m ở 23° [tính].

| Mức nhìn | Làm gì |
|---|---|
| Xa, trên 300 m | Không cắt. Người đang theo có dấu nổi trên nóc |
| Khu phố, 300 tới 40 m | **Cắt ngang ở tầng 3** (11 m) toà nào chắn từ 2 trong 5 tia camera tới vùng đang nhìn; mặt cắt là tấm sàn sẫm có lõi thang. Trôi 0,35 giây, giữ ít nhất 1 giây |
| Vỉa hè, dưới 40 m | Không cắt. Camera nằm trong lòng phố; tia đụng nhà thì kéo gần lại, cách tường 0,6 m |
| **Ngước nhìn** (mới) | Góc chếch từ 23° tới −20°, máy cao 1,6 m, FOV 34 lên 58 |

Không làm trong suốt: phải xếp thứ tự, tốn điểm ảnh, thấy ruột rỗng. Bóng của phần bị cắt **vẫn giữ** để nắng trên phố không nhảy.

## c. Dáng nhà
Một toà = bệ, thân, thụt bậc, đỉnh, lưới cửa, màu, đồ mái, rút riêng từng thứ từ hạt giống. Hai toà gần nhau phải khác ít nhất bốn.

| Kiểu | Chặng | Tầng | Nhịp cột x cao tầng, m; kính | Phần thay |
|---|---|---|---|---|
| Gạch và gang, 1880 tới 1910 | 1 | 8 tới 14 | 2,6 x 3,8; 45% | bệ gang kính cao; cửa vòm hay thẳng; gờ mái đua 1,2 m; bồn nước |
| Art deco, 1925 tới 1935 | 2 | 20 tới 40 | 1,9 x 3,7; 40% sọc đứng | 3 tới 5 bậc thụt; đỉnh búp lá, chóp, vương miện, kim |
| Hộp kính, 1950 tới 1975 | 3 | 18 tới 36 | 1,5 x 3,8; 65% | nhấc trên cột, sân trước; nan đứng hay dải ngang; tầng máy sẫm |
| Tháp kính hiện nay | 3 | 20 tới 48 | 1,5 x 4,0; 88% | vát góc, đỉnh xiên, khe vườn trời, hai khối lệch |
| Tương lai | 4 | 30 tới 60 | 2,2 x 4,0; 80% | góc tròn, khung chéo, vườn vòng quanh, cầu nối hai toà |

## d. Ngoại ô và khu giữa

| Món | Cỡ, m | Trần tam giác, gần | Thay phần nào |
|---|---|---|---|
| Nhà gỗ có hiên, bãi cỏ, lối xe | 10 x 11, 1 tới 2 tầng | 900 | mái, hiên, màu ván, gara |
| Dãy nhà gạch: bậc thềm 7 bước, thang sắt, gờ mái | 6 x 14, 3 tới 5 tầng, liền tường | 700 | cửa, thềm, màu gạch |
| Bồn nước trên mái | cao 5 | 90 | trên nhà gạch từ 6 tầng |
| Quán ven đường, vỏ nhôm, bãi xe | 18 x 8 | 800 | biển, sọc |
| Trạm xăng, mái che 6 trụ | 22 x 16 | 600 | |
| Trường có sân bóng, khán đài | trường 27 x 14, sân 60 x 32 | 1.400 | |

## e. Biểu tượng
15 cái, mỗi chặng ba, đủ cột người dùng, sự kiện, bản quyền ở [bieu-tuong.md](bieu-tuong.md). Bản phát hành đầu cần chín: thuộc địa, hiện đại, tương lai. Theo vùng Đông Bắc: bỏ chữ trên đồi, tháp ngắm đổi sang gốc New York 1964.

## f. Chỗ trong ngân sách
Trần tam giác nay là 800 / 450 / 250 nghìn; 5 / 4 / 2,5 ms và 60 lệnh vẽ giữ nguyên [đọc, `LUAT-ENGINE.md`]. Nhà cao gần như không tốn: 20 toà của mẫu hết 13,9 nghìn, thân trung bình 338 mỗi toà [đo].

| Ở góc nặng nhất, `high`, nghìn tam giác, cả bóng [đo] | |
|---|---|
| Cây | 265 |
| Cỏ và phần còn lại | 181 |
| Đồ vỉa hè, tiệm, bậc thềm | 75 |
| Xe và người | 62 |
| Phố, nhà cao, biểu tượng, chi tiết | 95 |

Chỗ cho nhà cao lấy từ:
- 35 nhà nhỏ trên nền ấy bỏ đi, bớt chừng 24 nghìn [tính].
- Cây xa còn 20 tới 50 tam giác; xe, cây thôi đổ bóng từ 420 m.
- Lệnh vẽ thêm 0 nếu chung kho với nhà thường; đồ quay thêm 2.
- ms nằm ở điểm ảnh: bỏ `discard` khỏi shader phố bớt 0,7 tới 2,4 ms lúc máy bận [đo].
