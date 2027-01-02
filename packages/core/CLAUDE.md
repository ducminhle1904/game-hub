# @hub/core

Chỉ chứa thứ ít nhất hai game cần, hoặc hạ tầng nhiều người chơi. Luật chơi, map, số cân bằng, bảng màu ở lại game. Hai game khác nhau thì nhận tham số, đừng rẽ nhánh theo tên game.

| File | Việc |
|---|---|
| `math.ts` | `clamp, damp, wrap, smooth, rng`, lò xo `Spring`. Thuần, dùng được ở server |
| `juice.ts` | Một khoảnh khắc, một lời gọi: camera, ánh chớp, sóng ép, nhạc lùi cùng khung và cùng độ mạnh. Mục Khoảnh khắc |
| `render/pipeline.ts` | Renderer, mức chất lượng, độ phân giải động, chờ shader (`settle`, `guest`) |
| `render/post.ts`, `shaders.ts`, `gl.ts` | Hậu kỳ viết thẳng trên WebGL2: che khuất, ánh sáng dội, bóng của đèn điểm, bloom, quầng đèn, vệt nắng, sương, chỉnh màu, phóng nét |
| `render/stream.ts` | Nạp shader ngầm: vật chưa có shader thì chưa vẽ, luồng chính không bao giờ đứng chờ |
| `render/shadow.ts` | Bóng nắng mềm dần theo khoảng cách, bóng mây (`CLOUD`), lá xuyên sáng (`LEAFY`) |
| `render/cascade.ts` | Bóng nắng hai tầng (`farSun`): gần thì nét, xa thì rộng |
| `render/mirror.ts` | Sàn bóng, nước soi cảnh, lấy từ khung hình trước (`gloss`, `MIRROR_GLSL`) |
| `render/grass.ts` | Cỏ mọc trên lưới có sẵn (`buildGrass`) |
| `render/shake.ts` | `pipe.shaker`: rung, giật, bật góc nhìn bằng ma trận chiếu rồi trả lại, nên phép ngắm và nhãn tên không lệch |
| `render/flare.ts` | `pipe.flare`: ánh chớp hắt lên cảnh và sóng méo hình, tính ở bước cuối của hậu kỳ. Không phải đèn thật |
| `render/particles.ts` | Bể hạt vẽ bằng shader: 8 hình (`SH`), 2 lệnh vẽ cho tất cả, trống thì không vẽ |
| `render/webgpu*.ts` | Backend WebGPU: dò máy, chọn backend, dịch GLSL sang WGSL, hậu kỳ, hạt và cỏ bằng compute shader. Mục WebGPU |
| `render/governor.ts` | Thuần: từ nhịp khung hình quyết định độ phân giải động và đề nghị mức (`suggest`) cho chế độ Tự động |
| `render/loss.ts` | Thuần: mất WebGL context thì chờ bao lâu, hạ mức nào, khi nào báo |
| `render/geometry.ts` | Dựng hình low poly tô màu đỉnh, pháp tuyến mượt theo góc |
| `render/round.ts` | Làm tròn dáng viền hình low poly (chia cạnh cong theo ngân sách tam giác) cho vật nhìn gần |
| `render/env.ts` | Ánh sáng môi trường từ màu trời (`createEnvMap`), chuyển êm giữa hai vùng (`SkyBlend`), bù độ tươi (`vivid`) |
| `assets/gltf.ts` | Nạp GLB: meshopt, thử lại, nhớ theo URL |
| `assets/glb.ts` | Thuần: đọc luồng tải GLB, tiến độ theo cỡ thật ghi ở đầu file, đúng cả khi máy chủ nén |
| `audio/` | Bàn trộn `Mixer` (nén, chặn đỉnh, bịt tai, nhạc lùi `Duck`), nhạc cụ tổng hợp, `keepAudio` mở tiếng khi trình duyệt chặn tự phát |
| `ui/` | Tạo phần tử DOM, font, nền trang, CSS cảm ứng và vùng an toàn |
| `input/` | Chế độ chuột hay cảm ứng, điều khiển ảo, việc của trang game trên điện thoại |
| `net/` | Giao thức chung, `Net` (nối lại, đồng hồ), `Predictor`, `Remotes` |
| `pad/` | Điện thoại làm tay cầm: `screen.ts`, `phone.ts` nối WebRTC, dự phòng qua phòng `pad` (`server/pads.ts`) |
| `cloud.ts` | Đồng bộ save trong localStorage với cloud, hỏi giữ bên nào khi hai máy cùng đổi |
| `server/` | `lane` (phòng, phiên, vòng lặp), `Room`, `Player`, kiểm tra gói tin; `startHost` và file tĩnh cho Node |

`server/host.ts` và `server/static.ts` chỉ chạy ở Node, phần còn lại của `server/` chạy cả trên Cloudflare Workers. `net/client.ts` và `cloud.ts` chỉ chạy ở trình duyệt.

## Đồ hoạ
- Geometry và texture trong cache của `loadGltf` dùng chung, đừng `dispose()` theo từng nhân vật.
- Đổi độ phân giải động chỉ được đổi cỡ bộ đệm vẽ, không ghi `canvas.width` hay gọi `renderer.setSize`, `setPixelRatio`: chúng bắt luồng chính chờ GPU, từng đứng hình tới 0,86 giây. Shader cần cỡ điểm ảnh thì lấy `pipe.pixelRatio` hoặc cỡ của render target, đừng lấy của renderer.
- Khung hình chậm chưa chắc do GPU: iPhone tiết kiệm pin khoá 30 khung/giây. `Governor` thử vẽ ở độ phân giải thấp nhất khoảng 1,5 giây; không nhanh lên thì trả lại hình và lấy nhịp đó làm chuẩn. Sửa ngưỡng thì chạy `tests/governor.test.ts` (máy mô phỏng).
- Mất WebGL context: `createPipeline` tự lo cho mọi trang. Được trả lại thì dựng lại hậu kỳ, bóng đổ, `createEnvMap` ở mức thấp hơn một bậc; 4 giây không được trả, hoặc mất 3 lần trong một phút, thì hiện lời báo kèm nút tải lại. Trình duyệt không phát sự kiện thì core tự thấy qua `isContextLost()`. Còn context mà canvas trống thì `render/probe.ts` thấy qua alpha điểm giữa khung, nên khung hoàn chỉnh phải có alpha 1. Không tạo được context lúc mở trang cũng hiện lời báo rồi ném lỗi; trang có `failed` thì chỉ ném lỗi. Game chỉ khai thêm khi cần: `restored()` dựng lại render target tự vẽ (kể cả `skyProbe`) và ánh sáng theo mức, `save()` ghi tiến độ trước khi tải lại, `failed()` thay lời báo.
- Mức hạ sau sự cố là trần tạm trong sessionStorage (`<game>.gfx-loss`), không phải lựa chọn của người chơi: đọc mức đang chạy ở `pipe.level`, `pipe.preset`, đừng ghi ngược vào save. Đặt cỡ bóng ở `shadow` của preset để trần áp được. Người chơi chọn mức thì gọi `setQuality(q, true)` để nhả trần.
- Shader không được đọc mảng uniform bằng chỉ số biến (`uX[i]` với `i` tính lúc chạy): GPU iPhone sập (issue #35). Vòng `for` chặn bằng hằng số thì được. `tests/ios.test.ts` canh việc này. `render/ios.ts` thử context trước khi tạo renderer trên iOS.
- Tự bỏ cảnh thì gọi `pipe.dispose()` trước `forceContextLoss()`.
- Sửa bất cứ file nào ở `render/` thì so ảnh cả bốn game và sảnh trước sau, ở mọi mức, trên cả Chrome lẫn WebKit: WebKit báo những lỗi GL mà Chrome bỏ qua. Cách làm ở skill `game-engine`, mục Sửa engine.

### Shader
Dịch một shader mất tới 80 ms, cả cảnh từng làm trang đứng gần 6 giây. `Stream` dịch ngầm rồi vẽ mồi mỗi khung vài cái, theo hàng rào GPU để không bao giờ phải chờ.
- Đừng tự gọi `renderer.compile`, `compileAsync` hay vẽ mồi. Màn tải: bày cảnh xong, đặt camera và ánh sáng rồi `await pipe.settle({ all: true, progress })`. `all` chờ cả vật đang ẩn; không có `all` thì chỉ chờ thứ đang thấy, phần ẩn được mồi lúc rảnh.
- Đồ chưa có trong cảnh lúc nạp (món cầm trên tay, nơi sắp tới, dạng ma) thì đưa cho `pipe.guest(...)`.
- Cảnh phụ vẽ bằng cùng renderer (HUD 3D, chân dung) tạo `Stream` riêng rồi vẽ bằng `stream.draw(rt)`, đừng gọi `renderer.render`: chung nhịp với cảnh chính.
- Số đèn, `scene.environment`, `scene.fog`, số mẫu khử răng cưa đổi là mọi shader ra bản khác. Giữa trận mà đổi thì hình đứng tới khi đủ shader, nhiều nhất 3 giây.
- `pipe.pending` là số vật đáng lẽ thấy mà còn chờ, thêm một khi mức vừa đổi chưa thay vào xong (bộ cũ vẽ tiếp tới lúc đó). Công cụ chụp, quay tìm pipeline qua `canvas.pipe` để chờ `settle`.

### Hình
- Bộ đệm giữ màu tuyến tính HDR. `ShaderMaterial` tự viết ghi thẳng màu tuyến tính, đừng nén sáng hay đổi sang sRGB.
- Trời vẽ sau cùng (`renderOrder` lớn), nằm ở mặt cắt xa (`gl_Position = (...).xyww`), để chỉ tô chỗ còn trống.
- Quầng sáng lấy mọi `PointLight` trong cảnh. Đèn không có thân đèn thì `light.userData.halo = 0`, số khác là hệ số. Đèn game tự tính trong shader thì khai ở `air.extra`.
- `gloss()` và `vivid()` bọc ngoài `onBeforeCompile`: gọi sau khi đã vá xong. Mặt nước tự viết thì chỉ gọi `mirror()` ở chỗ tia có thể trúng vật, như `uSolid` ở `apps/hub/scene/sea.ts`: mỗi tia tới vài chục lượt đọc độ sâu. Tia nhảy qua khoảng trống nhờ tháp độ sâu (`MIN_Z`, `HIZ` bậc trong `tPastZ`). `mirror()` coi mọi thứ ngang hoặc thấp hơn gốc tia là chính mặt gương nên bỏ qua: chỉ dùng cho mặt nằm ngang.
- **Gộp khung** (`taa: true` ở preset, `temporal.ts`): ống kính nhích dưới một điểm ảnh mỗi khung rồi trộn với các khung trước. Hết răng cưa và lấm tấm, nét hơn cỡ bộ đệm vẽ, nên để `msaa: 0` và hạ `dpr` được. Cả bốn game dùng ở `high`, `ultra`. Thêm vật mới thì xem bốn chỗ hay hỏng:
  - Vật trong suốt bám theo nhân vật (vòng dưới chân) bị coi là nằm trên sàn nên kéo vệt: khai `mesh.userData.drift`: `FOLLOW` cho lưới thường, `tagDrift(ảnh)` cho bảng tên dạng `Sprite` (`motion.ts`), hoặc tự viết như `fx-decals.ts` của Hầm Ngục. Vật đặc, vật có xương, lô gộp thì core tự đo (`motion.ts`).
  - Vật mảnh một hai điểm ảnh mà bay nhanh (mưa, tia lửa) bị coi là nhiễu rồi biến mất, không báo lỗi gì: đặt `mesh.userData.quick = 'true'`, hoặc một điều kiện trên varying. Hạt `SPARK` của `particles.ts` đã khai sẵn. Nửa bề rộng vạch phải cỡ một điểm ảnh, không thì đứt đoạn.
  - Hoa văn cắt bằng `step()` thì gãy khi chuyển động: dùng `smoothstep` rộng một `fwidth`; nét mảnh hơn hai điểm ảnh thì vẽ rộng ra và nhạt đi.
  - Hoa văn chấm để nhìn xuyên phải đổi ô mỗi khung: cộng `SIFT.value` (`temporal.ts`) vào toạ độ điểm ảnh trước khi tra ma trận, không thì chấm đứng yên và không trộn được.
- **Nhoè chuyển động** (`shutter`, giây; cần `taa`): vật tự đi nhoè trọn, camera dời chỉ nhoè 40%. Người chơi chọn giảm chuyển động thì đặt `pipe.calm = true`.
- **Bóng thật của đuốc** (`ao.maps`, cần `maps` ở preset): tối đa ba ngọn sáng nhất gần chỗ đang nhìn, tự đổi ngọn khi người chơi đi. Mỗi khung chỉ vẽ lại một bản đồ, xoay vòng. Đèn gắn tường phải có `light.userData.shade = [x, z]` để mắt nhìn của bản đồ dời ra khỏi mũ tường.
- **Bóng chạm** (`ao.contact`): vài bước dò ngắn trên màn hình về phía nắng, trăng, chỉ thêm ở chỗ bản đồ bóng còn để sáng. Bóng khuất, ánh dội, bóng đèn gộp qua các khung khi có `taa` (`AO_KEEP`); lúc đó mỗi khung chỉ tính nửa số điểm theo ô bàn cờ (`CHECKER`).
- **Bóng nắng hai tầng** (`farSun: { light, ext, every }`, cần `far` ở preset): game tự đặt bản đồ gần hẹp và bám người chơi, khoá theo ô bằng `snapTo`. Tầng xa chỉ vẽ lại vài khung một lần.
- **Mắt quen sáng tối** (`eye`, cần `eye: true` ở preset): `key` là độ sáng trung bình được coi là vừa mắt. Đo ở cảnh ban ngày của game trước, giữ biên hẹp, không thì đêm sáng như ngày.
- **Mặt đất uốn cong lúc vẽ** thì khai `bend`, không thì bóng đèn, vệt nắng, gộp khung tính lệch chỗ ở xa (Đường Về).
- **Khói ăn đèn** (`LIT` ở `particles.ts`): hạt `SMOKE` trộn thường nhận tám đèn đáng kể nhất, ở mọi mức; hạt cộng sáng thì không. Shader cần độ sâu khung trước mà không cần ảnh soi thì hỏi `PAST.uDeepOn`, đừng hỏi `uPastOn`.
- `soften()` ở `geometry.ts`: mép vát trông như bo tròn mà không thêm tam giác. Làm lúc món được dùng lần đầu, làm cả kho một lượt thì đứng trang.
- Lớp nào chỉ hiện ở một vùng (gần bờ, ban đêm, ở xa) thì đặt trong `if` của đúng vùng đó. Đạo hàm (`fwidth`, `dFdx`) phải lấy ngoài mọi nhánh.
- Tam giác nhỏ hơn vài điểm ảnh làm mỗi điểm bị tô nhiều lần khi khử răng cưa 4 mẫu: lưới đất, nước phải thưa dần theo khoảng cách.

## WebGPU
`await openPipeline({ ...như createPipeline, gpu: { grade }, chosen })`: vẽ bằng `WebGPURenderer` khi máy có và cảnh hợp, không thì trả đúng `createPipeline`. Phân biệt bằng `pipe.backend`.
- **Bốn game và sảnh mặc định chạy WebGL2.** Hầm Ngục mở được bằng WebGPU với `?gpu`, máy không chạy được thì tự về WebGL2.
- Vật liệu GLSL (`ShaderMaterial`, `onBeforeCompile`, `gloss`, `vivid`) chạy qua bộ dịch `webgpu-glsl.ts` khi trang khai `gpu: { glsl: true }`; không khai thì `unfit()` chọn WebGL2. Viết shader như cũ, đừng viết bản TSL thứ hai. Gặp cú pháp chưa hỗ trợ thì bộ dịch báo lỗi kèm tên ra console và gọi `gpu.broken`, Hầm Ngục nhớ lại rồi tải lại bằng WebGL2: thêm cú pháp đó vào bộ dịch kèm test. Mở trang mà soi, test không biết WGSL có hợp lệ hay không.
- Vật liệu chuẩn đã vá: phần trước và sau ánh sáng là GLSL của game, đèn và bóng là của three. Vá vào giữa vòng lặp đèn (`lights_fragment_begin`) thì bị bỏ: nhân vào đèn bằng `light.colorNode`, như `moonOnGpu` của Hầm Ngục.
- Ảnh do GPU vẽ ra có hàng đầu nằm trên: đưa qua `drawn()` để bộ dịch lật. `THREE.Points` chỉ rộng một điểm ảnh nên `plotPoints` thay bằng ô vuông.
- Chưa có: ánh dội, bóng chạm, bóng thật của đuốc, nhoè chuyển động, mắt quen sáng tối, bóng nắng hai tầng. Khai thì bị bỏ qua. `BatchedMesh` tốn một lệnh vẽ mỗi món.
- Hạt: `pipe.particles(n)`, cùng `Spec` và cùng công thức với `Particles`; sửa đường bay bên này thì sửa bên kia. Cỏ: `pipe.grass(o)`, cùng `GrassOptions` với `buildGrass`, GPU tự tính gió và bỏ khóm ngoài khung.
- Phải quyết định trước khi đụng canvas. WebGPU hỏng giữa lúc dựng thì canvas bị thay bằng bản sao: lấy lại ở `pipe.renderer.domElement`.
- Thử ở `/packages/core/dev-gpu.html?want=auto|webgpu|webgl2` (`&glsl`, `&dich`, `&break`); `await dev.check()` so đường bay tính bằng GPU với CPU, `await dev.lawn()` so số khóm cỏ còn lại.

## Khoảnh khắc
Cú nổ, cú đánh, trùm gục. Game khai bảng `MOMENTS` ở `client/src/feel.ts` (Câu Cá: `src/feel.ts`), rồi gọi `fire` ngay chỗ đang phát tiếng và tung hạt của sự kiện đó. Muốn chỉnh một cú thì sửa một dòng trong bảng.
```ts
const juice = createJuice({ pipe, camera, moments: MOMENTS, ear: () => me, amount: () => prefs.shake, calm: () => prefs.calm, duck: (to, sec) => audio.duck(to, sec) });
juice.fire('boom', { at: e, r: e.r });              // nổ: đẩy ra xa tâm nổ, yếu dần theo khoảng cách tới `ear`
juice.fire('hurt', { dir: awayFrom(foe), k: 0.6 }); // `dir`: hướng lực đi, dài 1 (súng của mình: `RECOIL`); `k`: độ mạnh
```
Thang chung cho mọi game. Rung, giật, bật tính bằng phần của chiều cao màn hình nên camera gần hay xa vẫn cùng cảm giác:

| Cỡ | Ví dụ | `shake` | `kick` | `punch` | `flash.power` | `duck` |
|---|---|---|---|---|---|---|
| Nhẹ, lặp liên tục | súng của mình, đòn nặng trúng quái | 0 đến 0,003 | 0,002 đến 0,006 | | 8 đến 20 | |
| Vừa | mình bị đánh, đứt dây | 0,006 đến 0,008 | 0,008 đến 0,012 | | 20 đến 35 | |
| Mạnh | nổ gần, trùm giậm | 0,012 đến 0,016 | 0,008 đến 0,012 | 0,015 đến 0,02 | 50 đến 70 | còn 0,45, giữ 0,35 giây |
| Một lần trong trận | trùm gục, cá huyền thoại | 0,02 đến 0,024 | | 0,03 đến 0,04 | 80 đến 100 | còn 0,2, giữ 1,2 giây |

- Đừng tự dời, xoay camera để rung: tia ngắm và nhãn tên lấy từ camera sẽ lệch theo. Phim có máy quay riêng thì được.
- Đừng thêm `PointLight` để chớp: mọi điểm ảnh trả tiền cho nó ở mọi khung, kể cả khi tắt. Chớp lẻ không thuộc khoảnh khắc nào thì gọi thẳng `pipe.flare.burst`.
- Cảnh ban ngày lấy nửa mức chớp trong bảng, `sec` khoảng 0,25: nền sáng bắt chớp mạnh, quá tay thì quái đổi màu và vùng báo nhạt đi. Màu chớp nhạt hơn màu hạt, không thì sàn thành một mảng sơn.
- Nhiều nhất 3 chớp và 1 sóng cùng lúc, cú mạnh hơn chiếm chỗ. Chớp từ 40 trở lên mà quá ba lần một giây thì engine tự dịu đi (WCAG 2.3.1), hạt và lưới tự sáng thì game vẫn phải tự lo.
- Rung mạnh thì ngắn. Trên hình tương phản cao (vùng báo kẻ sọc, tia sáng xoay) rung lâu làm mép sáng tối đảo liên tục, đo ra thành nháy: quá 0,5 giây thì quay phim xem lại số nháy.
- `amount` là thanh rung của người chơi, `calm` là giảm chuyển động (cài đặt của game hoặc `prefers-reduced-motion`). Tắt hết rồi vẫn phải hiểu chuyện gì vừa xảy ra.
- Khoảnh khắc lộ thứ luật đang giấu (người tàng hình, kẻ giả dạng) thì không được bắn.
- Khựng đòn, làm chậm hình là việc của game: chỉ dừng hoạt hình, không dừng mô phỏng khi chơi mạng.

## Cảm ứng
- `mode.ts`: `isTouch()`, `onInputMode(fn)`, CSS dùng `html[data-input=touch]`. Đổi theo thao tác gần nhất nên phải nghe đổi, đừng đọc một lần lúc mở trang.
- `touch.ts`: tạo một lớp cho mỗi game, đặt vùng kéo trước để nút nằm trên. Vị trí và hình của từng món do CSS của game đặt.
  ```ts
  const pad = createTouchLayer(document.querySelector('#ui')!);
  const look = pad.drag('g-look', { onTap: (x, y) => pick(x, y) }), walk = pad.stick('g-walk'), fire = pad.button('g-fire', { label: 'Bắn', drag: true }, icon);
  pad.enable(playing);                            // tắt là ẩn và nhả hết
  const d = look.take();                          // mỗi khung: dx, dy (px), twist (radian), pinch (tỉ lệ)
  move(walk.v.x, walk.v.y);                       // -1..1, y dương = lên
  if (fire.takePress()) shoot(); else if (fire.held) hold(fire.pull);
  ```
  `take()`, `v`, `pull` dùng lại một object. Nút hỏi `takePress()` chứ đừng so `held` giữa hai khung: chạm nhanh có thể nhấn và nhả trong cùng một khung.
- `interrupt.ts`: thứ gì đang giữ (phím, chuột, trạng thái riêng của game) phải nhả trong `onInterrupt`. Lớp cảm ứng tự làm.
- `phone.ts`: `setupPhone({ onCover })` gọi một lần cho trang game chơi ngang; `playing(on)` giữ sáng màn hình. Trang cuộn được như sảnh chỉ dùng `mode.ts`, và không nạp `ui/base.css`.
- `ui/touch.css`: khung UI đặt `inset: var(--safe)` để chừa tai thỏ, nền con phủ kín màn hình đặt `inset: var(--bleed)`. Toạ độ tính theo cửa sổ thì trừ `--safe-l`, `--safe-t`.
- Thử tiếng bằng Playwright: `evaluate()` và `waitForFunction()` tính là thao tác người dùng nên tự mở khoá tiếng. Để trang tự báo qua `console`.

## Mạng
- `clock.now` là giờ mô phỏng tính bằng giây, bỏ bớt tick khi máy đơ. Đừng thay bằng `Date.now()`.
- Client dùng `net.time` cho hồi chiêu, `net.view` để vẽ người khác. Lệnh cần bù trễ gửi `net.view - remotes.delay`, đúng mốc của `Remotes.at`. `Remotes` có `max` thì độ lùi tự co giãn theo độ muộn của snapshot (truyền `net.view` cho `push`, gọi `tick` mỗi khung); không có `max` thì `delay` luôn bằng `interp`.
- Client và server phải chạy cùng một hàm `step`, đặt ở `shared/` của game.
- Snapshot của game đặt `t: 's'` kèm `now`, để đồng hồ bám theo.
- Mất Wi-Fi không sinh sự kiện `close`. `Net` ping mỗi giây và coi là đứt sau khoảng 6 giây im lặng; server cắt sau 8 giây. Giữ cả hai phía.
- Nối lại bằng `token` của tab. F5 làm số thứ tự input về 0, nên `Player.resumed()` phải đặt lại hàng đợi. Mã đóng 4001 nghĩa là tab khác đã nhận chỗ, không giành lại.
- Phòng, phiên và đồng hồ tách theo game: mã phòng và token của game này không dùng được ở game kia (`tests/host.test.ts`).

## Tay cầm điện thoại
`pad/screen.ts`: `const h = openPads()`; vẽ QR từ `h.url` (null khi chưa có mã), nghe `h.onChange` và `h.onMsg`, mỗi khung đọc `pad.view` (`x, y, ax, ay, held(i), takePress(i)`), rung bằng `pad.send({ t: 'buzz', kind })`. Trang điện thoại là `apps/pad`.
- Mọi gói mang trạng thái đầy đủ; số cú nhấn là bộ đếm cộng dồn, dùng chung cho đường thẳng và dự phòng. Đừng gửi nút thành tin sự kiện.
- `takePress` phải được gọi mỗi khung cho mọi nút đang dùng, không thì cú bấm cũ dồn lại. `ax, ay` giữ nguyên sau khi nhả.
- Đường dự phòng đi qua server: mỗi tin gửi lên (cả echo, rung của màn hình) tính vào hạn mức Cloudflare.

Khai báo tay cầm (`pad/ui.ts`): gọi `pad.show(ui)` mỗi khung cũng được, chỉ gửi khi đổi. `ui` là `play` (theme, who, stick `all`/`side`, buttons theo chỗ `main a b c d act`, menu, `grid` là lưới ô riêng của người đó, `turn` để cùng hướng với màn hình lớn), `choose` (1..6 thẻ, nhận `{t:'pick', id}` ở `onMsg`) hoặc `note`. Ảnh là ô trong tấm lưới cùng site. Nút giữ nguyên `(i, slot, aim)` thì không bị nhả khi mô tả đổi; `act` chỉ khai khi có việc để làm. Trang `/pad/` không biết game nào, đừng thêm nhánh theo game ở đó. Cần một mẩu hồ sơ trên máy người cầm thì gửi `{ t: 'card?', game }`: trang gọi `padCard()` ở `hub/progress.ts` của game đó và trả `{ t: 'card', card }`. Màn hình nào cũng hỏi được nên `padCard` chỉ trả thứ người khác được thấy.
