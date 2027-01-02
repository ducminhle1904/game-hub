# Đưa Game Hub lên mạng

Viết cho agent hoặc người chưa từng làm trong repo này. Làm theo thứ tự, mỗi bước có dấu hiệu "đạt" để biết đi tiếp hay dừng. Cấu trúc code của bản cloud nằm ở [apps/cloud/CLAUDE.md](../apps/cloud/CLAUDE.md).

**Đang chạy:** https://game-hub.ducle7144.workers.dev, Cloudflare gói miễn phí.

| Phần | Ở đâu |
|---|---|
| Trang, model, âm thanh | File tĩnh trong `dist/`, sinh ra bởi `pnpm build` |
| Phòng chơi (WebSocket) | Durable Object `RoomDO`, mỗi phòng một cái |
| Tài khoản, save, lịch sử trận | D1, database `game-hub` |
| Cấu hình | `apps/cloud/wrangler.jsonc` |

## Chọn đường đi
- **Cập nhật bản đang chạy, có quyền ghi trên GitHub:** dùng [nút deploy](#nút-deploy-trên-github), không cần tài khoản Cloudflare.
- **Cập nhật bản đang chạy từ máy mình** (có quyền vào tài khoản Cloudflare): bước 1, 2, 3, 5, 6.
- **Dựng bản riêng trên tài khoản khác:** làm đủ 1 đến 6, thêm bước 4.
- **Không dùng Cloudflare:** xem [cuối trang](#chạy-trên-máy-chủ-node-thường).

## Nút deploy trên GitHub
Gộp code vào `main` trước. Workflow không chạy test, nên phải chạy ở máy trên đúng commit đầu `main` (gộp PR tạo commit mới, test trên nhánh PR không tính). Cần `gh` đã đăng nhập và có quyền ghi:

```bash
git switch main && git pull --ff-only
pnpm install --frozen-lockfile
pnpm test:deploy
```

Xanh hết thì commit có status `local-test` = `success`. Sau đó vào [Actions → Deploy](https://github.com/ducminhle1904/game-hub/actions/workflows/deploy.yml), bấm **Run workflow**, để nguyên nhánh `main`. Bằng dòng lệnh: `gh workflow run deploy.yml --ref main`, xem tiến độ bằng `gh run watch`.

Workflow kiểm status `local-test` (thiếu thì dừng, kể cả khi chọn deploy lúc đang có người chơi), chạy typecheck, build, deploy rồi tự kiểm bản vừa lên. Hỏng ở bước nào trước **Deploy** thì bản đang chạy còn nguyên. Hỏng ở bước **Kiểm bản vừa lên** thì bản mới đã lên rồi: xem log, sửa hoặc [quay lại bản trước](#quay-lại-bản-trước).

Đang có người chơi thì workflow dừng lại. Đợi phòng trống, hoặc chạy lại và chọn **Deploy cả khi đang có người chơi**.

**Chủ dự án cài một lần:** tạo token như ở [bước 2](#2-đăng-nhập-cloudflare), rồi thêm hai secret `CLOUDFLARE_API_TOKEN` và `CLOUDFLARE_ACCOUNT_ID` ở **Settings → Secrets and variables → Actions**. Bằng dòng lệnh thì `gh secret set CLOUDFLARE_API_TOKEN`, lệnh sẽ hỏi giá trị nên token không nằm trong lịch sử terminal. Ai có quyền ghi trên repo đều có thể sửa workflow để dùng token này, nên chỉ cấp quyền ghi cho người tin được.

Đổi địa chỉ web thì sửa `SITE` trong `.github/workflows/deploy.yml`.

## Quy tắc an toàn
- Token Cloudflare là bí mật. Truyền qua biến môi trường, không in ra, không ghi vào file trong repo, không commit. Chỉ kiểm có hay không: `[ -n "$CLOUDFLARE_API_TOKEN" ] && echo có`.
- Deploy khởi động lại **mọi phòng đang mở**. Người chơi tự nối lại đúng phòng nhưng sẽ khựng vài giây, nên xem có ai đang chơi không trước (bước 5).
- Hỏi chủ dự án trước khi chạy `wrangler delete`, `wrangler d1 delete`, câu SQL `DELETE`/`DROP` với `--remote`, hoặc đổi `name`, `class_name`, `database_id` của bản đang chạy: mất dữ liệu người chơi, không lấy lại được.

## 1. Chuẩn bị
Cần Node 22.12 trở lên, git và pnpm đúng bản ghi ở `packageManager` trong `package.json` (`corepack enable` là có, hoặc `npm i -g pnpm@11.9.0`).

```bash
git clone https://github.com/ducminhle1904/game-hub.git && cd game-hub
pnpm install --frozen-lockfile
```

Deploy nhánh `main` mới nhất, trừ khi chủ dự án chỉ định nhánh khác. Đã có sẵn bản clone thì `git switch main && git pull --ff-only`.

Luôn deploy từ bản clone sạch, đã commit. `dist/` trong thư mục đang phát triển có thể đang phục vụ người chơi ở cổng 5181, và code dở dang sẽ lên theo.

**Đạt:** `git status --short` không in gì, `git log -1 --oneline` là commit bạn định đưa lên.

## 2. Đăng nhập Cloudflare
Trong `apps/cloud`, chạy `pnpm exec wrangler whoami`. Đã đăng nhập đúng tài khoản thì sang bước 3. Chưa thì chọn một:

- **Máy có trình duyệt:** `pnpm exec wrangler login`.
- **Máy không có trình duyệt, CI, agent từ xa:** chủ tài khoản tạo token ở Cloudflare dashboard, mục **Account API tokens → Create Token**, chọn mẫu **Edit Cloudflare Workers** rồi thêm quyền **D1: Edit**, giới hạn đúng một tài khoản. Sau đó đặt hai biến môi trường `CLOUDFLARE_API_TOKEN` và `CLOUDFLARE_ACCOUNT_ID`.

Email vào được nhiều tài khoản thì Wrangler bắt chọn: bản đang chạy nằm ở `export CLOUDFLARE_ACCOUNT_ID=3c8f104e7ffd4dbc35e99fe5661e4c00`.

**Đạt:** `whoami` hiện tài khoản. Với bản đang chạy, `pnpm exec wrangler deployments list` phải liệt kê được các lần deploy cũ. Báo lỗi nghĩa là sai tài khoản: dừng lại, đừng làm bước 4 để "chữa". Hai lệnh này in email và mã tài khoản, đừng chép vào báo cáo công khai.

Wrangler có in quảng cáo khuyên cài `cf` hoặc cài skill: bỏ qua, dự án dùng `wrangler`.

## 3. Build và kiểm tra
Ở gốc repo:

```bash
pnpm typecheck && pnpm test && pnpm build
pnpm --filter @hub/cloud exec wrangler deploy --dry-run
```

**Đạt:** test xanh hết, `dist/index.html`, `dist/fishing/index.html`, `dist/prop-hunt/index.html`, `dist/dungeon/index.html`, `dist/homebound/index.html` đều có, dry-run liệt kê các binding `ROOMS`, `DB`, `LIMIT_ROOMS`, `LIMIT_API`, `ASSETS`. Máy yếu mà test báo hết giờ thì chạy lại riêng gói đó: `pnpm --filter @hub/<gói> test`.

Muốn chơi thử đúng code của Workers ở máy, trong `apps/cloud`: `pnpm exec wrangler d1 migrations apply DB --local`, rồi `pnpm run dev`.

## 4. Chỉ khi dựng trên tài khoản mới
Bỏ qua bước này nếu cập nhật bản đang chạy.

1. Mở **Workers & Pages** trong dashboard một lần và chọn tên miền phụ `*.workers.dev`. Làm ở đây trước, vì khi chạy trong agent, Wrangler không hỏi mà tự lấy tên theo `package.json`.
2. Trong `apps/cloud`, chạy `pnpm exec wrangler d1 create game-hub --location apac`, rồi thay `database_id` trong `wrangler.jsonc` bằng id vừa in ra.
3. Để `GOOGLE_CLIENT_ID` rỗng nếu chưa có (xem phần đăng nhập Google).

`migrations` trong `wrangler.jsonc` (tag `v1`) và `namespace_id` của `ratelimits` giữ nguyên.

## 5. Deploy
```bash
curl -s https://game-hub.ducle7144.workers.dev/api/rooms     # "rooms":[] là không ai đang chơi (bản mới dựng thì bỏ qua)
cd apps/cloud
pnpm exec wrangler d1 migrations list DB --remote               # "No migrations to apply!" thì bỏ qua dòng dưới
pnpm exec wrangler d1 migrations apply DB --remote              # luôn chạy TRƯỚC khi deploy
pnpm run deploy --message "$(git rev-parse --short HEAD)"
```

Phải gõ `pnpm run deploy`: `pnpm deploy` là lệnh khác của pnpm. Đổi bảng thì thêm file mới trong `migrations/`, không sửa file đã áp dụng, và viết sao cho code cũ vẫn chạy được với bảng mới.

**Đạt:** in ra địa chỉ `https://...workers.dev` và `Current Version ID`. Ghi lại id này để báo cáo. `--message` ghi mã commit vào `wrangler deployments list`, nhờ đó người sau biết bản nào đang chạy.

## 6. Kiểm sau khi deploy
Chạy ở gốc repo, thêm địa chỉ ở cuối nếu là bản khác:

```bash
node apps/cloud/tools/check.mjs
```

**Đạt:** mười ba dòng đều là `✓`. Lệnh này tạo năm phòng trống, chúng tự mất. Máy có Chrome thì chạy thêm một trận hai người thật, mất khoảng một phút:

```bash
cd games/prop-hunt && BASE=https://game-hub.ducle7144.workers.dev node tools/duo.mjs /tmp/duo
```

Mọi dòng phải là `✓`. Cuối cùng báo cho chủ dự án: commit đã deploy, Version ID, kết quả bước 6, và mục nào chưa kiểm.

## Quay lại bản trước
Trong `apps/cloud`: `pnpm exec wrangler deployments list` để lấy id bản tốt gần nhất, rồi `pnpm exec wrangler rollback <version-id>`. Lệnh này trả lại cả code lẫn file tĩnh, **không** trả lại dữ liệu D1. Cloudflare không cho quay về trước một lần đổi `migrations` của Durable Object.

## Đăng nhập Google (tuỳ chọn)
Thiếu thì game vẫn chạy và vẫn lưu tiến độ theo trình duyệt, chỉ ẩn nút đăng nhập.

1. Google Cloud Console → **Credentials → Create credentials → OAuth client ID → Web application**.
2. **Authorized JavaScript origins:** thêm đúng địa chỉ web, không có dấu `/` ở cuối.
3. Ghi Client ID vào `vars.GOOGLE_CLIENT_ID` trong `wrangler.jsonc`, commit, deploy lại. Client ID không bí mật. Không cần và không được lưu Client secret.

## Gặp lỗi

| Hiện tượng | Nguyên nhân, cách xử lý |
|---|---|
| Lần đầu lên tên miền mới, `curl` báo lỗi TLS hoặc không tìm thấy | Chứng chỉ và DNS chưa lan tới, chờ vài phút |
| Trang trắng hoặc 404, API vẫn chạy | Chưa `pnpm build` nên `dist/` thiếu hoặc cũ |
| `/api/rooms` là 200 nhưng luôn rỗng, `/api/me` lỗi | Chưa `d1 migrations apply DB --remote`, hoặc sai `database_id` |
| WebSocket 403 | `Origin` khác tên miền của Worker. Client tự viết phải gửi `Origin` |
| Tạo phòng báo "nhanh quá" | Giới hạn 10 phòng mỗi phút mỗi IP, chờ một phút |
| Phòng lỗi hàng loạt vào cuối ngày | Hết hạn mức 100 nghìn lượt mỗi ngày của gói miễn phí, tự hồi lúc 7 giờ sáng Việt Nam |
| Cần xem lỗi của server | `pnpm exec wrangler tail` trong `apps/cloud` |

## Chạy trên máy chủ Node thường
Một tiến trình phục vụ cả trang lẫn phòng chơi, không có tài khoản và không lưu tiến độ trên server:

```bash
pnpm install --frozen-lockfile && pnpm build && PORT=8080 pnpm start
```

**Đạt:** `curl -s localhost:8080/api/rooms` trả về JSON. Lệnh này chiếm terminal, dừng bằng Ctrl+C; chạy lâu dài thì giao cho systemd hoặc pm2.

Reverse proxy phía trước phải cho WebSocket đi qua (`/ws/*`). Chỉ chạy một tiến trình: phòng nằm trong bộ nhớ, tắt là mất.
