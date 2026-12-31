# Hiệu ứng

Mục lục: Nhịp · Lớp · Màu và độ sáng · Công thức từng loại · Có sẵn trong repo · Giá · Nguồn

"Đo" là đo bằng `film.mjs` ngày 27/12/2026. "Khởi điểm" là số để bắt đầu chỉnh, lấy từ bài viết và kinh nghiệm chung, không phải chuẩn.

## Nhịp
Ba đoạn: **gồng** (báo sắp có), **đỉnh** (chuyện xảy ra), **tàn** (nhường chỗ). Đường độ mạnh lên dốc, xuống thoải. Đỉnh nằm trong một phần tư đầu đời hiệu ứng, trừ khi đoạn trước là vòng báo.

| Loại | Gồng | Đỉnh | Tàn hết | Đo được ở Hầm Ngục |
|---|---|---|---|---|
| Trúng thường | 0 | khung đầu | 150 đến 300 ms | đỉnh 17, trên nửa đỉnh tới 300, phủ 0,8% |
| Trúng nặng, chí mạng | 0 | khung đầu | 300 đến 450 ms | đỉnh 17, hết 400 đến 450, phủ 2 đến 7% |
| Mình bị đánh | 0 | khung đầu | dưới 250 ms | đỉnh 17, hết 167, phủ 14% |
| Vung chém | 50 đến 150 ms | lúc lưỡi qua đích | 150 đến 300 ms | đỉnh 150, hết 467, phủ 39% |
| Nổ | theo vòng báo | 1 đến 3 khung | 500 đến 900 ms | đỉnh 17, trên nửa đỉnh tới 300, hết 867, phủ 43% |
| Chiêu lớn | 0,5 giây trở lên | 100 đến 300 ms | dưới 1,5 giây | đỉnh 1117, còn 12% ở 3000, phủ 75% |

- Cho mỗi lớp một tốc độ tàn riêng: chớp 1 đến 3 khung, tia lửa 0,2 đến 0,5 giây, khói 0,5 đến 0,9, vết trên sàn 2 đến 6 giây nhưng mờ. Mọi lớp tắt cùng lúc nhìn như tắt đèn.
- Nở nhanh rồi chậm: bán kính = R·(1 − (1 − k)²), k là tuổi từ 0 tới 1. Nở đều nhìn như giao diện.
- Vết trên sàn được ở lâu vì nó tối và nằm dưới chân. Thứ sáng, thứ bay ngang tầm người thì không.

## Lớp
Từ quan trọng nhất xuống. Phần lớn hiệu ứng chỉ cần ba.

| Lớp | Việc | Hình |
|---|---|---|
| 1. Chính | Nói chuyện gì xảy ra, ở đâu | Một hình lớn, viền rõ, sáng nhất, đục nhất |
| 2. Tương phản | Làm lớp chính bật ra | Quầng tối hay khói sẫm phía sau, chớp 1 khung |
| 3. Hướng | Lực đi về đâu | Tia lửa, mảnh văng theo hướng đòn, không toả đều |
| 4. Dấu vết | Chuyện đã xảy ra | Vết cháy, nứt trên sàn, mờ |
| 5. Ánh sáng | Gắn hiệu ứng vào cảnh | Ánh chớp của engine qua `juice.fire`, 0,1 đến 0,3 giây |

- Lớp phụ phải tối hơn, mờ hơn, viền mềm hơn lớp chính. Kiểm: tắt lớp 1, đường cong phải sụt rõ.
- Hình nói loại: nhọn là nguy hiểm, tròn là lành hay phòng thủ, đứt gãy là điện, loang là lửa và độc. Đừng chỉ dựa vào màu; `tele.ts` ở Hầm Ngục cho mỗi loại vùng một hoa văn riêng để người mù màu đọc được.
- Chỗ sáng nhất và sắc nhất nằm ở mép đi trước, đuôi mờ và tối dần.
- Ít mà to: 8 mảnh to đọc rõ hơn 60 chấm. Hạt dưới 3 điểm ảnh chỉ là nhiễu.

## Màu và độ sáng
- Mỗi hiệu ứng một màu chủ, cộng một màu lõi gần trắng. Màu thứ ba chỉ cho chấm nhỏ.
- Nóng nguội theo tuổi: lõi gần trắng → màu chủ → màu chủ sẫm → khói. Phép ở Hầm Ngục đã có cặp màu ở `ELEM` trong `fx.ts`, dùng lại.
- Trắng cháy chỉ dành cho 1 đến 3 khung ở đỉnh. `film.mjs` in tỉ lệ cháy trắng; trên 20% ở khung không phải chớp là mất màu và mất hình.
- **Cộng sáng (additive) chỉ dùng được trên nền tối.** Trên cỏ sáng của Đường Về hay trời biển Câu Cá nó biến mất hoặc thành mảng trắng: dùng trộn thường màu đậm, hoặc lót một lớp sẫm bên dưới.
- Cộng sáng chồng nhau thì cháy trắng. Bốn hiệu ứng một chỗ phải còn đọc được, nên giảm độ đục khi có nhiều cái cùng lúc.
- Muốn có quầng: màu vượt ngưỡng bloom (0,92 ở Hầm Ngục, 0,95 ở Prop Hunt, 1 ở Đường Về, 1,05 ở Câu Cá). Không cần `toneMapped: false`: engine nén sáng ở bước cuối. Mức `low` tắt bloom, nên hình phải đứng được khi không có quầng.
- Engine tự thêm vào hiệu ứng: ánh chớp hắt lên mọi mặt gần nó và sáng cả trong không khí, ở mọi mức, nhưng không đổ bóng. Ở mức cao, lửa và phép vượt ngưỡng còn kéo vệt sáng trên sàn bóng.
- Màu của kẻ địch và của phe mình phải khác nhau xuyên suốt game. Chiêu của đồng đội vẽ nhạt hơn chiêu của mình.

## Công thức từng loại
- **Trúng đòn**: chớp trắng trên thân 0,1 đến 0,2 giây, một ngôi sao hay tia ở điểm chạm, 6 đến 10 tia văng theo hướng đòn. Đòn nặng thêm vòng sóng. Nhân vật to thì chớp nhẹ hơn (Hầm Ngục: nhân 0,35 khi cỡ từ 2 trở lên), không thì cả màn hình trắng.
- **Vệt chém**: dải cong bám đường lưỡi, mép trước sáng, đuôi mòn dần. Vệt phải chạy cùng lưỡi: dùng `--track` đặt vào tay rồi so hai đường cong.
- **Nổ**: chớp 1 đến 3 khung → cầu lửa nở nhanh → vòng sóng trên đất đúng bán kính sát thương → mảnh văng có trọng lực → khói sẫm bốc lên, tan trong 0,9 giây → vết cháy.
- **Sét**: đường gấp khúc, nhiễu tuyến tính, không làm mượt. Đổi hình 8 đến 12 lần một giây theo đồng hồ, có hạt giống riêng cho mỗi tia. Giữ lõi sáng đều, chỉ đổi hình; bật tắt cả tia là nháy. Hai tầng dày mỏng, vài nhánh.
- **Tia chùm**: ống lõi trắng, vỏ màu, vài vòng chạy dọc thân. Lúc tắt thu thành sợi chỉ rồi mất.
- **Vòng báo nguy hiểm**: viền đứng yên đúng tầm từ khung đầu, phần trong đầy dần tới đúng lúc trúng. Viền không được nở, vì người chơi cần biết đứng đâu ngay. Tối thiểu 0,5 giây.
- **Hồi máu, bùa lợi**: đi lên, chậm, tròn, không chớp.
- **Khói**: trộn thường, viền xé bằng nhiễu, nở gấp đôi khi tàn, độ đục dưới 0,5. Để thấp hơn ngực nhân vật hoặc sau lưng.
- **Tan biến**: ngưỡng nhiễu tăng dần, viền sáng ở mép đang tan. Đẹp hơn giảm độ đục đều, và không có lỗi thứ tự vẽ trong suốt.
- **Nước, tuyết, lá**: `fishing/src/world/fx.ts` có vương miện nước, giọt kéo dài theo vận tốc, vòng gợn.

## Có sẵn trong repo
| Cần | Ở đâu |
|---|---|
| Rung, giật, ánh chớp, sóng ép, nhạc lùi trong cùng một khung | `juice.fire` và bảng `feel.ts` của game; thang số ở `packages/core/CLAUDE.md`, mục Khoảnh khắc |
| Hạt bằng shader, 8 hình (`SH`: glow, spark, shard, smoke, ring, star, flame, plus), 2 lệnh vẽ cho tất cả | `Particles` ở `packages/core/src/render/particles.ts` |
| Hình trên sàn, 13 loại (`DE`: scorch, crack, rune, frost, shock...) | `dungeon/.../fx-decals.ts` |
| Dải sáng, tia sét, vệt chém | `dungeon/.../trails.ts` |
| Vùng báo dùng chung hình với server | `dungeon/.../tele.ts`, `shared/shapes.ts` |
| Mảnh, gai, đá có khối | `dungeon/.../fx-solids.ts` |
| Bể hạt khối nhỏ gọn, trống thì không vẽ | `Pool` ở `homebound/client/src/render/fx.ts` |
| Vòng ôm mặt đất gồ ghề | `homebound/.../drape.ts` |
| Khói khối có bóng đổ | `Pool` ở `prop-hunt/client/src/render/fx.ts` |

Hiệu ứng mới ở Hầm Ngục thường chỉ là vài lời gọi `mark`, `puff`, `sparks`, `bolt`, `after` trong `fx.ts`. Cú nào hẹn giờ bằng `after` thì tiếng và `fire` cũng gọi trong đó, không thì tiếng đi trước hình.

## Giá
- Tạo sẵn bể cỡ cố định, `update()` không cấp phát. Đầy bể thì cướp hạt cũ nhất.
- Chỗ tốn nhất là vẽ chồng: khói to sát camera tốn hơn cả nghìn tia lửa. Ít tấm mà to vừa, bỏ điểm ảnh gần trong suốt.
- Số đèn trong cảnh cố định. Chớp thì gọi `juice.fire`, không thêm đèn.
- Trong suốt thì `depthWrite: false`, đặt `renderOrder` rõ ràng. Lưới instanced thì tắt `frustumCulled` hoặc tự tính khung bao.
- Mọi thứ tính theo `dt`: tắt dần bằng `Math.exp(-k * dt)`, sinh hạt bằng bộ cộng dồn, không "mỗi khung một hạt".

## Nguồn
- [threejs-vfx](https://github.com/majidmanzarpour/threejs-vfx) (MIT, 100 chiêu, three.js + GLSL, không texture), phát triển từ [LinearAbiltyCastingThreeJS](https://github.com/achrefelouafi/LinearAbiltyCastingThreeJS) (MIT). Nơi tra cách làm một loại hiệu ứng: cùng cách làm với repo này. Đọc kỹ thuật rồi viết lại theo bể có sẵn; chép nguyên đoạn thì giữ dòng bản quyền.
- [three.quarks](https://github.com/Alchemist0823/three.quarks) (MIT): hệ hạt đầy đủ. Chưa cần, bể hạt ở đây đã đủ; chỉ xét khi muốn trình soạn hiệu ứng.
- [VFX Apprentice: 10 mẹo từ League of Legends](https://www.vfxapprentice.com/blog/10-league-of-legends-vfx-design-tips): lớp chính và phụ, đỉnh trong một phần tư đầu, mép trước sáng nhất. Bản PDF gốc của Riot không còn tải được, nên đây là nguồn thuật lại.
- [VFX Apprentice: nhịp](https://www.vfxapprentice.com/blog/the-soul-of-effects-what-is-timing-in-vfx): chỉnh nhịp bằng hình đơn giản trước.
- [WCAG 2.3.1](https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold), [Xbox 118](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118), [Xbox 117](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117): nháy, rung, chuyển động.
