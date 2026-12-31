# Cảm giác chơi và nền kỹ thuật

Số ghi "đo" là đo ngày 27/12/2026. Số ghi "khởi điểm" gom từ skill mã nguồn mở và bài viết, chưa thử với người chơi ở đây.

## Phím bấm
**Input buffering**: bấm sớm một chút vẫn tính. **Coyote time**: vừa rời mép vẫn nhảy được. Khởi điểm: nhớ phím 100 đến 150 ms, coyote 80 đến 130 ms.

Đo hiện trạng, rồi đo thử khi có nhớ phím (không đụng code game):
```bash
pnpm exec tsx .claude/skills/game-keywords/scripts/forgive.mts
pnpm exec tsx .claude/skills/game-keywords/scripts/forgive.mts --buffer 120
```
| Phép đo (mỗi lần chạm giữ 67 ms) | Hiện nay | Nhớ phím 120 ms |
|---|---|---|
| homebound, nhảy sớm trước khi chạm đất | 50 ms | 117 ms |
| prop-hunt, nhảy sớm khi đã hết nhảy đôi | 0 | 117 ms |
| dungeon, chiêu Q và R sớm trước khi hồi xong (luật server; client đã nhớ phím) | 0, cú bấm mất hẳn | 117 ms |
| homebound, nhảy trễ sau khi rời mép | 0 | 0 |
| prop-hunt, nhảy trễ mà không tốn nhảy đôi | 0 | 0 |

Script đo luật ở `shared/` và `server/`, không chạy `main.ts`. Sửa ở client xong thì dòng "hiện trạng" vẫn như cũ: nghiệm thu bằng test của hàm nhớ phím (sớm 100 ms ra đúng một lần, sớm 300 ms không ra, giữ phím không ra hai lần) và chơi thử.

- homebound xét phím đang giữ (`i.b & BTN.JUMP`), nên bấm sớm được đúng bằng thời gian giữ. prop-hunt và dungeon chỉ xét khung vừa nhấn (`i.b & ~held`).
- Mẫu đã làm: `Early` ở `dungeon/client/src/early.ts`, dùng cho Q, R và chuột phải của Pháp sư, Cung thủ ở cả `main.ts` lẫn `couch/drive.ts`. Ghi giờ nhấn, chỉ bật bit khi điều kiện đã thoả, quá hạn thì bỏ. Với hồi chiêu, chỉ tin `localCd` client tự đoán tới khi server xử lý xong input đó (`castQ` so với `ack`), sau thì theo `self.cd`: tin `localCd` mãi thì server từ chối một lần là phím bị khoá hết lượt hồi, bỏ hẳn `localCd` thì cú bấm thứ hai bị gửi quá sớm. Chiêu hồi dưới nửa giây thì nhớ qua cả lượt hồi, vì bấm đúp là muốn ra hai lần (`keepFor`). Với nhảy thì xét `pred.m`. Gửi bit đúng một lần, đừng kèm trạng thái đang giữ, không thì server không thấy cú nhấn mới. Lấy điểm ngắm lúc chiêu thật sự ra. Xoá khi gục, choáng, mở chat, sang tầng và trong `onInterrupt`.
- prop-hunt còn nhảy đôi thì bấm sớm sẽ thành cú nhảy đôi. Chỉ nhớ phím khi đã hết nhảy đôi, không thì mất nhảy đôi ở sát đất.
- Hai hàng đợi có sẵn không phải nhớ phím: `Pulse` (`prop-hunt/client/src/touch-logic.ts`) và `queued` (`dungeon/client/src/couch/drive.ts`) giữ cho cú chạm nhanh khỏi rơi giữa hai tick, không chờ hồi chiêu.
- dungeon có hai đường nhập: chuột phím ở `client/src/main.ts`, điện thoại ở `couch/drive.ts`. Sửa cả hai. Ở điện thoại, chiêu đặt vùng ra lúc nhả nút nên tính giờ từ lúc nhả.

## Cú trúng
Xếp lớp trên cùng một sự kiện, từ rẻ tới đắt: tiếng, chớp màu, hạt, khựng hình, số bay, rung. Bật từng lớp một; đọc được rồi thì dừng.

| Từ khoá | Mẫu trong repo | Số khởi điểm |
|---|---|---|
| hitstop | `hitstop()` ở `dungeon/client/src/render/actors.ts`: đặt `stop`, hoạt hình đứng yên, vị trí vẫn chạy | đang dùng: 0,04 giây đòn thường, 0,08 đòn nặng hay chí mạng |
| impact flash | `flash` cùng file | 0,1 đến 0,2 giây |
| hitmarker | `ui.hitmarker(kill)` ở homebound | 0,2 giây, hạ gục 0,45 |
| squash and stretch | `homebound/client/src/render/foes.ts` | dọc nhân s thì ngang nhân 1/√s |
| haptics | `core/pad/feel.ts`: `tick tap hit heavy ready`, iPhone thay bằng tiếng | dùng đúng năm mẫu này |
| ducking | `duck` trong bảng `MOMENTS` của game, làm ở `core/audio/mixer.ts` | nổ: nhạc còn 0,45, giữ 0,35 giây |

- Khựng hình chỉ cho cú của chính mình. Súng bắn nhanh thì khựng con quái thôi, đừng khựng người bắn: dễ thấy như giật máy.
- Đẩy lùi (knockback) đổi vị trí nên là luật: server tính, cú do chính mình gây ra thì client chạy cùng hàm.
- Phản hồi của mình phát ngay lúc bấm theo dự đoán; sát thương và cái chết đợi server. Đợi server mới phát tiếng trúng thì mạng chậm là hết cảm giác. homebound đang đợi (`events.ts`), dù `shotPath()` ở `play.ts` đã biết trúng hay trượt.
- Tiếng xác nhận trúng của chính mình không giảm theo khoảng cách. Có sẵn `hitmark`, `killmark` trong `packages/assets/public/sfx`.
- homebound ngắm theo hướng camera, nên cú nảy khi bắn phải đi qua `juice.fire`: engine chỉ dời hình lúc vẽ, xoay camera thật thì đạn lệch.

## Rung
Rung, giật, bật góc nhìn, ánh chớp, sóng ép và nhạc lùi đi chung một lời gọi `juice.fire`. Mỗi game một bảng `MOMENTS` ở `feel.ts`: chỉnh một cú là sửa một dòng. Thang số chung ở `packages/core/CLAUDE.md`, mục Khoảnh khắc. Đừng tự dời camera.

- Khởi điểm, tính bằng phần của chiều cao màn hình: mình bị đánh 0,007; nổ 0,014; trùm gục 0,022. Chồng nhau thì engine tự gộp và chặn ở 0,03.
- Luôn qua cài đặt: `prefs.shake` (homebound, dungeon, prop-hunt), `settings.shake` (fishing). Mặc định tắt hoặc giảm khi `prefers-reduced-motion`. Tắt rung và tiếng rồi vẫn phải hiểu chuyện gì vừa xảy ra.

## Công bằng
- **Telegraph**: đòn quái báo trước ít nhất 0,5 giây, có hình và tiếng (`tele` ở dungeon, `fx.ring` ở homebound).
- **Hitbox/hurtbox**: vùng vẽ và vùng tính trúng gọi cùng một hàm (`dungeon/shared/shapes.ts`, `prop-hunt/shared/aim.ts`). `hitboxes.json` là file máy sinh.

## Nền
| Từ khoá | Ở đâu | Nhớ |
|---|---|---|
| game loop, fixed timestep | `core/server/lane.ts`, `Predictor.frame` ở `core/net/predict.ts` | 60 Hz, có trần dồn tick; vẽ nội suy giữa hai bước |
| delta time | `damp(rate, dt)` ở `core/math.ts` | đừng `x += (to - x) * 0.1`: máy 144 Hz chạy khác máy 60 Hz |
| state machine | chuỗi trạng thái và đồng hồ đếm: `fishing/src/sim/fight.ts` | chưa cần thư viện FSM |
| object pooling | `Pool` ở `homebound/client/src/render/fx.ts` | bể cỡ cố định, trống thì không vẽ, không cấp phát trong `update()` |
| pathfinding A* | `prop-hunt/server/nav.ts` | một người, một đường |
| flow field | `dungeon/server/nav.ts` | cả bầy đuổi chung đích |
| adaptive music | `track()` ở `dungeon/client/src/audio` | đổi bài theo trạng thái phòng |
| shader warm-up | `settle`, `guest` ở `core/render/pipeline.ts` | vật chưa nạp trước thì hiện trễ chứ không khựng; cách tìm ở skill `game-engine` |
