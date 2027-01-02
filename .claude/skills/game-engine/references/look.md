# Làm cảnh đẹp

Mục lục: Nhìn thấy gì thì chỉnh gì · Nắng, bóng, trời · Đèn · Che khuất và ánh sáng dội · Sương · Sàn bóng, nước · Cỏ, lá · Màu cuối · Theo mức

Số trong file là số các game đang dùng ngày 30/12/2026, để làm điểm bắt đầu. "Mẫu" là `assets/gfx.ts`, `assets/dev-stage.ts` và `assets/water.ts` của skill này.

## Nhìn thấy gì thì chỉnh gì
Số khởi điểm là ba hàng ngày, chiều, đêm của `MOODS` trong `assets/gfx.ts`, đã chỉnh cho đẹp: cảnh đang có thì đặt số của nó cạnh ba hàng này trước, lệch xa ở đâu thường hỏng ở đó. Sau đó chỉnh theo bảng, từ trái sang phải trong cột cuối, được rồi thì dừng.

| Thấy | Thường do | Chỉnh |
|---|---|---|
| Phẳng, khối không ra khối | Ánh sáng trời mạnh gần bằng nắng, hoặc nắng từ đỉnh đầu | Hạ `hemi`; nghiêng nắng cho bóng đổ chéo; `clarity` lên 0,2 |
| Đồ như bay trên đất | Thiếu bóng ở chân | Kiểm `castShadow`, `receiveShadow`; hạ `normalBias`; `ao.radius` 1,1 đến 1,5 m |
| Gắt hơn màu hex đã chọn | Màu nắng nhân vào, rồi `vivid` và `grade` kéo thêm; bước nén sáng giữ nguyên độ tươi | Chọn hex nhạt hơn màu muốn thấy; hạ `vivid` về 1,05 |
| Nhợt, bạc | Ánh sáng trời phủ lên mọi mặt | `vivid` 1,1 đến 1,3; hạ `environmentIntensity` |
| Chỗ khuất đen kịt | Không có gì hắt lên | `hemi.groundColor` sáng hơn; `ao.color` sáng hơn; cộng chút tím vào vùng tối trong `grade` |
| Rối, lạc mất người chơi | Nền nhiều chi tiết, sáng ngang nhân vật | Làm nền nhạt và ít tương phản; bớt cỏ ở lối đi; cho nhân vật viền sáng |
| Đêm như ban ngày vặn tối | Mọi thứ tối đều, một tông | Trăng lạnh, đèn ấm, sương xanh thẫm; giữ `exposure` quanh 1,1 |
| Xa gần dính vào nhau | Thiếu sương xa | Cho `Fog` bắt đầu gần hơn, đúng màu chân trời |
| Đèn cháy thành mảng trắng | Màu tự sáng vượt ngưỡng bloom quá xa | Hạ màu về 2 đến 3 lần ngưỡng |
| Đồ góc cạnh, viền gãy từng đoạn | Mỗi mặt một pháp tuyến | `soften()` ở `geometry.ts`, đồ tròn thêm `round()`; không tốn tam giác ở mép vát |
| Răng cưa, hạt lấm tấm khi camera đi | `msaa` chỉ lo mép vật, không lo ánh sáng | `taa: true`, `msaa: 0`; đọc mục Hình ở `packages/core/CLAUDE.md` trước |
| Sàn, tường bẹt dù đèn đã đúng | Mặt phẳng dán ảnh, không có khe cho bóng bám | Dựng khe gạch thành hình thật như `masonry.ts` của Hầm Ngục, phủ vân đá mỏng |

## Nắng, bóng, trời
- **Độ mềm**: `sun.shadow.radius` trên 4 thì mép bóng sắc ở chân, mờ dần theo khoảng cách tới vật che (10 ở Hầm Ngục, 4,5 ở Prop Hunt, 6 ở Câu Cá và Đường Về mức `high`, 8 ở mẫu). Từ 4 trở xuống là mờ đều, rẻ hơn (mức thấp của hai game đó).
- **Hướng trăng, nắng**: rọi từ sau lưng cảnh, lệch một bên, để bóng đổ về phía người xem. Rọi từ phía camera thì bóng nấp sau vật, hình bẹt.
- **Bóng bám người chơi** phải nhích theo từng ô của bản đồ bóng, như `follow` trong mẫu, không thì mép rung khi đi.
- **Ít thứ chuyển động** thì đặt `renderer.shadowMap.autoUpdate = false` và tự bật `needsUpdate`: Câu Cá mỗi 1/8 giây, sảnh chỉ khi cảnh đổi.
- **Bóng mây**: `CLOUD.w` là phần nắng bị che (0,28 đến 0,3), `CLOUD.z` là 1 / cỡ đám mây tính bằng mét, `CLOUD.wind` là gió m/s. Dùng chung cho cả trang nên vào nhà, sang đêm phải tự đặt về 0.
- **Vệt nắng**: `air.sun`. `density` 0,01 (Prop Hunt) đến 0,08 (Đường Về lúc chiều tà): nắng xiên thì đậm, giữa trưa thì mỏng. Cần `air: true` ở preset.
- **Ánh sáng trời**: `createEnvMap` cho mỗi không khí, đổi thì `dispose()` bản cũ. Trời đổi dần theo giờ thì `skyProbe(...).update(...)`, chỉ gọi khi đã lệch đủ nhiều như `updateSky` ở `fishing/src/gfx.ts`. `environmentIntensity` 0,18 đến 0,5.
- **Mây, trăng, sao, cầu vồng**: mẫu không có, thêm vào shader vòm trời. Mây mỏng, sao: `homebound/client/src/render/sky.ts`. Mây khối, trăng, cầu vồng: `fishing/src/world/sky.ts`.

## Đèn
- `PointLight` nào cũng tự có quầng (tám đèn đáng kể nhất với mắt) và bóng đổ (bốn đèn đầu). Không phải bật `castShadow`.
- `air.lamps` là độ sáng của quầng, tuỳ cường độ đèn của game nên phải tự dò: 0,0022 ở Hầm Ngục, 0,005 ở Prop Hunt, 0,012 ở Câu Cá và Đường Về, 0,006 ở mẫu (đèn cường độ 16). Quầng tự nhạt đi khi cảnh sáng. Cảnh không có đèn thì ghi `lamps: 0`, bỏ trống là lỗi kiểu.
- `light.userData.halo`: 0 cho đèn không có thân đèn, số khác là hệ số.
- Đèn mà game tự tính trong shader thì khai ở `air.extra` (`HALOS` ở `fishing/src/world/lamps.ts`).
- Vật tự sáng (bóng đèn, lửa, màn hình): `MeshBasicMaterial` với màu nhân quá ngưỡng bloom.

## Che khuất và ánh sáng dội
Tham số `ao`. Lớp tốn nhất của engine, nên Hầm Ngục và Đường Về tắt ở `medium`.
- `radius` 1,1 đến 1,8 m, `power` 1,5 đến 1,9. `lamps` 0,7 (Hầm Ngục 0,9): độ đậm bóng của đèn. `maps: { count: 3, height: 4.2, flame: 0.45 }` cùng `maps: 1024` ở preset cho ba ngọn sáng nhất bóng thật, dài và mềm dần.
- `reach` 3 m, `bounce` 0,35: tường đỏ hắt đỏ xuống sàn. Sảnh dùng 6 và 1,2 vì đảo to, nhìn từ xa.
- `thickness` 0,6 m. Nhiều cành, cọc mảnh thì hạ (Đường Về 0,12), không thì sau cành cây có mảng tối.
- `edge` 0,5: mép lồi sáng nhẹ. `water`: độ cao mặt nước, để vật chìm không có bóng khuất đậm.

## Sương
`air.mist`, đọc lại mỗi khung nên đổi theo giờ, theo map được.
- `density`: 0,35 đến 0,6 ở hầm, 0,9 ở trại đêm, 0,35 ở mẫu. Nhìn xuống vực thấy loang lổ thì tăng `even` (Hầm Ngục 0,75). `color` là màu tuyến tính, nên số nhỏ: `setRGB(0.035, 0.065, 0.17)` là xanh đêm.
- Trong phòng đánh nhau thì để đáy thấp hơn sàn (`base` -0,9 ở Hầm Ngục): sương nằm ở vực, không che vòng báo đòn.
- Không dùng khi mặt đất bị uốn cong trong shader như Đường Về: lớp sương phẳng, đất thì không.

## Sàn bóng, nước
Sàn: `gloss(vật liệu, {...})`. Nước: chép `assets/water.ts` vào `render/` của game rồi dùng `waterMaterial({ color, ripple, flow, far })`, mỗi khung cộng `waterTime.value += dt`. Cả hai soi cảnh nhờ `mirror: true` ở preset.

Số cho `gloss`:

| Mặt | `amount` | `rim` | `blur` | `far` | Khác |
|---|---|---|---|---|---|
| Gỗ, gạch đánh bóng (Prop Hunt) | 0,42 | 0,8 | 0,45 | 6 | |
| Sàn tàu (Đường Về) | 0,4 | 0,85 | 0,35 | 6 | |
| Đường ướt ngoài trời | 0,3 | 0,7 | 0,5 | 8 | `sky: 0.45` |
| Ao nhỏ nhìn từ trên (Prop Hunt) | 0,32 | 0,9 | 0,25 | 9 | `sky: 0.4` |
| Đá ẩm có vũng (Hầm Ngục) | 1 | 1,4 | 0,5 | 7 | `wet: 0.75`, `calm: 0.8`: mặt có vân sần thì tia soi bỏ bớt độ gợn, không thì ảnh soi vỡ vụn |
| Mặt nhám ướt, rẻ | 1 | 1,4 | 0 | 0 | `far` 0 là chỉ kéo vệt sáng, không soi hình |

- Chỉ mặt ngửa lên trời mới bóng. Sàn gộp chung lưới với đồ đạc thì thêm `under: <độ cao>`.
- Ảnh soi lấy từ khung hình trước: thứ nằm ngoài màn hình không soi được, chỗ đó mờ dần. Lửa, phép, đèn vượt ngưỡng bloom tự kéo vệt sáng trên sàn.
- Ở `medium`, `low` không có `mirror` thì `gloss` tắt hẳn, kể cả phần `sky`: sàn chỉ bớt bóng, còn nước thành một mảng màu trông như vệt đất. `water.ts` tự soi trời ở mọi mức nên vẫn ra nước.
- Tự viết shader nước: `mirror(at, dir, near, far, fade, blur)`, `at` và `dir` ở không gian camera, trả màu tuyến tính và độ tin 0 đến 1. `water.ts` là ví dụ ngắn nhất; biển có sóng xem `fishing/src/world/water.ts`; biển rộng chỉ dò ở chỗ tia có thể trúng vật xem `apps/hub/scene/sea.ts`.
- Bờ nước: khoét đất thành lòng chảo, đáy thấp hơn mặt nước chừng 0,35 m, bờ cao hơn 0,2 m, dốc thoải trong khoảng 1,2 m. Lưới nước rộng hơn mép chừng 0,4 m để luồn xuống dưới đất. Tô đất sẫm và ướt dần về mép (lưới đất ở đó phải dày cỡ 0,3 m mới ra viền), xếp đá và lau che đường giáp ranh, không thì nước như tấm nhựa đặt lên cỏ. `grow` của cỏ trả 0 từ mép nước.

## Cỏ, lá
- `buildGrass({ on, density, height, width, seed, vivid, grow })`: `on` là lưới đất có màu đỉnh, toạ độ thế giới. 14 đến 26 khóm mỗi m², cao 0,26 đến 0,36 m; đất cằn 3 đến 4 khóm.
- `grow(at, color)` trả 0 ở lối đi, dưới nhà, mép nước. Sửa `color` để cỏ khác màu đất. `vivid` đặt bằng của đất, không thì cỏ và đất hai màu.
- Mỗi khung cộng `grass.time.value += dt`; đổi mức thì `grass.amount(0 | 0.5 | 1)`.
- Dành cho bản đồ nhỏ. Bản đồ rộng thì trải lưới bám camera như `buildGrass` ở `homebound/client/src/render/terrain.ts`.
- Đồ nhặt nhỏ nằm trên cỏ cần vòng sáng hay cột sáng, cỏ cao che mất.
- Lá mỏng: `m.defines = { ...m.defines, LEAFY: '0.5' }` (0,3 đến 0,6). Sáng rực khi nhìn ngược nắng.

## Màu cuối
- `grade.glsl` chạy sau cùng, trên màu sRGB 0 đến 1. Mẫu đủ cho phần lớn: thêm tươi, thêm tương phản, vùng tối ngả màu, tối góc. Số cần đổi giữa trận thì để ở `uniforms`, đổi không phải dịch lại shader.
- `clarity` 0,12 làm khối nổi lên mà không đổi tông. `tilt: true` làm mờ mép trên và dưới như chụp mô hình, hợp camera nhìn chéo từ trên (Prop Hunt).

## Theo mức
| | `low` | `medium` | `high` |
|---|---|---|---|
| Engine | `msaa` 2, còn lại tắt, `grow: 1` | thêm bloom, `ao: 3` nếu còn sức | `dpr` 1,25, `msaa` 4, `ao: 4`, `air`, `mirror` |
| Game | không cỏ, bóng 1024 | nửa cỏ, bóng 2048 | đủ cỏ, bóng 2048 |

Bốn game ở `high` dùng `taa` thay `msaa`: Hầm Ngục vẽ ở `dpr` 0,85 (`grow: 1.88`), ba game kia ở 1 (`grow: 1.9`), vẫn nét. `ultra` (Prop Hunt, Hầm Ngục: `dpr` 2, `ao: 6`, bóng 4096) chỉ người chơi tự chọn, đừng đưa vào `adapt.levels`.

Câu Cá và Prop Hunt bỏ luôn ánh sáng trời ở `low`, đèn bán cầu gánh phần sáng đó (`skyLight` ở `prop-hunt/client/src/render/gfx.ts`).
