# Đường Về

Sinh tồn co-op 1 đến 4 người, camera sau vai, có bắn quái. Server quyết định mọi thứ; chơi một mình chạy cùng code server trong trình duyệt (có robot Mít). Lệnh và quy ước chung ở `CLAUDE.md` gốc.

**Đợt 1, vòng chơi:** tàu cháy (ôm thùng, dập lửa, vá) → phim rơi → hành tinh Rêu: đào và hái, dựng công trình, đưa lõi lò và ba phần nặng về, chống bão và đợt tấn công, ngủ qua ngày → hâm máy Tàu Nhảy, hạ Mẹ Gai, bay lên. Chỉ bàn phím và chuột.

## Cấu trúc
| Chỗ | Việc |
|---|---|
| `shared/types.ts`, `config.ts`, `data.ts`, `state.ts` | Giao thức, số cân bằng, bảng đồ vật và công trình, `CampState` |
| `shared/map.ts`, `ship.ts` | Hai nơi: Rêu và tàu, tất định từ hạt giống |
| `shared/world.ts`, `use.ts` | `step()`, `rayGround()`, `useTarget()`: client và server gọi cùng hàm |
| `server/` | 60 Hz, snapshot 20 Hz. `prologue.ts`, `camp.ts`, `parts.ts`, `loads.ts`, `foes.ts`, `robot.ts` |
| `client/src/contracts.ts` | Hợp đồng giữa cảnh, nhân vật, hiệu ứng, giao diện, âm thanh |
| `client/src/main.ts`, `views.ts`, `events.ts`, `play.ts`, `local.ts` | Nối mạng và khung hình; cảnh; phản hồi sự kiện; phần thuần; phòng một mình |
| `client/src/render/` | `stage`, `camp`, `props` (Rêu), `shipstage`, `space`, `cine` (tàu, phim), `actors`, `fx` |
| `packages/assets/tools/homebound/` | Dựng model: `pnpm --filter @hub/assets homebound`. `cockpit/`: năm món nhìn gần trong buồng lái, ra `cockpit.glb`; dựng riêng bằng `node tools/homebound/heroes.mjs cockpit`. Đồ trại và ba mạch đào ở `camp/*.py` |

## Quy tắc
- **Chân trời cong chỉ có lúc vẽ.** Vật liệu trong cảnh qua `bend()`, nhãn qua `bendPoint()`, tia ngắm qua `flatAt()`. Đạn đi từ nòng tới điểm tâm màn hình chỉ.
- **Hai nơi:** tin `map` tới lúc nào cũng dựng đúng nơi và xoá dự đoán, nội suy cũ. Rêu dựng nền khi đang ở tàu.
- **`w` và `s`:** `s` là snapshot 20 Hz (người, quái, món nặng); `w` là `CampState`, chỉ gửi khi đổi.
- **Bản lưu ở máy người chơi** (`homebound.saves`, tối đa 3). Server gửi `save` cho mọi người; phòng mới dựng lại từ `Setup`.
- **Phím E dự đoán ở client:** giữ E là vào `busy` ngay theo `useTarget`, không đợi snapshot.
- **Khiêng đôi:** món ở giữa hai người; client vẽ theo hai người đang vẽ. Server chỉ ghì khi ngoài `CORE.near..far`.
- Đòn quái báo trước ít nhất 0,5 giây; tiếng giậm, bụi, rung phát lúc chạm đất.
- Tin gửi lên gộp 6 tick, đổi nút thì gửi ngay.
- **Không thiếu shader giữa trận:** số đèn cố định; màn tải chờ `gfx.settle({ all: true })`, nơi sắp tới (tàu, Rêu, phim) đưa trước cho `gfx.guest` trong `views.ts`. HUD 3D vẽ bằng `Stream` riêng của `scene3d.ts`. `ShipStage.build` không tự dọn, gọi `dispose()` trước.
- **Đèn không có thân đèn thì `userData.halo = 0`**, không thì quầng phủ kín hình như sương. `ShipStage` đặt lại theo từng lần gán đèn.
- **Mức `high` (`FINE`):** thêm cỏ dày quanh máy, khóm hoa nấm (`buildGrass`), sàn tàu soi bóng. `low`, `medium` giữ cỏ thưa.
- Đất bị uốn cong lúc vẽ nên không dùng `Air.mist`.
- HUD là vật thật 3D (`ui/scene3d.ts`); chữ chỉ cho tên, việc tiếp theo, lời nhắc.
- Sửa `shared/` hay `server/` thì server phải chạy lại nếu không mở bằng `pnpm dev`.

## Thử
- `pnpm exec tsx tools/sim.ts`: bot (`tools/bots.ts`) chơi trọn hành trình ở nhóm 1 đến 4 người. Đổi số trong `config.ts`, `data.ts`, `map.ts` thì chạy lại. Thêm `--human` là bot giống người thường (phản xạ chậm, né hụt, chưa biết quái ở đâu): đo độ dài và độ khó bằng bảng này, bot thạo chỉ để biết không ai bị kẹt.
- `pnpm exec tsx tools/duo.mjs <thư mục ảnh> <cổng vite> <cổng server>`: hai Chrome, máy sau trễ 60 ms mỗi chiều; cần vite chạy sẵn (lệnh ở đầu file).
- `dev-{stage,camp,ship,actors,ui}.html` dưới `/homebound/` xem riêng từng phần. `window.__game` mở mọi phần cho máy thử.

Ngân sách: 60 FPS ở 1600x900 mức `high`, dưới 200 draw call, dưới 450 nghìn tam giác tính cả bóng, không khung nào quá 33 ms sau màn tải. Model: mỗi GLB dưới 1,2 MB, cả thư mục `packages/assets/public/models/homebound/` dưới 6 MB.
