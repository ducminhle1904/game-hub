# @hub/core

Chỉ chứa thứ ít nhất hai game cần, hoặc hạ tầng nhiều người chơi. Luật chơi, map, số cân bằng, bảng màu ở lại game. Hai game khác nhau thì nhận tham số, đừng rẽ nhánh theo tên game.

| File | Việc |
|---|---|
| `math.ts` | `clamp, damp, wrap, smooth, rng`. Thuần, dùng được ở server |
| `render/pipeline.ts` | Renderer, hậu kỳ, mức chất lượng, độ phân giải động |
| `render/governor.ts` | Thuần: từ nhịp khung hình quyết định độ phân giải động và đề nghị mức (`suggest`) cho chế độ Tự động |
| `render/loss.ts` | Thuần: mất WebGL context thì chờ bao lâu, hạ mức nào, khi nào báo |
| `render/geometry.ts` | Dựng hình low poly tô màu đỉnh, pháp tuyến mượt theo góc |
| `render/round.ts` | Làm tròn dáng viền hình low poly (chia cạnh cong theo ngân sách tam giác) cho vật nhìn gần |
| `render/env.ts` | Ánh sáng môi trường từ màu trời (`createEnvMap`), bù độ tươi (`vivid`) |
| `assets/gltf.ts` | Nạp GLB: meshopt, thử lại, nhớ theo URL |
| `assets/glb.ts` | Thuần: đọc luồng tải GLB, tiến độ theo cỡ thật ghi ở đầu file, đúng cả khi máy chủ nén |
| `audio/` | Nhạc cụ tổng hợp, chặn đỉnh, `keepAudio` mở tiếng khi trình duyệt chặn tự phát |
| `ui/` | Tạo phần tử DOM, font, nền trang, CSS cảm ứng và vùng an toàn |
| `input/` | Chế độ chuột hay cảm ứng, điều khiển ảo, việc của trang game trên điện thoại |
| `net/` | Giao thức chung, `Net` (nối lại, đồng hồ), `Predictor`, `Remotes` |
| `pad/` | Điện thoại làm tay cầm: `screen.ts`, `phone.ts` nối WebRTC, dự phòng qua phòng `pad` (`server/pads.ts`) |
| `cloud.ts` | Đồng bộ save trong localStorage với cloud, hỏi giữ bên nào khi hai máy cùng đổi |
| `server/` | `lane` (phòng, phiên, vòng lặp), `Room`, `Player`, kiểm tra gói tin; `startHost` và file tĩnh cho Node |

`server/host.ts` và `server/static.ts` chỉ chạy ở Node, phần còn lại của `server/` chạy cả trên Cloudflare Workers. `net/client.ts` và `cloud.ts` chỉ chạy ở trình duyệt.

## Đồ hoạ
- Không dựng lại composer mỗi lần đổi map: `dispose()` của các pass không trả hết render target. Từng rò từ 155 lên 1.649 texture sau 24 trận.
- Geometry và texture trong cache của `loadGltf` dùng chung, đừng `dispose()` theo từng nhân vật.
- Đổi độ phân giải động chỉ được đổi cỡ bộ đệm vẽ, không ghi `canvas.width` hay gọi `renderer.setSize`, `setPixelRatio`: chúng bắt luồng chính chờ GPU, từng đứng hình tới 0,86 giây. Shader cần cỡ điểm ảnh thì lấy `pipe.pixelRatio` hoặc cỡ của render target, đừng lấy của renderer.
- Khung hình chậm chưa chắc do GPU: iPhone tiết kiệm pin khoá 30 khung/giây. `Governor` thử vẽ ở độ phân giải thấp nhất khoảng 1,5 giây; không nhanh lên thì trả lại hình và lấy nhịp đó làm chuẩn. Sửa ngưỡng thì chạy `tests/governor.test.ts` (máy mô phỏng).
- Mất WebGL context: `createPipeline` tự lo cho mọi trang. Được trả lại thì dựng lại hậu kỳ, bóng đổ, `createEnvMap` ở mức thấp hơn một bậc; 4 giây không được trả, hoặc mất 3 lần trong một phút, thì hiện lời báo kèm nút tải lại. Trình duyệt không phát sự kiện thì core tự thấy qua `isContextLost()`. Còn context mà canvas trống thì `render/probe.ts` thấy qua alpha điểm giữa khung, nên khung hoàn chỉnh phải có alpha 1. Không tạo được context lúc mở trang cũng hiện lời báo rồi ném lỗi; trang có `failed` thì chỉ ném lỗi. Game chỉ khai thêm khi cần: `restored()` dựng lại render target tự vẽ (kể cả `skyProbe`) và ánh sáng theo mức, `save()` ghi tiến độ trước khi tải lại, `failed()` thay lời báo.
- Mức hạ sau sự cố là trần tạm trong sessionStorage (`<game>.gfx-loss`), không phải lựa chọn của người chơi: đọc mức đang chạy ở `pipe.level`, `pipe.preset`, đừng ghi ngược vào save. Đặt cỡ bóng ở `shadow` của preset để trần áp được. Người chơi chọn mức thì gọi `setQuality(q, true)` để nhả trần.
- `render/ios.ts` vá một shader của n8ao làm sập GPU iPhone (issue #35), và trên iOS thử context trước khi tạo renderer. Nâng n8ao mà `tests/ios.test.ts` đỏ thì sửa bản vá rồi thử trên iPhone thật: giả lập và WebKit máy Mac không sập.
- Tự bỏ cảnh thì gọi `pipe.dispose()` trước `forceContextLoss()`.
- Sửa `pipeline.ts` thì so ảnh cả ba game trước và sau, ở mọi mức chất lượng.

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

Khai báo tay cầm (`pad/ui.ts`): gọi `pad.show(ui)` mỗi khung cũng được, chỉ gửi khi đổi. `ui` là `play` (theme, who, stick `all`/`side`, buttons theo chỗ `main a b c d act`, menu, `grid` là lưới ô riêng của người đó, `turn` để cùng hướng với màn hình lớn), `choose` (1..6 thẻ, nhận `{t:'pick', id}` ở `onMsg`) hoặc `note`. Ảnh là ô trong tấm lưới cùng site. Nút giữ nguyên `(i, slot, aim)` thì không bị nhả khi mô tả đổi; `act` chỉ khai khi có việc để làm. Trang `/pad/` không biết game nào, đừng thêm nhánh theo game ở đó.
