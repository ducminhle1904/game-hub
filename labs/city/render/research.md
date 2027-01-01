# Nghiên cứu: vẽ hàng nghìn người và cả thành phố trên web

Ngày 31/12/2026. Ba loại tin được đánh dấu: **[đo]** đo ở bản thử, **[đọc]** đọc mã hay bài của tác giả, **[đoán]** suy luận. Sao, giấy phép, ngày đẩy kiểm bằng `gh`. Chưa chạy thư viện ngoài nào.

## 1. Kết luận cho repo này
1. Người: **nướng xương vào texture, lặp bằng `InstancedBufferGeometry`, tự viết** (khoảng 100 dòng). CPU chỉ ghi 10 số mỗi người. Không thêm thư viện.
2. Nhà: **`BatchedMesh` hai lớp**: lớp gần từng nhà, lớp xa gộp sẵn theo ô phố. Repo đã dùng `BatchedMesh` ở bốn game nên không có gì mới phải học.
3. Đèn: **bản đồ sáng nhìn từ trên**, không `PointLight`. Không tìm được repo three.js nào làm sẵn đúng việc này.
4. Impostor, 3D Tiles, thư viện LOD: **chưa cần** ở cỡ 144 ô phố. Xem mục 4.

## 2. Repo đã có gì
| Thứ | Ở đâu | Dùng lại được |
|---|---|---|
| Lớp vẽ, ba mức, nạp shader ngầm, tự hạ độ phân giải | `packages/core/src/render/pipeline.ts`, `shaders.ts`, `governor.ts` | Nguyên vẹn. Bản thử vẽ qua đây |
| `BatchedMesh` theo ô, có bậc chi tiết | `games/fishing/src/world/flora.ts`, `reef.ts`; `games/homebound`, `games/dungeon/client/src/render/stage.ts` | Cách làm; mã thì mỗi game tự viết |
| Bóng mây, bóng đổ mềm | `packages/core/src/render/shadow.ts` | Nguyên vẹn |
| Ánh sáng trời dựng lại theo giờ | `packages/core/src/render/env.ts` (`skyProbe`) | Nguyên vẹn |
| Đám đông có xương | **Chưa có.** Mọi nhân vật hiện nay là `SkinnedMesh` riêng, mỗi con một `AnimationMixer` | Phải làm mới |
| Nhà, xe, đèn, ghế | `packages/assets/public/models/kaykit/city.glb` (8 nhà, 5 xe) | Có, nhưng một thời kỳ |
| Người và clip | Pack Adventurers bản gốc (`~/git/game-assets-raw/`): 76 clip, có đi, ngồi ghế, nằm, nói, dùng đồ. `anim_hero.glb` trong repo chỉ giữ 43 clip và **thiếu ngồi ghế** | Có, nhưng quần áo trung cổ, đầu to |
| Nội thất | `furn.glb` | Có |

## 3. Kỹ thuật và nguồn
### Người
| Cách | Được | Mất | Nguồn |
|---|---|---|---|
| `SkinnedMesh` từng người | Có sẵn | Mỗi người một lệnh vẽ và một mixer; nghẽn CPU từ vài trăm con [đọc] | [diễn đàn three.js](https://discourse.threejs.org/t/optimization-of-large-amounts-100-1000-of-skinned-meshes-cpu-bottlenecks/58196) |
| Xương mỗi người trong texture, CPU tính tư thế | Trộn clip tuỳ ý | Tải lên cả ma trận mỗi khung: 3.000 người x 30 xương x 64 byte = 5,8 MB một khung | [agargaro/instanced-mesh](https://github.com/agargaro/instanced-mesh), MIT, 491 sao, đẩy 15/12/2026. Đọc mã: 4 texel một xương, 16 lần đọc mỗi đỉnh, có bóng và LOD bóng |
| **Nướng tư thế theo khung, GPU nội suy** (chọn) | CPU gần 0, texture bé: 195 KB cho 12 clip | Không IK, không tay nắm đồ chính xác | [three-vat](https://github.com/MikeFernandez-Pro/three-vat), MIT, 5 sao, đẩy 07/11/2026, còn rất mới. [GPU Gems 3, chương 2](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-2-animated-crowd-rendering) |
| Nướng vị trí từng đỉnh | Đọc ít texel hơn | Mỗi model một texture, mỗi bậc chi tiết lại một; dễ vượt 4096 điểm trên điện thoại | [tài liệu three-vat](https://github.com/MikeFernandez-Pro/three-vat/blob/HEAD/docs/usage.md) |
| Hoạt hình bằng công thức, không xương | Rẻ nhất | Không ngồi, không nằm, không ra dáng người khi lại gần | [diễn đàn three.js](https://discourse.threejs.org/t/one-draw-call-massive-crowd-performance-engineering-in-three-js/89928): tác giả nói 100.000 con, GPU dưới 2 ms, không ghi máy |

Khác biệt của bản thử so với three-vat: ma trận 3x4 bằng số nửa chính xác (3 texel một xương), **để bộ lọc tuyến tính của texture nội suy hai khung hộ**, mỗi đỉnh tối đa 2 xương. Vậy một đỉnh đọc 3 tới 12 texel thay vì 16.

Cảnh báo về điện thoại [đọc]: [ADR-0027 của three-vat](https://github.com/MikeFernandez-Pro/three-vat/blob/HEAD/docs/adr/0027-the-default-encoding-is-the-rig-where-the-asset-allows-it.md) đo trên Xiaomi Mi 9: 340 lính, mỗi lính 7.434 đỉnh, mất 166 ms. Tức khoảng 2,5 triệu đỉnh. Bản thử nặng nhất có 242 nghìn tam giác cả cảnh, và người ở xa chỉ hai tam giác, nên thấp hơn khoảng mười lần. Vẫn phải đo trên máy thật.

### Nhà và phố
| Cách | Nhận xét | Nguồn |
|---|---|---|
| `BatchedMesh` | Một lệnh vẽ cho nhiều hình khác nhau. Máy thiếu `WEBGL_multi_draw` thì three lặp từng lệnh, mất lợi ích. Rất nhiều vật thì CPU cao, [issue #28776](https://github.com/mrdoob/three.js/issues/28776) còn mở | [ví dụ LOD + BVH](https://threejs.org/examples/webgl_batch_lod_bvh.html) |
| batched-mesh-extensions | LOD, BVH, uniform mỗi vật. Nhìn mã thì lượt bóng có lẽ không qua BVH (chưa chạy) | [agargaro/batched-mesh-extensions](https://github.com/agargaro/batched-mesh-extensions), MIT, 146 sao |
| Gộp theo ô (HLOD) | Cả ô phố thành một hình ở xa. Bản thử làm bằng tay, 144 hình | [đo] |
| 3D Tiles | Cho dữ liệu địa lý phát theo dòng, thừa với thành phố sinh tại chỗ | [3DTilesRendererJS](https://github.com/NASA-AMMOS/3DTilesRendererJS), Apache-2.0, 2.603 sao |
| Impostor bát diện | Hợp cây rậm, nhà nhiều chi tiết. Nhà low poly bản xa chỉ 38 tới 94 tam giác nên không lời; tối thì phải nướng thêm mặt nạ cửa sổ | [octahedral-impostor](https://github.com/agargaro/octahedral-impostor), MIT, 74 sao, bản 0.0.1; [Ryan Brucks](https://shaderbits.com/blog/octahedral-impostors) |

Bài học từ Cities: Skylines 2 [đọc, qua kết quả tìm kiếm]: chậm vì [thiếu cắt vật khuất và thiếu bậc chi tiết](https://www.tomshardware.com/pc-components/gpus/cities-skylines-2-performance-autopsy-highlights-massive-optimization-failures), không phải vì có nhiều cư dân.

### Bên trong nhà
- Cắt theo mặt phẳng hoặc `discard` theo độ cao trong shader; mặt cắt bị rỗng nên phải tô mặt sau. Nguồn: [ví dụ three.js](https://threejs.org/examples/webgl_clipping_advanced.html). Bản thử dùng mặt cắt nghiêng: tường phía người xem thấp, tường phía xa cao.
- Giả phòng sau kính (interior mapping): [bài gốc](https://www.proun-game.com/Oogst3D/CODING/InteriorMapping/InteriorMapping.pdf), mã MIT ở [three-fenestra](https://github.com/codedgar/three-fenestra) (87 sao) và [three-interior-mapping](https://github.com/mohsenheydari/three-interior-mapping) (26 sao). **Không nên dùng cho nhà ở**: phòng giả trái với giả định 4 (thấy gì là đúng thứ mô phỏng đang tính).
- The Sims, Two Point, Project Zomboid làm mã ra sao: **không tìm được nguồn gốc**.

### Đèn số lượng lớn
- Nhiều `PointLight` trong game thành phố [đã có người báo không chịu nổi](https://discourse.threejs.org/t/performance-when-handling-large-number-of-lights-in-a-city-game/11802); speed.md của repo cũng ghi three tính mọi đèn ở mọi điểm ảnh.
- Vệt đèn xe: [bài của Codrops](https://tympanus.net/codrops/2019/11/13/high-speed-light-trails-in-three-js/).

### Nội suy và tua nhanh
- Bước cố định rồi nội suy: [Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/), [Snapshot Interpolation](https://gafferongames.com/post/snapshot_interpolation) (Hermite, dùng cho xe ở bản thử).
- Cities: Skylines [tính giao thông 4 lần một giây rồi nội suy](https://gamedeveloper.com/design/how-traffic-works-in-cities-skylines).
- Người đi bộ khi tua 10 tới 100 lần: **không tìm được nguồn**. Cách ở `design.md` là tự nghĩ, đã chạy thử.

## 4. Chưa kiểm được
- Multi-draw trên iPhone hiện nay nhanh hay chậm. Có [lỗi cũ ở Safari 15.4](https://bugs.webkit.org/show_bug.cgi?id=239015), đã sửa.
- Tiny Glade, Townscaper, Workers & Resources, Pocket City, SimCity 2013 ([bài nói GlassBox](https://www.andrewwillmott.com/talks/inside-glassbox), chưa đọc) vẽ cư dân ra sao.
- [fable-cities](https://github.com/rawprogress/fable-cities) (120 sao, three 0.185) có vẻ gần đề bài nhất nhưng không rõ giấy phép: đừng chép mã.
- Demo Infinitown trả lỗi 502 lúc kiểm.
