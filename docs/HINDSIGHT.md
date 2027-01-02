# Bộ nhớ chung cho Claude Code (Hindsight)

[Hindsight](https://github.com/hindsightai/hindsight) giữ lại các quyết định và lý do từ lịch sử git và những lần làm việc trước, rồi đưa phần liên quan vào phiên Claude Code mới. Không bắt buộc: không cài thì repo vẫn chạy bình thường. Mọi máy dùng chung bank `coding-agent::game-hub`.

## Cài

Cần Claude Code, địa chỉ server và API key. Hỏi người quản lý server; API key khác với access key để vào dashboard. Repo này public, đừng commit hai giá trị đó.

Đặt biến môi trường `HINDSIGHT_API_URL` và `HINDSIGHT_API_KEY`, hoặc ghi vào một file ngoài repo rồi nạp bằng `--env-file`:

```bash
pnpm hindsight
node --env-file=../hindsight.env tools/hindsight.mjs
```

Nếu bạn mở Claude Code ở thư mục cha của repo, thêm đường dẫn thư mục đó: `pnpm hindsight ..`

Lệnh này thử key trước, rồi ghi `~/.hindsight/coding-agent.json` và cài plugin vào cấu hình Claude Code của riêng bạn. Chạy lại bao nhiêu lần cũng được. Xong thì mở phiên mới.

## Những gì được gửi lên server

- Nội dung chat trong thư mục đã nối và commit message của repo. Ai có key đều đọc được, nên đừng dán mật khẩu hay key vào chat.
- Trên máy cài lần đầu: các lệnh đã chạy không được lưu, và thư mục khác không bị ghi nhớ.

## Tắt

Sửa `~/.hindsight/coding-agent.json`:

- `"retainSessions": false`: thôi lưu chat, vẫn đọc bộ nhớ.
- `"disabled": true`: tắt hẳn.

Gỡ: `npx @vectorize-io/hindsight-coding-agents uninstall claude-code`
