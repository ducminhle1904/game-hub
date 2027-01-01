# Bàn giao chữ và tên, vòng 5

Mọi file ở `/private/tmp/city/world/r5/giao/`. Hai bản vá đã thử trên bản sao sạch của `sim/giao-cang-2b` và `carry.ts` hiện tại của `render`, khớp từng byte. Sổ sự kiện không đổi: cùng hạt giống, ba thời đều ra đúng một mã băm.

## `sim`: `sim.patch`, `cau-ke.json`, `noi-chon.json`
1. Trong thư mục lõi: `patch -p1 < sim.patch`. Chép `cau-ke.json` vào `core/`, `noi-chon.json` vào `content/`.
2. File mới `core/ve-sau.ts`: `sayShort(w, e, me, call)` trả vế sau kể từ phía một người, kèm loại mốc giờ. `tellers(w, e)` trả những ai kể được chuyện đó.
3. File mới `content/ten-noi.ts`: `signFor` đặt tên không trùng, `signOf` tách tên thành `loai` và `bien` để vẽ biển. `u()` vẫn được gọi đủ số lần như cũ nên thế giới không lệch.
4. `narrate.ts`: cắt chuỗi ở mắt không ai chung mà cũng không có vế giải thích (khoá `noi`, `x` là luôn cắt); bỏ "trước ngày mở sổ" và "cũng vì chuyện ấy"; hai người yêu nhau gọi cùng một vai dù một người quá 55.
5. **Cần `sim` sửa luật, chữ không che được:** không chuyện yêu nào có người dưới 18, nhưng bốn trong năm ván thử có cặp mà một người lớn quen người kia từ lúc họ còn dưới 18 (ví dụ 29 và 17,7 tuổi), rồi yêu sau sinh nhật 18. Game cho gia đình thì đừng có. Đề nghị: lần gặp đầu có người dưới 18 và lệch hơn 3 tuổi thì `spark` của cặp đó luôn bằng 0. Đo lại: `node r5/tuoi-yeu.mjs 31 modern`.

## `render`: `carry.patch`
1. `patch carry.ts < carry.patch`, sau khi `sim` đã giao lõi mới. Vế sau dùng `sayShort`, không cắt câu dài nữa.
2. Kèm theo: không kể chuyện cãi với hình (vừa cạch mặt mà đang ngồi cạnh, con mới sinh mà đang ở quán), không kể "hôm nay" trước giờ trưa, không kể chuyện hai người trùng tên, "đi bộ ra trạm buýt để đi làm", "dự tiệc ở nhà".
3. **Biển hiệu:** bỏ tên cố định trong `signs.ts` (`SHOPS.name`, `MORE`, `PLATES` của quán rượu và khách sạn). Nhà `b` có nơi `w.places.find(p => p.b === b)`; lấy `signOf(w.era, p.kind, p.name)`, vẽ `bien` chữ lớn, `loai` chữ nhỏ. Kiểu mặt tiệm tra ở `mat[loai]` trong `noi-chon.json`; không có thì dùng biển phẳng.

## `skyline`: `noi-chon.json`
Công ty thuê từ tầng 5 trở lên lấy tên ở khoá `tenant` (49 tên). Khoá `office` là của `sim`, đừng dùng. Cùng quy tắc `loai` + `bien`.

## Đổi tên thì đổi ở đâu
Sửa `world/r5/noi-chon.mjs` rồi chạy nó. Đừng sửa tay file JSON, đừng thêm tên ở nơi khác.
