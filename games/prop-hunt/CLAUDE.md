# Prop Hunt

Game trốn tìm giả dạng đồ vật, chơi trong mạng LAN. Góc nhìn isometric, server quyết định mọi thứ. Lệnh và quy ước chung ở `CLAUDE.md` gốc; phòng, nối lại, đồng hồ, dự đoán di chuyển, hậu kỳ ở `packages/core`. Các lệnh dưới đây chạy từ `games/prop-hunt`.

## Lệnh
| Việc | Lệnh |
|---|---|
| Chơi (build rồi chạy) | `pnpm play` ở gốc repo, mở http://localhost:5181/prop-hunt/ |
| Phát triển | `pnpm dev` ở gốc repo, mở http://localhost:5180/prop-hunt/ |
| Kiểm tra kiểu, test | `pnpm typecheck`, `pnpm test tests/<file>.test.ts` |
| Hai người chơi, trễ mạng, rớt rồi nối lại | `node tools/duo.mjs <thư mục ảnh> village 60 <cổng>` |
| Chơi hai phe chỉ bằng chạm, quét giao diện bốn cỡ điện thoại | `npx tsx tools/touch.mjs <thư mục ảnh> <cổng> [menu,end,prop,ghost,hunter,gestures,again,fair]` (mỗi phần 1 đến 2 phút, chạy song song tối đa 3 phần; `ENGINE=webkit` để thử nhân của Safari) |
| Câu đầu trận, việc lỡ lúc nạp cảnh, nối lại lúc đang nạp, các lượt nạp chồng nhau, đầu phòng chờ có địa chỉ LAN, màn bịt mắt, câu báo lớn không đè gì, hai câu sát nhau, bộ nút theo vai | `node tools/round.mjs <thư mục ảnh> <cổng> [opening,rounds,missed,rejoin,stages,lobby,blind,says,chain,roles] [số lượt]` (mỗi phần 1 đến 2 phút; `ENGINE=webkit` như trên) |
| Bắn thử hàng loạt trên 8 map: không báo chắn thì phải trúng đúng món đang trỏ | `npx tsx tools/aimsim.ts [số cú mỗi map] [hạt giống]` (12.000 cú mỗi map khoảng 20 giây; `SHOW=5` in các cú sai) |
| Đo cân bằng bot | `npx tsx tools/balance.ts --rounds 960 --level 1` (khoảng 45 giây) |
| Tạo lại hộp trúng đạn | `npx tsx tools/build-hitboxes.mjs`, bắt buộc khi đổi model |
| Tạo lại bộ model theo map | `npx tsx tools/build-kits.ts`, bắt buộc khi đổi model hoặc thêm món vào map |

## Cấu trúc
- `shared/`: luật dùng chung hai phía. `config.ts` (số cân bằng), `types.ts` (giao thức), `world.ts` (va chạm, di chuyển), `aim.ts` (đường đạn, tầm biến hình), `mapkit.ts` và `maps/`.
- `server/`: 60 Hz, gửi snapshot 30 Hz. `index.ts` (định nghĩa game cho server chung), `game.ts` (vòng đấu), `room.ts` (cài đặt, bot; kế thừa `Room` của core), `combat.ts`, `abilities.ts`, `bots.ts`, `nav.ts`.
- `client/src/`: `main.ts` nối mọi phần, `render/`, `ui/`, `audio/`.
- `shared/hitboxes.json` là file máy sinh, không sửa tay. `client/src/render/kits.json` và `packages/assets/public/models/prop-hunt/` cũng vậy: mỗi map tải `apartment` (menu đã tải), `common` và bộ của nó. Món không có trong bộ nào thì game lùi về tải nguyên pack ở `models/kaykit/`. Cỡ model nằm ở `packages/assets/kaykit.json`, âm thanh ở `packages/assets/public/sfx`.

## Quy tắc khi sửa
- **Client và server phải dùng chung một hàm.** Luật mà giao diện có báo trước (đạn bị chắn, đủ gần để biến hình) thì đặt ở `shared/`. Viết hai bản là sớm muộn cũng lệch.
- **Đồ giả không được khác đồ thật ở bất cứ điểm nào:** màu nhuộm (`tint`), cỡ, va chạm (`soft`), hộp đạn (`hitOf`), phản ứng khi trúng đạn. Mồi nhử cũng vậy. Mỗi chỗ khác là một cách dò miễn phí.
- **Món `prop` trong map để tỉ lệ 1**, vì người giả dạng luôn ở tỉ lệ 1.
- **Đường đạn (`aimShot`):** thử nâng nòng dần, rồi bay vòng ở độ cao 2,3 m qua đồ thấp. Chỉ bay vòng khi con trỏ nằm trên đồ hoặc người. Nếu trỏ sàn cũng bay vòng thì phát ngắm hụt sẽ vọt qua đầu mục tiêu. Món đang trỏ do `aimedAt` quyết định, client và server cùng gọi; đạn chỉ tính là tới nơi khi vật chạm đầu tiên đúng là món đó. Vướng món khác giữa đường thì không phạt. Hai món lồng nhau có mặt trùng khít thì tính cho món đang trỏ (`sameHit`), không để thứ tự xét quyết định: đồ thật sẽ luôn thắng đồ giả.
- **Khung bao để lọc nhanh (`hitBound`) phải trùm hết hộp con.** Hộp con làm tròn lên từng cm nên nhô quá cỡ model; khung bao thấp hơn thì tia gần ngang xuyên qua mép trên của món.
- **Rớt mạng:** giữ chỗ 90 giây giữa trận, 30 giây ở sảnh (`AWAY_GRACE`, `AWAY_GRACE_LOBBY`). Cách nối lại nằm ở core.
- **Đồ hoạ:** texture, material, geometry tạo riêng cho từng trận phải `dispose()` khi rời trận. Từng rò từ 155 lên 1.649 texture sau 24 trận.
- **Map:** điểm sinh và vật phẩm phải tới được khi mọi cổng cần gạt đang đóng (`tests/gates.test.ts`). Không đặt điểm sinh trên làn xe.
- **Tin tới trong lúc nạp cảnh:** `main.ts` xếp hàng sự kiện từ lúc nhận `round` tới khi cảnh dựng xong và tin phòng đã sang đúng vòng (có thể tới sau, trước đó chưa biết phe), rồi `late.ts` chọn cái còn phải áp. Thêm sự kiện để lại dấu trong trận thì thêm vào `LASTING` và `settleLate`.

## Điều khiển chạm
- `controls.ts` có hai nguồn nhập: bàn phím chuột và lớp chạm (`touch.ts` đổ vào qua `ctl.poll`). `main.ts` đọc `ctl` như nhau, chỉ rẽ nhánh `isTouch()` ở chỗ đồ vật chọn món (chạm món chứ không có con trỏ) và ở chữ nhắc.
- Ô kỹ năng, ô vũ khí trong `ui/game.ts` là nút của lớp chạm ở cả hai chế độ; bản chuột tắt bằng `pointer-events: none`. Lớp chạm dùng class `on` cho nút đang nhấn, nên trạng thái riêng của nút phải đặt tên khác (`sel`, `ok`).
- Trong trận đừng dùng `click`: đang giữ cần đi thì trình duyệt không sinh `click` cho ngón thứ hai. Dùng nút của lớp chạm hoặc `onTap`.
- Ruột nút không được nhận ngón (`pointer-events: none`): Safari gửi sự kiện nhấc tới đúng phần tử đã chạm, phần tử đó bị thay giữa chừng thì nút kẹt.
- **Không trợ giúp ngắm:** không hút tâm, không đổi hình tâm hay rung theo thứ đang trỏ. Phản hồi khi ngắm phải đi chung đường `pick()` với chuột, vì mọi khác biệt giữa đồ thật và đồ giả đều thành cách dò.
- Câu báo lớn nằm trong ô trống giữa cột tin bên trái, thanh giờ, ô kỹ năng và lời nhắc. Dời một trong các khối đó thì chạy lại phần `says` của `tools/round.mjs`.
- Kiểu dáng bản chạm nằm hết ở `ui/touch.css`, khung nhỏ nhất là 568x320 sau khi trừ vùng an toàn.

## Cân bằng bot
- Tham số ở `LEVEL` và `MAP_PACE` trong `server/bots.ts`. Thử nhanh không cần sửa mã: `LEVEL_SET='{"1":{"probe":8}}'`, `PACE_SET='{"city":0.8}'`.
- Đổi cách bắn, map hoặc bot thì phải đo lại. Mốc 25/12/2026, tỉ lệ đồ vật thắng: Dễ 70%, Vừa 52% (từng map 46–58%), Khó 37%.
- 120 vòng mỗi map vẫn lệch khoảng ±9 điểm do may rủi, 24 vòng thì lệch tới ±20. Đừng chỉnh theo mẫu nhỏ.
- Bot né nguy hiểm quá mức sẽ tạo chỗ trốn an toàn: từng không dám bắn người nấp cạnh thùng nổ.
- **Đã thử và bỏ:** dùng Jev (mô hình AI chấm điểm qua API) để chỉ ra món đáng nghi. Không hơn bot Khó: phát bắn do Jev thúc trúng 6,4%, luật cũ 13,9%. Đồ thật nhiều gấp khoảng 12 lần đồ giả nên phần lớn là nghi oan. Muốn thử lại thì đo trong trận thật trước khi viết tích hợp.

## Kinh nghiệm test
- Kịch bản trải nghiệm trên Chrome thật nằm ở `test-runs/<ngày>-.../`, cách chạy trong `index.md`. `window.__game` là cửa để script đọc trạng thái.
- Các kịch bản này viết trước khi gộp repo: thêm `/prop-hunt` vào địa chỉ trước khi chạy lại. `aim`, `shots`, `cam`, `shape` còn trỏ tới một bản sao trong thư mục tạm. Trước khi chạy lại, đổi đường dẫn `/private/tmp/.../app/` thành thư mục dự án và chạy bản dev ở cổng 5296.
- Phép đo báo đỏ thì xem lại cả phép đo lẫn code. Hay sai vì: luật đã đổi, dữ liệu giả thiếu trường mới (`tint`, `token`), đếm lẫn phòng của test chạy song song, thông báo đã tắt trước lúc đọc.
- Test xanh chưa đủ: bản sửa ngắm bắn đầu tiên qua hết test nhưng đo thật chỉ nhích từ 64% lên 66%. Luôn đo lại đúng con số đã báo lỗi.
- Đo fps và độ trễ phím khi máy rảnh, không chạy cùng việc khác. Thấy tụt thì đo lại vài lần rồi mới tìm nguyên nhân.
- Test có đạn tản thì cố định `Math.random`. Người chơi sinh ra với hướng ngẫu nhiên: test phụ thuộc hình của món giả dạng thì đặt `m.yaw = 0`. Map thử trong `tests/server-fixture.ts` có tường ở z = -10.
- Vitest không in `console.log` của test đạt. Muốn xem số thì chạy script bằng `npx tsx`.
