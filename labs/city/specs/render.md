Nhóm `render`: vẽ một thành phố sống từ trên cao tới tận vỉa hè mà vẫn mượt.

Đọc `/private/tmp/city/BRIEF.md` trước, đó là đề bài và luật chung. Bạn làm phần `render`. Bạn có worktree riêng để làm bản thử: được thêm file mới dưới `games/city/`, không sửa file có sẵn, không commit. Nếu worktree chưa có `node_modules` thì chạy `pnpm install --offline --frozen-lockfile` trong worktree đó. Báo cáo và ảnh ghi vào `/private/tmp/city/render/`. Nạp skill `game-engine` (cả references/speed.md và look.md) trước khi bắt đầu, và `game-vfx` khi làm dáng đi.

## Việc 1: nghiên cứu (ra `research.md`)
Cách các game và demo web vẽ hàng nghìn nhân vật và cả thành phố: vertex animation texture, skinning bằng texture trên InstancedMesh, BatchedMesh, impostor, HLOD, gộp theo ô, cắt theo tầm nhìn, cắt mái nhà để xem bên trong, xe trên đường. Tìm mã nguồn mở cho three.js, ghi giấy phép. Kiểm repo đã có gì (`packages/core/src/render/`, cách `BatchedMesh` theo ô ở `games/fishing` và `games/homebound`, model và clip hoạt hình ở `packages/assets`).

## Việc 2: thiết kế (ra `design.md`)
- Các mức zoom và cách chuyển không giật: camera, khoảng nhìn, sương, bóng đổ, mức chi tiết cho nhà, người, xe. Không được thấy vật nhảy hình.
- Người ở xa vẽ bằng gì mà vẫn thấy thành phố đang sống; lại gần thì đúng người đó, đúng quần áo, đúng việc đang làm.
- Bên trong nhà: khi nào mở mái, vẽ gì, tốn bao nhiêu.
- Ngày đêm, đèn cửa sổ theo đúng có người ở nhà, đèn đường, đèn xe, đèn ưu tiên của xe cứu thương, mưa, tuyết, cháy, khói. Lưu ý bẫy về số đèn và shader trong skill.
- Chuyển thời kỳ: nạp và nhả tài nguyên.
- Nội suy từ ảnh chụp trạng thái của mô phỏng (có thể tua nhanh nhiều lần) sang chuyển động mượt trên màn hình. Tua nhanh thì người đi bộ trông ra sao?
- Ngân sách: ms, lệnh vẽ, tam giác, MB tải, bộ nhớ, ở ba mức, máy tính và điện thoại. Nếu ngân sách chung trong speed.md (5 ms, 60 lệnh vẽ, 280 nghìn tam giác ở `high`) không đủ thì đề số khác kèm số đo.

## Việc 3: bản thử có đo
Trang thử trong `games/city/` của worktree bạn, vẽ qua `createPipeline`, dùng model KayKit thật (thành phố hiện đại từ `~/git/game-assets-raw/kaykit/City-Builder-Bits-1.0`, nhân vật có hoạt hình từ kho sẵn có). Trạng thái người và xe lấy từ một bộ giả lập đơn giản của riêng bạn (đi theo đường, dừng, vào nhà), không chờ nhóm `sim`. Tối thiểu:
1. Thành phố cỡ khoảng 12 x 12 ô phố, 1.000 rồi 3.000 người có hoạt hình đi, đứng, ngồi, và 150 rồi 400 xe.
2. Zoom liền mạch từ cả thành phố xuống một góc phố, theo chân một người.
3. Một căn nhà mở mái thấy bên trong, có người.
4. Ngày và đêm.

Đo bằng `.claude/skills/game-engine/scripts/scenes.mjs` (`--cost`, `--layers`, `--parts`, `--open`): ms, lệnh vẽ, tam giác ở ba mức, tại bốn mức zoom, ở 1.000 và 3.000 người, `--dpr 1` và `2`. Đo cả thời gian CPU mỗi khung để cập nhật người và xe. Quay một đoạn zoom và ghi khung chậm nhất. Dùng cổng 5411 tới 5419. Chạy cả `--engine webkit` để soi lỗi. Phải mở ảnh ra xem và nói thẳng chỗ xấu.

## Xong khi
`REPORT.md`, `research.md`, `design.md`, ảnh ở bốn mức zoom ngày và đêm, bảng số đo có kèm lệnh chạy lại, và đường dẫn worktree cùng cách mở trang thử. Tắt server bạn mở. Kết thúc bằng worker_done, thân thư tóm tắt dưới 300 chữ.
