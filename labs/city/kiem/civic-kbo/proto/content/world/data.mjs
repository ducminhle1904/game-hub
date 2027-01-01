// Danh mục sự kiện gốc, viết thành luật. Đây là nguồn duy nhất: events.md và mọi số đo sinh ra từ file này.
// Sự kiện KHÔNG trỏ thẳng tới nhau. Chúng chỉ đọc và ghi trạng thái; "A gây ra B" suy ra từ chỗ A ghi thứ B đọc.

// Trạng thái: mã -> [tên, thuộc về ai]
export const T = {
  say:['đang say','người'], met:['kiệt sức','người'], buon:['đau buồn','người'], vui:['phấn chấn','người'], gian:['đang giận ai','người'],
  thuong:['bị thương','người'], om:['đang ốm','người'], mat:['vừa có người mất','nhà'], nghien:['nghiện','người'], thatnghiep:['thất nghiệp','người'],
  tainghe:['tay nghề cao','người'], nentieng:['có tiếng tốt','người'], taitieng:['mang tiếng xấu','người'], tienan:['có án','người'],
  bimat:['biết một bí mật','người'], mocoi:['mồ côi','người'], thai:['mang thai','người'],
  quen:['mới quen','cặp'], than:['thân nhau','cặp'], yeu:['đem lòng yêu','cặp'], doi:['là một đôi','cặp'], hon:['đã đính ước','cặp'], cuoi:['là vợ chồng','cặp'],
  ghen:['ghen','cặp'], thu:['thù nhau','cặp'], on:['mang ơn','cặp'], ran:['rạn nứt','cặp'], xa:['xa cách','cặp'],
  no:['mắc nợ','nhà'], du:['dư dả','nhà'], matnha:['mất nhà','nhà'], gia:['có người già yếu','nhà'], con:['có con nhỏ','nhà'],
  hu:['hư hại','nơi'], dong:['đông nghẹt','nơi'], vang:['vắng khách','nơi'], thieunguoi:['thiếu người làm','nơi'], chay:['đang cháy','nơi'], moi:['vừa mở','nơi'],
  hientruong:['có hiện trường','nơi'], tac:['đường tắc','nơi'],
  so:['sợ hãi','thành phố'], batman:['bất mãn','thành phố'], dich:['có dịch','thành phố'], khan:['khan hàng','thành phố'], siet:['luật siết chặt','thành phố'],
  canquy:['ngân quỹ cạn','thành phố'], doanket:['đoàn kết','thành phố'], tindon:['tin đồn lan','thành phố'], muabao:['mưa bão','thành phố'], nong:['nắng gắt','thành phố'],
  le:['đang có lễ','thành phố'], ban:['cứu hộ đang bận','thành phố'], phe:['chia phe','thành phố'], matnguon:['mất nguồn sáng','thành phố'],
};
// Trạng thái tự trôi tới mà không cần sự kiện nào (tuổi tác, công việc, tiền nhà)
export const BASE = ['gia','met','no','du'];

// Trạng thái không tự nguôi: đã mở thì trong bộ phải có loại đóng lại, không thì chuyện bỏ dở và thành phố lệch dần
export const CLOSE = { thuong:'xoa', om:'xoa', hientruong:'xoa', chay:'xoa', matnha:'xoa', thatnghiep:'xoa', no:'xoa', thai:'xoa', hon:'xoa', nghien:'xoa', canquy:'xoa', mocoi:'xoa', mat:'dam-tang', tienan:'xet-xu' };

// [mã, tên, cỡ, lần/1.000 dân/năm, cần đủ, cần một trong, dễ hơn khi, ghi vào, xoá đi, vai, thấy ở mức phố, thấy ở mức thành phố, mức thể hiện]
// Cỡ: 0 nhịp sống, 1 chuyện nhỏ, 2 chuyện lớn, 3 cả thành phố. Mức thể hiện: 0 thoải mái, 1 buồn hoặc căng, 2 phải che bớt, 3 phải che kỹ.
const s = x => x ? x.split(' ') : [];
const G = {};
const g = (group, rows) => { G[group] = rows.map(r => ({ id:r[0], ten:r[1], nhom:group, co:r[2], nhip:r[3], can:s(r[4]), mot:s(r[5]), de:s(r[6]), ghi:s(r[7]), xoa:s(r[8]), vai:r[9], pho:r[10], xaxem:r[11], muc:r[12], thoi:r[13]||null })); };

g('Hằng ngày', [
 ['gap-nguoi-la','Hai người lạ bắt chuyện',0,400,'','','le dong vui on','quen','','hai người ở cùng chỗ','Hai người đứng lại, quay mặt vào nhau','Không hiện',0],
 ['uong-qua-chen','Uống quá chén',0,250,'','','buon vui le nghien thatnghiep','say','','khách, chủ quán, bạn nhậu','Bước xiêu vẹo khi rời quán','Quán sáng đèn khuya',1],
 ['cai-vat','Cãi vặt',0,300,'','','met say no tac nong','gian','','hai người quen','Vung tay, người quanh ngoái nhìn','Không hiện',0],
 ['lam-khuya','Làm thêm tới khuya',0,300,'','','no thieunguoi con','met du','','người làm, chủ','Một mình dưới đèn trong xưởng','Vài cửa sổ còn sáng',0],
 ['tam-su','Tâm sự',0,250,'than','','buon say bimat','bimat than','buon','hai bạn thân','Ngồi chung ghế, một người kể','Không hiện',0],
 ['tre-di-lac','Trẻ đi lạc',1,4,'con','','le dong met','so quen on','','trẻ, cha mẹ, người dắt về','Đứa trẻ đứng một mình, cha mẹ chạy quanh','Dấu hỏi nhỏ trên phố',1],
 ['nhat-duoc-vi','Nhặt được đồ rơi',1,30,'','','say dong met','on quen bimat','','người mất, người nhặt','Cúi nhặt, chạy theo hoặc nhét túi','Không hiện',0],
 ['quan-dong','Quán bỗng đông nghẹt',1,40,'','','le moi nentieng tindon','dong thieunguoi','','chủ, khách','Hàng người ra tới cửa','Chấm người dồn về một chỗ',0],
 ['mua-lon','Mưa lớn',0,20,'','','','muabao tac','','cả thành phố','Dù mở, người chạy vào hiên','Mây và màn mưa qua từng khu',0],
]);
g('Tình cảm', [
 ['ket-than','Thành bạn thân',0,60,'quen','','on doanket buon','than','','hai người','Đi cạnh nhau, hay hẹn cùng chỗ','Không hiện',0],
 ['phai-long','Phải lòng',1,30,'quen','','vui than on le','yeu','','người yêu, người được yêu','Đi vòng để ngang qua nhà người kia','Không hiện',0],
 ['to-tinh','Tỏ tình, được nhận lời',1,20,'yeu','','say le vui on','doi vui','','hai người','Dừng lại, trao món nhỏ, nắm tay','Tim nhỏ nếu đang theo dõi',0],
 ['bi-tu-choi','Bị từ chối',1,9,'yeu','','thatnghiep taitieng doi','buon','yeu','người tỏ, người từ chối','Một người đi, một người đứng lại lâu','Không hiện',1],
 ['noi-ghen','Nổi ghen',1,12,'doi','','say bimat xa tindon','ghen gian','','đôi, người thứ ba','Đứng nhìn từ xa rồi bỏ đi','Không hiện',1],
 ['nguoi-thu-ba','Có người thứ ba',1,3,'cuoi yeu','','xa met ran','bimat ran','','vợ chồng, người thứ ba','Gặp ở quán xa nhà, đi về hai ngả','Không hiện',1],
 ['cau-hon','Cầu hôn',1,8,'doi','','du vui nentieng thai','hon vui','','đôi','Quỳ một gối, người quanh vỗ tay','Tim nhỏ trên quảng trường',0],
 ['dam-cuoi','Đám cưới',2,7.5,'hon','','du doanket','cuoi vui dong no','hon','đôi, hai họ, khách','Rước qua phố, bàn tiệc dài','Cờ hoa và đèn chụm ở một phố',0],
 ['huy-hon','Huỷ hôn',2,0.8,'hon','','ghen no bimat taitieng','buon gian tindon thu','hon doi','đôi, hai họ','Lễ đường vắng, một người ngồi lại','Bản tin nhắc tên hai họ',1],
 ['chia-tay','Chia tay',1,9,'doi','','ghen xa gian','buon xa','doi yeu','đôi','Trả đồ trước cửa','Không hiện',1],
 ['ly-hon','Ly hôn',2,2,'cuoi ran','','ghen no nghien gian','buon xa no','cuoi','vợ chồng, con','Xe chở đồ trước nhà, con đứng giữa','Một hộ tách thành hai chấm',1],
 ['lam-lanh','Làm lành',1,40,'gian','','than buon om on','than vui','gian thu ran','hai người giận nhau','Gõ cửa, mang theo món gì đó','Không hiện',0],
]);
g('Gia đình', [
 ['co-thai','Có thai',1,15,'doi','','cuoi du vui','thai vui','','hai người','Bụng lớn dần qua ba mùa','Không hiện',0],
 ['sinh-con','Sinh con',1,14,'thai','','ban om','con met vui','thai','mẹ, người bên cạnh, người đỡ','Đèn phòng sinh, người thân chờ ngoài','Một ô cửa sáng cả đêm',0],
 ['sinh-doc-duong','Sinh giữa đường',2,0.6,'thai','','tac ban muabao matnguon','on con quen','thai','mẹ, người lạ giúp','Xe dừng, người qua đường quây lại che','Dấu gấp, xe quanh đứng lại',1],
 ['buoc-lon','Một bước lớn của con',1,30,'con','','than du','vui than met','','con, cha mẹ, thầy cô','Tập đi, ngày đầu tới trường, buổi tốt nghiệp','Không hiện',0],
 ['ra-rieng','Con lớn ra ở riêng',1,12,'con','','vui gian du','xa quen thieunguoi','con','con, cha mẹ','Va li trước cửa, nhà bớt một đèn','Một chấm chuyển sang khu khác',0],
 ['tron-hoc','Trẻ trốn học',1,8,'con','','no xa buon matnha','quen gian','','trẻ, bạn mới, cha mẹ','Trèo tường sau trường','Không hiện',0],
 ['bo-nha-di','Bỏ nhà đi',2,1.5,'gian','','ran con no','xa matnha so','','người đi, người ở lại','Ngủ trên ghế công viên, có người dán giấy tìm','Bản tin tìm người',1],
 ['nhan-nuoi','Nhận nuôi',2,0.7,'mocoi','','du than doanket','con on vui','mocoi buon','trẻ, nhà nhận nuôi','Đứa trẻ nắm tay người mới qua ngưỡng cửa','Bản tin vui',0],
 ['cham-nguoi-gia','Chăm người già',0,25,'gia','','con doanket','met than','','người già, người chăm','Dắt đi dạo chậm','Không hiện',0],
 ['tranh-thua-ke','Tranh thừa kế',2,1.2,'mat','','du no gian xa','thu gian du','','anh chị em, người phân xử','Cãi nhau trước nhà người mất','Bản tin nhắc tên họ',1],
 ['doan-tu','Đoàn tụ',1,3,'xa','','om le mat matnha','than vui','xa gian','người thân lâu ngày','Chạy tới ôm ở bến','Không hiện',0],
 ['truyen-nghe','Truyền nghề',1,6,'tainghe','','gia con than','tainghe than','','thợ già, người học','Hai người cùng một bàn thợ','Không hiện',0],
]);
g('Tiền bạc', [
 ['vay-no','Vay nợ',1,20,'','','thatnghiep om matnha moi nghien thai','no on','','người vay, người cho vay','Bắt tay, đưa túi tiền','Không hiện',0],
 ['tra-no','Trả hết nợ',1,45,'no','','du than vui','vui nentieng','no','người trả, chủ nợ','Đặt túi tiền xuống, bắt tay, thở ra','Không hiện',0],
 ['doi-no','Đòi nợ',1,10,'no','','gian say khan','gian ran so','','chủ nợ, con nợ','Đập cửa, hàng xóm hé nhìn','Không hiện',1],
 ['vo-no','Vỡ nợ, mất nhà',2,2,'no','','thatnghiep nghien khan om','matnha buon taitieng','no','hộ, chủ nợ','Đồ đạc xếp trên vỉa hè','Một nhà tắt đèn hẳn',1],
 ['phat-len','Phất lên',2,1.5,'','','moi dong tainghe','du vui tindon','no','một người, họ hàng xa','Khao cả quán','Bản tin, nhà được sửa to ra',0],
 ['mo-tiem','Mở tiệm',1,3,'','','du tainghe thatnghiep nentieng','moi no thieunguoi vui','','chủ mới, khách đầu','Treo biển, bày hàng','Một ô nhà đổi màu mái hiên',0],
 ['dong-cua-tiem','Đóng cửa tiệm',2,2.5,'vang','','no khan so hu taitieng','thatnghiep no buon','vang','chủ, người làm','Hạ biển, người làm ôm thùng về','Một ô nhà tối lại',1],
 ['gia-tang','Giá tăng vọt',3,1,'khan','','muabao nong le siet','batman no vang','','người bán, người mua','Đổi bảng giá, khách bỏ đi','Chợ thưa chấm, phố bớt đèn',0],
 ['co-bac','Cờ bạc cháy túi',1,6,'','','nghien say thatnghiep le','no gian','du','người chơi, chủ sòng','Lật bàn, ra về tay không','Không hiện',1],
 ['cho-muon','Cho bạn mượn tiền',1,8,'than','','du no matnha','on','no matnha','người giúp, người được giúp','Dúi túi tiền, người kia cúi đầu','Không hiện',0],
]);
g('Công việc', [
 ['nhan-viec','Nhận việc mới',1,25,'thieunguoi','','thatnghiep on tainghe','quen vui du','thatnghiep thieunguoi','người mới, chủ, đồng nghiệp','Mặc áo nghề mới, được dẫn đi một vòng','Đường đi làm hằng ngày đổi hướng',0],
 ['mat-viec','Bị đuổi việc',1,6,'','','say met vang taitieng gian','thatnghiep gian buon','','người làm, chủ','Ôm thùng đồ ra cửa','Không hiện',1],
 ['thang-chuc','Thăng chức',1,8,'','','tainghe nentieng thieunguoi','du vui gian','','người được chọn, người hụt','Vỗ vai, một người quay đi','Không hiện',0],
 ['tai-nan-lao-dong','Tai nạn lao động',2,2,'','','met say thieunguoi hu nong','thuong batman hientruong','','thợ, đồng nghiệp, cứu thương','Máy dừng, mọi người chạy lại','Nhà máy ngừng khói, xe ưu tiên chạy',2],
 ['dinh-cong','Đình công',3,0.4,'batman','','met thuong phe no nong','phe khan vang doanket','','thợ, chủ, người đứng giữa','Đứng thành hàng trước cổng, có người mang cơm','Khu nhà máy tắt, chấm người đứng yên',0],
 ['thanh-tho-gioi','Thành thợ giỏi',1,10,'','','than met','tainghe nentieng','','thợ, thầy','Khách xếp hàng xem làm','Không hiện',0],
 ['nghi-ra-thu-moi','Nghĩ ra thứ mới',2,0.7,'tainghe','','du than khan','nentieng moi vui','khan','thợ giỏi, người góp tiền','Đám đông quanh một món lạ','Món mới dần có ở nhiều nhà',0],
 ['ban-hang-hong','Bán hàng hỏng, khách ốm',2,1.2,'','','khan no nong','om taitieng tindon vang','','chủ quán, khách','Khách ôm bụng, quán vắng dần','Vài nhà cùng tối đèn sớm',1],
 ['thieu-nguoi-lam','Thiếu người làm',1,15,'','','dich moi dong mat om','thieunguoi met vang','','chủ, người còn lại','Biển tuyển người, một người chạy hai việc','Xe rác, xe hàng tới trễ',0],
]);
g('Tội phạm', [
 ['moc-tui','Trộm vặt',1,10,'','','no thatnghiep le dong khan matnguon','so gian bimat','','kẻ lấy, người mất, người thấy','Va nhẹ rồi rẽ nhanh vào ngõ','Không hiện',1],
 ['trom-nha','Trộm đột nhập',2,2,'','','no nghien matnguon du tienan','so no bimat hientruong','','kẻ trộm, chủ nhà, hàng xóm','Cửa sổ mở toang, đồ bày bừa','Đèn tuần tra tới một nhà',1],
 ['danh-nhau','Đánh nhau',2,5,'gian','','say thu phe ghen','thuong thu hu taitieng','','hai người, người can','Xô đẩy, người can kéo ra; không vẽ máu','Đám chấm tụ lại quanh quán',2],
 ['tong-tien','Tống tiền',2,0.8,'bimat','','no thu nghien','so no thu','','kẻ biết, người bị ép','Đưa phong bì ở góc khuất','Không hiện',1],
 ['an-mang','Án mạng',3,0.12,'thu','','say ghen no gian','mat so hientruong buon tindon mocoi bimat','','thủ phạm, nạn nhân, người điều tra, nhân chứng','Không diễn lúc xảy ra: chỉ thấy tấm phủ, dây chắn, đèn, người đứng quanh','Đèn tuần tra, phố quanh đó vắng vài đêm',3],
 ['phong-hoa','Phóng hoả',2,0.15,'thu','','say no phe gian','chay so','','kẻ đốt, chủ nhà','Bóng người chạy khỏi nhà vừa bén lửa','Cột khói và quầng sáng',2],
 ['bat-giu','Bắt người',2,3.5,'bimat','','siet so tienan','tienan taitieng xa','so','người bị bắt, đội tuần','Dẫn đi, cả phố đứng nhìn','Đèn tuần tra về đồn',1],
 ['bat-nham','Bắt nhầm',2,0.3,'so','','siet tienan tindon taitieng','gian batman taitieng xa','','người oan, đội tuần, gia đình','Người nhà chạy theo','Đám chấm trước đồn',1],
 ['xet-xu','Phiên xử',2,2.5,'tienan','','bimat on du','xa gian tindon phe','','bị cáo, người xử, nhân chứng','Phòng xử đầy, người thân ngồi hai bên','Chấm người dồn về toà',1],
 ['man-han','Mãn hạn trở về',1,2,'tienan xa','','','thatnghiep buon','xa','người về, người đón hoặc không ai đón','Đứng trước cửa nhà cũ, chưa gõ','Không hiện',1],
 ['lam-chung','Ra làm chứng',1,2.5,'bimat','','on so nentieng','nentieng thu','bimat','nhân chứng, bên bị tố','Một mình bước vào đồn','Không hiện',0],
 ['buon-lau','Buôn lậu',1,1.5,'','','khan siet no matnguon','du bimat','khan','người chở, người mua','Xe không đèn ghé cửa sau','Một xe chạy đường vòng lúc khuya',1],
]);
g('Sức khoẻ', [
 ['om','Đổ bệnh',0,120,'','','met muabao nong gia dich','om met','','người bệnh, người chăm','Đi chậm, ho, nằm nhà','Không hiện',0],
 ['khoi-benh','Khỏi bệnh',0,123,'om','','than on','vui','om','người bệnh','Mở cửa sổ, ra phố lại','Không hiện',0],
 ['o-dich','Bệnh lây thành ổ',3,0.3,'om','','dong le matnha thieunguoi nong','dich so thieunguoi','','người bệnh, y tế, người ra lệnh','Khăn che mặt, hàng dài trước chỗ chữa','Từng khu đổi màu, đường thưa hẳn',1],
 ['cap-cuu','Đưa đi cấp cứu',2,12,'','thuong om say','muabao','ban on no','thuong','người nguy cấp, đội cứu thương, người gọi','Xe tới, cáng ra, người nhà theo sau','Đèn ưu tiên chạy, xe khác dạt vào',1],
 ['cuu-kip','Cứu được trong gang tấc',2,2,'','thuong thai','doanket on than','on nentieng vui','thuong','người cứu, người được cứu','Mọi người vỡ oà, ôm nhau','Đèn phòng cứu tắt, bản tin vui',1],
 ['cuu-khong-kip','Cứu không kịp',2,0.6,'thuong','','ban tac muabao matnguon','mat buon batman mocoi','thuong','nạn nhân, đội cứu thương, người thân','Đội cứu bỏ mũ, người thân gục đầu; không quay mặt nạn nhân','Đèn ưu tiên tắt giữa đường',2],
 ['mat-vi-benh','Qua đời vì bệnh',2,3,'om','','gia ban no dich','mat buon mocoi','om','người mất, gia đình','Rèm kéo lại, người thân ra vào','Một ô cửa tắt',2],
 ['mat-tuoi-gia','Qua đời ở tuổi già',1,9,'gia','','buon nong','mat buon du','gia','người già, con cháu','Ghế trước hiên trống','Một ô cửa tắt',1],
 ['dam-tang','Đám tang',1,12,'mat','','nentieng','than doanket','buon xa','gia đình, bạn, người từng mang ơn','Đoàn người đi chậm; càng nhiều người thân càng dài','Một dải đèn chậm về nghĩa trang',1],
 ['sa-vao-nghien','Sa vào nghiện',1,2.5,'','','buon say thatnghiep no','nghien ran no','','một người, gia đình','Ngồi quán từ sáng','Không hiện',1],
 ['bo-duoc-ruou','Bỏ được cơn nghiện',1,1.5,'nghien','','than con on yeu','vui nentieng','nghien ran','một người, người đỡ đần','Đi ngang quán mà không vào','Không hiện',0],
 ['guc-vi-met','Gục vì kiệt sức',1,5,'met','','no con thieunguoi nong','om thieunguoi','','người làm, đồng nghiệp','Ngồi thụp xuống, có người đỡ','Không hiện',1],
]);
g('Tai nạn', [
 ['dam-xe','Đâm xe',2,4,'','','say met muabao tac gian','thuong hientruong tac hu','','người lái, người bị đụng, người thấy','Tiếng phanh, xe nằm lệch, người chạy lại','Đường nghẽn thành vệt, đèn ưu tiên tới',2],
 ['don-hien-truong','Dọn hiện trường',1,8.3,'hientruong','','ban','bimat','hientruong tac','đội dọn, đội tuần, người hiếu kỳ','Quây dây, kéo xe, quét đường, ghi chép','Vệt nghẽn tan dần',0],
 ['chay-nha','Cháy nhà',2,2,'','','say met nong matnguon hu le','chay so','','người trong nhà, người báo','Khói ra cửa sổ, người dìu nhau ra','Cột khói thấy từ mọi mức zoom',2],
 ['chua-chay','Chữa cháy',1,2.2,'chay','','doanket','ban hu nentieng on','chay','đội cứu hoả, dân phố','Kéo vòi hoặc chuyền xô, đưa thang','Xe đỏ chạy, khói đổi trắng',1],
 ['chay-lan','Cháy lan cả dãy',3,0.15,'chay','','ban tac nong matnguon','matnha hu mat so','','cả dãy phố, mọi đội cứu hoả','Dân chạy đồ, lửa nhảy mái','Quầng sáng cả khu, xe dồn về',2],
 ['sap-nha','Sập nhà',2,0.15,'hu','','muabao no matnguon','thuong matnha hientruong','','người trong nhà, đội cứu','Bụi mù, người bới gạch','Một ô nhà mất nóc',2],
 ['nga-song','Ngã xuống sông',2,0.6,'','','say le con muabao','thuong on so','','người ngã, người nhảy xuống','Có người lao xuống theo, dây ném ra','Đèn soi quét mặt sông',1],
 ['mat-nguon','Mất nguồn sáng',3,0.8,'','','muabao hu thieunguoi canquy','matnguon so tac','','thợ sửa, cả khu','Nến, đèn tay, người ra hiên ngồi','Cả khu tối đen',0],
]);
g('Thiên tai', [
 ['ngap','Ngập',3,0.25,'muabao','','hu canquy','hu tac matnha om','','khu ven sông, đội cứu','Lội nước, thuyền vào phố','Mặt sông lan vào khu thấp',1],
 ['nang-han','Đợt nắng gắt',3,0.5,'','','','nong khan','','cả thành phố','Đường vắng giữa trưa, giếng xếp hàng','Cây úa, màu cả thành phố ngả vàng',0],
 ['bao-lon','Bão lớn',3,0.4,'','','','muabao hu tac','','cả thành phố','Chằng mái, biển hiệu bay','Mây xoáy, từng khu tắt đèn',1],
 ['rung-dat','Đất rung',3,0.03,'','','','hu hientruong so thuong','','cả thành phố, mọi đội cứu','Người đổ ra đường','Bụi bốc nhiều chỗ, chấm đổ ra phố',2],
 ['chung-tay','Chung tay dựng lại',2,1.2,'hu','','doanket on than','doanket than quen','hu matnha','hàng xóm, thợ, người lạ','Chuyền gạch, nấu cơm chung','Nhà hỏng sáng đèn lại',0],
]);
g('Chính trị', [
 ['bau-cu','Bầu người đứng đầu',3,0.25,'','','batman phe nentieng','phe tindon','batman','ứng viên, hai phe','Bục nói, hai màu khăn','Hai màu cờ chia khu',0],
 ['ra-luat','Ra luật mới',3,0.7,'','','so batman dich phe hu','siet batman','so','người đứng đầu, người chịu luật','Dán cáo thị, đội tuần đứng góc phố','Bản tin; giờ đi lại đổi',0],
 ['bieu-tinh','Biểu tình',3,0.5,'batman','','mat siet phe khan','phe tac doanket','','người kêu gọi, đội tuần, chủ tiệm','Đoàn người giơ biển','Dòng chấm về toà thị chính, đường nghẽn',1],
 ['be-boi','Bê bối vỡ lở',3,0.5,'bimat','','tindon phe nentieng','taitieng batman tindon','bimat','người có quyền, người tố','Đám đông trước cửa nhà','Bản tin chạy khắp',1],
 ['cat-cuu-ho','Cắt tiền cứu hộ',3,0.25,'canquy','','phe','ban batman thieunguoi','','người đứng đầu, đội cứu hộ','Trạm bớt xe, cửa đóng','Một trạm tắt đèn',0],
 ['tang-thue','Tăng thuế',3,0.3,'canquy','','hu dich','no batman','canquy','người thu, dân','Xếp hàng nộp, cằn nhằn','Bản tin',0],
 ['xay-lon','Xây công trình lớn',3,0.3,'','','du doanket nentieng','moi canquy thieunguoi vui','','người đứng đầu, thợ, người được đặt tên','Giàn giáo lớn dần qua các mùa','Đường chân trời đổi hẳn',0],
 ['quyen-gop','Quyên góp',2,1.5,'','matnha chay dich mocoi','du nentieng doanket','on doanket','no matnha','người góp, người nhận','Hòm tiền ở quán, người xếp hàng bỏ vào','Bản tin, chấm người ghé một chỗ',0],
 ['tin-don','Tin đồn lan',1,12,'','bimat so','say than dong','tindon taitieng ghen','','người kể, người nghe, người bị nói','Ghé tai, chỉ trỏ','Không hiện',0],
]);
g('Lễ hội', [
 ['le-mua','Lễ lớn của mùa',3,1,'','','doanket','le vui dong khan','','cả thành phố','Sạp, nhạc, trẻ chạy','Quảng trường rực sáng, pháo hoa',0],
 ['hoi-cho','Hội chợ, đêm nhạc',2,2,'','','du nentieng moi','dong quen vui','','người mời, khách, người bán','Vòng người quanh sân khấu','Một điểm sáng nhấp nhô',0],
 ['tiec-nha','Tiệc gia đình',0,40,'than','','vui cuoi con du','say than vui','','chủ nhà, khách','Bàn dài, cửa mở','Một nhà sáng hơn phố',0],
 ['thi-tai','Thi tài',2,1,'le','','tainghe','nentieng gian vui','','người thi, người thua, người chấm','Đua, nấu, đấu sức giữa quảng trường','Đám chấm thành vòng',0],
 ['dung-bia','Dựng bia tưởng nhớ',2,0.3,'mat nentieng','','doanket','doanket than','','người mất, người từng mang ơn','Đặt hoa trước bia mới','Thêm một mốc vĩnh viễn trên bản đồ',1],
]);
g('Kỳ ảo', [
 ['den-doi-mau','Cả phố đổi màu đèn',2,3,'','buon so vui','mat doanket','doanket quen tindon','','người trên phố, người tìm tới','Đèn đường ngả lam khi phố buồn, vàng ấm khi phố vui','Đọc được tâm trạng từng phố từ trên cao',0,'den'],
 ['doan-phim-lan','Một đoạn phim lan khắp phố',2,2,'','taitieng nentieng gian','vui dong','nentieng taitieng dong tindon','','người bị quay, người quay','Ai cũng cúi nhìn cùng một thứ','Chấm người đổ về chỗ trong phim',0,'den'],
 ['pha-loi-the','Phá lời thề, dấu hiện trên tay',2,1.5,'','no doi gian','say yeu','taitieng thu xa','','người thề, người giữ lời thề','Vết sáng trên mu bàn tay, người quanh lùi lại','Chuông nhà thề đánh một tiếng',1,'luy'],
 ['rong-tro-minh','Rồng dưới đồi trở mình',3,0.1,'','','batman','nong so hu','','cả thành','Đất ấm, giếng bốc hơi','Đồi nhô lên hạ xuống, khói qua khe đá',1,'luy'],
 ['dem-nguoi-khuat','Đêm người khuất về',3,1,'mat','','le','than bimat vui','buon','người khuất, người thân','Bóng mờ ngồi vào chỗ cũ bên bàn cơm','Đèn hoa trôi kín sông',1,'cho'],
 ['no-truyen-doi','Nợ của người khuất tới hạn',2,1,'mat no','','du','no thu on','','con cháu, chủ nợ','Chủ nợ thắp hương trước rồi mới đòi','Không hiện',1,'cho'],
 ['van-dong-ho','Đồng hồ thành phố bị vặn chậm',3,1,'','','thieunguoi khan','met batman','','chủ nhà máy, thợ','Bóng nắng đi mà kim đứng yên','Còi tan ca tới muộn, dòng người về khi trời tối',0,'khoi'],
 ['suong-nuot-pho','Sương nuốt một con phố',3,0.4,'','','','tac xa bimat','','người trong phố, người tìm','Người bước vào rồi ra ở phố khác','Một phố biến mất vài giờ',1,'khoi'],
 ['hut-khi','Hụt khí thở',3,0.5,'','','hu matnguon khan','so met phe siet','','cả vòm, thợ lõi','Đi chậm lại, ngồi nghỉ nhiều','Vòm ngả đỏ, từng khu bị khoá',1,'vom'],
 ['ban-ky-uc','Bán một ký ức',1,4,'no','','yeu than buon','du xa buon','no than','người bán, người bị quên','Đi ngang người từng thân mà không nhận ra','Không hiện',1,'vom'],
 ['ban-luu-thuc','Bản lưu của người mất tỉnh dậy',2,0.6,'mat','','du con','vui ran thu phe','buon','bản lưu, người thân, người phản đối','Người thân đứng sững trước cửa','Bản tin chia hai ý',1,'vom'],
 ['may-xin-ten','Một cỗ máy xin có tên',2,0.4,'than','','on nentieng','phe on doanket','','máy, người đỡ đầu','Máy đứng xếp hàng ở toà như mọi người','Bản tin',0,'vom'],
]);
export const E = Object.values(G).flat();

// Luật xã hội của từng thời: cùng danh mục, đổi luật. nhan = hệ số nhịp, them = ghi thêm, bot = bỏ khỏi phần ghi hoặc xoá, can/de = điều kiện thêm, tat = không có ở thời đó
export const ERAS = {
  den:{ ten:'Phố Đèn', luat:'Mọi thứ đều bị ghi lại', doi:{} },
  luy:{ ten:'Thành Luỹ', luat:'Lời thề có phép, ai phá thì hiện dấu', doi:{
    'ly-hon':{tat:1}, 'huy-hon':{them:'taitieng xa'}, 'dam-xe':{nhan:.4,boDe:'tac',de:'nong'}, 'be-boi':{tat:1}, 'tong-tien':{tat:1}, 'lam-chung':{bo:'thu',them:'on'}, 'bat-nham':{can:'taitieng'}, 'bau-cu':{tat:1},
    'nhan-viec':{can:'on'}, 'thang-chuc':{can:'tainghe'}, 'mat-viec':{them:'xa matnha'}, 'xet-xu':{bo:'phe',them:'on'}, 'chay-nha':{nhan:1.8}, 'chua-chay':{de:'than',bo:'ban',them:'doanket'}, 'vay-no':{them:'than'}, 'phai-long':{de:'tainghe'}, 'dinh-cong':{can:'than'}, 'uong-qua-chen':{de:'than'}, 'trom-nha':{nhan:.5}, 'o-dich':{nhan:2,them:'siet'}, 'co-bac':{them:'bimat'} } },
  cho:{ ten:'Kẻ Chợ', luat:'Nợ và lời hứa không mất khi người ta mất', doi:{
    'mat-tuoi-gia':{them:'no',bo:'du'}, 'mat-vi-benh':{them:'no'}, 'an-mang':{them:'no thu'}, 'dam-tang':{boXoa:'buon',them:'no'}, 'vo-no':{boXoa:'no',them:'thu'}, 'ly-hon':{nhan:.3,them:'taitieng'}, 'cau-hon':{can:'on',them:'no'}, 'phai-long':{de:'le'}, 'gap-nguoi-la':{de:'le'}, 'tin-don':{nhan:2,them:'thu'}, 'mo-tiem':{de:'than'}, 'chay-nha':{nhan:2,de:'le'}, 'chay-lan':{nhan:2}, 'bau-cu':{tat:1}, 'dinh-cong':{tat:1}, 'xet-xu':{them:'no'}, 'nhan-nuoi':{them:'no'}, 'dam-xe':{nhan:.4}, 'be-boi':{tat:1}, 'lam-lanh':{de:'mat'}, 'cho-muon':{them:'no'} } },
  khoi:{ ten:'Khói', luat:'Giờ giấc thuộc về nhà máy', doi:{
    'tai-nan-lao-dong':{nhan:3,them:'mocoi'}, 'dinh-cong':{nhan:4,them:'siet'}, 'lam-khuya':{bo:'du',them:'gian'}, 'mat-viec':{nhan:2,them:'matnha'}, 'om':{nhan:1.5,de:'khan'}, 'guc-vi-met':{nhan:2,them:'thatnghiep'}, 'buoc-lon':{can:'du'}, 'tron-hoc':{de:'thieunguoi',them:'du thuong'}, 'gap-nguoi-la':{de:'met'}, 'dam-xe':{nhan:.6}, 'ngap':{them:'dich'}, 'bieu-tinh':{nhan:2,them:'thuong'}, 'vay-no':{them:'met'}, 'tin-don':{bo:'ghen',them:'batman'}, 'nhan-viec':{them:'met'}, 'thieu-nguoi-lam':{them:'batman'}, 'cat-cuu-ho':{tat:1}, 'cham-nguoi-gia':{nhan:.5}, 'nghi-ra-thu-moi':{nhan:3,them:'thatnghiep'}, 'ly-hon':{nhan:.3} } },
  vom:{ ten:'Vòm', luat:'Hơi thở là tiền, ký ức chép lại được', doi:{
    'mua-lon':{tat:1}, 'bao-lon':{tat:1}, 'ngap':{tat:1}, 'nang-han':{tat:1}, 'nga-song':{tat:1}, 'chay-nha':{nhan:.6,them:'khan'}, 'chay-lan':{them:'siet'}, 'vo-no':{bo:'matnha',them:'met xa'}, 'mat-tuoi-gia':{boXoa:'gia'}, 'dam-tang':{nhan:.5}, 'sinh-con':{can:'du',them:'khan'}, 'co-thai':{de:'siet'}, 'moc-tui':{them:'met'}, 'mat-nguon':{them:'met'}, 'an-mang':{bo:'buon',them:'phe'}, 'noi-ghen':{de:'ban'}, 'tam-su':{bo:'bimat',them:'on'}, 'xet-xu':{them:'met'}, 'buon-lau':{them:'siet'}, 'tang-thue':{them:'met'}, 'gia-tang':{them:'met'}, 'dam-xe':{nhan:.5}, 'phai-long':{de:'xa'} } },
};
export const FORCE = ['uong-qua-chen','dam-xe','cap-cuu','don-hien-truong','gap-nguoi-la','phai-long','to-tinh','cau-hon','dam-cuoi','co-thai','sinh-con','buoc-lon'];
