# Prop Hunt

Game trốn tìm giả dạng đồ vật, chơi trong mạng LAN. Three.js + WebGL2, phong cách low poly, góc nhìn isometric. TypeScript ESM, server Node chạy bằng `tsx`.

## Lệnh
| Việc | Lệnh |
|---|---|
| Chơi (build rồi chạy, cổng 5191) | `npm run play` |
| Phát triển (Vite 5190 + server 5191 tự nạp lại) | `npm run dev` |
| Kiểm tra kiểu, test | `npm run typecheck`, `npx vitest run tests/<file>.test.ts` |
| Đo cân bằng bot | `npx tsx tools/balance.ts --rounds 960 --level 1` (khoảng 45 giây) |
| Tạo lại hộp trúng đạn | `npx tsx tools/build-hitboxes.mjs`, bắt buộc khi đổi model |

Cổng 5191 thường là bản người dùng đang chơi. Khi thử nghiệm thì đặt `PORT` khác. Trước khi khởi động lại 5191, xem còn phòng nào đang mở không.

## Cấu trúc
- `shared/`: luật dùng chung hai phía. `config.ts` (số cân bằng), `types.ts` (giao thức), `world.ts` (va chạm, di chuyển), `aim.ts` (đường đạn, tầm biến hình), `mapkit.ts` và `maps/`.
- `server/`: server quyết định mọi thứ, 60 Hz, gửi snapshot 30 Hz. `game.ts` (vòng đấu), `room.ts` (phòng, giữ chỗ), `combat.ts`, `abilities.ts`, `bots.ts`, `nav.ts`.
- `client/src/`: `main.ts` nối mọi phần, `predict.ts` (dự đoán di chuyển), `render/`, `ui/`, `audio/`.
- `client/public/models`, `client/public/sfx`, `shared/catalog.json`, `shared/hitboxes.json` là file máy sinh, không sửa tay.

## Quy tắc khi sửa
- **Client và server phải dùng chung một hàm.** Luật mà giao diện có báo trước (đạn bị chắn, đủ gần để biến hình) thì đặt ở `shared/`. Viết hai bản là sớm muộn cũng lệch.
- **Đồ giả không được khác đồ thật ở bất cứ điểm nào:** màu nhuộm (`tint`), cỡ, va chạm (`soft`), hộp đạn (`hitOf`), phản ứng khi trúng đạn. Mồi nhử cũng vậy. Mỗi chỗ khác là một cách dò miễn phí.
- **Món `prop` trong map để tỉ lệ 1**, vì người giả dạng luôn ở tỉ lệ 1.
- **Đường đạn (`aimShot`):** thử nâng nòng dần, rồi bay vòng ở độ cao 2,3 m qua đồ thấp. Chỉ bay vòng khi con trỏ nằm trên đồ hoặc người. Nếu trỏ sàn cũng bay vòng thì phát ngắm hụt sẽ vọt qua đầu mục tiêu. Vướng món khác giữa đường thì không phạt.
- **Rớt mạng:** giữ chỗ 90 giây giữa trận, 30 giây ở sảnh, nhận lại người cũ bằng `token` của tab. Chủ phòng vắng 10 giây mới đổi chủ. Mất Wi-Fi thật không sinh sự kiện `close`, nên cả hai phía đều phải tự phát hiện im lặng.
- **Đồ hoạ:** texture, material, geometry tạo riêng cho từng trận phải `dispose()` khi rời trận. Từng rò từ 155 lên 1.649 texture sau 24 trận.
- **Map:** điểm sinh và vật phẩm phải tới được khi mọi cổng cần gạt đang đóng (`tests/gates.test.ts`). Không đặt điểm sinh trên làn xe.

## Cân bằng bot
- Tham số ở `LEVEL` và `MAP_PACE` trong `server/bots.ts`. Thử nhanh không cần sửa mã: `LEVEL_SET='{"1":{"probe":8}}'`, `PACE_SET='{"city":0.8}'`.
- Đổi cách bắn, map hoặc bot thì phải đo lại. Mốc 25/12/2026, tỉ lệ đồ vật thắng: Dễ 70%, Vừa 52% (từng map 46–58%), Khó 37%.
- 120 vòng mỗi map vẫn lệch khoảng ±9 điểm do may rủi, 24 vòng thì lệch tới ±20. Đừng chỉnh theo mẫu nhỏ.
- Bot né nguy hiểm quá mức sẽ tạo chỗ trốn an toàn: từng không dám bắn người nấp cạnh thùng nổ.
- **Đã thử và bỏ:** dùng Jev (mô hình AI chấm điểm qua API) để chỉ ra món đáng nghi. Không hơn bot Khó: phát bắn do Jev thúc trúng 6,4%, luật cũ 13,9%. Đồ thật nhiều gấp khoảng 12 lần đồ giả nên phần lớn là nghi oan. Muốn thử lại thì đo trong trận thật trước khi viết tích hợp.

## Kinh nghiệm test
- Kịch bản trải nghiệm trên Chrome thật nằm ở `test-runs/<ngày>-.../`, cách chạy trong `index.md`. `window.__game` là cửa để script đọc trạng thái.
- `aim`, `shots`, `cam`, `shape` đang trỏ tới một bản sao trong thư mục tạm. Trước khi chạy lại, đổi đường dẫn `/private/tmp/.../app/` thành thư mục dự án và chạy bản dev ở cổng 5296.
- Phép đo báo đỏ thì xem lại cả phép đo lẫn code. Hay sai vì: luật đã đổi, dữ liệu giả thiếu trường mới (`tint`, `token`), đếm lẫn phòng của test chạy song song, thông báo đã tắt trước lúc đọc.
- Test xanh chưa đủ: bản sửa ngắm bắn đầu tiên qua hết test nhưng đo thật chỉ nhích từ 64% lên 66%. Luôn đo lại đúng con số đã báo lỗi.
- Đo fps và độ trễ phím khi máy rảnh, không chạy cùng việc khác. Thấy tụt thì đo lại vài lần rồi mới tìm nguyên nhân.
- Test có đạn tản thì cố định `Math.random`. Map thử trong `tests/server-fixture.ts` có tường ở z = -10.
- Vitest không in `console.log` của test đạt. Muốn xem số thì chạy script bằng `npx tsx`.
