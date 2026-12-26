# @hub/core

Chỉ chứa thứ ít nhất hai game cần, hoặc hạ tầng nhiều người chơi. Luật chơi, map, số cân bằng, bảng màu ở lại game. Hai game khác nhau thì nhận tham số, đừng rẽ nhánh theo tên game.

| File | Việc |
|---|---|
| `math.ts` | `clamp, damp, wrap, smooth, rng`. Thuần, dùng được ở server |
| `render/pipeline.ts` | Renderer, hậu kỳ, mức chất lượng, độ phân giải động |
| `render/geometry.ts` | Dựng hình low poly tô màu đỉnh, pháp tuyến mượt theo góc |
| `render/round.ts` | Làm tròn dáng viền hình low poly (chia cạnh cong theo ngân sách tam giác) cho vật nhìn gần |
| `render/env.ts` | Ánh sáng môi trường từ màu trời (`createEnvMap`), bù độ tươi (`vivid`) |
| `assets/gltf.ts` | Nạp GLB: meshopt, thử lại, nhớ theo URL |
| `audio/` | Nhạc cụ tổng hợp, chặn đỉnh |
| `ui/` | Tạo phần tử DOM, font, nền trang |
| `net/` | Giao thức chung, `Net` (nối lại, đồng hồ), `Predictor`, `Remotes` |
| `cloud.ts` | Đồng bộ save trong localStorage với cloud, hỏi giữ bên nào khi hai máy cùng đổi |
| `server/` | `lane` (phòng, phiên, vòng lặp), `Room`, `Player`, kiểm tra gói tin; `startHost` và file tĩnh cho Node |

`server/host.ts` và `server/static.ts` chỉ chạy ở Node, phần còn lại của `server/` chạy cả trên Cloudflare Workers. `net/client.ts` và `cloud.ts` chỉ chạy ở trình duyệt.

## Đồ hoạ
- Không dựng lại composer mỗi lần đổi map: `dispose()` của các pass không trả hết render target. Từng rò từ 155 lên 1.649 texture sau 24 trận.
- Geometry và texture trong cache của `loadGltf` dùng chung, đừng `dispose()` theo từng nhân vật.
- Đổi độ phân giải động chỉ được đổi cỡ bộ đệm vẽ, không ghi `canvas.width` hay gọi `renderer.setSize`, `setPixelRatio`: chúng bắt luồng chính chờ GPU, từng đứng hình tới 0,86 giây. Shader cần cỡ điểm ảnh thì lấy `pipe.pixelRatio` hoặc cỡ của render target, đừng lấy của renderer.
- Sửa `pipeline.ts` thì so ảnh cả hai game trước và sau, ở mọi mức chất lượng.

## Mạng
- `clock.now` là giờ mô phỏng tính bằng giây, bỏ bớt tick khi máy đơ. Đừng thay bằng `Date.now()`.
- Client dùng `net.time` cho hồi chiêu, `net.view` để vẽ người khác. Lệnh cần bù trễ gửi `net.view - INTERP`, đúng mốc của `Remotes.at`.
- Client và server phải chạy cùng một hàm `step`, đặt ở `shared/` của game.
- Snapshot của game đặt `t: 's'` kèm `now`, để đồng hồ bám theo.
- Mất Wi-Fi không sinh sự kiện `close`. `Net` ping mỗi giây và coi là đứt sau khoảng 6 giây im lặng; server cắt sau 8 giây. Giữ cả hai phía.
- Nối lại bằng `token` của tab. F5 làm số thứ tự input về 0, nên `Player.resumed()` phải đặt lại hàng đợi. Mã đóng 4001 nghĩa là tab khác đã nhận chỗ, không giành lại.
- Phòng, phiên và đồng hồ tách theo game: mã phòng và token của game này không dùng được ở game kia (`tests/host.test.ts`).
