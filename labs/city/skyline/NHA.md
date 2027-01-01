# Vòng nhà: mọi nhà trên bản đồ cảng theo mẫu trung tâm

**Mở trang**: http://127.0.0.1:5431/games/city-nha/dev-nha.html (`?era=medieval|modern|future`, `&phase=1|2` cho hơi nước và điện, `&mood=day|dusk|night`, `&view=via-he|pho|khu|thanh-pho`, `&q=low|medium|high`)

**Ảnh** ở `nha/anh/`: [năm thời](nha/anh/nam-thoi.jpg) · [bản đang chạy cạnh bản mới, `high`](nha/anh/so-high.jpg), [`low`](nha/anh/so-low.jpg) · [mở mái 16 loại](nha/anh/mo-mai.jpg) · [xây rồi nâng tầng](nha/anh/xay-nha.mp4)

## Đã có
- Một hàm `house()` nhận `Building`, chạy trong Worker, bốn bậc xa gần cộng bậc bóng. Đủ 17 công năng, năm thời, kèm `row`, `frame`, `tower`.
- 15 công trình biểu tượng, một file 1,4 MB. Chín cái mới: 0 chỗ hở.
- Cửa sổ vẽ bằng shader, mỗi ô cửa một bit đèn theo phòng.
- Ngoại ô: nhà gỗ ba hộ kiểu Boston thay chung cư gạch.

## Số, mã cuối
| | `high` | `medium` | `low` |
|---|---|---|---|
| Nghìn tam giác cả cảnh, nặng nhất / trần | 316 / 800 | 258 / 450 | 181 / 250 |
| Riêng nhà và bóng / trần chia với `render` | 144 / 420 | 124 / 220 | 101 / 120 |
| Kho lưới nhà, MB / trần | 52 / 60 | 38 / 40 | 24 / 25 |
| ms, góc nặng nhất / trần | 4,1 / 5 | 2,6 / 4 | 2,5 / 2,5 |

- ms đo lúc máy tải 28, nhưng cảnh mốc (Đường Về) cùng lượt ra 3,6 / 2,5 / 1,7 so với bảng chuẩn 3,3 tới 3,5 / 1,9 / 1,7, nên số trên hơi cao hơn thật. Chưa có người và xe đủ số, `low` vì vậy **sát trần**.
- Lệnh vẽ: 10 tới 16. Sinh một nhà: trung bình 0,11 tới 0,23 ms.
- Đổi một nhà lúc đang xem: thêm tối đa 1,9 ms, trong khi khung không đổi gì cũng dao động 2,8 ms.
- Mở trang lần đầu: đứng dài nhất 130 ms (trần 300).
- Lặp trong 60 m: 0 cặp giống hệt trên 29.853 cặp cùng loại, 30 thành phố; 12 cặp gần giống.
- `scenes.mjs` Chrome và WebKit: 15/15 sạch. Chưa thử iPhone thật.

## Tự chê, nặng nhất trước
1. `low` không còn chỗ thở về ms khi thêm đủ người và xe.
2. Tường bên hông nhà gạch trơn khi đứng sát.
3. Ruộng quanh phố trong ảnh là nền tạm của trang tôi; nền thật là của `render`.
4. Tuyết vẫn chỉ là màu phủ.
5. Model chưa ai chấm mù.

## Bàn giao
Đã nhắn `render` chép `build/` và `render/{may,nha,paint}.ts`; `bieu-tuong.glb` hai bên đã trùng. Dựng lại GLB: `games/city-nha/tools/bake-bieu-tuong.mjs`. Chưa commit.
