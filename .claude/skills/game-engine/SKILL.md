---
name: game-engine
description: Dùng và sửa engine đồ hoạ của Game Hub (packages/core/src/render, lớp vẽ trên three.js) - dựng cảnh cho game mới, thêm map, ánh sáng, ngày đêm, sương, vệt nắng, quầng đèn, cỏ, sàn bóng, nước soi, mức đồ hoạ, và giữ trang chạy nhanh. Có mẫu cảnh chạy ngay và công cụ soi mọi cảnh (chụp ba mức, gom lỗi WebGL, so với bản cũ, đo ms từng lớp, từng vật, lần đầu mở trang). Nạp khi người dùng nói "làm game mới", "dựng cảnh", "thêm map", "cảnh nhìn phẳng", "nhợt", "tối quá", "đồ hoạ đẹp hơn", "thêm sương, nắng, đêm", "game giật", "nóng máy", "máy yếu chạy không nổi", "mở trang bị đứng", "đồ hiện ra trễ", "mất hình", hay sửa file ở render/; nạp kèm surgical-coding khi sửa code. Use for three.js scenes, lighting, post-processing, shaders, quality presets and frame time in this repo. Không dùng cho hiệu ứng đòn đánh, hoạt hình (game-vfx), dựng model (blender-model), luật và cảm giác chơi (game-keywords).
---

# Engine đồ hoạ

Engine ở đây là **lớp vẽ**: nhận `scene` và `camera` của three.js rồi lo mọi thứ từ đó tới màn hình. Bày đồ, luật chơi, vật lý, AI là việc của game; mạng, tiếng, cảm ứng ở phần khác của core. Bốn game và sảnh đều vẽ qua `createPipeline` (`packages/core/src/render/pipeline.ts`), trang 3D mới cũng vậy. Tự tạo `WebGLRenderer`, `EffectComposer` hay gọi `renderer.render` là mất cột trái của bảng này.

| Gọi `createPipeline` là có | Phải khai mới có |
|---|---|
| Nạp shader ngầm: trang không đứng chờ | Quầng đèn, vệt nắng, sương là là (`air`) |
| Tụt khung thì tự giảm độ phân giải rồi phóng nét lại | Sàn bóng, sàn ướt (`gloss`), nước soi cảnh (`assets/water.ts` của skill này) |
| Che khuất, ánh sáng dội, bóng của đèn, bloom, khử răng cưa, theo từng mức | Cỏ (`buildGrass`), lá cho nắng xuyên (`LEAFY`), bóng mây (`CLOUD`) |
| Máy thu hồi GPU thì tự dựng lại, hoặc báo người chơi | Ánh sáng trời (`createEnvMap`), độ tươi của màu (`vivid`) |
| Rung, giật camera (`pipe.shaker`), ánh chớp và sóng ép (`pipe.flare`): không có cú nào thì không tốn gì | Bảng khoảnh khắc (`createJuice`): camera, chớp, nhạc cùng phản ứng với một cú |
| | Gộp khung cho hết răng cưa (`taa`), nhoè chuyển động (`shutter`), bóng thật của đuốc (`ao.maps`), ở `high` và `ultra` |
| | Bóng nắng hai tầng (`farSun`), mắt quen sáng tối (`eye`), ánh sáng trời chuyển vùng (`SkyBlend`) |

| Việc | Đọc |
|---|---|
| Game mới, cảnh mới, map mới | mục Cảnh mới |
| Cảnh có rồi mà chưa đẹp; muốn thêm một thứ ở cột phải | mục Làm đẹp, rồi [references/look.md](references/look.md) |
| Chậm, giật, đứng trang, đồ hiện trễ | [references/speed.md](references/speed.md) |
| Sửa file trong `render/` | mục Sửa engine, và `packages/core/CLAUDE.md` mục Đồ hoạ |

## Cảnh mới
1. **Duyệt ý tưởng trước**: bản một trang theo skill `game-keywords`, rồi khung thư mục theo mục "Thêm game" ở `CLAUDE.md` gốc và `pnpm install`. Thêm map cho game có sẵn thì bỏ bước này và bước 2.
2. **Chép mẫu**, chạy ở gốc repo:
   ```bash
   ID=<id>; A=.claude/skills/game-engine/assets; mkdir -p games/$ID/client/src/render
   cp $A/gfx.ts games/$ID/client/src/render/ && cp $A/dev-stage.ts games/$ID/client/src/ && sed "s#/games/ID/#/games/$ID/#" $A/dev-stage.html > games/$ID/dev-stage.html
   ```
   Mở `/games/<id>/dev-stage.html?mood=day|dusk|night&q=low|medium|high` (địa chỉ ngắn `/<id>/...` chỉ chạy khi game đã có `index.html`). Mẫu có đủ trời, nắng, sương, cỏ, sàn bóng, đèn và đã đúng ở cả ba mức: thay dần từng thứ, đừng viết lại từ đầu. Có suối, hồ, vũng thì chép thêm `$A/water.ts` vào cạnh `gfx.ts`.
3. **Ánh sáng trước, model sau.** Giữ khối xám, chỉnh bảng `MOODS` tới khi ảnh đọc được ngay đâu là người chơi, lối đi, nền. Model đẹp đặt dưới ánh sáng phẳng vẫn phẳng.
4. **Thay từng nhóm đồ**: model theo skill `blender-model`. Món đơn giản thì dựng bằng `box`, `cyl`, `blob`, `place`, `merge` ở `packages/core/src/render/geometry.ts`. Đồ đứng yên gộp một lưới, đồ lặp lại thì `InstancedMesh`. Mỗi món một `rng(<số riêng>)`: dùng chung một bộ số ngẫu nhiên thì thêm món này là món kia đổi dáng. Xong mỗi nhóm chạy công cụ soi một lần, để biết ngay nhóm nào làm chậm hay làm hỏng hình.
5. **Nối vào trang thật**:
   - Gọi `setQuality` một lần lúc khởi động. Mỗi khung `adapt()` rồi `render(dt)`. Nghe `resize`.
   - Màn tải: bày cảnh, đặt đèn và camera đúng chỗ, rồi `await pipe.settle({ all: true, progress })`. Gọi sớm hơn là mồi nhầm bản shader.
   - Đồ chưa có trong cảnh lúc đó (món sẽ cầm, nơi sắp tới) thì đưa cho `pipe.guest(...)`, không thì lúc xuất hiện nó hiện trễ.
   - Người chơi bấm chọn mức thì `setQuality(q, true)`. Để Tự động thì hỏi `pipe.suggest()` khoảng 2 giây một lần.
6. **Hiệu ứng, chuyển động**: skill `game-vfx`, khi cảnh đã ổn. Cú mạnh thì gọi `juice.fire`: `packages/core/CLAUDE.md`, mục Khoảnh khắc.
7. **Âm thanh của cảnh**: nhạc và tiếng nền, skill `game-audio`.
8. **Nghiệm thu** theo bảng dưới, rồi thêm một hai cảnh tiêu biểu của game vào `SCENES` trong `scripts/scenes.mjs`: lần sau ai sửa engine sẽ không bỏ sót game này.

## Làm đẹp cảnh đang có
1. Chụp hiện trạng ở mọi mức, mở ảnh ra xem.
2. Viết một câu: lỗi nặng nhất là gì (phẳng, nhợt, chìm, rối). Tra bảng "Nhìn thấy gì thì chỉnh gì" ở look.md. Thêm hiệu ứng khi ánh sáng gốc còn sai chỉ làm cảnh rối hơn.
3. Đổi **một** thứ, chụp lại đúng lệnh cũ, đặt cạnh nhau. Các số cùng làm một việc (nắng, ánh sáng trời, sương) tính là một thứ. Không hơn rõ thì bỏ đi: thứ nào cũng tốn thời gian vẽ.
4. Xem lại `medium` và `low`: phần lớn lớp đẹp tắt ở đó, cảnh vẫn phải đọc được.

## Sửa engine
Một dòng ở đây đổi hình của cả bốn game và sảnh, nên luôn so với bản chưa sửa.
1. Chỉ đưa vào core thứ ít nhất hai game cần. Khác nhau thì nhận tham số, đừng rẽ nhánh theo tên game.
2. Dựng bản chưa sửa ở cổng khác (đã commit thì thay `HEAD` bằng `main`):
   ```bash
   mkdir -p /tmp/cu && git archive HEAD | tar -x -C /tmp/cu && (cd /tmp/cu && pnpm install --offline --frozen-lockfile)
   (cd /tmp/cu && PORT=5241 SERVER_PORT=5242 NO_HMR=1 pnpm exec vite --bypass-lock)      # chạy nền, xong việc thì tắt đúng PID này
   ```
3. Chạy hai lượt soi: `--old http://127.0.0.1:5241` trên Chrome, rồi `--engine webkit`. WebKit báo những lỗi mà Chrome bỏ qua.
4. `typecheck` và `test` ở core và bốn game, `typecheck` ở sảnh. Đổi hàm mà mẫu ở `assets/` đang gọi thì sửa luôn mẫu rồi chạy thử: mẫu không thuộc gói nào nên không lệnh nào báo nó hỏng.
5. Shader mới hay viết lại thì nhờ người dùng mở thử trên iPhone thật. GPU iPhone từng sập vì một shader (issue #35). WebKit trên máy Mac và iPhone ảo của Xcode đều chạy bằng GPU của máy Mac nên không bắt được loại lỗi này.

## Công cụ soi
Cần vite đang chạy (`PORT=5231 SERVER_PORT=5232 NO_HMR=1 pnpm exec vite --bypass-lock` nếu cổng thường có người dùng). Không đụng code game. Đồng hồ và số ngẫu nhiên bị khoá nên cùng code thì ra cùng hình.
```bash
S=.claude/skills/game-engine/scripts/scenes.mjs
node $S http://127.0.0.1:5231 /tmp/soi --only dungeon                                  # chụp ba mức, gom lỗi, đếm lệnh vẽ
node $S http://127.0.0.1:5231 /tmp/soi --only thu --add 'thu=/games/<id>/dev-stage.html?mood=night&q={q}'   # trang chưa có trong danh sách
node $S http://127.0.0.1:5231 /tmp/soi --levels high --cost --size 1920x1080           # ms mỗi khung
node $S http://127.0.0.1:5231 /tmp/soi --only dungeon/3 --setup 'const r = dev.floor.rooms.find((o) => o.kind === "boss"); dev.reveal(r.id, true); dev.go((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2)'   # tới phòng trùm rồi mới chụp
```
Ra `<mức>.jpg` là tấm ghép (có `--old` thì xếp cặp cũ và mới), `<mức>/<cảnh>.png` là ảnh đúng cỡ, và `so.json`; thoát mã 1 khi có cảnh lỗi. Các phép đo `--layers`, `--parts`, `--open` ở speed.md.

Cảnh có sẵn chỉ nhìn chỗ xuất phát, chưa có quái hay hiệu ứng. Soi chỗ khác thì `--add` địa chỉ có tham số, hoặc `--setup` gọi hàm của trang:

| Trang | Chọn chỗ nhìn |
|---|---|
| Câu Cá `/fishing/dev-world.html` | `v=dock\|back\|shop\|fire\|bay\|iso`, hoặc `p=x,y,z` (đứng) và `a=x,y,z` (nhìn); `h=` giờ, `w=` thời tiết |
| Prop Hunt `/prop-hunt/preview.html` | `map=`, `x=`, `z=`, `yaw=`, `pitch=`, `dist=` |
| Hầm Ngục `/dungeon/dev-stage.html` | `n=1` tới `3`, rồi `--setup` với `dev.floor.rooms`, `dev.reveal`, `dev.go`. Trại ở `dev-camp.html`, quái và chiêu ở `dev-actors.html` |
| Đường Về `/homebound/dev-stage.html` | `go=camp\|core\|old\|swamp\|turtle`, hoặc `cam=x,y,z,x,y,z`; `clock=`, `storm=`. Trong tàu: `dev-ship.html?bar=0&play=0.6` |
| Sảnh `/apps/hub/dev-sea.html` | `shot=1`, `night=1`, `focus=<id game>` |

Phải **mở ảnh ra xem**, rồi phóng to ảnh đúng cỡ ở mặt nước, sàn bóng và phía xa: sọc, lấm tấm không báo lỗi và không thấy được trên tấm ghép.

## Nghiệm thu
| Kiểm | Đạt khi |
|---|---|
| Không lỗi | Soi thoát mã 0 ở mọi mức, trên Chrome và `--engine webkit` |
| Đọc được | Ảnh ở `low` vẫn thấy người chơi, lối đi, chỗ nguy hiểm, và nước vẫn ra nước, dù không còn bloom, quầng, cỏ, phản chiếu |
| Nhanh | `--cost` nằm trong ngân sách ở speed.md; `--old` không cảnh nào chậm đi mà không có lý do |
| Mở trang không đứng | `--open`: lần dài nhất dưới 300 ms |
| Không hiện trễ | Vào trận ở trang game thật, gõ `document.querySelector('canvas').pipe.pending` vào console ra 0. Trang xem cảnh thì công cụ soi tự kiểm |
| Chạy trên máy thật | Chơi thử trang game thật, không chỉ trang xem cảnh |

## Dễ sai nhất
- **Đổi số đèn giữa trận**: thêm, gỡ, hay đổi `visible` của đèn làm mọi vật liệu cần shader khác, hình đứng tới 3 giây. Tạo đủ đèn từ đầu, tắt bằng `intensity = 0`. Đổi `scene.fog` hay `scene.environment` giữa có và không cũng vậy.
- **Thứ tự vá vật liệu**: `onBeforeCompile` của game, rồi `vivid`, rồi `gloss`. `clone()` không chép phần vá.
- **Vật liệu tự viết** ghi màu tuyến tính, sáng quá 1 cũng được. Đừng nén sáng, đừng đổi sang sRGB: bước cuối của engine làm việc đó.
- **Trời** vẽ sau cùng ở mặt cắt xa như trong mẫu. Vẽ trước là tô cả màn hình hai lần.
- **Đèn phụ không có thân đèn** mà quên `light.userData.halo = 0` thì giữa không trung có một quầng sáng vô cớ.
- **Đọc mức đang chạy** ở `pipe.level`, `pipe.preset`, không đọc mức người chơi chọn: sau sự cố engine tự chạy mức thấp hơn.
- **Chỉ xem ở mức cao trên máy mạnh.** Máy yếu chạy ở `medium`, `low`, và ảnh tĩnh không cho thấy vật nhấp nháy khi camera đi: mở trang mà nhìn.

## Khi trả lời
Đưa ảnh trước và sau của cùng một lệnh, số trước và sau, những mức và trình duyệt đã xem. Chưa thử trên điện thoại thật thì nói ra.
