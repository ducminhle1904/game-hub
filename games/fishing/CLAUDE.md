# Vịnh Hoàng Hôn: game câu cá góc nhìn thứ nhất

Một người chơi, chạy hoàn toàn ở trình duyệt, không có phần server. Lệnh và quy ước chung ở `CLAUDE.md` gốc, đồ hoạ và toán dùng chung ở `packages/core`. Các lệnh dưới đây chạy từ `games/fishing`.

## Lệnh
- `pnpm dev` ở gốc repo, mở http://localhost:5180/fishing/. `pnpm test`, `pnpm typecheck`.
- Model: thêm vào `packages/assets/tools/polypizza-list.mjs` rồi chạy `pnpm --filter @hub/assets polypizza`.
- Máy chơi thử bằng chuột và phím thật (Chrome, có GPU), ảnh ra `shots/play/`. Chạy server riêng không HMR để trang không tự tải lại giữa chừng:
  `PORT=5201 NO_HMR=1 pnpm exec vite --bypass-lock` (ở gốc repo) rồi `node tools/play.mjs <kịch bản>`. Chạy `perf` và `isles` một mình (có đo FPS), các kịch bản khác chạy song song được: `fish` (thêm `<cổng> <đảo> <giờ> <cần>`), `island`, `gear`, `sail`, `save`, `tutor` (người mới theo hướng dẫn), `legend <cổng> <đảo>` (trận huyền thoại tới đoạn kết).
- Chụp một trang: `node tools/shot.mjs shots/x.png '/dev-world.html?v=dock'` (cần `pnpm dev` đang chạy). Trang xem thử: `gallery.html`, `dev-world.html`, `dev-rig.html`, `dev-ui.html`.

## Quy ước
- Mét, giây; Y hướng lên, mặt nước y = 0, bắc = -Z.
- `yaw` dương = quay TRÁI, hướng tới = (-sin yaw, -cos yaw). `heading` của cá: tiến theo (sin h, -cos h). `steer`, `pull`, `angle` trong trận: dương = phải.
- `src/contracts.ts` là hợp đồng giữa các module, `src/sim/island.ts` là bố cục đảo và công thức sóng. Shader nước phải dùng đúng `WAVES`.
- Mỗi lúc chỉ có một đảo, đặt ở gốc toạ độ. Đổi đảo: `setIsle(id)` → `world.rebuild()` → tạo lại `school`. `POI`, `DECKS`, `OBSTACLES`, `heightAt` luôn nói về đảo hiện tại, đừng chép ra biến riêng lúc import.
- Mọi đảo dùng chung đầu cầu (bờ cách tâm 8 m ở phía bắc) và vị trí sạp, mèo, bến thuyền. Cảnh riêng nằm ở `src/world/isles/`, đồ dùng chung ở `src/world/kit.ts`.
- Đổi `SaveData` thì `loadSave` phải đọc được mọi bản cũ, kèm test.
- `src/sim/` là logic thuần: không three.js, không DOM, ngẫu nhiên qua `rng` truyền vào.
- `update()` không cấp phát mỗi khung; mọi thứ phải đúng với dt từ 1/144 đến 1/20.

## Ngân sách
60 FPS ở 1080p, dưới 100 draw call và 150 nghìn tam giác mỗi khung (tính cả bóng đổ), tải lần đầu dưới 10 MB.

## Lưu ý
- `window.game` và tín hiệu `document.title === 'ready'` (`?test`) chỉ có ở bản dev. Thử bản build thì thao tác qua giao diện.
- Mở server Vite thứ hai (cả `vite` lẫn `vite preview`) phải thêm `--bypass-lock`, không thì Vite từ chối chạy.
- Tắt server thử bằng đúng PID của mình, đừng `pkill vite`: người dùng hoặc worker khác có thể đang chạy server.
- Model lá cây dùng texture alpha không gộp được sang màu đỉnh: chọn model khác.
- Đổi số liệu cá, cần hay trận câu thì chạy lại test: bot đo tỉ lệ thắng và thời lượng từng loài.
