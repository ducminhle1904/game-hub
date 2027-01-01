// Sự kiện mới (đợt 2) và nhãn cho 115 loại cũ. Mỗi dòng:
// mã | tên | cấp | sắc | cỡ | lần/1.000 dân/năm | cần đủ | cần một trong | dễ hơn khi | ghi | xoá | vai | thấy ở phố | thấy từ xa | mức che | có món (đủ hết) | không còn món | bực vì vấn đề
// Cấp: n người, h họ hàng, t trường, c chợ hay siêu thị, l chỗ làm, k khu phố, p thành phố. Sắc: v vui, a ấm, t thường, c căng, b buồn.
// KHÔNG ghi "thời nào". Cột "có món", "không còn món" trỏ tới phát minh hoặc luật đang có trong thành phố.
export const T2 = { dat:['giá cao','thành phố'], re:['hàng dư, giá rẻ','thành phố'], viecnhieu:['nhiều việc làm','thành phố'], quydu:['ngân quỹ dư','thành phố'], phieu:['sắp chọn người đứng đầu','thành phố'], itcon:['ít trẻ con','thành phố'],
  kiennghi:['có đơn đang chờ trả lời','khu'], racro:['rác và nước bẩn','khu'], chatcho:['chật chỗ ở','khu'], hocdong:['lớp chật','trường'], thang:['vừa thắng cuộc','nơi'], hocgioi:['học giỏi','người'], sangkien:['có ý tưởng chưa thử','người'], dongdoi:['có hội nhóm','người'], thucung:['nuôi con vật','nhà'] };
export const MOI = {
'Đời thường': `
nuoi-thu|Rước một con vật về nuôi|h|v|0|14|||con vang buon|thucung vui||cả nhà, con vật|Bế con vật lấm lem về, trẻ chạy vòng quanh|Không hiện|0
thu-cung-lac|Con vật đi lạc được dắt về|k|a|0|9|thucung||dong le|quen on vui||chủ, người dắt về|Dán giấy tìm, hôm sau có người gõ cửa|Không hiện|0
trong-cay|Trồng cây trước cửa|k|a|0|18|||moi con doanket|vui quen||chủ nhà, hàng xóm|Đào hố, tưới, cây lớn dần theo năm|Phố xanh dần qua nhiều năm|0
nau-chay|Nấu cháy món đầu tiên|n|v|0|25|||moi yeu cuoi|vui quen||người nấu, người ăn liều|Khói bếp, hai người cười ngất|Không hiện|0
mua-mon-mo|Mua được món để dành đã lâu|n|v|0|22|du|||vui|du|người mua, chủ tiệm|Ôm gói về, đi nhanh hơn thường ngày|Không hiện|0
tap-buoi-sang|Cùng tập mỗi sáng|k|v|0|30|quen||gia buon|dongdoi vui|met|nhóm quen mặt|Vươn vai theo một người, ai cũng lệch nhịp|Chấm người tụ lúc sáng sớm|0
thu-cho-nguoi-xa|Viết thư cho người xa|n|a|0|16|xa||buon mat|than|xa|người viết, người nhận|Ngồi bên cửa sổ, viết rồi xoá|Không hiện|0||mobile
xach-do-giup|Xách đồ giúp người già|n|a|0|40|gia||quen|on quen||người trẻ, người già|Đi chậm lại cho bằng bước người kia|Không hiện|0
tra-on|Trả ơn đúng lúc người kia khó|n|a|0|10|on||no om thatnghiep matnha|than vui|on no|người mang ơn, người từng giúp|Đặt cái gói lên bàn rồi đi ngay, người kia chạy theo|Không hiện|0
hat-ve-khuya|Hát trên đường về, người lạ hát theo|n|v|0|20|||say vui le thang|vui quen||người hát, người mở cửa sổ|Một câu bên này, một câu bên kia đường|Không hiện|0
do-cu|Dọn nhà gặp lại đồ cũ|h|a|0|14|||mat gia moi|than vui|gian|cả nhà|Bày cả sân, không ai dọn tiếp nữa|Không hiện|0
ngu-quen|Ngủ quên giữa buổi|n|v|0|30|met||nong|vui|met|người ngủ, người đậy áo cho|Gục trên ghế, ai đó đắp áo|Không hiện|0
choi-co|Ván cờ kéo dài ba ngày|k|v|0|12|||gia thatnghiep vang|than quen||hai kỳ thủ, người mách nước|Bàn cờ trước hiên, người đứng xem đông hơn|Không hiện|0
cau-ca|Đi câu về tay không|n|v|0|16|||thatnghiep gia buon|vui bimat|buon|người câu, người nghe kể|Dang tay kể con cá đã sổng|Không hiện|0
lap-hoi|Lập một hội chơi chung|k|v|1|5|quen||tainghe vang thang|dongdoi than quen||người rủ, hội viên|Tụ mỗi tuần cùng một chỗ|Một điểm sáng đều mỗi tuần|0
bo-nghe-theo-y-thich|Bỏ nghề theo điều mình thích|n|v|1|2|du||buon hocgioi dongdoi|vui sangkien thieunguoi||người đổi nghề, chủ cũ|Trả áo nghề, dựng cái bàn nhỏ ở góc chợ|Không hiện|0`,
'Họ hàng': `
gio-ho|Ngày giỗ, cả họ về|h|a|1|30|||mat xa gia|than vui no|xa gian|cả họ|Bàn nối bàn ra tới sân|Một nhà sáng, nhiều chấm dồn về|0
dat-ten|Cãi nhau vì tên đứa bé|h|v|0|13|con||gia|vui than||cha mẹ, ông bà|Mỗi người viết một tên, bốc thăm|Không hiện|0
ong-ba-ke|Ông bà kể chuyện ngày xưa|h|a|0|35|gia||con|bimat than vui||ông bà, cháu|Trẻ ngồi bệt quanh ghế|Không hiện|0
hai-nha-gap|Hai nhà gặp mặt|h|v|1|9|doi||du|quen vui gian||đôi, hai nhà|Ai cũng ngồi thẳng lưng quá mức|Không hiện|0
mung-tho|Mừng thọ|h|v|1|5|gia||du con|vui than on||người già, con cháu|Xếp hàng chúc, đứa nhỏ nhất ngủ gật|Một nhà sáng hơn phố|0
gui-tien-ve|Gửi tiền đỡ người nhà|h|a|0|15|du||than|on|no matnha|người gửi, người nhận|Phong bì, người nhận đếm hai lần|Không hiện|0
ba-doi-mot-nha|Ba đời ở chung một nhà|h|t|1|7||chatcho gia matnha||than gian|matnha|ba đời|Tối nào cửa sổ cũng đủ đèn|Không hiện|0||| no-roof:.3
cong-thuc-ba|Truyền lại món của bà|h|a|0|6|gia||con than|tainghe vui||bà, cháu|Bà không đong, cháu ghi vội|Không hiện|0
so-con|So con mình với con người ta|h|v|0|12|con||hocgioi le|gian met||hai nhà|Hai người mẹ cười, tay siết giỏ|Không hiện|0
anh-em-gop-von|Anh em góp vốn làm ăn|h|t|1|3|than||du tainghe viecnhieu|moi no than||anh em, chủ đất|Bắt tay ba người, vẽ xuống đất|Không hiện|0
nho-trong-con|Nhờ hàng xóm trông con|k|a|0|30|con||met viecnhieu|on than||cha mẹ, hàng xóm|Đưa con qua rào, quay lại đón lúc tối|Không hiện|0||| few-births:.2
con-ruc-re-ve|Con đi xa về mang theo người lạ|h|v|1|4|xa|||quen vui|xa|con, cha mẹ, người lạ|Mẹ nhìn từ đầu tới chân, rồi dọn thêm bát|Không hiện|0
hop-ho-chia-viec|Họp họ chia nhau chăm người già|h|c|1|4|gia||met no xa|than gian||anh chị em|Tờ giấy chia ngày, ai cũng né chủ nhật|Không hiện|0||| lonely-old:.4
do-dau|Nhận đỡ đầu một đứa trẻ|h|a|1|3|con||than nentieng|on than||người đỡ đầu, đứa trẻ|Trao món nhỏ, đứa trẻ không chịu buông tay|Không hiện|0`,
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
lop-chat|Lớp chật, học hai ca|t|c|1|2||hocdong chatcho||met kiennghi||học trò, thầy|Ba đứa một bàn, trò ngồi cả bậu cửa|Trường sáng đèn hai buổi|0||| full-class:.6
hoc-bong|Suất học được trả tiền|t|v|1|1.5|hocgioi||quydu nentieng|du on vui||trò nghèo, người trao|Cầm tờ giấy bằng hai tay|Bản tin vui|0
tro-nghich-ra-chuyen|Trò nghịch hoá ra phát hiện|t|v|1|1.2|hocgioi||dongdoi|sangkien vui hu||trò, thầy|Khói tím, rồi một tiếng reo|Khói màu trên mái trường|0
la-thu-gio-hoc|Lá thư chuyền tay trong lớp|t|v|0|8|quen||con|yeu vui||người viết, người chuyền, người nhận|Mẩu giấy đi qua sáu bàn|Không hiện|0
lop-toi|Lớp tối cho người lớn|t|a|1|5||thatnghiep mocoi|quydu|tainghe quen vui|thatnghiep|người học, thầy|Bàn tay chai cầm bút, viết tên mình|Trường sáng đèn buổi tối|0
hai-truong-dau|Hai trường thi đấu|t|v|1|3|||dongdoi hocgioi|thang vui gian dong||hai đội, cổ động|Hò tới khản giọng|Vòng chấm quanh sân|0
thay-gioi-bo-di|Thầy giỏi bị nơi khác mời đi|t|c|1|1||nentieng||hocdong thieunguoi buon||thầy, học trò|Cả lớp đứng ở cổng tiễn|Không hiện|0||| full-class:.4
truong-vang|Trường đóng bớt lớp vì ít trẻ|t|b|2|0.6|itcon|||xa thatnghiep kiennghi||thầy, học trò còn lại|Dãy ghế úp lên bàn|Một dãy cửa sổ tối hẳn|0||| few-births:.7`,
'Chợ và siêu thị': `
mac-ca|Mặc cả tới cùng|c|v|0|80|||dat dong|vui quen||người mua, người bán|Bỏ đi ba bước rồi được gọi lại|Không hiện|0||supermarket
mon-la|Món lạ về hàng|c|v|0|10||moi re|du|dong vui||chủ hàng, người ăn thử|Vòng người, có đứa trẻ nhăn mặt|Không hiện|0
mon-cuoi|Hai người cùng cầm món cuối|c|v|0|12||khan dong||quen gian||hai người mua|Không ai buông, rồi bẻ đôi|Không hiện|0
an-thu|Ăn thử hết cả dãy|c|v|0|20|||dong re|vui||người ăn, người bán|Đi một vòng, no rồi về tay không|Không hiện|0
khach-quen|Thành khách quen|c|a|0|40|quen|||than||khách, chủ|Chưa gọi đã có món|Không hiện|0
em-be-duoi-ban|Đứa trẻ trốn dưới sạp|c|v|0|10|con||dong|vui||trẻ, chủ sạp|Thấy đôi chân nhỏ và vỏ bánh|Không hiện|0
tiem-cu-nghi|Tiệm lâu đời nghỉ bán|c|a|1|1|vang|gia mat||than buon|vang|chủ già, khách ba đời|Khách tới chỉ để ngồi thêm một lần|Một biển hiệu cũ tắt|0`,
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
khu-len-gia|Khu cũ thành chỗ sang|k|t|2|0.5|moi dong|||dat du xa||dân cũ, người mới|Tiệm mì thành tiệm hoa|Một khu đổi màu mái|0||| high-rent:.5
gia-nha-sut|Giá nhà sụt|p|c|3|0.2|xa||vang so|no|chatcho|chủ nhà, người mua|Bảng bán hạ giá lần thứ tư|Nhiều nhà tối liền nhau|0||| old-houses:.4
rut-tien|Cả phố đổ đi rút tiền|p|c|3|0.15|so no||tindon|canquy batman no||người gửi, người giữ tiền|Hàng người từ sáng, không ai nói gì|Vệt chấm quấn quanh một nhà|0|savings-bank
giao-thuong|Mở đường buôn với nơi xa|p|v|3|0.3|||nentieng du doanket|re viecnhieu moi|khan|người đứng đầu, đoàn buôn|Cờ lạ, tiếng lạ, mùi gia vị|Đoàn xe dài qua cổng|0
bi-chan-hang|Bị nơi khác chặn hàng|p|c|3|0.2|||phe thu taitieng|khan dat vang||người buôn, người giữ cổng|Xe quay đầu trước cổng|Cổng vắng xe nhiều ngày|0||| dear-goods:.6
no-hui|Hụi xóm vỡ|k|c|1|0.8|no quen||taitieng|thu no gian||người giữ hụi, hàng xóm|Cả ngõ đứng trước một nhà khoá cửa|Không hiện|1||| poor-home:.5
gop-hui|Góp hụi giúp nhau|k|a|0|8|quen||no than|on du|no|cả ngõ|Đọc tên người được tháng này|Không hiện|0
tre-khoi-nghiep|Sạp nước chanh của lũ trẻ|k|v|0|6|con||nong le|vui du||lũ trẻ, khách người lớn|Trả dư tiền, lũ trẻ họp khẩn|Không hiện|0
cho-tan-som|Thuê thêm người trông tiệm|c|t|0|6|dong||thieunguoi|viecnhieu quen|thatnghiep thieunguoi|chủ, người mới|Người mới gói hàng lần đầu, buộc mãi không xong|Không hiện|0`,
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
doi-ca-giup|Đổi ca giúp bạn|l|a|0|18|quen||om con|on than|met|hai người thợ|Vỗ vai, về sớm một người|Không hiện|0`,
'Khu phố': `
don-ngo|Cả ngõ ra quét dọn|k|a|1|5|racro||doanket kiennghi|doanket quen|racro|cả ngõ|Chổi, nước, tiếng gọi từng nhà|Phố sáng màu trở lại|0
com-ca-ngo|Bữa ăn cả ngõ|k|v|1|5|quen||le than|than doanket vui|gian|cả ngõ|Bàn nối bàn giữa đường, xe phải vòng|Một ngõ sáng rực|0
hang-xom-on|Hàng xóm ồn|k|c|0|20|||chatcho dong|gian||hai nhà|Gõ tường, bên kia gõ lại|Không hiện|0
thang-ba-nam|Mượn thang ba năm chưa trả|k|v|0|6|quen|||on gian vui||hai nhà|Người mượn gọi nó là "thang nhà mình"|Không hiện|0
rac-u|Rác ứ ngoài ngõ|k|c|1|3||thieunguoi chatcho dong|canquy|racro om kiennghi||dân ngõ, đội dọn|Bước qua, bịt mũi|Vệt nâu trên bản đồ khu|0||| many-sick:.5
chiem-duong|Lũ trẻ chiếm cả con đường|k|v|0|25|con|||vui than||lũ trẻ, người lái phải chờ|Gôn bằng hai chiếc dép|Chấm nhỏ chạy vòng giữa phố|0
nha-moi-ve-ngo|Nhà mới dọn tới, cả ngõ ra chào|k|a|0|14|||moi chatcho|quen vui||nhà mới, hàng xóm|Mỗi nhà một món, để kín bậc cửa|Một ô cửa mới sáng|0
nha-hoang|Nhà bỏ hoang thành cứ điểm của lũ trẻ|k|v|1|2|xa con|||vui than so||lũ trẻ, người chủ cũ|Mật khẩu, bảng gỗ, một cây nến|Đèn nhỏ trong nhà tối|0
tuan-dem|Cả xóm thay nhau đi tuần|k|a|1|2|so||doanket|doanket quen|so|dân xóm|Hai người một đèn, một bình trà|Đốm đèn đi vòng khu|0||| crime:.3
giu-cay|Cả xóm giữ một cái cây|k|a|2|0.4|kiennghi|||phe doanket||dân xóm, thợ chặt|Nắm tay thành vòng quanh gốc|Vòng chấm quanh một tán xanh|0
meo-tren-mai|Cả phố cứu con mèo trên mái|k|v|1|2|thucung|||on quen vui||chủ mèo, đội cứu, đám đông|Mèo tự xuống lúc thang vừa tới|Xe đỏ đứng yên, đám đông ngửa cổ|0
vuon-chung|Đất trống thành vườn chung|k|v|1|1.5|hu||doanket itcon|than vui moi|hu|dân xóm|Luống rau cong queo, tấm biển viết tay|Một ô xanh mới|0||| old-houses:.3
hop-xom|Họp xóm, ai cũng nói cùng lúc|k|v|1|3|kiennghi|||phe quen vui||dân xóm, người chủ trì|Gõ bàn, không ai nghe|Một phòng sáng, nhiều chấm|0`,
'Chính trị': `
don-kien-nghi|Viết đơn kiến nghị|k|t|1|4||racro tac chatcho hu gian|quen|kiennghi dongdoi||người viết, người ký|Chuyền tay từng nhà, có người ký hai lần|Không hiện|0
duoc-tra-loi|Đơn được trả lời|k|a|1|1.5|kiennghi||quydu phieu|vui doanket|kiennghi batman|người viết đơn, viên chức|Đọc to giữa ngõ, vỗ tay|Bản tin|0
don-bi-lo|Đơn bị bỏ quên|k|c|1|1.5|kiennghi||canquy phe|batman gian|kiennghi|người viết đơn, viên chức|Tờ đơn kê chân bàn|Không hiện|0||| unrest:.5
den-ky-chon|Tới kỳ chọn người đứng đầu|p|t|2|0.25|||batman|phieu tindon||cả thành phố|Người dán giấy, người xé giấy|Hai màu cờ chia khu|0
ra-ung-cu|Một người thường ra ứng cử|p|v|2|0.4|phieu||nentieng kiennghi on|phe vui||người ứng cử, hàng xóm|Đứng trên thùng gỗ, run giọng|Đám đông nhỏ ở một góc chợ|0|mayor
tranh-ngoi|Hai người con cùng đòi nối ngôi|p|c|3|0.06|mat||phe thu|phe so batman||hai người con, các phường|Hai lá cờ cùng họ|Hai màu cờ chia lâu đài|1|lord
hua-truoc-dam-dong|Hứa trước đám đông|p|v|1|1|phieu|||tindon vui on||người nói, đám đông|Trẻ con bắt chước điệu bộ|Đám chấm ở quảng trường|0
that-hua|Lời hứa bị lôi ra lại|p|c|2|0.4|tindon kiennghi||canquy|batman taitieng||người đứng đầu, người nhớ dai|Có người đọc lại đúng từng chữ|Bản tin|0||| unrest:.4
mua-long|Phát quà lấy lòng|p|c|2|0.4|phieu||du phe|bimat on vui||người phát, người nhận|Nhận quà rồi vẫn bàn tán|Không hiện|0
tranh-luan|Tranh luận giữa quảng trường|p|t|2|0.5|phe||kiennghi phieu|tindon quen||hai phe, người nghe|Vỗ tay cho cả hai bên|Vòng chấm quanh bục|0
bat-tay|Hai phe bắt tay|p|a|2|0.4|phe||than on mat|doanket vui|phe batman|hai người đứng đầu phe|Ngập ngừng, rồi cả quảng trường ồ lên|Hai màu cờ trộn lại|0
chia-tien-quy|Họp chia tiền quỹ|p|c|2|1|kiennghi||canquy quydu|phe gian viecnhieu|kiennghi|hội đồng, các nhóm|Cùng một cái bánh vẽ trên bảng|Toà nhà lớn sáng đèn khuya|0||| empty-purse:.4
quy-du|Cuối năm quỹ dư|p|v|2|0.4||viecnhieu du||quydu vui|canquy|người giữ sổ|Cộng lại ba lần vì không tin|Bản tin|0
giam-thue|Giảm thuế|p|v|2|0.3|quydu|||du vui re|quydu no|người đứng đầu, dân|Người thu thuế được mời nước|Bản tin|0
quy-can|Quỹ cạn|p|c|3|0.25|canquy||dich hu thatnghiep|batman phe||người giữ sổ, người đứng đầu|Đèn toà nhà lớn tắt bớt cho đỡ tốn|Bản tin|0||| empty-purse:.8
kiem-so|Kiểm sổ, lòi ra chỗ hụt|p|c|2|0.4|bimat||batman canquy|taitieng tindon canquy|bimat|người kiểm, người bị kiểm|Chồng sổ, một trang bị xé|Bản tin|0
di-cho-bi-hoi|Người đứng đầu đi chợ, bị hỏi khó|c|v|1|2||dat kiennghi||kiennghi vui||người đứng đầu, bà hàng cá|Cả chợ dừng tay nghe|Đám chấm quây một người|0
cuu-tro|Cứu trợ người thất nghiệp|p|a|2|0.6|thatnghiep||quydu batman|on canquy|no|người nhận, người phát|Xếp hàng, có người nhường chỗ|Hàng chấm trước toà nhà lớn|0||| poor-home:.3
bo-luat-cu|Bỏ một luật cũ|p|v|2|0.4|siet||kiennghi phe|vui tindon|siet|người đòi, người chống|Gỡ tấm cáo thị, có người giữ làm kỷ niệm|Bản tin|0
doan-khach-xa|Đoàn khách phương xa ghé|p|v|2|0.6|||nentieng du|dong quen vui viecnhieu||khách, người đón|Tập chào trước ba ngày, tới nơi vẫn sai|Đoàn xe lạ, cờ lạ|0
nguoi-cua-nam|Người của năm|p|v|1|1|nentieng||on thang|vui on thang||người được chọn|Ngơ ngác tìm xem gọi ai|Bản tin vui|0
sinh-nhat-thanh-pho|Sinh nhật thành phố|p|v|2|1|||quydu doanket|le vui doanket||cả thành phố|Già trẻ tập chung một bài hát|Đèn bật cùng lúc khắp nơi|0
dem-so-dan|Đếm sổ dân, năm nay ít trẻ|p|t|2|0.5|itcon|||kiennghi tindon||người đếm, người đứng đầu|Lật sổ, trang trẻ sơ sinh mỏng|Bản tin|0||| few-births:.8
ho-tren-duong|Cả khu cá xem bao giờ vá ổ gà|k|v|0|3||hu tac||vui kiennghi||dân khu|Trồng hoa vào ổ gà|Không hiện|0||| slow-roads:.3
nguoi-tre-len-ghe|Người trẻ nhất vào hội đồng|p|v|2|0.3|phieu||hocgioi dongdoi|vui phe sangkien||người trẻ, các cụ|Ghế quá cao, chân đung đưa|Bản tin|0`,
'Riêng đời cổ': `
chuyen-ben-gieng|Chuyện bên giếng|k|v|0|80|||quen|quen tindon||người gánh nước|Gầu thả xuống mà quên kéo|Chấm người tụ quanh giếng|0|well|sewer
rao-nham|Người rao đọc nhầm tin|k|v|0|6|||dong say|tindon vui||người rao, đám đông|Cả chợ chạy tới sai chỗ|Chấm người đổ sai hướng rồi quay lại|0|crier|telephone
hat-rong|Kẻ hát rong tới quán|k|v|1|5|||le dong|vui dong tindon||người hát, cả quán|Quên cả rót rượu|Một quán sáng tới khuya|0|crier|screen
gat-chung|Cả làng gặt chung|k|a|1|4|||doanket nong|doanket du met||nhiều nhà|Hàng người khom lưng, trẻ mang nước|Ruộng đổi màu từng dải|0|plough|engine
lon-song|Con lợn sổng giữa chợ|c|v|0|5|||dong le|vui hu||chủ lợn, cả chợ|Cả chợ chụp hụt|Vệt chấm chạy ngoằn ngoèo|0|well|car
dau-vat|Đấu vật giữa sân|k|v|1|3|||le say|thang nentieng vui||hai đô vật, người xem|Vòng người hò, cát bay|Vòng chấm quanh sân|0|guild|screen
doi-cong|Đổi công làm mái|k|a|1|5||hu matnha|than|on than|hu matnha|chủ nhà, xóm|Chuyền rạ lên mái, dưới bếp nấu sẵn|Một mái mới màu vàng|0|thatch|iron-frame
dem-ke-rong|Đêm kể chuyện rồng|h|v|0|20|||con vang|vui so||người kể, lũ trẻ|Bóng tay in lên vách|Không hiện|0|candle|screen
chu-dau-tien|Đứa trẻ đọc được chữ đầu tiên|t|a|0|4|con|||hocgioi vui||trẻ, tu sĩ|Dò tay trên trang da, đọc to|Không hiện|0|script|print
ve-bay-le-sach|Vẽ bậy ở lề sách chép|t|v|0|5|||met hocgioi|vui||người chép, người phát hiện|Con ốc đánh nhau với hiệp sĩ|Không hiện|0|script|print
the-ket-nghia|Thề kết nghĩa|n|a|1|3|than|||on||hai người|Uống chung một chén, hai tay áp nhau|Không hiện|0|oath
le-nhan-tro|Lễ nhận trò của phường thợ|l|a|1|3|tainghe||con|than on quen||thầy, trò, cả phường|Đeo tạp dề quá rộng, ai cũng chỉnh giúp|Không hiện|0|guild|factory-line
duc-chuong|Cả thành góp đồng đúc chuông|p|v|2|0.3|||doanket mat|doanket vui nentieng||thợ đúc, mọi nhà|Mỗi nhà ném vào một món|Quầng đỏ giữa đêm, rồi tiếng chuông đầu|0|forge|factory-line
tap-ngua|Tập cưỡi ngựa, ngã lên ngã xuống|n|v|0|8|||con du|vui thucung||người tập, con ngựa|Con ngựa đứng yên nhìn người dưới đất|Không hiện|0|horse|car
me-mat-dau|Mẻ rượu mật đầu mùa|l|v|0|5|||le|say vui dong||người ủ, người nếm|Người nếm thử nếm hơi kỹ|Quán sáng đèn khuya|0|mead|engine
xem-boi-gieng|Soi giếng tìm người thương|n|v|0|7|||yeu le|yeu vui||người soi, đám bạn|Thấy mặt đứa bạn ló phía sau|Không hiện|0|well|sewer
san-ve-chia-thit|Lãnh chúa đi săn về chia thịt|p|v|1|1|||du le|on vui re||lãnh chúa, dân|Xếp hàng theo phường, trẻ được phần đuôi|Khói bếp khắp thành|0|lord`,
'Riêng quãng giữa': `
coi-tan-ca|Còi tan ca, cả phố đổ ra|k|v|0|60|||met|quen dong vui||thợ|Mũ tung lên, quán đầy trong một phút|Dòng chấm lớn từ xưởng toả ra|0|factory-line|computer
nguoi-danh-thuc|Người gõ cửa sổ đánh thức|k|v|0|30|||met|quen||người gõ, người ngủ|Cây sào dài gõ lên tầng hai|Đèn bật lần lượt theo phố|0|clock-tower factory-line|telephone
chuyen-tau-dau|Chuyến tàu đầu tiên vào ga|p|v|3|0.1|||nentieng|vui dong viecnhieu moi||cả thành phố|Bà cụ bịt tai mà cười|Vệt khói trắng vào thành phố|0|rail|car
doc-bao-chung|Đọc báo chung một tờ|k|v|0|25|||vang thatnghiep|tindon quen||người đọc, người nghe|Năm cái đầu quanh một tờ giấy|Không hiện|0|newspaper|screen
den-dau-pho|Đèn đầu tiên sáng ở đầu phố|k|v|1|0.6|||so|vui doanket|so|người thắp đèn, cả phố|Trẻ chạy theo người thắp đèn|Một chuỗi đốm vàng mới|0|gas-lamp|screen
xe-dap-dau|Cả xóm chung một chiếc xe đạp|k|v|0|6|||con|vui than||chủ xe, cả xóm|Ghi sổ lượt đi, có người gian|Không hiện|0|bicycle|car
goi-nham-so|Gọi nhầm số, nói chuyện nửa giờ|n|v|0|10|||buon vang|quen vui||hai người lạ|Tựa tường, xoắn dây|Không hiện|0|telephone|mobile`,
'Riêng đời nay': `
xem-bong|Cả phố xem một trận bóng|k|v|1|6|||dongdoi|vui say doanket dong||cả phố|Một tiếng "vào" vọng từ mọi nhà|Mọi cửa sổ nháy cùng lúc|0|screen|memory-copy
lac-trong-sieu-thi|Lạc nhau trong siêu thị|c|v|0|10|||con dong|vui quen||hai người, người đọc loa|Loa gọi tên một người đàn ông bốn mươi tuổi|Không hiện|0|supermarket|helper-bot
doi-diem-lay-noi|Gom điểm đổi cái nồi|c|v|0|12|||no|vui||người gom, thu ngân|Đếm tem, thiếu đúng một|Không hiện|0|supermarket|air-meter
xe-dau-tien|Chiếc xe đầu tiên của nhà|h|v|1|5|du|||vui no tac||cả nhà|Rửa xe dù chưa đi đâu|Không hiện|0|car|self-drive
tap-lai|Tập lái xe với người nhà|h|v|0|8|||con|gian vui||người tập, người đạp phanh hộ|Chết máy giữa ngã tư|Không hiện|0|car|self-drive
hop-phu-huynh|Họp phụ huynh|t|v|0|10|con|||quen gian||phụ huynh, thầy|Người lớn ngồi ghế trẻ con, đầu gối chạm cằm|Trường sáng đèn buổi tối|0|telephone|helper-bot
nham-nhom-lop|Nhắn nhầm vào nhóm lớp|t|v|0|9|con||met|vui tindon||người nhắn, cả nhóm|Đập tay lên trán giữa đường|Không hiện|0|mobile|memory-copy
nhay-cong-vien|Nhóm nhảy ở công viên|k|v|0|20|||gia dongdoi|dongdoi vui quen||người nhảy, người đứng xem|Cụ ông nhập bọn ở hàng cuối|Đốm người đều nhịp|0|screen|light-grav
lay-nham-com|Lấy nhầm hộp cơm|l|v|0|15|quen|||vui gian||hai đồng nghiệp|Ăn hết rồi mới đọc tên|Không hiện|0|fridge|food-tower
tiec-cuoi-nam|Tiệc cuối năm ở công ty|l|v|1|3|||du viecnhieu|say vui bimat than||cả công ty|Sếp hát, không ai dám dừng nhạc|Một toà nhà nháy đèn màu|0|screen|helper-bot
di-bien|Cả nhà đi biển|h|v|1|6|du|||vui than met||cả nhà|Xe chất tới nóc, quên đúng một đứa|Không hiện|0|car|dome
cho-den-do|Chờ đèn đỏ giữa phố không người|n|v|0|24|||met say|vui||người đi một mình, người lạ bên kia đường|Hai người cùng đứng chờ, nhìn nhau rồi cùng cười|Không hiện|0|traffic-light|self-drive
tu-do-me-gui|Tủ lạnh đầy đồ mẹ gửi|h|a|0|20|xa||than|than vui|xa|mẹ ở xa, con|Mở thùng xốp, mỗi hộp dán một tờ giấy dặn|Không hiện|0|fridge|food-tower
tru-mua-chung|Trú mưa chung một mái|n|v|0|15|muabao|||quen vui||hai người lạ|Nhích vào cho nhau, tạnh rồi vẫn đứng|Không hiện|0|light-bulb|dome
giao-nham-hang|Giao nhầm hàng, thành quen|k|v|0|12|||moi|quen vui||người giao, hai nhà|Hai nhà mở hộp của nhau|Không hiện|0|mobile|med-drone
chay-quanh-pho|Giải chạy quanh thành phố|p|v|2|1|||dongdoi quydu|dongdoi vui tac||người chạy, người phát nước|Người về cuối được vỗ tay to nhất|Dải chấm chảy qua các phố|0|traffic-light|light-grav
noi-canh-ky-luc|Nồi canh to nhất thành phố|p|v|2|0.5|||doanket re|vui doanket dong||đầu bếp, cả thành phố|Khuấy bằng mái chèo|Cột hơi trắng ở quảng trường|0|supermarket|food-tower
chup-anh-cuoi|Chụp ảnh cưới giữa phố|h|v|0|8|hon|||vui tac||đôi, thợ ảnh, xe phải chờ|Tài xế thò đầu ra khen|Không hiện|0|light-bulb car|memory-copy
phim-ngoai-troi|Chiếu phim ngoài trời|k|v|1|4|||nong|vui dong quen||cả khu|Chó chạy ngang màn hình đúng đoạn buồn|Một ô sáng lớn giữa khu|0|screen|memory-copy`,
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
export const CU = `gap-nguoi-la nt|uong-qua-chen nc|cai-vat nc|lam-khuya lt|tam-su na|tre-di-lac hc|nhat-duoc-vi na|quan-dong cv|mua-lon pt|ket-than na|phai-long nv|to-tinh nv|bi-tu-choi nb|noi-ghen nc|nguoi-thu-ba nc|cau-hon nv|dam-cuoi hv|huy-hon hb|chia-tay nb|ly-hon hb|lam-lanh na|co-thai hv|sinh-con hv|sinh-doc-duong hc|buoc-lon hv|ra-rieng ht|tron-hoc tt|bo-nha-di hb|nhan-nuoi ha|cham-nguoi-gia ha|tranh-thua-ke hc|doan-tu ha|truyen-nghe la|vay-no ht|tra-no hv|doi-no hc|vo-no hb|phat-len hv|mo-tiem cv|dong-cua-tiem cb|gia-tang pc|co-bac nc|cho-muon na|nhan-viec lv|mat-viec lb|thang-chuc lv|tai-nan-lao-dong lb|dinh-cong lc|thanh-tho-gioi lv|nghi-ra-thu-moi lv|ban-hang-hong cc|thieu-nguoi-lam lc|moc-tui cc|trom-nha kc|danh-nhau nc|tong-tien nc|an-mang kb|phong-hoa kc|bat-giu kc|bat-nham kb|xet-xu pc|man-han nt|lam-chung nc|buon-lau kc|om nt|khoi-benh nv|o-dich pb|cap-cuu nc|cuu-kip na|cuu-khong-kip nb|mat-vi-benh hb|mat-tuoi-gia hb|dam-tang hb|sa-vao-nghien nb|bo-duoc-ruou na|guc-vi-met lc|dam-xe kc|don-hien-truong kt|chay-nha kc|chua-chay kc|chay-lan kb|sap-nha kb|nga-song kc|mat-nguon pt|ngap pc|nang-han pc|bao-lon pc|rung-dat pc|chung-tay ka|bau-cu pt|ra-luat pc|bieu-tinh pc|be-boi pc|cat-cuu-ho pc|tang-thue pc|xay-lon pv|quyen-gop ka|tin-don kt|le-mua pv|hoi-cho cv|tiec-nha hv|thi-tai pv|dung-bia ka|den-doi-mau ka|doan-phim-lan pv|pha-loi-the nc|rong-tro-minh pc|dem-nguoi-khuat pa|no-truyen-doi hc|van-dong-ho pc|suong-nuot-pho kc|hut-khi pc|ban-ky-uc nb|ban-luu-thuc hc|may-xin-ten pt`;
// 115 loại cũ: món phải có, món làm nó hết. Thay cho trường `thoi` và bảng `ERAS.doi`
export const CU_MON = { 'den-doi-mau':['light-bulb'], 'doan-phim-lan':['mobile'], 'pha-loi-the':['oath'], 'rong-tro-minh':['oath'], 'dem-nguoi-khuat':['ancestor-night'], 'no-truyen-doi':['debt-heir'], 'van-dong-ho':['factory-line','factory-hours'], 'suong-nuot-pho':['coal'], 'hut-khi':['air-meter'], 'ban-ky-uc':['memory-copy'], 'ban-luu-thuc':['echo'], 'may-xin-ten':['helper-bot'],
  'ly-hon':[,'no-divorce'], 'bau-cu':['mayor'], 'mat-nguon':['gas-lamp'], 'mua-lon':[,'dome'], 'bao-lon':[,'dome'], 'ngap':[,'dome'], 'nang-han':[,'dome'], 'nga-song':[,'dome'], 'buon-lau':['ledger'], 'be-boi':['print'] };
