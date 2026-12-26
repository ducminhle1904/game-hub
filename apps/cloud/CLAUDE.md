# @hub/cloud

Bản chạy trên Cloudflare gói miễn phí: https://game-hub.vinhtrochoi.workers.dev. Trang và model là file tĩnh trong `dist/`, chỉ `/api/*` và `/ws/*` mới gọi Worker.

| File | Việc |
|---|---|
| `src/index.ts` | Nối `/ws/<game>` vào đúng phòng, `/api/rooms`, cron dọn dẹp |
| `src/room.ts` | `RoomDO`: mỗi phòng một Durable Object tên `<game>:<MÃ>`, chạy `lane` của core |
| `src/api/` | Khách, đăng nhập Google, save, lịch sử trận |
| `migrations/` | Bảng D1 |

## Lệnh
- Thử ở máy: `pnpm build`, rồi trong `apps/cloud` chạy `pnpm exec wrangler d1 migrations apply DB --local` và `pnpm run dev`.
- Đưa lên: `pnpm build && pnpm --filter @hub/cloud run deploy`. Đổi bảng thì thêm file mới trong `migrations/` và chạy `pnpm exec wrangler d1 migrations apply DB --remote` trước khi deploy.
- Nên deploy từ bản clone sạch: `dist/` ở repo chính có thể đang phục vụ người chơi ở cổng 5181.

## Lưu ý
- **Hạn mức là tin nhắn gửi lên:** 20 tin tính một lượt, 100 nghìn lượt mỗi ngày. Thêm tin định kỳ từ client thì tính lại số giờ chơi được. Tin server gửi xuống không tính.
- Chưa vào phòng thì client không mở WebSocket; danh sách phòng hỏi qua `/api/rooms`.
- Deploy làm mọi phòng khởi động lại. `Room.save()` và `restore()` phải giữ đủ trạng thái để người chơi nối lại đúng chỗ: thêm trạng thái mới vào phòng thì thêm vào cả hai.
- `performance.now()` trên Workers chỉ trôi sau I/O hoặc hẹn giờ. Đừng đo thời gian trong một nhịp.
- Xu và cá do máy người chơi tự tính, server chỉ cất hộ. Đừng dùng cho bảng xếp hạng.
- Không lưu email: chỉ `sub` của Google, tên và nhân vật tự đặt. Cookie chỉ lưu dạng băm.
- `GOOGLE_CLIENT_ID` trong `wrangler.jsonc` rỗng thì hub ẩn nút đăng nhập.
