# Hướng mỹ thuật

**Một câu: phố đồ chơi bằng gỗ sơn. Khối to, bo mép, màu phẳng, người đầu to; thời kỳ đổi dáng nhà và bảng màu, không đổi cách dựng.**

Ảnh duyệt nhanh cả chín: `shots/duyet.jpg`. Ảnh lớn: `shots/v2/`. Code dựng: `tools/bld.py` (nhà), `props.py` (đồ, xe, nội thất), `people.py`, `town.py` (ghép cảnh từ bản đồ).

## 1. Thứ giữ nguyên để ba thời vẫn là một game
| Thứ | Quy định |
|---|---|
| Người | Khung xương Kenney Mini, cao 1,5 m, cửa cao 2,1 m. Chỉ đổi màu, mũ, váy, kính |
| Mép | Mọi khối lớn vát 3 tới 8 cm, mặt vát sáng hơn 10%. Đây là thứ làm khối "ra" khối khi nhìn gần |
| Màu | Phẳng theo mặt, chân khối tối 12%, đỉnh sáng 6%. Không ảnh dán, nên dùng màu đỉnh |
| **Màu việc công** | Một bảng cho cả ba thời, xem mục 4 |
| Hình dấu | 12 hình nổi không chữ, cùng một dáng ở ba thời (`emblem` trong `bld.py`) |
| Tỷ lệ | Tầng 2,8 / 3,1 / 3,2 m; ghế 0,45, bàn 0,75, quầy 0,9 m |
| Nén sáng | Chép công thức cuối của engine (Khronos Neutral, `clarity` 0,12), nên màu ảnh mẫu gần với màu trên web |

## 2. Từng thời
| | Trung cổ | Hiện đại | Tương lai |
|---|---|---|---|
| Nhận ra trong một giây nhờ | Mái dốc cao, khung gỗ tối trên tường kem, thành bao quanh | Khối hộp, mái bằng có đồ, đường nhựa kẻ vạch | Khối tròn trắng nhiều tầng, vòng đồng tâm, vạch sáng |
| Đường phố | Cong, hẹp 3,2 tới 6,4 m, không vạch | Ô bàn cờ uốn nhẹ, 5 tới 8,4 m | Vòng và nan hoa, 4,6 tới 8 m |
| Dáng nhà | Rộng 5 tới 8, tầng trên nhô ra 34 cm, mái cao bằng 0,6 bề sâu | Rộng 8 tới 16, 1 tới 9 tầng | Bo tròn, 1 tới 13 tầng, sàn nhô ra như đĩa |
| Mật độ | Sát vách, khe 0,25 tới 1,4 m | Vừa, sân trước ở khu nhà ở | Thưa, thảm cỏ giữa các nhà |
| Tường | `f3e3c3` `eed3a6` `f0dccb`, đá `b8ad9e`, gỗ `6f4a35` | `f6f0e4` `f4cda8` `c3dfcf` `bdd6e8` `c9705a` | `fbfaf8`, `e3e6f0`, kính `86d9e8` |
| Mái | `b9664c` `a8573f` `c07f52` `8f5f49` `c9a567` | Bằng: `8b919c` `a8a49a` `b07f68` `84a86c`; dốc: `5b6b80` `a85e49` | Trắng, viền nhạt `ffab98` `a5dc7c` `f7b6cb` `e8d3a6` `a9d6f2` `b9e8d2` |
| Đất, đường | Đất `9db552`, đá lát `b39a78` | Cỏ `8cb861`, nhựa `59606e`, vỉa hè `d9d5ca` | Cỏ `84cba6`, đường `b4bcd8`, vỉa hè `f1f1f8` |
| Nắng | Ấm `ffe9c6`, mạnh 3,0 | Trắng `fff3e0`, 3,2 | Trắng hồng `fff4ea`, 2,8 |
| Trời, chân trời | `5d9fd0`, `f3e3c0` | `4a94d6`, `d9ecf2` | `7fb4ee`, `f3e9f2` |
| Phát sáng ban ngày | Chỉ lửa bếp, đèn lồng | Đèn xe công vụ | Vạch `8ffcf0` ở mép đường, chân xe, kính người |
| Chi tiết dồn vào đâu | Mặt tiền: cửa chớp, bồn hoa, sạp | Mái: máy lạnh, bồn nước, tum, vườn | Ban công cây, đỉnh nhà |

Thời của nhóm `world` có luật riêng, hai chỗ cần khớp ở vòng 2:
- **Vòm** (tương lai) nói về không khí để thở. Bản đồ tròn sẵn, hợp với một vòm kính bao ngoài, nhưng **ảnh mẫu chưa có vòm**.
- **Kẻ Chợ** và **Khói** chưa có hướng hình. Kẻ Chợ dùng được lưới trung cổ với mái cong, hiên thấp; Khói dùng lưới hiện đại với gạch đỏ, ống khói. *(phán đoán, chưa dựng)*

## 3. Làm nhà không lặp
Một nhà = bản đồ cho (việc, rộng, sâu, số tầng, hạt giống), hạt giống chọn phần còn lại. Không có model nhà nguyên khối nào.

| Lớp | Trung cổ | Hiện đại | Tương lai |
|---|---|---|---|
| Khối | Hướng nóc mái, số tầng | Mái dốc hay bằng, có gara hay không | 3 vỏ nhà, 5 độ vuông của sàn, xoay từng tầng, thụt bậc |
| Màu | 5 tường, 7 mái, 5 cửa chớp | 8 tường, 4 mái dốc, 5 mái bằng, 6 màu bạt | 6 màu nhấn |
| Mặt tiền | Tầng trệt đá hoặc vữa, bồn hoa, thanh chéo | Ban công so le, khung cửa, máy lạnh hông | Mật độ cây ban công |
| Đỉnh | Vị trí ống khói | Chọn 4 trong 7 món, 4 vị trí | Vườn, vòm, tháp nhọn, bãi đáp |
| Biển | Bảng treo chìa ra phố | Hộp biển và bạt kẻ | Khối dấu phát sáng |

Bảng thử tám hạt giống cho mỗi loại: `shots/variety.png`.

**Đo bằng `tools/twins.py`**, ba bản đồ mỗi thời: tỷ lệ nhà có một nhà trùng dáng, trùng màu trong bốn nhà cùng loại gần nhất.

| Trung cổ | Hiện đại | Tương lai |
|---|---|---|
| 3 tới 6% | 4 tới 8% | **44 tới 50%, chưa đạt** |

Tương lai lặp nhiều vì chỉ có ba vỏ nhà và mảng màu nhấn quá nhỏ. Cách sửa: thêm ít nhất ba vỏ, cho màu nhấn phủ cả mái. Ở cả ba thời, bộ sinh nên chọn lại hạt giống khi trùng nhà bên cạnh; hiện chưa làm.

## 4. Đọc được công trình khi zoom xa, không cần chữ
Ba tín hiệu chồng nhau, mất một vẫn còn hai: **màu mái, bóng dáng, dấu nổi**.

| Công trình | Màu | Bóng dáng riêng | Dấu |
|---|---|---|---|
| Bệnh viện | `17a98f` cả mái (mái ngói trung cổ của mọi việc công dùng bản trầm hơn) | Hiện đại: dấu cộng trắng 4,8 m đứng trên mái, bãi trực thăng. Tương lai: cả nhà hình dấu cộng. Trung cổ: nhà dài có tháp nhỏ | Dấu cộng xanh, tránh chữ thập đỏ vì biểu tượng đó được luật bảo hộ |
| Trường | `f5c32c` cả mái | Tháp chuông, đồng hồ, hoặc ba vòm màu | Sách mở |
| Trị an | `2f62d6` cả mái; tương lai là viền và đèn mái | Hai trụ răng cưa, hoặc đèn xanh đỏ trên mái | Sao |
| Cứu hoả | `dd3b2c` | Tháp canh đỏ, cửa gara lớn | Giọt lửa |
| Nhà máy | `f08030`, chỉ ở ống khói và viền | Mái răng cưa, ống khói sọc, bánh xe nước, dãy bồn | Bánh răng |
| Toà thị chính | `8757c7`: cả mái (hiện đại), chóp tháp và cửa (trung cổ, tương lai) | Tháp đồng hồ, cột; tương lai là tháp tròn thụt bậc | Vương miện |
| Nơi thờ | Xanh xám và vàng | Tháp nhọn hoặc quả cầu sáng | Mặt trời, không theo tôn giáo thật nào |

Bảng thử ở 48 điểm ảnh: `shots/icons-48px.png`; bản trước khi sửa: `icons-48px-truoc.png`. Bản trước chỉ sơn viền mái, bệnh viện và đồn trị an hiện đại nhìn như hai hộp xám. Sơn cả mái thì phân biệt được ngay.

**Yếu nhất**: nhà máy trung cổ, chỉ là mái nâu dài khi nhìn từ phía không có bánh xe nước. Chưa cho người ngoài nhóm thử đoán.

Màu đậm của bảng này chỉ dành cho việc công. Nhà dân dùng đỏ gạch, vàng rơm, nâu (trung cổ), xám và nâu (hiện đại), hoặc sáu màu nhạt (tương lai). Bản trước cho tiệm tạp hoá tương lai mái ngọc và tím, lẫn với bệnh viện và toà thị chính, nên đã đổi.

## 5. Tham khảo
Chỉ xem để học, không chép hình. Ghi điều thấy trong ảnh.

| Game | Học gì | Ảnh |
|---|---|---|
| Foundation | Làng trung cổ đọc được nhờ mái vàng, nâu trên nền cỏ sáng; đường đất cong | [ảnh](https://cdn.mos.cms.futurecdn.net/zFdUhJTduNFm3PXwDv2da7.jpg) |
| Tiny Glade | Nắng xiên, một tông cho cả cảnh, mép đá không đều | [ảnh](https://cdn.mos.cms.futurecdn.net/ZJGfXNXXtRHYssEMPotQQX.jpg) |
| Townscaper | Lưới tứ giác không đều làm phố tự nhiên; mỗi nhà một màu phẳng | [ảnh](https://eu-images.contentstack.com/v3/assets/blt740a130ae3c5d529/blt029757be7a1cc77e/65578103e6d98d040a0d7231/Townscaper-5-1024x576.png) |
| Two Point | Bản đồ vùng nhìn từ trên, mỗi khu một tông nền | [ảnh](https://cdn.sega.co.uk/twopointstudios/public/styles/1280/public/content/media/bg/image/Main%20Block.jpg) |
| Surviving Mars | Nhà trắng, viền cam trong vòm kính, nền tương phản | [ảnh](https://cdn.mos.cms.futurecdn.net/QYjq2VHFSMpokNfKfLpt3E.jpg) |
| Terra Nil | Một công trình trắng nổi trên nền lá dày | [ảnh](https://cdn.mos.cms.futurecdn.net/iBGrmHV5ikioJTUUc6hCQj.jpg) |

## 6. Ảnh mẫu trung thực tới đâu
- **Đúng**: chỉ màu đỉnh, không ảnh dán; nhà, cửa, đường, cây, phòng, bàn ghế lấy từ bản đồ do `citygen` sinh; nén sáng và chỉnh màu theo engine.
- **Khác web**: vẽ bằng Cycles, nên bóng mềm và ánh sáng dội đẹp hơn engine. Căn mở mái có 3 đèn điểm, trong khi nhóm `render` đề nghị không dùng đèn điểm. Mỗi ảnh có 0,9 tới 2,5 triệu tam giác, gấp 4 tới 10 lần cảnh nặng nhất nhóm `render` đã đo (242 nghìn).
- **Dàn dựng**: chỗ đứng của người, xe và vụ va chạm đặt tay để minh hoạ, không phải mô phỏng chạy ra.
- **Lệch đã biết**: nhà tương lai bên ngoài bo tròn, mở mái lại ra phòng chữ nhật.
