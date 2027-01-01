// Chuyển data.mjs, su-kien-v2.mjs, data-v2.mjs sang nước Mỹ. Chạy MỘT lần trên bản ở ban-truoc-my/. Mỗi chỗ thay phải khớp đúng một lần.
import { readFileSync, writeFileSync } from 'node:fs';
const A = new URL('../ban-truoc-my/events/', import.meta.url), B = new URL('../events/', import.meta.url), rd = (f) => readFileSync(new URL(f, A), 'utf8'), wr = (f, s) => writeFileSync(new URL(f, B), s);
const mk = (s) => { const o = { s, one(a, b) { const n = o.s.split(a).length - 1; if (n !== 1) throw new Error(`khớp ${n}: ${a.slice(0, 90)}`); o.s = o.s.replace(a, () => b); },
  row(id, n) { const re = new RegExp(`^${id}\\|.*$`, 'gm'), m = o.s.match(re); if (m?.length !== 1) throw new Error(`dòng ${id}: ${m?.length}`); const t = m[0].match(/`,?$/)?.[0] ?? ''; o.s = o.s.replace(re, () => n + t); },
  col(id, i, v) { const re = new RegExp(`^${id}\\|.*$`, 'gm'), m = o.s.match(re); if (m?.length !== 1) throw new Error(`cột ${id}: ${m?.length}`); const t = m[0].match(/`,?$/)?.[0] ?? '', c = m[0].slice(0, m[0].length - t.length).split('|'); while (c.length <= i) c.push(''); c[i] = v; o.s = o.s.replace(re, () => c.join('|') + t); },
  // dòng kiểu mảng của data.mjs: i là vị trí trường
  arr(id, ch) { const re = new RegExp(`^ \\['${id}',.*\\],$`, 'gm'), m = o.s.match(re); if (m?.length !== 1) throw new Error(`mảng ${id}: ${m?.length}`); const v = Function(`return ${m[0].trim().slice(0, -1)}`)(); for (const [k, x] of Object.entries(ch)) v[k] = x; o.s = o.s.replace(re, () => ' [' + v.map((x) => (typeof x === 'number' ? x : `'${String(x).replaceAll("'", "\\'")}'`)).join(',') + '],'); } }; return o; };
// ---- 115 loại cũ. Vị trí: 1 tên, 9 vai, 10 thấy ở phố, 11 thấy từ xa
const d = mk(rd('data.mjs'));
d.arr('dam-cuoi', { 10:'Chuông nhà thờ, gạo tung, bàn tiệc dài' }); d.arr('bo-duoc-ruou', { 10:'Đi ngang quán mà không vào; ai đó trao một đồng xu khắc "một năm"' }); d.arr('xet-xu', { 1:'Phiên xử có bồi thẩm đoàn', 9:'bị cáo, người xử, mười hai người dân, nhân chứng', 10:'Mười hai người ngồi hai hàng, người thân ngồi hai bên' });
d.arr('dinh-cong', { 10:'Đi vòng trước cổng, giơ biển, có người mang cà phê tới' }); d.arr('le-mua', { 1:'Diễu hành ngày lễ', 10:'Ban nhạc trường đi đầu, trẻ ngồi lề đường nhặt kẹo', 11:'Một dải người chảy qua phố chính' }); d.arr('hoi-cho', { 1:'Hội chợ hạt, đêm nhạc', 10:'Gian ném bóng, bánh dự thi, vòng người quanh sân khấu' });
d.arr('tiec-nha', { 1:'Tiệc nướng sau nhà', 10:'Khói bếp nướng, ghế xếp, ai cũng mang theo một món' }); d.arr('thi-tai', { 10:'Thi ăn bánh, kéo co, hát đơn giữa công viên' }); d.arr('bao-lon', { 10:'Đóng ván cửa sổ, biển hiệu bay' }); d.arr('nang-han', { 10:'Đường vắng giữa trưa, trẻ chạy qua vòi nước' }); d.arr('bau-cu', { 1:'Bầu thị trưởng và hội đồng' }); d.arr('tang-thue', { 1:'Tăng thuế nhà đất', 10:'Phong bì từ nhà họp thị trấn, cả bàn ăn im' }); d.arr('rung-dat', { 11:'Bụi bốc nhiều chỗ, chấm đổ ra phố' });
d.arr('dem-nguoi-khuat', { 0:'ngay-tuong-niem', 1:'Ngày Tưởng niệm', 7:'than doanket vui', 9:'gia đình người mất, cả thành phố', 10:'Cờ nhỏ và hoa trên từng ngôi mộ, một người thổi kèn', 11:'Nghĩa trang lấm tấm cờ, phố lặng một phút', 13:'' });
d.arr('no-truyen-doi', { 0:'hoa-don-vien', 1:'Hoá đơn bệnh viện về sau khi khỏi bệnh', 2:1, 3:6, 4:'', 5:'om thuong', 6:'no', 7:'no met gian', 8:'', 9:'người bệnh, người trả tiền', 10:'Mở phong bì, đọc lại con số, gọi điện cả buổi chiều', 12:0, 13:'' });
for (const id of ['pha-loi-the', 'rong-tro-minh']) { const re = new RegExp(`^ \\['${id}',.*\\],\\n`, 'gm'); if (d.s.match(re)?.length !== 1) throw new Error(id); d.s = d.s.replace(re, ''); }
wr('data.mjs', d.s);
// ---- loại đợt 2
const e = mk(rd('su-kien-v2.mjs'));
e.one("thucung:['nuôi con vật','nhà'] };", "thucung:['nuôi con vật','nhà'], tuyet:['tuyết dày','thành phố'], mattudo:['bị bắt làm nô lệ','người'] };\n/** Có sẵn lúc lập thành phố ở điểm xuất phát thuộc địa. KHÔNG sự kiện nào ghi thêm: đã hết là hết */\nexport const DAU = ['mattudo'];");
for (const [a, b] of [['guild', 'apprentice'], ['mead', 'cider'], ['thatch', 'shingle'], ['lord', 'governor']]) e.s = e.s.replace(new RegExp(`(?<=[|! ])${a}(?=[|\` \\n])`, 'g'), b);
const R = (id, ch) => { for (const [i, v] of Object.entries(ch)) e.col(id, +i, v); }; // 1 tên, 11 vai, 12 thấy ở phố, 13 thấy từ xa
e.row('gio-ho', 'hop-mat-ho|Họp mặt cả họ mùa hè|h|v|1|12|||mat xa gia|than vui no|xa gian|cả họ|Áo phông in tên họ, chụp ảnh ba hàng, thiếu đúng một người|Một bãi cỏ đông, nhiều chấm dồn về|0'); e.row('mung-tho', 'tiec-bat-ngo|Tiệc bất ngờ tuổi tám mươi|h|v|1|5|gia||du con|vui than on||người già, con cháu|Cả nhà nấp sau ghế; cụ đã biết từ tuần trước|Một nhà sáng hơn phố|0');
R('trong-cay', { 1:'Trồng cây trước nhà' }); R('choi-co', { 12:'Bàn cờ ngoài công viên, người đứng xem đông hơn' }); R('lop-chat', { 1:'Lớp chật, học trong lớp tạm', 12:'Ba đứa một bàn, trò ngồi cả bậu cửa', 13:'Dãy lớp tạm trắng sau trường' }); R('nho-trong-con', { 12:'Dắt con qua sân cỏ, quay lại đón lúc tối' });
R('no-hui', { 1:'Quỹ khu phố bị rút ruột', 11:'người giữ quỹ, hàng xóm', 12:'Cả phố đứng trước một nhà khoá cửa' }); R('gop-hui', { 1:'Góp quỹ giúp một nhà trong phố', 11:'cả phố, một gia đình', 12:'Cái lọ ở quầy quán, ai ghé cũng bỏ vào' }); R('cho-tan-som', { 12:'Người mới gói hàng lần đầu, buộc mãi không xong' });
R('don-ngo', { 1:'Cả phố ra dọn vỉa hè', 11:'cả phố' }); R('com-ca-ngo', { 1:'Tiệc cả con phố', 11:'cả phố', 12:'Chặn hai đầu phố, bàn nối bàn, bếp nướng kê giữa đường', 13:'Một con phố sáng rực' }); R('rac-u', { 1:'Rác ứ sau nhà', 11:'dân phố, đội dọn' }); R('nha-moi-ve-ngo', { 1:'Nhà mới dọn tới, hàng xóm sang chào', 12:'Mỗi nhà một đĩa bánh, để kín bậc thềm' });
R('chiem-duong', { 12:'Có xe tới thì hô một tiếng, cả bọn dạt vào lề rồi lại ùa ra' }); R('tuan-dem', { 1:'Cả phố thay nhau đi tuần', 11:'dân phố' }); R('giu-cay', { 1:'Cả phố giữ một cái cây', 11:'dân phố, thợ chặt' }); R('meo-tren-mai', { 1:'Đội cứu hoả gỡ con mèo trên cây' }); R('vuon-chung', { 11:'dân phố' }); R('hop-xom', { 1:'Họp khu phố, ai cũng nói cùng lúc', 11:'dân phố, người chủ trì' }); R('duoc-tra-loi', { 12:'Đọc to giữa phố, vỗ tay' });
R('chia-tien-quy', { 1:'Họp chia ngân sách' }); R('di-cho-bi-hoi', { 11:'người đứng đầu, người bán hàng' }); R('xe-dap-dau', { 1:'Cả phố chung một chiếc xe đạp', 11:'chủ xe, cả phố' }); R('xem-bong', { 1:'Cả phố xem trận chung kết', 12:'Một tiếng hét vọng ra từ mọi nhà' }); R('doi-diem-lay-noi', { 1:'Cắt phiếu giảm giá, tới nơi thì hết hạn', 12:'Cả xấp phiếu, tờ to nhất hết hạn hôm qua' }); R('hop-phu-huynh', { 1:'Buổi gặp thầy cô' }); R('nham-nhom-lop', { 1:'Nhắn nhầm vào nhóm phụ huynh' });
R('nhay-cong-vien', { 1:'Nhảy theo ban nhạc ở công viên', 11:'người nhảy, ban nhạc', 12:'Cụ ông xin nhảy một bài, cả vòng dạt ra' }); R('di-bien', { 1:'Cả nhà lái xe đi chơi xa', 12:'Xe chất tới nóc, hát sai lời suốt sáu tiếng, quên đúng một cái gối' }); R('tu-do-me-gui', { 1:'Thùng đồ mẹ gửi lên ký túc xá', 12:'Mở thùng, mỗi hộp dán một tờ giấy dặn' });
R('noi-canh-ky-luc', { 1:'Cái bánh táo to nhất hạt', 11:'đầu bếp, cả thành phố', 12:'Cắt bằng xẻng làm vườn, ai cũng được một miếng', 13:'Vòng người đông quanh quảng trường' }); R('phim-ngoai-troi', { 1:'Bãi chiếu phim cho xe hơi', 12:'Xe đỗ thành hàng, chó chạy ngang màn hình đúng đoạn buồn', 15:'screen car' }); R('lay-nham-com', { 1:'Ai đó ăn mất hộp cơm trong tủ lạnh', 12:'Tờ giấy dán tủ ngày càng dài' }); R('hai-truong-dau', { 16:'light-bulb' });
// ---- đời thuộc địa: thay trọn nhóm "Riêng đời cổ"
const i0 = e.s.indexOf("'Riêng đời cổ': `"), i1 = e.s.indexOf("'Riêng quãng giữa': `"); if (i0 < 0 || i1 < 0) throw new Error('nhóm cổ'); const old = e.s.slice(i0, i1), keep = (id) => { const m = old.match(new RegExp(`^${id}\\|.*$`, 'm')); if (!m) throw new Error('giữ ' + id); return m[0].replace(/`,$/, ''); };
e.s = e.s.slice(0, i0) + `'Riêng đời thuộc địa': \`
${keep('chuyen-ben-gieng')}
${keep('rao-nham')}
hat-rong|Người hát dạo tới quán trọ|k|v|1|5|||le dong|vui dong tindon||người hát, cả quán|Quên cả rót rượu|Một quán sáng tới khuya|0|crier|screen
boc-ngo|Cả thị trấn bóc ngô chung|k|v|1|4|||doanket le|vui yeu doanket||nhiều nhà|Ai bóc trúng bắp đỏ thì được chọn bạn nhảy|Nhà kho sáng đèn, nhạc vọng ra đồng|0|plough|engine
${keep('lon-song')}
dau-vat|Đấu vật giữa bãi cỏ chung|k|v|1|3|||le say|thang nentieng vui||hai người đấu, người xem|Vòng người hò, cỏ bay|Vòng chấm quanh sân|0|apprentice|screen
dung-nha-kho|Dựng nhà kho trong một ngày|k|a|1|5||hu matnha moi|than doanket|on than|hu matnha|chủ nhà, cả thị trấn|Sáng là đống gỗ, chiều có mái, tối có tiệc|Một mái mới mọc giữa trưa|0|shingle|iron-frame
khau-chan|Cả nhóm khâu chung một tấm chăn|k|a|0|12|||con cuoi|than quen vui||những người khâu|Mỗi người một ô vải, ô nào cũng có chuyện|Không hiện|0|loom|power-loom
dem-ke-ma|Đêm kể chuyện ma biển|h|v|0|20|||con vang|vui so||người kể, lũ trẻ|Bóng tay in lên vách|Không hiện|0|candle|screen
chu-dau-tien|Đứa trẻ đọc được chữ đầu tiên|t|a|0|4|con|||hocgioi vui||trẻ, bà giáo|Dò tay trên tấm bảng gỗ có cán, đọc to|Không hiện|0|script|newspaper
ve-bay-le-so|Vẽ bậy ở lề sổ nhà thờ|t|v|0|5|||met hocgioi|vui||người chép, người phát hiện|Con cá voi đội mũ ông mục sư|Không hiện|0|script|newspaper
thu-qua-bien|Thư bên kia biển tới sau bốn tháng|n|a|0|9|xa||buon moi|than vui|xa|người nhận, người đọc hộ|Đọc hai lần, rồi đọc to cho cả bếp nghe|Không hiện|0|sail|telegraph
hoc-viec-ngay-dau|Ngày đầu học việc ở nhà thầy thợ|l|a|1|3|tainghe||con|than on quen||thầy, trò|Đeo tạp dề quá rộng, ai cũng chỉnh giúp|Không hiện|0|apprentice|factory-line
duc-chuong|Cả thị trấn góp đồng đúc chuông|p|v|2|0.3|||doanket mat|doanket vui nentieng||thợ đúc, mọi nhà|Nứt ngay tiếng đầu, vẫn treo lên, ai cũng khen tiếng hay|Quầng đỏ giữa đêm, rồi tiếng chuông đầu|0|forge|factory-line
${keep('tap-ngua')}
me-ruou-tao|Mẻ rượu táo đầu mùa|l|v|0|5|||le|say vui dong||người ủ, người nếm|Người nếm thử nếm hơi kỹ|Quán sáng đèn khuya|0|cider|engine
${keep('xem-boi-gieng')}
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
tuyen-bo-tu-lap|Đọc tuyên bố tự lập giữa quảng trường|p|v|3|0.1|batman doanket|||vui doanket phe|batman|người đọc, cả thành phố|Đọc tới câu thứ ba thì chuông đã kéo|Lửa mừng trên mọi ngọn đồi|0|crown-tax pamphlet\`,
'Đất và tự do': \`
hop-giao-uoc|Hai bên họp giữ giao ước|p|t|2|1|||doanket|quen doanket||người bản địa ven sông, hội đồng|Hai người phiên dịch ngồi giữa, đọc lại từng dòng|Đốm lửa bên hàng đá trắng|0|treaty
cho-ven-song|Phiên chợ trao đổi ven sông|c|v|1|6|||re quen|quen re than||người bản địa ven sông, người thị trấn|Mặc cả bằng tay, hai bên cùng giỏi|Thuyền và xe tụ bên bờ|0|treaty|rail
lan-vach|Thị trấn cắm cọc qua vạch giao ước|p|b|3|0.2|chatcho|||xa thu batman||người cắm cọc, gia đình phải dời đi|Một gia đình đứng nhìn hàng cọc cả buổi chiều|Hàng đá trắng mờ đi, mái nhà mọc phía bên kia|1|treaty
doi-dat-ra-toa|Con cháu mang giao ước cũ ra toà|p|t|2|0.3|||kiennghi batman|kiennghi tindon nentieng||người bản địa ven sông, luật sư, bồi thẩm đoàn|Tờ giấy trải trên bàn, chữ ký vẫn đọc được|Chấm người trước toà|0|proof-court newspaper !treaty
tra-dat-ven-thac|Thành phố trả lại đất ven thác|p|a|3|0.1|kiennghi||quydu doanket|doanket on vui|kiennghi|người bản địa ven sông, hội đồng|Trẻ con chạy xuống nước trước, người lớn đọc giấy sau|Một vạt xanh đổi chủ trên bản đồ|0|mayor !treaty
hoi-ven-thac|Hội mùa hè ven thác, mời cả thành phố|k|v|1|1|||doanket|quen than vui dong||người bản địa ven sông mời, cả thành phố|Dạy khách nhảy ba lần, khách vẫn lệch nhịp|Vòng người trên bãi ven thác|0|mayor
don-xin-tu-do|Đọc đơn xin tự do trước hội đồng|p|c|2|1|mattudo||batman doanket|kiennghi batman doanket||người viết đơn, hội đồng|Bốn người ký tên thật của mình, đọc to từng dòng|Nhà họp đông, người đứng cả ngoài cửa sổ|1|slavery
ra-toa-doi-tu-do|Kiện ra toà đòi tự do|n|c|2|0.6|mattudo||kiennghi|vui phe nentieng|mattudo|người kiện, bồi thẩm đoàn|Toà hỏi tên, người ấy nói cái tên mẹ đặt|Chấm người trước toà|1|slavery proof-court
bo-tron|Bỏ trốn khỏi cảnh nô lệ|n|c|1|1.5|mattudo||xa|xa so bimat|mattudo|người đi, người để đèn ở cửa sổ|Một người đi trong đêm, một cửa sổ để đèn|Không hiện|1|slavery
mua-tu-do|Mười năm dành tiền chuộc người nhà|h|t|1|0.8|mattudo||than du|than no doanket|mattudo|hai vợ chồng, con|Đếm tiền lần cuối, rồi cả nhà về chung một bếp|Không hiện|1|slavery
bo-che-do-no-le|Chế độ nô lệ bị bãi bỏ|p|t|3|0.2|kiennghi|||doanket phe|mattudo kiennghi|những người vừa được tự do, cả thị trấn|Có người hát, có người ngồi xuống bậc thềm, có người đi tìm người nhà ngay chiều ấy|Chuông đánh giữa ngày thường|1|slavery
tim-nguoi-nha|Đăng báo tìm người nhà bị bán đi|h|a|1|1|xa||mat|than vui|xa|người tìm, người được tìm|Mẩu tin đăng tới năm thứ ba thì có người gõ cửa|Không hiện|1|newspaper !slavery|radio
ten-trong-so-cu|Học trò tìm ra những cái tên trong sổ cũ|t|a|1|0.6|||hocgioi kiennghi|hocgioi doanket on||học trò, người giữ sổ, con cháu|Đọc to từng tên; có người trong lớp mang cùng họ|Một tấm bia mới ở góc phố|1|computer !slavery\`,
` + e.s.slice(i1);
// ---- thêm vào các nhóm có sẵn
const add = (g, block) => { const a = e.s.indexOf(`'${g}': \``); if (a < 0) throw new Error('nhóm ' + g); const b = e.s.indexOf('`', a + g.length + 6); e.s = e.s.slice(0, b) + '\n' + block.trim() + e.s.slice(b); };
add('Đời thường', `
quan-ba-gio-sang|Quán ven đường lúc ba giờ sáng|n|a|0|18|||met buon xa say|quen vui|buon met|người tan ca, người rót cà phê, tài xế đường dài|Rót thêm mà không hỏi|Một ô sáng duy nhất trên con đường tối|0|car
ngoi-hien|Ngồi hiên nhà chào người đi qua|k|a|0|40|||gia quen nong|quen than||người ngồi hiên, người đi bộ|Ghế bập bênh, một cái gật đầu, rồi thành câu chuyện|Không hiện|0||air-con
xuc-tuyet-ho|Xúc tuyết hộ nhà bên|k|a|0|12|tuyet||gia quen|on quen||hàng xóm|Sáng ra lối đi đã sạch, không thấy ai nhận|Không hiện|0
ban-nhac-nha-xe|Ban nhạc tập trong nhà để xe|n|v|0|8|quen||dongdoi con|dongdoi vui than||bốn đứa trẻ, hàng xóm|Chơi mãi một bài, hàng xóm cũng thuộc|Không hiện|0|car`);
add('Họ hàng', `
cho-con-len-truong|Chở con tới trường đại học|h|a|1|6|con||hocgioi du|xa than|con|cha mẹ, con|Xếp giường xong vẫn kiếm cớ ở lại mười phút|Xe về trống một ghế|0|car
doc-giay-giup-ba|Đứa nhỏ đọc giấy tờ giúp ông bà|h|a|0|12|con gia|||on than hocgioi||cháu, ông bà|Đọc từng dòng, bà gật rồi hỏi lại dòng đầu|Không hiện|0|print
le-nha-ben|Hàng xóm mời dự lễ của nhà họ|k|a|1|14|quen||than vui con|than vui on||nhà mời, nhà được mời|Khách hỏi món này ăn thế nào, cả bàn cùng chỉ|Một nhà sáng hơn phố|0
mua-nha-dau-tien|Ký giấy vay mua căn nhà đầu tiên|h|v|2|5|du||cuoi con viecnhieu|no moi vui|du chatcho|đôi vợ chồng, người nhà băng|Ký hai mươi chữ, chữ cuối không còn giống tên|Một ô cửa mới sáng ở ngoại ô|0|savings-bank`);
add('Trường học', `
xe-buyt-vang|Chuyến xe buýt vàng buổi sáng|t|v|0|60|con||quen|quen vui||lũ trẻ, bác tài|Một đứa chạy theo, cả xe gõ kính bảo bác tài dừng|Đốm vàng đi vòng từng khu rồi về trường|0|bus
toi-thu-sau|Bóng bầu dục tối thứ Sáu|t|v|2|4|||dongdoi doanket|thang vui dong doanket||hai đội, ban nhạc, cả phố|Cậu dự bị vào sân phút cuối, cả khán đài hỏi tên|Một sân sáng trắng, phố quanh đó vắng tanh|0|light-bulb
vu-hoi-cuoi-cap|Vũ hội cuối cấp|t|v|1|4|con||yeu quen|vui yeu than||học trò, cha mẹ đứng chụp ảnh|Bố thắt nơ hộ, lộn ngược; cả nhà đứng hiên vẫy|Nhà thể chất sáng đèn màu|0|light-bulb
thi-danh-van|Thi đánh vần|t|v|0|5|con||hocgioi|hocgioi vui||học trò, người đọc từ|Cả khán phòng nín thở vì một chữ câm|Không hiện|0|print
nghi-vi-tuyet|Trường đóng cửa vì tuyết|t|v|1|4|tuyet con|||vui than quen||lũ trẻ cả phố|Mặc áo ngủ chạy ra, dốc nào cũng có xe trượt|Chấm nhỏ kín các con dốc|0
ban-banh-gay-quy|Bán bánh gây quỹ cho lớp|t|a|0|10|con||hocdong quen|vui quen du||học trò, phụ huynh|Mua lại chính cái bánh mình nướng|Không hiện|0
giai-thieu-nhi|Trận bóng chày của lũ nhỏ|t|v|0|14|con||dongdoi|vui dongdoi quen||lũ trẻ, phụ huynh hò hét|Đánh trúng bóng rồi chạy nhầm hướng|Sân nhỏ sáng tới tối|0|newspaper
the-thu-vien|Thẻ thư viện đầu tiên|t|a|0|10|con|||vui hocgioi||đứa trẻ, người thủ thư|Viết tên mình to gấp đôi ô|Không hiện|0|print
hop-hoc-khu|Hội đồng trường họp mở|t|c|1|2|||hocdong kiennghi phe|kiennghi phe quen||phụ huynh, thầy cô, hội đồng trường|Mỗi người hai phút, chuông reo vẫn nói tiếp|Nhà thể chất sáng khuya|0|ballot|| full-class:.4
no-hoc-phi|Thư báo nợ tiền học|n|c|1|5|||hocgioi thatnghiep|no met||người mới ra trường|Đọc con số hai lần rồi úp tờ giấy xuống|Không hiện|0|savings-bank computer|| poor-home:.4`);
add('Chợ và siêu thị', `
xe-ban-do-an|Xe bán đồ ăn đậu góc phố|c|v|0|20|||dong re|quen vui dong||chủ xe, người xếp hàng|Hết món đầu bảng đúng lúc tới lượt|Vệt chấm ngắn quanh một chiếc xe|0|car
cho-nong-dan|Chợ nông dân sáng thứ Bảy|c|v|1|12|||re quen|quen vui re||người trồng, người mua|Quả cà chua xấu nhất lại ngon nhất|Dãy mái trắng mọc rồi tan trước trưa|0|supermarket
ban-do-truoc-san|Bán đồ cũ trước sân|c|v|0|20|||moi no xa|quen vui du||chủ nhà, người ghé|Mua về đúng cái đèn mình bán năm ngoái|Không hiện|0|car`);
add('Kinh tế', `
mat-bao-hiem|Mất việc là mất luôn bảo hiểm|h|c|1|3|thatnghiep||om con thai|so no||cả nhà|Đếm số thuốc còn lại trong lọ|Không hiện|1|antibiotic !health-cover
giay-thue-nha-dat|Giấy báo thuế nhà đất|h|c|1|10|||dat no gia|no gian kiennghi||chủ nhà|So với giấy của nhà bên, rồi đi hỏi cho ra lẽ|Không hiện|0||| poor-home:.3
pho-chinh-vang|Phố chính vắng vì trung tâm mua sắm|c|b|2|0.4|vang||dat|thatnghiep kiennghi buon||chủ tiệm, khách cũ|Bảng "cảm ơn bốn mươi năm" dán sau cửa kính|Phố chính tối dần, bãi xe ngoài rìa sáng trưng|0|mall|| slow-shop:.7`);
add('Chỗ làm', `
an-trua-tren-dam|Thợ dựng thép ăn trưa trên dầm|l|v|0|6|||viecnhieu quen|vui than||thợ dựng khung|Mười một hộp cơm, một người sợ độ cao giấu mọi người|Hàng chấm trên nóc khung thép|0|steel-frame`);
add('Khu phố', `
thu-co-cao|Thư nhắc cỏ cao quá một gang|k|v|0|6|||quen thu|gian kiennghi vui||hội chủ nhà, người bị nhắc|Cắt đúng một nửa sân để phản đối|Không hiện|0|car
bua-banh-cuu-hoa|Bữa bánh kếp của trạm cứu hoả|k|a|1|3|||doanket on|quen doanket vui||lính cứu hoả, cả khu|Trẻ đội mũ sụp mắt; còi hú là cả đội bỏ chảo chạy|Cửa đỏ mở toang, chấm người ra vào|0
hai-bien-bau-cu|Hai nhà cắm hai biển bầu cử, vẫn mượn máy cắt cỏ|k|a|0|4|phieu quen|||than vui|gian|hai hàng xóm|Đẩy máy cắt cỏ qua đúng giữa hai tấm biển|Không hiện|0|mayor
vach-do|Nhà băng từ chối vì địa chỉ nhà|h|b|1|3|||du chatcho|buon gian kiennghi batman||gia đình xin vay, người nhà băng|Hồ sơ đủ cả; tấm bản đồ sau lưng người nhà băng có vạch đỏ|Một khu không có cần cẩu nào|1|red-line|| old-houses:.6`);
add('Chính trị', `
hai-phut-moi-nguoi|Hội đồng họp mở, mỗi người nói hai phút|p|v|1|3|kiennghi||gian tac|quen vui|gian|dân phố, hội đồng|Người thứ chín chỉ lên để khen cái cây trước nhà|Phòng họp sáng khuya|0|mayor
phieu-tien-truong|Dân bỏ phiếu vay tiền xây trường|p|t|2|0.4|hocdong||kiennghi con|viecnhieu phe moi|hocdong|phụ huynh, người không có con|Biển "đồng ý" và "không" cắm xen kẽ trên bãi cỏ|Một ngôi trường mới sau hai mùa|0|ballot
xin-doi-phan-khu|Phiên họp xin xây cao hơn|k|c|2|1|chatcho||du moi|phe viecnhieu kiennghi|chatcho|chủ đất, dân phố|Mô hình toà nhà bằng bìa, hai bên cùng chỉ vào bóng của nó|Hai mùa sau, một cần cẩu|0|zoning|| no-roof:.5
bai-nhiem|Gom chữ ký bãi nhiệm thị trưởng|p|c|2|0.2|batman||taitieng|phieu phe tindon|batman|người gom chữ ký, thị trưởng|Bàn gấp trước cửa hàng, một người ký hai lần|Bản tin|0|mayor|| unrest:.6
tuyen-the-cong-dan|Lễ tuyên thệ thành công dân|p|a|2|0.8|||moi doanket quen|vui doanket than||người tuyên thệ, gia đình|Cả phòng giơ tay, một đứa bé giơ theo|Bậc thềm toà án đầy cờ nhỏ|0|mayor
goi-lam-boi-tham|Được gọi làm bồi thẩm|n|t|1|3|tienan|||quen met||mười hai người lạ|Người xin về sớm lại là người nghe kỹ nhất|Không hiện|0|proof-court
di-bo-doi-phieu|Đoàn người đi bộ đòi quyền bầu|p|a|2|0.5|||batman doanket|doanket phe kiennghi||người đi đầu, người xem rồi nhập đoàn|Biển viết tay, một bà cụ xin đi cùng|Dòng chấm trắng về toà thị chính|0|ballot|vote-for-all
cat-bang|Cắt băng khánh thành|p|v|2|0.4|moi||nentieng|vui dong doanket||thợ xây, thị trưởng, cả thành phố|Kéo không cắt nổi, ba người cùng bóp|Bóng bay thả lên từ một công trình mới|0|print`);
add('Riêng quãng giữa', `
quan-ngam|Quán rượu giấu sau tiệm bánh|c|v|1|6|||say vui|say vui bimat||chủ quán, khách, người gác cửa|Mua một ổ bánh, nói nhỏ một câu, tủ bánh mở ra|Tiệm bánh sáng lúc hai giờ đêm|0|dry-law
nghe-dai-chung|Cả nhà quây quanh cái đài|h|v|0|30|||than|than vui||cả nhà, nhà bên nghe ké|Đúng đoạn gay cấn thì đài rè|Không hiện|0|radio|screen`);
e.one("'Riêng đời nay': `", `'Lễ trong năm': \`
le-ta-on|Bàn Lễ Tạ ơn|h|a|1|40|||xa than gia|than vui on|xa gian|cả nhà, một người khách không có chỗ về|Ghế đủ kiểu quanh một bàn, người đến muộn vẫn có phần|Nhà nào cũng sáng cùng một buổi chiều|0|holidays
ga-tay-chay|Con gà tây cháy đen, cả nhà ăn bánh mì kẹp|h|v|0|6|||than met|vui than||người nấu, cả nhà|Mở lò, khói ra trước|Không hiện|0|holidays
xin-keo|Halloween, trẻ gõ cửa xin kẹo|k|v|1|30|con||quen vui|vui quen dong||lũ trẻ, người phát kẹo|Ma, cướp biển và một cái máy giặt đi chung hàng|Đốm cam trước hiên, chấm nhỏ đi từng nhà|0|light-bulb
phao-hoa-4-7|Pháo hoa mồng 4 tháng 7|p|v|2|1|||doanket quydu|vui dong doanket quen||cả thành phố|Chăn trải bãi cỏ, chó chui gầm giường|Chùm sáng nở trên sông, kính các toà tháp sáng theo|0|holidays
dua-giang-den|Cả phố đua giăng đèn cuối năm|k|v|1|8|||quen du dongdoi|vui quen thu||các nhà trong phố|Nhà này thêm một con tuần lộc, sáng mai nhà kia có hai|Một phố sáng gấp ba phố bên|0|light-bulb
dem-nguoc|Đếm ngược đêm giao thừa|p|v|2|1|||doi yeu|vui yeu dong||cả thành phố|Người lạ ôm nhau, một đôi quên nhìn đồng hồ|Quảng trường kín chấm, tháp đổi màu cùng lúc|0|light-bulb\`,
'Trời đất': \`
tuyet-day|Tuyết dày một đêm|p|t|2|1.5||||tuyet tac||cả thành phố|Sáng ra cái gì cũng tròn và im|Cả thành phố trắng, đường hiện dần theo người xúc|0||dome
loc-xoay|Chuông báo lốc xoáy|p|c|3|0.1||||so hu hientruong quen||cả thành phố|Cả nhà xuống hầm, nhà bên gõ cửa xin vào|Mây xoáy, từng khu tối rồi sáng lại|1||dome\`,
'Riêng đời nay': \``);
e.one('|rong-tro-minh pc|dem-nguoi-khuat pa|no-truyen-doi hc|', '|ngay-tuong-niem pa|hoa-don-vien hc|'); e.one('|pha-loi-the nc|', '|'); e.one("'pha-loi-the':['oath'], 'rong-tro-minh':['oath'], 'dem-nguoi-khuat':['ancestor-night'], 'no-truyen-doi':['debt-heir'],", "'ngay-tuong-niem':['holidays'], 'hoa-don-vien':['antibiotic','!health-cover'],");
wr('su-kien-v2.mjs', e.s);
// ---- bộ dịch
const v = mk(rd('data-v2.mjs'));
v.one("import { MOI, CU, CU_MON, T2 } from './su-kien-v2.mjs';", "import { MOI, CU, CU_MON, T2, DAU } from './su-kien-v2.mjs';"); v.one('export const NEW = new Set();', 'export const NEW = new Set(); export { DAU };'); v.one("HAND = new Set(['glass', 'still', 'sutures', 'clock-tower', 'spectacles'])", "HAND = new Set(['glass', 'clock-tower', 'bifocals'])");
v.one('/** Luật là Remedy bỏ được, có thêm: text, ask, oppose (nhóm đòi, nhóm chống), repeal (bãi bỏ khi), excludes, kits (có sẵn ở điểm xuất phát nào) */', '/** Luật là Remedy bỏ được, có thêm: text, ask, oppose (nhóm đòi, nhóm chống), repeal (bãi bỏ khi), excludes, kits (có sẵn ở điểm xuất phát nào).\n *  given: chỉ có sẵn, không phe hay bộ học nào được đề xuất. once: bãi bỏ rồi thì không bao giờ quay lại. by: chậm nhất năm này phải bỏ, ở mọi thành phố */');
v.one("kits:[...r[3]].map((k) => ({ c:'medieval', h:'modern', t:'future' }[k])) }; });", "kits:[...r[3]].map((k) => ({ c:'medieval', h:'modern', t:'future' }[k])), ...Object.fromEntries(sp(r[15]).map((x) => { const [k, n] = x.split(':'); return [k, n ? num(n) : true]; })) }; });");
v.one("modern:['computer', 'mobile', 'solar', 'camera-net', 'plastic', 'lift', 'washing-machine', 'bus', 'savings-bank', 'welfare', 'x-ray'].filter((x) => !['savings-bank', 'welfare', 'x-ray'].includes(x))", "modern:['computer', 'mobile', 'solar', 'camera-net', 'plastic', 'washing-machine', 'curtain-wall', 'highway', 'mall', 'credit-card']");
v.one("name:'Trung cổ', upto:0, except:left.medieval, regime:'lord'", "name:'Thuộc địa', upto:0, except:left.medieval, regime:'governor'"); v.one('old:.3, year:180', 'old:.3, year:250'); v.one('old:.35, year:280', 'old:.35, year:360');
v.one("bank|nhà băng tiết kiệm|venue|bank|1|", "infirmary|nhà thương|venue|heal|0|\nlighthouse|hải đăng|venue|light|0|\nstadium|sân vận động|venue|stadium|2|\nlibrary|thư viện|venue|library|0|\nmall|trung tâm mua sắm|venue|shop|3|\nbank|nhà băng tiết kiệm|venue|bank|1|"); v.one('clinic|nhà thuốc có thầy trực|venue|heal|1|', 'clinic|phòng khám có bác sĩ trực|venue|heal|1|infirmary'); v.one('tea|quán trà người già|venue|tea|0|', 'tea|nhà sinh hoạt người già|venue|tea|0|');
v.one("span:[...upTo(0), ...law('medieval'), 'debt-heir', 'ancestor-night', 'lord', 'council'] }", "span:[...upTo(0), ...law('medieval'), 'crown-tax', 'governor', 'council'] }"); v.one("middle:{ start:[...upTo(0), 'debt-heir', 'ancestor-night', 'council'], span:[...upTo(2), 'debt-heir', 'factory-hours', 'ancestor-night', 'no-child-work', 'union-right', 'proof-court', 'council', 'mayor'] }", "middle:{ start:[...upTo(0), 'proof-court', 'council'], span:[...upTo(2), 'factory-hours', 'holidays', 'no-child-work', 'union-right', 'proof-court', 'zoning', 'red-line', 'dry-law', 'vote-for-all', 'council', 'mayor'] }");
v.one("span:[...upTo(3), ...law('modern'), 'factory-hours', 'ancestor-night', 'mayor'] }", "span:[...upTo(3), ...law('modern'), 'factory-hours', 'mayor'] }"); v.one("span:[...upTo(4), ...law('future'), 'ancestor-night', 'mayor', 'lots'] }", "span:[...upTo(4), ...law('future'), 'mayor', 'lots'] }");
wr('data-v2.mjs', v.s); console.log('xong');
