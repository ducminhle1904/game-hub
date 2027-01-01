# Bản cũ: so ba mức A, B, C (người dùng đã chọn C, xem README.md)

**Đề nghị mức B.** Ảnh vẽ bằng Blender, chưa chụp trong engine thật.

| | A | B | C |
|---|---|---|---|
| Tam giác `~c` / `~0` / `~1` / `~2` | không có / 880 / 380 / 138 | 5.260 / 1.400 / 530 / 134 | 5.360 / 1.430 / 445 / 138 |
| Người có sẵn | 2 | 8 | 2 |
| Tải về (lưới + xương nén) | 98 + 173 KB | 1.151 + 311 KB | 248 + 173 KB, ảnh 281 KB |
| GPU | 0,6 MB | 2,7 MB | 0,9 MB, ảnh 10,7 MB |

**Chê thẳng**
- A: dáng đúng, lại gần thì mặt nham nhở, tay thành gai.
- B: tóc như mũ úp, em bé quấn khăn cứng, mũ vải nữ hơi to.
- C: mặt đẹp nhất. Áo đổi màu thì loang như bẩn, tóc không đổi màu được, lại gần thì lạc với nhà màu phẳng. Mỗi người thêm 5 MB GPU.

**Số người mỗi bậc đề nghị** (`~c`/`~0`/`~1`/`~2`, còn lại hai tam giác), tính trên giấy, nghìn tam giác:
- `high` 12/50/200/600: 319, bóng 33
- `medium` 0/24/120/400: 151, bóng 13
- `low` 0/0/60/300: 72

Lệnh vẽ: 5 dáng x 4 bậc, tối đa 20 mỗi thời, chưa kể đồ cầm và bóng. Nên gộp dáng ở `~1`, `~2`.

**Tỷ lệ**: nam 1,77 m, nữ 1,66, già 1,71 (còng), trẻ 8 tuổi 1,28. Đầu người lớn 1/6,9 tới 1/7,2 không kể tóc, 1/6,6 tới 1/6,9 kể cả tóc, vì tôi phóng đầu 6,5% theo hướng The Sims (`SIM` trong `tools/nguoi.py`).

**Đã kiểm**: 12/12 bộ, 347 phép đo. Chân trượt nhiều nhất 11,5 mm, gối gập 67 tới 86 độ, vòng lặp khớp. Dựng lại trùng từng byte.

**Chỗ hụt**
- Ghế 0,48 m hơi cao, nam và người già phải nhấc gót: nên 0,44 tới 0,45.
- Giường 2,05 x 0,95 m và cửa 2,1 m vừa.

**Nhà có giống đồ chơi không? Có**, rõ nhất ở tầng trệt. Ba thay đổi đáng làm nhất:
1. Kính đang là tấm một màu rộng 2,5 m, nhô trước khung 3 cm: cho lõm 10 tới 15 cm, chia ô, có phản chiếu và đồ bên trong.
2. Chi tiết cỡ bàn tay ở 0 tới 3 m: tay nắm, ngưỡng cửa, số nhà, đèn, hàng gạch.
3. Mái hiên, chân tường đang là khối đặc 24 tới 45 cm: làm mỏng, chia lớp.

**Cho `render`**
- Cùng dạng `art/engine/out`, 23 xương. `looks.<tên>`: `rows` cộng vào `clip.row`; `stride`, `sec` là số; `secOf` là nhịp từng động tác.
- **Chép lại bản này**: bản lúc 20:10 có `sec` dạng bảng, nhân ra `NaN`.
- `_VUI`, `_BUON` ở `~c`: cộng vào vị trí, nhân 0,02 m.
- `tool-baby` chỉ hiện với `carry`.
- Bản phát hành phải kèm `GIAY-PHEP-ROCKETBOX.txt`.

Ảnh ở `anh/`: `ba-muc`, `gan`, `dong-tac`, `vai-tro`, `moi-thoi`. Nguồn: `NGUON.md`. Dựng lại: `tools/lam.sh`; kiểm: `tools/kiem.sh`.
