# Dạng file người mức C, thống nhất giữa `art` và `render`

## Chọn: một mảng ảnh, mỗi người một lớp
| | Mảng ảnh 512, webp | KTX2 1024 (ETC1S) | KTX2 1024 (UASTC) |
|---|---|---|---|
| Tải mỗi người (đo trên m / f hiện có) | 33 / 60 KB | 119 / 182 KB | 551 / 795 KB |
| Bộ giải tải thêm, nén gzip | 0 | 269 KB | 269 KB |
| GPU mỗi người, kể cả mipmap (tính) | 1,40 MB | 1,40 MB (ASTC 4x4, BC7) | 1,40 MB |
| Khác nhìn thấy ở 6 m và 2 m | không đáng kể so với 1024 | là bản 1024 | là bản 1024 |

Ảnh so bốn cỡ: `/private/tmp/city/render/xe/anh-nguoi-co-1024-512-384-256.png`.

`render` tự thu ảnh theo mức: `high` 512, `medium` 384 (0,79 MB mỗi người), `low` 240 (0,31 MB). Bộ hiện đại **25 người** (20 thường dân, 5 nghề): 35 / 19,8 / 7,7 MB, dưới trần 40 / 20 / 8 MB. Cả mảng nạp một lần ở màn tải, không nạp khi người lại gần.

## `art` giao
1. `<tên>.webp`: 512 x 512, sRGB, có alpha nếu tóc cần khoét lỗ. **Mặt chiếm ít nhất 1/4 ảnh** (256 x 256). Chừa viền 4 điểm ảnh quanh mỗi mảnh, vì mipmap.
2. Vùng đổi màu: số vùng nằm ở `_BONE.w`, ảnh đã chia cho màu trung bình của vùng. Riêng:
   - Vùng 0: màu thật, không nhân gì. Đồng phục nghề dùng vùng này.
   - Vùng 1 (da): alpha là phần tóc, 1 = da, 0,6 = tóc (da đầu, râu, chân mày). Màu nhân = mix(ô 1, ô 2, clamp((1 - a) / 0,4, 0, 1)). Không khoét lỗ.
   - Vùng 2 (thẻ tóc rời): alpha là lỗ khoét, bỏ điểm có a < 0,5. Đổi màu theo ô 2.
   - Vùng khác: a = 1.
3. `people.glb`: `~c`, `~0` có `TEXCOORD_0`; `~1`, `~2` chỉ màu đỉnh, không có `TEXCOORD_0`. Mọi lưới cùng bộ thuộc tính và cùng kiểu số như `muc-c/` hiện nay.
4. `people.json`, thêm ở mỗi `looks.<tên>`:
   - `photo`: tên file ảnh, không ghi là không có ảnh. Hai người dùng chung một ảnh được.
   - `sex`: `m` hoặc `f`; `age`: `child`, `adult`, `elder`; `job`: không ghi, hoặc `nurse`, `police`, `fire`, `medic`, `worker`.
   - `mau`: tám màu mặc định đúng như người mẫu gốc, theo ô 0 tới 7. Màu da lấy đúng `mau[1]`, chỉ nhân sáng tối 0,92 tới 1,06.
   - `toc`: danh sách màu tóc hợp với da người đó.
   - `far`: tên dáng dùng ở `~2`. Cả bộ chỉ cần 6 dáng `~2`: nam, nữ, trai, gái, ông, bà.
5. **Khung xương dùng chung.** `rows` của nhiều người trỏ cùng một khối nếu cùng khung: tối đa 6 khối. Mỗi khối hiện khoảng 86 KB nén, 20 khối riêng là 1,7 MB, cộng lưới 2,5 MB và ảnh 1 MB sẽ quá trần tải 4 MB. Dùng chung thì còn khoảng 4,0 MB, vẫn sát trần: nên bớt đỉnh ở `~c`.
6. Đồ nghề giữ dạng `props`, nhưng `for` nhận cả tên nghề.

## `render` làm
Một vật liệu, một lệnh vẽ cho mọi người ở `~c`, `~0`, `~1` và đồ cầm, thêm một lệnh cho bóng. Số lệnh không đổi khi thêm người.
