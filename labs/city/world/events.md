# Danh mục sự kiện

File này do `events/gen.mjs` sinh ra từ `events/data.mjs`; sửa ở đó, đừng sửa ở đây. Mọi số đo lấy từ `node events/check.mjs` (khoảng 4 giây).

## Cách viết một loại sự kiện
Một loại không bao giờ gọi tên loại khác. Nó chỉ **đọc trạng thái** để biết có xảy ra được không, và **ghi trạng thái** khi xảy ra xong. "A gây ra B" là kết quả: A ghi đúng thứ B đang đọc.

```ts
{ id: 'dam-xe', can: [], de: ['say', 'met', 'muabao', 'tac', 'gian'],      // de: mỗi điều đúng thì xác suất nhân lên
  ghi: ['thuong', 'hientruong', 'tac', 'hu'], xoa: [],                      // hậu quả, có thể chỉ xảy ra một phần
  vai: ['người lái', 'người bị đụng', 'người thấy'], nhip: 4 }              // số lần trung bình cho 1.000 dân mỗi năm
```

- Hai kiểu nối. **Mạnh**: B cần đúng thứ A vừa ghi, không có thì B không thể xảy ra. **Nhẹ**: B vẫn tự xảy ra được, A chỉ làm nó dễ hơn. Màn "vì sao" hiện cả hai, nét liền và nét đứt.
- Dùng chung 55 trạng thái, gắn với người, cặp, nhà, nơi chốn hoặc cả thành phố. Danh sách ở `T` trong `data.mjs`.
- Nhịp tính với **1 năm = 4 ngày, mỗi mùa một ngày** (lý do ở `viewer.md`). Nhịp là đích để chỉnh, không phải xác suất. Tai nạn, cháy, án mạng cố ý dày hơn đời thật vì người xem cần có chuyện.
- Mọi nhịp, điều kiện và mức che dưới đây là phán đoán thiết kế, chưa chạy trong mô phỏng của nhóm `sim`.

## Kết quả đo
| Đo | Kết quả |
|---|---|
| Tổng số loại gốc | 115 (105 loại có ở Phố Đèn, 10 loại kỳ ảo của các thời khác) |
| Nối giữa các loại | 463 mạnh, 1792 nhẹ; trung bình một loại dẫn tới 21,5 loại |
| Nối sang nhóm khác | 86% số nối, tức chuyện tình hay dẫn sang tiền bạc, tội phạm, chứ không quẩn trong nhóm |
| Vòng lớn | 101/105 loại vừa tới được mọi loại khác vừa có đường quay lại. 4 loại nằm ngoài là thời tiết và đất rung: chỉ gây ra chứ không bị gây ra |
| Trạng thái mồ côi | Không có trạng thái nào ghi mà không ai đọc. Riêng ở Vòm, "nắng gắt" và "mưa bão" còn được đọc nhưng không ai ghi: vô hại, dọn khi làm thời đó |
| Dân số | Sinh 14,6, mất 12,7 mỗi 1.000 dân mỗi năm; tuổi thọ 75 cần 13,3 |

**Đồ thị này nói gì và không nói gì.** Nó chứng minh các loại nối được với nhau trên giấy. Nó không chứng minh chuyện hay, cũng không chứng minh chuyện sẽ xảy ra; việc đó phải đo trong bản thử của `sim`.

![Đồ thị gây ra](events/graph.png)

### Đầu mối: mở ra nhiều nhánh nhất
| Mở được nhiều loại nhất (nối mạnh) | Chạm tới nhiều loại nhất (cả hai kiểu) |
|---|---|
| Án mạng (13 mạnh, 16 nhẹ) | Mở tiệm (5 mạnh, 39 nhẹ) |
| Trộm vặt (11 mạnh, 15 nhẹ) | Đám cưới (6 mạnh, 35 nhẹ) |
| Trộm đột nhập (11 mạnh, 23 nhẹ) | Trộm đột nhập (11 mạnh, 23 nhẹ) |
| Cháy lan cả dãy (9 mạnh, 16 nhẹ) | Đưa đi cấp cứu (3 mạnh, 38 nhẹ) |
| Đất rung (9 mạnh, 10 nhẹ) | Án mạng (13 mạnh, 16 nhẹ) |
| Đòi nợ (8 mạnh, 12 nhẹ) | Chữa cháy (4 mạnh, 34 nhẹ) |
| Đánh nhau (8 mạnh, 13 nhẹ) | Tiệc gia đình (4 mạnh, 34 nhẹ) |
| Tống tiền (8 mạnh, 22 nhẹ) | Ly hôn (6 mạnh, 28 nhẹ) |

Cột trái phần lớn là chuyện xấu. Vì vậy mỗi chuyện xấu phải có đường về: làm lành, quyên góp, chung tay, nhận nuôi. Thiếu chúng thì thành phố chỉ trôi về một phía.

### Ngõ cụt
- Không loại nào là ngõ cụt hoàn toàn. 4 loại không **mở** được loại nào, chỉ làm loại khác dễ hơn: bầu người đứng đầu, cho bạn mượn tiền, quyên góp, biểu tình. Chấp nhận được, vì chúng là đoạn kết hoặc bước ngoặt chung.
- Số nối ít không có nghĩa là kém quan trọng: "Hai người lạ bắt chuyện" chỉ mở 2 loại nhưng là cửa duy nhất vào mọi chuyện tình.
- "Cả phố đổi màu đèn" hứng nhiều nguyên nhân nhất (48 mạnh). Đúng ý đồ: nó tóm nhiều chuyện nhỏ thành một dấu hiệu nhìn từ xa. Phải giới hạn nhịp, không thì nó nuốt hết các nguyên nhân khác.

### Mở và đóng
Trạng thái không tự nguôi mà không ai gỡ thì dồn lại tới khi thành phố hỏng. Số lần ghi và gỡ mỗi 1.000 dân mỗi năm, nếu lần nào cũng ghi trọn:

| Trạng thái | Ghi | Gỡ | Nhận xét |
|---|---|---|---|
| bị thương | 11,8 | 14,6 | cân |
| đang ốm | 126,5 | 126,0 | cân |
| có hiện trường | 8,3 | 8,3 | cân |
| đang cháy | 2,1 | 2,2 | cân |
| mất nhà | 4,0 | 10,7 | cân |
| thất nghiệp | 10,5 | 25,0 | cân |
| mắc nợ | 59,6 | 58,0 | cân |
| mang thai | 15,0 | 14,6 | cân |
| đã đính ước | 8,0 | 8,3 | cân |
| nghiện | 2,5 | 1,5 | Dồn chậm: thêm đường ra hoặc cho tự nhạt sau 5 năm |
| ngân quỹ cạn | 0,3 | 0,3 | cân |
| mồ côi | 3,7 | 0,7 | Chỉ tính người mất có con nhỏ thì thấp hơn nhiều; vẫn cần luật "về ở với họ hàng" |

### Nhịp xem
Ở x1, một phút trong thành phố dài một giây thật, nên một năm dài 96 phút.

| Cỡ | Mỗi năm, 1.000 dân | Ở x1, cách nhau | Ở x8, cách nhau |
|---|---|---|---|
| nhịp sống | 1888,0 | 3 giây | 0,4 giây |
| nhỏ | 517,5 | 11 giây | 1,4 giây |
| lớn | 73,8 | 1,3 phút | 9,8 giây |
| cả thành phố | 7,7 | 12,4 phút | 93 giây |

Ở x8 cứ 10 giây có một chuyện lớn, mà một cảnh cần ít nhất 12 giây để hiểu. Nghĩa là lúc nào cũng phải bỏ bớt: bộ chọn chuyện của `sim` là phần bắt buộc, không phải phần thêm.

## 25 loại cho đợt đầu
Cách chọn:
1. **Người chốt 18 loại**: hai ví dụ của người dùng (12 loại), hai mốc cuối đời, có việc và mất việc, đám cháy và chữa cháy.
2. **Máy chọn 7 loại còn lại** để tổng điểm nối cao nhất, với điều kiện: đủ 12 nhóm, ít nhất 12 loại nhìn thấy được từ mức thành phố, nhịp từ 0,5 lần mỗi năm trở lên, và **trạng thái nào đã mở thì trong bộ phải có loại đóng lại** (có cháy thì có chữa, có người mất thì có đám tang).
3. **Người đổi một loại** máy chọn: "Buôn lậu" thành "Đánh nhau", điểm không đổi.

| Đo | Bộ này | 200 bộ ngẫu nhiên cùng điều kiện |
|---|---|---|
| Điểm nối | 144 | giữa 133, cao nhất 144 |
| Kiểu chuỗi dài 5 bước, không lặp loại | 39.075 | giữa 25.898 |
| Nhìn thấy từ mức thành phố | 19/25 | |
| Ngõ cụt | 0 | |

Đọc thẳng: 18 loại đã chốt chiếm gần hết chỗ nên bộ này chỉ hơn mức giữa khoảng 8% về điểm nối. Để máy tự do hơn thì điểm lên 153, nhưng phần nó chọn là: cứu được trong gang tấc, nhận việc mới, cháy nhà, chữa cháy, quyên góp, trả hết nợ, cả phố đổi màu đèn, tiệc gia đình, ra làm chứng, chung tay dựng lại, mở tiệm. Bộ đó thiếu đánh nhau, bị đuổi việc. Tôi chọn bộ kể được chuyện.

| # | Loại | Nhóm | Vì sao có mặt |
|---|---|---|---|
| 1 | Uống quá chén | Hằng ngày | Mồi của tai nạn, đánh nhau, cháy và cả lời tỏ tình |
| 2 | Đâm xe | Tai nạn | Ví dụ 1 của người dùng; kéo ba đội khác nhau tới một chỗ |
| 3 | Đưa đi cấp cứu | Sức khoẻ | Ví dụ 1; nguồn lực có hạn, tới trễ thì kết quả khác. Kết quả "cứu không kịp" nằm trong loại này ở đợt đầu |
| 4 | Dọn hiện trường | Tai nạn | Ví dụ 1; khép hiện trường và sinh ra nhân chứng |
| 5 | Hai người lạ bắt chuyện | Hằng ngày | Ví dụ 2; cửa duy nhất mở ra mọi chuyện tình |
| 6 | Phải lòng | Tình cảm | Ví dụ 2 |
| 7 | Tỏ tình, được nhận lời | Tình cảm | Ví dụ 2 |
| 8 | Cầu hôn | Tình cảm | Ví dụ 2; dễ nhìn từ mức phố |
| 9 | Đám cưới | Tình cảm | Ví dụ 2; gom người lạ lại một chỗ nên sinh chuyện mới |
| 10 | Có thai | Gia đình | Ví dụ 2 |
| 11 | Sinh con | Gia đình | Ví dụ 2; giữ dân số |
| 12 | Một bước lớn của con | Gia đình | Ví dụ 2: "nuôi nấng"; đây là lý do quay lại xem một đứa trẻ lớn lên |
| 13 | Qua đời ở tuổi già | Sức khoẻ | Khép vòng đời, nhường nhà và việc |
| 14 | Đám tang | Sức khoẻ | Khép cái chết; độ dài đoàn người nói lên một đời |
| 15 | Bị đuổi việc | Công việc | Mồi của uống rượu, giận dữ, mở tiệm |
| 16 | Nhận việc mới | Công việc | Gỡ thất nghiệp; đưa người vào nơi mới để gặp người mới |
| 17 | Cháy nhà | Tai nạn | Thấy được từ mọi mức zoom, có đồng hồ đếm ngược thật |
| 18 | Chữa cháy | Tai nạn | Khép đám cháy; cho thấy cứu hộ có hạn |
| 19 | Quyên góp | Chính trị | Gỡ nợ và mất nhà; việc tốt nhìn thấy được |
| 20 | Đánh nhau | Tội phạm | Nối giận dữ và rượu với cấp cứu; thay "Buôn lậu" máy chọn, điểm nối không đổi |
| 21 | Cả phố đổi màu đèn | Kỳ ảo | Chuyện kỳ ảo của Phố Đèn; tóm tâm trạng cả phố thành một màu để đọc từ trên cao |
| 22 | Tiệc gia đình | Lễ hội | Trộn bạn bè, sinh ra rượu và niềm vui |
| 23 | Ra làm chứng | Tội phạm | Khép bí mật mà hiện trường sinh ra |
| 24 | Chung tay dựng lại | Thiên tai | Khép hư hại và mất nhà, tạo tình thân mới |
| 25 | Mở tiệm | Tiền bạc | Mở việc làm, đổi mặt phố lâu dài |

Chưa có trong đợt đầu mà sẽ thấy thiếu: làm lành (giận chỉ tự nguôi), đổ bệnh (người chỉ mệt), án mạng và phiên xử (cần trọn bộ điều tra mới đáng làm). Đề xuất thêm theo đúng thứ tự này.

## Chuyện buồn và bạo lực: hiện tới đâu
Hub cho nhóm bạn và gia đình, nên lấy mốc PEGI 7: bạo lực chỉ ngụ ý, không chi tiết, không như thật ([nguồn](https://pegi.info/what-do-the-labels-mean)). Đây là mục tiêu tự đặt, chưa ai xếp hạng.

| Mức | Loại nào | Máy quay | Chữ |
|---|---|---|---|
| 0 | Phần lớn | Tự do | Bình thường |
| 1 | Buồn hoặc căng: chia tay, vỡ nợ, đám tang | Giữ khoảng cách, không áp sát mặt | Nói thẳng, không đùa |
| 2 | Đâm xe, cháy, đánh nhau, cứu không kịp | Không có máu, không có vết thương; người bị nạn nằm yên, có người che và có cáng. Máy quay tự động nhìn người tới giúp | "bị thương nặng", "đã qua đời" |
| 3 | Án mạng | **Không diễn lúc xảy ra**, kể cả khi người xem zoom vào: nhà kéo rèm. Chỉ thấy sau đó: tấm phủ, dây chắn, đèn. Máy quay tự động không tự tìm tới | Một câu, không tả cách thức |

- Không có trong danh mục, và đề nghị không thêm: tự tử, bạo hành trẻ em, xâm hại, tra tấn, chất cấm.
- Trẻ dưới 16 không là nạn nhân án mạng và không chết trong đợt đầu.
- Có công tắc "Bớt chuyện buồn": mức 2 và 3 chỉ còn trong bản tin bằng chữ, không có dấu trên bản đồ. Công tắc chỉ đổi cách hiện, **không đổi mô phỏng**, nên hai người khác cài đặt vẫn chung một lịch sử.
- Giọng kể không bao giờ đùa trên cái chết. Đùa về chuyện nhỏ thì được.

## Luật từng thời đổi đồ thị ra sao
Mỗi thời dùng chung danh mục nhưng sửa điều kiện và hậu quả của một số loại (`ERAS` trong `data.mjs`), cộng thêm loại kỳ ảo riêng. Đo phần nối nhân quả khác nhau giữa hai thời (0% nghĩa là chỉ thay áo):

| | Phố Đèn | Thành Luỹ | Kẻ Chợ | Khói | Vòm |
|---|---|---|---|---|---|
| **Phố Đèn** |  | 22% | 22% | 14% | 22% |
| **Thành Luỹ** | 22% |  | 27% | 23% | 31% |
| **Kẻ Chợ** | 22% | 27% |  | 24% | 31% |
| **Khói** | 14% | 23% | 24% |  | 24% |
| **Vòm** | 22% | 31% | 31% | 24% |  |

Khói giống Phố Đèn nhất (14% khác) dù đã sửa 20 loại, nên xếp cuối danh sách làm. Vòm khác cả bốn thời kia nhiều nhất.

## Toàn bộ danh mục
Cột "Mở ra" là các loại **chỉ có thể xảy ra** nhờ thứ loại này để lại, tính tự động ở Phố Đèn (loại kỳ ảo tính ở thời của nó). Dấu ● là loại có trong đợt đầu. Số trong ngoặc là lần mỗi năm cho 1.000 dân.

### Hằng ngày
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| ● **Hai người lạ bắt chuyện** (nhịp sống, 400) | dễ hơn khi đang có lễ, đông nghẹt, phấn chấn, mang ơn | mới quen | Phải lòng; Thành bạn thân | hai người ở cùng chỗ | Hai người đứng lại, quay mặt vào nhau | Không hiện | 0 |
| ● **Uống quá chén** (nhịp sống, 250) | dễ hơn khi đau buồn, phấn chấn, đang có lễ, nghiện, thất nghiệp | đang say | Đưa đi cấp cứu | khách, chủ quán, bạn nhậu | Bước xiêu vẹo khi rời quán | Quán sáng đèn khuya | 1 |
| **Cãi vặt** (nhịp sống, 300) | dễ hơn khi kiệt sức, đang say, mắc nợ, đường tắc, nắng gắt | đang giận ai | Đánh nhau; Một đoạn phim lan khắp phố; Bỏ nhà đi; Làm lành | hai người quen | Vung tay, người quanh ngoái nhìn | Không hiện | 0 |
| **Làm thêm tới khuya** (nhịp sống, 300) | dễ hơn khi mắc nợ, thiếu người làm, có con nhỏ | kiệt sức, dư dả | Gục vì kiệt sức | người làm, chủ | Một mình dưới đèn trong xưởng | Vài cửa sổ còn sáng | 0 |
| **Tâm sự** (nhịp sống, 250) | cần thân nhau; dễ hơn khi đau buồn, đang say, biết một bí mật | biết một bí mật, thân nhau; gỡ: đau buồn | Bê bối vỡ lở; Bắt người; Tống tiền; Tin đồn lan và 3 loại nữa | hai bạn thân | Ngồi chung ghế, một người kể | Không hiện | 0 |
| **Trẻ đi lạc** (nhỏ, 4) | cần có con nhỏ; dễ hơn khi đang có lễ, đông nghẹt, kiệt sức | sợ hãi, mới quen, mang ơn | Cả phố đổi màu đèn; Bắt nhầm; Phải lòng; Tin đồn lan và 1 loại nữa | trẻ, cha mẹ, người dắt về | Đứa trẻ đứng một mình, cha mẹ chạy quanh | Dấu hỏi nhỏ trên phố | 1 |
| **Nhặt được đồ rơi** (nhỏ, 30) | dễ hơn khi đang say, đông nghẹt, kiệt sức | mang ơn, mới quen, biết một bí mật | Bê bối vỡ lở; Bắt người; Tống tiền; Phải lòng và 3 loại nữa | người mất, người nhặt | Cúi nhặt, chạy theo hoặc nhét túi | Không hiện | 0 |
| **Quán bỗng đông nghẹt** (nhỏ, 40) | dễ hơn khi đang có lễ, vừa mở, có tiếng tốt, tin đồn lan | đông nghẹt, thiếu người làm | Nhận việc mới | chủ, khách | Hàng người ra tới cửa | Chấm người dồn về một chỗ | 0 |
| **Mưa lớn** (nhịp sống, 20) | lúc nào cũng có thể | mưa bão, đường tắc | Ngập | cả thành phố | Dù mở, người chạy vào hiên | Mây và màn mưa qua từng khu | 0 |

### Tình cảm
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| **Thành bạn thân** (nhịp sống, 60) | cần mới quen; dễ hơn khi mang ơn, đoàn kết, đau buồn | thân nhau | Cho bạn mượn tiền; Tâm sự; Tiệc gia đình | hai người | Đi cạnh nhau, hay hẹn cùng chỗ | Không hiện | 0 |
| ● **Phải lòng** (nhỏ, 30) | cần mới quen; dễ hơn khi phấn chấn, thân nhau, mang ơn, đang có lễ | đem lòng yêu | Tỏ tình, được nhận lời; Bị từ chối; Có người thứ ba | người yêu, người được yêu | Đi vòng để ngang qua nhà người kia | Không hiện | 0 |
| ● **Tỏ tình, được nhận lời** (nhỏ, 20) | cần đem lòng yêu; dễ hơn khi đang say, đang có lễ, phấn chấn, mang ơn | là một đôi, phấn chấn | Cả phố đổi màu đèn; Có thai; Nổi ghen; Chia tay và 1 loại nữa | hai người | Dừng lại, trao món nhỏ, nắm tay | Tim nhỏ nếu đang theo dõi | 0 |
| **Bị từ chối** (nhỏ, 9) | cần đem lòng yêu; dễ hơn khi thất nghiệp, mang tiếng xấu, là một đôi | đau buồn; gỡ: đem lòng yêu | Cả phố đổi màu đèn | người tỏ, người từ chối | Một người đi, một người đứng lại lâu | Không hiện | 1 |
| **Nổi ghen** (nhỏ, 12) | cần là một đôi; dễ hơn khi đang say, biết một bí mật, xa cách, tin đồn lan | ghen, đang giận ai | Đánh nhau; Một đoạn phim lan khắp phố; Bỏ nhà đi; Làm lành | đôi, người thứ ba | Đứng nhìn từ xa rồi bỏ đi | Không hiện | 1 |
| **Có người thứ ba** (nhỏ, 3) | cần là vợ chồng và đem lòng yêu; dễ hơn khi xa cách, kiệt sức, rạn nứt | biết một bí mật, rạn nứt | Bê bối vỡ lở; Bắt người; Ly hôn; Tống tiền và 2 loại nữa | vợ chồng, người thứ ba | Gặp ở quán xa nhà, đi về hai ngả | Không hiện | 1 |
| ● **Cầu hôn** (nhỏ, 8) | cần là một đôi; dễ hơn khi dư dả, phấn chấn, có tiếng tốt, mang thai | đã đính ước, phấn chấn | Đám cưới; Cả phố đổi màu đèn; Huỷ hôn | đôi | Quỳ một gối, người quanh vỗ tay | Tim nhỏ trên quảng trường | 0 |
| ● **Đám cưới** (lớn, 7,5) | cần đã đính ước; dễ hơn khi dư dả, đoàn kết | là vợ chồng, phấn chấn, đông nghẹt, mắc nợ; gỡ: đã đính ước | Cả phố đổi màu đèn; Ly hôn; Vỡ nợ, mất nhà; Trả hết nợ và 2 loại nữa | đôi, hai họ, khách | Rước qua phố, bàn tiệc dài | Cờ hoa và đèn chụm ở một phố | 0 |
| **Huỷ hôn** (lớn, 0,8) | cần đã đính ước; dễ hơn khi ghen, mắc nợ, biết một bí mật, mang tiếng xấu | đau buồn, đang giận ai, tin đồn lan, thù nhau; gỡ: đã đính ước, là một đôi | Án mạng; Đánh nhau; Cả phố đổi màu đèn; Một đoạn phim lan khắp phố và 3 loại nữa | đôi, hai họ | Lễ đường vắng, một người ngồi lại | Bản tin nhắc tên hai họ | 1 |
| **Chia tay** (nhỏ, 9) | cần là một đôi; dễ hơn khi ghen, xa cách, đang giận ai | đau buồn, xa cách; gỡ: là một đôi, đem lòng yêu | Cả phố đổi màu đèn; Đoàn tụ; Mãn hạn trở về | đôi | Trả đồ trước cửa | Không hiện | 1 |
| **Ly hôn** (lớn, 2) | cần là vợ chồng và rạn nứt; dễ hơn khi ghen, mắc nợ, nghiện, đang giận ai | đau buồn, xa cách, mắc nợ; gỡ: là vợ chồng | Cả phố đổi màu đèn; Vỡ nợ, mất nhà; Trả hết nợ; Đòi nợ và 2 loại nữa | vợ chồng, con | Xe chở đồ trước nhà, con đứng giữa | Một hộ tách thành hai chấm | 1 |
| **Làm lành** (nhỏ, 40) | cần đang giận ai; dễ hơn khi thân nhau, đau buồn, đang ốm, mang ơn | thân nhau, phấn chấn; gỡ: đang giận ai, thù nhau, rạn nứt | Cả phố đổi màu đèn; Cho bạn mượn tiền; Tâm sự; Tiệc gia đình | hai người giận nhau | Gõ cửa, mang theo món gì đó | Không hiện | 0 |

### Gia đình
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| ● **Có thai** (nhỏ, 15) | cần là một đôi; dễ hơn khi là vợ chồng, dư dả, phấn chấn | mang thai, phấn chấn | Cả phố đổi màu đèn; Cứu được trong gang tấc; Sinh giữa đường; Sinh con | hai người | Bụng lớn dần qua ba mùa | Không hiện | 0 |
| ● **Sinh con** (nhỏ, 14) | cần mang thai; dễ hơn khi cứu hộ đang bận, đang ốm | có con nhỏ, kiệt sức, phấn chấn; gỡ: mang thai | Cả phố đổi màu đèn; Một bước lớn của con; Con lớn ra ở riêng; Trẻ trốn học và 2 loại nữa | mẹ, người bên cạnh, người đỡ | Đèn phòng sinh, người thân chờ ngoài | Một ô cửa sáng cả đêm | 0 |
| **Sinh giữa đường** (lớn, 0,6) | cần mang thai; dễ hơn khi đường tắc, cứu hộ đang bận, mưa bão, mất nguồn sáng | mang ơn, có con nhỏ, mới quen; gỡ: mang thai | Phải lòng; Một bước lớn của con; Con lớn ra ở riêng; Trẻ trốn học và 2 loại nữa | mẹ, người lạ giúp | Xe dừng, người qua đường quây lại che | Dấu gấp, xe quanh đứng lại | 1 |
| ● **Một bước lớn của con** (nhỏ, 30) | cần có con nhỏ; dễ hơn khi thân nhau, dư dả | phấn chấn, thân nhau, kiệt sức | Cả phố đổi màu đèn; Cho bạn mượn tiền; Gục vì kiệt sức; Tâm sự và 1 loại nữa | con, cha mẹ, thầy cô | Tập đi, ngày đầu tới trường, buổi tốt nghiệp | Không hiện | 0 |
| **Con lớn ra ở riêng** (nhỏ, 12) | cần có con nhỏ; dễ hơn khi phấn chấn, đang giận ai, dư dả | xa cách, mới quen, thiếu người làm; gỡ: có con nhỏ | Phải lòng; Nhận việc mới; Đoàn tụ; Mãn hạn trở về và 1 loại nữa | con, cha mẹ | Va li trước cửa, nhà bớt một đèn | Một chấm chuyển sang khu khác | 0 |
| **Trẻ trốn học** (nhỏ, 8) | cần có con nhỏ; dễ hơn khi mắc nợ, xa cách, đau buồn, mất nhà | mới quen, đang giận ai | Đánh nhau; Một đoạn phim lan khắp phố; Bỏ nhà đi; Làm lành và 2 loại nữa | trẻ, bạn mới, cha mẹ | Trèo tường sau trường | Không hiện | 0 |
| **Bỏ nhà đi** (lớn, 1,5) | cần đang giận ai; dễ hơn khi rạn nứt, có con nhỏ, mắc nợ | xa cách, mất nhà, sợ hãi | Cả phố đổi màu đèn; Quyên góp; Bắt nhầm; Tin đồn lan và 2 loại nữa | người đi, người ở lại | Ngủ trên ghế công viên, có người dán giấy tìm | Bản tin tìm người | 1 |
| **Nhận nuôi** (lớn, 0,7) | cần mồ côi; dễ hơn khi dư dả, thân nhau, đoàn kết | có con nhỏ, mang ơn, phấn chấn; gỡ: mồ côi, đau buồn | Cả phố đổi màu đèn; Một bước lớn của con; Con lớn ra ở riêng; Trẻ trốn học và 1 loại nữa | trẻ, nhà nhận nuôi | Đứa trẻ nắm tay người mới qua ngưỡng cửa | Bản tin vui | 0 |
| **Chăm người già** (nhịp sống, 25) | cần có người già yếu; dễ hơn khi có con nhỏ, đoàn kết | kiệt sức, thân nhau | Cho bạn mượn tiền; Gục vì kiệt sức; Tâm sự; Tiệc gia đình | người già, người chăm | Dắt đi dạo chậm | Không hiện | 0 |
| **Tranh thừa kế** (lớn, 1,2) | cần vừa có người mất; dễ hơn khi dư dả, mắc nợ, đang giận ai, xa cách | thù nhau, đang giận ai, dư dả | Án mạng; Đánh nhau; Một đoạn phim lan khắp phố; Bỏ nhà đi và 2 loại nữa | anh chị em, người phân xử | Cãi nhau trước nhà người mất | Bản tin nhắc tên họ | 1 |
| **Đoàn tụ** (nhỏ, 3) | cần xa cách; dễ hơn khi đang ốm, đang có lễ, vừa có người mất, mất nhà | thân nhau, phấn chấn; gỡ: xa cách, đang giận ai | Cả phố đổi màu đèn; Cho bạn mượn tiền; Tâm sự; Tiệc gia đình | người thân lâu ngày | Chạy tới ôm ở bến | Không hiện | 0 |
| **Truyền nghề** (nhỏ, 6) | cần tay nghề cao; dễ hơn khi có người già yếu, có con nhỏ, thân nhau | tay nghề cao, thân nhau | Nghĩ ra thứ mới; Cho bạn mượn tiền; Tâm sự; Tiệc gia đình | thợ già, người học | Hai người cùng một bàn thợ | Không hiện | 0 |

### Tiền bạc
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| **Vay nợ** (nhỏ, 20) | dễ hơn khi thất nghiệp, đang ốm, mất nhà, vừa mở, nghiện, mang thai | mắc nợ, mang ơn | Vỡ nợ, mất nhà; Trả hết nợ; Đòi nợ | người vay, người cho vay | Bắt tay, đưa túi tiền | Không hiện | 0 |
| **Trả hết nợ** (nhỏ, 45) | cần mắc nợ; dễ hơn khi dư dả, thân nhau, phấn chấn | phấn chấn, có tiếng tốt; gỡ: mắc nợ | Cả phố đổi màu đèn; Một đoạn phim lan khắp phố; Dựng bia tưởng nhớ | người trả, chủ nợ | Đặt túi tiền xuống, bắt tay, thở ra | Không hiện | 0 |
| **Đòi nợ** (nhỏ, 10) | cần mắc nợ; dễ hơn khi đang giận ai, đang say, khan hàng | đang giận ai, rạn nứt, sợ hãi | Đánh nhau; Cả phố đổi màu đèn; Ly hôn; Một đoạn phim lan khắp phố và 4 loại nữa | chủ nợ, con nợ | Đập cửa, hàng xóm hé nhìn | Không hiện | 1 |
| **Vỡ nợ, mất nhà** (lớn, 2) | cần mắc nợ; dễ hơn khi thất nghiệp, nghiện, khan hàng, đang ốm | mất nhà, đau buồn, mang tiếng xấu; gỡ: mắc nợ | Cả phố đổi màu đèn; Một đoạn phim lan khắp phố; Quyên góp | hộ, chủ nợ | Đồ đạc xếp trên vỉa hè | Một nhà tắt đèn hẳn | 1 |
| **Phất lên** (lớn, 1,5) | dễ hơn khi vừa mở, đông nghẹt, tay nghề cao | dư dả, phấn chấn, tin đồn lan; gỡ: mắc nợ | Cả phố đổi màu đèn | một người, họ hàng xa | Khao cả quán | Bản tin, nhà được sửa to ra | 0 |
| ● **Mở tiệm** (nhỏ, 3) | dễ hơn khi dư dả, tay nghề cao, thất nghiệp, có tiếng tốt | vừa mở, mắc nợ, thiếu người làm, phấn chấn | Cả phố đổi màu đèn; Vỡ nợ, mất nhà; Trả hết nợ; Nhận việc mới và 1 loại nữa | chủ mới, khách đầu | Treo biển, bày hàng | Một ô nhà đổi màu mái hiên | 0 |
| **Đóng cửa tiệm** (lớn, 2,5) | cần vắng khách; dễ hơn khi mắc nợ, khan hàng, sợ hãi, hư hại, mang tiếng xấu | thất nghiệp, mắc nợ, đau buồn; gỡ: vắng khách | Cả phố đổi màu đèn; Vỡ nợ, mất nhà; Trả hết nợ; Đòi nợ | chủ, người làm | Hạ biển, người làm ôm thùng về | Một ô nhà tối lại | 1 |
| **Giá tăng vọt** (cả thành phố, 1) | cần khan hàng; dễ hơn khi mưa bão, nắng gắt, đang có lễ, luật siết chặt | bất mãn, mắc nợ, vắng khách | Biểu tình; Đình công; Đóng cửa tiệm; Vỡ nợ, mất nhà và 2 loại nữa | người bán, người mua | Đổi bảng giá, khách bỏ đi | Chợ thưa chấm, phố bớt đèn | 0 |
| **Cờ bạc cháy túi** (nhỏ, 6) | dễ hơn khi nghiện, đang say, thất nghiệp, đang có lễ | mắc nợ, đang giận ai; gỡ: dư dả | Đánh nhau; Vỡ nợ, mất nhà; Một đoạn phim lan khắp phố; Bỏ nhà đi và 3 loại nữa | người chơi, chủ sòng | Lật bàn, ra về tay không | Không hiện | 1 |
| **Cho bạn mượn tiền** (nhỏ, 8) | cần thân nhau; dễ hơn khi dư dả, mắc nợ, mất nhà | mang ơn; gỡ: mắc nợ, mất nhà | chỉ làm loại khác dễ xảy ra hơn | người giúp, người được giúp | Dúi túi tiền, người kia cúi đầu | Không hiện | 0 |

### Công việc
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| ● **Nhận việc mới** (nhỏ, 25) | cần thiếu người làm; dễ hơn khi thất nghiệp, mang ơn, tay nghề cao | mới quen, phấn chấn, dư dả; gỡ: thất nghiệp, thiếu người làm | Cả phố đổi màu đèn; Phải lòng; Thành bạn thân | người mới, chủ, đồng nghiệp | Mặc áo nghề mới, được dẫn đi một vòng | Đường đi làm hằng ngày đổi hướng | 0 |
| ● **Bị đuổi việc** (nhỏ, 6) | dễ hơn khi đang say, kiệt sức, vắng khách, mang tiếng xấu, đang giận ai | thất nghiệp, đang giận ai, đau buồn | Đánh nhau; Cả phố đổi màu đèn; Một đoạn phim lan khắp phố; Bỏ nhà đi và 1 loại nữa | người làm, chủ | Ôm thùng đồ ra cửa | Không hiện | 1 |
| **Thăng chức** (nhỏ, 8) | dễ hơn khi tay nghề cao, có tiếng tốt, thiếu người làm | dư dả, phấn chấn, đang giận ai | Đánh nhau; Cả phố đổi màu đèn; Một đoạn phim lan khắp phố; Bỏ nhà đi và 1 loại nữa | người được chọn, người hụt | Vỗ vai, một người quay đi | Không hiện | 0 |
| **Tai nạn lao động** (lớn, 2) | dễ hơn khi kiệt sức, đang say, thiếu người làm, hư hại, nắng gắt | bị thương, bất mãn, có hiện trường | Biểu tình; Đình công; Đưa đi cấp cứu; Cứu được trong gang tấc và 2 loại nữa | thợ, đồng nghiệp, cứu thương | Máy dừng, mọi người chạy lại | Nhà máy ngừng khói, xe ưu tiên chạy | 2 |
| **Đình công** (cả thành phố, 0,4) | cần bất mãn; dễ hơn khi kiệt sức, bị thương, chia phe, mắc nợ, nắng gắt | chia phe, khan hàng, vắng khách, đoàn kết | Giá tăng vọt; Đóng cửa tiệm | thợ, chủ, người đứng giữa | Đứng thành hàng trước cổng, có người mang cơm | Khu nhà máy tắt, chấm người đứng yên | 0 |
| **Thành thợ giỏi** (nhỏ, 10) | dễ hơn khi thân nhau, kiệt sức | tay nghề cao, có tiếng tốt | Một đoạn phim lan khắp phố; Nghĩ ra thứ mới; Dựng bia tưởng nhớ; Truyền nghề | thợ, thầy | Khách xếp hàng xem làm | Không hiện | 0 |
| **Nghĩ ra thứ mới** (lớn, 0,7) | cần tay nghề cao; dễ hơn khi dư dả, thân nhau, khan hàng | có tiếng tốt, vừa mở, phấn chấn; gỡ: khan hàng | Cả phố đổi màu đèn; Một đoạn phim lan khắp phố; Dựng bia tưởng nhớ | thợ giỏi, người góp tiền | Đám đông quanh một món lạ | Món mới dần có ở nhiều nhà | 0 |
| **Bán hàng hỏng, khách ốm** (lớn, 1,2) | dễ hơn khi khan hàng, mắc nợ, nắng gắt | đang ốm, mang tiếng xấu, tin đồn lan, vắng khách | Bệnh lây thành ổ; Đưa đi cấp cứu; Qua đời vì bệnh; Đóng cửa tiệm và 2 loại nữa | chủ quán, khách | Khách ôm bụng, quán vắng dần | Vài nhà cùng tối đèn sớm | 1 |
| **Thiếu người làm** (nhỏ, 15) | dễ hơn khi có dịch, vừa mở, đông nghẹt, vừa có người mất, đang ốm | thiếu người làm, kiệt sức, vắng khách | Đóng cửa tiệm; Nhận việc mới; Gục vì kiệt sức | chủ, người còn lại | Biển tuyển người, một người chạy hai việc | Xe rác, xe hàng tới trễ | 0 |

### Tội phạm
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| **Trộm vặt** (nhỏ, 10) | dễ hơn khi mắc nợ, thất nghiệp, đang có lễ, đông nghẹt, khan hàng, mất nguồn sáng | sợ hãi, đang giận ai, biết một bí mật | Bê bối vỡ lở; Đánh nhau; Bắt người; Cả phố đổi màu đèn và 7 loại nữa | kẻ lấy, người mất, người thấy | Va nhẹ rồi rẽ nhanh vào ngõ | Không hiện | 1 |
| **Trộm đột nhập** (lớn, 2) | dễ hơn khi mắc nợ, nghiện, mất nguồn sáng, dư dả, có án | sợ hãi, mắc nợ, biết một bí mật, có hiện trường | Bê bối vỡ lở; Bắt người; Cả phố đổi màu đèn; Vỡ nợ, mất nhà và 7 loại nữa | kẻ trộm, chủ nhà, hàng xóm | Cửa sổ mở toang, đồ bày bừa | Đèn tuần tra tới một nhà | 1 |
| ● **Đánh nhau** (lớn, 5) | cần đang giận ai; dễ hơn khi đang say, thù nhau, chia phe, ghen | bị thương, thù nhau, hư hại, mang tiếng xấu | Án mạng; Đưa đi cấp cứu; Cứu được trong gang tấc; Một đoạn phim lan khắp phố và 4 loại nữa | hai người, người can | Xô đẩy, người can kéo ra; không vẽ máu | Đám chấm tụ lại quanh quán | 2 |
| **Tống tiền** (lớn, 0,8) | cần biết một bí mật; dễ hơn khi mắc nợ, thù nhau, nghiện | sợ hãi, mắc nợ, thù nhau | Án mạng; Cả phố đổi màu đèn; Vỡ nợ, mất nhà; Bắt nhầm và 4 loại nữa | kẻ biết, người bị ép | Đưa phong bì ở góc khuất | Không hiện | 1 |
| **Án mạng** (cả thành phố, 0,12) | cần thù nhau; dễ hơn khi đang say, ghen, mắc nợ, đang giận ai | vừa có người mất, sợ hãi, có hiện trường, đau buồn, tin đồn lan, mồ côi, biết một bí mật | Bê bối vỡ lở; Bắt người; Cả phố đổi màu đèn; Quyên góp và 9 loại nữa | thủ phạm, nạn nhân, người điều tra, nhân chứng | Không diễn lúc xảy ra: chỉ thấy tấm phủ, dây chắn, đèn, người đứng quanh | Đèn tuần tra, phố quanh đó vắng vài đêm | 3 |
| **Phóng hoả** (lớn, 0,15) | cần thù nhau; dễ hơn khi đang say, mắc nợ, chia phe, đang giận ai | đang cháy, sợ hãi | Cháy lan cả dãy; Cả phố đổi màu đèn; Quyên góp; Bắt nhầm và 2 loại nữa | kẻ đốt, chủ nhà | Bóng người chạy khỏi nhà vừa bén lửa | Cột khói và quầng sáng | 2 |
| **Bắt người** (lớn, 3,5) | cần biết một bí mật; dễ hơn khi luật siết chặt, sợ hãi, có án | có án, mang tiếng xấu, xa cách; gỡ: sợ hãi | Phiên xử; Một đoạn phim lan khắp phố; Đoàn tụ; Mãn hạn trở về | người bị bắt, đội tuần | Dẫn đi, cả phố đứng nhìn | Đèn tuần tra về đồn | 1 |
| **Bắt nhầm** (lớn, 0,3) | cần sợ hãi; dễ hơn khi luật siết chặt, có án, tin đồn lan, mang tiếng xấu | đang giận ai, bất mãn, mang tiếng xấu, xa cách | Biểu tình; Đình công; Đánh nhau; Một đoạn phim lan khắp phố và 4 loại nữa | người oan, đội tuần, gia đình | Người nhà chạy theo | Đám chấm trước đồn | 1 |
| **Phiên xử** (lớn, 2,5) | cần có án; dễ hơn khi biết một bí mật, mang ơn, dư dả | xa cách, đang giận ai, tin đồn lan, chia phe | Đánh nhau; Một đoạn phim lan khắp phố; Bỏ nhà đi; Làm lành và 2 loại nữa | bị cáo, người xử, nhân chứng | Phòng xử đầy, người thân ngồi hai bên | Chấm người dồn về toà | 1 |
| **Mãn hạn trở về** (nhỏ, 2) | cần có án và xa cách | thất nghiệp, đau buồn; gỡ: xa cách | Cả phố đổi màu đèn | người về, người đón hoặc không ai đón | Đứng trước cửa nhà cũ, chưa gõ | Không hiện | 1 |
| ● **Ra làm chứng** (nhỏ, 2,5) | cần biết một bí mật; dễ hơn khi mang ơn, sợ hãi, có tiếng tốt | có tiếng tốt, thù nhau; gỡ: biết một bí mật | Án mạng; Một đoạn phim lan khắp phố; Dựng bia tưởng nhớ; Phóng hoả | nhân chứng, bên bị tố | Một mình bước vào đồn | Không hiện | 0 |
| **Buôn lậu** (nhỏ, 1,5) | dễ hơn khi khan hàng, luật siết chặt, mắc nợ, mất nguồn sáng | dư dả, biết một bí mật; gỡ: khan hàng | Bê bối vỡ lở; Bắt người; Tống tiền; Tin đồn lan và 1 loại nữa | người chở, người mua | Xe không đèn ghé cửa sau | Một xe chạy đường vòng lúc khuya | 1 |

### Sức khoẻ
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| **Đổ bệnh** (nhịp sống, 120) | dễ hơn khi kiệt sức, mưa bão, nắng gắt, có người già yếu, có dịch | đang ốm, kiệt sức | Bệnh lây thành ổ; Đưa đi cấp cứu; Qua đời vì bệnh; Gục vì kiệt sức và 1 loại nữa | người bệnh, người chăm | Đi chậm, ho, nằm nhà | Không hiện | 0 |
| **Khỏi bệnh** (nhịp sống, 123) | cần đang ốm; dễ hơn khi thân nhau, mang ơn | phấn chấn; gỡ: đang ốm | Cả phố đổi màu đèn | người bệnh | Mở cửa sổ, ra phố lại | Không hiện | 0 |
| **Bệnh lây thành ổ** (cả thành phố, 0,3) | cần đang ốm; dễ hơn khi đông nghẹt, đang có lễ, mất nhà, thiếu người làm, nắng gắt | có dịch, sợ hãi, thiếu người làm | Cả phố đổi màu đèn; Quyên góp; Bắt nhầm; Nhận việc mới và 1 loại nữa | người bệnh, y tế, người ra lệnh | Khăn che mặt, hàng dài trước chỗ chữa | Từng khu đổi màu, đường thưa hẳn | 1 |
| ● **Đưa đi cấp cứu** (lớn, 12) | cần một trong: bị thương, đang ốm, đang say; dễ hơn khi mưa bão | cứu hộ đang bận, mang ơn, mắc nợ; gỡ: bị thương | Vỡ nợ, mất nhà; Trả hết nợ; Đòi nợ | người nguy cấp, đội cứu thương, người gọi | Xe tới, cáng ra, người nhà theo sau | Đèn ưu tiên chạy, xe khác dạt vào | 1 |
| **Cứu được trong gang tấc** (lớn, 2) | cần một trong: bị thương, mang thai; dễ hơn khi đoàn kết, mang ơn, thân nhau | mang ơn, có tiếng tốt, phấn chấn; gỡ: bị thương | Cả phố đổi màu đèn; Một đoạn phim lan khắp phố; Dựng bia tưởng nhớ | người cứu, người được cứu | Mọi người vỡ oà, ôm nhau | Đèn phòng cứu tắt, bản tin vui | 1 |
| **Cứu không kịp** (lớn, 0,6) | cần bị thương; dễ hơn khi cứu hộ đang bận, đường tắc, mưa bão, mất nguồn sáng | vừa có người mất, đau buồn, bất mãn, mồ côi; gỡ: bị thương | Biểu tình; Đình công; Cả phố đổi màu đèn; Quyên góp và 4 loại nữa | nạn nhân, đội cứu thương, người thân | Đội cứu bỏ mũ, người thân gục đầu; không quay mặt nạn nhân | Đèn ưu tiên tắt giữa đường | 2 |
| **Qua đời vì bệnh** (lớn, 3) | cần đang ốm; dễ hơn khi có người già yếu, cứu hộ đang bận, mắc nợ, có dịch | vừa có người mất, đau buồn, mồ côi; gỡ: đang ốm | Cả phố đổi màu đèn; Quyên góp; Tranh thừa kế; Nhận nuôi và 2 loại nữa | người mất, gia đình | Rèm kéo lại, người thân ra vào | Một ô cửa tắt | 2 |
| ● **Qua đời ở tuổi già** (nhỏ, 9) | cần có người già yếu; dễ hơn khi đau buồn, nắng gắt | vừa có người mất, đau buồn, dư dả; gỡ: có người già yếu | Cả phố đổi màu đèn; Tranh thừa kế; Dựng bia tưởng nhớ; Đám tang | người già, con cháu | Ghế trước hiên trống | Một ô cửa tắt | 1 |
| ● **Đám tang** (nhỏ, 12) | cần vừa có người mất; dễ hơn khi có tiếng tốt | thân nhau, đoàn kết; gỡ: đau buồn, xa cách | Cho bạn mượn tiền; Tâm sự; Tiệc gia đình | gia đình, bạn, người từng mang ơn | Đoàn người đi chậm; càng nhiều người thân càng dài | Một dải đèn chậm về nghĩa trang | 1 |
| **Sa vào nghiện** (nhỏ, 2,5) | dễ hơn khi đau buồn, đang say, thất nghiệp, mắc nợ | nghiện, rạn nứt, mắc nợ | Ly hôn; Vỡ nợ, mất nhà; Trả hết nợ; Đòi nợ và 1 loại nữa | một người, gia đình | Ngồi quán từ sáng | Không hiện | 1 |
| **Bỏ được cơn nghiện** (nhỏ, 1,5) | cần nghiện; dễ hơn khi thân nhau, có con nhỏ, mang ơn, đem lòng yêu | phấn chấn, có tiếng tốt; gỡ: nghiện, rạn nứt | Cả phố đổi màu đèn; Một đoạn phim lan khắp phố; Dựng bia tưởng nhớ | một người, người đỡ đần | Đi ngang quán mà không vào | Không hiện | 0 |
| **Gục vì kiệt sức** (nhỏ, 5) | cần kiệt sức; dễ hơn khi mắc nợ, có con nhỏ, thiếu người làm, nắng gắt | đang ốm, thiếu người làm | Bệnh lây thành ổ; Đưa đi cấp cứu; Qua đời vì bệnh; Nhận việc mới và 1 loại nữa | người làm, đồng nghiệp | Ngồi thụp xuống, có người đỡ | Không hiện | 1 |

### Tai nạn
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| ● **Đâm xe** (lớn, 4) | dễ hơn khi đang say, kiệt sức, mưa bão, đường tắc, đang giận ai | bị thương, có hiện trường, đường tắc, hư hại | Đưa đi cấp cứu; Cứu được trong gang tấc; Chung tay dựng lại; Cứu không kịp và 2 loại nữa | người lái, người bị đụng, người thấy | Tiếng phanh, xe nằm lệch, người chạy lại | Đường nghẽn thành vệt, đèn ưu tiên tới | 2 |
| ● **Dọn hiện trường** (nhỏ, 8,3) | cần có hiện trường; dễ hơn khi cứu hộ đang bận | biết một bí mật; gỡ: có hiện trường, đường tắc | Bê bối vỡ lở; Bắt người; Tống tiền; Tin đồn lan và 1 loại nữa | đội dọn, đội tuần, người hiếu kỳ | Quây dây, kéo xe, quét đường, ghi chép | Vệt nghẽn tan dần | 0 |
| ● **Cháy nhà** (lớn, 2) | dễ hơn khi đang say, kiệt sức, nắng gắt, mất nguồn sáng, hư hại, đang có lễ | đang cháy, sợ hãi | Cháy lan cả dãy; Cả phố đổi màu đèn; Quyên góp; Bắt nhầm và 2 loại nữa | người trong nhà, người báo | Khói ra cửa sổ, người dìu nhau ra | Cột khói thấy từ mọi mức zoom | 2 |
| ● **Chữa cháy** (nhỏ, 2,2) | cần đang cháy; dễ hơn khi đoàn kết | cứu hộ đang bận, hư hại, có tiếng tốt, mang ơn; gỡ: đang cháy | Một đoạn phim lan khắp phố; Chung tay dựng lại; Dựng bia tưởng nhớ; Sập nhà | đội cứu hoả, dân phố | Kéo vòi hoặc chuyền xô, đưa thang | Xe đỏ chạy, khói đổi trắng | 1 |
| **Cháy lan cả dãy** (cả thành phố, 0,15) | cần đang cháy; dễ hơn khi cứu hộ đang bận, đường tắc, nắng gắt, mất nguồn sáng | mất nhà, hư hại, vừa có người mất, sợ hãi | Cả phố đổi màu đèn; Quyên góp; Tranh thừa kế; Chung tay dựng lại và 5 loại nữa | cả dãy phố, mọi đội cứu hoả | Dân chạy đồ, lửa nhảy mái | Quầng sáng cả khu, xe dồn về | 2 |
| **Sập nhà** (lớn, 0,15) | cần hư hại; dễ hơn khi mưa bão, mắc nợ, mất nguồn sáng | bị thương, mất nhà, có hiện trường | Đưa đi cấp cứu; Cứu được trong gang tấc; Quyên góp; Cứu không kịp và 1 loại nữa | người trong nhà, đội cứu | Bụi mù, người bới gạch | Một ô nhà mất nóc | 2 |
| **Ngã xuống sông** (lớn, 0,6) | dễ hơn khi đang say, đang có lễ, có con nhỏ, mưa bão | bị thương, mang ơn, sợ hãi | Đưa đi cấp cứu; Cả phố đổi màu đèn; Cứu được trong gang tấc; Cứu không kịp và 2 loại nữa | người ngã, người nhảy xuống | Có người lao xuống theo, dây ném ra | Đèn soi quét mặt sông | 1 |
| **Mất nguồn sáng** (cả thành phố, 0,8) | dễ hơn khi mưa bão, hư hại, thiếu người làm, ngân quỹ cạn | mất nguồn sáng, sợ hãi, đường tắc | Cả phố đổi màu đèn; Bắt nhầm; Tin đồn lan | thợ sửa, cả khu | Nến, đèn tay, người ra hiên ngồi | Cả khu tối đen | 0 |

### Thiên tai
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| **Ngập** (cả thành phố, 0,25) | cần mưa bão; dễ hơn khi hư hại, ngân quỹ cạn | hư hại, đường tắc, mất nhà, đang ốm | Bệnh lây thành ổ; Đưa đi cấp cứu; Qua đời vì bệnh; Quyên góp và 3 loại nữa | khu ven sông, đội cứu | Lội nước, thuyền vào phố | Mặt sông lan vào khu thấp | 1 |
| **Đợt nắng gắt** (cả thành phố, 0,5) | lúc nào cũng có thể | nắng gắt, khan hàng | Giá tăng vọt | cả thành phố | Đường vắng giữa trưa, giếng xếp hàng | Cây úa, màu cả thành phố ngả vàng | 0 |
| **Bão lớn** (cả thành phố, 0,4) | lúc nào cũng có thể | mưa bão, hư hại, đường tắc | Ngập; Chung tay dựng lại; Sập nhà | cả thành phố | Chằng mái, biển hiệu bay | Mây xoáy, từng khu tắt đèn | 1 |
| **Đất rung** (cả thành phố, 0,03) | lúc nào cũng có thể | hư hại, có hiện trường, sợ hãi, bị thương | Đưa đi cấp cứu; Cả phố đổi màu đèn; Cứu được trong gang tấc; Chung tay dựng lại và 5 loại nữa | cả thành phố, mọi đội cứu | Người đổ ra đường | Bụi bốc nhiều chỗ, chấm đổ ra phố | 2 |
| ● **Chung tay dựng lại** (lớn, 1,2) | cần hư hại; dễ hơn khi đoàn kết, mang ơn, thân nhau | đoàn kết, thân nhau, mới quen; gỡ: hư hại, mất nhà | Phải lòng; Cho bạn mượn tiền; Tâm sự; Thành bạn thân và 1 loại nữa | hàng xóm, thợ, người lạ | Chuyền gạch, nấu cơm chung | Nhà hỏng sáng đèn lại | 0 |

### Chính trị
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| **Bầu người đứng đầu** (cả thành phố, 0,25) | dễ hơn khi bất mãn, chia phe, có tiếng tốt | chia phe, tin đồn lan; gỡ: bất mãn | chỉ làm loại khác dễ xảy ra hơn | ứng viên, hai phe | Bục nói, hai màu khăn | Hai màu cờ chia khu | 0 |
| **Ra luật mới** (cả thành phố, 0,7) | dễ hơn khi sợ hãi, bất mãn, có dịch, chia phe, hư hại | luật siết chặt, bất mãn; gỡ: sợ hãi | Biểu tình; Đình công | người đứng đầu, người chịu luật | Dán cáo thị, đội tuần đứng góc phố | Bản tin; giờ đi lại đổi | 0 |
| **Biểu tình** (cả thành phố, 0,5) | cần bất mãn; dễ hơn khi vừa có người mất, luật siết chặt, chia phe, khan hàng | chia phe, đường tắc, đoàn kết | chỉ làm loại khác dễ xảy ra hơn | người kêu gọi, đội tuần, chủ tiệm | Đoàn người giơ biển | Dòng chấm về toà thị chính, đường nghẽn | 1 |
| **Bê bối vỡ lở** (cả thành phố, 0,5) | cần biết một bí mật; dễ hơn khi tin đồn lan, chia phe, có tiếng tốt | mang tiếng xấu, bất mãn, tin đồn lan; gỡ: biết một bí mật | Biểu tình; Đình công; Một đoạn phim lan khắp phố | người có quyền, người tố | Đám đông trước cửa nhà | Bản tin chạy khắp | 1 |
| **Cắt tiền cứu hộ** (cả thành phố, 0,25) | cần ngân quỹ cạn; dễ hơn khi chia phe | cứu hộ đang bận, bất mãn, thiếu người làm | Biểu tình; Đình công; Nhận việc mới | người đứng đầu, đội cứu hộ | Trạm bớt xe, cửa đóng | Một trạm tắt đèn | 0 |
| **Tăng thuế** (cả thành phố, 0,3) | cần ngân quỹ cạn; dễ hơn khi hư hại, có dịch | mắc nợ, bất mãn; gỡ: ngân quỹ cạn | Biểu tình; Đình công; Vỡ nợ, mất nhà; Trả hết nợ và 1 loại nữa | người thu, dân | Xếp hàng nộp, cằn nhằn | Bản tin | 0 |
| **Xây công trình lớn** (cả thành phố, 0,3) | dễ hơn khi dư dả, đoàn kết, có tiếng tốt | vừa mở, ngân quỹ cạn, thiếu người làm, phấn chấn | Tăng thuế; Cắt tiền cứu hộ; Cả phố đổi màu đèn; Nhận việc mới | người đứng đầu, thợ, người được đặt tên | Giàn giáo lớn dần qua các mùa | Đường chân trời đổi hẳn | 0 |
| ● **Quyên góp** (lớn, 1,5) | cần một trong: mất nhà, đang cháy, có dịch, mồ côi; dễ hơn khi dư dả, có tiếng tốt, đoàn kết | mang ơn, đoàn kết; gỡ: mắc nợ, mất nhà | chỉ làm loại khác dễ xảy ra hơn | người góp, người nhận | Hòm tiền ở quán, người xếp hàng bỏ vào | Bản tin, chấm người ghé một chỗ | 0 |
| **Tin đồn lan** (nhỏ, 12) | cần một trong: biết một bí mật, sợ hãi; dễ hơn khi đang say, thân nhau, đông nghẹt | tin đồn lan, mang tiếng xấu, ghen | Một đoạn phim lan khắp phố | người kể, người nghe, người bị nói | Ghé tai, chỉ trỏ | Không hiện | 0 |

### Lễ hội
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| **Lễ lớn của mùa** (cả thành phố, 1) | dễ hơn khi đoàn kết | đang có lễ, phấn chấn, đông nghẹt, khan hàng | Giá tăng vọt; Cả phố đổi màu đèn; Thi tài | cả thành phố | Sạp, nhạc, trẻ chạy | Quảng trường rực sáng, pháo hoa | 0 |
| **Hội chợ, đêm nhạc** (lớn, 2) | dễ hơn khi dư dả, có tiếng tốt, vừa mở | đông nghẹt, mới quen, phấn chấn | Cả phố đổi màu đèn; Phải lòng; Thành bạn thân | người mời, khách, người bán | Vòng người quanh sân khấu | Một điểm sáng nhấp nhô | 0 |
| ● **Tiệc gia đình** (nhịp sống, 40) | cần thân nhau; dễ hơn khi phấn chấn, là vợ chồng, có con nhỏ, dư dả | đang say, thân nhau, phấn chấn | Đưa đi cấp cứu; Cả phố đổi màu đèn; Cho bạn mượn tiền; Tâm sự | chủ nhà, khách | Bàn dài, cửa mở | Một nhà sáng hơn phố | 0 |
| **Thi tài** (lớn, 1) | cần đang có lễ; dễ hơn khi tay nghề cao | có tiếng tốt, đang giận ai, phấn chấn | Đánh nhau; Cả phố đổi màu đèn; Một đoạn phim lan khắp phố; Bỏ nhà đi và 2 loại nữa | người thi, người thua, người chấm | Đua, nấu, đấu sức giữa quảng trường | Đám chấm thành vòng | 0 |
| **Dựng bia tưởng nhớ** (lớn, 0,3) | cần vừa có người mất và có tiếng tốt; dễ hơn khi đoàn kết | đoàn kết, thân nhau | Cho bạn mượn tiền; Tâm sự; Tiệc gia đình | người mất, người từng mang ơn | Đặt hoa trước bia mới | Thêm một mốc vĩnh viễn trên bản đồ | 1 |

### Kỳ ảo
| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |
|---|---|---|---|---|---|---|---|
| ● **Cả phố đổi màu đèn**, Phố Đèn (lớn, 3) | cần một trong: đau buồn, sợ hãi, phấn chấn; dễ hơn khi vừa có người mất, đoàn kết | đoàn kết, mới quen, tin đồn lan | Phải lòng; Thành bạn thân | người trên phố, người tìm tới | Đèn đường ngả lam khi phố buồn, vàng ấm khi phố vui | Đọc được tâm trạng từng phố từ trên cao | 0 |
| **Một đoạn phim lan khắp phố**, Phố Đèn (lớn, 2) | cần một trong: mang tiếng xấu, có tiếng tốt, đang giận ai; dễ hơn khi phấn chấn, đông nghẹt | có tiếng tốt, mang tiếng xấu, đông nghẹt, tin đồn lan | Dựng bia tưởng nhớ | người bị quay, người quay | Ai cũng cúi nhìn cùng một thứ | Chấm người đổ về chỗ trong phim | 0 |
| **Phá lời thề, dấu hiện trên tay**, Thành Luỹ (lớn, 1,5) | cần một trong: mắc nợ, là một đôi, đang giận ai; dễ hơn khi đang say, đem lòng yêu | mang tiếng xấu, thù nhau, xa cách | Án mạng; Bắt nhầm; Phóng hoả; Đoàn tụ và 1 loại nữa | người thề, người giữ lời thề | Vết sáng trên mu bàn tay, người quanh lùi lại | Chuông nhà thề đánh một tiếng | 1 |
| **Rồng dưới đồi trở mình**, Thành Luỹ (cả thành phố, 0,1) | dễ hơn khi bất mãn | nắng gắt, sợ hãi, hư hại | Chung tay dựng lại; Bắt nhầm; Sập nhà; Tin đồn lan | cả thành | Đất ấm, giếng bốc hơi | Đồi nhô lên hạ xuống, khói qua khe đá | 1 |
| **Đêm người khuất về**, Kẻ Chợ (cả thành phố, 1) | cần vừa có người mất; dễ hơn khi đang có lễ | thân nhau, biết một bí mật, phấn chấn; gỡ: đau buồn | Bắt người; Tống tiền; Tin đồn lan; Cho bạn mượn tiền và 3 loại nữa | người khuất, người thân | Bóng mờ ngồi vào chỗ cũ bên bàn cơm | Đèn hoa trôi kín sông | 1 |
| **Nợ của người khuất tới hạn**, Kẻ Chợ (lớn, 1) | cần vừa có người mất và mắc nợ; dễ hơn khi dư dả | mắc nợ, thù nhau, mang ơn | Án mạng; Vỡ nợ, mất nhà; Phóng hoả; Trả hết nợ và 2 loại nữa | con cháu, chủ nợ | Chủ nợ thắp hương trước rồi mới đòi | Không hiện | 1 |
| **Đồng hồ thành phố bị vặn chậm**, Khói (cả thành phố, 1) | dễ hơn khi thiếu người làm, khan hàng | kiệt sức, bất mãn | Đình công; Biểu tình; Gục vì kiệt sức | chủ nhà máy, thợ | Bóng nắng đi mà kim đứng yên | Còi tan ca tới muộn, dòng người về khi trời tối | 0 |
| **Sương nuốt một con phố**, Khói (cả thành phố, 0,4) | lúc nào cũng có thể | đường tắc, xa cách, biết một bí mật | Bê bối vỡ lở; Bắt người; Tống tiền; Tin đồn lan và 3 loại nữa | người trong phố, người tìm | Người bước vào rồi ra ở phố khác | Một phố biến mất vài giờ | 1 |
| **Hụt khí thở**, Vòm (cả thành phố, 0,5) | dễ hơn khi hư hại, mất nguồn sáng, khan hàng | sợ hãi, kiệt sức, chia phe, luật siết chặt | Bắt nhầm; Tin đồn lan; Gục vì kiệt sức | cả vòm, thợ lõi | Đi chậm lại, ngồi nghỉ nhiều | Vòm ngả đỏ, từng khu bị khoá | 1 |
| **Bán một ký ức**, Vòm (nhỏ, 4) | cần mắc nợ; dễ hơn khi đem lòng yêu, thân nhau, đau buồn | dư dả, xa cách, đau buồn; gỡ: mắc nợ, thân nhau | Sinh con; Đoàn tụ; Mãn hạn trở về | người bán, người bị quên | Đi ngang người từng thân mà không nhận ra | Không hiện | 1 |
| **Bản lưu của người mất tỉnh dậy**, Vòm (lớn, 0,6) | cần vừa có người mất; dễ hơn khi dư dả, có con nhỏ | phấn chấn, rạn nứt, thù nhau, chia phe; gỡ: đau buồn | Án mạng; Ly hôn; Phóng hoả | bản lưu, người thân, người phản đối | Người thân đứng sững trước cửa | Bản tin chia hai ý | 1 |
| **Một cỗ máy xin có tên**, Vòm (lớn, 0,4) | cần thân nhau; dễ hơn khi mang ơn, có tiếng tốt | chia phe, mang ơn, đoàn kết | chỉ làm loại khác dễ xảy ra hơn | máy, người đỡ đầu | Máy đứng xếp hàng ở toà như mọi người | Bản tin | 0 |
