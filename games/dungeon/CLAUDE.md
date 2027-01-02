# Hầm Ngục

Co-op 1 đến 4 người đi từng tầng hầm: đánh quái, giải đố, đánh boss. Góc nhìn chéo từ trên, chuột ngắm. Server quyết định mọi thứ. Chơi một mình chạy cùng code server ngay trong trình duyệt. Lệnh và quy ước chung ở `CLAUDE.md` gốc, mạng và hậu kỳ ở `packages/core`.

## Cấu trúc
| Thư mục | Việc |
|---|---|
| `shared/types.ts` | Giao thức và dữ liệu tầng. `shared/config.ts`: mọi số cân bằng |
| `shared/world.ts`, `shapes.ts`, `beam.ts`, `pace.ts` | Va chạm và bước đi, vùng đánh, tia sáng, hệ số tốc độ: client và server gọi cùng hàm |
| `shared/chapters.ts` | Bảng chương: tầng, trùm, diện mạo, lời màn kết |
| `shared/floors/` | Dựng tầng tất định từ `(n, seed, size, ch)`: `ch<n>.ts` là bộ dựng của từng chương, `rooms.ts` phần chung |
| `server/` | 60 Hz, snapshot 20 Hz. `sim.ts` là hợp đồng bên trong. Không dùng API của Node |
| `server/tricks/`, `shared/tricks.ts` | Kẻ Dắt Hồn và các trò tách người, `director.ts` bốc trò cho từng phòng; số liệu ở `tricks.ts` |
| `client/src/render/camp*.ts` | Mọi màn ngoài trận là một cảnh 3D nhiều khu: menu, sảnh, chọn phép, cầu thang, thắng, thua |
| `client/src/contracts.ts` | Hợp đồng giữa cảnh, nhân vật, hiệu ứng, giao diện, âm thanh và `main.ts` |

## Quy tắc
- **Một hàm cho hai phía.** Luật mà client có vẽ hay đoán trước (vùng đánh, tốc độ, tia sáng) nằm ở `shared/`.
- **Chiêu đi trong `Input`** (nút và điểm ngắm), không thêm tin riêng: hạn mức Cloudflare tính theo tin gửi lên.
- **Đòn của quái phải báo trước ít nhất 0,5 giây** bằng `tele`, có hình và có tiếng.
- **Độ khó:** hệ số theo mức ở `LEVEL` (`shared/config.ts`), bảng riêng của từng chương ở `CHAPTER_HARD`: máu và hồi chiêu ở mức Khó theo số người, lửa hồn đầu lượt theo mức (`soulsOf`). Đợt quái viết cho 1 người ở mức Vừa, mỗi đợt tối đa 6 con; game tự nhân cho cỡ và mức khác.
- **Không ai kẹt:** đường chính không cần class nào, mọi câu đố giải được với 1 người, luôn có đường lui khi có người rớt mạng.
- **Cõi (`realm`):** 0 là cõi chung. `sim.alive()`, `sim.all()` chỉ trả người ở cõi chung; `party()`, `up()` trả mọi cõi. Sự kiện riêng gửi bằng `evTo`, `evRealm`. Trò nào cũng phải tự dọn khi cả nhóm gục (`wiped`), có người rời (`left`), sang tầng.
- **Kẻ giả dạng không được lộ qua đường phụ:** đồng đội không nhận thẻ, nhãn, sự kiện hay cú khựng hình nào trước `unmask`.
- Món bấm E để bật tắt (khăn, gương đổi cõi) phải có thời gian chờ, không thì mạng trễ làm nó nhấp nháy.
- Hộp va chạm của gương, nguồn sáng, pha lê phải là `low`, không thì chặn chính tia sáng.
- `yaw`: hướng mặt = (sin yaw, cos yaw). Trong `FloorData` góc tính bằng độ.
- Hiệu ứng, đèn: số đèn trong cảnh cố định (đổi số đèn là biên dịch lại shader, gây khựng). `update()` không cấp phát mỗi khung. Vật liệu mới phải có mặt trong cảnh lúc nạp tầng, quái mới phải nằm trong `kinds` của `showFloor`, để shader biên dịch trước trận.
- Tầng mới dựng xong rồi tầng cũ mới bị bỏ: `dispose()` không được đụng uniform dùng chung (`U` trong `cutaway.ts`) nếu nó đã trỏ sang tầng mới.
- Trạng thái di chuyển gửi về client phải giữ 5 chữ số thập phân, làm tròn thô là nhân vật bị kéo giật. Cú đẩy do chiêu của chính mình (Húc khiên) phải chạy ở cả hai phía.

## Âm thanh
- Nhạc thu sẵn (`client/src/audio/score.ts`, cảnh nào bài nào ở `songOf`) và hiệu ứng riêng (`own` ở `sounds.ts`) nằm ở `packages/assets/public/dungeon-audio`, đã cân độ to và có vang sẵn; tác giả, nguồn ở `packages/assets/tools/dungeon-audio/CREDITS.md`.
- Dựng lại: `pnpm --filter @hub/assets dungeon-audio <thư mục file gốc>`. Đổi bài thì đo lại `SONG_GAIN` qua `Mixer`. Chỉ dựng nhạc Chương 4 thì thêm `ch4` ở cuối.
- Tiếng bộ chiêu mới và phản ứng mới dựng riêng: `pnpm --filter @hub/assets dungeon-kit-audio <thư mục raw>`. Tiếng kéo dài (`dome`, `train`, `river`) phát kèm `tag` để tắt khi huỷ, gục, đổi tầng (`hush`); cả đám cùng nổ thì `gap` ở `sounds.ts` chỉ cho kêu một lần.
- Nhạc tổng hợp ở `music.ts` chỉ còn cho lúc bị tách khỏi nhóm (`dark`), cảnh chưa có bài, và đường lui khi tải nhạc hỏng.
- Tiếng nền Chương 4 và màn kết của nó ở `bed.ts` cân theo nhạc thu sẵn bằng `gain` (-38 LUFS). Đổi bài đi của tầng thì soát lại nốt của các tiếng `tuned`: chúng theo giọng bài đó và chỉ kêu khi đang chơi bài đó.

## Chung một màn hình (`client/src/couch/`)
`?chung`: điện thoại làm tay cầm, luật chạy trong trang TV. `net.ts` là `net` thứ ba, mỗi điện thoại một ghế; `drive.ts` (nút -> `Input`, tự ngắm), `view.ts` (camera, dây mềm) thuần và có test; `pads.ts` mô tả tay cầm.
- Bí mật của một người chỉ ra điện thoại người đó, TV không lộ (lời thì thầm, ô an toàn, người trong quan tài). Dữ liệu riêng giữ theo ghế.
- Màu ghế là màu duy nhất chỉ người. Trong tầng bố cục nút đứng yên, chỉ mờ và đổi nhãn.
- Sửa `drive.ts` hay `view.ts` thì so `tools/balance.ts --couch` với `--couch --pad`. Thử trên trình duyệt: `node tools/couch.mjs <ảnh> <địa chỉ Vite>`.

## Model và hình
Dựng lại phải ra file trùng từng byte. Model tự dựng bằng skill `blender-model`, mã ở `packages/assets/tools/dungeon/`.

| File | Lệnh `pnpm --filter @hub/assets` | Là gì |
|---|---|---|
| `anim_fight`, `hero_*`, `foe_*` | `dungeon` | Nhân vật, quái và clip |
| `kit.glb` | `kit` | Trích từ KayKit đúng những model có tên trong `shared/floors` và `client/src/render`. Thêm model mới vào code thì chạy lại, `tests/kit.test.ts` báo khi thiếu. Nạp từ sảnh, và chỉ khi tầng đầu của chương đã chọn có dùng (`needsKit` ở `render/cast.ts`) |
| `objs.glb` | `objs` | Đồ tương tác trong tầng. `geo('mirror.frame')` lấy node `mirror_frame`, gốc và trục xoay do `stage-objs.ts` quyết định |
| `relics.glb` | `relics` | Di vật của phép: `boon_<id>` và phần tự sáng `boon_<id>Glow`. Phép mới phải có di vật |
| `camp.glb` | `camp` | Đồ của các khu trại |
| `river.glb`, `village.glb`, `treant.glb` | `river`, `village`, `treant` | Chương 3: sông và bè, làng và tre, Mộc Tinh. Tên node, gốc xoay, chỗ gắn ở đầu từng file dựng; chỉ nạp ở đúng tầng. Xem bằng `dev-actors.html?scene=models` |
| `forest.glb` | `forest` | Chương 3: cây, cổng, cửa rễ, lán, bếp, hang cọp, đồ câu đố và chọn cứu hay giết. `edge1..3` và mọi `*_top` tô trắng xám để nhân màu vỏ cây, màu lá của tầng; `*_glow` vẽ tự sáng. Xem bằng `dev-actors.html?scene=solids&f=forest&only=<node,...>` |
| `fair.glb`, `pass.glb`, `den.glb` | `fair`, `pass`, `den` | Chương 4, dáng Nhật: hội đêm trước đền cáo, đèo torii và kiệu hoa, dinh cưới trong hang, cùng đồ đeo của năm quái (đo theo thân `foe_bones`; màu chỉ có ba kênh, gắn lên quái thì thêm kênh thứ tư = `MATTER`). Tên node, gốc xoay, chỗ gắn ở đầu từng file dựng; `pass.glb` giữ đồ đền dùng chung cho cả ba tầng (torii, đèn đá, cáo đá, cây phong, dây thiêng), hai file kia chỉ nạp ở đúng tầng. Xem bằng `dev-actors.html?scene=models4&set=fair\|pass\|den\|gear` hoặc `?scene=solids&f=<file>` |
| `tiger.glb`, `boar.glb` | `beasts` | Thú bốn chân: lưới, xương và clip nằm chung một file, nên không dùng `anim_fight.glb`. Hình ở `beasts/<tên>.py`, clip ở `beasts/clips-<tên>.mjs`; đổi bảng `HIT` ở đó thì đổi `hit` trong `rigs.ts`. Xem bằng `dev-actors.html?scene=beast&k=tiger&clip=roar` |
| `fox.glb` | `beasts` | Chương 4: bốn lưới chung một bộ xương: `body` (Hồ Tinh), `cub` (dạng nhỏ), `hide` (tấm da cọp), `vixen` (Cáo Con); chọn bằng `Def.part`, `more` ở `rigs.ts`. Đuôi không có clip, `render/fox.ts` lo. Xem bằng `scene=beast&k=fox&clip=sing&tails=6`, thêm `&cloak`, `&small` |
| `hen.glb` | `hen` | Người và quái hoá gà: không xương, vẽ bằng `Hens` ở `render/hens.ts`, khăn nhân màu ghế. Xem bằng `scene=hens` |

- Icon chiêu, chân dung, biểu cảm nằm trong một tấm `/icons/dungeon.webp`, chụp từ model thật. Danh sách ô ở `client/src/ui/pics.ts`; đổi model hay danh sách thì chụp lại bằng `node tools/pics.mjs <địa chỉ Vite>`.
- Phần tự sáng tô trắng trong Blender, game nhân màu vào.
- Mười tướng (Achilles `warrior`, Medea `mage`, Asclepius `healer`, Atalanta `archer`, id giữ theo dữ liệu đã lưu; `heracles`, `orpheus`, `medusa`, `perseus`, `odysseus`, `circe`) nặn bằng code, mỗi người một file `packages/assets/tools/dungeon/greek-<tên>.mjs`, chỉ mượn bộ xương KayKit: mặt, tay, tóc ở `sculpt.mjs`, đồ mặc ở `garb.mjs`. Quái hầm mộ ở `bones*.mjs`, cùng thân xương `bones.mjs`. Dựng riêng: `build-dungeon.mjs --only=hero_`, thử ra chỗ khác bằng `OUT_DIR`.
- Đồ đeo và thân của quái chương 2, 3 nặn lúc chạy bằng `render/mold.ts` (`foes-*.ts`, `keeper.ts`), đeo lên thân xương trong GLB. Đổi thân xương thì chụp lại mọi con đeo đồ trên nó.
- Khối nổ lửa, băng, sét ở `render/blast.ts`. Khối lửa đặc che người, nên nhân vật đứng trong đó được vẽ lại kèm viền sáng.
- Không hiệu ứng nào được che vùng báo đòn. Vật liệu hiệu ứng mới phải bọc bằng `fadeOver` (hạt, tia, vệt: mờ đi) hoặc `inkOver`, `inkStd` (khối đặc: mang sọc của vùng báo) ở `render/tele.ts`.
- Bóng, viền và lớp khoét lửa của nhân vật vẽ bằng lưới nhẹ ở `render/light-mesh.ts`; lô đồ đạc đổ bóng thì gọi `cullShadow`. Lưới gần giữ nguyên.
- Năng lực của tướng (`melee`, `guard`, `tie`, `elem`...) khai trên `ClassDef`; chỉ rẽ theo id ở chỗ chạy chiêu và vẽ chiêu. Vũ khí dài dựng lên khi không đánh bằng `Def.carry` (`rigs.ts`). Hình trạng thái của ba tướng đó (nâng quái, ngủ, bóng đi theo, hoá đá) ở `render/heroes2.ts`; của Perseus, Odysseus, Circe cùng táo vàng ở `server/heroes3.ts`, `render/heroes3.ts`, đàn thú ở `render/beasts3.ts`.
- Luật riêng của bộ chiêu Heracles, Medusa, Orpheus, vấp dễ nhất:
  - Đòn có cờ `pierce` (nhịp ba của Medusa, tên bắn) và `sound` (nốt, sóng nhịp bốn, đoàn hồn) mới kích được phản ứng tương ứng; đòn lan từ phản ứng mang `chained`. Mồi tạo ra trong chính đòn đó không được nổ ngay (trói gắn bằng `g.later(0)`, nọc gắn sau `hurtFoe`).
  - Hất tung (`toss`) dùng lại `f.leap` kèm `toss: true`: chỗ nào đọc `leap` phải phân biệt với cú nhảy của chính quái (`f.tossed`).
  - Gánh Trời không có tâm cố định: vòm đi theo người gánh (`domed`, `tickDomes` đọc `p.m`), hình phải bám nhân vật.
  - Đoàn hồn bám đường Orpheus vừa đi: server và client cùng gọi `shared/trail.ts`.
  - Da Sư Tử là phép `lion` (tự khoác khi máu thấp), không còn là chiêu R.
- Hình của ba tướng này và bốn phản ứng mới nằm ở `client/src/render/epic/`, `Fx` chỉ gọi `Epic`; cần gì của `Fx` thì thêm một dòng vào `FxPort` (`epic/index.ts`) và chỗ nối trong `fx.ts`. Xem bằng `dev-actors.html?scene=epic&k=<heracles|medusa|orpheus|reacts>&s=<a|b|q|r|tên phản ứng>`, chạy lại bằng `go()`.
- Mỗi vũ khí có tiếng ra đòn, tiếng trúng và hình trúng riêng, khai ở `client/src/weapons.ts`; `tests/weapons.test.ts` đỏ nếu hai tướng chung tiếng. Server không báo đòn nào trúng, client suy từ `skill` a và đạn đang bay.
- Chỉ tải GLB tướng đang dùng (`render/cast.ts`): menu bốn người, sảnh theo thẻ đang chọn, trận theo phòng; ngựa gỗ, bẫy, thú theo `propsFor()`; di vật tải ngầm bằng `camp.wantRelics()`, chưa về thì bệ hiện viên ngọc. Chỗ cần model thì gọi `actors.want()`, đừng nạp cả `HEROES`.
- Thêm tướng làm lệch chỉ số ô icon: chạy lại `tools/pics.mjs` (ra cả chân dung `/icons/dungeon-faces.webp`).

- Không khí theo tầng ở bảng `LOOKS` của `client/src/render/looks.ts`, khoá là `FloorData.look` (`mist`: màu tuyến tính, độ đặc, đáy, bề dày). Đáy thấp hơn sàn để sương nằm ở vực; trong phòng đậm lên là che vòng báo đòn. Trại ngoài trời bật sương, các khu hầm tắt (`camp.ts`).
- Trăng rọi từ sau lưng cảnh (`BASE.sun`): bóng đổ về phía người xem nên khối nào cũng rõ. Vũng trăng trên sàn là ánh sáng thật, vẽ sẵn thành một ảnh cho cả tầng (`moon.ts`), vật liệu mới phải gọi `moonLit()` mới ăn.
- Sàn và tường hầm không lấy mặt phẳng của model KayKit: `masonry.ts` lát phiến và xếp gạch lúc dựng tầng, `stone.ts` thêm vân đá. Tán lá ở `foliage.ts`, nước ở `water.ts`.
- `high` vẽ ở mật độ 0,85 vì gộp khung dựng lại chi tiết: nâng lên 1,25 thì màn Retina thêm hơn 1 ms mà nhìn không khác.
- Đổi sàn, đèn hay màu tầng thì đo lại độ nổi của vùng báo: viền so với sàn phải có ΔE76 từ 30, cả mắt thường lẫn mù đỏ, mù lục. Sàn dưới đuốc ngả cam gần bằng sọc, nên `tele.ts` tối nền trong vùng đi một phần ba.

## Thêm vào một chương
- **Chương đang làm dở:** `hidden: true` ở `CHAPTERS`. Chỗ nào cho người chơi thấy hay chọn chương thì đọc `openChapters()`, không đọc `CHAPTER_IDS`. Bỏ cờ là mọi chỗ tự mở. Chương ẩn không ghi thành tích.
- **Thành tích** ghi theo trùm cuối chương (`BOSSES` ở `hub/progress.ts`). Trường mới thêm vào `ADDED`, không đổi nghĩa trường cũ: bản cũ của game còn đọc và ghi chúng.
- **Trần sát thương** (70% máu class yếu nhất ở Vừa, 50% ở Dễ) có `tests/ceiling.test.ts` tự đi qua mọi loài của mọi tầng.
- **Độ khó của cả chương** chỉnh ở `CHAPTER_HARD` (máu quái, quãng nghỉ giữa đòn, lửa hồn; `mid` là mức Vừa), nhịp đợt quái ở `early` của phòng. Hệ số này nhân cả vào trùm, nên đổi xong phải đo lại trọn chương bằng `tools/balance.ts --all`. Ở Khó, nhóm từ 3 người phải đo riêng đội có và không có Asclepius (trung bình che mất chỗ lệch): phần hồi máu của tướng này khi đi nhóm ở `MEND_HARD`, đổi thì xem lại câu báo trong sảnh (`mendNote` ở `ui/text.ts`).
- **Tầng:** viết bộ dựng trong `shared/floors/ch<n>.ts` và ghi tên vào bảng xuất của file đó; thêm `{ look, build }` vào `CHAPTERS[n].floors`. Câu đố và trùm khai ở tham số cuối của `k.room(..., { puzzle, boss })`, không theo tên phòng. Diện mạo mới: thêm vào `LookId` và `LOOKS`. Trò tách người của tầng: `DECK[n]` trong `shared/tricks.ts`. Model mới trong `kit.glb`: chạy lại `kit`.
- **Quái:** thêm vào cuối `ENEMY_KINDS`, `ENEMIES`, `FOES` (`rigs.ts`) và số dựng sẵn ở `actors.ts`. Client tự nạp quái có trong `waves` và `boss`; con xuất hiện ngoài đợt thì ghi vào `extra` mà bộ dựng trả về.
- **Thú bốn chân:** khai bằng `beast()` ở `rigs.ts`, tên clip là `<file>/<clip>`. Clip riêng ngoài đi, đánh, chết (rình, thở dốc, quỵ, nằm chờ, cúi đầu) gọi `actors.act(id, clip, { dur, loop, hold })`; đổi dáng đi bằng `actors.gait(id, 'stalk')`. Hồ Tinh: `actors.tails(id, n)` số đuôi còn lại, `actors.cloak(id, k)` khoác da cọp (dùng được cho cả người áo trắng), bit `EF.HEN` thì co thành cáo nhỏ. Tấm da ở cả ba chỗ (giá phơi, người áo trắng, Hồ Tinh) dựng từ `beasts/_pelt.py`, màu lấy của con cọp.
- **Trùm:** là quái có `boss: true`; lớp điều khiển theo `BossPart`, đăng ký ở `BOSSES` (`server/parts.ts`), chưa có thì nó đứng yên (`boss-idle.ts`); lời và vạch máu ở `BOSS_UI` (`client/src/ui/bosses.ts`); đồ bày riêng của phòng ở `furnish` (`shared/floors/index.ts`, mẫu `kingHall`); đặt `boss`, `node` trong `CHAPTERS`. Mỗi tầng nhiều nhất một phòng trùm.

## Giếng Ngập (tầng `tide`, chương 2)
- Nước (`FloorData.tide`, `shared/tide.ts`) do server giữ, đổi bằng sự kiện `tide`; người đi chậm trong nước qua `PaceIn` ở cả hai phía. Nước không gây sát thương.
- Rãnh theo phòng, `sunk` chỉ tính khi Cụ Rùa sang đoạn 2. Cửa, chỗ xuất hiện, rương không nằm trong rãnh; `eel` chỉ sống trong rãnh.
- Phòng Cống đọc ba rãnh theo đúng thứ tự khai trong `ch2-tide.ts`: dưới, kênh, trên.
- Số cân bằng ở `TIDE`; mặt nước gộp một lưới cả tầng, vẽ dưới vòng báo đòn.

## Điện Ngủ (chương 2)
- Phòng `fight` có `FloorRoom.sleep` thay cho `waves`: phòng ngủ kế tiếp được bày sẵn (`ward`, không đụng được) khi phòng trước xong, lấy chìa là qua. Luật ở `server/sleep.ts`, số ở `SLEEP`, tiếng ồn và vùng nhìn ở `shared/sleep.ts`.
- Cờ trên quái: `ai.hold` = Sleep lái (Foes bỏ qua), `ai.ward` = đòn không ăn, `ai.sleep` = đòn đau gấp `SLEEP.mul`, `ai.efx` = bit EF gửi xuống client.
- Mỗi đường tuần đúng một Mõ Canh ở mọi cỡ nhóm. Nhân theo số người thì nhóm đông luôn bị lộ, đi lén hết ý nghĩa.
- Tướng Ngủ thức thì gọi lính (`SLEEP.rage`, lúc gầm và khi dưới nửa máu), theo `LEVEL.alive` và `MAX_FOES`. Chỉnh độ khó bằng đợt lính, không tăng sát thương (có test chặn).
- Chiêu mới phải khai tiếng ồn trong `NOISE` (`shared/sleep.ts`). Đồ đeo của ba quái mới dựng bằng code ở `render/foes-sleep.ts`.

## Đường Rước Đèn (chương 2)
- Luật sáng nằm ở `server/lantern.ts`: `sim.lamp` (r = 0 là tắt) và `sim.lit(x, z)`, chỉ xét khoảng cách; ngoài sáng quái `immune` và chậm. Trùm sau này đọc hai thứ đó, không tự tính. Số liệu ở `LANTERN` (`shared/config.ts`), bóng in cửa tính ở `shared/lantern.ts` cho cả hai phía.
- Đèn không bao giờ mất (`recall`); mỗi tầng đúng một cây. Hình: `stage-lantern.ts`, `foes-lantern.ts`, phần làm tối ngoài đèn nằm trong `GRADE` của `gfx.ts`.
- Đòn của quái chương 2 không quá 70% máu class yếu nhất ở Vừa, 50% ở Dễ, cú thổi 30% (có test): muốn khó hơn thì chỉnh nhịp (`early` của phòng theo [Vừa, Khó], gồng, hồi chiêu), đừng tăng sát thương.
- Vòng báo ngoài đèn được giữ sáng qua `HOT` (tối đa 8 vùng). Hậu kỳ của core không nhận mảng uniform nên phải gói vào `mat4`.
- Trùm Kẻ Dắt Hồn (`server/keeper.ts`, số ở `LANTERN.keeper`, phòng `Bến Hồn`): rung chuông → chia bóng → đòi đèn; đoạn chỉ tiến, client nạp lại suy đoạn từ máu trùm. Bot ở `server/botplay/keeper.ts`, test ở `tests/keeper.test.ts`.
- Bóng giả là `Foe` `keeper` giữ máu gấp `HUSK`, đánh lại số ngẫu nhiên: không thêm gì vào snapshot làm lộ con thật; dấu duy nhất là `EF.SHADOW` khi đèn đủ gần.
- Khó hơn cho nhóm đông nằm ở `keeper.group` (thêm tay xương, nghỉ ngắn hơn), không tăng sát thương hay máu; chơi một mình không đổi.

## Chương 3: Rừng Rậm
Ba tầng `grove` (rừng, trùm cọp), `river` (bè trên sông), `village` (làng tre, trùm cuối). Bộ dựng ở `shared/floors/ch3-*.ts`.

### Vỏ rừng, dùng cho cả ba tầng
- Kit dựng với vỏ `wild` thì không có tường, gạch: `FloorData.wild` ghi ô đất, vật có hộp chắn, trụ, cổng; client tự trồng cây, bụi, cỏ từ đó (`render/stage-forest.ts`). Luật bày ở `shared/floors/forest.ts`. Đừng thêm `rand()` vào đường của vỏ hầm: mã băm sáu tầng cũ có test.
- Đặt vật có hộp chắn thì qua `Yard.add`: nó từ chối chỗ sinh khe 0,9 đến 1,9 m (lưới tìm đường bảo lọt mà quái to không lọt) và chỗ cắt rời góc sân. Phòng `own: true` để trống cho tầng tự bày.
- Cây chỉ trồng ngoài mép, cạnh quay về camera luôn hạ. Món treo trên đầu đặt gốc cao hơn 0,5 m, không thì lúc hạ nó bẹp thành tấm ván chắn lối.
- Màu của tầng nằm hết ở `LOOKS` (`render/looks.ts`). Đổi trời giữa tầng bằng `after` và `gfx.clearUp()`: chỉ đổi số, không dịch lại shader. Sàn giữ tối và ngả lam: vòng báo cần ΔE từ 30 với cả mắt mù đỏ.
- Hình lấy qua `wood('<tên>')` ở `render/forest-shapes.ts`; model cao hơn 1 m được cắt đôi lúc nạp (`part`), nửa trên co mất khi hạ. Chỉ cây cách mép dưới 6,5 m đổ bóng. Cây riêng của một tầng: tán mượn qua `lendCrown` (có sẵn bản rậm cho cây gần sân), thân qua `lendTall(tên, hình, false, true)` để mặt cắt có vân gỗ.
- Tầng chỉ chờ quái của hai đợt đầu, quái về sau và trùm tải ngầm (`foesOf` ở `render/cast.ts`). Model mới mà không cần ngay thì để rơi vào phần `later`, không thì vượt trần tải.
- Màn kết ngoài trời: `render/camp-forest.ts`, bật bằng `camp.outdoors({ chapter, fate, floor })` trước khi sang `win`, `lose`; trời ở `SKIES` (`gfx.ts`). Xem riêng: `dev-camp.html?v=win&wild&fate=saved`.
- Mẹo màn tải ghi theo tầng ở `client/src/tips.ts`. Tiếng nền tổng hợp bằng code ở `audio/bed.ts`, tầng nào nghe gì là `bedOf`, màn kết nào nghe gì là `endBedOf`. Tiếng có cao độ thì đặt `tuned` và lấy nốt theo giọng bài đi của tầng (mục Âm thanh).

### Cây đổ và trùm cọp (tầng `grove`)
- Cây: số ở `FELL`, hình học ở `shared/fell.ts`. Server, bot và client cùng gọi `trunkLen`, `trunkBox`, `crushZone`, nên vùng báo, chỗ thân nằm và va chạm luôn là một. Hướng là một trong 24 nấc (`v` của `ObjDef`).
- `server/fell.ts` dò mỗi nhịp một hướng bằng `Nav.probe`, chốt xong mới báo; không hướng nào chừa đủ lối thì thân vỡ. Cây chắn phòng giấu (`fell.hide`) luôn vỡ. `tests/fell.test.ts` duyệt hết trạng thái câu đố.
- Góc nghiêng (`lean` ở `render/stage-fell.ts`) là hàm của giờ server, đừng cộng dồn theo khung. Tán che quái thì đổi sang `MAT.thin` đã mồi sẵn.
- Cọp (`server/tiger.ts`, số ở `TIGER`) đổi chỗ chỉ bằng chạy bộ hoặc cú `leap` đã báo. Hết máu thì quỵ (`EF.FELLED`) chứ không chết. Ma Trành (`server/tranh.ts`) là quái thường, không có cọp vẫn chạy.
- Chân cọp ghim xuống đất bằng `client/src/render/plant.ts` (`plant` ở `rigs.ts`). Đo trượt chân phải đo trong trận thật: lúc né cây nó xoay 3 đến 5 rad/giây, trang thử đi vòng tròn đều không lộ. Đứng và cúi cũng ghim (`GROUND` ở `actors.ts`), nên cho nó quay tại chỗ thì quay dần, tối đa chừng 1,75 rad/giây như `turn` ở `shared/fair-scene.ts`. Cách đo: mục Trượt chân của skill `game-vfx`.
- **Số phận con cọp** (`Game.fate`, bỏ phiếu ở `server/fate.ts`): phần thưởng suy từ `fate` (`fangOf`, `heartOf`), không lưu riêng, nên qua tầng, vào lại, dựng lại phòng đều còn. Thêm hậu quả mới thì đọc `fate`, đừng thêm trường. Lời kết ở `ends` của `shared/chapters.ts`, mọi màn hình lấy qua `endOf`. Hồ sơ nhớ lần chọn gần nhất: `lastFate()` ở `hub/progress.ts`, chương 4 đọc.

### Bè trên sông (tầng `river`)
- Bè đứng yên, cảnh trôi: luật là ba số `sim.raft` ở `server/raft.ts`; va chạm, tìm đường, vùng báo không biết có sông. Lịch đá, hàng trôi, ba ngã suy từ hạt trong `shared/raft.ts` nên không gửi qua mạng. Vật ở x của sông thì nằm ở `x - off` so với tâm bè.
- Quái chỉ lên bè bằng sự kiện `leap` từ bờ (có test). Đợt quái theo mét sông (`Encounters.pace`), sạch quái thì bến mới trôi tới.
- Việc lái phải có lợi: đổi số ở `RAFT` thì chạy `npx tsx tools/raft.ts --runs 280 --level 1`, so từng cặp cùng hạt giữa nhóm biết lái và không lái; 80 lượt là quá ít. Giỏ thuốc cho cả nhóm giáp là phần lợi chính (`wards` ở `main.ts`).
- Ngã Ba Hạc phải thấy cửa rồi mới bị hút (`render/raft-cam.ts`, `aimOf` ở `shared/raft.ts`). Nước chỉ chảy nhanh (`rush`) lúc đã bị hút thẳng cửa và lúc vừa qua cửa. Đổi `RAFT.fork` hay góc nhìn thì đo lại: hai cù lao của cửa đang nhắm phải vào khung ít nhất 4,7 giây trước lúc hút, kể cả khi đứng sát đuôi bè, phải băng sang cửa đối diện, và trên TV.
- Cửa về bến cũ khoá hẳn nên trên tầng bè đừng đưa ai về `floor.spawn`: dùng `landing` (`server/raft.ts`), bến của chặng vừa xong. Còn rương trên bãi thì bè chờ một lần (`Encounters.hold`).
- Hình ở `render/stage-raft.ts`, đồ vật gắn vào nhóm của chỗ nó nằm (`home`). Ván lái không sáng quá 0,75, sáng nữa là ăn mất sọc cam của vùng báo. Xem riêng: `dev-stage.html?ch=3&n=2&raft=0..2&dist=<m>&off=<m>`.

### Luỹ tre (tầng `village`)
- Luật ở `server/bamboo.ts`, số ở `BAMBOO`. Hai dãy luôn đổi trong cùng một nhịp và luôn đúng một dãy mọc (test đi hết 200 hạt). Khe giữa hai vách phải rộng hơn 1,9 m.
- Client không đoán giờ khép: vách mọc, rút theo `setObj`, tin `bamboo` chỉ để vẽ báo trước và đếm hồi. Server gạt người khỏi chân vách trước lúc khép (`ease`).
- Quái lao sát đất (`leap.up` = 0) phải tính cả vách sắp mọc: `Bamboo.rising(phòng, giờ)`, như `recheck` của `server/boar.ts`.
- Phòng trùm khai `asleep`: tre nằm yên tới khi trùm gọi `arm(phòng)`. Chỗ đặt cây, trống, bìa rừng có sẵn ở `floor.bamboo.treant`.
- Dắt Hồn Về: luật bay ở `shared/guide.ts`, server, bot, gợi ý và test gọi chung. Đổi vách hay chỗ xuất phát thì chạy `tests/bamboo.test.ts`, nó tìm ngõ cụt.
- Hình ở `render/stage-bamboo.ts`. Vách thành mắt lưới đúng chỗ có vùng báo phía sau (đọc `HOT`), nên đừng tăng chiều cao 2 m hay đổi sang vật liệu chung.
- Đo: `npx tsx tools/bamboo.ts --runs 40 --level 1 --tactic play|none|spam|hide`, thêm `--floor` để đi trọn tầng. Quái chết vì bị kẹp phải từ 10%.

### Mộc Tinh, trùm cuối
- Luật ở `server/treant.ts`, số ở `TREANT`, hình học của sân ở `shared/treant.ts` (`yardOf`, `spot`). Tầng lật được: mọi chỗ tính theo hướng mặt thân, không viết cứng bắc nam. Bot ở `server/botplay/treant.ts`, test ở `tests/treant.test.ts`.
- Mỗi đoạn một việc và một sân: cây đè rễ cái (`Fell.host`), tre dội quả gỗ (`Bamboo.arm`), lái mũi cọc (`pullOf` ở `shared/raft.ts`). Làm đúng thì gọi `bare(BY...)`: chỗ duy nhất mở tim, tự giữ luật khép 6 giây. Quả gỗ, rễ cái và con nước chờ tới lúc tim hở lại được, nên làm đúng luôn có thưởng.
- Nới tay để không đoạn nào kéo quá dài: làm đúng việc lần nữa trong cùng đoạn thì tim hở lâu hơn (`heart.more`); quá `crack.from` giây thì vỏ nứt dần, chỉ khi nhóm đã làm đúng việc; hụt một quả thì quả sau tự dội; mỗi con nước trượt thì khoảng trúng rộng thêm (`aimTol`, số con trượt ở `v` của món `brink`); nhịp ra đòn theo số người còn đứng. Mốc ở Vừa, tính các trận thắng: trung bình 90 đến 130 giây, không trận nào quá 150; không quá 5% có đoạn quá 50 giây, không đoạn nào quá 65. Muốn trùm khó hơn thì chỉnh nhịp đòn, đừng tăng `TREANT.hp`: máu dày chỉ làm trận lê thê, và `CHAPTER_HARD` còn nhân thêm vào đó. Một mình thì không quá 0,6 vùng báo mỗi giây.
- Camera: `client/src/boss-cam.ts`, hàm `frame` tìm khung nhỏ nhất để mặt, tim trùm, việc của đoạn và cả nhóm đều nằm ngoài HUD. Thêm thứ phải thấy thì thêm điểm vào `watch` hay `treantScout`. Trên màn chung, cụm thanh máu né sang trái (`.ctop.aside`). Camera lùi xa nên rừng quanh sân được tỉa bớt (`THIN` ở `stage-forest.ts`).
- Quãng nghỉ của trùm: `TREANT.rest` theo số người còn đứng, riêng nhóm chỉ còn một người thì `alone` để còn kịp cứu. Số của người đi một mình (`rest[0]`) chỉnh độc lập với nó.
- Rễ trồi, rễ quất chỉ là vùng báo cộng hình vẽ, không phải quái. Loài `root` chỉ là rễ cái, nằm trùng chỗ thân.
- Đoạn cuối: sân và người đứng yên, `off` dời trùm trong snapshot, client suy cả bờ, cây, nước từ đó (`render/stage-flood.ts`). Đừng xê dịch hay nghiêng sân. Camera lúc này dùng chung `raft-cam.ts` qua `FloodView.scout`.
- Con cọp trả nợ hay đòi nợ ở `server/treant-tiger.ts`, tách rời: trùm chỉ gọi `start`, `tick`, `end`, `clear`. Nó mang `ward`, `immune`, `air` (đạn bay xuyên) nên không phải trùm, không hiện thanh máu; `EF.UNDER` trên loài `tiger` là hồn cọp.
- Đổi số thì chạy `npx tsx tools/treant.ts --runs 42 --level 0|1|2 --fate saved|slain --seed <số mới>`, chỉnh trên một bộ hạt rồi lấy số cuối trên bộ khác, và `--tactic trunk` để so với nhóm chỉ đánh thân. Hai số phận phải lệch nhau dưới 15% thời gian: chỉnh bằng `TIGER.fang`.

## Chương 4: Núi Cáo
Ba tầng `fair` (hội cầu), `pass` (rước kiệu lên đèo), `foxden` (hang cáo, trùm cuối), mỗi tầng một luật. Bộ dựng ở `shared/floors/ch4-*.ts`, số ở `BALL`, `KIEU`, `SMOKE`, `FOX`. Hai tầng đầu dùng vỏ rừng của chương 3, tầng cuối là vỏ hầm.
- **Số phận con cọp đi vào chương này** (`debtOf` ở `server/fate.ts`), chốt lúc bắt đầu lượt: đi tiếp từ chương 3 thì theo lượt vừa xong, không thì theo số đông `Player.tiger`. Hồ sơ đi kèm tin `cls` lúc vừa vào phòng. Không ai từng gặp cọp thì `fate` để trống: đó là một nhánh riêng, đừng coi là `saved`.
- `sim.savers` là tên những người từng cứu cọp, có cả trong tin `floor`; không có ai thì tin không mang trường này.
- Phần thưởng tách theo chương: `fangOf`, `heartOf` nhận thêm chương, số của chương 4 ở `FOX.debt`. Chương 4 không ghi `tigerLast`.
- Màn chung: dùng hồ sơ trên điện thoại nếu có (`padCard` ở `hub/progress.ts`), không thì hồ sơ của máy làm màn hình.
- `EF.HEN` là bit cuối cùng của `EF`: trạng thái mới của quái phải đi bằng sự kiện.
- Màn kết ở `render/camp-lake.ts`, dùng chung đất, cây với `camp-forest.ts`: thắng là bình minh trên đầm (cọp cúi đầu rồi về rừng, tấm da trải bên hồ, hay đèn giấy thả trôi khi chưa từng gặp cọp), thua là đêm trước cửa hang, ở tầng nào cũng vậy. Xem riêng: `dev-camp.html?v=win&ch=4&fate=saved`, thêm `&age=7` để tua tới lúc cọp đi. Món nào chưa có trong GLB thì cảnh tự bỏ qua.
- Ảnh kết và mặt Hồ Tinh là bốn ô cuối của `PICS`, riêng `lake` có cổng `torii` của `pass.glb`: đổi cổng thì chụp lại icon. Ba ảnh huy hiệu (`fox`, `fox-tiger`, `fox-hide` ở `docs/images/`) chụp từ trận trùm thật: đổi điện hay dáng Hồ Tinh thì chụp lại.

### Hội Cầu Đêm (tầng `fair`)
- **Quả cầu:** số ở `BALL`, vật lý ở `shared/ball.ts` (`roll`, `trace`, `hotLane`, `shotsOf`): server, bot, câu đố và client gọi cùng hàm. Chỉ dội vào vật không bao giờ đổi chỗ, cửa coi như luôn đóng, nên đường lăn lúc nào và máy nào tính cũng ra một.
- Snapshot chỉ mang quả cầu (`ball`) khi nó đang lăn; nằm yên thì chỗ nằm là x, z của món đồ. Client vẽ bằng `client/src/ball-track.ts` theo `net.time`, **không theo `ctx.now()`**: giờ đó đi sớm nửa nhịp mạng, máy trễ sẽ thấy quả cầu ở chỗ khác.
- Cầu chỉ làm đau người khi `hot` (Đô Vật vừa đá) và chỉ trong vùng của `hotLane`, cũng là vùng báo. Trúng vật đầu tiên là hết đỏ.
- Đổi `BALL`, đợt quái hay sân thì đo lại: `npx tsx tools/ball.ts --runs 120 --level 1 --seed <số mới>`, từng cặp cùng hạt giữa nhóm biết đánh cầu và nhóm lờ nó. Mốc: nhanh hơn hoặc mất máu ít hơn từ 15% ở ít nhất 3 cỡ nhóm, quái chết hay choáng nhờ cầu 15 đến 50%. `--floor` đi trọn tầng, `--putt` tìm sân cho câu đố.
- Đưa Cầu (`server/puzzle-putt.ts`): mọi cú cùng một lực, hụt hay vào cầu đều về chỗ đặt nên không có ngõ cụt. Đổi sân (`PUTT` ở `ch4-fair.ts`) thì hố nào cũng phải dội một hay hai lần mới tới, không đánh thẳng vào được (có test).
- Người áo trắng và cảnh cuối tầng không phải quái: server chỉ báo bằng sự kiện `fox` (`server/fair.ts`), chỗ đứng là hàm của giờ (`shared/fair-scene.ts`), client đưa vào `actors` như quái giả. Cảnh không khoá chân ai.
- Hình ở `render/stage-ball.ts`, đồ đeo ở `render/foes-fair.ts`. Món trang trí khai ở `ball.decor` của tầng, gộp chung lô với vỏ rừng. Anh đào là cây rìa (`sakura` ở `looks.ts`: phần cây sát sân), nên tán tự lùi khỏi sân và tự hạ ở cạnh gần camera; cánh hoa bay ở `render/stage-petals.ts`. Tầng bị lật theo hạt: món cao như torii phải chọn cạnh xa camera bằng `k.sx`, `k.sz`, xem `quay`.

### Đèo Rước Dâu (tầng `pass`)
- **Kiệu chỉ là một số mét trên tuyến có sẵn** (`FloorData.kieu.legs`, toán ở `shared/kieu.ts`), không có máu, không chặn chân ai. Cả tầng là một chuỗi chặng: chặng có `room >= 0` theo luật của phòng, chặng nối (`room` = -1) và Quán Nghỉ thì kiệu tự đi, nên không ai phải quay lại kéo nó. Luật ở `server/kieu.ts`, số ở `KIEU`.
- Snapshot chỉ mang `[mét, m/giây]`; chặng và nhánh đi bằng `st`, `v` của món `kieu`. Client vẽ bằng `client/src/kieu-track.ts` theo `net.time`, như quả cầu. Đổi chặng thì mét đếm lại từ 0: đổi `setObj` và `push` phải đi cùng một gói.
- Quái đợt tới theo mét đường (`legs[].waves`, mỗi nhánh một lịch), đứng trước cửa hang thì giây giữ cửa tính tiếp như mét. Kiệu chưa vào phòng thì không gọi đợt nào.
- Người đi chặn quái vẫn có phần: trong ánh đèn kiệu (`ward.r`) thì đỡ đau, hồi máu lúc kiệu đi và được tính vào tốc độ, miễn là có một người ở sát (`near`). Bỏ phần này thì người đi một mình theo kiệu mất máu gấp khoảng 1,5 lần người chỉ lo đánh.
- Đổi `KIEU`, đợt quái hay tuyến thì đo lại: `npx tsx tools/kieu.ts --level 1 --seed <số mới>`, từng cặp cùng hạt giữa nhóm chia việc (`share`) và nhóm đánh con gần nhất (`near`). Mốc: nhanh hơn từ 20% ở ít nhất 3 cỡ nhóm, kiệu bị bám 15 đến 45% thời gian, lùi dưới 10% đường. `--floor --fate all` đi trọn tầng.
- Ngã Rẽ Đá (`server/puzzle-turntable.ts`): mâm sai thì kiệu đi vào khúc cụt rồi tự lùi về trước mâm, nên không có ngõ cụt (test đi hết 64 cách xoay trên bốn kiểu lật). Nấc nào nối cạnh nào là `joins`, tuyến đang nối tới đâu là `linkOf`, server, bot và hình gọi chung.
- Đá của Kẻ Lăn Đá chỉ trúng trong `boulderLane`, cũng là vùng báo; vùng báo rút theo đá bằng `tele.roll`.
- Hình ở `render/stage-kieu.ts`, kiệu, vầng và dáng đi dùng chung với tầng `fair` và trận Hồ Tinh ở `render/litter.ts`, đồ đeo ở `render/foes-pass.ts`. Vầng kiệu mỗi trạng thái khác cả hoa văn lẫn màu (chấm, mũi tên tới, vòng đứt sọc chéo, hai vòng mũi tên lùi): thêm trạng thái thì giữ luật đó cho mắt mù màu. Món trang trí khai ở `kieu.decor`, ngẫu nhiên riêng để không đổi chỗ đá che đạn. Vách núi là cụm nhiều tảng nên mượn hình bằng `lendCrag` (cắt từng tảng), không dùng `lendTall`; cỡ giữ không quá 1, không thì chỏm đá vượt mức hạ.
- Trời sáng dần theo quãng đường bằng `gfx.dawn(0..1)`, chỉ đổi số. Miệng hang cao 11 m nên chỉ hiện khi kiệu đã rời Đèo Gió, không thì che mép sân đang đánh.
- Xem riêng: `dev-stage.html?ch=4&n=2&kieu=<chặng 0..9>&dist=<m>&go=<m/giây>&mood=go|stop|back`, trong trang có `dev.rope()`, `dev.rock()`, `dev.kieu('roar')`.

### Hang Cáo (tầng `foxden`)
- **Khói hoá gà:** số ở `SMOKE`, phần dùng chung ở `shared/smoke.ts`, luật ở `server/smoke.ts`. Lư trúng đòn hay được bấm E thì 0,8 giây sau phun; vòng báo là đúng `inSmoke`, chỉ xét tâm người và quái. Lư hồi nhanh hơn khi đông người: luôn lấy giờ hồi qua `potRest`, `potReady`, đừng đọc thẳng `cd`.
- Người là gà nằm ở `MoveState.hen`, `flap`: máy mình tự đếm lúc hết và tự chỉnh đà, nên mạng trễ không giật. Tốc độ gà nhân trong `step`, đừng nhân thêm ở `pace.ts`. Gà thoát sớm ở `Game` nên mọi nút đánh, chiêu, E tự khoá; nút mới của client thì khoá thêm ở `use.ts`, `pads.ts`.
- Quái là gà: `Foe.hen`, gửi bằng `EF.HEN`. Khói thắng lợn của Circe, còn Hoá Lợn bỏ qua con đang là gà. Quái không nhắm gà (`visible` ở `foes.ts`), cả nhóm là gà thì chỉ đuổi (`tail`).
- **Chui Lỗ** (`server/puzzle-burrow.ts`): vật cản của lỗ mang cờ `Solid.hole`, chỉ gà đi lọt. Hết làm gà giữa lỗ thì bị đẩy ra một đầu. Xê lư, lỗ hay phiến thì chạy `tests/smoke.test.ts`: từ khói tới phiến phải dưới 4 giây.
- Cáo Con ở `server/vixen.ts`, Bóng Áo Trắng ở `server/singer.ts`. Bài hát gửi bằng sự kiện `fox` `song`, client chỉ vẽ dải, không tự tính lúc hát trọn.
- Điện Chín Đuôi: chỗ thả cầu, đường kiệu, chỗ trùm đậu nằm ở `floor.smoke.hall`, trận ở mục Hồ Tinh.
- Hình ở `render/stage-den.ts`, gà ở `render/hens.ts`. Cả đồ đạc gộp vào `BatchedMesh`, nên hình nào cũng phải qua `merge` (lô không trộn được hình có và không có chỉ mục). Khói vẽ dưới vùng báo đòn bằng `fadeOver`. Khung cửa của hang cũng ở đây (dầm sơn, dây thừng), `createObj` bỏ đà đá đầu lâu khi `bare`.
- Xê đồ có hộp chắn cũng đổi đường đi của quái, nên đo lại: `npx tsx tools/smoke.ts --runs 400 --size 1..2 --level 1 --seed <số mới>` (cỡ 3, 4 là 240 lượt), từng cặp cùng hạt giữa nhóm dùng lư và nhóm lờ nó. Mốc: nhanh hơn hoặc mất máu ít hơn từ 15% ở ít nhất 3 cỡ nhóm; quái là gà 8 đến 25% thời gian, người dưới 8%. `--floor` đi trọn tầng.

### Hồ Tinh, trùm cuối
- Luật ở `server/fox.ts`, số ở `FOX`, hình học của điện và tên từng bước ở `shared/fox.ts` (`hallOf`, `spot`, `DEBT`, `LITTER`). Tầng lật được: mọi chỗ tính theo ngai, không viết cứng bắc nam. Bot ở `server/botplay/fox.ts`, test ở `tests/fox.test.ts`.
- Trùm không có luật quả cầu, kiệu, khói của riêng nó: nó nghe qua `balls.aim`, `balls.rammed`, `smoke.caught`, và `fox-bride.ts` gọi `paceOf`, `crewOf`, `easeOf`, `tend` của kiệu. Sửa luật thì sửa ở file gốc, rồi đo cả tầng dùng luật đó lẫn trận này.
- Làm đúng việc thì gọi `bare(BY...)`: chỗ duy nhất làm nó hở, tự giữ luật khép 6 giây. Quả cầu chỉ rơi xuống, kiệu chỉ tới bệ, nó chỉ nhảy tới lư khi đã hở lại được, nên làm đúng luôn có thưởng.
- Nới tay: cú cầu hụt làm góc tự khớp rộng dần, hụt `ball.rapt` cú thì nó mải nhìn cầu; khói hụt thì nó nán lại lư thêm một đòn; làm đúng lần nữa trong đoạn thì hở lâu hơn; quá `crack.from` giây thì da mỏng dần, chỉ khi nhóm đã làm đúng việc.
- Nó đi bằng chân hay bay theo `leap`, không bao giờ hiện ra ở chỗ khác. Bị khống chế lúc đang bay ngang bệ hay lư thì bay nốt (`fly`), nếu không `cancel` dịch nó đi. Đứng tại chỗ chỉ xoay `turn.stand`, xoay phắt là chân trượt.
- Bóng giả là loài `singer` mang `EF.SHADOW`, đếm đòn trúng chứ không đếm máu. Đừng cho nó vào số quái hạ.
- **Con cọp** ở `server/fox-tiger.ts`, tách rời: trùm chỉ gọi `start`, `tick`, `pin`, `burn`, `roar`, `won`, `clear`. Cả cảnh là một danh sách việc có giờ, mỗi bước một tin `debt` mang giờ gốc, nên vào lại giữa cảnh là thấy đúng chỗ. Lúc cả nhóm là gà thì trùm mang `ward`: không ai đánh được thì nó cũng không mất máu. Cọp mang `immune`, `ward`, `hold`, `air` nên không phải trùm và không chắn gì.
- Ba số phận phải lệch nhau dưới 15% thời gian: chỉnh `FOX.debt` (`fang`, `cloak`, `daze`, `ally`), đừng chỉnh máu trùm.
- Camera: `foxShot` ở `main.ts`, `hallWatch` ở `boss-cam.ts`. Nó nhảy thì khung giữ sẵn hai đầu cú nhảy tới lúc vùng báo mờ hẳn (`HallView.span`): máy lia theo thì sọc báo và vằn cọp lướt ngang màn hình, bị tính là nháy.
- Hình ở `render/stage-hall.ts`, mỗi thứ là hàm của giờ bắt đầu. Kiệu là `Litter` và `Ride` ở `render/litter.ts`, chung với đèo: vầng xanh là đi, hồng là bị níu. Cọp đồng minh sáng ấm hơn và có vòng vàng dưới chân: bỏ đi là lẫn với trùm khoác da. Lông cọp sáng quá thì vằn lướt ngang bị tính là nháy.
- Đổi số thì chạy `npx tsx tools/fox.ts --runs 40 --size 1..4 --level 0|1|2 --seed <số mới>`, chỉnh trên một bộ hạt rồi lấy số cuối trên bộ khác, và `--tactic body` để so với nhóm chỉ đánh thân. Mốc như Mộc Tinh, thêm: mỗi đoạn có hở ở từ 90% số lượt. Cột `nhảy` là quãng xa nhất nó dời trong một nhịp, quá 1 m là có lỗi dịch chỗ.

## Thử
- `?thu=c<chương>:<tầng>` vào thẳng tầng đó, kể cả chương còn ẩn; chỉ ở chơi một mình và chung màn hình. Chương 3, 4 thêm được số phận con cọp: `?thu=c3:3:slain`, `?thu=c4:1:none` (chưa từng gặp); chương 4 không ghi gì thì là đã cứu. `dev-stage.html?ch=3&n=1`, `tools/balance.ts --chapter 3`.
- Nhóm thử mỗi người một máy: `DUNGEON_THU=c3:1 pnpm dev` (hay `pnpm start`), mọi phòng của server đó vào thẳng tầng ấy. Bản Cloudflare không có đường này.
- `npx tsx tools/balance.ts --runs 40 --size 1..4 --level 1`: bot chơi cả lượt, in tỉ lệ thắng, thời gian, đóng góp từng class. Đổi số trong `config.ts` thì chạy lại. Không cờ thì chỉ xoay bốn tướng đợt 1 (để so mốc cũ); `--all` xoay đủ tướng và in tỉ lệ thắng một mình của từng tướng, và của nhóm có, không có từng tướng. Chỉnh trên một bộ hạt, chốt bằng `--seed` chưa dùng. `--vote saved|slain` ép số phận con cọp. `--with <id>`: đội nào cũng có tướng đó; so với bốn tướng cũ đo cùng cờ này (một mình 30 đến 100%, ba người 85 đến 100%), đừng so với đội xoay vòng. Tướng thắng ít thì xem bot chơi đúng chưa trước khi tăng số.
- `/dungeon/?thu=<blind|coffin|mimic|illusion|senses|veil|realms>` rồi chơi một mình: ép một trò. Quan tài và kẻ giả dạng cần từ 2 người. `thu=<relics|whisper|win|lose>`: xuống tầng 1 hai giây rồi nhảy tới màn đó.
- `/dungeon/dev-stage.html`, `dev-actors.html`, `dev-ui.html`, `dev-camp.html`: xem riêng cảnh, nhân vật và hiệu ứng, giao diện, các khu trại. `window.__game` trong trang chơi mở mọi phần cho máy thử.

## Ngân sách
60 FPS ở 1600x900 mức `high` với 4 người và 24 quái. Dưới 160 draw call, dưới 350 nghìn tam giác tính cả bóng. Quái dưới 2.500 tam giác, quái đeo thêm đồ (chương 2, 3) dưới 4.300 cả con, trùm dưới 6.000, anh hùng dưới 12.000, đồ tương tác dưới 1.800, di vật dưới 900. GLB tải từ menu tới tầng 1 dưới 4 MB.
