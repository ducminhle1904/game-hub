# Loại sự kiện phải thêm, theo thứ tự ưu tiên

Sinh bằng `node events/uu-tien.mjs ghi`. Bản thử của `sim` đã có đủ 44/384 loại; dưới đây là 340 loại còn lại. `*`: đã có một phần. TĐ, HĐ, TL: chạy được ở thuộc địa, hiện đại, tương lai; "giữa" là chỉ có ở quãng hơi nước, điện.

**Vì sao thứ tự này**: điểm = số nối với những loại đã có, cộng ở cả ba thời; nối từ chuyện buồn, căng sang chuyện vui, ấm tính gấp đôi; phải thêm trạng thái mới thì trừ bớt. Đây là đồ thị khả năng, nhịp thật phải đo lại sau mỗi đợt bằng `2-balance.ts` và `3-variety.ts`.

| Sau đợt | Loại có ở hiện đại | Trong đó vui, ấm | Cặp nối mạnh | Đường mạnh từ buồn, căng sang vui, ấm | Chuyện buồn, căng không có đường nào về |
|---|---|---|---|---|---|
| hiện nay | 44 | 11 | 64 | 5 | 10/27 |
| 1 (13 loại) | 57 | 23 | 123 | 28 | 2/28 |
| 2 (40 loại) | 84 | 48 | 443 | 84 | 0/28 |
| 3 (100 loại) | 144 | 88 | 1469 | 240 | 0/45 |
| 4 (340 loại) | 312 | 187 | 3598 | 538 | 0/96 |

## Đợt 1: đã chạy thử trong `r2/proto/core/warm.ts`
| # | Loại | Cấp | Sắc | Thời | Điểm |
|---|---|---|---|---|---|
| 1 | Làm lành* | người | ấm | TĐ HĐ TL | 51 |
| 2 | Trả ơn đúng lúc người kia khó | người | ấm | TĐ HĐ TL | 37 |
| 3 | Quyên góp | khu phố | ấm | TĐ HĐ TL | 38 |
| 4 | Chung tay dựng lại* | khu phố | ấm | TĐ HĐ TL | 40 |
| 5 | Tiệc nướng sau nhà | họ hàng | vui | TĐ HĐ TL | 40 |
| 6 | Đám tang* | họ hàng | buồn | TĐ HĐ TL | 37 |
| 7 | Cứu được trong gang tấc* | người | ấm | TĐ HĐ TL | 37 |
| 8 | Một bước lớn của con* | họ hàng | vui | TĐ HĐ TL | 36 |
| 9 | Thăng chức | chỗ làm | vui | TĐ HĐ TL | 29 |
| 10 | Truyền nghề | chỗ làm | ấm | TĐ HĐ TL | 23 |
| 11 | Cầu hôn | người | vui | TĐ HĐ TL | 22 |
| 12 | Thi tài | thành phố | vui | TĐ HĐ TL | 23 |
| 13 | Nhặt được đồ rơi | người | ấm | TĐ HĐ TL | 17 |

## Đợt 2: chỉ lấy loại không buồn, không căng
| # | Loại | Cấp | Sắc | Thời | Điểm |
|---|---|---|---|---|---|
| 14 | Tâm sự | người | ấm | TĐ HĐ TL | 59 |
| 15 | Dựng bia tưởng nhớ | khu phố | ấm | TĐ HĐ TL | 54 |
| 16 | Trả hết nợ | họ hàng | vui | TĐ HĐ TL | 56 |
| 17 | Hàng xóm mời dự lễ của nhà họ | khu phố | ấm | TĐ HĐ TL | 57 |
| 18 | Đoàn tụ* | họ hàng | ấm | TĐ HĐ TL | 52 |
| 19 | Cả phố đổi màu đèn | khu phố | ấm | HĐ TL | 52 |
| 20 | Góp quỹ giúp một nhà trong phố | khu phố | ấm | TĐ HĐ TL | 54 |
| 21 | Cười không nín được trong lớp | trường | vui | TĐ HĐ TL | 54 |
| 22 | Tiệc cả con phố | khu phố | vui | TĐ HĐ TL | 56 |
| 23 | Họp mặt cả họ mùa hè | họ hàng | vui | TĐ HĐ TL | 55 |
| 24 | Phải lòng* | người | vui | TĐ HĐ TL | 53 |
| 25 | Trò đùa ở chỗ làm | chỗ làm | vui | TĐ HĐ TL | 54 |
| 26 | Trò cũ về thăm thầy | trường | ấm | TĐ HĐ TL | 52 |
| 27 | Nhận đỡ đầu một đứa trẻ | họ hàng | ấm | TĐ HĐ TL | 53 |
| 28 | Anh em góp vốn làm ăn | họ hàng | thường | TĐ HĐ TL | 55 |
| 29 | Đất trống thành vườn chung | khu phố | vui | TĐ HĐ TL | 58 |
| 30 | Nhà bỏ hoang thành cứ điểm của lũ trẻ | khu phố | vui | TĐ HĐ TL | 55 |
| 31 | Hai phe bắt tay | thành phố | ấm | TĐ HĐ TL | 56 |
| 32 | Bạn đứng ra che | trường | ấm | TĐ HĐ TL | 56 |
| 33 | Cả phố thay nhau đi tuần | khu phố | ấm | TĐ HĐ TL | 55 |
| 34 | Bữa bánh kếp của trạm cứu hoả | khu phố | ấm | TĐ HĐ TL | 56 |
| 35 | Ghi sổ cho khách nợ | chợ | ấm | TĐ HĐ TL | 55 |
| 36 | Hát trên đường về, người lạ hát theo | người | vui | TĐ HĐ TL | 56 |
| 37 | Lớp tối cho người lớn | trường | ấm | TĐ HĐ TL | 55 |
| 38 | Bữa trưa chung cả xưởng | chỗ làm | vui | TĐ HĐ TL | 55 |
| 39 | Đổi ca giúp bạn | chỗ làm | ấm | TĐ HĐ TL | 53 |
| 40 | Trẻ trốn học | trường | thường | TĐ HĐ TL | 55 |

## Đợt 3: mọi sắc
| # | Loại | Cấp | Sắc | Thời | Điểm |
|---|---|---|---|---|---|
| 41 | Sinh giữa đường | họ hàng | căng | TĐ HĐ TL | 95 |
| 42 | Trẻ đi lạc* | họ hàng | căng | TĐ HĐ TL | 90 |
| 43 | Quỹ khu phố bị rút ruột | khu phố | căng | TĐ HĐ TL | 80 |
| 44 | Bỏ nhà đi | họ hàng | buồn | TĐ HĐ TL | 69 |
| 45 | Họp họ chia nhau chăm người già | họ hàng | căng | TĐ HĐ TL | 71 |
| 46 | Tranh thừa kế* | họ hàng | căng | TĐ HĐ TL | 70 |
| 47 | Tống tiền | người | căng | TĐ HĐ TL | 67 |
| 48 | Vỡ nợ kéo theo nhau | thành phố | buồn | TĐ HĐ TL | 69 |
| 49 | Đòi nợ | họ hàng | căng | TĐ HĐ TL | 69 |
| 50 | Trộm đột nhập* | khu phố | căng | TĐ HĐ TL | 70 |
| 51 | Mượn thang ba năm chưa trả | khu phố | vui | TĐ HĐ TL | 67 |
| 52 | Phiên xử có bồi thẩm đoàn | thành phố | căng | TĐ HĐ TL | 65 |
| 53 | Bán bánh gây quỹ cho lớp | trường | ấm | TĐ HĐ TL | 65 |
| 54 | Lập một hội chơi chung | khu phố | vui | TĐ HĐ TL | 63 |
| 55 | Cùng tập mỗi sáng | khu phố | vui | TĐ HĐ TL | 68 |
| 56 | Con đi xa về mang theo người lạ | họ hàng | vui | TĐ HĐ TL | 64 |
| 57 | Halloween, trẻ gõ cửa xin kẹo | khu phố | vui | HĐ TL | 64 |
| 58 | Thi nấu chowder | chợ | vui | TĐ HĐ TL | 63 |
| 59 | Xách đồ giúp người già | người | ấm | TĐ HĐ TL | 64 |
| 60 | Hai nhà gặp mặt | họ hàng | vui | TĐ HĐ TL | 65 |
| 61 | Lá thư chuyền tay trong lớp | trường | vui | TĐ HĐ TL | 66 |
| 62 | Một đoạn phim lan khắp phố | thành phố | vui | HĐ TL | 65 |
| 63 | Tin đồn lan* | khu phố | thường | TĐ HĐ TL | 70 |
| 64 | Hội chợ mùa thu, đêm nhạc | chợ | vui | TĐ HĐ TL | 67 |
| 65 | Ra làm chứng* | người | căng | TĐ HĐ TL | 68 |
| 66 | Thành khách quen | chợ | ấm | TĐ HĐ TL | 68 |
| 67 | Chuông báo lốc xoáy | thành phố | căng | TĐ HĐ | 66 |
| 68 | Trồng cây trước nhà | khu phố | ấm | TĐ HĐ TL | 65 |
| 69 | Phóng hoả | khu phố | căng | TĐ HĐ TL | 64 |
| 70 | Ván cờ kéo dài ba ngày | khu phố | vui | TĐ HĐ TL | 64 |
| 71 | Khỏi bệnh* | người | vui | TĐ HĐ TL | 64 |
| 72 | Gửi tiền đỡ người nhà | họ hàng | ấm | TĐ HĐ TL | 63 |
| 73 | Bán đồ cũ trước sân | chợ | vui | HĐ TL | 63 |
| 74 | Ban nhạc tập trong nhà để xe | người | vui | HĐ TL | 63 |
| 75 | Thùng đồ mẹ gửi lên ký túc xá | họ hàng | ấm | HĐ TL | 63 |
| 76 | Huỷ hôn | họ hàng | buồn | TĐ HĐ TL | 62 |
| 77 | Tan lớp, cả đám kéo ra quán | trường | vui | TĐ HĐ TL | 62 |
| 78 | Cả phố đua giăng đèn cuối năm | khu phố | vui | HĐ TL | 61 |
| 79 | Bàn Lễ Tạ ơn | họ hàng | ấm | HĐ TL | 61 |
| 80 | Tiệm lâu đời nghỉ bán | chợ | ấm | TĐ HĐ TL | 62 |
| 81 | Phát quà lấy lòng | thành phố | căng | TĐ HĐ TL | 61 |
| 82 | Hai nhà cắm hai biển bầu cử, vẫn mượn máy cắt cỏ | khu phố | ấm | HĐ TL | 65 |
| 83 | Quán ven đường lúc ba giờ sáng | người | ấm | HĐ TL | 61 |
| 84 | Ai đó ăn mất hộp cơm trong tủ lạnh | chỗ làm | vui | HĐ TL | 61 |
| 85 | Bữa nghêu vùi cát của người Wampanoag, mời cả thành phố | khu phố | vui | HĐ TL | 61 |
| 86 | Lễ tuyên thệ thành công dân | thành phố | ấm | HĐ TL | 62 |
| 87 | Nghĩ ra thứ mới | chỗ làm | vui | TĐ HĐ TL | 62 |
| 88 | Hai người cùng cầm món cuối | chợ | vui | TĐ HĐ TL | 75 |
| 89 | Truyền lại món của bà | họ hàng | ấm | TĐ HĐ TL | 64 |
| 90 | Buôn lậu | khu phố | căng | TĐ HĐ TL | 63 |
| 91 | Đoàn khách phương xa ghé | thành phố | vui | TĐ HĐ TL | 64 |
| 92 | Tiệc bất ngờ tuổi tám mươi | họ hàng | vui | TĐ HĐ TL | 64 |
| 93 | Thưởng cuối mùa | chỗ làm | vui | TĐ HĐ TL | 64 |
| 94 | Chuyến xe buýt vàng buổi sáng | trường | vui | HĐ TL | 63 |
| 95 | Thuê thêm người trông tiệm | chợ | thường | TĐ HĐ TL | 64 |
| 96 | Cá trích về suối, cả khu ra đếm | khu phố | vui | TĐ HĐ | 64 |
| 97 | Pháo hoa mồng 4 tháng 7 | thành phố | vui | HĐ TL | 63 |
| 98 | Vay nợ | họ hàng | thường | TĐ HĐ TL | 62 |
| 99 | Con vật đi lạc được dắt về | khu phố | ấm | TĐ HĐ TL | 61 |
| 100 | Đội cứu hoả gỡ con mèo trên cây | khu phố | vui | TĐ HĐ TL | 67 |

## Đợt 4: phần còn lại
| # | Loại | Cấp | Sắc | Thời | Điểm |
|---|---|---|---|---|---|
| 101 | Vũ hội cuối cấp | trường | vui | HĐ TL | 62 |
| 102 | Người của năm | thành phố | vui | TĐ HĐ TL | 62 |
| 103 | Nấu cháy món đầu tiên | người | vui | TĐ HĐ TL | 62 |
| 104 | Thành thợ giỏi | chỗ làm | vui | TĐ HĐ TL | 62 |
| 105 | Cắt băng khánh thành | thành phố | vui | TĐ HĐ TL | 60 |
| 106 | Chăm người già | họ hàng | ấm | TĐ HĐ TL | 60 |
| 107 | Biểu tình | thành phố | căng | TĐ HĐ TL | 60 |
| 108 | Cắt bớt giờ làm | chỗ làm | căng | TĐ HĐ TL | 60 |
| 109 | Thiếu người làm* | chỗ làm | căng | TĐ HĐ TL | 61 |
| 110 | Bán hàng hỏng, khách ốm | chợ | căng | TĐ HĐ TL | 61 |
| 111 | Cờ bạc cháy túi | người | căng | TĐ HĐ TL | 61 |
| 112 | Gục vì kiệt sức* | chỗ làm | căng | TĐ HĐ TL | 62 |
| 113 | Tăng lương | chỗ làm | vui | TĐ HĐ TL | 64 |
| 114 | Làm thêm tới khuya | chỗ làm | thường | TĐ HĐ TL | 62 |
| 115 | Tiệm mở sang nhà bên | chợ | vui | TĐ HĐ TL | 63 |
| 116 | Bỏ nghề theo điều mình thích | người | vui | TĐ HĐ TL | 62 |
| 117 | Chủ xuống làm cùng thợ | chỗ làm | ấm | TĐ HĐ TL | 63 |
| 118 | Thợ góp vốn mua lại xưởng | chỗ làm | vui | TĐ HĐ TL | 62 |
| 119 | Giá tăng vọt* | thành phố | căng | TĐ HĐ TL | 65 |
| 120 | Lập hội thợ | chỗ làm | căng | TĐ HĐ TL | 63 |
| 121 | Giấy báo thuế nhà đất | họ hàng | căng | TĐ HĐ TL | 71 |
| 122 | Hội đồng trường họp mở | trường | căng | HĐ TL | 71 |
| 123 | Họp khu phố, ai cũng nói cùng lúc | khu phố | vui | TĐ HĐ TL | 73 |
| 124 | Hội đồng họp mở, mỗi người nói hai phút | thành phố | vui | HĐ TL | 70 |
| 125 | Cả phố ra dọn vỉa hè | khu phố | ấm | TĐ HĐ TL | 66 |
| 126 | Viết đơn kiến nghị | khu phố | thường | TĐ HĐ TL | 76 |
| 127 | Giá nhà sụt | thành phố | căng | TĐ HĐ TL | 72 |
| 128 | Rác ứ sau nhà | khu phố | căng | TĐ HĐ TL | 71 |
| 129 | Sinh nhật thành phố | thành phố | vui | TĐ HĐ TL | 68 |
| 130 | Xây công trình lớn* | thành phố | vui | TĐ HĐ TL | 67 |
| 131 | Cả phố đổ đi rút tiền | thành phố | căng | HĐ TL | 77 |
| 132 | Cân điêu bị lộ | chợ | căng | TĐ HĐ TL | 67 |
| 133 | Ký giấy vay mua căn nhà đầu tiên | họ hàng | vui | HĐ TL | 67 |
| 134 | Khu cũ thành chỗ sang | khu phố | thường | TĐ HĐ TL | 68 |
| 135 | Hội kịch của trường | trường | vui | TĐ HĐ TL | 68 |
| 136 | Thử món mới, chạy được | chỗ làm | vui | TĐ HĐ TL | 67 |
| 137 | Phất lên | họ hàng | vui | TĐ HĐ TL | 65 |
| 138 | Chợ đời đi lên | thành phố | vui | TĐ HĐ TL | 66 |
| 139 | Hết hàng, xếp hàng dài | chợ | căng | TĐ HĐ TL | 65 |
| 140 | Bán một ký ức | người | buồn | TL | 65 |
| 141 | Tích trữ chờ giá | chợ | căng | TĐ HĐ TL | 65 |
| 142 | Trúng đơn hàng lớn | chỗ làm | vui | TĐ HĐ TL | 65 |
| 143 | Thư nhắc cỏ cao quá một gang | khu phố | vui | HĐ TL | 64 |
| 144 | Xe bán đồ ăn đậu góc phố | chợ | vui | HĐ TL | 65 |
| 145 | Nhà mới dọn tới, hàng xóm sang chào | khu phố | ấm | TĐ HĐ TL | 64 |
| 146 | Thầy cô mới tới lớp | trường | thường | TĐ HĐ TL | 63 |
| 147 | Quán bỗng đông nghẹt | chợ | vui | TĐ HĐ TL | 65 |
| 148 | Tranh luận giữa quảng trường | thành phố | thường | TĐ HĐ TL | 64 |
| 149 | Thầy giỏi bị nơi khác mời đi | trường | căng | TĐ HĐ TL | 63 |
| 150 | Người học việc đầu tiên | chỗ làm | ấm | TĐ HĐ TL | 65 |
| 151 | Người trẻ bỏ đi nơi khác | thành phố | buồn | TĐ HĐ TL | 64 |
| 152 | Tiền nhà tăng | khu phố | căng | TĐ HĐ TL | 65 |
| 153 | Người nơi khác tới tìm việc | thành phố | thường | TĐ HĐ TL | 65 |
| 154 | Họp chia ngân sách | thành phố | căng | TĐ HĐ TL | 66 |
| 155 | Thợ dựng thép ăn trưa trên dầm | chỗ làm | vui | HĐ TL | 65 |
| 156 | Trường đóng bớt lớp vì ít trẻ | trường | buồn | TĐ HĐ TL | 65 |
| 157 | Nhờ hàng xóm trông con | khu phố | ấm | TĐ HĐ TL | 65 |
| 158 | Được gọi làm bồi thẩm | người | thường | TĐ HĐ TL | 64 |
| 159 | Con gà tây cháy đen, cả nhà ăn bánh mì kẹp | họ hàng | vui | HĐ TL | 64 |
| 160 | Mở đường buôn với nơi xa | thành phố | vui | TĐ HĐ TL | 63 |
| 161 | Chợ nông dân sáng thứ Bảy | chợ | vui | HĐ TL | 77 |
| 162 | Chợ đời đi xuống | thành phố | buồn | TĐ HĐ TL | 75 |
| 163 | Món lạ về hàng | chợ | vui | TĐ HĐ TL | 78 |
| 164 | Ngày bán rẻ | chợ | vui | TĐ HĐ TL | 73 |
| 165 | Chuyến hàng xa về | chợ | vui | TĐ HĐ TL | 65 |
| 166 | Bị nơi khác chặn hàng | thành phố | căng | TĐ HĐ TL | 68 |
| 167 | Hàng ế chất đống | chợ | thường | TĐ HĐ TL | 65 |
| 168 | Đơn được trả lời | khu phố | ấm | TĐ HĐ TL | 64 |
| 169 | Bê bối vỡ lở | thành phố | căng | TĐ HĐ TL | 64 |
| 170 | Rước một con vật về nuôi | họ hàng | vui | TĐ HĐ TL | 64 |
| 171 | Người đứng đầu đi chợ, bị hỏi khó | chợ | vui | TĐ HĐ TL | 64 |
| 172 | Cả phố giữ một cái cây | khu phố | ấm | TĐ HĐ TL | 63 |
| 173 | Tiệc chia tay người nghỉ hưu | chỗ làm | ấm | TĐ HĐ TL | 63 |
| 174 | Tăng thuế nhà đất | thành phố | căng | TĐ HĐ TL | 62 |
| 175 | Cứu trợ người thất nghiệp | thành phố | ấm | TĐ HĐ TL | 64 |
| 176 | Máy làm thay người | chỗ làm | buồn | TĐ HĐ TL | 62 |
| 177 | Cái bánh táo to nhất vùng | thành phố | vui | HĐ TL | 63 |
| 178 | Người Wampanoag lấy lại đất bên suối cá trích | thành phố | ấm | HĐ TL | 63 |
| 179 | Phiên họp xin xây cao hơn | khu phố | căng | HĐ TL | 64 |
| 180 | Bóng bầu dục tối thứ Sáu | trường | vui | HĐ TL | 64 |
| 181 | Đi câu về tay không | người | vui | TĐ HĐ TL | 63 |
| 182 | Phố chính vắng vì trung tâm mua sắm | chợ | buồn | HĐ TL | 63 |
| 183 | Lời hứa bị lôi ra lại | thành phố | căng | TĐ HĐ TL | 62 |
| 184 | Mất mối hàng | chỗ làm | căng | TĐ HĐ TL | 63 |
| 185 | Hai tiệm đối diện đua nhau | chợ | vui | TĐ HĐ TL | 64 |
| 186 | Đơn bị bỏ quên | khu phố | căng | TĐ HĐ TL | 62 |
| 187 | Một người thường ra ứng cử | thành phố | vui | HĐ TL | 63 |
| 188 | Lớp chật, học trong lớp tạm | trường | căng | TĐ HĐ TL | 62 |
| 189 | Cuối năm quỹ dư | thành phố | vui | TĐ HĐ TL | 62 |
| 190 | Cả khu cá xem bao giờ vá ổ gà | khu phố | vui | TĐ HĐ TL | 61 |
| 191 | Dọn nhà gặp lại đồ cũ | họ hàng | ấm | TĐ HĐ TL | 61 |
| 192 | Suất học được trả tiền | trường | vui | TĐ HĐ TL | 61 |
| 193 | Đứa trẻ học giỏi bất ngờ | trường | vui | TĐ HĐ TL | 71 |
| 194 | Ngày Tưởng niệm | thành phố | ấm | HĐ TL | 60 |
| 195 | Bị bắt nạt | trường | căng | TĐ HĐ TL | 60 |
| 196 | Viết thư cho người xa | người | ấm | TĐ HĐ | 61 |
| 197 | Một cỗ máy xin có tên | thành phố | thường | TL | 59 |
| 198 | Ba đời ở chung một nhà | họ hàng | thường | TĐ HĐ TL | 60 |
| 199 | Sập nhà | khu phố | buồn | TĐ HĐ TL | 60 |
| 200 | Cắt tiền cứu hộ | thành phố | căng | TĐ HĐ TL | 59 |
| 201 | Kiểm sổ, lòi ra chỗ hụt | thành phố | căng | TĐ HĐ TL | 61 |
| 202 | Ông bà kể chuyện ngày xưa | họ hàng | ấm | TĐ HĐ TL | 61 |
| 203 | Nổi ghen* | người | căng | TĐ HĐ TL | 59 |
| 204 | Thợ mày mò làm nhanh hơn | chỗ làm | vui | TĐ HĐ TL | 58 |
| 205 | Xúc tuyết hộ nhà bên | khu phố | ấm | TĐ HĐ | 58 |
| 206 | Trường đóng cửa vì tuyết | trường | vui | TĐ HĐ | 59 |
| 207 | Sạp nước chanh của lũ trẻ | khu phố | vui | TĐ HĐ TL | 57 |
| 208 | Mua được món để dành đã lâu | người | vui | TĐ HĐ TL | 58 |
| 209 | Chở con tới trường đại học | họ hàng | ấm | HĐ TL | 58 |
| 210 | Giảm thuế | thành phố | vui | TĐ HĐ TL | 58 |
| 211 | Đứa nhỏ đọc giấy tờ giúp ông bà | họ hàng | ấm | TĐ HĐ TL | 56 |
| 212 | Trận bóng chày của lũ nhỏ | trường | vui | HĐ TL | 55 |
| 213 | Thư báo nợ tiền học | người | căng | HĐ TL | 54 |
| 214 | Đất rung | thành phố | căng | TĐ HĐ TL | 52 |
| 215 | Thử món mới, hỏng | chỗ làm | vui | TĐ HĐ TL | 52 |
| 216 | Dựng nhà kho trong một ngày | khu phố | ấm | TĐ | 52 |
| 217 | Cãi nhau vì tên đứa bé | họ hàng | vui | TĐ HĐ TL | 52 |
| 218 | Lũ trẻ chiếm cả con đường | khu phố | vui | TĐ HĐ TL | 52 |
| 219 | Nhảy theo ban nhạc ở công viên | khu phố | vui | HĐ TL | 51 |
| 220 | Ra luật mới* | thành phố | căng | TĐ HĐ TL | 49 |
| 221 | Bỏ một luật cũ | thành phố | vui | TĐ HĐ TL | 58 |
| 222 | Quỹ cạn | thành phố | căng | TĐ HĐ TL | 52 |
| 223 | Gom chữ ký bãi nhiệm thị trưởng | thành phố | căng | HĐ TL | 52 |
| 224 | Đọc tuyên bố tự lập giữa quảng trường | thành phố | vui | TĐ | 50 |
| 225 | Người trẻ nhất vào hội đồng | thành phố | vui | TĐ HĐ TL | 50 |
| 226 | Ngập | thành phố | căng | TĐ HĐ | 50 |
| 227 | Trò nghịch hoá ra phát hiện | trường | vui | TĐ HĐ TL | 50 |
| 228 | Dân bỏ phiếu vay tiền xây trường | thành phố | thường | HĐ TL | 49 |
| 229 | Giao nhầm hàng, thành quen | khu phố | vui | HĐ TL | 49 |
| 230 | Lễ ban phước đoàn tàu cá | thành phố | vui | HĐ | 48 |
| 231 | So con mình với con người ta | họ hàng | vui | TĐ HĐ TL | 48 |
| 232 | Ngã xuống sông | khu phố | căng | TĐ HĐ | 48 |
| 233 | Đổi mắt nhìn một ngày | người | ấm | TL | 47 |
| 234 | Người Wampanoag mang giao ước cũ ra toà | thành phố | thường | HĐ TL | 47 |
| 235 | Thi trượt | trường | buồn | TĐ HĐ TL | 47 |
| 236 | Hoá đơn bệnh viện về sau khi khỏi bệnh | họ hàng | căng | HĐ | 45 |
| 237 | Ngủ quên giữa buổi | người | vui | TĐ HĐ TL | 46 |
| 238 | Ăn thử hết cả dãy | chợ | vui | TĐ HĐ TL | 45 |
| 239 | Hàng xóm ồn | khu phố | căng | TĐ HĐ TL | 45 |
| 240 | Đứa trẻ trốn dưới sạp | chợ | vui | TĐ HĐ TL | 44 |
| 241 | Sương nuốt một con phố | khu phố | căng | HĐ TL | 44 |
| 242 | Chia cho nhau một giờ thở | người | ấm | TL | 44 |
| 243 | Họp thị trấn trong nhà thờ | thành phố | vui | TĐ | 42 |
| 244 | Hứa trước đám đông | thành phố | vui | TĐ HĐ TL | 42 |
| 245 | Bị đọc tên giữa nhà thờ | người | căng | TĐ | 41 |
| 246 | Đọc lại tên những người bị bắt làm nô lệ | trường | ấm | HĐ TL | 41 |
| 247 | Mùa thi | trường | thường | TĐ HĐ TL | 41 |
| 248 | Phiên chợ bên cửa sông | chợ | vui | TĐ | 41 |
| 249 | Dành tiền nhiều năm để chuộc người nhà | họ hàng | thường | TĐ | 39 |
| 250 | Đơn đòi tự do trước hội đồng | thành phố | căng | TĐ | 39 |
| 251 | Cuối đông chia nhau kho ngô | khu phố | ấm | TĐ | 39 |
| 252 | Gọi nhầm số, nói chuyện nửa giờ | người | vui | HĐ | 38 |
| 253 | Thi đánh vần | trường | vui | TĐ HĐ TL | 37 |
| 254 | Ngồi hiên nhà chào người đi qua | khu phố | ấm | TĐ | 37 |
| 255 | Cả nhà lái xe đi chơi xa | họ hàng | vui | HĐ | 37 |
| 256 | Sương dày kín bến, còi sương rúc cả đêm | thành phố | thường | TĐ HĐ | 37 |
| 257 | Chiếc xe đầu tiên của nhà | họ hàng | vui | HĐ | 37 |
| 258 | Còi tan ca, cả phố đổ ra | khu phố | vui | HĐ | 36 |
| 259 | Đếm ngược đêm giao thừa | thành phố | vui | HĐ TL | 36 |
| 260 | Thư bên kia biển tới sau bốn tháng | người | ấm | TĐ | 36 |
| 261 | Tiệc cuối năm ở công ty | chỗ làm | vui | HĐ | 36 |
| 262 | Cả phố thôi uống trà đóng thuế | thành phố | căng | TĐ | 35 |
| 263 | Thẻ thư viện đầu tiên | trường | ấm | TĐ HĐ TL | 35 |
| 264 | Tới kỳ chọn người đứng đầu | thành phố | thường | TĐ HĐ TL | 34 |
| 265 | Mất nguồn sáng | thành phố | thường | HĐ TL | 32 |
| 266 | Tàu mắc cạn ngoài mũi đá | thành phố | căng | TĐ | 32 |
| 267 | Cả thị trấn góp đồng đúc chuông | thành phố | vui | TĐ | 32 |
| 268 | Lạc nhau trong siêu thị | chợ | vui | HĐ | 32 |
| 269 | Cả phố xem trận chung kết | khu phố | vui | HĐ | 32 |
| 270 | Giải chạy tháng Tư | thành phố | vui | HĐ TL | 32 |
| 271 | Mất việc là mất luôn bảo hiểm | họ hàng | căng | HĐ | 31 |
| 272 | Hụt khí thở | thành phố | căng | TL | 31 |
| 273 | Ngày đầu học việc ở nhà thầy thợ | chỗ làm | ấm | TĐ | 31 |
| 274 | Chuyện bên giếng | khu phố | vui | TĐ | 31 |
| 275 | Bản lưu của người mất tỉnh dậy | họ hàng | căng | TL | 31 |
| 276 | Bãi chiếu phim cho xe hơi | khu phố | vui | HĐ | 30 |
| 277 | Mưa theo lịch, ai cũng ra tắm | thành phố | vui | TL | 30 |
| 278 | Đếm sổ dân, năm nay ít trẻ | thành phố | thường | TĐ HĐ TL | 30 |
| 279 | Kiện ra toà, giành lại tự do | người | căng | TĐ | 30 |
| 280 | Đêm đầu hải đăng sáng | thành phố | ấm | TĐ | 30 |
| 281 | Họp giữ giao ước với người Wampanoag | thành phố | thường | TĐ | 30 |
| 282 | Hai người cùng cầm giấy bổ nhiệm của vua | thành phố | căng | TĐ | 30 |
| 283 | Tàu về bến sau nửa năm | thành phố | vui | TĐ | 29 |
| 284 | Đêm cả khu tắt đèn | khu phố | ấm | TL | 29 |
| 285 | Xe tự lái chở nhầm, thành một buổi đi chơi | người | vui | TL | 28 |
| 286 | Phiên chợ đổi linh kiện | chợ | vui | TL | 27 |
| 287 | Cả thị trấn bóc ngô chung | khu phố | vui | TĐ | 27 |
| 288 | Trưa nhảy trong phòng nhẹ | người | vui | TL | 27 |
| 289 | Cả nhóm khâu chung một tấm chăn | khu phố | ấm | TĐ | 27 |
| 290 | Buổi gặp thầy cô | trường | vui | HĐ | 27 |
| 291 | Thống đốc mới xuống tàu | thành phố | thường | TĐ | 26 |
| 292 | Trốn khỏi nơi giữ mình làm nô lệ | người | căng | TĐ | 25 |
| 293 | Máy giao hàng đậu nhầm ban công | khu phố | vui | TL | 25 |
| 294 | Sao chổi treo trên tháp nhà thờ | thành phố | vui | TĐ | 25 |
| 295 | Luống rêu đầu tiên nảy lá | khu phố | ấm | TL | 24 |
| 296 | Mặc cả tới cùng | chợ | vui | TĐ | 24 |
| 297 | Trú mưa chung một mái | người | vui | HĐ | 23 |
| 298 | Đồng hồ thành phố bị vặn chậm | thành phố | căng | HĐ | 23 |
| 299 | Hai trường thi đấu | trường | vui | TĐ | 23 |
| 300 | Chế độ nô lệ bị bãi bỏ | thành phố | thường | TĐ | 23 |
| 301 | Thị trấn cắm cọc trên đất đã hứa không lấn | thành phố | buồn | TĐ | 23 |
| 302 | Đợt nắng gắt | thành phố | căng | TĐ HĐ | 22 |
| 303 | Đánh cờ với máy trong ca trực | chỗ làm | vui | TL | 22 |
| 304 | Ngắm mưa sao qua vòm | thành phố | vui | TL | 22 |
| 305 | Cắt phiếu giảm giá, tới nơi thì hết hạn | chợ | vui | HĐ | 21 |
| 306 | Người hát dạo tới quán trọ | khu phố | vui | TĐ | 21 |
| 307 | Mẻ rượu táo đầu mùa | chỗ làm | vui | TĐ | 20 |
| 308 | Kê ghế giữ chỗ đậu xe vừa xúc tuyết | khu phố | vui | HĐ | 19 |
| 309 | Đặt tên cho máy giúp việc | họ hàng | ấm | TL | 18 |
| 310 | Một năm hai sinh nhật | họ hàng | vui | TL | 18 |
| 311 | Con lợn sổng giữa chợ | chợ | vui | TĐ | 18 |
| 312 | Nhắn nhầm vào nhóm phụ huynh | trường | vui | HĐ | 17 |
| 313 | Lớp xem ký ức của cụ | trường | ấm | TL | 17 |
| 314 | Đêm kể chuyện ma biển | họ hàng | vui | TĐ | 17 |
| 315 | Học trò thi máy tự chế | trường | vui | TL | 14 |
| 316 | Chờ đèn đỏ giữa phố không người | người | vui | HĐ | 14 |
| 317 | Đấu vật giữa bãi cỏ chung | khu phố | vui | TĐ | 14 |
| 318 | Tập cưỡi ngựa, ngã lên ngã xuống | người | vui | TĐ | 14 |
| 319 | Người rao đọc nhầm tin | khu phố | vui | TĐ | 14 |
| 320 | Bữa có rau trồng bằng đất | họ hàng | vui | TL | 14 |
| 321 | Máy giúp việc học nói bậy | họ hàng | vui | TL | 14 |
| 322 | Ngủ gật trong nhà thờ | người | vui | TĐ | 14 |
| 323 | Mưa lớn* | thành phố | thường | TĐ HĐ | 13 |
| 324 | Tập lái xe với người nhà | họ hàng | vui | HĐ | 13 |
| 325 | Vẽ bậy ở lề sổ nhà thờ | trường | vui | TĐ | 10 |
| 326 | Đứa trẻ đọc được chữ đầu tiên | trường | ấm | TĐ | 11 |
| 327 | Tuyết dày một đêm | thành phố | thường | TĐ HĐ | 10 |
| 328 | Chụp ảnh cưới giữa phố | họ hàng | vui | HĐ | 10 |
| 329 | Soi giếng tìm người thương | người | vui | TĐ | 8 |
| 330 | Nhà tự mọc thêm cái phòng lạ | họ hàng | vui | TL | 8 |
| 331 | Nhà băng từ chối vì địa chỉ nhà | họ hàng | buồn | giữa | 0 |
| 332 | Đoàn người đi bộ đòi quyền bầu | thành phố | ấm | giữa | 0 |
| 333 | Đăng báo tìm người nhà bị bán đi | họ hàng | thường | giữa | 0 |
| 334 | Người gõ cửa sổ đánh thức | khu phố | vui | giữa | 0 |
| 335 | Chuyến tàu đầu tiên vào ga | thành phố | vui | giữa | 0 |
| 336 | Đọc báo chung một tờ | khu phố | vui | giữa | 0 |
| 337 | Đèn đầu tiên sáng ở đầu phố | khu phố | vui | giữa | 0 |
| 338 | Cả phố chung một chiếc xe đạp | khu phố | vui | giữa | 0 |
| 339 | Quán rượu giấu sau tiệm bánh | chợ | vui | giữa | 0 |
| 340 | Cả nhà quây quanh cái đài | họ hàng | vui | giữa | 0 |
