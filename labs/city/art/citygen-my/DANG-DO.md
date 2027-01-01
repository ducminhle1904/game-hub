# Đang dở, 31/12/2026 20:45. Chưa viết dòng mã nào, mới đọc xong và chốt thiết kế.
Việc: `specs/r4-art-ban-do.md` (task_dc98b767886d). Dừng để làm người mức C trước. `render/xe/yeu-cau-ban-do.md` lúc dừng chưa có.

## Bắt đầu lại thế nào
`cp art/citygen/*.ts check-all.sh citygen-my/`, rồi sửa theo thứ tự dưới. Mã sinh: mesh -> plan -> gen/town -> interior/route -> grow/history -> check.

## Thiết kế đã chốt
**Lưới** (`mesh.ts`): cả ba thời có bờ biển phía đông (x dương). `Mesh` thêm `coast` (đỉnh dọc bờ, nam -> bắc); bậc sông 0 nằm trên bờ, sông rộng 66 m ở cửa, hẹp dần còn 26 m ở thượng nguồn. Bỏ `ring`.
- `medieval`: lưới lục giác, bán kính 7, cắt ở hàng s <= 2 rồi xoay hàng ấy sang đông: bờ là một hàng lưới thẳng nên không có đỉnh gãy. Sông là dải bắt đầu ở bờ, ra ở mép đất liền, tâm cách quảng trường 95 tới 170 m.
- `modern`: ô chữ nhật, sông là một hàng ngang. `future`: quạt cung tròn hướng ra vịnh (tâm ngoài khơi), thay cho vòng tròn.
**plan.ts**: bãi cỏ chung = gộp mọi ô quanh một đỉnh gần tâm (vẫn là zone `plaza`). `carve(w, d, đích)`: tập ô phủ một hình chữ nhật cộng lề đường, bỏ cạnh trong, làm trước bước gộp ngẫu nhiên; dùng cho 3 khu tháp, nghị viện, ga, sân bóng, cổng đôi.
**Cầu lớn**: bậc sông 1 tới 3, rộng từ 60 m, thẳng 40 m mỗi bờ, giữ chỗ neo cáp. Cầu gỗ lúc đầu ở thượng nguồn.
**Bến** `m.piers`: {id, kind: wharf|long|rock|mole, poly, isle?, node, walk, open, berths}. Nối vào góc phố trên đường ven bờ bằng `Walk` kind `pier`. Hải đăng trên mũi đá; tượng trên đảo nhỏ, nối bằng đê chắn sóng; vòng quay cuối cầu tàu dài.
**Biểu tượng** `m.marks`: {sub, phase, at, yaw, w, d, h, block|pier, hold: hard|soft, lot, building}. `soft`: nhà nhỏ được ở tạm, lúc xây thì phá (nghị viện, ga, tháp Kim Tuyến, bồn nước). `hard`: để trống. `Step` mới `{op:'mark'}`; đường chưa tới thì mở đường tới (`reachRoad`).
**Tháp**: `Block.rank` 0,1,2 = số khu cách đỉnh; trần = [12,38,48,60] theo chặng x [1, .7, .35]. `Building.real` (tầng có phòng), `rise` (cao một tầng: tháp 3,8), `base` (nền cao, nhà gạch 1,2), `sub`. Số tháp theo dân: 600:0, 1000:4, 1500:8, 2500:14, 3000:16. Dựng bằng `merge`.
**Thang máy**: `Item` `lift` 1,6 x 1,6; nút nav có `lift: true`; tầng từ 2 trở lên nối thẳng về buồng ở tầng trệt, `len` = 12 + 0,5 x cao. Có ở: văn phòng từ chặng 1; chung cư rộng từ 13,5 m, bệnh viện, toà thị chính, nhà trọ từ chặng 2. Chung cư hẹp hơn thì trần 6 tầng.
**Nhà gạch**: `flats` sub `row`, 6 x 14, khe 0, lùi 1,5 m để thềm nằm trong đất nhà chứ không chắn vỉa hè; xếp dãy 5 tới 9 căn. **Nhà gỗ ngoại ô**: `home` sub `frame`, lùi 6 m.
**Bỏ**: `wall`, `wallOf`. **Đường**: thêm bề rộng chỗ đậu vào `ROAD`; tuyến buýt là một vòng phố chính, một vòng trong và một vòng ngoài qua cầu lớn.
**Kiểm thêm**: 15 chỗ biểu tượng đủ ở mọi hạt, không đè đường kể cả đường chưa mở; bến nối bờ và nằm trên nước; buýt chạy trọn tuyến, thân xe không ra khỏi lòng đường; trần tầng; đoạn thang máy. Hạt mới chưa dùng: từ 1001.
