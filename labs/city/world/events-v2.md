# Danh mục đợt 2: sự kiện, vấn đề, cách chữa, phát minh

Sinh từ `events/data-v2.mjs` (kiểu của `civic/schema.ts` bản 2, `tsc` không lỗi). Kiểm: `node events/check-v2.mjs`, mọi mục đạt. **Không dòng nào ghi "thời nào"**: mọi thứ mở ra hay tắt đi theo món đang có trong thành phố.

| Thứ | Có | Đề xin |
|---|---|---|
| Sự kiện | **384** (271 mới) | 220 |
| Vui và ấm | **63%** số loại, 55% số lần xảy ra | 45% |
| Chính trị, kinh tế | **76** (67 mới), 33 loại vui ấm | 35 |
| Vui và đời thường riêng: thuộc địa, hiện đại, tương lai | **30, 17, 19** | 15 mỗi thời |
| Vấn đề | **26** | 20 |
| Cách chữa | **103**, cộng 36 luật và 4 kiểu cai trị | 60 |
| Phát minh | **98**, cộng 18 món có sẵn: thuộc địa 25, hơi nước 19, điện, đường ray 14, hiện đại 22, tương lai 18 | 45, và 15 ở quãng giữa |

## Đồ thị sự kiện
| | Thuộc địa | Quãng giữa | Hiện đại | Tương lai |
|---|---|---|---|---|
| Loại chạy được | 285 | 315 | 312 | 302 |
| Nối mạnh, nối nhẹ | 2777, 8032 | 3391, 10233 | 3598, 9999 | 3489, 9572 |
| Nằm trong vòng nhân quả lớn | 277/285 | 306/315 | 302/312 | 300/302 |
| Từ chuyện nhỏ của dân lên chính trị, kinh tế | 1,2 bước | 1,2 bước | 1,2 bước | 1,3 bước |
| Dội ngược xuống dân | 1,0 bước | 1,0 bước | 1,0 bước | 1,0 bước |

- Không loại nào mồ côi, không loại nào đủ điều kiện mà không bao giờ xảy ra, không trạng thái nào ghi rồi bỏ đó.
- Ngoài vòng lớn chỉ có trời đất (mưa, bão, nắng, đất rung) và vài chuyện vui tắt sớm: đúng ý, vì trời không do người gây ra.
- Đầu mối nhiều nhánh nhất ở hiện đại: sinh giữa đường (92), pháo hoa mồng 4 tháng 7 (88), bữa nghêu vùi cát của người Wampanoag, mời cả thành phố (86), sinh con (85), mở tiệm (81), cả phố xem trận chung kết (80).
- Đây là đồ thị **khả năng**. Nhịp thật phải đo trong mô phỏng.

## Sự kiện theo cấp
Chữ nghiêng là điều kiện món. **Đậm** là loại mới. Đủ vai, trạng thái, nhịp, thấy gì ở phố và từ xa: xem dữ liệu.

### Người: 55 loại, 33 vui ấm
- vui: phải lòng; tỏ tình, được nhận lời; cầu hôn; khỏi bệnh; **nấu cháy món đầu tiên**; **mua được món để dành đã lâu**; **hát trên đường về, người lạ hát theo**; **ngủ quên giữa buổi**; **đi câu về tay không**; **bỏ nghề theo điều mình thích**; **ban nhạc tập trong nhà để xe** *(có xe hơi)*; **tập cưỡi ngựa, ngã lên ngã xuống** *(có ngựa, chưa có xe hơi)*; **soi giếng tìm người thương** *(có giếng chung, chưa có cống ngầm)*; **ngủ gật trong nhà thờ** *(có chủ nhật phải tới nhà thờ)*; **gọi nhầm số, nói chuyện nửa giờ** *(có điện thoại, chưa có điện thoại cầm tay)*; **chờ đèn đỏ giữa phố không người** *(có đèn giao thông, chưa có xe tự lái)*; **trú mưa chung một mái** *(có đèn điện, chưa có mái vòm)*; **trưa nhảy trong phòng nhẹ** *(có sàn nhẹ)*; **xe tự lái chở nhầm, thành một buổi đi chơi** *(có xe tự lái)*
- ấm: tâm sự; nhặt được đồ rơi; thành bạn thân; làm lành; cho bạn mượn tiền; cứu được trong gang tấc; bỏ được cơn nghiện; **viết thư cho người xa** *(chưa có điện thoại cầm tay)*; **xách đồ giúp người già**; **trả ơn đúng lúc người kia khó**; **quán ven đường lúc ba giờ sáng** *(có xe hơi)*; **thư bên kia biển tới sau bốn tháng** *(có cánh buồm, chưa có điện báo)*; **chia cho nhau một giờ thở** *(có đồng hồ khí)*; **đổi mắt nhìn một ngày** *(có gương đổi mắt)*
- thường: hai người lạ bắt chuyện; mãn hạn trở về; đổ bệnh; **được gọi làm bồi thẩm** *(có xử có bồi thẩm đoàn)*
- căng: uống quá chén; cãi vặt; nổi ghen; có người thứ ba; cờ bạc cháy túi; đánh nhau; tống tiền; ra làm chứng; đưa đi cấp cứu; **thư báo nợ tiền học** *(có nhà băng tiết kiệm, có máy tính)*; **bị đọc tên giữa nhà thờ** *(có chủ nhật phải tới nhà thờ)*; **kiện ra toà, giành lại tự do** *(có nô lệ còn hợp pháp, có xử có bồi thẩm đoàn)*; **trốn khỏi nơi giữ mình làm nô lệ** *(có nô lệ còn hợp pháp)*
- buồn: bị từ chối; chia tay; cứu không kịp; sa vào nghiện; bán một ký ức *(có chép ký ức)*

### Họ hàng: 62 loại, 39 vui ấm
- vui: đám cưới; có thai; sinh con; một bước lớn của con; trả hết nợ; phất lên; tiệc nướng sau nhà; **rước một con vật về nuôi**; **họp mặt cả họ mùa hè**; **cãi nhau vì tên đứa bé**; **hai nhà gặp mặt**; **tiệc bất ngờ tuổi tám mươi**; **so con mình với con người ta**; **con đi xa về mang theo người lạ**; **ký giấy vay mua căn nhà đầu tiên** *(có nhà băng tiết kiệm)*; **đêm kể chuyện ma biển** *(có nến, chưa có màn hình)*; **cả nhà quây quanh cái đài** *(có đài phát thanh, chưa có màn hình)*; **con gà tây cháy đen, cả nhà ăn bánh mì kẹp** *(có ngày lễ cả thành phố nghỉ)*; **chiếc xe đầu tiên của nhà** *(có xe hơi, chưa có xe tự lái)*; **tập lái xe với người nhà** *(có xe hơi, chưa có xe tự lái)*; **cả nhà lái xe đi chơi xa** *(có xe hơi, chưa có mái vòm)*; **chụp ảnh cưới giữa phố** *(có đèn điện, có xe hơi, chưa có chép ký ức)*; **máy giúp việc học nói bậy** *(có máy giúp việc)*; **một năm hai sinh nhật** *(có mái vòm)*; **bữa có rau trồng bằng đất** *(có tháp rau)*; **nhà tự mọc thêm cái phòng lạ** *(có nhà tự mọc)*
- ấm: nhận nuôi; chăm người già; đoàn tụ; **dọn nhà gặp lại đồ cũ**; **ông bà kể chuyện ngày xưa**; **gửi tiền đỡ người nhà**; **truyền lại món của bà**; **nhận đỡ đầu một đứa trẻ**; **chở con tới trường đại học** *(có xe hơi)*; **đứa nhỏ đọc giấy tờ giúp ông bà** *(có máy in)*; **bàn Lễ Tạ ơn** *(có ngày lễ cả thành phố nghỉ)*; **thùng đồ mẹ gửi lên ký túc xá** *(có tủ lạnh, chưa có tháp rau)*; **đặt tên cho máy giúp việc** *(có máy giúp việc)*
- thường: con lớn ra ở riêng; vay nợ; **ba đời ở chung một nhà**; **anh em góp vốn làm ăn**; **dành tiền nhiều năm để chuộc người nhà** *(có nô lệ còn hợp pháp)*; **đăng báo tìm người nhà bị bán đi** *(có báo in, chưa có nô lệ còn hợp pháp, chưa có đài phát thanh)*
- căng: trẻ đi lạc; sinh giữa đường; tranh thừa kế; đòi nợ; hoá đơn bệnh viện về sau khi khỏi bệnh *(có kháng sinh, chưa có ai cũng có bảo hiểm y tế)*; bản lưu của người mất tỉnh dậy *(có bản lưu)*; **họp họ chia nhau chăm người già**; **mất việc là mất luôn bảo hiểm** *(có kháng sinh, chưa có ai cũng có bảo hiểm y tế)*; **giấy báo thuế nhà đất**
- buồn: huỷ hôn; ly hôn *(chưa có cưới là trọn đời)*; bỏ nhà đi; vỡ nợ, mất nhà; qua đời vì bệnh; qua đời ở tuổi già; đám tang; **nhà băng từ chối vì địa chỉ nhà** *(có vạch đỏ trên bản đồ)*

### Trường học: 35 loại, 26 vui ấm
- vui: **đứa trẻ học giỏi bất ngờ**; **tan lớp, cả đám kéo ra quán**; **cười không nín được trong lớp**; **hội kịch của trường**; **suất học được trả tiền**; **trò nghịch hoá ra phát hiện**; **lá thư chuyền tay trong lớp**; **hai trường thi đấu** *(chưa có đèn điện)*; **chuyến xe buýt vàng buổi sáng** *(có xe buýt)*; **bóng bầu dục tối thứ Sáu** *(có đèn điện)*; **vũ hội cuối cấp** *(có đèn điện)*; **thi đánh vần** *(có máy in)*; **trường đóng cửa vì tuyết** *(chưa có mái vòm)*; **trận bóng chày của lũ nhỏ** *(có báo in)*; **vẽ bậy ở lề sổ nhà thờ** *(có chữ viết, chưa có báo in)*; **buổi gặp thầy cô** *(có điện thoại, chưa có máy giúp việc)*; **nhắn nhầm vào nhóm phụ huynh** *(có điện thoại cầm tay, chưa có chép ký ức)*; **học trò thi máy tự chế** *(có máy giúp việc)*
- ấm: **bạn đứng ra che**; **trò cũ về thăm thầy**; **lớp tối cho người lớn**; **bán bánh gây quỹ cho lớp**; **thẻ thư viện đầu tiên** *(có máy in)*; **đứa trẻ đọc được chữ đầu tiên** *(có chữ viết, chưa có báo in)*; **đọc lại tên những người bị bắt làm nô lệ** *(có máy tính, chưa có nô lệ còn hợp pháp)*; **lớp xem ký ức của cụ** *(có chép ký ức)*
- thường: trẻ trốn học; **thầy cô mới tới lớp**; **mùa thi**
- căng: **bị bắt nạt**; **lớp chật, học trong lớp tạm**; **thầy giỏi bị nơi khác mời đi**; **hội đồng trường họp mở** *(có lá phiếu kín)*
- buồn: **thi trượt**; **trường đóng bớt lớp vì ít trẻ**

### Chợ, siêu thị: 35 loại, 26 vui ấm
- vui: quán bỗng đông nghẹt; mở tiệm; hội chợ mùa thu, đêm nhạc; **mặc cả tới cùng** *(chưa có siêu thị)*; **món lạ về hàng**; **hai người cùng cầm món cuối**; **ăn thử hết cả dãy**; **đứa trẻ trốn dưới sạp**; **xe bán đồ ăn đậu góc phố** *(có xe hơi)*; **chợ nông dân sáng thứ Bảy** *(có siêu thị)*; **bán đồ cũ trước sân** *(có xe hơi)*; **ngày bán rẻ**; **hai tiệm đối diện đua nhau**; **chuyến hàng xa về**; **tiệm mở sang nhà bên**; **người đứng đầu đi chợ, bị hỏi khó**; **con lợn sổng giữa chợ** *(có giếng chung, chưa có xe hơi)*; **phiên chợ bên cửa sông** *(có giao ước với người Wampanoag, chưa có đường ray)*; **thi nấu chowder**; **quán rượu giấu sau tiệm bánh** *(có cấm rượu)*; **lạc nhau trong siêu thị** *(có siêu thị, chưa có máy giúp việc)*; **cắt phiếu giảm giá, tới nơi thì hết hạn** *(có siêu thị, chưa có đồng hồ khí)*; **phiên chợ đổi linh kiện** *(có máy giúp việc)*
- ấm: **thành khách quen**; **tiệm lâu đời nghỉ bán**; **ghi sổ cho khách nợ**
- thường: **hàng ế chất đống**; **thuê thêm người trông tiệm**
- căng: bán hàng hỏng, khách ốm; trộm vặt; **hết hàng, xếp hàng dài**; **cân điêu bị lộ**; **tích trữ chờ giá**
- buồn: đóng cửa tiệm; **phố chính vắng vì trung tâm mua sắm** *(có trung tâm mua sắm)*

### Chỗ làm: 34 loại, 24 vui ấm
- vui: nhận việc mới; thăng chức; thành thợ giỏi; nghĩ ra thứ mới; **tăng lương**; **trúng đơn hàng lớn**; **thưởng cuối mùa**; **thợ góp vốn mua lại xưởng**; **bữa trưa chung cả xưởng**; **trò đùa ở chỗ làm**; **thợ mày mò làm nhanh hơn**; **thử món mới, hỏng**; **thử món mới, chạy được**; **thợ dựng thép ăn trưa trên dầm** *(có khung thép)*; **mẻ rượu táo đầu mùa** *(có rượu táo, chưa có động cơ xăng)*; **ai đó ăn mất hộp cơm trong tủ lạnh** *(có tủ lạnh, chưa có tháp rau)*; **tiệc cuối năm ở công ty** *(có màn hình, chưa có máy giúp việc)*; **đánh cờ với máy trong ca trực** *(có máy giúp việc)*
- ấm: truyền nghề; **người học việc đầu tiên**; **tiệc chia tay người nghỉ hưu**; **chủ xuống làm cùng thợ**; **đổi ca giúp bạn**; **ngày đầu học việc ở nhà thầy thợ** *(có thầy thợ và học việc, chưa có xưởng máy)*
- thường: làm thêm tới khuya
- căng: đình công; thiếu người làm; gục vì kiệt sức; **cắt bớt giờ làm**; **mất mối hàng**; **lập hội thợ**
- buồn: bị đuổi việc; tai nạn lao động; **máy làm thay người** *(có cối nước, bánh răng gỗ)*

### Khu phố: 79 loại, 56 vui ấm
- vui: **cùng tập mỗi sáng**; **ván cờ kéo dài ba ngày**; **lập một hội chơi chung**; **sạp nước chanh của lũ trẻ**; **tiệc cả con phố**; **mượn thang ba năm chưa trả**; **lũ trẻ chiếm cả con đường**; **nhà bỏ hoang thành cứ điểm của lũ trẻ**; **đội cứu hoả gỡ con mèo trên cây**; **đất trống thành vườn chung**; **họp khu phố, ai cũng nói cùng lúc**; **thư nhắc cỏ cao quá một gang** *(có xe hơi)*; **cả khu cá xem bao giờ vá ổ gà**; **chuyện bên giếng** *(có giếng chung, chưa có cống ngầm)*; **người rao đọc nhầm tin** *(có người rao, chưa có điện thoại)*; **người hát dạo tới quán trọ** *(có người rao, chưa có màn hình)*; **cả thị trấn bóc ngô chung** *(có cái cày, chưa có động cơ xăng)*; **đấu vật giữa bãi cỏ chung** *(có thầy thợ và học việc, chưa có màn hình)*; **bữa nghêu vùi cát của người Wampanoag, mời cả thành phố** *(có thị trưởng và hội đồng thành phố)*; **cá trích về suối, cả khu ra đếm** *(chưa có mái vòm)*; **kê ghế giữ chỗ đậu xe vừa xúc tuyết** *(có xe hơi, chưa có xe tự lái)*; **còi tan ca, cả phố đổ ra** *(có xưởng máy, chưa có máy tính)*; **người gõ cửa sổ đánh thức** *(có đồng hồ tháp nhà thờ, có xưởng máy, chưa có điện thoại)*; **đọc báo chung một tờ** *(có báo in, chưa có màn hình)*; **đèn đầu tiên sáng ở đầu phố** *(có đèn khí, chưa có màn hình)*; **cả phố chung một chiếc xe đạp** *(có xe đạp, chưa có xe hơi)*; **halloween, trẻ gõ cửa xin kẹo** *(có đèn điện)*; **cả phố đua giăng đèn cuối năm** *(có đèn điện)*; **cả phố xem trận chung kết** *(có màn hình, chưa có chép ký ức)*; **nhảy theo ban nhạc ở công viên** *(có màn hình, chưa có sàn nhẹ)*; **giao nhầm hàng, thành quen** *(có điện thoại cầm tay, chưa có máy cứu thương bay)*; **bãi chiếu phim cho xe hơi** *(có màn hình, có xe hơi, chưa có chép ký ức)*; **máy giao hàng đậu nhầm ban công** *(có máy cứu thương bay)*
- ấm: chung tay dựng lại; quyên góp; dựng bia tưởng nhớ; cả phố đổi màu đèn *(có đèn điện)*; **con vật đi lạc được dắt về**; **trồng cây trước nhà**; **ngồi hiên nhà chào người đi qua** *(chưa có máy lạnh)*; **xúc tuyết hộ nhà bên** *(chưa có mái vòm)*; **nhờ hàng xóm trông con**; **hàng xóm mời dự lễ của nhà họ**; **góp quỹ giúp một nhà trong phố**; **cả phố ra dọn vỉa hè**; **nhà mới dọn tới, hàng xóm sang chào**; **cả phố thay nhau đi tuần**; **cả phố giữ một cái cây**; **bữa bánh kếp của trạm cứu hoả**; **hai nhà cắm hai biển bầu cử, vẫn mượn máy cắt cỏ** *(có thị trưởng và hội đồng thành phố)*; **đơn được trả lời**; **dựng nhà kho trong một ngày** *(có ván lợp gỗ, chưa có khung sắt)*; **cả nhóm khâu chung một tấm chăn** *(có khung cửi, chưa có máy dệt)*; **cuối đông chia nhau kho ngô** *(có cái cày, chưa có đồ hộp)*; **luống rêu đầu tiên nảy lá** *(có vườn rêu lọc khí)*; **đêm cả khu tắt đèn** *(có mái vòm)*
- thường: dọn hiện trường; tin đồn lan; **khu cũ thành chỗ sang**; **viết đơn kiến nghị**
- căng: trộm đột nhập; phóng hoả; bắt người; buôn lậu *(có sổ kép)*; đâm xe; cháy nhà; chữa cháy; ngã xuống sông *(chưa có mái vòm)*; sương nuốt một con phố *(có than đá)*; **tiền nhà tăng**; **quỹ khu phố bị rút ruột**; **hàng xóm ồn**; **rác ứ sau nhà**; **đơn bị bỏ quên**; **phiên họp xin xây cao hơn** *(có phân khu)*
- buồn: án mạng; bắt nhầm; cháy lan cả dãy; sập nhà

### Thành phố: 84 loại, 37 vui ấm
- vui: xây công trình lớn; diễu hành ngày lễ; thi tài; một đoạn phim lan khắp phố *(có điện thoại cầm tay)*; **chợ đời đi lên**; **mở đường buôn với nơi xa**; **một người thường ra ứng cử** *(có thị trưởng và hội đồng thành phố)*; **hứa trước đám đông**; **cuối năm quỹ dư**; **giảm thuế**; **bỏ một luật cũ**; **đoàn khách phương xa ghé**; **người của năm**; **sinh nhật thành phố**; **người trẻ nhất vào hội đồng**; **hội đồng họp mở, mỗi người nói hai phút** *(có thị trưởng và hội đồng thành phố)*; **cắt băng khánh thành** *(có máy in)*; **cả thị trấn góp đồng đúc chuông** *(có lò rèn, chưa có xưởng máy)*; **tàu về bến sau nửa năm** *(có cánh buồm, chưa có tàu hơi nước)*; **sao chổi treo trên tháp nhà thờ** *(chưa có điện báo)*; **họp thị trấn trong nhà thờ** *(có họp thị trấn)*; **đọc tuyên bố tự lập giữa quảng trường** *(có thuế của vua trên giấy và trà, có tờ rơi không ký tên)*; **lễ ban phước đoàn tàu cá** *(có đèn điện, chưa có mái vòm)*; **chuyến tàu đầu tiên vào ga** *(có đường ray, chưa có xe hơi)*; **pháo hoa mồng 4 tháng 7** *(có ngày lễ cả thành phố nghỉ)*; **đếm ngược đêm giao thừa** *(có đèn điện)*; **giải chạy tháng Tư** *(có đèn giao thông, chưa có sàn nhẹ)*; **cái bánh táo to nhất vùng** *(có siêu thị, chưa có tháp rau)*; **ngắm mưa sao qua vòm** *(có mái vòm)*; **mưa theo lịch, ai cũng ra tắm** *(có mưa theo lịch)*
- ấm: ngày Tưởng niệm *(có ngày lễ cả thành phố nghỉ)*; **hai phe bắt tay**; **cứu trợ người thất nghiệp**; **lễ tuyên thệ thành công dân** *(có thị trưởng và hội đồng thành phố)*; **đoàn người đi bộ đòi quyền bầu** *(có lá phiếu kín, chưa có ai cũng được bầu)*; **đêm đầu hải đăng sáng** *(có hải đăng, chưa có điện báo)*; **người Wampanoag lấy lại đất bên suối cá trích** *(có thị trưởng và hội đồng thành phố, chưa có giao ước với người Wampanoag)*
- thường: mưa lớn *(chưa có mái vòm)*; mất nguồn sáng *(có đèn khí)*; bầu thị trưởng và hội đồng *(có thị trưởng và hội đồng thành phố)*; một cỗ máy xin có tên *(có máy giúp việc)*; **người nơi khác tới tìm việc**; **tới kỳ chọn người đứng đầu**; **tranh luận giữa quảng trường**; **đếm sổ dân, năm nay ít trẻ**; **dân bỏ phiếu vay tiền xây trường** *(có lá phiếu kín)*; **thống đốc mới xuống tàu** *(có thống đốc của vua và hội đồng)*; **họp giữ giao ước với người Wampanoag** *(có giao ước với người Wampanoag)*; **người Wampanoag mang giao ước cũ ra toà** *(có xử có bồi thẩm đoàn, có báo in, chưa có giao ước với người Wampanoag)*; **chế độ nô lệ bị bãi bỏ** *(có nô lệ còn hợp pháp)*; **sương dày kín bến, còi sương rúc cả đêm** *(có hải đăng, chưa có mái vòm)*; **tuyết dày một đêm** *(chưa có mái vòm)*
- căng: giá tăng vọt; phiên xử có bồi thẩm đoàn; ngập *(chưa có mái vòm)*; đợt nắng gắt *(chưa có mái vòm)*; bão lớn *(chưa có mái vòm)*; đất rung; ra luật mới; biểu tình; bê bối vỡ lở *(có máy in)*; cắt tiền cứu hộ; tăng thuế nhà đất; đồng hồ thành phố bị vặn chậm *(có xưởng máy, có giờ của nhà máy)*; hụt khí thở *(có đồng hồ khí)*; **giá nhà sụt**; **cả phố đổ đi rút tiền** *(có nhà băng tiết kiệm)*; **bị nơi khác chặn hàng**; **hai người cùng cầm giấy bổ nhiệm của vua** *(có thống đốc của vua và hội đồng)*; **lời hứa bị lôi ra lại**; **phát quà lấy lòng**; **họp chia ngân sách**; **quỹ cạn**; **kiểm sổ, lòi ra chỗ hụt**; **gom chữ ký bãi nhiệm thị trưởng** *(có thị trưởng và hội đồng thành phố)*; **tàu mắc cạn ngoài mũi đá** *(có cánh buồm, chưa có hải đăng)*; **cả phố thôi uống trà đóng thuế** *(có thuế của vua trên giấy và trà)*; **đơn đòi tự do trước hội đồng** *(có nô lệ còn hợp pháp)*; **chuông báo lốc xoáy** *(chưa có mái vòm)*
- buồn: bệnh lây thành ổ; **vỡ nợ kéo theo nhau**; **chợ đời đi xuống**; **người trẻ bỏ đi nơi khác**; **thị trấn cắm cọc trên đất đã hứa không lấn** *(có giao ước với người Wampanoag)*

## Vấn đề và cách chữa
Cách nào cũng có tác dụng phụ đẩy ra vấn đề khác; người quyết không biết trước.

| Vấn đề | Cấp | Dân nói | Cách chữa |
|---|---|---|---|
| **Ít trẻ sinh ra** | thành phố | Lớp nhỏ nhất năm nay có mỗi bốn đứa. / {ai} đếm sổ: người mất nhiều hơn trẻ sinh. | mở nhà trẻ của thành phố; thưởng tiền khi sinh con; đêm khiêu vũ cho người độc thân; cha mẹ được về sớm; mời thợ nơi khác tới; nhận con nuôi; cưới là trọn đời (luật); hai ngày nghỉ mỗi tuần (luật) |
| **Đi lại lâu** | thành phố, chỗ làm, họ hàng | {ai} lại vào ca trễ vì kẹt ở đầu cầu. | bắc thêm một cây cầu; mở rộng đoạn tắc nhất; phà nhỏ đưa người qua sông; mở tuyến xe chung; vào ca lệch giờ nhau; thu tiền xe vào phố; dọn nhà lại gần chỗ làm; thuê dân đắp đường, đào kênh; kẻ lối bay trên mái; xe buýt vàng đón học trò; đào tuyến tàu điện ngầm; làm đường cao tốc xuyên phố |
| **Cứu tới trễ** | thành phố | Gọi rồi mà chờ mãi. / {ai} mất trước khi có người tới. | lập thêm trạm cứu người; người gác đêm biết sơ cứu; nhường lối cho người cứu; mỗi sáng có người gõ cửa; kẻ lối bay trên mái |
| **Thiếu chỗ ở** | thành phố, khu phố | {ai} ngủ trên ghế dài nhà bạn ba tháng nay. | cho xây cao hơn; mở phố mới ra đất trống; cho người ở trọ; thành phố xây nhà cho thuê rẻ; bán đất công; dắt nhau về ở với ông bà; người trẻ ở cùng người già; phá dãy nhà nát, xây lại; xây thêm một gian; xin suất khí để sinh con (luật) |
| **Tiền nhà quá cao** | thành phố, khu phố, họ hàng | Lương về tay trái, qua tay phải cho chủ nhà. | cho xây cao hơn; cho người ở trọ; thành phố xây nhà cho thuê rẻ; đặt trần tiền thuê; đánh thuế đất bỏ trống; dọn sang chỗ rẻ hơn; dắt nhau về ở với ông bà; người trẻ ở cùng người già; không ai bị từ chối nhà vì gốc gác (luật) |
| **Nhiều người không có việc** | thành phố, khu phố | {ai} đứng ở góc phố chờ người gọi việc từ bốn giờ sáng. | thuê dân đắp đường, đào kênh; miễn thuế gọi xưởng về; lớp dạy nghề buổi tối; tăng tiền đỡ người mất việc; góp vốn làm chung, chia đều; vay tiền xây sân vận động; mở hội chợ lớn mời cả nước; ai cũng được mở tiệm (luật) |
| **Thiếu người làm** | thành phố, chỗ làm | Một mình {ai} chạy hai việc. | lớp dạy nghề buổi tối; mời thợ nơi khác tới; trả lương cao hơn; dạy nghề, đổi năm năm làm; máy giúp việc dùng chung; làm công trả vé tàu (luật); giờ của nhà máy (luật); máy được có tên (luật) |
| **Hàng đắt** | thành phố | Vẫn cái giỏ ấy mà nay vơi một nửa. | kho dự trữ của thành phố; đặt giá trần; mở chợ nông dân cuối tuần; hạ giá; phải là dân thị trấn mới được mở tiệm (luật) |
| **Bệnh nhiều** | thành phố, trường học, chỗ làm | Nhà nào cũng có tiếng ho. | khơi giếng, đào rãnh; đóng cửa quán, trường khi có dịch; khám không lấy tiền; bữa trưa ở trường; tặng mỗi khu một vườn rêu; ai cũng có bảo hiểm y tế (luật) |
| **Trộm cắp, đánh nhau** | thành phố, khu phố | {ai} giờ cài cửa hai lần. | thắp đèn dọc phố; thêm người tuần; nhà văn hoá có sân bóng rổ; quán phải đóng sớm; lập hội chủ nhà; chuông chín giờ (luật); cấm rượu (luật); xử có bồi thẩm đoàn (luật); mọi thứ đều được ghi lại (luật); ký ức làm chứng (luật) |
| **Cháy nhiều** | thành phố, khu phố | Lại khói ở cuối phố. | mỗi phố một đội chuyền xô; bắt xây bằng gạch; lập trạm chữa cháy; thùng cát ở mỗi góc phố; người đi soi bếp và dây; chuông chín giờ (luật) |
| **Tai nạn trên đường** | thành phố, khu phố | {ai} dắt con qua đường mà run. | mở rộng đoạn tắc nhất; mở tuyến xe chung; thắp đèn dọc phố; quán phải đóng sớm; đội dìu người say về; trong phố phải đi chậm; người dắt trẻ qua đường; cấm rượu (luật); say thì không cầm lái (luật) |
| **Quỹ thành phố cạn** | thành phố | Đèn toà nhà lớn tắt bớt cho đỡ tốn. | thu tiền xe vào phố; đánh thuế đất bỏ trống; tăng thuế; bớt người ăn lương thành phố; mở xổ số; bán đất công; treo sổ quỹ ngoài cửa; thuế nặng hơn cho nhà giàu; mở hội chợ lớn mời cả nước; thuế của vua trên giấy và trà (luật); vạch đỏ trên bản đồ (luật); trường sống bằng thuế nhà đất (luật); mọi thứ đều được ghi lại (luật); hơi thở là tiền (luật) |
| **Nhà túng** | họ hàng | {ai} đếm lại tiền lần thứ ba, vẫn vậy. | cho người ở trọ; dọn sang chỗ rẻ hơn; tăng tiền đỡ người mất việc; vay để qua cơn túng; dắt nhau về ở với ông bà; lập quỹ tín dụng của khu phố; bếp và kho thực phẩm miễn phí; không trả nợ thì vào tù (luật); lương tối thiểu (luật); ai cũng có bảo hiểm y tế (luật); được vỡ nợ mà làm lại (luật); già thì có lương hưu (luật) |
| **Quán vắng** | chợ, siêu thị | Cả chiều chỉ có con mèo ghé. | mở chợ nông dân cuối tuần; hạ giá; mở cửa tới khuya; ngày ăn thử; sửa mặt tiệm; cứu phố chính; phải là dân thị trấn mới được mở tiệm (luật); ai cũng được mở tiệm (luật) |
| **Lớp quá đông** | trường học, thành phố | Ba đứa một bàn, đứa giữa viết bằng khuỷu tay. | dựng lớp học tạm trong sân; xây trường mới; mời người già đứng lớp; hỏi dân xin thêm tiền cho trường; trường sống bằng thuế nhà đất (luật) |
| **Trẻ bỏ học** | trường học | Bàn của {ai} trống hai tuần rồi. | dạy nghề, đổi năm năm làm; nhà văn hoá có sân bóng rổ; xây trường mới; bữa trưa ở trường; ghép đôi bạn học; xe buýt vàng đón học trò; hỏi dân xin thêm tiền cho trường; mở thư viện khu phố; trẻ con không được đi làm (luật) |
| **Chỗ làm nguy hiểm** | chỗ làm | {ai} giơ bàn tay ba ngón, cười. | che máy lại; chuông nghỉ giữa ca; người đi soi từng xưởng; trẻ con không được đi làm (luật); được lập hội thợ (luật) |
| **Thợ oán chủ** | chỗ làm | Chủ vào là cả xưởng im. | cha mẹ được về sớm; trả lương cao hơn; chuông nghỉ giữa ca; chủ ăn cùng bàn với thợ; thợ có ghế trong ban chủ; lương tối thiểu (luật); được lập hội thợ (luật); hai ngày nghỉ mỗi tuần (luật) |
| **Dân oán, chia phe** | thành phố | {ai} không ngồi cùng bàn với em rể nữa. | bữa tiệc chung hai phe; treo sổ quỹ ngoài cửa; chia ghế cho cả hai phe; nhờ người quen phân xử; đêm đổi ký ức; dựng tượng đài bằng tiền góp; vay tiền xây sân vận động; giao ước với người Wampanoag (luật); chủ nhật phải tới nhà thờ (luật); ai cũng được bầu (luật); thị trưởng không quá hai nhiệm kỳ (luật); ngày lễ cả thành phố nghỉ (luật); quyền được quên (luật); máy được có tên (luật) |
| **Người già một mình** | thành phố, khu phố | Ba ngày sau mới có người biết {ai} ngã. | người gác đêm biết sơ cứu; mời người già đứng lớp; nhà sinh hoạt cho người già; người trẻ ở cùng người già; mỗi sáng có người gõ cửa; đêm đổi ký ức; máy giúp việc dùng chung; mở thư viện khu phố; đội xúc tuyết cho nhà người già; hạ đường cao tốc, trả lại công viên; ngày lễ cả thành phố nghỉ (luật); già thì có lương hưu (luật); bản lưu là người nhà (luật) |
| **Khói và khí bẩn** | thành phố, khu phố | Áo trắng phơi sáng, chiều thành xám. | thu tiền xe vào phố; trong phố phải đi chậm; người đi soi từng xưởng; xây ống khói cao hơn; dời xưởng ra rìa; trồng dải cây quanh phố; tặng mỗi khu một vườn rêu; đào tuyến tàu điện ngầm; hạ đường cao tốc, trả lại công viên; phân khu (luật); hơi thở là tiền (luật) |
| **Nhà cũ nát** | thành phố, khu phố | Ban công nhà {ai} rơi lúc nửa đêm. | đánh thuế đất bỏ trống; sửa mặt tiệm; cho vay tiền sửa nhà; phá dãy nhà nát, xây lại; cho thuê rẻ nhà cũ để làm xưởng vẽ; người đi soi bếp và dây; lập hội chủ nhà; cứu phố chính; phân khu (luật) |
| **Giàu nghèo cách xa** | thành phố | Một nhà đốt đèn cả đêm, một phố tối om. | thành phố xây nhà cho thuê rẻ; khám không lấy tiền; thợ có ghế trong ban chủ; thuế nặng hơn cho nhà giàu; góp vốn làm chung, chia đều; bếp và kho thực phẩm miễn phí; không ai bị từ chối nhà vì gốc gác (luật); ai cũng được bầu (luật); lương tối thiểu (luật) |
| **Mong con mà chưa có** | họ hàng | {ai} vẫn giữ cái nôi trong kho. | đêm khiêu vũ cho người độc thân; đi thầy chữa; nhận con nuôi |
| **Cả nhà hay cãi nhau** | họ hàng | Nhà {ai} lại đóng cửa sầm. | xây thêm một gian; dán giấy phân việc nhà; nhờ người quen phân xử; cấm rượu (luật); được ly hôn (luật) |

Tác dụng phụ đổ vào đâu nhiều nhất: nhà túng 56, dân oán, chia phe 51, hàng đắt 30, tiền nhà quá cao 24, người già một mình 22, bệnh nhiều 20. **Còn lệch**: hai vấn đề đầu nhận gần một phần ba, vì đòn bẩy `calm`, `living`, `tax` là chỗ dễ viết nhất.

Mười cách chữa đáng xem khi hỏng:
- **Bắc thêm một cây cầu**: đường thông thì thêm người mua xe, vài năm sau lại đông.
- **Đặt trần tiền thuê**: chủ nhà thôi sửa mái, thôi xây thêm.
- **Mở nhà trẻ của thành phố**: thuế nhích lên, trẻ gửi chung thì lây bệnh cho nhau.
- **Quán phải đóng sớm**: đúng giờ đóng cửa thì cả phố cùng say ra đường.
- **Thêm người tuần**: bắt nhiều hơn, kể cả bắt nhầm.
- **Trồng dải cây quanh phố**: mười năm sau đẹp quá, người trồng không thuê nổi nhà ở đó.
- **Đặt giá trần**: hàng biến khỏi sạp, hiện ra ở cửa sau.
- **Cho thuê rẻ nhà cũ để làm xưởng vẽ**: vui được mười năm thì hết rẻ.
- **Phá dãy nhà nát, xây lại**: người ở đó cả đời được phát một tờ giấy.
- **Lập quỹ tín dụng của khu phố**: người giữ quỹ là người cả phố tin nhất, cho tới hôm đó.

## Phát minh: một mạng liền từ thuộc địa tới tương lai
`a / b` là có một trong hai cũng được. 55/98 món có từ hai đường ghép trở lên nên mỗi thành phố đi một lối. Sâu nhất 7 bậc. Không món nào nhảy cóc quá một chặng; lĩnh vực nào cũng có món ở cả năm chặng, vì nhãn thời kỳ tính theo đó.

- **Cổ chai**: thiếu lò thuỷ tinh, bình điện, máy phát điện thì không có tương lai. Tôi để vậy: các món này đều vừa sức (6 tới 8 lần thử), và một thành phố kẹt ở đó là chuyện đáng xem. Nếu phép đo 8 của `civic` cho quá nhiều seed kẹt thì mở thêm đường ở đây.
- **Có sẵn từ đầu**: lò rèn, bánh xe, cánh buồm, cái cày, khung cửi, nến, thuốc lá cây, chữ viết, giếng chung, ngựa, người rao, ván lợp gỗ, thầy thợ và học việc, rượu táo, cối nước, bánh răng gỗ, nồi chưng, xà phòng, sổ kép.
- **Dồn hết phát minh tới hiện đại thì ra đúng thành phố hiện đại của `sim`**: chi tiêu cần 0,63, được 0,69; nguy cơ cháy cần 0,67, được 0,72; tài chữa bệnh cần 2,25, được 2,21; ý muốn có con cần 0,65, được 0,70; sức sống cần 1,00, được 0,95.
- **"Ít trẻ sinh" không cần ai gán**: ý muốn có con giảm dần vì chính những món có ích (chủng ngừa, đèn điện, nhà máy, quỹ hưu, màn hình).

### Thuộc địa
| Phát minh | Lĩnh vực | Ghép từ | Thấy trên phố | Mặt trái |
|---|---|---|---|---|
| **Cối xay gió** | sức máy | cối nước, bánh răng gỗ + cánh buồm | cối gỗ xám, bốn cánh vải quay theo gió | Người xay tay mất việc, thợ dễ bị dây đai quấn. |
| **Xưởng cưa chạy nước** | sức máy | cối nước, bánh răng gỗ + lò rèn | nhà sàn bên đập nước, đống ván vàng | Rừng lùi xa thị trấn thêm một dặm mỗi mùa. |
| **Ngô, đậu, bí trồng chung** | ăn uống | cái cày + thuốc lá cây | thân ngô làm giàn cho đậu, lá bí che gốc | Thị trấn no lên thì đòi thêm đất. |
| **Đồng hồ tháp nhà thờ** | tay nghề | cối nước, bánh răng gỗ + lò rèn | mặt kim trên tháp trắng, chuông đánh giờ | Từ nay ai cũng biết mình trễ. |
| **Gạch nung** | nhà cửa | lò rèn + ván lợp gỗ | tường đỏ xen giữa nhà ván | Nhà chắc hơn, xây đắt hơn, người nghèo ở lại nhà ván. |
| **Lò sưởi sắt** | nhà cửa | lò rèn + gạch nung / ván lợp gỗ | hộp sắt giữa phòng, ấm nước reo bên trên | Nhà ấm nên đóng kín cửa, một người ho là cả nhà ho. |
| **Bơm tay chữa cháy** | sức máy | giếng chung + cối nước, bánh răng gỗ | xe bơm có hai cần dài, tám người đẩy | Hai đội bơm đua nhau tới trước, có hôm quên cả đám cháy. |
| **Cột thu lôi** | sức máy | lò rèn + lò thuỷ tinh | que sắt trên nóc, dây chạy xuống đất | Nửa thị trấn bảo đó là chống lại ý trời. |
| **Lò thuỷ tinh** | tay nghề | lò rèn + nến / nồi chưng | ô cửa kính nhỏ hắt nắng | Cửa sáng thì trộm cũng nhìn thấy trong nhà. |
| **Đèn dầu đầu phố** | nhà cửa | nến + lò thuỷ tinh | đốm vàng ở ngã tư, người vác thang | Người đi thắp đèn biết ai về khuya. |
| **Giấy** | tin tức | khung cửi + cối xay gió / cối nước, bánh răng gỗ | giấy phơi như áo trên dây | Giẻ rách bỗng có giá, người bới rác đông lên. |
| **Kính hai tròng** | chữa bệnh | lò thuỷ tinh + chữ viết | cụ già ngẩng lên cúi xuống, thử cả hai nửa mắt kính | Người già lại đọc được giấy nợ cũ. |
| **Máy in**, thay dần người rao | tin tức | giấy + cối nước, bánh răng gỗ / lò rèn + chữ viết | giấy dán kín tường, người đứng đọc | Ai cũng in được điều mình nghĩ, kể cả điều sai. |
| **Cuốn lịch treo bếp** | tin tức | máy in | cuốn lịch móc dây cạnh bếp, lề ghi kín | Cả thị trấn gieo hạt cùng một ngày vì một câu đùa. |
| **Thư viện góp sách** | tin tức | máy in + thầy thợ và học việc | tủ sách có khoá ở phòng sau quán | Đọc rồi thì hay cãi. |
| **Xe hàng mui vải** | đi lại | ngựa + bánh xe | thùng xe cong như thuyền, mui trắng, bốn ngựa | Xe chở nặng hơn, đường mau hỏng. |
| **Đường trạm thư** | cách trị | ngựa + chữ viết | cột dặm đá, người cưỡi ngựa đeo túi | Thư tới thì tin xấu cũng tới. |
| **Thuyền buồm hai cột** | đi lại | cánh buồm + lò rèn | hai cột buồm nghiêng, chạy sát gió | Tàu chở cả hàng lẫn bệnh. |
| **Hải đăng** | cách trị | gạch nung + đèn dầu đầu phố | tháp đá ngoài mũi, một vệt sáng quét | Một người phải thức mỗi đêm suốt đời. |
| **Cầu gỗ có mái** | đi lại | bánh xe + xưởng cưa chạy nước / lò rèn | cầu gỗ lợp mái như một căn nhà dài | Bên kia sông hết yên tĩnh. |
| **Chủng đậu** | chữa bệnh | thuốc lá cây | hàng người xắn tay áo, mặt lo | Có người ném đá vào cửa sổ nhà thầy thuốc. |
| **Nhà thương của thị trấn** | chữa bệnh | thuốc lá cây + sổ kép / thầy thợ và học việc | nhà gạch dài, cửa sổ mở, giường kê hàng | Người nghèo được chữa, người giàu đòi phòng riêng. |
| **Bản khế ước của dân** | cách trị | chữ viết + thầy thợ và học việc | tờ giấy chục chữ ký, có cả dấu thập của người không biết chữ | Thống đốc nhớ mặt từng người đã ký. |
| **Tờ rơi không ký tên** | tin tức | chữ viết + máy in / thầy thợ và học việc | mảnh giấy nhét khe cửa | Tin đồn nay có chữ, khó cãi hơn. |
| **Máy cắt đinh** | tay nghề | lò rèn + cối nước, bánh răng gỗ | thùng đinh đầy tới miệng | Thợ rèn đinh cả đời nay ngồi nhìn cái máy. |

### Hơi nước
| Phát minh | Lĩnh vực | Ghép từ | Thấy trên phố | Mặt trái |
|---|---|---|---|---|
| **Than đá** | sức máy | lò rèn + lò sưởi sắt / bơm tay chữa cháy | miệng hầm và đống đen cao hơn nhà | Khói đen bám lên mọi thứ phơi ngoài dây. |
| **Máy hơi nước**, thay dần cối xay gió | sức máy | bơm tay chữa cháy / nồi chưng + than đá + cối nước, bánh răng gỗ / đồng hồ tháp nhà thờ | ống khói gạch, tiếng thở đều cả phố nghe | Một máy làm bằng mười người, mười người đi tìm việc. |
| **Khung sắt**, thay dần ván lợp gỗ | nhà cửa | lò rèn + than đá / máy cắt đinh | bộ khung sắt đứng trơ giữa phố | Nhà cao che mất nắng nhà thấp. |
| **Nhà khung gỗ mỏng** | nhà cửa | máy cắt đinh + xưởng cưa chạy nước | bộ xương gỗ trắng dựng xong trong ba ngày | Dựng nhanh, cháy cũng nhanh. |
| **Kênh đào** | đi lại | sổ kép + cầu gỗ có mái / xưởng cưa chạy nước | dải nước thẳng, ngựa kéo thuyền trên bờ | Người đào kênh tới đông, ở chật, rồi ở lại thành hàng xóm. |
| **Tàu hơi nước** | đi lại | máy hơi nước + thuyền buồm hai cột | hai guồng nước, ống khói cao, cờ đuôi nheo | Tàu đúng giờ nên người ta bắt đầu sốt ruột. |
| **Máy dệt** | tay nghề | máy hơi nước / cối xay gió + khung cửi | áo hoa rẻ tiền khắp phố | Thợ dệt tay mất việc. Vải rẻ vì bông do người bị bắt làm nô lệ hái ở nơi khác; trong xưởng có người biết, và viết lên báo. |
| **Xưởng máy**, thay dần thầy thợ và học việc | cách trị | máy hơi nước / cối xay gió + đồng hồ tháp nhà thờ | mái răng cưa, dòng người theo còi | Còi hú thay cho chuông. Cả hai vợ chồng cùng đi ca. |
| **Đèn khí**, thay dần đèn dầu đầu phố | nhà cửa | than đá + đèn dầu đầu phố / lò thuỷ tinh | cột đèn vàng, có người vác thang đi thắp | Đêm dài ra, quán đóng muộn hơn. |
| **Cống ngầm**, thay dần giếng chung | nhà cửa | gạch nung + bơm tay chữa cháy | đường xẻ rãnh, rồi nắp gang tròn | Cả thành phố bị đào lên hai năm. |
| **Chủng ngừa** | chữa bệnh | chủng đậu + nhà thương của thị trấn | hàng người vén tay áo trước nhà thuốc | Con sống nhiều hơn nên người ta sinh ít lại. |
| **Báo in** | tin tức | máy in + đường trạm thư / tờ rơi không ký tên | trẻ bán báo hô ở ngã tư | Chuyện một nhà thành chuyện cả phố. |
| **Bình điện** | sức máy | lò thuỷ tinh + cột thu lôi / nồi chưng + lò rèn | tia lửa nhỏ sau cửa lớp học | Trò nào cũng muốn sờ thử. |
| **Xe đạp** | đi lại | bánh xe + khung sắt | xe hai bánh len giữa xe ngựa | Con gái đi xa được, mẹ lo. |
| **Nhà băng tiết kiệm** | cách trị | sổ kép + báo in / bản khế ước của dân | nhà cột đá, cửa quay | Có chỗ gửi thì cũng có ngày rút cùng lúc. |
| **Thuốc ngủ khi mổ** | chữa bệnh | nồi chưng + nhà thương của thị trấn | người nằm yên, thầy mổ không còn phải đè | Hết sợ dao nên ai cũng xin mổ. |
| **Đồ hộp** | ăn uống | xà phòng / nồi chưng + lò thuỷ tinh / lò rèn | tháp hộp thiếc trong tủ kính | Có mẻ hỏng, cả dãy nhà đau bụng. |
| **Lá phiếu kín** | cách trị | bản khế ước của dân + máy in / tờ rơi không ký tên | hàng người trước hòm gỗ | Quán nào cũng cãi nhau chuyện bầu bán. |
| **Hội thợ** | cách trị | bản khế ước của dân / tờ rơi không ký tên + thầy thợ và học việc + máy hơi nước / xưởng máy / máy dệt | lá cờ nhỏ ở cổng xưởng | Bãi công một ngày thì cả phố thiếu hàng. |

### Điện, đường ray
| Phát minh | Lĩnh vực | Ghép từ | Thấy trên phố | Mặt trái |
|---|---|---|---|---|
| **Đường ray** | đi lại | máy hơi nước + khung sắt | ray sáng, vệt khói trắng vào ga | Người đi dễ thì người trẻ cũng đi dễ. |
| **Xe ngựa trên ray** | đi lại | xe hàng mui vải + đường ray | toa gỗ hai ngựa kéo, người bám bậc cửa | Phố có ray thì tiền nhà lên. |
| **Điện báo** | tin tức | bình điện + đường trạm thư / đồng hồ tháp nhà thờ | cột gỗ và dây chạy dọc phố | Tin xấu nay tới trong một phút. |
| **Máy phát điện** | sức máy | bình điện + máy hơi nước / cối xay gió | nhà máy đèn, dây toả ra bốn phía | Có điện thì đêm cũng làm việc được. |
| **Đèn điện**, thay dần nến | nhà cửa | lò thuỷ tinh + máy phát điện | ô cửa sáng trắng thay ánh nến | Trời tối mà không ai ngủ, cũng không ai đi ngủ sớm. |
| **Điện thoại** | tin tức | điện báo + máy phát điện / bình điện | dây vào từng nhà, buồng kính ở góc phố | Gọi được rồi nên ít ghé nhau. Cô tổng đài biết chuyện của cả phố. |
| **Thang máy** | nhà cửa | máy phát điện + khung sắt | nhà vượt lên trên ngọn cây | Ở chung một toà mà không biết tên nhau. |
| **Khung thép** | nhà cửa | khung sắt + thang máy + máy làm ra máy / đường ray | khung thép đứng trơ trên nóc phố, thợ đi trên dầm | Đất trung tâm đắt lên từng tầng, phố dưới chân tháp mất nắng. |
| **Tàu điện ngầm** | đi lại | đường ray + máy phát điện + cống ngầm | cầu thang đi xuống giữa vỉa hè, gió ấm phả lên | Đường bị đào lên ba năm. Gần ga thì tiền nhà lên. |
| **Đài phát thanh** | tin tức | điện báo + điện thoại / bình điện | cửa sổ mở, cùng một bài hát từ năm nhà | Tối nào cũng có người ngồi nhà nghe thay vì sang nhau. |
| **Máy làm ra máy** | tay nghề | máy cắt đinh / đồng hồ tháp nhà thờ + máy phát điện / máy hơi nước + khung sắt | hai cái bánh răng giống nhau như đúc | Thợ khéo tay nhất thành người đứng coi máy. |
| **Bột bón ruộng** | ăn uống | ngô, đậu, bí trồng chung + máy phát điện | bao trắng chất dọc bờ ruộng | Nước giếng gần ruộng có vị lạ. |
| **Máy soi xương** | chữa bệnh | máy phát điện + lò thuỷ tinh | tấm phim xanh treo trước cửa sổ | Người chờ soi đông hơn người ốm. |
| **Quỹ hưu và trợ cấp** | cách trị | nhà băng tiết kiệm + hội thợ / lá phiếu kín | toà nhà có ghế chờ và số thứ tự | Người đóng nhiều hỏi mãi vì sao. Già có quỹ nuôi thì cũng bớt cần đông con. |

### Hiện đại
| Phát minh | Lĩnh vực | Ghép từ | Thấy trên phố | Mặt trái |
|---|---|---|---|---|
| **Giờ chạy xe** | cách trị | đường ray / điện báo + đồng hồ tháp nhà thờ | bảng giờ có mái che | Trễ ba phút cũng có người than. |
| **Động cơ xăng** | sức máy | máy hơi nước + máy phát điện / đường ray | máy nhỏ nổ lạch bạch sau xưởng | Mùi xăng thay mùi ngựa. |
| **Xe hơi**, thay dần ngựa | đi lại | động cơ xăng + xe đạp / xe ngựa trên ray | chiếc xe nổ máy, chó đuổi theo | Mười năm sau đường lại chật. |
| **Xe buýt**, thay dần xe ngựa trên ray | đi lại | động cơ xăng + giờ chạy xe / xe ngựa trên ray | xe dài hai màu, trạm có mái | Xăng đắt lên một chút. |
| **Xe cứu thương** | chữa bệnh | xe hơi + điện thoại + nhà thương của thị trấn | xe trắng, đèn nháy trên nóc | Còi hú làm cả phố giật mình. |
| **Tủ lạnh** | nhà cửa | máy phát điện + xà phòng / đồ hộp | xe chở tủ lớn, cả phố ra xem | Không ai đi chợ mỗi sáng nữa. |
| **Siêu thị** | ăn uống | tủ lạnh + sổ kép + xe hơi | nhà thấp rộng, bãi xe, đèn trắng | Sạp nhỏ quanh đó tắt dần. |
| **Kháng sinh**, thay dần thuốc lá cây | chữa bệnh | chủng ngừa + kính hai tròng / nồi chưng + đèn điện / tủ lạnh | người hôm trước nằm cáng nay ngồi dậy | Dùng bừa thì vài năm sau bệnh lờn. |
| **Vách kính treo** | nhà cửa | khung thép + lò thuỷ tinh | tháp soi được cả mây | Nắng hắt từ mặt kính làm chảy yên xe đạp ở góc phố. |
| **Máy bay** | đi lại | động cơ xăng + xe đạp | bóng nhỏ lướt qua mái nhà, vệt trắng trên trời | Nhà gần đường băng phải dừng nói giữa câu. |
| **Đường cao tốc** | đi lại | xe hơi + khung sắt / khung thép | dải đường trên cột đi ngang tầm cửa sổ | Cắt đôi một khu phố. Vài năm sau lại kẹt như cũ. |
| **Máy lạnh** | nhà cửa | tủ lạnh + máy phát điện | hộp nhỏ giọt dưới bậu cửa sổ | Không ai ngồi hiên nữa. |
| **Trung tâm mua sắm** | ăn uống | siêu thị + xe hơi | khối nhà không cửa sổ giữa biển xe | Phố chính mất khách, từng tiệm một. |
| **Thẻ trả sau** | cách trị | nhà băng tiết kiệm + điện thoại / máy tính | miếng thẻ nhỏ ở mọi quầy | Mua hôm nay, lo tháng sau. |
| **Máy giặt** | nhà cửa | máy phát điện + xà phòng | thùng trắng sau cửa, dây phơi đầy sớm hơn | Rảnh tay thì đi làm, đi làm thì lại bận. |
| **Màn hình** | tin tức | điện thoại / điện báo + đèn điện | ánh xanh nhấp nháy sau rèm | Tối nào phố cũng vắng lúc tám giờ. |
| **Đèn giao thông** | đi lại | đèn điện + giờ chạy xe / xe hơi | ba màu ở ngã tư | Có người đứng chờ đèn đỏ lúc nửa đêm. |
| **Máy tính** | tin tức | điện thoại / điện báo + sổ kép / đồng hồ tháp nhà thờ + đèn điện / màn hình | phòng kính sáng xanh, không bóng người | Việc bàn giấy còn một nửa. |
| **Điện thoại cầm tay** | tin tức | điện thoại + máy tính + bình điện | ai cũng cúi đầu, mặt hắt sáng | Người ta nhìn tay nhiều hơn nhìn đường. |
| **Tấm hứng nắng** | sức máy | bình điện + máy tính / thang máy | mái nhà ánh lam | Nhà bị cây che thì đòi chặt cây. |
| **Máy quay góc phố** | cách trị | màn hình + máy tính / điện thoại cầm tay | mắt kính nhỏ trên cột đèn | Ai cũng đi thẳng lưng hơn. |
| **Nhựa** | tay nghề | than đá / động cơ xăng + đèn điện / tủ lạnh | chậu, ghế, dép đủ màu treo kín cửa tiệm | Không cái nào chịu hỏng, nên không có chỗ mà vứt. |

### Tương lai
| Phát minh | Lĩnh vực | Ghép từ | Thấy trên phố | Mặt trái |
|---|---|---|---|---|
| **Máy giúp việc** | nhà cửa | máy tính + máy giặt / điện thoại cầm tay | máy tròn xách giỏ đi sau cụ già | Có máy rồi, con cháu ghé thưa hơn. |
| **Xe tự lái**, thay dần đèn giao thông | đi lại | xe hơi + máy tính + máy quay góc phố / đèn giao thông | xe không người, ghế quay vào nhau | Tài xế tìm nghề khác. Xe trống vẫn chạy ngoài đường. |
| **Xe bay** | đi lại | xe tự lái / sàn nhẹ / máy bay + tấm hứng nắng | bóng nhỏ lướt trên mái, bãi đáp tròn | Tầng cao mất riêng tư. |
| **Máy cứu thương bay**, thay dần xe cứu thương | chữa bệnh | xe bay / máy giúp việc + xe cứu thương | máy trắng hạ thẳng xuống chỗ người nằm | Ai cũng gọi vì đứt tay. |
| **Mái vòm** | nhà cửa | khung sắt + lò thuỷ tinh + tấm hứng nắng / vách kính treo | vòm kính mọc dần từ rìa vào giữa | Không còn gió. Lũ trẻ hỏi gió là gì. |
| **Vườn rêu lọc khí** | ăn uống | mái vòm / tấm hứng nắng + ngô, đậu, bí trồng chung | tường xanh, người ngồi thở | Rêu bò sang cả tượng ông cố. |
| **Đồng hồ khí**, thay dần nhà băng tiết kiệm | cách trị | mái vòm / vườn rêu lọc khí + máy tính | vòng sáng nhỏ trên cổ tay | Từ nay ai cũng biết mình thở bao nhiêu. |
| **Chép ký ức**, thay dần báo in | tin tức | máy tính + kháng sinh / màn hình | quầy tối, người nhắm mắt mỉm cười | Kể chuyện thua đưa ký ức. |
| **Bản lưu** | chữa bệnh | chép ký ức + máy giúp việc | bóng sáng ngồi ở chiếc ghế cũ | Người mất không đi hẳn. Người sống không bước tiếp. |
| **Buồng ghép mô** | chữa bệnh | kháng sinh + máy tính | nhà trắng, người vào bằng xe lăn ra bằng chân | Người ta sống lâu, quỹ già phình lên. |
| **Tháp rau**, thay dần siêu thị | ăn uống | thang máy + vườn rêu lọc khí / tấm hứng nắng | tháp kính tầng tầng xanh | Ruộng ngoài thành bỏ hoang. |
| **Nhà tự mọc** | nhà cửa | buồng ghép mô / nhựa + vườn rêu lọc khí | tường cong lớn dần theo mùa | Nhà không chịu dừng, lấn sang hàng xóm. |
| **Mưa theo lịch** | nhà cửa | mái vòm / tấm hứng nắng + vườn rêu lọc khí + giờ chạy xe | màn mưa vuông vức đi qua từng khu | Hai phe cãi nhau xem mưa ngày nào. |
| **Sàn nhẹ** | sức máy | mái vòm / máy tính + máy phát điện | người khuân thùng to như khuân gối | Ở lâu thì xương yếu. |
| **Gương đổi mắt** | cách trị | chép ký ức + báo in | hai người đeo hai mặt gương ngồi đối nhau | Không ai còn chắc mình đúng, họp mãi không xong. |
| **Phòng ấp con** | chữa bệnh | buồng ghép mô / máy giúp việc + kháng sinh + máy giặt | dãy cửa sổ hồng ấm, người áp tay lên kính | Có con dễ, có người bế thì không. |
| **Máy in đồ** | tay nghề | máy tính + nhựa | khung máy sáng sau cửa sổ, vật lớn dần | Tiệm nhỏ vắng khách, phòng nào cũng đầy đồ in thử. |
| **Dây siêu bền** | sức máy | nhựa + sàn nhẹ / máy in đồ | ba sợi dây chụm lên trời, buồng sáng leo từng quãng | Có người lên rồi không về, nhà ở dưới để đèn suốt đêm. |

## Luật: ban hành và bãi bỏ
Dấu ● là có sẵn khi bắt đầu ở thời đó. Nền ở nước Mỹ: xem [thoi-dau.md](thoi-dau.md) và [my-hoa.md](my-hoa.md).

| Luật | Nói gì | ● | Ai đòi | Ai chống | Bãi bỏ khi |
|---|---|---|---|---|---|
| **Nô lệ còn hợp pháp** | Người bị bắt từ châu Phi, và cả người bản địa bị bắt trong cuộc chiến năm 1675, phải làm không công, bị mua bán như đồ vật. Con sinh ra cũng bị giữ theo mẹ. Luật này sai, và có trong thị trấn từ ngày đầu | thuộc địa | nhà giàu, người ăn lương thành phố | người mộ đạo, người có học, nhà nghèo | người bị bắt làm nô lệ viết đơn, kiện ra toà, bỏ trốn, dành tiền chuộc nhau; dân ký tên theo; chậm nhất năm 83 phải bỏ |
| **Giao ước với người Wampanoag** | Đất quanh suối cá trích là của họ. Không ai được bán, được xây hay chặt cây ở đó nếu tất cả họ chưa đồng ý | thuộc địa | người mộ đạo, người có học | nhà giàu, chủ, người mới tới | thiếu đất, thị trấn xây lấn qua vạch; đời sau toà buộc trả lại một phần |
| **Chủ nhật phải tới nhà thờ** | Không buôn bán, không chơi bóng, không cười to trong ngày Chủ nhật | thuộc địa | người mộ đạo, người già | người hay uống, người trẻ, người mới tới | người theo nhà thờ khác dọn tới đông hơn một phần ba |
| **Làm công trả vé tàu** | Không có tiền qua biển thì ký giấy làm không công bảy năm | thuộc địa | chủ, nhà giàu | người mới tới, người trẻ | vé tàu rẻ đi, không ai chịu ký nữa |
| **Cưới là trọn đời** | Không ai được bỏ vợ bỏ chồng | thuộc địa | người mộ đạo, người già | người trẻ, người chưa có đôi | nhiều nhà rạn nứt mà không ra được, có người trốn đi |
| **Phải là dân thị trấn mới được mở tiệm** | Đóng tiền, tuyên thệ với thị trấn, rồi mới được buôn bán | thuộc địa | chủ, người già | người mới tới, người thất nghiệp | thiếu người làm kéo dài hai năm |
| **Không trả nợ thì vào tù** | Nợ mà không trả nổi thì ngồi tù tới khi có người trả thay | thuộc địa | nhà giàu, chủ | nhà nghèo, thợ | nhà giam chật mà nợ vẫn không ai trả |
| **Chuông chín giờ** | Chuông đêm vang thì phải che bếp, về nhà | thuộc địa | người già, người mộ đạo | người hay uống, người trẻ | có đèn đường và hai năm không cháy lớn |
| **Thuế của vua trên giấy và trà** | Tờ báo, lá bài, gói trà nào cũng phải có dấu của vua | chưa nơi nào | người ăn lương thành phố | chủ, người có học, thợ | dân không chịu mua, rồi thành phố thôi nhận lệnh của vua |
| **Phân khu** | Chỗ nào chỉ được xây nhà một hộ, chỗ nào được xây cao, tháp phải thụt bậc | hiện đại, tương lai | người có nhà, cha mẹ | người thuê nhà, người trẻ | thiếu nhà ba năm liền, dân kéo tới họp xin xây cao |
| **Vạch đỏ trên bản đồ** | Nhà băng không cho vay ở những khu bị gạch đỏ, vì người ở đó là ai chứ không vì nhà xấu hay tốt | chưa nơi nào | nhà giàu, chủ cho thuê | nhà nghèo, người mới tới, người có học | người bị từ chối kiện và xuống đường nhiều năm; luật nhà ở công bằng thay nó |
| **Không ai bị từ chối nhà vì gốc gác** | Cấm chọn người thuê, người mua, người vay theo gốc gác | hiện đại, tương lai | người thuê nhà, người mới tới | chủ cho thuê | không ai dám bãi bỏ |
| **Cấm rượu** | Không ai được nấu, chở hay bán rượu | chưa nơi nào | người mộ đạo, cha mẹ | người hay uống, chủ | quỹ cạn, và quán ngầm nhiều hơn quán cũ |
| **Ai cũng được bầu** | Phụ nữ, người không có đất, người mọi gốc gác đều có phiếu | hiện đại, tương lai | thợ, người có học, người trẻ | nhà giàu, người ăn lương thành phố | không ai dám bãi bỏ |
| **Trường sống bằng thuế nhà đất** | Khu nào nộp nhiều thì trường khu ấy nhiều tiền | hiện đại | người có nhà, cha mẹ | người thuê nhà, nhà nghèo | hội đồng trường bị kiện vì hai trường cách nhau một con phố mà khác hẳn nhau |
| **Lương tối thiểu** | Không ai được trả dưới mức này | hiện đại | thợ, nhà nghèo, người trẻ | chủ, người có nhà | nhiều tiệm nhỏ đóng cửa cùng lúc |
| **Ai cũng có bảo hiểm y tế** | Ốm thì chữa trước, tiền thành phố lo | tương lai | nhà nghèo, cha mẹ, người già | nhà giàu, chủ | quỹ cạn hai năm liền |
| **Thị trưởng không quá hai nhiệm kỳ** | Làm đủ tám năm thì về làm hàng xóm | hiện đại | người có học, người trẻ | người ăn lương thành phố | chưa ai bãi bỏ |
| **Ngày lễ cả thành phố nghỉ** | Lễ Tạ ơn, mồng 4 tháng 7, Ngày Tưởng niệm: xưởng tắt máy | hiện đại, tương lai | thợ, cha mẹ, người mộ đạo | chủ | không ai dám bãi bỏ |
| **Giờ của nhà máy** | Còi hú là vào ca, trễ là trừ lương | chưa nơi nào | chủ | thợ, cha mẹ | hội thợ thắng một cuộc bãi công |
| **Trẻ con không được đi làm** | Dưới mười bốn tuổi phải tới trường | hiện đại, tương lai | cha mẹ, người có học | chủ, nhà nghèo | không ai dám bãi bỏ |
| **Được lập hội thợ** | Thợ họp lại và mặc cả lương | chưa nơi nào | thợ | chủ, nhà giàu | người đứng đầu hội ăn chặn, dân chán |
| **Xử có bồi thẩm đoàn** | Mười hai người dân nghe bằng chứng rồi mới được kết tội | thuộc địa, hiện đại, tương lai | người có học | người ăn lương thành phố | máy quay và ký ức làm nhân chứng thành thừa |
| **Được ly hôn** | Không ở được với nhau thì thôi | hiện đại, tương lai | người trẻ, người chưa có đôi | người mộ đạo, người già | chưa thấy ai bãi bỏ |
| **Được vỡ nợ mà làm lại** | Trả hết thứ đang có thì xoá nợ | hiện đại | nhà nghèo, người thất nghiệp | nhà giàu | quá nhiều người vay rồi bỏ |
| **Ai cũng được mở tiệm** | Bỏ giấy phép của thị trấn | chưa nơi nào | người mới tới, người thất nghiệp | chủ, người già | hàng dởm làm nhiều người ốm |
| **Hai ngày nghỉ mỗi tuần** | Xưởng phải tắt máy cuối tuần | hiện đại | thợ, cha mẹ, người mộ đạo | chủ | chợ đời xuống, chủ xin bỏ |
| **Say thì không cầm lái** | Bắt được là mất xe một mùa | hiện đại, tương lai | cha mẹ, người già | người hay uống, người đi xe | xe tự lái làm luật thành thừa |
| **Mọi thứ đều được ghi lại** | Ai cũng xem được sổ của thành phố | hiện đại | người có học, người trẻ | người ăn lương thành phố, nhà giàu | bí mật của người thường bị lôi ra quá nhiều |
| **Già thì có lương hưu** | Quá tuổi thì quỹ nuôi | hiện đại, tương lai | người già, thợ | người trẻ, chủ | dân già quá, quỹ cạn hai năm liền |
| **Quyền được quên** | Xin xoá một chuyện cũ khỏi sổ | tương lai | người chưa có đôi, người trẻ | người có học, người ăn lương thành phố | kẻ có tội xoá sạch dấu |
| **Hơi thở là tiền** | Tiền tính bằng giờ thở | tương lai | người ăn lương thành phố, nhà giàu | nhà nghèo, cha mẹ | vườn rêu đủ cho mọi người |
| **Xin suất khí để sinh con** | Mỗi đứa trẻ cần một suất | tương lai | người ăn lương thành phố | cha mẹ, người trẻ | đếm sổ thấy ít trẻ hai năm liền |
| **Máy được có tên** | Máy làm đủ mười năm thì có quyền | tương lai | người trẻ, người có học | thợ, người mộ đạo | một cỗ máy làm người bị thương |
| **Bản lưu là người nhà** | Người mất có bản lưu thì vẫn giữ nhà | tương lai | người già, nhà giàu | người trẻ, người thuê nhà | thiếu nhà mà nửa phố là người đã mất |
| **Ký ức làm chứng** | Toà được xem ký ức | tương lai | cha mẹ, người già | người chưa có đôi, người trẻ | một ký ức bị sửa làm người oan ngồi tù |

**Luật bị bỏ thì thôi tác dụng, nhưng hậu quả còn lại.** Khu từng bị gạch đỏ vẫn cũ nát thêm mấy chục năm; câu kể thêm "hồi còn vạch đỏ". Ba luật có cờ riêng: *nô lệ* và *giao ước* chỉ có sẵn, không phe nào đề xuất được; *nô lệ*, *thuế của vua*, *vạch đỏ* bỏ rồi thì không quay lại.

| Kiểu cai trị | Cần ý tưởng | Ai ưa | Ai ghét | Mất khi |
|---|---|---|---|---|
| **Thống đốc của vua và hội đồng** | có sẵn | nhà giàu, người ăn lương thành phố | thợ, người có học | dân thôi trả thuế của vua, rồi đọc tuyên bố tự lập. |
| **Họp thị trấn** | bản khế ước của dân | chủ, người có nhà | người mới tới, nhà nghèo | chỉ đàn ông có đất được giơ tay, người không có phiếu xuống đường. |
| **Thị trưởng và hội đồng thành phố** | lá phiếu kín | thợ, người trẻ, người có học | nhà giàu, người mộ đạo | ba lần liền dân bầu người thất hứa. |
| **Bốc thăm, có máy khuyên** | lá phiếu kín + máy tính | người có học, nhà nghèo | nhà giàu, người ăn lương thành phố | ba năm liền rút trúng người không muốn làm. |

## Loại riêng của từng thời
- **Thuộc địa, 40 loại**: ngồi hiên nhà chào người đi qua; hai trường thi đấu; mặc cả tới cùng; hai người cùng cầm giấy bổ nhiệm của vua; chuyện bên giếng; người rao đọc nhầm tin; người hát dạo tới quán trọ; cả thị trấn bóc ngô chung; con lợn sổng giữa chợ; đấu vật giữa bãi cỏ chung; dựng nhà kho trong một ngày; cả nhóm khâu chung một tấm chăn; đêm kể chuyện ma biển; đứa trẻ đọc được chữ đầu tiên; vẽ bậy ở lề sổ nhà thờ; thư bên kia biển tới sau bốn tháng; ngày đầu học việc ở nhà thầy thợ; cả thị trấn góp đồng đúc chuông; tập cưỡi ngựa, ngã lên ngã xuống; mẻ rượu táo đầu mùa; soi giếng tìm người thương; tàu về bến sau nửa năm; tàu mắc cạn ngoài mũi đá; đêm đầu hải đăng sáng; cuối đông chia nhau kho ngô; bị đọc tên giữa nhà thờ; ngủ gật trong nhà thờ; sao chổi treo trên tháp nhà thờ; thống đốc mới xuống tàu; họp thị trấn trong nhà thờ; cả phố thôi uống trà đóng thuế; đọc tuyên bố tự lập giữa quảng trường; họp giữ giao ước với người Wampanoag; phiên chợ bên cửa sông; thị trấn cắm cọc trên đất đã hứa không lấn; đơn đòi tự do trước hội đồng; kiện ra toà, giành lại tự do; trốn khỏi nơi giữ mình làm nô lệ; dành tiền nhiều năm để chuộc người nhà; chế độ nô lệ bị bãi bỏ.
- **Hiện đại, 20 loại**: hoá đơn bệnh viện về sau khi khỏi bệnh; đồng hồ thành phố bị vặn chậm; mất việc là mất luôn bảo hiểm; lễ ban phước đoàn tàu cá; kê ghế giữ chỗ đậu xe vừa xúc tuyết; còi tan ca, cả phố đổ ra; gọi nhầm số, nói chuyện nửa giờ; cả phố xem trận chung kết; lạc nhau trong siêu thị; cắt phiếu giảm giá, tới nơi thì hết hạn; chiếc xe đầu tiên của nhà; tập lái xe với người nhà; buổi gặp thầy cô; nhắn nhầm vào nhóm phụ huynh; tiệc cuối năm ở công ty; cả nhà lái xe đi chơi xa; chờ đèn đỏ giữa phố không người; trú mưa chung một mái; chụp ảnh cưới giữa phố; bãi chiếu phim cho xe hơi.
- **Tương lai, 22 loại**: hụt khí thở; bán một ký ức; bản lưu của người mất tỉnh dậy; một cỗ máy xin có tên; ngắm mưa sao qua vòm; trưa nhảy trong phòng nhẹ; luống rêu đầu tiên nảy lá; máy giúp việc học nói bậy; đặt tên cho máy giúp việc; chia cho nhau một giờ thở; một năm hai sinh nhật; máy giao hàng đậu nhầm ban công; mưa theo lịch, ai cũng ra tắm; lớp xem ký ức của cụ; học trò thi máy tự chế; phiên chợ đổi linh kiện; đêm cả khu tắt đèn; bữa có rau trồng bằng đất; đánh cờ với máy trong ca trực; nhà tự mọc thêm cái phòng lạ; xe tự lái chở nhầm, thành một buổi đi chơi; đổi mắt nhìn một ngày.
- **Quãng giữa, 10 loại không thời chọn được nào có**: nhà băng từ chối vì địa chỉ nhà; đoàn người đi bộ đòi quyền bầu; đăng báo tìm người nhà bị bán đi; người gõ cửa sổ đánh thức; chuyến tàu đầu tiên vào ga; đọc báo chung một tờ; đèn đầu tiên sáng ở đầu phố; cả phố chung một chiếc xe đạp; quán rượu giấu sau tiệm bánh; cả nhà quây quanh cái đài.

## Cần `civic` trả lời
1. `khi` của sự kiện trỏ cả tới luật và kiểu cai trị (`mayor`, `governor`), không chỉ phát minh. Kiểu dữ liệu nhận, lõi có đọc không?
2. Món nào đã mang số riêng (xe hơi, xe cứu thương, điện thoại) thì tôi **không** nhân thêm `ridev`, `rescuev`, để khỏi tính hai lần. 29 món tôi cần bật nằm ở `PIECES`, số liệu do `civic` và `sim` điền.
3. Xin hai số đo: `bill` (viện phí trên thu nhập) và `taxload` (thuế nhà đất trên thu nhập). Hai vấn đề *sợ hoá đơn bệnh viện*, *thuế nhà đất nặng* đã viết sẵn ở `VD_CHO`, chờ số là nạp.
4. Cho người ở trọ (cấp hộ) chưa có trong `OwnAct`; tạm viết là chi tiêu giảm 12%.
