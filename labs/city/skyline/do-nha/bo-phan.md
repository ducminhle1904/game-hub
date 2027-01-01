# Bảng bộ phận: đồ trong nhà (bước 1 của skill blender-model)

Người dùng bảo làm một mạch nên ghi giả định rồi đi tiếp. Số cứng: người 1,77 m; mặt ghế **0,48**; mặt giường **0,50**, tầng trên **1,45**; mặt bàn 0,75; quầy 0,93. Bề ngang, bề sâu không vượt `FOOT` ở `map/route.ts` vì lối đi tính theo đó. Gốc giữa chân, mặt trước -Y (món yaw = 0 nhìn ra cửa). Ngồi bàn giấy thì người ở phía +Y; học trò, khách, thợ ở phía -Y.

Đuôi tên: `_c` thuộc địa, `_s` hơi nước, `_d` điện (1910 tới 1940), `_m` hiện đại, `_f` tương lai. Hai thời giữa dùng lẫn đồ của thời trước, như nhà thật.

| Nhóm | Mẫu thật | Ba cỡ hình |
|---|---|---|
| Ghế | ghế lưng thang đan cói New England; ghế Windsor; Thonet uốn cong; ghế ống thép quán ăn; ghế xoay văn phòng | khung, mặt ngồi, nan và giằng chân |
| Ghế dài | settle lưng cao thuộc địa; sofa lưng lạc đà thời Victoria; club sofa 1930; sofa chân gỗ thập niên 60 | thân, đệm, gối và chân |
| Bàn ăn | bàn ván chân chữ X; bàn chân tiện phủ khăn; bàn chân đế mặt viền kim loại; bàn sồi bo góc | mặt, chân, bát đĩa theo thời |
| Bàn giấy | bàn viết dốc; bàn cuốn; bàn gỗ đèn xanh, máy đánh chữ; bàn trắng hai màn hình | mặt, hộc, dụng cụ |
| Bếp | lò sưởi gạch có cần treo nồi; bếp gang có ống khói; bếp ga men trắng; bếp âm tủ | thân, cửa lò, nồi |
| Chậu | bồn gỗ và xô; chậu đá có bơm tay; chậu men chân tủ; chậu inox | thân, lòng chậu, vòi |
| Giường | giường bốn cọc có màn; giường sắt núm đồng; giường bọc nỉ; giường bệnh có thanh chắn, cọc truyền | khung, nệm và chăn, gối |
| Tủ | rương, tủ vải; tủ có gương; tủ cửa lùa. Kệ: đĩa thiếc; tủ sách kính; kệ TV | thân, cánh, đồ bên trong |
| Tiệm | quầy ván và cân đĩa; quầy gỗ, máy tính tiền đồng; băng tính tiền; kệ siêu thị, tủ đông, quầy rau; kệ sách, sào quần áo, giá bánh | thân, hàng, dụng cụ |
| Xưởng | khung cửi; máy tiện dây đai; máy dập; máy CNC; tay máy. Bàn thợ mộc, bàn nguội | thân máy, phần quay, bảng điều khiển |
| Nơi công cộng | bục giảng nhà nguyện; bàn thờ; bảng đá, bảng đen, bảng trắng; song sắt; xe bơm tay, xe bơm hơi nước | |

Chất liệu đi theo từng mảng: gỗ, vải, kim loại, men, da, đan cói, gạch, đá, lá, giấy, sáng đêm, màn hình. Shader vẽ vân theo chiều dài của mảng. Màu lấy trầm hơn màu muốn thấy vì nắng và khâu cuối kéo tươi lên (`look.md`).

Dấu vết người dùng: mỗi thời một kiểu khác nhau. Thuộc địa: đồ vắt trên ghế, củi còn vỏ. Hơi nước: báo gấp. Điện: điện thoại, radio. Hiện đại: cốc cà phê, sách đặt nghiêng, chăn vắt. Tương lai: cây trồng trong nhà.

Trần: một tầng đang mở, kể cả bóng, 60 / 40 / 25 nghìn. Tầng đông nhất có 281 món nên mỗi món có bậc gọn, và lượt bóng dùng hình gọn nhất. Món thường 100 tới 400 tam giác, món lớn dưới 900.
