# Kiểm kho model

**Kết luận: không kho nào phủ đủ ba thời kỳ, và các kho đặt cạnh nhau thì lệch.** Lấy từ kho: người (khung xương Kenney), xe hiện đại (Kenney Car Kit), ngựa (Quaternius). Còn lại dựng bằng bộ mô-đun chung, vì nhà và đồ đạc chiếm gần hết khung hình.

Đo 3.262 model bằng `tools/measure.py` (0 lỗi đọc), số thô ở `measure.json`. Số trong bảng là **số tam giác**.

## Ảnh so cạnh nhau
Cùng nắng, cùng nền ô 1 m, mọi cửa quy về 2,1 m.
- `shots/lineup-houses.png`: tám nhà của bảy bộ.
- `shots/lineup-people.png`: tám người trước cùng một cửa.

Danh sách phải dựng cho đợt đầu: `dot-dau.md`.

**Nhìn ảnh thì thấy:**
- Kenney Suburban và Commercial hợp nhau: viền xanh đậm dày, tường trắng. KayKit City mái phẳng, viền mảnh, trông như đồ chơi khác hãng.
- KayKit Medieval là quân cờ: cửa chiếm nửa mặt tiền, phóng to lên thành nhà cho búp bê. Quaternius Fantasy thì ngược lại, 5.758 tam giác, từng viên ngói. Hai bộ trung cổ này không đứng cạnh nhau được.
- KayKit Space và Quaternius Space cùng là khối trắng nhưng chỉ có nhà trạm, không có phố.
- Mỗi bộ có bảng màu riêng. Đổi màu thì hết lệch màu, không hết lệch độ dày viền và cỡ chi tiết.

## Người cao bao nhiêu so với cửa
Cột "hệ số" là số phải nhân để cửa thành 2,1 m. Cột cuối là chiều cao người KayKit (Rogue 2,19 đơn vị) **nếu để cùng tỷ lệ gốc**, tính ra từ hai cột kia.

| Bộ nhà | Cửa gốc (đơn vị) | Hệ số | Người KayKit cao mấy lần cửa |
|---|---|---|---|
| Kenney Suburban, Commercial | 0,26 | 8 | 8,3 |
| KayKit City Builder | 0,47 | 4,5 | 4,7 |
| KayKit Medieval Hexagon | 0,27 | 7,7 | 8,0 |
| KayKit Space Base | 0,40 | 5,2 | 5,4 |
| KayKit Restaurant (phòng trong) | 2,8 | 0,75 | 0,78 |
| Quaternius Fantasy | 0,66 | 3,2 | 3,3 |
| Quaternius Village | 0,34 | 6,2 | 6,5 |
| Quaternius Space | 2,1 | 1,0 | 1,0 |

Cửa gốc đọc bằng mắt trên lưới đo (`shots/_doors.png`), sai số khoảng 5%. Chỉ bộ Restaurant và Furniture được làm cùng tỷ lệ với người KayKit; các bộ nhà ngoài trời thì người đứng cao hơn cả nhà nếu không chỉnh.

**Đầu to thì sao?** Ở 1,7 m, đầu người Kenney Mini rộng 0,94 m, bốn người ngồi bàn là che kín bàn. Bản đang dùng: cao **1,5 m** (71% cửa), đầu thu còn 0,86, rộng khoảng 0,7 m. Người Quaternius tỷ lệ thật thì vừa cửa nhưng ở mức phố không đọc được mặt và nghề.

## Ma trận
Mỗi ô: **Có** (dùng ngay), **Sửa** (đổi màu, đổi cỡ, thêm chi tiết), **Dựng**. Trước dấu mũi tên là thứ tốt nhất trong kho; sau mũi tên là cách đề xuất và số tam giác bản đã dựng thử (có bo mép / không bo mép).

| Cần | Trung cổ | Hiện đại | Tương lai |
|---|---|---|---|
| Nhà ở | Sửa: Hexagon home 1.011, Quaternius 5.758 → **Dựng** 8.006 / 4.006 | Có: Kenney Suburban 770 tới 2.062 → **Dựng** 4.716 / 2.892; căn hộ 10.956 / 4.732 | Sửa: Quaternius House 1.080 tới 2.228 → **Dựng** 1.085 / 893; căn hộ 4.276 / 4.148 |
| Quán ăn | Dựng → 10.008 / 4.878 | Sửa: KayKit City 435 tới 1.333 → **Dựng** 3.448 / 1.832 | Dựng → 1.470 / 1.214 |
| Quán rượu | Sửa: Hexagon tavern 2.992 → **Dựng** 12.574 / 6.078 | Sửa: như quán ăn → **Dựng** 5.872 / 2.640 | Dựng → 2.040 / 1.688 |
| Trường | Dựng → 9.634 / 5.602 | Dựng (bản ở poly.pizza là CC-BY) → 8.108 / 3.628 | Dựng → 2.986 / 2.794 |
| Bệnh viện | Dựng → 17.092 / 8.612 | Dựng (bản ở poly.pizza là CC-BY) → 16.376 / 7.096 | Dựng → 4.958 / 4.702 |
| Đồn cảnh sát | Sửa: Hexagon barracks 4.007 → **Dựng** 16.176 / 7.248 | Dựng → 6.006 / 2.550 | Dựng → 2.168 / 2.040 |
| Trạm cứu hoả | Sửa: Hexagon tower 2.138 → **Dựng** chòi canh 1.897 / 809 | Dựng → 5.769 / 2.313 | Dựng → 583 / 519 |
| Nhà máy | Sửa: Hexagon watermill 1.921 → **Dựng** 15.138 / 7.330 | Có: Kenney Industrial 698 tới 2.422, ống khói 88 tới 218 → **Dựng** 2.856 / 1.416 | Sửa: Space Base 586 tới 780 → **Dựng** 2.456 / 2.040 |
| Chợ | Có: Hexagon market 3.125, sạp Kenney 270 tới 322 → sạp **Dựng** 1.132 | Sửa: Kenney Mini Shop 172 tới 1.712 → nhà chợ **Dựng** 5.348 / 4.804 | Dựng → 1.582 / 1.294 |
| Toà thị chính | Dựng → 11.124 / 6.548 | Dựng → 7.425 / 3.649 | Dựng → 5.441 / 5.313 |
| Nơi thờ | Sửa: Hexagon church 1.601 (có thánh giá) → **Dựng** 5.622 / 3.766 | Dựng → 5.310 / 4.286 | Dựng → 1.830 / 934 |
| Công viên | Có: cây Kenney 50 tới 402 → cây **Dựng** 720, giếng 2.335 | Có: ghế KayKit 44 → ghế 396, đài phun nước 1.252 **Dựng** | Dựng → cây 310 tới 720, đài 1.252 |
| Nghĩa địa | Có: Kenney Graveyard 126 tới 266, KayKit 190 tới 323 → bia **Dựng** 154 | Có: như trung cổ → **Dựng** 154 | Dựng → cột tưởng niệm 146 |
| Đường | Dựng: bản đồ không theo ô nên mảnh đường của kho không khớp → lưới sinh từ bản đồ | Dựng: Kenney Roads 104 tới 276 chỉ khớp lưới vuông → lưới sinh từ bản đồ | Dựng → lưới sinh từ bản đồ |
| Cầu | Sửa: Hexagon bridge 604, Kenney Castle 192 → **Dựng** theo đoạn đường | Sửa: Kenney 240 → **Dựng** theo đoạn đường | Dựng theo đoạn đường |
| Xe thường | Sửa: Kenney cart 608, ngựa Quaternius (có) → xe kèm ngựa 4.304 | **Có**: Kenney Car Kit 2.032 tới 2.488 | Sửa: Kenney speeder 270 tới 322 → **Dựng** 382 |
| Xe cứu thương | Dựng: xe mui vải dấu cộng → 4.496 | **Có**: 2.804 | Dựng → 626 |
| Xe chữa cháy | Dựng: xe thùng nước có tay bơm → 4.345 | **Có**: 2.767 | Dựng → 504 |
| Xe cảnh sát | Dựng: xe mui vải ngôi sao → 4.380 | **Có**: 2.304 | Dựng → 510 |
| Xe kéo | Sửa: xe hàng trống, đi cùng thợ → 608 cộng ngựa | **Sửa**: Kenney truck-flat 2.488, thêm cần | Dựng: xe lướt sàn phẳng → khoảng 500 *(ước)* |
| Người theo tuổi | **Sửa**: Kenney Mini 686 tới 947, đổi cỡ, tóc bạc, váy → giữa 1.036 | **Sửa**: như bên → 791 | **Sửa**: thêm kính, đèn ngực → 936 |
| Người theo nghề | **Sửa**: mũ sắt, khăn, mũ rơm, vương miện dựng thêm | **Sửa**: năm loại mũ dựng thêm | **Sửa**: mũ bảo hộ, kính sáng |
| Nội thất | Dựng → 242 tới 1.364 một món | Có: KayKit Furniture 53 món, Restaurant 144 món (hợp nhau) → **Dựng** cho cùng khổ | Sửa: Kenney Space Station 44 tới 272 → **Dựng** |

"Dựng" ở đây đã có bản thử trong `tools/bld.py` và `tools/props.py`, trừ xe kéo trung cổ và tương lai.

**Nhà gần đang quá nặng.** Nhóm `render` đo cả khung hình chỉ có 64 tới 242 nghìn tam giác. Ảnh toàn cảnh trung cổ ở đây có 2,5 triệu. Bản gần phải bỏ bo mép ở thanh nhỏ (giảm khoảng một nửa, đã đo), và cần thêm bản vừa dưới 600, bản xa dưới 60 *(hai con số này là mục tiêu, chưa dựng)*.

## Kho và giấy phép
Mở trang nguồn ngày 31/12/2026.

| Kho | Giấy phép ở nguồn | URL |
|---|---|---|
| Kenney: Suburban, Commercial, Industrial, Roads, Car, Space, Fantasy Town, Furniture, Mini Characters, Nature, Graveyard, Castle | CC0, cả 12 trang | `https://kenney.nl/assets/<tên-bộ>`, ví dụ [city-kit-suburban](https://kenney.nl/assets/city-kit-suburban) |
| 12 bộ Kenney còn lại đã tải | CC0 theo `License.txt` trong gói, chưa mở trang nguồn | bản sao [opengameart-kenney-3d-art](https://github.com/zuujis-cc0/opengameart-kenney-3d-art) |
| Quaternius Ultimate Space Kit | CC0 | [trang bộ](https://quaternius.com/packs/ultimatespacekit.html) |
| Quaternius Medieval Village MegaKit, Modular Character Outfits Fantasy, Universal Animation Library | CC0. Hai bộ đầu **chưa tải** | [village](https://quaternius.com/packs/medievalvillagemegakit.html), [outfits](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html), [animation](https://quaternius.com/packs/universalanimationlibrary.html) |
| KayKit, 10 bộ có trên máy | CC0 theo `LICENSE.txt` trong gói | [KayKit-Game-Assets](https://github.com/KayKit-Game-Assets), hiện có đúng 10 bộ, không có bộ mới hơn |
| poly.pizza | Từng model một. 20 model tải về đều ghi CC0; 6 model không ghi CC0 đã bỏ (xe cứu thương, xe tải của Zsky, xe chữa cháy của J-Toastie, trường, bệnh viện, xe buýt của Poly by Google) | `https://poly.pizza/m/<id>`, id ở `raw/pp/meta.json` |
| Đã có trong `packages/assets/public` | Theo `CREDITS.md` của repo | `models/` có dungeon, homebound, hub, kaykit, polypizza, prop-hunt; `sfx/` dùng lại được tiếng chuông, cửa, động cơ, còi |

Kenney Furniture Kit tải về chỉ có FBX và OBJ, không có GLB, nên chưa đo.
Bộ đáng thử tiếp: **Quaternius Modular Character Outfits Fantasy**, nếu người dùng thấy người Kenney quá giống đồ chơi.
