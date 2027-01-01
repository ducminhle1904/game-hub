# Sinh bản đồ thành phố

**Chọn: lưới tứ giác không đều, gộp ô thành khu, bỏ bớt cạnh để ra phố.** Ba thời dùng chung một đường ống, chỉ khác lưới đầu vào. TypeScript thuần, không thư viện, không DOM.

## So các cách
| Cách | Hợp gì | Vì sao không chọn cho đợt đầu | Nguồn, giấy phép |
|---|---|---|---|
| Lưới chữ nhật có biến dạng | Phố hiện đại, dễ chia lô | Một mình thì trung cổ và tương lai đều ra bàn cờ. **Đang dùng làm lưới đầu vào của `modern`** | tự viết |
| Tensor field | Đường cong lớn rất tự nhiên, trộn được lưới và vòng tròn | Đường là vệt chạy theo trường nên hay cụt hoặc cắt nhau sát sạt, phải dọn rồi mới có khu kín *(phán đoán, chưa chạy thử)* | [Chen và cộng sự 2008](https://www.sci.utah.edu/~chengu/street_sig08/street_project.htm); [MapGenerator](https://github.com/ProbableTrain/MapGenerator) LGPL-3.0 |
| Voronoi, kiểu watabou | Khu phố trung cổ có thành | Chỉ hợp một thời; góc khu nhọn, khó đặt nhà chữ nhật | [TownGeneratorOS](https://github.com/watabou/TownGeneratorOS) GPL-3.0, không được chép |
| L-system | Thành phố lớn mọc dần theo mật độ dân | Mọc xong mới biết có liền không; ta chỉ cần vài chục khu | [Parish, Müller 2001](https://history.siggraph.org/?p=116923); [t-mw/citygen](https://github.com/t-mw/citygen) MIT |
| Wave function collapse | Ghép mảnh khớp mép | Lo hình gần, không lo thông đường toàn cục. Hợp để ghép mô-đun nhà về sau | [WaveFunctionCollapse](https://github.com/mxgmn/WaveFunctionCollapse) MIT |
| **Lưới tứ giác không đều, kiểu Townscaper** | Phố cong tự nhiên mà ô nào cũng gần vuông | **Chọn** | ý tưởng của Oskar Stålberg, [Townscaper](https://en.wikipedia.org/wiki/Townscaper); code viết mới |

**Lý do quyết định**: lưới là đồ thị phẳng và liền ngay từ đầu. Bộ sinh chỉ *bỏ* cạnh, và chỉ bỏ cạnh nằm trên một vòng, nên đường không thể đứt. Các cách mọc đường phải chứng minh điều này sau khi mọc.

## Một thành phố, nhiều thời
`generate(era, hạt, người)` lập thành phố, sau đó `apply`, `grow` cho nó mọc. Mạng đường của cả thành phố lúc đầy được tính sẵn từ đầu; phần chưa mở là ruộng. Nhờ vậy số hiệu đường, làn, vỉa hè **không bao giờ đổi**.

| Gọi | Được gì |
|---|---|
| `generate('modern', 1)` | Bản tĩnh 1.000 người, lưới riêng của thời đó |
| `generate('medieval', 8, 600)` | Lõi 600 người, đất dành sẵn cho 2.500 |
| `history(8, 3, 1000)` | Mở ván ở hiện đại: lập ở trung cổ rồi cho sống nhanh, nên có phố cổ. 0,2 tới 0,8 giây lúc máy bận |
| `apply(map, [step])` | Làm đúng một việc `civic` đã quyết |
| `options(map, need)`, `grow(map, need)` | Hỏi có những cách nào; hoặc để bộ sinh tự chọn |
| `replay(era, hạt, người, map.log)` | Dựng lại từ sổ. 1.930 việc nén còn 5 KB |

Bản cũ không bị sửa: `apply` trả bản đồ mới, dùng chung phần không đổi. Nhà bị phá thì đánh dấu `gone`, số hiệu không dùng lại.

**Nhà giữ `phase` của năm xây** cho tới khi đổi việc, xây lại hay bị phá. Đường mở rộng bằng cách lấn vào vỉa hè nên không đụng nhà.

## Đường ống lúc lập
1. **Lưới** (`mesh.ts`): `medieval` lục giác ghép cặp rồi nắn; `modern` chữ nhật uốn; `future` vòng đồng tâm và nan hoa.
2. **Nước, cầu, gộp ô thành khu, đường, làn, vỉa hè** (`plan.ts`). Ngoài bán kính 125 m, khu to gấp 2,2 lần và chừa lộ giới cho đường hiện đại.
3. **Mở lõi, phân khu, đặt công trình công cộng, lấp nhà** (`gen.ts`, `town.ts`).
4. **Cửa, phòng, đồ, chỗ đứng** (`interior.ts`), **cầu thang và lối đi trong nhà** (`route.ts`), đồ ngoài trời và tường thành (`dress.ts`).
5. **Dáng nhà** (`look.ts`): hạt giống mỗi nhà chọn sao cho khác các nhà kề bên.

## Kiểu dữ liệu
`types.ts`. Mét, x đông, y bắc; three.js là `(x, 0, -y)`. `yaw = 0` nhìn về nam, tức +Z.

## Chạy
`pnpm exec tsx` ở gốc repo **không chạy được**. Node 24 đọc thẳng TypeScript:
```bash
./check-all.sh 5                  # trọn bộ, khoảng 3 phút, ghi check-output.txt
node check.ts 120 modern          # lúc lập, 1.000 người
node check.ts grow 40 modern      # mọc từ 600 tới 2.500 người, kiểm sau mỗi đợt
node check.ts ages 100            # một thành phố qua đủ năm chặng
node check.ts start 120           # mở ván ở hiện đại, tương lai
node check.ts tamper              # cố ý phá bản đồ, xem có bắt được không
node draw.ts maps 1 2 3; node draw3.ts maps/ba-moc 8
node draw-nav.ts ra.svg modern 1 flats hospital school   # mặt cắt và mặt bằng có vẽ lối đi
```

## Kết quả kiểm (31/12/2026, `check-output.txt`)
| Chế độ | Đạt |
|---|---|
| Lúc lập, 1.000 người | 360/360, mỗi thời 120 hạt |
| Mọc 600 tới 2.500 | 120/120, mỗi thời 40 hạt, 1.095 tới 3.320 việc mỗi ván |
| Qua năm chặng | 120/120, trong đó 20 ván lên 3.000 người |
| Mở ván ở hiện đại, tương lai | 240/240 |
| Lỗi cố ý | bắt đủ 75/75, gồm 33 lỗi về lối đi |

Mỗi bản: đường, làn, vỉa hè liền một khối; nhà nào cũng có cửa chạm vỉa hè và chỗ xe dừng; nhà không đè nhau, không lấn đường (kể cả đường chưa mở), không xuống nước; chỗ đứng nằm trong nhà, không trùng; **chỗ nào cũng tới được từ cửa, đoạn nối không xuyên tường hay đồ đạc, chỉ đổi tầng trong cầu thang, tổng `len` khớp `walk`, số hiệu nút giữ nguyên sau mỗi đợt mọc**; đủ công trình công cộng; cùng hạt ra cùng bản đồ; dựng lại từ sổ ra đúng bản đồ; số hiệu cũ không đổi chủ.

## Số đo, 1.000 người, 120 hạt mỗi thời
| | Trung cổ | Hiện đại | Tương lai |
|---|---|---|---|
| Nhà | 293 tới 391 | 166 tới 195 | 159 tới 199 |
| Căn hộ, mỗi hộ một căn | 456 tới 574 | 475 tới 541 | 456 tới 541 |
| Chỗ ngủ | 1.576 tới 2.072 | 1.968 tới 2.318 | 1.883 tới 2.309 |
| Chỗ làm một ca | 295 tới 562 | 618 tới 1.779 | 812 tới 1.775 |
| Đi bộ tới chỗ làm gần nhất, giữa | 18 tới 21 m | 34 m | 33 tới 39 m |
| Đi bộ tới chỗ làm bất kỳ, giữa | 167 tới 177 m | 184 tới 192 m | 230 tới 249 m |

Hai dòng cuối đo trên hai hạt mỗi thời.

## Lối đi trong nhà
Hình: `shots/r3/loi-di.jpg` (căn hộ, bệnh viện, trường), `shots/r3/loi-di-nha-cong.jpg` (cứu hoả, toà thị chính, nhà máy).

| Trường | Nghĩa |
|---|---|
| `Building.nav: { at: [x, y, z]; up; len }[]` | Cây lối đi. Nút 0 là ngưỡng cửa ra đường, `up` là nút cha (nút 0 ghi -1), nút cha luôn có số nhỏ hơn. `len` là số mét tới nút cha, bội của 1/16 |
| `at` | x, y như `Room`. z là số mét trên sàn tầng trệt: tầng f ở `f x FLOOR`; giữa hai tầng là đang trên thang |
| `Spot.nav` | Nút của chỗ đó. Nút đứng trên sàn; người ngồi, nằm thì cộng thêm `Spot.at[2]` |
| `Spot.walk` | Tổng `len` từ `nav` về nút 0. Bắt buộc, luôn trên 0 |

- **Đi từ cửa vào**: lần theo `up` từ `Spot.nav` về 0 rồi đảo ngược. Đi giữa hai chỗ trong nhà: lên tới nút chung của hai nhánh rồi xuống.
- **Cửa phòng** là nút nằm đúng trên vách chung của hai phòng. `render` khoét cửa ở đó, không cần danh sách riêng.
- **Cầu thang** là món trong `items`: `stairU` (hai vế, 1,6 x 3 m) và `stairSpiral` (xoắn, 1,4 x 1,4 m). Nó thuộc phòng ở tầng dưới; sàn tầng trên phải khoét lỗ đúng cỡ ấy. Mọi tầng thẳng nhau. `len` trên thang là chiều dài dốc.
- **Số hiệu nút**: nâng tầng chỉ thêm nút vào cuối. **Đổi việc** cũng chỉ thêm vào cuối, nhưng nút cũ nằm lại không chỗ nào dùng, và nút 0 dời theo cửa nếu cửa đổi chỗ.
- Nhà một tầng còn nâng được thì đã chừa sẵn chỗ thang, nên lúc nâng không phải dọn đồ. Riêng món `stair...` được thêm vào tầng cao nhất cũ.
- **`Building.posts`**: chỗ làm một ca theo quy hoạch, `grow` đọc số này. Số chỗ làm thật trong `spots` nhiều hơn ở nhà có tầng trên mới bày.

Số mét từ cửa, 10 bản mỗi thời, giữa / xa nhất:

| Loại | Trung cổ | Hiện đại | Tương lai |
|---|---|---|---|
| Nhà riêng | 7 / 22 | 6 / 23 | 7 / 23 |
| Căn hộ | không có | 27 / 60 | 32 / 94 |
| Tiệm | 12 / 21 | 16 / 32 | 15 / 33 |
| Văn phòng | không có | 30 / 75 | 35 / 115 |
| Trường | 6 / 9 | 30 / 53 | 20 / 42 |
| Bệnh viện | 13 / 15 | 45 / 63 | 43 / 60 |
| Nhà máy | 8 / 12 | 22 / 54 | 24 / 48 |
| Cứu hoả | 11 / 17 | 21 / 34 | 20 / 33 |

Chưa có thang máy: nhà tương lai chín, mười tầng vẫn tính leo bộ.

## Trong nhà
**Cả 17 loại công trình đã có mặt bằng, đồ đạc, chỗ đứng ở mọi tầng.** Số chỗ trung bình một toà, 10 bản đồ, trong ngoặc là bản trước:

| Loại | Trung cổ | Hiện đại | Tương lai |
|---|---|---|---|
| Toà thị chính | 47 (30) | 134 (81) | 459 (103) |
| Nơi thờ | 64 | 109 | 97 |
| Bệnh viện | 22 | 130 (71) | 130 (71) |
| Trường | 22 | 195 (191) | 130 (128) |
| Trị an | 24 (9) | 44 (18) | 67 (15) |
| Cứu hoả | 18 (4) | 72 (5) | 71 (5) |
| Xưởng lớn | 23 (19) | 120 (61) | 105 (51) |
| Bến xe | 5 (3) | 7 (4) | 48 (4) |
| Nhà trọ | 16 | 35 | 36 |
| Quán rượu | 23 (27) | 32 | 32 |
| Chợ có mái | không có | 43 | 38 |
| Văn phòng | không có | 60 | 71 |
| Quán ăn | 23 (26) | 34 | 21 (22) |
| Tiệm | 23 | 28 | 23 |
| Xưởng nhỏ | 11 | 23 (24) | 22 (23) |
| Nhà riêng, căn hộ | 20 | 15 và 96 | 16 và 123 |

**Chưa có**: chỗ đứng ngoài trời (quảng trường, công viên, nghĩa địa, sạp chợ) và mặt bằng cho nơi chốn mới của `world`: siêu thị, nhà ga, nhà băng, nhà trẻ, nhà chung, quán trà, tháp rau, buồng ghép mô, quầy ký ức.

## Khác gì bản trước
Cùng hạt: **đường, làn, vỉa hè, lô, nhà, cửa, căn hộ, số giường, sổ việc giống hệt**, so từng byte trên 360 bản lúc lập (120 hạt mỗi thời) và 60 ván đã mọc.

Buộc phải đổi, đều ở trong nhà:
- **Số hiệu `Room`, `Spot`, `Item` lệch** so với bản trước, vì có thêm phòng và chỗ. Số hiệu nhà, căn, cửa không lệch.
- Có thêm phòng `hall`: hành lang giữa hai căn, buồng thang, hành lang tầng trên của trường, bệnh viện, nhà công.
- Thang chiếm chỗ nên vài món dời dưới 1 m hoặc bỏ: quán rượu và quán ăn trung cổ mất 3 tới 4 chỗ mỗi quán, xưởng nhỏ mất chưa tới 1.
- Nhà trung cổ nông dưới 6 m: giường kê sát vách để chừa cửa, bàn ăn xê sang phải.
- Bếp nhà có thang xoắn: chậu rửa chuyển sang cạnh bếp lò, hoặc bếp lùi 1,4 m nhường buồng thang.
- Nhà thờ trung cổ gian hẹp: ghế băng thành ghế đẩu, vì ghế băng 4,2 m bịt lối giữa.

## Xưởng nhỏ hiện đại hết trùng dáng
Sáu dáng khối lấy từ hạt giống có sẵn của nhà, không đổi bản đồ: `shots/r3/xuong-nho.jpg`. Trên cùng ba bản đồ, số xưởng có bản giống hệt ở gần: **20/43 còn 0/43**. Con số 36/78 ở `ROUND2.md` đo trên sáu bản đồ, chưa đo lại đủ sáu. Các dáng này mới có ở bản Blender, nặng 1.156 tới 2.004 tam giác, chưa qua `house()`.

## Chỗ yếu
- Ngã tư nhọn thì hai vạch sang đường chồng lên nhau, thấy rõ ở `shots/r2/tron-thoi.jpg`.
- Xưởng nhỏ hai tầng có căn hộ trên lầu nhưng hình vẽ chưa có cửa sổ cho tầng ấy.
- Người đi theo đường ngắn nhất, không giữ bên phải: hai người ngược chiều ở cửa phòng thì `sim` hay `render` phải tự tách.
- Có chỗ phải nghiêng người lách giữa bàn ghế (khe 12 tới 40 cm), tính như đi thường.
- Đất phẳng, không đồi.
- Cùng hạt ra cùng bản đồ mới thử trên V8, chưa thử Safari, Firefox.
