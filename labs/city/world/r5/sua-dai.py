# thay từng cách nói dài khó hiểu khi đứng một mình; chỗ nào không khớp đúng một lần thì dừng
import re
R={
'1-sim.txt':{
 'crush':[('{0} hay kiếm cớ đi ngang chỗ {1}','{0} thầm thích {1}, gặp là đỏ mặt')],
 'makeup':[('{0} chìa tay ra trước, {1} bắt lấy','{0} chìa tay xin làm lành, {1} bắt lấy'),('{0} và {1} nói chuyện lại với nhau','{0} và {1} hết giận, nói chuyện lại với nhau')],
 'exposed ?prev=affair':[('{1} biết chuyện','{0} bị {1} phát hiện chuyện ngoại tình'),('chuyện ấy tới tai {1}','chuyện {0} ngoại tình tới tai {1}'),('{1} phát hiện ra sự thật','{1} bắt gặp {0} đang hẹn hò')],
 'exposed':[('{1} bắt gặp {0} đi cùng {2}','{1} bắt gặp {0} hẹn hò với {2}')],
 'affair':[('{0} và {1} gặp nhau sau lưng người nhà','{0} và {1} hẹn hò sau lưng người nhà')],
 'forgive':[('{0} để {1} ở lại, coi như chuyện đã qua','{0} bỏ qua chuyện ngoại tình của {1}'),('{0} và {1} nói chuyện tới khuya, rồi cho qua','{0} và {1} nói chuyện tới khuya, rồi tha lỗi cho nhau')],
 'grown':[('{0} hết tuổi để cả nhà lo cho','{0} tròn tuổi trưởng thành')],
 'back':[('{0} trở về, phố xá đã khác nhiều','{0} đi xa bao năm nay trở về, phố xá đã khác')],
 'confess':[('{0} không chịu nổi nữa, khai hết','{0} không giấu nổi nữa, khai hết tội mình')],
 'heal':[('{0} tự đi bộ về nhà','{0} lành hẳn, tự đi bộ về nhà')],
 'spared':[('{0} mở mắt, cả phòng thở ra','{0} tỉnh lại, cả phòng thở phào')],
 'call':[('{0} chạy đi gọi người cứu','{0} chạy đi gọi người cứu {1}'),('{0} gọi cứu hộ','{0} gọi cứu hộ cho {1}'),('{0} kêu người tới giúp','{0} thấy có người gặp nạn, chạy đi báo')],
 'freed':[('{0} được về nhà','{0} được thả về nhà')],
 'adopt':[('{1} có nhà mới, ở với {0}','{1} có nhà mới, làm con nuôi của {0}')],
 'repay':[('{1} gặp khó, {0} là người tới trước tiên','{1} gặp khó, {0} tới giúp để đền ơn')],
},
'2-vui-am.txt':{
 'thu-cung-lac':[('{0} dán giấy tìm khắp phố, {1} dắt nó về','{0} dán giấy tìm thú cưng khắp phố, {1} dắt về tận nhà'),('con vật nhà {0} đi lạc, {1} tìm thấy','thú cưng nhà {0} đi lạc, {1} tìm thấy')],
 'xach-do-giup':[('{0} đưa {1} về tận cửa, hai tay xách đồ hộ','{0} giành xách hai túi nặng của {1}')],
 'choi-co':[('{0} và {1} chơi một ván cờ kéo dài ba ngày','{0} và {1} chơi một ván cờ dài cả buổi'),('{0} đánh cờ với {1}, tới tối vẫn chưa xong','{0} đánh cờ với {1}, mãi chưa phân thắng bại'),('ván cờ của {0} và {1} kéo sang ngày thứ ba','{0} bày bàn cờ ra, rủ {1} đánh một ván')],
 'hop-mat-ho':[('{0} đứng hàng giữa trong tấm ảnh cả họ','{0} chụp ảnh với cả họ trong ngày họp mặt')],
 'hai-nha-gap':[('hai nhà ngồi chung một bàn, {0} và {1} là người lo nhất','hai nhà gặp nhau bàn chuyện cưới của {0} và {1}'),('{0} đưa {1} về ra mắt, ai cũng ngồi thẳng lưng','{0} đưa {1} về ra mắt cả nhà')],
 'gui-tien-ve':[('{1} nhận tiền của {0}, đếm hai lần','{1} nhận được tiền {0} gửi về giúp')],
 'le-nha-ben':[('{0} mời {1} sang dự lễ của nhà mình','{0} mời {1} sang ăn tiệc ngày lễ của gia đình'),('nhà {0} làm lễ, {1} sang ăn cùng','nhà {0} mở tiệc, {1} ở gần đó cũng sang'),('{1} hỏi món này ăn thế nào, cả bàn nhà {0} cùng chỉ','{1} sang nhà {0} dự tiệc, được nếm một món lạ')],
 'hoc-gioi':[('{0} học giỏi bất ngờ','{0} được điểm cao nhất lớp'),('trường mời nhà {0} tới, hoá ra để khen','trường mời bố mẹ {0} tới để khen con học giỏi')],
 'cuoi-trong-lop':[('{0} nhìn sang {1}, thế là cả hai cười rung vai','giữa giờ học, {0} nhìn sang {1}, cả hai bật cười'),('{0} cười sặc sau cuốn sách, {1} cười theo','{0} núp sau cuốn sách mà cười, {1} cười theo'),('{0} làm mặt xấu, {1} bị thầy cô nhắc','{0} làm mặt xấu giữa lớp, {1} phì cười nên bị nhắc')],
 'dung-ra-che':[('{0} đứng ra che cho {1}','{0} đứng ra bênh {1} trước đám bắt nạt'),('{0} bước lên đứng cạnh {1}, không nói gì','{0} bước lên đứng cạnh {1}, đám trêu chọc bỏ đi'),('{1} bị bắt nạt, {0} đứng chắn phía trước','{1} bị bắt nạt, {0} chạy tới đứng chắn')],
 'kich-truong':[('{0} đóng vai cái cây, vấp ngã giữa sân khấu','{0} đóng vai cái cây trong vở kịch của lớp')],
 'la-thu-gio-hoc':[('mẩu giấy của {0} đi qua sáu bàn mới tới {1}','{0} gửi thư cho {1} giữa giờ học, chuyền qua sáu bàn')],
 'ban-banh-gay-quy':[('{0} mua lại đúng cái bánh mình nướng','{0} nướng bánh đem bán, tiền góp cho lớp'),('bàn bánh của {0} bán hết trước trưa','cả trường xếp hàng mua bánh gây quỹ của {0}')],
 'mac-ca':[('{0} bỏ đi ba bước rồi được {1} gọi lại','{0} chê đắt bỏ đi, {1} gọi lại bớt giá')],
 'mon-cuoi':[('{0} và {1} cùng cầm món cuối','{0} và {1} cùng vớ lấy món hàng cuối trên kệ'),('{0} với {1} không ai buông món cuối cùng, rồi chia đôi','{0} giành nhau với {1} món hàng cuối của tiệm'),('còn đúng một món, {0} nhường cho {1}','tiệm còn đúng một món hàng, {0} và {1} cùng muốn mua')],
 'an-thu':[('{0} đi một vòng chợ, no rồi về tay không','{0} ăn thử tới no rồi về tay không'),('{0} khen món nào cũng ngon rồi đi tiếp','{0} nếm thử, khen ngon rồi đi mà không mua')],
 'khach-quen':[('{0} thành khách quen của {1}','{0} giờ đã là khách quen của {1}'),('{0} chưa gọi, {1} đã dọn món ra','{0} vừa bước vào, {1} đã biết phải lấy gì'),('{1} nhớ {0} hay uống gì, ngồi bàn nào','{1} thuộc lòng những thứ {0} hay mua'),('{0} ngày nào cũng ghé chỗ {1}','{0} ngày nào cũng ghé mua hàng của {1}')],
 'bua-trua-chung':[('{0} ăn trưa chung với cả xưởng','{0} ăn chung một bữa với cả chỗ làm'),('cả xưởng dồn bàn ăn trưa, {0} ngồi giữa','đồng nghiệp dồn bàn ăn chung, {0} ngồi giữa')],
 'tro-dua-xuong':[('{0} bày trò, {1} mắc lừa cả buổi','{0} bày trò trêu {1} giữa giờ làm'),('{1} đi khắp xưởng mới biết bị {0} trêu','{1} bị {0} trêu mà cả buổi không hay')],
 'thang-ba-nam':[('{0} gọi cái thang mượn của {1} là thang nhà mình','{0} mượn thang của {1} lâu tới mức quên trả')],
 'com-ca-ngo':[('bếp nướng kê giữa đường, nhà nào cũng góp một món','cả phố kê bếp nướng ra đường, nhà nào cũng góp món')],
 'bua-banh-cuu-hoa':[('còi hú giữa bữa bánh kếp, cả đội bỏ chảo chạy','trạm cứu hoả đãi cả khu bánh kếp, đang ăn thì còi hú')],
 'phai-long':[('{0} hay đi vòng để ngang qua nhà {1}','{0} thầm thích {1}, hay đi vòng qua nhà người ta'),('{0} cứ nghĩ tới {1} mãi','{0} thương thầm {1}, nghĩ tới là mất ngủ')],
 'buoc-lon':[('{0} lần đầu tự đi học, {1} đứng nhìn theo','{0} tự đọc trọn một trang sách cho {1} nghe'),('{0} khoe với {1} điều vừa học được','{0} kể cho {1} bài vừa học ở lớp'),('{0} tự làm được một việc, {1} vỗ tay','{0} tự buộc được dây giày, khoe ngay với {1}')],
 'doan-tu':[('{0} chạy tới ôm {1}','{0} ôm chầm lấy {1} sau bao năm xa cách'),('{0} nhận ra {1} giữa đám đông','{0} đón {1} từ xa về, suýt không nhận ra')],
 'thanh-tho-gioi':[('{0} thành thợ giỏi','{0} được cả chỗ làm khen là giỏi việc'),('khách xếp hàng chờ đúng tay {0} làm','{0} lên tay nghề, khách nào cũng hỏi tên'),('{0} làm nhanh và khéo hơn cả thầy','{0} giờ làm nhanh và khéo hơn người dạy mình')],
 'so-no-cho':[('{0} gạch một vạch vào sổ, không hỏi {1} bao giờ trả','{0} bán chịu cho {1}, không hỏi bao giờ trả'),('{0} cho {1} nợ tới cuối tháng','{0} cho {1} lấy hàng trước, cuối tháng trả tiền')],
 'tre-khoi-nghiep':[('{1} trả dư tiền, {0} họp cả bọn lại bàn cách chia','{1} mua nước chanh của {0}, trả dư tiền')],
 'lop-toi':[('{0} viết được tên mình ở lớp tối','{0} ghi tên học thêm ở lớp buổi tối'),('{0} làm xong việc rồi tới lớp học chữ','{0} làm xong việc còn tới lớp học đêm')],
}}
H='/private/tmp/city/world/cau/'
F={f:open(H+f).read().split('\n') for f in ('1-sim.txt','2-vui-am.txt','3-chinh-tri-kinh-te.txt','4-con-lai.txt')}; n=0
for M in R.values():
    for key,P in M.items():
        for a,b in P:
            hit=[(f,i) for f,L in F.items() for i,l in enumerate(L) if l.split('|')[0].strip()==key and a in [x.strip() for x in l.split('|')[2:]]]
            assert len(hit)==1,(key,a,hit); f,i=hit[0]; c=[x.strip() for x in F[f][i].split('|')]; c[2+c[2:].index(a)]=b; F[f][i]=' | '.join(c); n+=1
L=F['1-sim.txt']
if not any(l.startswith('lam-mai') for l in L): L[:]=[*L[:-1],'lam-mai | l l:la l:la ! | {0} làm mai {1} cho {2} | {0} mời {1} và {2} ăn cơm để làm mai | {0} giới thiệu {1} với {2}, mong hai người thành đôi','']
for f,L in F.items(): open(H+f,'w').write('\n'.join(L))
print(n,'cách nói đã thay')
