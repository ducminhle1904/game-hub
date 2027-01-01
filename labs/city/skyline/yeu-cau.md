# Yêu cầu cho nhóm khác

Tôi không sửa `citygen`, `games/city/`. Đây là thứ cần để đường chân trời vào được bản đồ thật.

## `art` (bản đồ)
| # | Cần | Số |
|---|---|---|
| 1 | Khu `tower` (hay cờ trên `core`): ba khu liền nhau một phía quảng trường | mở ở 1.000 người |
| 2 | Lô gộp cho nhà cao bằng `merge` | nền 18 tới 30 m mỗi cạnh, mỗi khu 55 x 55 m chứa 3 tới 4 toà, cách nhau từ 7 m, lùi 2 tới 5 m |
| 3 | `CAP`: `office` 60, `flats` 24, chỉ trong khu ấy | nay 10 và 8 |
| 4 | Trần tầng theo khoảng cách tới đỉnh | 100%, 70%, 35%, rồi như nay |
| 5 | `floors` tách đôi: `floors` (vẽ) và `real` (tầng có phòng, chỗ đứng) | `real` = 4 với tháp văn phòng, bằng `floors` với chung cư |
| 6 | Thang máy: nút `nav` có loại `lift`; `len` quy đổi | 12 m cho lúc chờ, rồi 0,5 m cho mỗi mét cao |
| 7 | Mặt bằng văn phòng rộng 22 tới 30 m; nay chỉ vẽ tới 16 m | sảnh, 113 chỗ trong 4 tầng |
| 8 | Bờ sông: chỗ đứng cho cầu treo | sông rộng từ 60 m thì cầu mới ra dáng, nay 25 tới 30 m; mố dài 40 m mỗi bờ |
| 9 | `Kind` mới: `station`, `stadium`, `landmark` kèm `sub` (tên món), lô riêng theo cột Cỡ của `bieu-tuong.md` | 15 món |
| 10 | Dãy nhà gạch **liền tường**: khe bên 0, thềm lấn 1,5 m vào vỉa hè | rộng 6 m |

## `render`
1. **Đèn nắng phải lùi xa hơn.** `gfx.ts` đặt nắng cách chỗ nhìn `ext x 1,2 + 60` m. Nhìn gần (`ext` 16) là 79 m, trong khi đỉnh toà 165 m cách mặt đất 330 m theo hướng nắng cao 30° [tính]: bóng của tháp sẽ mất khi zoom gần. Cần lùi thêm `cao nhất / sin(độ cao nắng)`.
2. Bảng 48 bit mỗi nhà không đủ cho nhà cao: thêm một texture RGBA32UI hai ô mỗi toà, 64 tầng x 4 bit.
3. `camera.far` ở mức vỉa hè đang 700 m, đủ. Sương xa phải mỏng lại phía trên: đỉnh tháp ở 500 m đang bị sương che như mặt đất.
4. Chế độ ngước nhìn và luật cắt ngang ở mục b.
5. **Bóng tháp trên sông**: `mirror` của core chỉ soi được thứ nằm trong khung hình, đỉnh tháp thì thường ở ngoài nên bóng vỡ mảnh. Mẫu dùng phép cắt hộp cho 17 toà ngay trong shader nước (`games/city-skyline/client/src/render/paint.ts`, `MIRROR_TOWERS`), chạy ở cả ba mức.
6. Chi tiết nhỏ để ở kho riêng, xa 120 m thì thôi đổ bóng; cây và xe thôi đổ bóng từ 420 m.

7. **Đừng để `discard` trong shader phủ nhiều điểm ảnh.** Một dòng `discard` để cắt nhà làm phố bậc thềm ở `low` tốn 9,05 ms thay vì 6,65 (máy bận, cùng góc) [đo]. Mẫu có hai vật liệu, chỉ đổi sang bản cắt được khi có toà đang bị cắt.
8. Cây: sáu bậc xa gần dùng chung một bộ cụm lá nên đổi bậc không đổi dáng (`build/trees.ts`).
9. Kính tiệm: một tấm hai tam giác, shader dò tia vào phòng có tủ bày, quầy, kệ, đèn (`paint.ts`, loại `pane`).

## `sim`, `civic`
1. Công ty thuê: `{ toà, tầng từ, tầng tới, tên, giờ mở, giờ đóng, người vùng ngoài, còn sống }`; sống chết theo cùng luật với xưởng.
2. Mỗi giờ phát phần đèn từng tầng (hoặc để `render` tự tính từ giờ mở, giờ đóng và hạt giống: rẻ hơn, tôi nghiêng về cách này).
3. Người lau dọn ca đêm đi theo tầng.
4. Sự kiện xây công trình biểu tượng: cột cuối của `bieu-tuong.md`.
