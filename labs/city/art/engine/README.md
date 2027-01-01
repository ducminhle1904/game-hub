# Đồ giao cho `render`

Căn hộ và bệnh viện sinh tại chỗ, bốn thân người, bảy mũ, 35 động tác. File cùng định dạng với `city.glb`, `people.glb`, `people.bin` của `games/city/tools/bake.mjs`: `verify.mjs` đã so từng thuộc tính.

## File
| File | Là gì |
|---|---|
| `house.ts`, `geo.ts` | **Bản chính của nhà.** `house(spec)` là hàm thuần, chạy trong Worker, trả năm lưới. Đóng gói 19 KB, gzip 8 KB, giữa 0,5 ms một nhà trong Worker của Chrome. Số ngẫu nhiên lấy từ `@hub/core/math.ts` |
| `out/houses.glb`, `houses.json` | 19 nhà mẫu đóng sẵn từ hàm trên, để thử nhanh |
| `out/people.glb`, `people.bin`, `people.json` | Người, mũ, texture xương, bảng động tác |
| `poses.mjs`, `hats.mjs`, `samples.ts` | Dữ liệu: dáng, mũ, nhà mẫu |
| `bake-houses.mjs`, `bake-people.mjs` | Nướng lại. Hai lần ra trùng từng byte |
| `verify.mjs`, `sweep.ts` | Kiểm đồ giao; quét 8.982 biến thể nhà |
| `heroes/` | Hai món mẫu dựng theo skill `blender-model`: bơm tay, tháp rau |
| `thu-core/` | Thí nghiệm, không giao: cùng bộ dựng nhà nhưng dùng `geometry.ts` của core |
| `anh/` | Ảnh: `dang/<tên>.png` mỗi động tác một ảnh (`carried` nằm chung ảnh với `carryIdle`), `nguoi.jpg`, `giai-doan.jpg`, `so-nha-*.png` |

```bash
export REPO=__REPO__
cd /private/tmp/city/art/engine
node bake-houses.mjs out && node bake-people.mjs out
node verify.mjs out <thư mục assets của render> && node sweep.ts
```

## Đơn vị và hướng
- Mét, Y lên, mặt trước +Z. Người lớn cao 1,5 m, trẻ em nhân cỡ. Màu đỉnh tuyến tính, không texture.
- Nhà: gốc ở **giữa đáy**. Bản đồ lại đặt `at` ở **giữa mặt tiền**, x đông, y bắc. Đổi sang three.js:
  ```ts
  const n = [Math.sin(b.yaw), Math.cos(b.yaw)];              // mặt tiền nhìn về đâu, theo x, z
  mesh.position.set(b.at[0] - n[0] * b.d / 2, 0, -b.at[1] - n[1] * b.d / 2); mesh.rotation.y = b.yaw;
  // chỗ đứng, đồ đạc: [x, y, z] trong nhà -> trong lưới nhà
  // FLOOR ở citygen/data.ts: 2,8 trung cổ, 3,1 gạch và hiện đại, 3,2 tương lai
  local.set(s.at[0], room.floor * FLOOR + s.at[2], b.d / 2 - s.at[1]); local.rotation.y = s.yaw;
  ```
- **Người đặt theo mặt đỡ**: điểm thấp nhất của mọi dáng nằm đúng y = 0. Đứng, ngã, ngồi bệt thì y là mặt đất. `sit`, `eat`, `drive` thì y là mặt ghế (0,48). `lie`, `sleep` trên giường thì y đã có trong `s.at[2]`.

## Nhà
**Bậc**, tên lưới `<tên>~<bậc>`:
| Bậc | Dùng ở | Trần | Nặng nhất đã quét |
|---|---|---|---|
| 0 | gần | 1.500 | 1.500 |
| 1 | vừa | 600 | 600 |
| 2 | xa | 400 | 396 |
| 3 | rất xa | 60 | 58 |
| 4 | chỉ đổ bóng | 60 | 10 |

**Mảnh kính**: không phải lưới riêng, mà là đỉnh có `_TAG.x > 0`, đúng cách `paint.ts` đang đọc.
- `_TAG.x` = 1 + 2 x (số thứ tự căn) + (0 phòng trước, 1 phòng ngủ phía sau). Căn thứ k đi từ tầng trệt lên, trái trước phải sau, trùng thứ tự `building.homes`.
- `_TAG.y`, `_TAG.z` để trống cho số nhà. `_TAG.w`: 0 thường, 5 đèn khí và đèn báo, 6 biển hiệu (hai số mới, sáng ban đêm).
- **Căn hộ trên 8 tầng dùng tới 48 bit**: mỗi nhà cần hai số 32 bit.
- Bệnh viện: mỗi bit một phòng bệnh, tối đa 18.

**Tham số** `Spec`: `kind`, `style` (`brick` hơi nước và điện, `modern`), `w`, `d`, `floors`, `seed` lấy thẳng từ `Building`; `work` là `Building.work`; `wear` 0 tới 1; `shut` bỏ hoang; `addons` là phát minh đã lắp: `ac dish solar antenna tank gaslamp wires garden laundry charger sign`.

**Giai đoạn**: xây và nâng tầng có ba nấc (móng, khung, bọc tường), phá có ba nấc (giàn giáo, còn nửa, gạch vụn). Dùng lại cùng mô-đun nên không thêm món nào.

## Dùng core tới đâu
`math.ts`: **đã chuyển**, `rng` của core thay bản riêng; nướng lại ra `houses.glb` trùng từng byte. `geometry.ts`: **không chuyển được**, giữ `geo.ts`. Đo trên 40 căn hộ và bệnh viện của bản đồ `modern` hạt 1 (`thu-core/ket-qua.txt`), đã tính cả lúc đổi sang mảng cho GPU:

| | `geo.ts` | Hàm của core |
|---|---|---|
| Worker của Chrome, giữa / lâu nhất một nhà | 0,4 tới 0,5 / 1,7 ms | 4,8 tới 5,0 / 11,2 ms |
| Worker của WebKit, cả 40 nhà | 23 tới 24 ms | 114 tới 118 ms |
| Tam giác trung bình, bậc 0 / 1 | 1.191 / 327 | 1.397 / 463 |
| Đỉnh, bộ nhớ cả năm bậc | 3.615, 85 KB | 6.397, 150 KB |
| Gói Worker, gzip | 8 KB | 123 KB |

Bản của core **vẫn chạy được trong Worker** và vẫn dưới trần tam giác; không đạt vì tốc độ và cỡ gói. Hàm thiếu gì:
- `box`, `cyl`: luôn dựng đủ mọi mặt, không bỏ được mặt áp vào tường.
- `paint`: một màu mỗi khối, không có chuyển sắc chân tường lên mái; không có chỗ ghi `_TAG`.
- `merge`: bỏ chỉ số nên đỉnh nhiều gấp 1,8.
- `geometry.ts` chờ nạp `MeshoptSimplifier` ngay đầu file và kéo theo three, dù chỉ cần `box`.

**Đề xuất**: khi vào repo, chuyển `geo.ts` thành một file mới trong `packages/core/src/render/`, để game khác cùng dùng, thay vì để riêng trong game.

`@hub/core` được tìm qua lối tắt `art/node_modules/@hub/core` trỏ vào worktree GameHub-2.

## Hai món mẫu dựng bằng Blender
Đủ bảng bộ phận (đầu file), `ON`, ba bước ảnh ở `heroes/anh/<tên>-grey|bevel|final.png`. `hero.sh` báo 0 chỗ hở ở cả ba bước; `bam.py` dựng hai lần ra cùng mã băm.

| Món | File | Cỡ, rộng x sâu x cao | Tam giác | Cách dùng |
|---|---|---|---|---|
| Bơm tay | `heroes/hand_pump.py` | 1,3 x 1,8 x 1,7 m | 712 + cần 128 | `handPumpArm` cùng gốc, quay quanh `PIVOT` 0 tới -0,75 rad |
| Tháp rau | `heroes/food_tower.py` | 9,4 x 9,4 x 15,2 m | 1.362 + đèn 128 | `foodTowerGlow` cùng gốc, vẽ bằng vật liệu tự sáng ban đêm |

- Trục theo `heroes/` của repo: Z lên, mặt trước -Y, màu ở `Col`. Vào repo thì chép thẳng sang `packages/assets/tools/heroes/`.
- Lệnh soi nhắc `RỜI` ba dải đèn của tháp: đúng ý, chúng nằm trong prop riêng và cách mép mâm 12 mm.
- **Chưa có**: bậc vừa và xa, ảnh trong engine thật, mặt bằng bên trong tháp rau. Chưa ai khác chấm mù.

## Người
Lưới `m1 m2 f1 f2`, bậc 0 (749 tới 790 tam giác), 1 (459 tới 512), 2 (108). Mũ `hat-police hat-fire hat-nurse hat-worker hat-straw hat-hood hat-visor`, 70 tới 94 tam giác, chỉ bậc 0, vẽ bằng cùng ma trận với người đội.

**Vùng màu** ở `_BONE.w`, cùng thứ tự `uWear` của `crowd.ts`:
| 0 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| giữ màu đỉnh (mắt, mũ, kính) | da | tóc | áo | quần, váy | giày |

Màu cuối = màu vùng x (`color.r` / 0,6). `_BONE.x` là xương: `root torso head arm-left arm-right leg-left leg-right`.

**Texture xương**: 21 x số hàng ở `people.json`, half float, 20 khung một giây, hàng cuối của mỗi động tác lặp lại hàng đầu. 201 KB.

| Nhóm | Động tác (số khung) |
|---|---|
| Nằm, ngã | `lie` 80, `sleep` 88, `down` 72 (dưới đường), `fall` 20 |
| Thân mật | `hug` 64, `carry` 13 (bế và đi), `carryIdle` 48, `carried` 48 (em bé) |
| Yếu, buồn | `stagger` 38 (0,36 m/s), `cry` 40, `slump` 80 (ngồi bệt), `slumpCry` 40, `mourn` 84 (gục đầu) |
| Việc công, lễ | `treat` 22, `kneel` 60 (quỳ), `pray` 72, `cheer` 18, `dance` 32, `wave` 24 |
| Đời thường | `talk` 48, `argue` 30, `eat` 44 |
| Có sẵn của Kenney | `idle` 27, `walk` 13 (2,22 m/s), `run` 10 (3,86 m/s), `sit` 8, `pick` 8, `work` 13, `hammer` 8, `drive` 8, `nod` 13, `refuse` 13, `wheelchair` 8. `stand` = `idle`, `stroll` = `walk` |

Dáng hai người (`hug`, `carry`, `treat`) đọc chỗ đứng của người kia ở `people.json`, mục `pairs`.

## Chưa tốt
- Bảy xương, không khuỷu tay, không đầu gối: ngồi thì chân duỗi thẳng ra trước, quỳ thì một chân thẳng ra sau.
- `m1` lúc nào cũng nhíu mày; chưa đổi được nét mặt.
- Giày bốn thân dày mỏng khác nhau nên bàn chân lệch mặt đất tối đa 5 cm.
- `walk` hợp 2,2 m/s. Đi chậm hơn hẳn thì chân như lướt *(phán đoán, chưa đo)*.
- Mới có căn hộ và bệnh viện. 15 loại nhà còn lại chưa qua engine.
- Chưa chụp trong engine thật: ảnh ở đây vẽ bằng Blender với ánh sáng mô phỏng.
