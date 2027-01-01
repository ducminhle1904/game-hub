// Sự kiện mới (đợt 2) và nhãn cho 115 loại cũ. Mỗi dòng:
// mã | tên | cấp | sắc | cỡ | lần/1.000 dân/năm | cần đủ | cần một trong | dễ hơn khi | ghi | xoá | vai | thấy ở phố | thấy từ xa | mức che | có món (đủ hết) | không còn món | bực vì vấn đề
// Cấp: n người, h họ hàng, t trường, c chợ hay siêu thị, l chỗ làm, k khu phố, p thành phố. Sắc: v vui, a ấm, t thường, c căng, b buồn.
// KHÔNG ghi "thời nào". Cột "có món", "không còn món" trỏ tới phát minh hoặc luật đang có trong thành phố.
export const T2 = { dat:['giá cao','thành phố'], re:['hàng dư, giá rẻ','thành phố'], viecnhieu:['nhiều việc làm','thành phố'], quydu:['ngân quỹ dư','thành phố'], phieu:['sắp chọn người đứng đầu','thành phố'], itcon:['ít trẻ con','thành phố'],
  kiennghi:['có đơn đang chờ trả lời','khu'], racro:['rác và nước bẩn','khu'], chatcho:['chật chỗ ở','khu'], hocdong:['lớp chật','trường'], thang:['vừa thắng cuộc','nơi'], hocgioi:['học giỏi','người'], sangkien:['có ý tưởng chưa thử','người'], dongdoi:['có hội nhóm','người'], thucung:['nuôi con vật','nhà'], tuyet:['tuyết dày','thành phố'], mattudo:['bị bắt làm nô lệ','người'] };
/** Có sẵn lúc lập thành phố ở điểm xuất phát thuộc địa. KHÔNG sự kiện nào ghi thêm. Con sinh ra theo thân phận của mẹ (luật thật thời đó) là việc của sim, tắt hẳn khi luật bị bỏ. Xem thoi-dau.md */
export const DAU = ['mattudo'];
export const MOI = {
'Đời thường': `
nuoi-thu|Rước một con vật về nuôi|h|v|0|14|||con vang buon|thucung vui||cả nhà, con vật|Bế con vật lấm lem về, trẻ chạy vòng quanh|Không hiện|0
thu-cung-lac|Con vật đi lạc được dắt về|k|a|0|9|thucung||dong le|quen on vui||chủ, người dắt về|Dán giấy tìm, hôm sau có người gõ cửa|Không hiện|0
trong-cay|Trồng cây trước nhà|k|a|0|18|||moi con doanket|vui quen||chủ nhà, hàng xóm|Đào hố, tưới, cây lớn dần theo năm|Phố xanh dần qua nhiều năm|0
nau-chay|Nấu cháy món đầu tiên|n|v|0|25|||moi yeu cuoi|vui quen||người nấu, người ăn liều|Khói bếp, hai người cười ngất|Không hiện|0
mua-mon-mo|Mua được món để dành đã lâu|n|v|0|22|du|||vui|du|người mua, chủ tiệm|Ôm gói về, đi nhanh hơn thường ngày|Không hiện|0
tap-buoi-sang|Cùng tập mỗi sáng|k|v|0|30|quen||gia buon|dongdoi vui|met|nhóm quen mặt|Vươn vai theo một người, ai cũng lệch nhịp|Chấm người tụ lúc sáng sớm|0
thu-cho-nguoi-xa|Viết thư cho người xa|n|a|0|16|xa||buon mat|than|xa|người viết, người nhận|Ngồi bên cửa sổ, viết rồi xoá|Không hiện|0||mobile
xach-do-giup|Xách đồ giúp người già|n|a|0|40|gia||quen|on quen||người trẻ, người già|Đi chậm lại cho bằng bước người kia|Không hiện|0
tra-on|Trả ơn đúng lúc người kia khó|n|a|0|10|on||no om thatnghiep matnha|than vui|on no|người mang ơn, người từng giúp|Đặt cái gói lên bàn rồi đi ngay, người kia chạy theo|Không hiện|0
hat-ve-khuya|Hát trên đường về, người lạ hát theo|n|v|0|20|||say vui le thang|vui quen||người hát, người mở cửa sổ|Một câu bên này, một câu bên kia đường|Không hiện|0
do-cu|Dọn nhà gặp lại đồ cũ|h|a|0|14|||mat gia moi|than vui|gian|cả nhà|Bày cả sân, không ai dọn tiếp nữa|Không hiện|0
ngu-quen|Ngủ quên giữa buổi|n|v|0|30|met||nong|vui|met|người ngủ, người đậy áo cho|Gục trên ghế, ai đó đắp áo|Không hiện|0
choi-co|Ván cờ kéo dài ba ngày|k|v|0|12|||gia thatnghiep vang|than quen||hai kỳ thủ, người mách nước|Bàn cờ ngoài công viên, người đứng xem đông hơn|Không hiện|0
cau-ca|Đi câu về tay không|n|v|0|16|||thatnghiep gia buon|vui bimat|buon|người câu, người nghe kể|Dang tay kể con cá đã sổng|Không hiện|0
lap-hoi|Lập một hội chơi chung|k|v|1|5|quen||tainghe vang thang|dongdoi than quen||người rủ, hội viên|Tụ mỗi tuần cùng một chỗ|Một điểm sáng đều mỗi tuần|0
bo-nghe-theo-y-thich|Bỏ nghề theo điều mình thích|n|v|1|2|du||buon hocgioi dongdoi|vui sangkien thieunguoi||người đổi nghề, chủ cũ|Trả áo nghề, dựng cái bàn nhỏ ở góc chợ|Không hiện|0
quan-ba-gio-sang|Quán ven đường lúc ba giờ sáng|n|a|0|18|||met buon xa say|quen vui|buon met|người tan ca, người rót cà phê, tài xế đường dài|Rót thêm mà không hỏi|Một ô sáng duy nhất trên con đường tối|0|car
ngoi-hien|Ngồi hiên nhà chào người đi qua|k|a|0|40|||gia quen nong|quen than||người ngồi hiên, người đi bộ|Ghế bập bênh, một cái gật đầu, rồi thành câu chuyện|Không hiện|0||air-con
xuc-tuyet-ho|Xúc tuyết hộ nhà bên|k|a|0|12|tuyet||gia quen|on quen||hàng xóm|Sáng ra lối đi đã sạch, không thấy ai nhận|Không hiện|0||dome
ban-nhac-nha-xe|Ban nhạc tập trong nhà để xe|n|v|0|8|quen||dongdoi con|dongdoi vui than||bốn đứa trẻ, hàng xóm|Chơi mãi một bài, hàng xóm cũng thuộc|Không hiện|0|car`,
'Họ hàng': `
hop-mat-ho|Họp mặt cả họ mùa hè|h|v|1|12|||mat xa gia|than vui no|xa gian|cả họ|Áo phông in tên họ, chụp ảnh ba hàng, thiếu đúng một người|Một bãi cỏ đông, nhiều chấm dồn về|0
dat-ten|Cãi nhau vì tên đứa bé|h|v|0|13|con||gia|vui than||cha mẹ, ông bà|Mỗi người viết một tên, bốc thăm|Không hiện|0
ong-ba-ke|Ông bà kể chuyện ngày xưa|h|a|0|35|gia||con|bimat than vui||ông bà, cháu|Trẻ ngồi bệt quanh ghế|Không hiện|0
hai-nha-gap|Hai nhà gặp mặt|h|v|1|9|doi||du|quen vui gian||đôi, hai nhà|Ai cũng ngồi thẳng lưng quá mức|Không hiện|0
tiec-bat-ngo|Tiệc bất ngờ tuổi tám mươi|h|v|1|5|gia||du con|vui than on||người già, con cháu|Cả nhà nấp sau ghế; cụ đã biết từ tuần trước|Một nhà sáng hơn phố|0
gui-tien-ve|Gửi tiền đỡ người nhà|h|a|0|15|du||than|on|no matnha|người gửi, người nhận|Phong bì, người nhận đếm hai lần|Không hiện|0
ba-doi-mot-nha|Ba đời ở chung một nhà|h|t|1|7||chatcho gia matnha||than gian|matnha|ba đời|Tối nào cửa sổ cũng đủ đèn|Không hiện|0||| no-roof:.3
cong-thuc-ba|Truyền lại món của bà|h|a|0|6|gia||con than|tainghe vui||bà, cháu|Bà không đong, cháu ghi vội|Không hiện|0
so-con|So con mình với con người ta|h|v|0|12|con||hocgioi le|gian met||hai nhà|Hai người mẹ cười, tay siết giỏ|Không hiện|0
anh-em-gop-von|Anh em góp vốn làm ăn|h|t|1|3|than||du tainghe viecnhieu|moi no than||anh em, chủ đất|Bắt tay ba người, vẽ xuống đất|Không hiện|0
nho-trong-con|Nhờ hàng xóm trông con|k|a|0|30|con||met viecnhieu|on than||cha mẹ, hàng xóm|Dắt con qua sân cỏ, quay lại đón lúc tối|Không hiện|0||| few-births:.2
con-ruc-re-ve|Con đi xa về mang theo người lạ|h|v|1|4|xa|||quen vui|xa|con, cha mẹ, người lạ|Mẹ nhìn từ đầu tới chân, rồi kê thêm ghế|Không hiện|0
hop-ho-chia-viec|Họp họ chia nhau chăm người già|h|c|1|4|gia||met no xa|than gian||anh chị em|Tờ giấy chia ngày, ai cũng né chủ nhật|Không hiện|0||| lonely-old:.4
do-dau|Nhận đỡ đầu một đứa trẻ|h|a|1|3|con||than nentieng|on than||người đỡ đầu, đứa trẻ|Trao món nhỏ, đứa trẻ không chịu buông tay|Không hiện|0
cho-con-len-truong|Chở con tới trường đại học|h|a|1|6|con||hocgioi du|xa than|con|cha mẹ, con|Xếp giường xong vẫn kiếm cớ ở lại mười phút|Xe về trống một ghế|0|car
doc-giay-giup-ba|Đứa nhỏ đọc giấy tờ giúp ông bà|h|a|0|12|con gia|||on than hocgioi||cháu, ông bà|Đọc từng dòng, bà gật rồi hỏi lại dòng đầu|Không hiện|0|print
le-nha-ben|Hàng xóm mời dự lễ của nhà họ|k|a|1|14|quen||than vui con|than vui on||nhà mời, nhà được mời|Khách hỏi món này ăn thế nào, cả bàn cùng chỉ|Một nhà sáng hơn phố|0
mua-nha-dau-tien|Ký giấy vay mua căn nhà đầu tiên|h|v|2|5|du||cuoi con viecnhieu|no moi vui|du chatcho|đôi vợ chồng, người nhà băng|Ký hai mươi chữ, chữ cuối không còn giống tên|Một ô cửa mới sáng ở ngoại ô|0|savings-bank`,
'Trường học': `
hoc-gioi|Đứa trẻ học giỏi bất ngờ|t|v|1|6|con||than|hocgioi vui||trò, thầy|Thầy gọi cha mẹ tới, họ tưởng có chuyện|Không hiện|0
thay-moi|Thầy cô mới tới lớp|t|t|0|4||thieunguoi hocdong|moi|quen vui|thieunguoi|thầy, học trò|Cả lớp im bất thường|Không hiện|0
tan-truong|Tan lớp, cả đám kéo ra quán|t|v|0|60|con||le|dong vui quen||học trò, chủ quán|Ùa ra như nước vỡ bờ|Chấm nhỏ toả ra từ trường|0
cuoi-trong-lop|Cười không nín được trong lớp|t|v|0|30|quen||vui|than vui||hai trò, thầy|Vai rung bần bật sau cuốn sách|Không hiện|0
bat-nat|Bị bắt nạt|t|c|1|4|con||xa hocdong|so buon||trò, kẻ bắt nạt|Một đứa về đường vòng|Không hiện|1||| dropouts:.5
dung-ra-che|Bạn đứng ra che|t|a|1|4|con so|||than on|so|hai bạn|Bước lên đứng cạnh, không nói gì|Không hiện|0
mua-thi|Mùa thi|t|t|1|8|con||hocgioi|met hocgioi||học trò, cha mẹ|Đèn bàn sáng khuya khắp phố|Nhiều cửa sổ sáng cùng lúc|0
thi-truot|Thi trượt|t|b|1|3|met||hocdong|buon||trò, gia đình|Đứng trước bảng tên, dò lại lần nữa|Không hiện|0
kich-truong|Hội kịch của trường|t|v|1|3|||dongdoi le|vui dong than||học trò, phụ huynh|Cái cây biết đi vấp ngã giữa sân khấu|Trường sáng đèn buổi tối|0
tro-cu-ve|Trò cũ về thăm thầy|t|a|0|6|on||nentieng|than vui||trò cũ, thầy|Thầy gọi đúng tên sau hai mươi năm|Không hiện|0
lop-chat|Lớp chật, học trong lớp tạm|t|c|1|2||hocdong chatcho||met kiennghi||học trò, thầy|Ba đứa một bàn, trò ngồi cả bậu cửa|Dãy lớp tạm trắng sau trường|0||| full-class:.6
hoc-bong|Suất học được trả tiền|t|v|1|1.5|hocgioi||quydu nentieng|du on vui||trò nghèo, người trao|Cầm tờ giấy bằng hai tay|Bản tin vui|0
tro-nghich-ra-chuyen|Trò nghịch hoá ra phát hiện|t|v|1|1.2|hocgioi||dongdoi|sangkien vui hu||trò, thầy|Khói tím, rồi một tiếng reo|Khói màu trên mái trường|0
la-thu-gio-hoc|Lá thư chuyền tay trong lớp|t|v|0|8|quen||con|yeu vui||người viết, người chuyền, người nhận|Mẩu giấy đi qua sáu bàn|Không hiện|0
lop-toi|Lớp tối cho người lớn|t|a|1|5||thatnghiep mocoi|quydu|tainghe quen vui|thatnghiep|người học, thầy|Bàn tay chai cầm bút, viết tên mình|Trường sáng đèn buổi tối|0
hai-truong-dau|Hai trường thi đấu|t|v|1|3|||dongdoi hocgioi|thang vui gian dong||hai đội, cổ động|Hò tới khản giọng|Vòng chấm quanh sân|0||light-bulb
thay-gioi-bo-di|Thầy giỏi bị nơi khác mời đi|t|c|1|1||nentieng||hocdong thieunguoi buon||thầy, học trò|Cả lớp đứng ở cổng tiễn|Không hiện|0||| full-class:.4
truong-vang|Trường đóng bớt lớp vì ít trẻ|t|b|2|0.6|itcon|||xa thatnghiep kiennghi||thầy, học trò còn lại|Dãy ghế úp lên bàn|Một dãy cửa sổ tối hẳn|0||| few-births:.7
xe-buyt-vang|Chuyến xe buýt vàng buổi sáng|t|v|0|60|con||quen|quen vui||lũ trẻ, bác tài|Một đứa chạy theo, cả xe gõ kính bảo bác tài dừng|Đốm vàng đi vòng từng khu rồi về trường|0|bus
toi-thu-sau|Bóng bầu dục tối thứ Sáu|t|v|2|4|||dongdoi doanket|thang vui dong doanket||hai đội, ban nhạc, cả phố|Cậu dự bị vào sân phút cuối, cả khán đài hỏi tên|Một sân sáng trắng, phố quanh đó vắng tanh|0|light-bulb
vu-hoi-cuoi-cap|Vũ hội cuối cấp|t|v|1|4|con||yeu quen|vui yeu than||học trò, cha mẹ đứng chụp ảnh|Bố thắt nơ hộ, lộn ngược; cả nhà đứng hiên vẫy|Nhà thể chất sáng đèn màu|0|light-bulb
thi-danh-van|Thi đánh vần|t|v|0|5|con||hocgioi|hocgioi vui||học trò, người đọc từ|Cả khán phòng nín thở vì một chữ câm|Không hiện|0|print
nghi-vi-tuyet|Trường đóng cửa vì tuyết|t|v|1|4|tuyet con|||vui than quen||lũ trẻ cả phố|Mặc áo ngủ chạy ra, dốc nào cũng có xe trượt|Chấm nhỏ kín các con dốc|0||dome
ban-banh-gay-quy|Bán bánh gây quỹ cho lớp|t|a|0|10|con||hocdong quen|vui quen du||học trò, phụ huynh|Mua lại chính cái bánh mình nướng|Không hiện|0
giai-thieu-nhi|Trận bóng chày của lũ nhỏ|t|v|0|14|con||dongdoi|vui dongdoi quen||lũ trẻ, phụ huynh hò hét|Đánh trúng bóng rồi chạy nhầm hướng|Sân nhỏ sáng tới tối|0|newspaper
the-thu-vien|Thẻ thư viện đầu tiên|t|a|0|10|con|||vui hocgioi||đứa trẻ, người thủ thư|Viết tên mình to gấp đôi ô|Không hiện|0|print
hop-hoc-khu|Hội đồng trường họp mở|t|c|1|2|||hocdong kiennghi phe|kiennghi phe quen||phụ huynh, thầy cô, hội đồng trường|Mỗi người hai phút, chuông reo vẫn nói tiếp|Nhà thể chất sáng khuya|0|ballot|| full-class:.4
no-hoc-phi|Thư báo nợ tiền học|n|c|1|5|||hocgioi thatnghiep|no met||người mới ra trường|Đọc con số hai lần rồi úp tờ giấy xuống|Không hiện|0|savings-bank computer|| poor-home:.4`,
'Chợ và siêu thị': `
mac-ca|Mặc cả tới cùng|c|v|0|80|||dat dong|vui quen||người mua, người bán|Bỏ đi ba bước rồi được gọi lại|Không hiện|0||supermarket
mon-la|Món lạ về hàng|c|v|0|10||moi re|du|dong vui||chủ hàng, người ăn thử|Vòng người, có đứa trẻ nhăn mặt|Không hiện|0
mon-cuoi|Hai người cùng cầm món cuối|c|v|0|12||khan dong||quen gian||hai người mua|Không ai buông, rồi bẻ đôi|Không hiện|0
an-thu|Ăn thử hết cả dãy|c|v|0|20|||dong re|vui||người ăn, người bán|Đi một vòng, no rồi về tay không|Không hiện|0
khach-quen|Thành khách quen|c|a|0|40|quen|||than||khách, chủ|Chưa gọi đã có món|Không hiện|0
em-be-duoi-ban|Đứa trẻ trốn dưới sạp|c|v|0|10|con||dong|vui||trẻ, chủ sạp|Thấy đôi chân nhỏ và vỏ bánh|Không hiện|0
tiem-cu-nghi|Tiệm lâu đời nghỉ bán|c|a|1|1|vang|gia mat||than buon|vang|chủ già, khách ba đời|Khách tới chỉ để ngồi thêm một lần|Một biển hiệu cũ tắt|0
xe-ban-do-an|Xe bán đồ ăn đậu góc phố|c|v|0|20|||dong re|quen vui dong||chủ xe, người xếp hàng|Hết món đầu bảng đúng lúc tới lượt|Vệt chấm ngắn quanh một chiếc xe|0|car
cho-nong-dan|Chợ nông dân sáng thứ Bảy|c|v|1|12|||re quen|quen vui re||người trồng, người mua|Quả cà chua xấu nhất lại ngon nhất|Dãy mái trắng mọc rồi tan trước trưa|0|supermarket
ban-do-truoc-san|Bán đồ cũ trước sân|c|v|0|20|||moi no xa|quen vui du||chủ nhà, người ghé|Mua về đúng cái đèn mình bán năm ngoái|Không hiện|0|car`,
'Kinh tế': `
ban-re|Ngày bán rẻ|c|v|1|6|re|||dong vui du|re|chủ hàng, khách|Xếp hàng từ sáng, ôm về quá tay|Dòng chấm dồn về chợ|0
het-hang|Hết hàng, xếp hàng dài|c|c|1|3|khan|||dong gian batman||khách, người bán|Hàng người lách vào nhau|Vệt chấm dài trước chợ|0||| dear-goods:.6
hang-e|Hàng ế chất đống|c|t|1|4||vang dat||re no||chủ, người làm|Thùng xếp cao hơn người|Không hiện|0||| slow-shop:.6
can-dieu|Cân điêu bị lộ|c|c|1|1.5|||dat no khan|taitieng gian vang||chủ, khách, người cân lại|Đặt lên cân nhà bên, kim lệch|Không hiện|0
hai-tiem-dua|Hai tiệm đối diện đua nhau|c|v|1|3|moi||vang|re vui thu||hai chủ tiệm|Bảng giá sửa ba lần một buổi|Hai ô sáng rực đối nhau|0
so-no-cho|Ghi sổ cho khách nợ|c|a|0|25|quen||no dat|no on||chủ, khách|Gạch một vạch, không hỏi bao giờ trả|Không hiện|0
chuyen-hang-ve|Chuyến hàng xa về|c|v|1|5||khan dat|viecnhieu|re dong vui|khan dat|người chở, cả chợ|Trẻ chạy theo xe từ đầu phố|Đoàn xe chậm vào chợ|0
tich-tru|Tích trữ chờ giá|c|c|2|0.8|du||khan muabao|khan dat bimat||người buôn, người khuân đêm|Kho đầy khoá kín, chợ trống|Xe chạy khuya về một kho|0||| dear-goods:.7
mo-rong-tiem|Tiệm mở sang nhà bên|c|v|1|2|dong||du|viecnhieu thieunguoi vui||chủ, thợ xây|Đục tường, khách bước qua gạch|Một mái dài gấp đôi|0
tang-luong|Tăng lương|l|v|1|4||viecnhieu thieunguoi|dong|du vui||chủ, thợ|Đếm lại hai lần, cười|Không hiện|0
cat-gio|Cắt bớt giờ làm|l|c|1|4|vang|||no batman met||chủ, thợ|Về lúc trời còn sáng, không ai vui|Xưởng tắt đèn sớm|0||| no-jobs:.4
don-lon|Trúng đơn hàng lớn|l|v|2|1.5|||nentieng re tainghe|viecnhieu thieunguoi du||chủ, thợ, người đặt|Cả xưởng reo, rồi nhìn nhau: làm sao kịp|Xưởng sáng đèn suốt đêm|0
mat-moi|Mất mối hàng|l|c|1|2|||dat taitieng siet|vang gian||chủ, người giao|Thư mở ra, gấp lại|Khói xưởng mỏng đi|0||| no-jobs:.4
thuong-mua|Thưởng cuối mùa|l|v|1|4||dong viecnhieu||du vui on||chủ, thợ|Phong bì phát theo hàng, ai cũng liếc nhau|Không hiện|0
tho-mua-xuong|Thợ góp vốn mua lại xưởng|l|v|2|0.3|vang||doanket dongdoi|moi doanket viecnhieu|vang|thợ, chủ cũ|Đổi biển hiệu, ký hai mươi cái tên|Xưởng nhả khói trở lại|0
may-thay-nguoi|Máy làm thay người|l|b|2|0.5|sangkien||dat thieunguoi|thatnghiep batman re|thieunguoi|thợ, chủ, người chế máy|Một máy chạy, bốn người đứng nhìn|Không hiện|0|gear|| no-jobs:.7
vo-no-day-chuyen|Vỡ nợ kéo theo nhau|p|b|3|0.2|no vang||so dat|thatnghiep vang so no|dong|chủ tiệm, chủ xưởng, thợ|Ba tiệm cùng hạ biển trong một tuần|Một dãy phố tối dần từng ô|1||| no-jobs:.8
cho-doi-len|Chợ đời đi lên|p|v|3|0.5|viecnhieu|||du dong dat chatcho|vang|cả thành phố|Áo mới, biển mới, ai cũng vội|Phố sáng đèn thêm, cần cẩu mọc|0
cho-doi-xuong|Chợ đời đi xuống|p|b|3|0.4|vang||khan so dat|thatnghiep so re|viecnhieu dong|cả thành phố|Bảng "cho thuê" treo dần|Phố thưa đèn từng tháng|1||| no-jobs:.6
nguoi-toi|Người nơi khác tới tìm việc|p|t|2|2|viecnhieu|||quen chatcho hocdong|thieunguoi|người mới, chủ trọ|Va li, tờ giấy ghi địa chỉ nhàu nát|Dòng chấm từ cổng thành phố vào|0||| no-roof:.5
nguoi-di|Người trẻ bỏ đi nơi khác|p|b|2|1.2|thatnghiep|chatcho batman||xa itcon thieunguoi|thatnghiep|người đi, người ở lại|Ngoái lại một lần ở cổng|Dòng chấm ra cổng, nhà tắt đèn|0||| few-births:.4
tien-nha-len|Tiền nhà tăng|k|c|1|4|chatcho|||no batman kiennghi||chủ nhà, người thuê|Tờ giấy dán cửa, đọc ba lần|Không hiện|0||| high-rent:.7
khu-len-gia|Khu cũ thành chỗ sang|k|t|2|0.5|moi dong|||dat du xa||dân cũ, người mới|Tiệm sửa giày thành tiệm hoa|Một khu đổi màu mái|0||| high-rent:.5
gia-nha-sut|Giá nhà sụt|p|c|3|0.2|xa||vang so|no|chatcho|chủ nhà, người mua|Bảng bán hạ giá lần thứ tư|Nhiều nhà tối liền nhau|0||| old-houses:.4
rut-tien|Cả phố đổ đi rút tiền|p|c|3|0.15|so no||tindon|canquy batman no||người gửi, người giữ tiền|Hàng người từ sáng, không ai nói gì|Vệt chấm quấn quanh một nhà|0|savings-bank
giao-thuong|Mở đường buôn với nơi xa|p|v|3|0.3|||nentieng du doanket|re viecnhieu moi|khan|người đứng đầu, đoàn buôn|Cờ lạ, tiếng lạ, mùi gia vị|Đoàn xe dài qua cổng|0
bi-chan-hang|Bị nơi khác chặn hàng|p|c|3|0.2|||phe thu taitieng|khan dat vang||người buôn, người giữ cổng|Xe quay đầu trước cổng|Cổng vắng xe nhiều ngày|0||| dear-goods:.6
no-hui|Quỹ khu phố bị rút ruột|k|c|1|0.8|no quen||taitieng|thu no gian||người giữ quỹ, hàng xóm|Cả phố đứng trước một nhà khoá cửa|Không hiện|1||| poor-home:.5
gop-hui|Góp quỹ giúp một nhà trong phố|k|a|0|8|quen||no than|on du|no|cả phố, một gia đình|Cái lọ ở quầy quán, ai ghé cũng bỏ vào|Không hiện|0
tre-khoi-nghiep|Sạp nước chanh của lũ trẻ|k|v|0|6|con||nong le|vui du||lũ trẻ, khách người lớn|Trả dư tiền, lũ trẻ họp khẩn|Không hiện|0
cho-tan-som|Thuê thêm người trông tiệm|c|t|0|6|dong||thieunguoi|viecnhieu quen|thatnghiep thieunguoi|chủ, người mới|Người mới gói hàng lần đầu, buộc mãi không xong|Không hiện|0
mat-bao-hiem|Mất việc là mất luôn bảo hiểm|h|c|1|3|thatnghiep||om con thai|so no||cả nhà|Đếm số thuốc còn lại trong lọ|Không hiện|1|antibiotic !health-cover
giay-thue-nha-dat|Giấy báo thuế nhà đất|h|c|1|10|||dat no gia|no gian kiennghi||chủ nhà|So với giấy của nhà bên, rồi đi hỏi cho ra lẽ|Không hiện|0||| poor-home:.3
pho-chinh-vang|Phố chính vắng vì trung tâm mua sắm|c|b|2|0.4|vang||dat|thatnghiep kiennghi buon||chủ tiệm, khách cũ|Bảng "cảm ơn bốn mươi năm" dán sau cửa kính|Phố chính tối dần, bãi xe ngoài rìa sáng trưng|0|mall|| slow-shop:.7`,
'Chỗ làm': `
bua-trua-chung|Bữa trưa chung cả xưởng|l|v|0|60|quen||met|than vui|gian|thợ|Mỗi người một hộp, ăn hộp người khác|Không hiện|0
tro-dua-xuong|Trò đùa ở chỗ làm|l|v|0|25|quen||vui|vui gian||người bày trò, người dính|Đi cả buổi với tờ giấy sau lưng|Không hiện|0
nguoi-hoc-viec|Người học việc đầu tiên|l|a|1|4|tainghe||thieunguoi gia|than on|thieunguoi|thợ già, người học|Đứng nhìn ba tháng mới được cầm búa|Không hiện|0
tiec-nghi-huu|Tiệc chia tay người nghỉ hưu|l|a|1|5|gia||tainghe|than vui thieunguoi||người nghỉ, đồng nghiệp|Trao lại chùm chìa khoá, đi ba bước quay lại dặn|Không hiện|0
sua-may-nhanh|Thợ mày mò làm nhanh hơn|l|v|1|3|tainghe||met thieunguoi|sangkien vui||thợ, người nhìn|Tháo tung ra, chủ nhìn mà run|Không hiện|0
thu-hong|Thử món mới, hỏng|l|v|1|3|sangkien|||hu vui tainghe||người chế, người xem|Bụp một tiếng, ai cũng sờ lông mày|Một cụm khói nhỏ|0
thu-duoc|Thử món mới, chạy được|l|v|2|0.8|sangkien||tainghe du dongdoi|nentieng moi vui|sangkien|người chế, cả phố|Im một giây rồi ồ lên|Đám đông quanh một nhà|0
lap-hoi-tho|Lập hội thợ|l|c|2|0.5|batman||met doanket|phe dongdoi doanket kiennghi||thợ, chủ|Họp sau giờ làm, có người canh cửa|Một phòng sáng đèn khuya|0||| angry-shop:.6
chu-lam-cung-tho|Chủ xuống làm cùng thợ|l|a|1|3|thieunguoi||viecnhieu|than on|gian batman|chủ, thợ|Áo đẹp dính dầu, cả xưởng nhìn trộm|Không hiện|0
doi-ca-giup|Đổi ca giúp bạn|l|a|0|18|quen||om con|on than|met|hai người thợ|Vỗ vai, về sớm một người|Không hiện|0
an-trua-tren-dam|Thợ dựng thép ăn trưa trên dầm|l|v|0|6|||viecnhieu quen|vui than||thợ dựng khung|Mười một hộp cơm, một người sợ độ cao giấu mọi người|Hàng chấm trên nóc khung thép|0|steel-frame`,
'Khu phố': `
don-ngo|Cả phố ra dọn vỉa hè|k|a|1|5|racro||doanket kiennghi|doanket quen|racro|cả phố|Chổi, nước, tiếng gọi từng nhà|Phố sáng màu trở lại|0
com-ca-ngo|Tiệc cả con phố|k|v|1|5|quen||le than|than doanket vui|gian|cả phố|Chặn hai đầu phố, bàn nối bàn, bếp nướng kê giữa đường|Một con phố sáng rực|0
hang-xom-on|Hàng xóm ồn|k|c|0|20|||chatcho dong|gian||hai nhà|Gõ tường, bên kia gõ lại|Không hiện|0
thang-ba-nam|Mượn thang ba năm chưa trả|k|v|0|6|quen|||on gian vui||hai nhà|Người mượn gọi nó là "thang nhà mình"|Không hiện|0
rac-u|Rác ứ sau nhà|k|c|1|3||thieunguoi chatcho dong|canquy|racro om kiennghi||dân phố, đội dọn|Bước qua, bịt mũi|Vệt nâu trên bản đồ khu|0||| many-sick:.5
chiem-duong|Lũ trẻ chiếm cả con đường|k|v|0|25|con|||vui than||lũ trẻ, người lái phải chờ|Có xe tới thì hô một tiếng, cả bọn dạt vào lề rồi lại ùa ra|Chấm nhỏ chạy vòng giữa phố|0
nha-moi-ve-ngo|Nhà mới dọn tới, hàng xóm sang chào|k|a|0|14|||moi chatcho|quen vui||nhà mới, hàng xóm|Mỗi nhà một đĩa bánh, để kín bậc thềm|Một ô cửa mới sáng|0
nha-hoang|Nhà bỏ hoang thành cứ điểm của lũ trẻ|k|v|1|2|xa con|||vui than so||lũ trẻ, người chủ cũ|Mật khẩu, bảng gỗ, một cây nến|Đèn nhỏ trong nhà tối|0
tuan-dem|Cả phố thay nhau đi tuần|k|a|1|2|so||doanket|doanket quen|so|dân phố|Hai người một đèn, một bình trà|Đốm đèn đi vòng khu|0||| crime:.3
giu-cay|Cả phố giữ một cái cây|k|a|2|0.4|kiennghi|||phe doanket||dân phố, thợ chặt|Nắm tay thành vòng quanh gốc|Vòng chấm quanh một tán xanh|0
meo-tren-mai|Đội cứu hoả gỡ con mèo trên cây|k|v|1|2|thucung|||on quen vui||chủ mèo, đội cứu, đám đông|Mèo tự xuống lúc thang vừa tới|Xe đỏ đứng yên, đám đông ngửa cổ|0
vuon-chung|Đất trống thành vườn chung|k|v|1|1.5|hu||doanket itcon|than vui moi|hu|dân phố|Luống rau cong queo, tấm biển viết tay|Một ô xanh mới|0||| old-houses:.3
hop-xom|Họp khu phố, ai cũng nói cùng lúc|k|v|1|3|kiennghi|||phe quen vui||dân phố, người chủ trì|Gõ bàn, không ai nghe|Một phòng sáng, nhiều chấm|0
thu-co-cao|Thư nhắc cỏ cao quá một gang|k|v|0|6|||quen thu|gian kiennghi vui||hội chủ nhà, người bị nhắc|Cắt đúng một nửa sân để phản đối|Không hiện|0|car
bua-banh-cuu-hoa|Bữa bánh kếp của trạm cứu hoả|k|a|1|3|||doanket on|quen doanket vui||lính cứu hoả, cả khu|Trẻ đội mũ sụp mắt; còi hú là cả đội bỏ chảo chạy|Cửa đỏ mở toang, chấm người ra vào|0
hai-bien-bau-cu|Hai nhà cắm hai biển bầu cử, vẫn mượn máy cắt cỏ|k|a|0|4|phieu quen|||than vui|gian|hai hàng xóm|Đẩy máy cắt cỏ qua đúng giữa hai tấm biển|Không hiện|0|mayor
vach-do|Nhà băng từ chối vì địa chỉ nhà|h|b|1|3|||du chatcho|buon gian kiennghi batman||gia đình xin vay, người nhà băng|Hồ sơ đủ cả; tấm bản đồ sau lưng người nhà băng có vạch đỏ|Một khu không có cần cẩu nào|1|red-line|| old-houses:.6`,
'Chính trị': `
don-kien-nghi|Viết đơn kiến nghị|k|t|1|4||racro tac chatcho hu gian|quen|kiennghi dongdoi||người viết, người ký|Chuyền tay từng nhà, có người ký hai lần|Không hiện|0
duoc-tra-loi|Đơn được trả lời|k|a|1|1.5|kiennghi||quydu phieu|vui doanket|kiennghi batman|người viết đơn, viên chức|Đọc to giữa phố, vỗ tay|Bản tin|0
don-bi-lo|Đơn bị bỏ quên|k|c|1|1.5|kiennghi||canquy phe|batman gian|kiennghi|người viết đơn, viên chức|Tờ đơn kê chân bàn|Không hiện|0||| unrest:.5
den-ky-chon|Tới kỳ chọn người đứng đầu|p|t|2|0.25|||batman|phieu tindon||cả thành phố|Người dán giấy, người xé giấy|Hai màu cờ chia khu|0
ra-ung-cu|Một người thường ra ứng cử|p|v|2|0.4|phieu||nentieng kiennghi on|phe vui||người ứng cử, hàng xóm|Đứng trên thùng gỗ, run giọng|Đám đông nhỏ ở một góc chợ|0|mayor
hai-to-bo-nhiem|Hai người cùng cầm giấy bổ nhiệm của vua|p|c|3|0.06|||batman phe thu|phe so batman||hai người được cử sang, hội đồng|Hai tờ giấy, hai con dấu, một cái ghế|Hai lá cờ trên hai mái nhà|0|governor
hua-truoc-dam-dong|Hứa trước đám đông|p|v|1|1|phieu|||tindon vui on||người nói, đám đông|Trẻ con bắt chước điệu bộ|Đám chấm ở quảng trường|0
that-hua|Lời hứa bị lôi ra lại|p|c|2|0.4|tindon kiennghi||canquy|batman taitieng||người đứng đầu, người nhớ dai|Có người đọc lại đúng từng chữ|Bản tin|0||| unrest:.4
mua-long|Phát quà lấy lòng|p|c|2|0.4|phieu||du phe|bimat on vui||người phát, người nhận|Nhận quà rồi vẫn bàn tán|Không hiện|0
tranh-luan|Tranh luận giữa quảng trường|p|t|2|0.5|phe||kiennghi phieu|tindon quen||hai phe, người nghe|Vỗ tay cho cả hai bên|Vòng chấm quanh bục|0
bat-tay|Hai phe bắt tay|p|a|2|0.4|phe||than on mat|doanket vui|phe batman|hai người đứng đầu phe|Ngập ngừng, rồi cả quảng trường ồ lên|Hai màu cờ trộn lại|0
chia-tien-quy|Họp chia ngân sách|p|c|2|1|kiennghi||canquy quydu|phe gian viecnhieu|kiennghi|hội đồng, các nhóm|Cùng một cái bánh vẽ trên bảng|Toà nhà lớn sáng đèn khuya|0||| empty-purse:.4
quy-du|Cuối năm quỹ dư|p|v|2|0.4||viecnhieu du||quydu vui|canquy|người giữ sổ|Cộng lại ba lần vì không tin|Bản tin|0
giam-thue|Giảm thuế|p|v|2|0.3|quydu|||du vui re|quydu no|người đứng đầu, dân|Người thu thuế được mời nước|Bản tin|0
quy-can|Quỹ cạn|p|c|3|0.25|canquy||dich hu thatnghiep|batman phe||người giữ sổ, người đứng đầu|Đèn toà nhà lớn tắt bớt cho đỡ tốn|Bản tin|0||| empty-purse:.8
kiem-so|Kiểm sổ, lòi ra chỗ hụt|p|c|2|0.4|bimat||batman canquy|taitieng tindon canquy|bimat|người kiểm, người bị kiểm|Chồng sổ, một trang bị xé|Bản tin|0
di-cho-bi-hoi|Người đứng đầu đi chợ, bị hỏi khó|c|v|1|2||dat kiennghi||kiennghi vui||người đứng đầu, người bán hàng|Cả chợ dừng tay nghe|Đám chấm quây một người|0
cuu-tro|Cứu trợ người thất nghiệp|p|a|2|0.6|thatnghiep||quydu batman|on canquy|no|người nhận, người phát|Xếp hàng, có người nhường chỗ|Hàng chấm trước toà nhà lớn|0||| poor-home:.3
bo-luat-cu|Bỏ một luật cũ|p|v|2|0.4|siet||kiennghi phe|vui tindon|siet|người đòi, người chống|Gỡ tấm biển cấm, có người giữ làm kỷ niệm|Bản tin|0
doan-khach-xa|Đoàn khách phương xa ghé|p|v|2|0.6|||nentieng du|dong quen vui viecnhieu||khách, người đón|Tập chào trước ba ngày, tới nơi vẫn sai|Đoàn xe lạ, cờ lạ|0
nguoi-cua-nam|Người của năm|p|v|1|1|nentieng||on thang|vui on thang||người được chọn|Ngơ ngác tìm xem gọi ai|Bản tin vui|0
sinh-nhat-thanh-pho|Sinh nhật thành phố|p|v|2|1|||quydu doanket|le vui doanket||cả thành phố|Già trẻ tập chung một bài hát|Đèn bật cùng lúc khắp nơi|0
dem-so-dan|Đếm sổ dân, năm nay ít trẻ|p|t|2|0.5|itcon|||kiennghi tindon||người đếm, người đứng đầu|Lật sổ, trang trẻ sơ sinh mỏng|Bản tin|0||| few-births:.8
ho-tren-duong|Cả khu cá xem bao giờ vá ổ gà|k|v|0|3||hu tac||vui kiennghi||dân khu|Trồng hoa vào ổ gà|Không hiện|0||| slow-roads:.3
nguoi-tre-len-ghe|Người trẻ nhất vào hội đồng|p|v|2|0.3|phieu||hocgioi dongdoi|vui phe sangkien||người trẻ, các cụ|Ghế quá cao, chân đung đưa|Bản tin|0
hai-phut-moi-nguoi|Hội đồng họp mở, mỗi người nói hai phút|p|v|1|3|kiennghi||gian tac|quen vui|gian|dân phố, hội đồng|Người thứ chín chỉ lên để khen cái cây trước nhà|Phòng họp sáng khuya|0|mayor
phieu-tien-truong|Dân bỏ phiếu vay tiền xây trường|p|t|2|0.4|hocdong||kiennghi con|viecnhieu phe moi|hocdong|phụ huynh, người không có con|Biển "đồng ý" và "không" cắm xen kẽ trên bãi cỏ|Một ngôi trường mới sau hai mùa|0|ballot
xin-doi-phan-khu|Phiên họp xin xây cao hơn|k|c|2|1|chatcho||du moi|phe viecnhieu kiennghi|chatcho|chủ đất, dân phố|Mô hình toà nhà bằng bìa, hai bên cùng chỉ vào bóng của nó|Hai mùa sau, một cần cẩu|0|zoning|| no-roof:.5
bai-nhiem|Gom chữ ký bãi nhiệm thị trưởng|p|c|2|0.2|batman||taitieng|phieu phe tindon|batman|người gom chữ ký, thị trưởng|Bàn gấp trước cửa hàng, một người ký hai lần|Bản tin|0|mayor|| unrest:.6
tuyen-the-cong-dan|Lễ tuyên thệ thành công dân|p|a|2|0.8|||moi doanket quen|vui doanket than||người tuyên thệ, gia đình|Cả phòng giơ tay, một đứa bé giơ theo|Bậc thềm toà án đầy cờ nhỏ|0|mayor
goi-lam-boi-tham|Được gọi làm bồi thẩm|n|t|1|3|tienan|||quen met||mười hai người lạ|Người xin về sớm lại là người nghe kỹ nhất|Không hiện|0|proof-court
di-bo-doi-phieu|Đoàn người đi bộ đòi quyền bầu|p|a|2|0.5|||batman doanket|doanket phe kiennghi||người đi đầu, người xem rồi nhập đoàn|Biển viết tay, một bà cụ xin đi cùng|Dòng chấm trắng về toà thị chính|0|ballot|vote-for-all
cat-bang|Cắt băng khánh thành|p|v|2|0.4|moi||nentieng|vui dong doanket||thợ xây, thị trưởng, cả thành phố|Kéo không cắt nổi, ba người cùng bóp|Bóng bay thả lên từ một công trình mới|0|print`,
'Riêng đời thuộc địa': `
chuyen-ben-gieng|Chuyện bên giếng|k|v|0|80|||quen|quen tindon||người gánh nước|Gầu thả xuống mà quên kéo|Chấm người tụ quanh giếng|0|well|sewer
rao-nham|Người rao đọc nhầm tin|k|v|0|6|||dong say|tindon vui||người rao, đám đông|Cả chợ chạy tới sai chỗ|Chấm người đổ sai hướng rồi quay lại|0|crier|telephone
hat-rong|Người hát dạo tới quán trọ|k|v|1|5|||le dong|vui dong tindon||người hát, cả quán|Quên cả rót rượu|Một quán sáng tới khuya|0|crier|screen
boc-ngo|Cả thị trấn bóc ngô chung|k|v|1|4|||doanket le|vui yeu doanket||nhiều nhà|Ai bóc trúng bắp đỏ thì được chọn bạn nhảy|Nhà kho sáng đèn, nhạc vọng ra đồng|0|plough|engine
lon-song|Con lợn sổng giữa chợ|c|v|0|5|||dong le|vui hu||chủ lợn, cả chợ|Cả chợ chụp hụt|Vệt chấm chạy ngoằn ngoèo|0|well|car
dau-vat|Đấu vật giữa bãi cỏ chung|k|v|1|3|||le say|thang nentieng vui||hai người đấu, người xem|Vòng người hò, cỏ bay|Vòng chấm quanh sân|0|apprentice|screen
dung-nha-kho|Dựng nhà kho trong một ngày|k|a|1|5||hu matnha moi|than doanket|on than|hu matnha|chủ nhà, cả thị trấn|Sáng là đống gỗ, chiều có mái, tối có tiệc|Một mái mới mọc giữa trưa|0|shingle|iron-frame
khau-chan|Cả nhóm khâu chung một tấm chăn|k|a|0|12|||con cuoi|than quen vui||những người khâu|Mỗi người một ô vải, ô nào cũng có chuyện|Không hiện|0|loom|power-loom
dem-ke-ma|Đêm kể chuyện ma biển|h|v|0|20|||con vang|vui so||người kể, lũ trẻ|Bóng tay in lên vách|Không hiện|0|candle|screen
chu-dau-tien|Đứa trẻ đọc được chữ đầu tiên|t|a|0|4|con|||hocgioi vui||trẻ, bà giáo|Dò tay trên tấm bảng gỗ có cán, đọc to|Không hiện|0|script|newspaper
ve-bay-le-so|Vẽ bậy ở lề sổ nhà thờ|t|v|0|5|||met hocgioi|vui||người chép, người phát hiện|Con cá voi đội mũ ông mục sư|Không hiện|0|script|newspaper
thu-qua-bien|Thư bên kia biển tới sau bốn tháng|n|a|0|9|xa||buon moi|than vui|xa|người nhận, người đọc hộ|Đọc hai lần, rồi đọc to cho cả bếp nghe|Không hiện|0|sail|telegraph
hoc-viec-ngay-dau|Ngày đầu học việc ở nhà thầy thợ|l|a|1|3|tainghe||con|than on quen||thầy, trò|Đeo tạp dề quá rộng, ai cũng chỉnh giúp|Không hiện|0|apprentice|factory-line
duc-chuong|Cả thị trấn góp đồng đúc chuông|p|v|2|0.3|||doanket mat|doanket vui nentieng||thợ đúc, mọi nhà|Nứt ngay tiếng đầu, vẫn treo lên, ai cũng khen tiếng hay|Quầng đỏ giữa đêm, rồi tiếng chuông đầu|0|forge|factory-line
tap-ngua|Tập cưỡi ngựa, ngã lên ngã xuống|n|v|0|8|||con du|vui thucung||người tập, con ngựa|Con ngựa đứng yên nhìn người dưới đất|Không hiện|0|horse|car
me-ruou-tao|Mẻ rượu táo đầu mùa|l|v|0|5|||le|say vui dong||người ủ, người nếm|Người nếm thử nếm hơi kỹ|Quán sáng đèn khuya|0|cider|engine
xem-boi-gieng|Soi giếng tìm người thương|n|v|0|7|||yeu le|yeu vui||người soi, đám bạn|Thấy mặt đứa bạn ló phía sau|Không hiện|0|well|sewer
tau-ve|Tàu về bến sau nửa năm|p|v|1|3|||xa le|vui re dong than|khan|thuỷ thủ, người nhà, con vẹt|Con vẹt xuống trước thuyền trưởng|Cánh buồm ngoài mũi, chấm người đổ ra bến|0|sail|steamboat
tau-mac-can|Tàu mắc cạn ngoài mũi đá|p|c|2|0.6||muabao matnguon||khan so thuong doanket||thuỷ thủ, dân chài|Dân chài chèo ra trong sương, kéo từng người lên|Đốm đèn nhỏ ngoài biển tối|1|sail|lighthouse| slow-rescue:.3
den-bien-sang|Đêm đầu hải đăng sáng|p|a|2|0.15|||so|vui doanket viecnhieu|so|người gác đèn, dân bến|Trẻ đếm: một, hai, ba, lại sáng|Một vệt sáng quét qua mái nhà|0|lighthouse|telegraph
chia-kho-ngo|Cuối đông chia nhau kho ngô|k|a|1|2|khan||doanket than|on doanket|khan|các nhà, người giữ kho|Đong bằng mũ, nhà đông trẻ được đong trước|Chấm người xếp hàng trước kho|0|plough|canning
bi-doc-ten|Bị đọc tên giữa nhà thờ|n|c|1|2||no gian say||taitieng buon||người bị đọc tên, cả nhà thờ|Không ai quay đầu, ai cũng nghe|Không hiện|0|sabbath
ngu-gat-nha-tho|Ngủ gật trong nhà thờ|n|v|0|15|met|||vui|met|người ngủ, người cầm sào buộc lông|Bật dậy hát to, sai bài|Không hiện|0|sabbath
sao-choi|Sao chổi treo trên tháp nhà thờ|p|v|2|0.1|||so|tindon vui so||cả thị trấn|Mục sư nói một kiểu, bà bán cá nói một kiểu|Vệt trắng dài trên trời ba đêm|0||telegraph
thong-doc-moi|Thống đốc mới xuống tàu|p|t|2|0.15|||batman|tindon phe quen||thống đốc, dân bến|Tóc giả ướt mưa, chào nhầm người đánh xe|Tàu lớn, cờ lạ, bến đông|0|governor
hop-thi-tran|Họp thị trấn trong nhà thờ|p|v|1|3|||kiennghi gian|quen phe kiennghi||người có phiếu, người đứng ngoài cửa sổ|Cãi hai giờ về cái hàng rào thả bò|Nhà thờ sáng đèn ngày thường|0|council
khong-mua-tra|Cả phố thôi uống trà đóng thuế|p|c|2|0.6|||batman|doanket phe khan||dân phố, người bán trà|Uống nước lá cây trong vườn, khen ngon mà nhăn mặt|Chợ thưa hẳn một góc|0|crown-tax
tuyen-bo-tu-lap|Đọc tuyên bố tự lập giữa quảng trường|p|v|3|0.1|batman doanket|||vui doanket phe|batman|người đọc, cả thành phố|Đọc tới câu thứ ba thì chuông đã kéo|Lửa mừng trên mọi ngọn đồi|0|crown-tax pamphlet`,
'Đất và tự do': `
hop-giao-uoc|Họp giữ giao ước với người Wampanoag|p|t|2|1|||doanket|quen doanket||người đại diện Wampanoag, người đại diện hội đồng|Đọc lại từng dòng bằng hai thứ tiếng; bên Wampanoag hỏi vì sao năm nay lại có cây bị đốn phía trong vạch|Đốm lửa bên hàng đá trắng|0|treaty
cho-ven-song|Phiên chợ bên cửa sông|c|v|1|6|||re quen|quen re than||người bán cá Wampanoag, người thị trấn|Bà bán cá chê cái ấm đồng hàn dối, rồi vẫn mua, với nửa giá|Thuyền và xe tụ bên bờ|0|treaty|rail
lan-vach|Thị trấn cắm cọc trên đất đã hứa không lấn|p|b|3|0.2|chatcho|||xa thu batman||người ra lệnh cắm cọc, gia đình Wampanoag bị đuổi khỏi nhà|Người nhà ấy cầm tờ giao ước đọc to trước hàng cọc; người đóng cọc vẫn đóng|Hàng đá trắng biến mất, mái nhà mọc phía bên kia|1|treaty
doi-dat-ra-toa|Người Wampanoag mang giao ước cũ ra toà|p|t|2|0.3|||kiennghi batman|kiennghi tindon batman||người đứng kiện Wampanoag, luật sư, bồi thẩm đoàn|Toà không hỏi tờ giấy thật hay giả; toà hỏi họ có còn là một dân tộc không, và ba đời trong nhà cùng ra trả lời|Chấm người trước toà|0|proof-court newspaper !treaty
tra-dat-ven-thac|Người Wampanoag lấy lại đất bên suối cá trích|p|a|3|0.1|kiennghi||quydu doanket|doanket vui|kiennghi|người Wampanoag theo đuổi việc này, hội đồng|Ký xong không ai đọc lời cảm ơn; việc đầu tiên họ làm là dỡ cái đập chắn cá|Một vạt xanh đổi chủ trên bản đồ|0|mayor !treaty
hoi-ven-thac|Bữa nghêu vùi cát của người Wampanoag, mời cả thành phố|k|v|1|1|||doanket|quen than vui dong||người đầu bếp Wampanoag, khách trong thành phố|Đá nóng, rong biển, nghêu và ngô vùi dưới cát; khách hỏi món này có từ bao giờ, đầu bếp đáp: từ trước cái thành phố này|Khói trắng trên bãi, vòng người ngồi quanh|0|mayor
don-xin-tu-do|Đơn đòi tự do trước hội đồng|p|c|2|1|mattudo||batman doanket|kiennghi batman doanket||người viết đơn, người đọc đơn|Bốn người ký tên, một người đọc to từng dòng; hội đồng cho gác lại, họ viết lá thứ hai|Nhà họp đông, người đứng cả ngoài cửa sổ|1|slavery
ra-toa-doi-tu-do|Kiện ra toà, giành lại tự do|n|c|2|0.6|mattudo||kiennghi|vui phe nentieng|mattudo|người đứng kiện, người làm chứng|Người đứng kiện tự tìm nhân chứng, tự kể lại từng năm; bồi thẩm đoàn bàn tới tối|Chấm người trước toà|1|slavery proof-court
bo-tron|Trốn khỏi nơi giữ mình làm nô lệ|n|c|1|1.5|mattudo||xa|xa so bimat|mattudo|người đi, người quen không khai|Đã học giờ con nước từ mùa trước; sáng ra tờ giấy treo thưởng dán ở bến, không ai nhận là có thấy|Không hiện|1|slavery
mua-tu-do|Dành tiền nhiều năm để chuộc người nhà|h|t|1|0.8|mattudo||than du|than no doanket|mattudo|người trả tiền, người được chuộc|Phải trả tiền để được là cha mẹ của chính con mình; ký xong, tờ giấy cất ở chỗ khô nhất nhà|Không hiện|1|slavery
bo-che-do-no-le|Chế độ nô lệ bị bãi bỏ|p|t|3|0.2|kiennghi|||doanket phe|mattudo kiennghi|những người đã đòi tự do bao năm, cả thị trấn|Không ai được trả công cho những năm đã mất; ngay chiều ấy có người đi tìm người nhà, có người tới đòi tiền công|Chuông đánh giữa ngày thường|1|slavery
tim-nguoi-nha|Đăng báo tìm người nhà bị bán đi|h|t|1|1|xa||mat|than vui|xa|người tìm, người được tìm|Mẩu tin ghi tên mẹ, nơi bị bán, năm bị bán; phần lớn không có hồi âm, lần này có một lá thư|Không hiện|1|newspaper !slavery|radio
ten-trong-so-cu|Đọc lại tên những người bị bắt làm nô lệ|t|a|1|0.6|||hocgioi kiennghi|hocgioi doanket||con cháu của họ, học trò lục sổ cũ|Con cháu đọc, học trò lật sổ: mỗi người một dòng, tên, nghề, nơi từng ở|Một viên đá tưởng niệm mới ở góc phố|1|computer !slavery`,
'Bến cảng và mùa màng': `
ca-trich-ve|Cá trích về suối, cả khu ra đếm|k|v|1|1|||con quen|vui quen dong||lũ trẻ, người ghi sổ|Đếm tới chín mươi thì quên, đếm lại từ đầu|Chấm người dọc con suối|0||dome
phuoc-tau|Lễ ban phước đoàn tàu cá|p|v|2|1|||quen doanket|vui dong doanket||dân chài, cả bến|Tàu nào cũng giăng cờ; con tàu nhỏ nhất chở đông người nhất|Đoàn tàu đi vòng quanh cảng|0|light-bulb|dome
giu-cho-tuyet|Kê ghế giữ chỗ đậu xe vừa xúc tuyết|k|v|0|8|tuyet||met|gian vui||người xúc tuyết, người tìm chỗ đậu|Cái ghế bếp cũ đứng giữa hai đống tuyết, không ai dám nhấc|Không hiện|0|car|self-drive
suong-day|Sương dày kín bến, còi sương rúc cả đêm|p|t|1|2||||tac quen||cả bến|Đi ngang nhau mới nhận ra nhau|Chỉ còn nóc nhà trên lớp trắng|0|lighthouse|dome
thi-chowder|Thi nấu chowder|c|v|1|1.5|||quen le|vui quen dong||người thi, người chấm|Cãi nhau xem chowder có được bỏ cà chua hay không|Dãy nồi bốc khói trên quảng trường|0`,
'Riêng quãng giữa': `
coi-tan-ca|Còi tan ca, cả phố đổ ra|k|v|0|60|||met|quen dong vui||thợ|Mũ tung lên, quán đầy trong một phút|Dòng chấm lớn từ xưởng toả ra|0|factory-line|computer
nguoi-danh-thuc|Người gõ cửa sổ đánh thức|k|v|0|30|||met|quen||người gõ, người ngủ|Cây sào dài gõ lên tầng hai|Đèn bật lần lượt theo phố|0|clock-tower factory-line|telephone
chuyen-tau-dau|Chuyến tàu đầu tiên vào ga|p|v|3|0.1|||nentieng|vui dong viecnhieu moi||cả thành phố|Bà cụ bịt tai mà cười|Vệt khói trắng vào thành phố|0|rail|car
doc-bao-chung|Đọc báo chung một tờ|k|v|0|25|||vang thatnghiep|tindon quen||người đọc, người nghe|Năm cái đầu quanh một tờ giấy|Không hiện|0|newspaper|screen
den-dau-pho|Đèn đầu tiên sáng ở đầu phố|k|v|1|0.6|||so|vui doanket|so|người thắp đèn, cả phố|Trẻ chạy theo người thắp đèn|Một chuỗi đốm vàng mới|0|gas-lamp|screen
xe-dap-dau|Cả phố chung một chiếc xe đạp|k|v|0|6|||con|vui than||chủ xe, cả phố|Ghi sổ lượt đi, có người gian|Không hiện|0|bicycle|car
goi-nham-so|Gọi nhầm số, nói chuyện nửa giờ|n|v|0|10|||buon vang|quen vui||hai người lạ|Tựa tường, xoắn dây|Không hiện|0|telephone|mobile
quan-ngam|Quán rượu giấu sau tiệm bánh|c|v|1|6|||say vui|say vui bimat||chủ quán, khách, người gác cửa|Mua một ổ bánh, nói nhỏ một câu, tủ bánh mở ra|Tiệm bánh sáng lúc hai giờ đêm|0|dry-law
nghe-dai-chung|Cả nhà quây quanh cái đài|h|v|0|30|||than|than vui||cả nhà, nhà bên nghe ké|Đúng đoạn gay cấn thì đài rè|Không hiện|0|radio|screen`,
'Lễ trong năm': `
le-ta-on|Bàn Lễ Tạ ơn|h|a|1|40|||xa than gia|than vui on|xa gian|cả nhà, một người khách không có chỗ về|Ghế đủ kiểu quanh một bàn, người đến muộn vẫn có phần|Nhà nào cũng sáng cùng một buổi chiều|0|holidays
ga-tay-chay|Con gà tây cháy đen, cả nhà ăn bánh mì kẹp|h|v|0|6|||than met|vui than||người nấu, cả nhà|Mở lò, khói ra trước|Không hiện|0|holidays
xin-keo|Halloween, trẻ gõ cửa xin kẹo|k|v|1|30|con||quen vui|vui quen dong||lũ trẻ, người phát kẹo|Ma, cướp biển và một cái máy giặt đi chung hàng|Đốm cam trước hiên, chấm nhỏ đi từng nhà|0|light-bulb
phao-hoa-4-7|Pháo hoa mồng 4 tháng 7|p|v|2|1|||doanket quydu|vui dong doanket quen||cả thành phố|Chăn trải bãi cỏ, chó chui gầm giường|Chùm sáng nở trên sông, kính các toà tháp sáng theo|0|holidays
dua-giang-den|Cả phố đua giăng đèn cuối năm|k|v|1|8|||quen du dongdoi|vui quen thu||các nhà trong phố|Nhà này thêm một con tuần lộc, sáng mai nhà kia có hai|Một phố sáng gấp ba phố bên|0|light-bulb
dem-nguoc|Đếm ngược đêm giao thừa|p|v|2|1|||doi yeu|vui yeu dong||cả thành phố|Người lạ ôm nhau, một đôi quên nhìn đồng hồ|Quảng trường kín chấm, tháp đổi màu cùng lúc|0|light-bulb`,
'Trời đất': `
tuyet-day|Tuyết dày một đêm|p|t|2|1.5||||tuyet tac||cả thành phố|Sáng ra cái gì cũng tròn và im|Cả thành phố trắng, đường hiện dần theo người xúc|0||dome
loc-xoay|Chuông báo lốc xoáy|p|c|3|0.1||||so hu hientruong quen||cả thành phố|Cả nhà xuống hầm, nhà bên gõ cửa xin vào|Mây xoáy, từng khu tối rồi sáng lại|1||dome`,
'Riêng đời nay': `
xem-bong|Cả phố xem trận chung kết|k|v|1|6|||dongdoi|vui say doanket dong||cả phố|Một tiếng hét vọng ra từ mọi nhà|Mọi cửa sổ nháy cùng lúc|0|screen|memory-copy
lac-trong-sieu-thi|Lạc nhau trong siêu thị|c|v|0|10|||con dong|vui quen||hai người, người đọc loa|Loa gọi tên một người đàn ông bốn mươi tuổi|Không hiện|0|supermarket|helper-bot
doi-diem-lay-noi|Cắt phiếu giảm giá, tới nơi thì hết hạn|c|v|0|12|||no|vui||người gom, thu ngân|Cả xấp phiếu, tờ to nhất hết hạn hôm qua|Không hiện|0|supermarket|air-meter
xe-dau-tien|Chiếc xe đầu tiên của nhà|h|v|1|5|du|||vui no tac||cả nhà|Rửa xe dù chưa đi đâu|Không hiện|0|car|self-drive
tap-lai|Tập lái xe với người nhà|h|v|0|8|||con|gian vui||người tập, người đạp phanh hộ|Chết máy giữa ngã tư|Không hiện|0|car|self-drive
hop-phu-huynh|Buổi gặp thầy cô|t|v|0|10|con|||quen gian||phụ huynh, thầy|Người lớn ngồi ghế trẻ con, đầu gối chạm cằm|Trường sáng đèn buổi tối|0|telephone|helper-bot
nham-nhom-lop|Nhắn nhầm vào nhóm phụ huynh|t|v|0|9|con||met|vui tindon||người nhắn, cả nhóm|Đập tay lên trán giữa đường|Không hiện|0|mobile|memory-copy
nhay-cong-vien|Nhảy theo ban nhạc ở công viên|k|v|0|20|||gia dongdoi|dongdoi vui quen||người nhảy, ban nhạc|Cụ ông xin nhảy một bài, cả vòng dạt ra|Đốm người đều nhịp|0|screen|light-grav
lay-nham-com|Ai đó ăn mất hộp cơm trong tủ lạnh|l|v|0|15|quen|||vui gian||hai đồng nghiệp|Tờ giấy dán tủ ngày càng dài|Không hiện|0|fridge|food-tower
tiec-cuoi-nam|Tiệc cuối năm ở công ty|l|v|1|3|||du viecnhieu|say vui bimat than||cả công ty|Sếp hát, không ai dám dừng nhạc|Một toà nhà nháy đèn màu|0|screen|helper-bot
di-bien|Cả nhà lái xe đi chơi xa|h|v|1|6|du|||vui than met||cả nhà|Xe chất tới nóc, hát sai lời suốt sáu tiếng, quên đúng một cái gối|Không hiện|0|car|dome
cho-den-do|Chờ đèn đỏ giữa phố không người|n|v|0|24|||met say|vui||người đi một mình, người lạ bên kia đường|Hai người cùng đứng chờ, nhìn nhau rồi cùng cười|Không hiện|0|traffic-light|self-drive
tu-do-me-gui|Thùng đồ mẹ gửi lên ký túc xá|h|a|0|20|xa||than|than vui|xa|mẹ ở xa, con|Mở thùng, mỗi hộp dán một tờ giấy dặn|Không hiện|0|fridge|food-tower
tru-mua-chung|Trú mưa chung một mái|n|v|0|15|muabao|||quen vui||hai người lạ|Nhích vào cho nhau, tạnh rồi vẫn đứng|Không hiện|0|light-bulb|dome
giao-nham-hang|Giao nhầm hàng, thành quen|k|v|0|12|||moi|quen vui||người giao, hai nhà|Hai nhà mở hộp của nhau|Không hiện|0|mobile|med-drone
chay-quanh-pho|Giải chạy tháng Tư|p|v|2|1|||dongdoi quydu|dongdoi vui tac||người chạy, người phát nước|Người về cuối được vỗ tay to nhất|Dải chấm chảy qua các phố|0|traffic-light|light-grav
noi-canh-ky-luc|Cái bánh táo to nhất vùng|p|v|2|0.5|||doanket re|vui doanket dong||đầu bếp, cả thành phố|Cắt bằng xẻng làm vườn, ai cũng được một miếng|Vòng người đông quanh quảng trường|0|supermarket|food-tower
chup-anh-cuoi|Chụp ảnh cưới giữa phố|h|v|0|8|hon|||vui tac||đôi, thợ ảnh, xe phải chờ|Tài xế thò đầu ra khen|Không hiện|0|light-bulb car|memory-copy
phim-ngoai-troi|Bãi chiếu phim cho xe hơi|k|v|1|4|||nong|vui dong quen||cả khu|Xe đỗ thành hàng, chó chạy ngang màn hình đúng đoạn buồn|Một ô sáng lớn giữa khu|0|screen car|memory-copy`,
'Riêng đời sau': `
mua-sao-qua-vom|Ngắm mưa sao qua vòm|p|v|2|1|||yeu|vui quen||cả thành phố|Nằm ngửa giữa đường, đèn tắt hết|Cả thành phố tắt đèn cùng lúc|0|dome
phong-nhe|Trưa nhảy trong phòng nhẹ|n|v|0|30|||met buon|vui dongdoi|buon|người nhảy|Lộn một vòng, mũ bay chậm|Không hiện|0|light-grav
la-rau-dau|Luống rêu đầu tiên nảy lá|k|a|1|2|||itcon doanket|vui moi||người trồng, cả khu|Cả khu cúi nhìn một chiếc lá|Một ô xanh mới dưới vòm|0|moss-air
may-hoc-noi-bay|Máy giúp việc học nói bậy|h|v|0|8|||con|vui gian||máy, đứa trẻ, bà nội|Máy lễ phép nói một câu rất tệ|Không hiện|0|helper-bot
dat-ten-cho-may|Đặt tên cho máy giúp việc|h|a|0|9|||con gia|than vui||cả nhà, máy|Dán tên lên ngực máy, nó đứng thẳng hơn|Không hiện|0|helper-bot
chia-gio-tho|Chia cho nhau một giờ thở|n|a|1|5|than|||on|met no|hai người|Áp hai đồng hồ vào nhau|Hai đốm sáng chạm nhau|0|air-meter
sinh-nhat-hai-lich|Một năm hai sinh nhật|h|v|0|12|||con gia|vui than||cả nhà|Cãi nhau xem lịch nào mới đúng|Không hiện|0|dome
may-dau-nham|Máy giao hàng đậu nhầm ban công|k|v|0|12|||moi|quen vui thucung||máy, chủ nhà, con mèo|Con mèo nhận luôn gói hàng|Không hiện|0|med-drone
mua-theo-lich|Mưa theo lịch, ai cũng ra tắm|p|v|1|4|||nong con|vui quen dong||cả thành phố|Xếp ghế chờ, đúng giờ thì chạy ra|Màn mưa vuông vức qua từng khu|0|rain-maker
xem-ky-uc-cu|Lớp xem ký ức của cụ|t|a|1|3|gia||con|hocgioi vui on||cụ già, học trò|Cả lớp cùng đưa tay sờ con ngựa không có thật|Không hiện|0|memory-copy
thi-may-tu-che|Học trò thi máy tự chế|t|v|1|2|||hocgioi dongdoi|sangkien vui thang||học trò, giám khảo|Máy thắng cuộc vì ngã đẹp nhất|Vòng chấm trên mái trường|0|helper-bot
cho-linh-kien|Phiên chợ đổi linh kiện|c|v|0|15|||sangkien re|vui quen sangkien||người đổi, người ngắm|Đổi một cánh tay lấy hai con mắt|Một dãy đốm nhiều màu|0|helper-bot
dem-tat-den|Đêm cả khu tắt đèn|k|a|1|3|||itcon buon|than vui||cả khu|Kể chuyện bằng giọng thật|Một khu tối hẳn mà không ai sợ|0|dome
bua-rau-that|Bữa có rau trồng bằng đất|h|v|0|12|||du|vui||cả nhà|Chụm đầu ngửi một củ hành|Không hiện|0|food-tower
co-voi-may|Đánh cờ với máy trong ca trực|l|v|0|12|||vang|vui than||người trực, máy|Máy giả vờ nghĩ lâu cho lịch sự|Không hiện|0|helper-bot
nha-moc-sai|Nhà tự mọc thêm cái phòng lạ|h|v|1|2|||con chatcho|vui||cả nhà, thợ tỉa nhà|Phòng tròn, cửa cao bằng đầu gối|Một mái phồng lên khác thường|0|grow-house
xe-tu-lai-vong|Xe tự lái chở nhầm, thành một buổi đi chơi|n|v|0|8|||xa|vui quen||hai khách, chiếc xe|Xe xin lỗi suốt đường|Không hiện|0|self-drive
doi-mat-mot-ngay|Đổi mắt nhìn một ngày|n|a|1|2|gian|||than vui|gian thu|hai người giận nhau|Bỏ gương ra, không ai nói gì một lúc|Không hiện|0|debate-mirror`,
};
// 115 loại cũ: cấp, sắc
export const CU = `gap-nguoi-la nt|uong-qua-chen nc|cai-vat nc|lam-khuya lt|tam-su na|tre-di-lac hc|nhat-duoc-vi na|quan-dong cv|mua-lon pt|ket-than na|phai-long nv|to-tinh nv|bi-tu-choi nb|noi-ghen nc|nguoi-thu-ba nc|cau-hon nv|dam-cuoi hv|huy-hon hb|chia-tay nb|ly-hon hb|lam-lanh na|co-thai hv|sinh-con hv|sinh-doc-duong hc|buoc-lon hv|ra-rieng ht|tron-hoc tt|bo-nha-di hb|nhan-nuoi ha|cham-nguoi-gia ha|tranh-thua-ke hc|doan-tu ha|truyen-nghe la|vay-no ht|tra-no hv|doi-no hc|vo-no hb|phat-len hv|mo-tiem cv|dong-cua-tiem cb|gia-tang pc|co-bac nc|cho-muon na|nhan-viec lv|mat-viec lb|thang-chuc lv|tai-nan-lao-dong lb|dinh-cong lc|thanh-tho-gioi lv|nghi-ra-thu-moi lv|ban-hang-hong cc|thieu-nguoi-lam lc|moc-tui cc|trom-nha kc|danh-nhau nc|tong-tien nc|an-mang kb|phong-hoa kc|bat-giu kc|bat-nham kb|xet-xu pc|man-han nt|lam-chung nc|buon-lau kc|om nt|khoi-benh nv|o-dich pb|cap-cuu nc|cuu-kip na|cuu-khong-kip nb|mat-vi-benh hb|mat-tuoi-gia hb|dam-tang hb|sa-vao-nghien nb|bo-duoc-ruou na|guc-vi-met lc|dam-xe kc|don-hien-truong kt|chay-nha kc|chua-chay kc|chay-lan kb|sap-nha kb|nga-song kc|mat-nguon pt|ngap pc|nang-han pc|bao-lon pc|rung-dat pc|chung-tay ka|bau-cu pt|ra-luat pc|bieu-tinh pc|be-boi pc|cat-cuu-ho pc|tang-thue pc|xay-lon pv|quyen-gop ka|tin-don kt|le-mua pv|hoi-cho cv|tiec-nha hv|thi-tai pv|dung-bia ka|den-doi-mau ka|doan-phim-lan pv|ngay-tuong-niem pa|hoa-don-vien hc|van-dong-ho pc|suong-nuot-pho kc|hut-khi pc|ban-ky-uc nb|ban-luu-thuc hc|may-xin-ten pt`;
// 115 loại cũ: món phải có, món làm nó hết. Thay cho trường `thoi` và bảng `ERAS.doi`
export const CU_MON = { 'den-doi-mau':['light-bulb'], 'doan-phim-lan':['mobile'], 'ngay-tuong-niem':['holidays'], 'hoa-don-vien':['antibiotic','!health-cover'], 'van-dong-ho':['factory-line','factory-hours'], 'suong-nuot-pho':['coal'], 'hut-khi':['air-meter'], 'ban-ky-uc':['memory-copy'], 'ban-luu-thuc':['echo'], 'may-xin-ten':['helper-bot'],
  'ly-hon':[,'no-divorce'], 'bau-cu':['mayor'], 'mat-nguon':['gas-lamp'], 'mua-lon':[,'dome'], 'bao-lon':[,'dome'], 'ngap':[,'dome'], 'nang-han':[,'dome'], 'nga-song':[,'dome'], 'buon-lau':['ledger'], 'be-boi':['print'] };
