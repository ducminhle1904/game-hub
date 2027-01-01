# Yêu cầu mới của người dùng (31/12/2026), có hiệu lực cho mọi nhóm

## Nguyên văn
> thêm nhiều sự kiện vui, đời thường cho cả 3 thời kỳ
> thêm nhiều sự kiện cấp độ họ hàng, trường học, siêu thị, đến cấp thành phố
> Và đặc biệt là chính trị, kinh tế, các thứ cùng category này cũng phải được bổ sung, có cơ chế và ảnh hưởng theo sự kiện ngẫu nhiên từ mọi hoạt động của thành phố.
> Mình cũng muốn có thêm 1 cơ chế tự học hỏi, cải thiện. Ví dụ như thành phố ít cặp vợ chồng sinh con, thì thành phố phải có biện pháp gì đó, hay tình trạng giao thông kém phải có solution, ...
> Chung quy là gặp vấn đề thì tìm cách giải quyết, cũng mang tính ngẫu nhiên. Và mình không muốn nhà cửa, xe cộ hay số người là cố định, mà luôn phát triển, xây mới, gỡ bỏ, nâng cấp, mở rộng, và đặc biệt là phát minh. Mọi thứ trên vẫn tuân theo tính ngẫu nhiên và nhân quả

## Hướng của điều phối (phản biện được, kèm số)
**Một vòng học chung cho mọi cấp**: hộ gia đình, trường, cửa hàng, chỗ làm, khu phố, thành phố.
> khó chịu có thật → có người nhận ra → nêu vài cách → chọn theo niềm tin, tiền, phe → làm (tốn tiền, người, thời gian) → đo lại → nhớ kết quả → người khác bắt chước

1. **Không có đạo diễn.** Vấn đề chỉ được nhận ra khi trong thành phố có người thấy: than phiền, thống kê, báo, đơn kiến nghị. Nhận ra trễ hay nhận nhầm đều được.
2. **Người quyết định không biết đáp án.** Mỗi cách có một niềm tin về hiệu quả, chọn có ngẫu nhiên (kiểu Thompson sampling), làm xong so trước và sau rồi sửa niềm tin. Có thể học sai vì trùng hợp. Thành công thì lan sang nơi khác, thất bại thì bị nhớ và bị đem ra tranh cử.
3. **Cách chữa nào cũng có giá và tác dụng phụ**, thành vấn đề mới. Không được có cách chữa luôn thắng.
4. **Chính trị là người thật**: phe nhóm sinh từ quyền lợi của dân, bầu cử hay kế vị tuỳ thời, ngân sách có hạn, vận động, tai tiếng, biểu tình.
5. **Kinh tế khép kín tới mức có thể**: tiền lương, giá, thuê nhà, thuế, hàng hoá đi từ người này sang người kia. Cú sốc đi qua chuỗi chứ không gán thẳng.
6. **Thành phố thay hình**: lô đất trống, đang xây (thấy từng giai đoạn), dùng, xuống cấp, nâng tầng, đổi công năng, phá; đường mở rộng, thêm cầu; xe mua thêm, hỏng, bỏ; dân lên xuống theo sinh, mất, tới, đi. Xây cần tiền, thợ, vật liệu, thời gian.
7. **Phát minh** nảy ra từ người có tay nghề, nhu cầu đang bức bách và kiến thức đã có (ghép cái cũ thành cái mới), có thất bại, lan dần theo người dùng, có tác dụng phụ. Phát minh đổi hằng số hoặc mở ra nơi chốn, nghề, xe, luật mới, và **nhìn thấy được trên phố**. Phát minh và luật tích lại thì thành phố **tự đi qua các thời**, xem mục Dòng thời gian ở cuối file.
8. **Có trần**: mỗi ván chọn cỡ thành phố lúc tạo (đất và trần kỹ thuật cố định theo ván, không theo máy, để cùng seed vẫn cùng lịch sử). Tạm: bắt đầu khoảng 600 người, đất đủ cho 2.500, trần cứng 3.000.
9. Mọi quyết định, công trình, luật, phát minh đều có nguyên nhân trong sổ, nên nút "Vì sao" trả lời được "vì sao cầu này được xây".

## Dữ liệu chung (nhóm `civic` giữ kiểu chính thức ở `civic/schema.ts`; chưa có thì theo các trường này)
- `Problem`: id, cấp, đọc trạng thái nào, ngưỡng, ai khổ, ai nhận ra và bằng cách nào.
- `Remedy`: id, chữa vấn đề nào, ở cấp nào, giá, thời gian, điều kiện, tác dụng lên trạng thái, tác dụng phụ, phe nào thích hay ghét, thời kỳ, thấy gì trên phố.
- `Invention`: id, ghép từ gì, nhu cầu thúc đẩy, lĩnh vực, tác dụng, mở ra gì, rủi ro, thời kỳ, thấy gì trên phố.
- `Event`: như danh mục cũ, thêm `level` (người, họ hàng, trường, chợ hay siêu thị, chỗ làm, khu phố, thành phố) và `mood` (vui, ấm, thường, căng, buồn).

## Chia việc
| Nhóm | Thêm việc |
|---|---|
| `civic` (mới) | Cơ chế của mục 1 tới 9, bản thử không hình trên bản sao của `sim/proto` |
| `world` | Nội dung: sự kiện vui, đời thường, mọi cấp, chính trị, kinh tế; vấn đề, cách chữa, phát minh cho ba thời |
| `sim` | Giữ lõi. Hợp đồng cuối phải cho phép bản đồ, nơi chốn, xe, dân số và hằng số thời kỳ thay đổi giữa ván |
| `art` | Bản đồ mọc thêm được theo thời gian; công trình có giai đoạn xây, bậc nâng cấp, dáng cũ nát; dấu hiệu của phát minh |
| `render` | Thành phố đổi hình lúc đang chạy mà không giật; danh sách này vào vòng 2 của nhóm |

# Dòng thời gian: một thành phố đi từ trung cổ tới tương lai

## Nguyên văn (người dùng chốt, 31/12/2026)
> cho cơ chế một thành phố tự đi từ trung cổ tới tương lai, nhưng vẫn giữ cơ chế chọn thời điểm nào nếu muốn

Thay cho quyết định cũ "mỗi thời một thành phố riêng". Không bàn lại có làm hay không, chỉ bàn cách làm.

## Hướng của điều phối (phản biện được, kèm số)
1. **Thời kỳ là cái nhãn, không phải công tắc.** Nhãn suy ra từ kiến thức, luật và công trình thành phố đang có. Không có ngày nào cả phố đổi áo: xe ngựa đi cạnh xe hơi, phố cổ nằm giữa nhà kính, nhà giữ kiểu của năm nó được xây cho tới khi bị sửa hay phá.
2. **Object `Era` phải tách ra**: hằng số, nơi chốn, nghề, xe, bệnh, luật là từng món riêng, có nguồn gốc (phát minh nào, luật nào, ai ký), bật tắt và thay thế dần. Ba file thời kỳ trở thành ba **điểm xuất phát**, tức ba bộ món có sẵn.
3. **Quãng giữa phải có thật**: từ trung cổ tới hiện đại đi qua hơi nước, xưởng máy, đèn khí, đường ray, điện. Không mở thành thời kỳ thứ tư để chọn, nhưng phải có đủ món để không nhảy cóc.
4. **Đường đi khác nhau ở mỗi seed**: có thành phố có máy hơi sớm mà bầu cử muộn, có nơi đình trệ, có lúc thụt lùi vì dịch, cháy lớn, vỡ nợ. Mốc cần đo: ít nhất 8 trên 10 seed tới được hiện đại và tương lai; ghi năm sớm nhất, muộn nhất.
5. **Nhịp**: tạm nhắm khoảng 250 tới 350 năm thành phố cho cả chặng. Có chế độ xem lướt lịch sử, chừng một năm mỗi giây trên máy tính, để thấy thành phố mọc lên trong vài phút. `world` và `sim` chốt bằng số.
6. **Chọn thời điểm** gồm hai cách: (a) lúc tạo thành phố, chọn bắt đầu ở trung cổ, hiện đại hay tương lai, vào xem ngay; bắt đầu ở thời sau thì thành phố vẫn có phố cổ, họ lớn và sổ sử tóm tắt; (b) trong một thành phố đang sống, kéo dòng thời gian về bất cứ năm nào đã qua để xem lại, hoặc tua tới. Nhờ cùng seed cùng lịch sử nên về lại chỉ là nạp ảnh chụp gần nhất rồi chạy tiếp, xem lại không đổi lịch sử.
7. **Dòng họ nối các thời**: gia phả, nghề truyền đời, ngôi nhà cũ, món nợ cũ. Đây là thứ khiến người xem gắn với cả chặng, nên sổ cũ khi cắt bớt phải giữ được chuỗi này.
8. Một bản đồ duy nhất cho cả chặng: lõi trung cổ ngoằn ngoèo, vành hiện đại, khu tương lai mọc sau; sông, đồi, đường chính giữ nguyên.
