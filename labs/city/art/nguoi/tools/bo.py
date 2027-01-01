# Bộ người hiện đại mức C: ai, từ người mẫu nào, vùng nào. Vùng: 0 giữ màu ảnh, 1 da, 2 tóc, 3 áo, 4 quần váy, 5 giày, 6 áo trong, 7 điểm nhấn (mũ, khăn, cà vạt).
# `vung`: (ảnh, x0, y0, x1, y1, vùng), mảnh UV có tâm trong ô thì nhận vùng đó, đè lên cách tự chia. Ảnh: 0 thân, 1 đầu.
# `mu`: vùng của các mảnh rời trên ảnh đầu khi đó là mũ, khăn chứ không phải tóc. `toc0`: màu tóc gốc khi máy không đo được. `toc_moi`: nhuộm lại. `gia`: (người già cho mượn nếp nhăn, độ đậm). `tuoi`: phần cười sẵn lúc nghỉ, mặc định 0,3. `dan`: (body | head, ảnh nguồn, ô nguồn, ô đích), phù hiệu.
# `vay`: mặc váy hay áo dài, gấu ở phần này của chiều cao; từ đó lên hông có lót mặt trong.
# `xoa`: ('chu' chữ sáng | 'o' cả ô, ô trên ảnh thân): xoá nhãn hiệu có trong ảnh gốc.
# `doi`: {vùng: màu mặc định thay màu gốc}. `tat`: chân mang tất, đưa về đúng màu da. `kin`: lấp đốm da lọt giữa tóc.
# `loang`: {vùng: phần đậm nhạt lớn còn giữ}, mặc định 0,12; nhỏ hơn khi áo gốc ghép nhiều màu.
# `giu`: (vùng, [màu mẫu], bán kính): điểm ảnh gần các màu này giữ màu gốc khi đổi màu áo. `rau`: có râu. `troc`: hói hoặc trùm đầu. `toc`: màu tóc khác hợp với da người này.
B, H = 0, 1
DEN, NAUDEN, NAU, HUNG, VANG, BAC, TRANG = 0x17120f, 0x2b1d15, 0x4f3420, 0x7d3b1e, 0xb39163, 0x8d8a86, 0xc9c5be
SANG, TOI = [NAUDEN, NAU, HUNG, VANG], [DEN, NAUDEN]
# xe_ta: áo dài xẻ tà, lúc chạy chân bước ra qua chỗ xẻ là đúng, phép đo chân lộ không tính lúc chạy
# kinvay: váy kín, bỏ phần đùi khuất bên trong từ (trên gấu, trên gối) mấy mét; số thứ ba: xoá cả mẩu lẻ sót lại sau khi rút lưới
BO = {
 'nam1': dict(src='Male_Adult_12', fam='m', toc=TOI + [BAC], vung=[(B, .3, 0, .68, .085, 6)], tuoi=.6),
 'nam2': dict(src='Male_Adult_16', fam='m', toc=SANG, xoa=[('chu', .3235, .9, .333, .917), ('chu', .327, .912, .343, .933), ('chu', .667, .9, .6765, .917), ('chu', .657, .912, .673, .933)]),
 'nam3': dict(src='Male_Adult_10', fam='m', toc=TOI),
 'nam4': dict(src='Male_Adult_04', fam='m', toc=TOI, rau=True, tuoi=.45),
 'nam5': dict(src='Male_Adult_17', fam='m', toc=TOI, rau=True, mu=7, loang={3: .03}, vung=[(H, .13, .65, .25, .78, 0)], xoa=[('chu', .522, .497, .57, .518)]),
 'nam6': dict(src='Business_Male_01', fam='m', loang={3: .06}, toc=[DEN, NAU, HUNG, BAC]),
 'nu1': dict(src='Female_Adult_01', fam='f', toc=SANG),
 'nu2': dict(src='Female_Adult_03', fam='f', toc=TOI),
 'nu3': dict(src='Female_Party_02', fam='f', toc=TOI + [NAU], vay=.50, thu=0, doi={4: 0x3a5675}),
 'nu4': dict(src='Business_Female_01', fam='f', toc=TOI, vung=[(B, 0, .3, .05, .5, 6), (B, .95, .3, 1, .5, 6)]),
 'nu5': dict(src='Female_Adult_15', fam='f', toc=SANG, kinvay=(.02, -.02, 1), vay=.26, thu=.58),
 'nu6': dict(ngoi=14, bo_the=True, vung=[(0, .25, .86, .37, .97, -1), (0, .63, .86, .75, .97, -1)], src='Female_Adult_06', fam='f', xe_ta=True, troc=True, vay=.2, thu=.6, mu=7, toc0=0x211712),
 'trai1': dict(src='Male_Child_01', fam='boy', toc=SANG, doi_anh=('tre1', 0)),
 'trai2': dict(mat=1.43, src='Male_Child_02', fam='boy', toc=TOI, doi_anh=('tre2', 0)),
 'trai3': dict(src='Male_Child_01', fam='boy', do='trai_ao_mu', thoi='nay', toc=[DEN], toc_moi=0x17120f, duong=.22, doi={1: 0xc68e62}, doinet=dict(ham=1.09, mui=1.16, mat=.90, ma=1.07, tran=1.03), doi_anh=('tre4', 0)),
 'gai1': dict(mat=1.43, doi_anh=('tre1', 1), src='Female_Child_01', fam='girl', toc=SANG, xoa=[('chu', .574, .713, .605, .735), ('o', .863, .645, .876, .658)]),
 'gai3': dict(kn=1.7, lot_het=True, src='Male_Child_02', fam='boy', gioi='f', do='gai_vay', thoi='nay', toc=TOI, doinet=dict(ham=.94, mat=1.06, mui=.95, ma=1.03), doi={1: 0x8a5a3e}, kinvay=(-.005, -.06), vay=.17, doi_anh=('tre3', 0)),
 'gai4': dict(lot_het=True, src='Female_Child_02', fam='girl', do='gai_ao_ke', thoi='nay', troc=True, toc=[DEN, NAUDEN], toc0=0x1d1410, doinet=dict(ma=1.04, mui=.96), doi_anh=('tre3', 1)),
 'gai2': dict(bo_the=True, vung=[(0, .25, .90, .41, .99, -1), (0, .59, .90, .75, .99, -1)], doi_anh=('tre2', 1), src='Female_Child_02', fam='girl', troc=True, kinvay=(-.005, -.02), xe_ta=True, vay=.18, do='gai_ta', thoi='nay', mu=7, toc0=0x211712),
 'ong1': dict(src='Male_Adult_03', fam='ong', toc=[BAC, TRANG]),
 'ong2': dict(src='Business_Male_07', fam='ong', troc=True),
 'ba1': dict(src='Female_Adult_02', fam='ba', toc=[TRANG], toc_moi=0xa19d98, gia=('Business_Male_07', 1.25), tuoi=.5, kinvay=(.05, -.03), vay=.26, vung=[(B, .1, .8, .2, .95, 1), (B, .2, .18, .8, .26, 1)], tat=True),
 'ba2': dict(src='Business_Female_02', fam='ba', toc=[BAC], toc_moi=TRANG, gia=('Business_Male_07', 1.1), tuoi=.6),
 'yta': dict(src='Medical_Female_01', fam='f', toc=TOI, job='nurse'),
 'canhsat': dict(src='Police_Male_03', fam='m', job='police', mu=0, tuoi=.45, chu=[('body', (.434, .189, .566, .2425), 'CẢNH SÁT', 180, True), ('body', (.588, .554, .634, .577), '', 4, True), ('head', (.655, .918, .733, .948), 'CẢNH SÁT'), ('body', (.1225, .5205, .1610, .5335), 'CẢNH SÁT', 0), ('body', (.8425, .5205, .8810, .5335), 'CẢNH SÁT', 0)], dan=[('body', 'm156_body_color.tga', (.1, .46, .18, .57), (.1, .5, .18, .61)), ('body', 'm156_body_color.tga', (.82, .46, .9, .57), (.82, .5, .9, .61))]),
 'cuuhoa': dict(src='Fire_Male_06', fam='m', job='fire', chu=[('body', (.4405, .2425, .5510, .2780), 'CỨU HOẢ', 180, False, .9, (.74, .20, .15))], rau=True, mu=0, vung=[(B, 0, .85, 1, 1, 0)]),
 'cuuthuong': dict(src='Medical_Female_03', fam='f', toc=SANG, job='medic', chu=[('body', (.409, .290, .584, .3235), 'CẤP CỨU', 178, False, .9, (.035, .035, .04))], kin=True, do='toc_gon', thoi='nay'),
 'bacsi': dict(lot_het=True, src='Medical_Male_03', fam='m', toc=[NAU, BAC], job='nurse', rau=True, troc=True, toc0=0x4f3a2a, doi_anh=('tre4', 1)),
 'tho': dict(src='Construction_Male_08', fam='m', toc=TOI, job='worker', mu=0, vung=[(B, 0, .82, 1, 1, 0)], xoa=[('o', .8465, .1245, .858, .1445), ('chu', .504, .888, .522, .896)]),
}
XUA = {
 'xnam1': dict(src='Male_Adult_06', fam='m', do='dan_chai', toc=SANG),
 'xnam2': dict(src='Male_Adult_20', fam='m', do='nong_dan', toc=SANG),
 'xnam3': dict(ngoi=12, src='Male_Adult_12', fam='m', do='tho_thung', toc=[DEN]),
 'xnam4': dict(src='Male_Adult_09', fam='m', do='wampanoag_nam', toc=[DEN]),
 'xnam5': dict(ngoi=8, src='Male_Adult_08', fam='m', do='chu_tau', toc=SANG),
 'xnu1': dict(src='Female_Adult_17', fam='f', do='vo_nong_dan', toc=SANG, vay=.05, kinvay=(.06, -.33, 1)),
 'xnu2': dict(src='Business_Female_01', fam='f', do='tho_may_buom', toc=[DEN], vay=.05, kinvay=(.06, -.33, 1), doi={1: 0x6f4a36}),
 'xnu3': dict(src='Female_Adult_11', fam='f', do='wampanoag_nu', toc=[DEN], vay=.2, kinvay=(.13, .02, 1)),
 'xnu4': dict(src='Female_Adult_09', fam='f', do='ban_ca', toc=SANG, vay=.05, kinvay=(.06, -.33, 1)),
 'xong': dict(src='Male_Adult_05', fam='ong', do='lao_tau', toc=[BAC, TRANG], rau=True),
 'xba': dict(src='Female_Adult_13', fam='ba', do='ba_do', toc=[BAC], toc_moi=0x77736e, gia=('Business_Male_07', 1.15), tuoi=.5, vay=.05, kinvay=(.06, -.33, 1)),
 'xtrai1': dict(src='Male_Child_01', fam='boy', do='be_trai', toc=SANG),
 'xtrai2': dict(src='Male_Child_02', fam='boy', do='be_trai_2', toc=[DEN]),
 'xgai1': dict(src='Female_Child_01', fam='girl', do='be_gai', toc=SANG, vay=.05, kinvay=(.06, -.33, 1)),
 'xgai2': dict(ngoi=4, src='Female_Child_02', fam='girl', do='wampanoag_be', troc=True, toc=[DEN], toc0=0x17120f, vay=.2, kinvay=(.09, .02, 1), ha=.022),
}
[v.setdefault('thoi', 'xua') for v in XUA.values()]
MAI = {
 'mnam1': dict(src='Male_Adult_04', fam='m', do='tho_vo', toc=TOI, rau=True, tuoi=.45),
 'mnam2': dict(src='Business_Male_02', fam='m', do='nha_vuon', toc=TOI),
 'mnam3': dict(src='Male_Adult_15', fam='m', do='giao_hang', toc=TOI, rau=True),
 'mnu1': dict(src='Business_Female_01', fam='f', do='y_te', toc=TOI),
 'mnu2': dict(sang_tay=1.35, src='Female_Adult_12', fam='f', do='di_lam', toc=SANG),
 'mnu3': dict(src='Female_Party_02', fam='f', do='nghe_si', toc=TOI),
 'mong': dict(src='Business_Male_04', fam='ong', do='ong_mai', troc=True, toc=[BAC]),
 'mba': dict(src='Female_Adult_14', fam='ba', do='ba_mai', toc=[TRANG], toc_moi=0xb5b1ac, gia=('Business_Male_07', 1.15), tuoi=.5),
 'mtrai': dict(src='Male_Child_02', fam='boy', do='be_mai_trai', toc=[DEN]),
 'mgai': dict(src='Female_Child_01', fam='girl', do='be_mai_gai', toc=SANG),
}
[v.setdefault('thoi', 'mai') for v in MAI.values()]
TAT = {**BO, **XUA, **MAI}
