# Nguồn người và động tác, kiểm giấy phép 31/12/2026

| Nguồn | Giấy phép, trang đã mở | Kết luận |
|---|---|---|
| **Microsoft Rocketbox** | MIT: https://github.com/microsoft/Microsoft-Rocketbox/blob/master/LICENSE.md (README ghi đổi sang MIT tháng 11 và 12/2020) | **Dùng.** Tỷ lệ người thật, đủ nam nữ, trẻ em, y tế; có sẵn động tác và nét mặt. Phải kèm nguyên văn giấy phép |
| Quaternius: Universal Base Characters, Modular Character Outfits, Universal Animation Library | CC0: https://quaternius.com/packs/universalbasecharacters.html, https://quaternius.com/packs/modularcharacteroutfitsfantasy.html, https://quaternius.com/packs/universalanimationlibrary.html, và file License trong gói (tải qua bản chép https://github.com/kirbycope/godot-3d-player-controller-v2) | Dùng được, để dự phòng. Bản miễn phí chỉ có đồ kiểu fantasy (nông dân, thợ săn), không có đồ hiện đại |
| MakeHuman | Dữ liệu và bản xuất CC0, mã AGPL: https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md | Dùng được phần dữ liệu. Chỉnh được tuổi, vóc dáng, nên hợp khi cần thêm nhiều dáng người. Không có sẵn động tác |
| MPFB2 | Dữ liệu CC0, mã GPLv3: https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md | Như MakeHuman, chạy trong Blender |
| MB-Lab | AGPL, trang giấy phép nói lan sang cả model: https://github.com/animate1978/MB-Lab/blob/master/license.txt | **Loại** |
| Mixamo | Đề đã loại. Trang của Adobe từ chối truy cập tự động (403) nên tôi không tự đọc lại được | **Loại** |
| Blender Studio, Human Base Meshes | Trang tải trả 403, chưa đọc được giấy phép | Chưa dùng |
| poly.pizza, Sketchfab | Giấy phép theo từng model. Hôm nay không đọc được trang chung của hai nơi này | Chưa dùng cho người |

## Lấy gì từ Rocketbox
**Bộ hiện đại mức C** (lưới, nét mặt và ảnh màu, thu còn 512 điểm ảnh): `nam1` Male_Adult_12, `nam2` Male_Adult_16, `nam3` Male_Adult_10, `nam4` Male_Adult_04, `nam5` Male_Adult_17, `nam6` Business_Male_01, `nu1` Female_Adult_01, `nu2` Female_Adult_03, `nu3` Female_Party_02, `nu4` Business_Female_01, `nu5` Female_Adult_15, `nu6` Female_Adult_06, `trai1` Male_Child_01, `trai2` Male_Child_02, `gai1` Female_Child_01, `gai2` Female_Child_02, `ong1` Male_Adult_03, `ong2` Business_Male_07, `ba1` Female_Adult_02, `ba2` Business_Female_02, `yta` Medical_Female_01, `canhsat` Police_Male_03, `cuuhoa` Fire_Male_06, `cuuthuong` Medical_Female_03, `tho` Construction_Male_08. Phù hiệu tay áo cảnh sát lấy từ ảnh `m156` cùng kho. Nhãn hiệu trên áo quần gốc đã xoá.

Ba mức so lúc đầu:
- Lưới: Male_Adult_12, Male_Adult_03, Male_Adult_08, Male_Adult_15, Male_Child_02, Female_Adult_01, Female_Adult_13, Female_Adult_14, Medical_Female_01.
- Động tác đứng, đi, nói, ngồi: các file `m_*`, `f_*` trong cùng kho. Nằm, ôm, bế con: tự đặt bằng số trên dáng đứng, đi gốc.
- Mức C dùng thêm ảnh dán của Male_Adult_12 và Female_Adult_01, thu còn 1.024 điểm ảnh.
- Tự làm: gộp 80 xương còn 23, chia vùng màu, tóc thành khối, mắt, cúc, túi, váy, mũ, đồ cầm.

File tải về nằm riêng ở `raw/`, không chạy script nào bên trong.
