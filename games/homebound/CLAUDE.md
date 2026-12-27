# Đường Về

Sinh tồn co-op 1 đến 4 người trên hành tinh lạ, camera sau vai, có bắn quái. Server quyết định mọi thứ; chơi một mình chạy cùng code server trong trình duyệt. Lệnh và quy ước chung ở `CLAUDE.md` gốc.

Mới có **đợt 0**: một góc trại ở hành tinh Rêu. Vòng chơi: đi lối mòn 77 m tới khoang rơi, đưa lõi lò về cắm vào ổ, trại lên đèn. Chỉ bàn phím và chuột. Chưa có `game.json` nên sảnh không hiện, chưa thêm vào `apps/cloud/src/games.ts` nên chỉ chạy trên máy.

## Cấu trúc
| Chỗ | Việc |
|---|---|
| `shared/types.ts`, `config.ts`, `map.ts` | Giao thức, số cân bằng, bản đồ tất định từ hạt giống (dạng hàm `height(x, z)`) |
| `shared/world.ts` | `step()` một tick đi và va chạm, `rayGround()`: client và server gọi cùng hàm |
| `server/` | 60 Hz, snapshot 20 Hz. Vào phòng là chơi, không có sảnh chờ |
| `client/src/contracts.ts` | Hợp đồng giữa cảnh, nhân vật, hiệu ứng, giao diện, âm thanh và `main.ts` |
| `client/src/play.ts` | Phần thuần của client: ngắm, dự đoán phím E, câu việc tiếp theo |
| `packages/assets/tools/homebound/` | Dựng model: `pnpm --filter @hub/assets homebound` |

## Quy tắc
- **Chân trời cong chỉ có lúc vẽ.** Luật chơi phẳng. Vật liệu trong cảnh phải qua `bend()`, nhãn trên màn hình qua `bendPoint()`, tia ngắm đi theo `flatAt()`.
- **Đạn đi từ nòng tới điểm tâm màn hình đang chỉ**, không theo hướng camera, nên trúng đúng chỗ ngắm.
- **Khiêng đôi:** lõi ở giữa hai người. Server chỉ ghì khi ngoài `CORE.near..far`, nên đi cùng nhịp thì không có sai số dự đoán. Client vẽ lõi theo hai người đang vẽ, không lấy từ snapshot.
- Đòn của quái báo trước ít nhất 0,5 giây, có hình và có tiếng.
- Tin gửi lên gộp 6 tick, đổi nút thì gửi ngay: hạn mức Cloudflare tính theo tin.
- Số đèn cố định, nhân vật và quái nạp sẵn rồi ẩn hiện, không tạo mesh giữa trận.
- HUD dùng vật thật 3D (ba lô, la bàn, dây cáp) vẽ trong `ui/scene3d.ts`; chữ chỉ cho tên, câu việc tiếp theo và lời nhắc.
- Sửa `shared/` hay `server/` thì server cổng dev phải chạy lại nếu không mở bằng `pnpm dev`.

## Thử
- `npx tsx tools/sim.ts`: bot chơi trọn vòng ở nhóm 1 đến 4 người. Đổi số trong `config.ts` hay `map.ts` thì chạy lại.
- `node tools/duo.mjs <thư mục ảnh> <cổng dev>`: hai Chrome, người thứ hai trễ 60 ms mỗi chiều; in sai số dự đoán và tin gửi.
- `dev-stage.html`, `dev-actors.html`, `dev-ui.html` dưới `/homebound/`: xem riêng cảnh, nhân vật, giao diện. `window.__game` mở mọi phần cho máy thử.

Ngân sách: 60 FPS ở 1600x900 mức `high`, dưới 160 draw call, dưới 350 nghìn tam giác tính cả bóng.
