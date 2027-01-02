# Game Hub

Nhiều game low poly chạy trên trình duyệt, chung một site, một server và một bộ core. TypeScript ESM, three.js (WebGL2), Vite, không framework. Chữ trong game và chú thích code viết bằng tiếng Việt.

## Bản đồ
| Thư mục | Là gì |
|---|---|
| `games/<id>/` | Một game: luật, cảnh, UI, test. Có `CLAUDE.md` riêng, đọc trước khi sửa |
| `packages/core/` | Thứ nhiều game cùng dùng: đồ hoạ, nạp model, âm thanh, UI, mạng, phòng. Có `CLAUDE.md` riêng |
| `packages/assets/` | Model, âm thanh và script dựng chúng. Ra địa chỉ `/models/...`, `/sfx/...` |
| `apps/hub/` | Trang sảnh: biển 3D mỗi game một đảo, phòng đang mở, hồ sơ, thành tích. Tự liệt kê `games/*/game.json` |
| `apps/pad/` | Trang tay cầm điện thoại `/pad/`, trang đo `/pad/dev-screen.html` (chỉ bản dev), tự kiểm `tools/check.mjs` |
| `apps/server/` | Bản chạy ở máy, một tiến trình Node: phục vụ `dist/` và WebSocket `/ws/<id>` |
| `apps/cloud/` | Bản trên Cloudflare: phòng chơi, tài khoản, lưu tiến độ. Có `CLAUDE.md` riêng, cách deploy ở `docs/DEPLOY.md` |

Chiều phụ thuộc: `games` → `core`, `assets`. Core không import từ `games/`, game không import từ game khác.

## Lệnh (ở gốc repo)
- `pnpm dev`: Vite 5180 + server 5181, tự nạp lại. `pnpm play`: build rồi chơi ở 5181.
- Kiểm tra đúng gói vừa sửa: `pnpm --filter @hub/<fishing|prop-hunt|dungeon|homebound|core|cloud|server|hub> typecheck`, thêm `test` với sáu gói đầu. Sửa core thì chạy cả bốn game.
- Chạy song song bản đang mở: đặt `PORT` và `SERVER_PORT` khác, `NO_HMR=1 pnpm exec vite --bypass-lock` nếu máy chơi thử. Tắt bằng đúng PID, đừng `pkill`: người dùng hoặc worker khác có thể đang chơi.
- `pnpm build` ghi đè `dist/` mà server đang phục vụ. Có người đang chơi thì đừng build.
- Claude Code có hook `.claude/hooks/test-before-git.mjs`: gặp `git commit` / `git push` thì chạy `pnpm test` ở checkout của lệnh đó và chặn nếu hỏng; nội dung đã xanh không chạy lại.

## Quy ước
- **Mỗi game một trang riêng.** Game chạy ngay khi import và không có đường dọn dẹp, nên chuyển game là tải trang mới, đừng gộp thành một trang.
- HTML của game trỏ script bằng đường dẫn tuyệt đối `/games/<id>/...`; `vite.config.ts` đổi địa chỉ thành `/<id>/`.
- Import core kèm đuôi file: `@hub/core/math.ts`. Core không cần build.
- Phiên bản thư viện dùng chung ghi ở `catalog` trong `pnpm-workspace.yaml`, package ghi `"catalog:"`.
- Khoá localStorage, sessionStorage phải có tên game: mọi game chung một origin.
- GLB, mp3, `kits.json`, `kaykit.json`, `polypizza.json`, `CREDITS.md` là file máy sinh, không sửa tay.
- Chỉnh cảm giác chơi, lên ý tưởng hay viết mô tả game: dùng skill `game-keywords`.
- Làm hay sửa hiệu ứng, chuyển động của nhân vật, quái, đồ vật: dùng skill `game-vfx`. Quay từng khung và đo: `.claude/skills/game-vfx/scripts/film.mjs`.
- Tìm, tự tạo, chỉnh hay lắp nhạc và tiếng động: dùng skill `game-audio`. Quái, trùm, chiêu, màn mới thì làm tiếng cùng lúc. Tìm và tải CC0, đo file, thu tiếng thật qua bàn trộn, trang nghe thử: `.claude/skills/game-audio/scripts/`.
- Dựng cảnh, ánh sáng, mức đồ hoạ, tốc độ vẽ, hay sửa `packages/core/src/render/`: dùng skill `game-engine`. Soi mọi cảnh, so với bản cũ, đo ms: `.claude/skills/game-engine/scripts/scenes.mjs`.
- Trình bày đề xuất, bản đánh giá, kế hoạch cho người duyệt: dùng skill `visual-brief`, ra một file HTML nhiều hình ít chữ.

## Bẫy khi vẽ
- `InstancedMesh` mà mọi ô khởi đầu ở cỡ 0: three tính khối bao rỗng một lần rồi cắt bỏ mãi, vật không bao giờ hiện. Tắt `frustumCulled`, hoặc đặt sẵn `boundingSphere` như `games/dungeon/client/src/render/stage-grid.ts`.
- Đổi `material.transparent` lúc đang chạy phải đặt `needsUpdate = true`, không thì hình vẫn đặc. Việc đó biên dịch lại shader, nên giữa trận thì đổi giữa hai vật liệu đã mồi sẵn như `ghost` ở `games/prop-hunt/client/src/render/actors.ts`.
- Shader do core nạp ngầm: vật chưa có shader thì khung đó chưa vẽ. Màn tải phải chờ `pipe.settle()`, gọi sau khi đã đặt ảnh trời, đèn, camera, không thì mồi nhầm biến thể. Đừng tự gọi `renderer.compile`. Chi tiết ở `packages/core/CLAUDE.md`, mục Shader.
- `film.mjs` chỉ đọc canvas, không thấy lớp HTML (màn đen `#fade` của phim, số sát thương, viền đỏ). Số nháy ở cảnh có lớp đó phải đo thêm lớp ấy.

## Thêm game
1. `games/<id>/` có `package.json` (`@hub/<id>`), `tsconfig.json`, `index.html`, `game.json` (tên, mô tả, số người, ảnh bìa trong `docs/images/`), `CLAUDE.md`. Trang và thẻ ở hub tự có.
2. Đồ hoạ: chép mẫu cảnh ở skill `game-engine` (`createPipeline` của core, ba mức, trang `dev-stage.html`) rồi chỉnh màu riêng; màn tải chờ `pipe.settle({ all: true })`.
3. Âm thanh: skill `game-audio`. Bản thử có năm tiếng cơ bản; có cảnh thật thì thêm nhạc và tiếng nền. Agent tự tìm, tự tạo, rồi đưa một trang HTML để nghe.
4. Nhiều người chơi: xuất một `GameDef` (xem `games/prop-hunt/server/def.ts`) rồi thêm vào danh sách trong `apps/server/index.ts` và `apps/cloud/src/games.ts`. Code đó chạy cả trên Node lẫn Workers nên không dùng API riêng của Node.
5. Ở sảnh (không bắt buộc): `hub/isle.ts` dựng đảo của game, thiếu thì hiện đảo cát cắm cờ; `hub/progress.ts` trả số liệu và thành tích; model của đảo thêm vào `packages/assets/tools/build-hub.mjs`. Đổi cảnh biển thì thêm id vào danh sách ở `apps/hub/scene/dev.ts` rồi chụp lại ảnh tĩnh bằng `apps/hub/scene/capture.mjs`.
6. Tên và nhân vật đọc từ `@hub/core/profile.ts`, gọi `visit('<id>')` khi vào trang. Vào thẳng phòng bằng `/<id>/?room=MÃ`.
7. Có đoạn code giống game khác thì chuyển vào core, đừng chép.

## Asset
- Dựng hay sửa model tự dựng: dùng skill `blender-model`. Soi khe hở và chụp ảnh một file: `.claude/skills/blender-model/scripts/hero.sh packages/assets/tools/heroes/<tên>.py --mode grey|bevel|final`. Đồ người chơi đứng sát thì lắp từ kho chi tiết `heroes/_kit.py`, chụp trong game rồi cho agent khác chấm mù, theo skill đó.
- `pnpm --filter @hub/assets polypizza`: tải model từ poly.pizza, làm mềm bằng Blender, gộp cùng model tự dựng ở `tools/heroes/*.py` (hàm `build()` trả tên -> object; mét, Z lên, mặt trước -Y, màu ở thuộc tính `Col`). Blender chạy qua `uv`, hoặc đặt `BPY_PYTHON`; `RAW_DIR` là chỗ chứa file tải về. Dựng lại phải ra file trùng từng byte.
- `pnpm --filter @hub/assets kaykit <thư mục pack>`, `... audio <kenney> <opengameart>`: dựng từ pack gốc, không nằm trong git. Trên máy này pack ở `~/git/game-assets-raw/`. KayKit tải lại được từ `github.com/KayKit-Game-Assets`.
