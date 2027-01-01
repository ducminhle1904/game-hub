# Món phải làm cho ba thời và quãng giữa

Cách đếm: loại nhà, nội thất, đồ ngoài trời lấy từ 6 bản đồ mỗi thời; dấu hiệu phát minh lấy từ `world/events/data-v2.mjs` (79 phát minh có `look`). "Bản thử" là đã dựng trong Blender và có trong ảnh, **chưa chạy trong engine**, trừ căn hộ và bệnh viện.

| | Có bản thử | Sửa từ kho | Dựng mới | Cộng |
|---|---|---|---|---|
| Hiện đại (`dot-dau.md`, trừ căn hộ và bệnh viện đã xong, thêm giường tầng) | 53 | 12 | 14 | **79** |
| Trung cổ | 59 | 2 | 8 | **69** |
| Tương lai | 51 | 1 | 13 | **65** |
| Quãng giữa | 4 | 2 | 9 | **15** |

26 món nội thất là 26 hàm dùng chung cho ba thời, chỉ đổi màu và vài chi tiết. Trừ phần đếm trùng đó, còn **176 món riêng**.

## Trung cổ: 69
| Nhóm | Món |
|---|---|
| Nhà, bản thử **14** | nhà ở, tiệm, quán ăn, quán rượu, xưởng, nhà trọ, toà thị chính, nơi thờ, y tế, trường, trị an, chòi cứu hoả, xưởng lớn, bến xe. Hiện 809 tới 8.612 tam giác, phải hạ dưới 1.500 |
| Nội thất, bản thử **26** | đủ danh sách trong `citygen/interior.ts`, trừ giường tầng |
| Ngoài trời, bản thử **10** | đèn, cây, bụi, ghế, giếng, sạp, bia mộ, đài nước, tường thành, tháp cổng |
| Xe, bản thử **4** | xe hàng, xe cỏ khô, xe mui vải (y tế, trị an, khách), xe thùng nước |
| Mũ, bản thử **5** | khăn vải, mũ vải, mũ sắt, mũ đỏ cứu hoả, vương miện. Nón rơm và khăn trùm đã xong |
| Sửa từ kho **2** | ngựa (Quaternius), xe kéo (xe hàng trống thêm tời) |
| Dựng mới **8** | băng trắng quấn đầu, cối xay gió, tháp đồng hồ, cầu vòm đá, bơm tay (**đã dựng mẫu**, `engine/heroes/hand_pump.py`), nồi chưng, ruộng ba dải, bảng dán giấy |

## Tương lai: 65
| Nhóm | Món |
|---|---|
| Nhà, bản thử **17** | như hiện đại. Hiện 519 tới 5.313 tam giác, 10 loại vượt 1.500 |
| Nội thất, bản thử **26** | như trên |
| Ngoài trời, bản thử **3** | đèn, cột ảnh nổi, cột tưởng niệm. Cây, ghế, sạp dùng chung |
| Xe, bản thử **3** | xe trứng nhỏ, xe trứng lớn (y tế, trị an, cứu hoả đổi màu), máy bay nhỏ chở hàng |
| Người, bản thử **2** | mũ bảo hộ, vòng cổ có đèn ngực. Kính sáng đã xong |
| Sửa từ kho **1** | xe kéo (Kenney speeder thêm sàn) |
| Dựng mới **13** | máy giúp việc, xe bay kèm bãi đáp, máy cứu thương bay, mái vòm, tường rêu, tháp rau (**đã dựng mẫu**, `engine/heroes/food_tower.py`), nhà tự mọc, buồng ghép mô, dãy cửa hồng của phòng ấp con, quầy ký ức, bóng người sáng (bản lưu), gương đổi mắt, khung máy in đồ |

## Quãng giữa: 15 món cho hơi nước, xưởng máy, đèn khí, đường ray, điện
Không thêm bộ nhà thứ tư. Nhà của hai chặng này là **kiểu gạch của cùng hàm `house()`**, đã chạy.

| # | Món | Cách làm | Tình trạng |
|---|---|---|---|
| 1 | Nhà gạch ở, tiệm | `style: 'brick'` | **Có**, 732 tới 1.274 tam giác |
| 2 | Nhà thuốc, bệnh viện gạch | `style: 'brick'`, `kind: 'hospital'` | **Có**, 1.296 |
| 3 | Đèn khí | món gắn `gaslamp`; ngoài phố đổi đầu đèn | **Có** ở mặt tiền |
| 4 | Dây điện, điện báo, điện thoại | món gắn `wires`, thêm cột gỗ dọc phố | **Có** ở mặt tiền |
| 5 | Xưởng mái răng cưa | nhà gạch, mái khác | Dựng |
| 6 | Ống khói gạch cao, có khói | gắn vào 5 | Dựng |
| 7 | Nhà máy đèn | 5 và 6 đổi màu, thêm dây | Dựng |
| 8 | Nhà ga có mái che | mái hiên của bệnh viện kéo dài | Dựng |
| 9 | Đường ray | vệt vẽ trên lòng đường có sẵn, không thêm cạnh đường | Dựng |
| 10 | Xe ngựa trên ray, xe điện | một toa, bỏ ngựa thành xe điện | Dựng |
| 11 | Đầu máy và hai toa | chạy từ cổng thành phố vào ga | Dựng |
| 12 | Xe đạp | | Dựng |
| 13 | Đống than, miệng hầm | thùng và đống đất có sẵn | Sửa |
| 14 | Mũ lưỡi trai, mũ quả dưa | mũ trị an hạ thấp | Sửa |
| 15 | Rãnh đường đang xẻ, nắp cống | dùng chung với việc mở rộng đường | Dựng |

Nhà cột đá của nhà băng dùng toà thị chính hiện đại; báo, tờ rơi, bảng giờ dùng chung bảng dán giấy.

## Phát minh thấy được trên phố: bốn cách, từ rẻ tới đắt
1. **Món gắn thêm trên nhà** (`addons` của `house()`): mặt trời, chảo, ăng ten, sạc xe, biển, dây phơi, vườn mái, bồn nước, đèn khí, dây điện, máy lạnh. Đã chạy: mỗi món 12 tới 54 tam giác, từ bậc 2 chỉ còn tấm mặt trời.
2. **Đổi màu hay nhịp sáng của thứ có sẵn**: đèn điện (cửa sổ từ vàng sang trắng), màn hình (nhấp nháy xanh), đèn giao thông.
3. **Món nhỏ trên vỉa hè**, đặt theo cửa nhà hay góc phố: bơm tay, bảng dán, buồng điện thoại.
4. **Công trình hay xe mới**: chỉ khi `Piece` mở ra nơi chốn hay xe mới.

**Không thấy được ở mức phố** (người cao khoảng 34 điểm ảnh, món dưới 3 điểm ảnh): kính đeo mắt, vòng cổ tay, khâu vết thương, thuốc ngủ khi mổ, kháng sinh, tấm phim xương. Nên kể bằng chữ, hoặc cho `world` đổi sang dấu lớn hơn: hàng người, băng trắng trên đầu, biển hiệu.
