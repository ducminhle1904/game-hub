# Hầm Ngục

Co-op 1 đến 4 người đi từng tầng hầm: đánh quái, giải đố, đánh boss. Góc nhìn chéo từ trên, chuột ngắm. Server quyết định mọi thứ. Chơi một mình chạy cùng code server ngay trong trình duyệt. Lệnh và quy ước chung ở `CLAUDE.md` gốc, mạng và hậu kỳ ở `packages/core`.

## Cấu trúc
| Thư mục | Việc |
|---|---|
| `shared/types.ts` | Giao thức và dữ liệu tầng. `shared/config.ts`: mọi số cân bằng |
| `shared/world.ts`, `shapes.ts`, `beam.ts`, `pace.ts` | Va chạm và bước đi, vùng đánh, tia sáng, hệ số tốc độ: client và server gọi cùng hàm |
| `shared/floors/` | Dựng tầng tất định từ `(n, seed, size)` |
| `server/` | 60 Hz, snapshot 20 Hz. `sim.ts` là hợp đồng bên trong. Không dùng API của Node |
| `server/tricks/`, `shared/tricks.ts` | Kẻ Dắt Hồn và các trò tách người, `director.ts` bốc trò cho từng phòng; số liệu ở `tricks.ts` |
| `client/src/contracts.ts` | Hợp đồng giữa cảnh, nhân vật, hiệu ứng, giao diện, âm thanh và `main.ts` |

## Quy tắc
- **Một hàm cho hai phía.** Luật mà client có vẽ hay đoán trước (vùng đánh, tốc độ, tia sáng) nằm ở `shared/`.
- **Chiêu đi trong `Input`** (nút và điểm ngắm), không thêm tin riêng: hạn mức Cloudflare tính theo tin gửi lên.
- **Đòn của quái phải báo trước ít nhất 0,5 giây** bằng `tele`, có hình và có tiếng.
- **Không ai kẹt:** đường chính không cần class nào, mọi câu đố giải được với 1 người, luôn có đường lui khi có người rớt mạng.
- **Cõi (`realm`):** 0 là cõi chung. `sim.alive()`, `sim.all()` chỉ trả người ở cõi chung; `party()`, `up()` trả mọi cõi. Sự kiện riêng gửi bằng `evTo`, `evRealm`. Trò nào cũng phải tự dọn khi cả nhóm gục (`wiped`), có người rời (`left`), sang tầng.
- **Kẻ giả dạng không được lộ qua đường phụ:** đồng đội không nhận thẻ, nhãn, sự kiện hay cú khựng hình nào trước `unmask`.
- Món bấm E để bật tắt (khăn, gương đổi cõi) phải có thời gian chờ, không thì mạng trễ làm nó nhấp nháy.
- Hộp va chạm của gương, nguồn sáng, pha lê phải là `low`, không thì chặn chính tia sáng.
- `yaw`: hướng mặt = (sin yaw, cos yaw). Trong `FloorData` góc tính bằng độ.
- Hiệu ứng, đèn: số đèn trong cảnh cố định (đổi số đèn là biên dịch lại shader, gây khựng). `update()` không cấp phát mỗi khung. Vật liệu mới phải có mặt trong cảnh lúc nạp tầng, quái mới phải nằm trong `kinds` của `showFloor`, để shader biên dịch trước trận.
- Tầng mới dựng xong rồi tầng cũ mới bị bỏ: `dispose()` không được đụng uniform dùng chung (`U` trong `cutaway.ts`) nếu nó đã trỏ sang tầng mới.
- Trạng thái di chuyển gửi về client phải giữ 5 chữ số thập phân, làm tròn thô là nhân vật bị kéo giật. Cú đẩy do chiêu của chính mình (Húc khiên) phải chạy ở cả hai phía.

## Thử
- `npx tsx tools/balance.ts --runs 40 --size 1..4 --level 1`: bot chơi cả lượt, in tỉ lệ thắng, thời gian, đóng góp từng class. Đổi số trong `config.ts` thì chạy lại.
- `/dungeon/?thu=<blind|coffin|mimic|illusion|senses|veil|realms|whisper>` rồi chơi một mình: ép một trò. Quan tài và kẻ giả dạng cần từ 2 người.
- `/dungeon/dev-stage.html`, `dev-actors.html`, `dev-ui.html`: xem riêng cảnh, nhân vật và hiệu ứng, giao diện. `window.__game` trong trang chơi mở mọi phần cho máy thử.
- `pnpm --filter @hub/assets dungeon` dựng lại model, phải trùng từng byte.

## Ngân sách
60 FPS ở 1600x900 mức `high` với 4 người và 24 quái. Dưới 160 draw call, dưới 350 nghìn tam giác tính cả bóng. Quái dưới 2.500 tam giác, anh hùng dưới 7.000.
