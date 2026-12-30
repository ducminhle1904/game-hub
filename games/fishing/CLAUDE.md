# Vịnh Hoàng Hôn: game câu cá góc nhìn thứ nhất

Chơi một mình chạy hoàn toàn ở trình duyệt, không cần server. Chơi chung 2 đến 4 người trên một đảo thì qua server của `server/`. Lệnh và quy ước chung ở `CLAUDE.md` gốc, đồ hoạ và toán dùng chung ở `packages/core`. Các lệnh dưới đây chạy từ `games/fishing`.

## Lệnh
- `pnpm dev` ở gốc repo, mở http://localhost:5180/fishing/. `pnpm test`, `pnpm typecheck`.
- Model: thêm vào `packages/assets/tools/polypizza-list.mjs` rồi chạy `pnpm --filter @hub/assets polypizza`.
- Máy chơi thử bằng chuột và phím thật (Chrome, có GPU), ảnh ra `shots/play/`. Chạy server riêng không HMR để trang không tự tải lại giữa chừng:
  `PORT=5201 NO_HMR=1 pnpm exec vite --bypass-lock` (ở gốc repo) rồi `node tools/play.mjs <kịch bản>`. Chạy `perf` và `isles` một mình (có đo FPS), các kịch bản khác chạy song song được: `fish` (thêm `<cổng> <đảo> <giờ> <cần>`), `island`, `gear`, `sail`, `save`, `tutor` (người mới theo hướng dẫn), `legend <cổng> <đảo>` (trận huyền thoại tới đoạn kết).
- Máy chơi trên điện thoại cầm ngang, chỉ bằng chạm (giả lập iPhone), ảnh ra `shots/touch/`: hai server như mục chơi chung ở dưới, rồi `node tools/touch.mjs <kịch bản> 5201`. Chơi thật: `tutor` (người mới), `boat`, `menus`, `duo`, `jobs`, `crate`, `ride` (gõ mã, đi nhờ thuyền), `bossfrost`, `bossember`, `bossruins`. Quét chồng lấn, tràn, nút dưới 44px và chữ còn nhắc phím ở bốn cỡ màn: `fit`, `fitfight`, `fitmenu`, `fitduo`, `fitsea`, `fitsquid`, `fitboss` (lời nhắc của ba trùm đảo xa), `crowd` (nhiều việc nhất cùng lúc), `votefight` (phiếu giữa trận), `shouts`, `shoutfight` và `shoutpanel` (mọi chữ lớn lúc chật, lúc bận tay, lúc mở bảng). `ENGINE=webkit` chạy bằng WebKit (`npx playwright-core install webkit` một lần). Mỗi cái chừng một phút, chạy song song 4 cái được, thoát mã 1 khi có mục hỏng.
- Máy chơi chung: 2 đến 4 trình duyệt, máy khách qua proxy trễ. `COOP_DEV=1 PORT=5202 pnpm --filter @hub/server start` và `PORT=5201 SERVER_PORT=5202 NO_HMR=1 pnpm exec vite --bypass-lock` (ở gốc repo), rồi `node tools/duo.mjs 5201 60 [see share scoop chum giant giantfrost giantember giantruins boat net solo order relay crate cratedrop ring chest pot gift]`, mỗi đợt 3 kịch bản. `perf` và `perfjob` (đang có việc chung) chạy một mình. `COOP_DEV` bật lệnh chat `/muc` (gọi trùm của đảo), `/viec rush|relay|crate|ring|chest` (mở việc), `/don` (xong đơn), `/noi` (nguội nồi).
- Chụp một trang: `node tools/shot.mjs shots/x.png '/dev-world.html?v=dock'` (cần `pnpm dev` đang chạy). Trang xem thử: `gallery.html`, `dev-world.html`, `dev-rig.html`, `dev-ui.html`, `dev-coop-ui.html`, `dev-crew.html`.

## Quy ước
- Mét, giây; Y hướng lên, mặt nước y = 0, bắc = -Z.
- `yaw` dương = quay TRÁI, hướng tới = (-sin yaw, -cos yaw). `heading` của cá: tiến theo (sin h, -cos h). `steer`, `pull`, `angle` trong trận: dương = phải.
- `src/contracts.ts` là hợp đồng giữa các module, `src/sim/island.ts` là bố cục đảo và công thức sóng. Shader nước phải dùng đúng `WAVES`.
- Mỗi lúc chỉ có một đảo, đặt ở gốc toạ độ. Đổi đảo: `setIsle(id)` → `world.rebuild()` → tạo lại `school`. `POI`, `DECKS`, `OBSTACLES`, `heightAt` luôn nói về đảo hiện tại, đừng chép ra biến riêng lúc import.
- Mọi đảo dùng chung đầu cầu (bờ cách tâm 8 m ở phía bắc) và vị trí sạp, mèo, bến thuyền. Cảnh riêng nằm ở `src/world/isles/`, đồ dùng chung ở `src/world/kit.ts`.
- Đổi `SaveData` thì `loadSave` phải đọc được mọi bản cũ, kèm test.
- `src/ui/cue.ts` là nguồn duy nhất cho việc mỗi tay phải làm trong trận. Lời nhắc phải gọi đúng nút thật (chuột trái, `A` `D` `S`); rê chuột không bao giờ được tác động gì trong trận.
- `src/sim/` là logic thuần: không three.js, không DOM, ngẫu nhiên qua `rng` truyền vào.
- Hình mẫu là Pirate Kit của Quaternius: khối đầy, mép bo, màu ấm. Model lấy của Quaternius (CC0); không có món cần thì dựng bằng Blender trong `packages/assets/tools/heroes/`.
- Cây, bụi, cỏ, đá đi qua `world/flora.ts` (BatchedMesh, ba bậc chi tiết theo khoảng cách). Đồ khác đặt bằng `kit.prop`, tự gộp vào lưới tĩnh. `SLIM` trong `kit.ts` rút bớt tam giác: đừng rút món ở sát mắt người chơi như cọc, ván, thùng trên cầu.
- Đèn đặt bằng `kit.lamp`, `kit.lampPost`: ánh sáng đêm tính trong shader (`world/lamps.ts`, tối đa 20 đèn mỗi đảo), không thêm PointLight.
- Số đèn trong cảnh không được đổi, kể cả lúc đảo ẩn: đổi là mọi vật liệu biên dịch lại. Đảo mới phải qua `warm()` trong `main.ts`: giữ hình cũ tới khi đủ shader; kịch bản `duo` của `touch.mjs` đếm vật hiện trễ. Cá sẽ khoe trên tay đưa trước cho `gfx.guest`.
- `rand` của kit quyết định vị trí và vật cản, mọi máy trong phòng phải ra giống nhau: bỏ hay thay một món thì rút bù bằng `kit.burn`, trang trí mới dùng nguồn riêng.
- Cỏ thấp phủ đất ở `world/meadow.ts` (`buildGrass` của core, dựng lại theo đảo, phần vẽ theo `ATMOS.grass`); bụi cỏ to vẫn ở `flora.ts`.
- Quầng đèn đêm, bóng mây, vệt nắng nối ở `gfx.ts`; quầng lấy từ `HALOS` của `world/lamps.ts`. Lá xuyên sáng (`LEAFY`) chỉ ăn phần màu ngả xanh (`vLeaf` ở `veg.ts`).
- Gợn nhỏ trên nước (`ripple`, `gust` ở `water.ts`): trong 12 m quanh máy phải gần như phẳng, không thì mất bóng cá (có bản làm cá khó thấy hơn tới 8 lần). Sửa mặt nước thì so `dev-world.html?v=dock` có và không có `&fish=1` ở 7h, 12h, 18h. Gió chỉ lệch màu trời, đừng lệch tia `mirror`: đĩa trăng sẽ thành mảng trắng.
- `update()` không cấp phát mỗi khung; mọi thứ phải đúng với dt từ 1/144 đến 1/20.

## Cảm ứng
- `src/touch.ts` dựng cần ảo và nút, `src/stick.ts` đổi độ lệch cần thành đi, lái, ghìm. Phím, chuột và nút gọi chung hàm hành động trong `main.ts` (`press`, `letGo`, `twitch`…): thêm hành động thì thêm hàm, đừng giả sự kiện phím.
- `deeds()` là mọi việc của phím E, việc đứng đầu là việc phím E làm; `coopDeeds()` là việc của F, T, C, G. Thêm việc mới vào đó thì cảm ứng tự có nút.
- Lời có nhắc phím hay chuột phải có bản cảm ứng: chuỗi thì dùng `Words` và `put()`, HTML thì `both()`, `<kbd>` tự ẩn. CSS chọn bản để hiện nên đổi giữa chừng là chữ đổi theo.
- Nút DOM bấm được lúc đang chơi thì gắn bằng `onTap()`, không dùng `onclick`: khi có ngón khác đang giữ, trình duyệt không sinh click.
- `src/touch-fit.ts` bớt dòng thông báo, thẻ, chat khi chúng gặp nút hay bảng: thêm khối mới vào HUD thì ghi nó vào `FIXED`. Chữ lớn (`ui.shout`, bảng tên đảo) tự tìm chỗ trống ở đó, tránh mọi thứ trong `SOLID`, bảng phủ kín thì ẩn: thêm bảng mới thì ghi vào `SOLID`.
- `src/touch.css` nạp sau cùng: phần `html[data-input=touch]` xếp HUD, phần `max-height: 500px` xếp các màn. Sửa bố cục thì chạy lại các kịch bản `fit*`.

## Biển và trời
Hiện tượng và hành vi theo đời thật, hình khối vẫn mềm và tươi. Con số vật lý, sinh học có nguồn ghi ngay trong chú thích.
- `sim/astro.ts` tính hướng mặt trời, trăng, tuần trăng (chu kỳ 8 ngày game) từ `env.hour` và `env.day`. Đảo ở nam bán cầu để mặt trời và trăng đi qua phía bắc, tức trước mặt người câu: đổi vĩ độ là mất vệt trăng trước cầu.
- `world/skylight.ts` (`SKY_GLSL`, `skyLight(d)`) là công thức màu trời duy nhất, vòm trời và phản chiếu trên nước cùng gọi. `ATMOS` là nơi đọc hướng nắng, trăng, độ tối.
- Vật chìm nào cũng phải đi qua `sink()` của `world/undersea.ts`, không thì không ngả màu theo độ sâu.
- `sim/habitat.ts` trả chỗ san hô, hải quỳ, đá, cỏ biển, tất định theo đảo: `world/reef.ts` dựng hình ở đó và `sim/habits.ts` đưa cá về đó. Lối sống từng loài sửa ở `habits.ts`, kèm test.
- Hành vi cá không được đổi thời gian chờ cắn quá 15%, và đứng ở đầu cầu luôn phải thấy cá.
- Cá mồi, hải âu, cá heo, rùa chạy riêng từng máy, chỉ để ngắm: đừng gắn luật chơi vào chúng.
- Thử một giờ khác thì đặt `game.env.hour`, `clock.hour` không tồn tại nên gán vào không có tác dụng.

## Chơi chung
- `shared/coop.ts` là hợp đồng tin nhắn và số cân bằng, `src/coop/contracts.ts` là hợp đồng giữa các phần ở trình duyệt.
- Mỗi đảo một trùm (`GIANTS` ở `shared/coop.ts`): vịnh Mực, băng Kỳ Lân (`freeze`), lửa Cua (`heat`), phế tích Rùa (`turn`). Luật và số đòn ở `sim/giant.ts`, khung chung cho cả bốn; lời nhắc theo vai ở `coop/ui.ts`; hình mỗi con một file `coop/view-*.ts` theo `coop/boss.ts`. Sửa luật thì chạy `tests/giant.test.ts` và phần mực của `tests/coop-sim.test.ts` (bot đo thời lượng). Tên trùm được chép lại ở `apps/hub/ui/account.ts`.
- Server giữ đảo, giờ, đàn cá, chuỗi cá, trùm và phiếu đi đảo. Máy người chơi giữ vị trí, trận kéo cá, thuyền và save của mình, để không trễ và để tiến độ không phụ thuộc server.
- `main.ts` dùng một đường code cho cả hai chế độ: `coop.school` có cùng giao diện `School` với `createSchool()`. Chỗ khác nhau thì hỏi `coop.on`.
- `isle` là đảo đang đứng, `save.isle` là đảo để quay về khi chơi một mình. Khách chưa có hải đồ vẫn theo phòng nhưng `save.isle` không đổi.
- Một server chạy nhiều phòng ở các đảo khác nhau trong khi `setIsle` là biến toàn cục: mọi lời gọi mô phỏng ở `server/room.ts` phải nằm trong `withIsle`.
- Nhiệm vụ chung (đơn hàng, việc bất chợt, nồi canh, tặng cá) chỉ có khi từ 2 người online: luật ở `sim/missions.ts` (server chạy, thuần), số cân bằng ở `shared/coop.ts`. Cá tặng hay góp nồi chỉ rời xô khi server xác nhận bằng sự kiện.
- Kho báu: server chỉ biết vật cản là các điểm chính, không biết đá, cây do `world/` bày. Đổi cảnh đảo thì loang lại bằng `canStand` trên bản dev (`window.game.obstacles`) và ghi chỗ bị chắn vào `BLOCKED` của `missions.ts`.
- Trong phòng thì tạm dừng không dừng thế giới và không làm chậm thời gian.
- Rớt mạng: server giữ chỗ `AWAY` giây, máy người chơi chờ nối lại `GIVE_UP` giây rồi về chơi một mình. Cả hai ở `shared/coop.ts`, `GIVE_UP` tính theo `AWAY`.

## Ngân sách
60 FPS ở 1080p, dưới 110 draw call, tải lần đầu dưới 10 MB. Tam giác mỗi khung ở mức high: dưới 260 nghìn (đã gồm cỏ). Bóng đổ vẽ lại mỗi 8 khung nên phải lấy số lớn nhất của nhiều khung. Đo ở `dev-world.html` bằng `peak()`: đảo phế tích nhìn về đảo 221 nghìn, vịnh 218 nghìn; mức medium 183 nghìn, low 144 nghìn (góc nhìn về đảo ở vịnh). Chưa đo lại cảnh 4 người cộng mực.

## Lưu ý
- `window.game` và tín hiệu `document.title === 'ready'` (`?test`) chỉ có ở bản dev. Thử bản build thì thao tác qua giao diện.
- Mở server Vite thứ hai (cả `vite` lẫn `vite preview`) phải thêm `--bypass-lock`, không thì Vite từ chối chạy.
- Tắt server thử bằng đúng PID của mình, đừng `pkill vite`: người dùng hoặc worker khác có thể đang chạy server.
- Model lá cây dùng texture alpha không gộp được sang màu đỉnh: chọn model khác.
- Đổi số liệu cá, cần hay trận câu thì chạy lại test: bot đo tỉ lệ thắng và thời lượng từng loài.
