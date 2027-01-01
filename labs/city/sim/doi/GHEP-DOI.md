# Thành phố đổi hình lúc đang chạy: bản giao cho `civic`, `render`
Bản đứng yên: `sim/giao-doi-1/` (mã lõi `7638c0b2ef91`). Không có việc nào thì mã băm y hệt `giao-cang-2b-cuoi` (`a1bdcfb9a694`).
Mọi việc của `Step` đều đã chạy, không riêng `build`. Phép kiểm: `node check/reshape.ts --steps 200` (chừng một phút, 3 tiến trình).

## Gọi thế nào (trong `cityDay`, lúc 4 giờ sáng)
1. `hits(w, step)`: những toà việc này xoá hay bày lại. Rỗng thì sang bước 4.
2. `sole(w, b)` đúng với toà nào trong đó thì đừng chọn việc này: đấy là bệnh viện, toà thị chính, nhà thờ... duy nhất. `vacate` ném lỗi nếu cứ dọn.
3. `vacate(w, b, ev)` từng toà, **gọi lại mỗi ngày** tới khi `ready`. Hộ ở đó dọn đi, có dòng sổ `evict` (`n` là `raze`) trỏ về `ev`. Đo được: thường một ngày, lâu nhất bốn ngày.
4. `ready(w, step)` đúng thì `reshape(w, step, ev)`. Chưa đúng thì mai hỏi lại; gọi ép thì ném lỗi. `widen`, `calm`, `bus` cũng có thể phải đợi vì còn xe trên đoạn đó.
5. Mỗi giai đoạn thi công: `reshape(w, { op: 'stage', building }, ev)`. Ba lần là xong.

`reshape` trả `{ b, added, gone, opened }`: toà vừa khởi công, nơi mới có, nơi vừa mất, nơi vừa xây xong.

## Nơi chốn
- Có từ lúc khởi công, `closed`, chưa nằm trong sổ `byTag` nào. Xây xong: nhà tự vào `byTag.home`; mặt bằng làm ăn vào `byTag.empty`, vẫn khoá, chờ `civic` đặt `kind`, `name`, mở khoá, chuyển sổ rồi `foundOrg`. Để yên trong `empty` thì luật `venues` cũ của lõi có thể lấy mất.
- Nơi đã phá: `gone: true`, `b: -1`, chỉ còn tên để sổ nhắc lại. Vòng lặp nào qua `w.places` cũng nên bỏ qua `gone`.
- Loại mặt bằng mà `Era.venues` chưa có (`landmark`, `stadium`...) thì không thành nơi chốn. Thêm vào `venues` là tự có.
- `convert`: `vacate(w, b, ev, true)` giữ chỗ làm và thợ, trong lúc sửa họ ở nhà, không lương. Xây xong tự mở lại theo `pl.kind`. Muốn đổi nghề thì sửa `org.kind`, `pl.kind` trước giai đoạn cuối.
- `bus` cần `Era.bus` và một `venue` có `site: 'stop'`. Thời thuộc địa chưa có hai thứ này.

## Ghép vào file của `civic`
`sim/doi/file-cua-civic.diff`: types, world, gen, life, money, rescue, fire, tell (47 dòng). Gốc chung là 2b. File mới hay của tôi, chép nguyên: `reshape`, `plan`, `save`, `frame`, `feed`, `sim`, `park`, `bus`.

## `render`
Gói mới `M.step = 9`, đọc bằng `readStep(b, i)` ra `{ at, ev, step }`: áp `apply(map, [step])` **trước** khi đọc gói đứng sau. Các mã gói cũ không đổi. Ô đậu xe còn lại sau khi nới đường dời ngang theo vỉa.
