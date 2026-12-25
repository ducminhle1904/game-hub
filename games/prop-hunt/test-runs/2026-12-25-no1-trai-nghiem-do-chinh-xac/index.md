# Đợt test trải nghiệm và độ chính xác, 2026-12-25

- Mục tiêu: tìm điểm yếu, chưa sửa code. Người dùng duyệt 17 ca (T01–T16, T18), T17 dành cho người thật.
- Trình điều khiển UI: script `playwright-core` + Chrome thật. Máy chưa cài Playwright MCP, người dùng đã chọn cách này.
- Môi trường: bản sao mã nguồn ngày 25/12 (có mức bot Jev), server cổng 5295, bản dev cổng 5296. Không đụng cổng 5191. Không dùng bí mật nào.
- Chi tiết từng ca: [test-cases.md](test-cases.md). Nhật ký thô và ảnh: `evidence/`. Phiếu chơi thử: [phieu-choi-thu.md](phieu-choi-thu.md)

## Chạy lại
Từ thư mục này. Server thử: `cd ../.. && npm run build && PORT=5295 npm start`.
`aim`, `guise`, `shape`, `sound*`, `cam` cần bản dev ở cổng 5296 và đang trỏ tới bản sao trong thư mục tạm của phiên này; muốn chạy lại phải đổi đường dẫn đó.

| Lệnh | Ca |
|---|---|
| `node aim.mjs <map>`, `node shots.mjs <map>` | T01 |
| `node net.mjs <0/30/65/125>` | T02 |
| `node shape.mjs` | T03 |
| `node guise.mjs <map>`, `npx tsx soft.mts` | T04 |
| `node keys.mjs prop`, `node keys.mjs hunter`, `npx tsx sim.mts ability` | T05, T12 |
| `npx tsx sim.mts reach / modes / walk / pacing / settings` | T06, T07, T08, T14, T16 |
| `node ux.mjs`, `node cam.mjs <map>` | T09, T10, T16, T18 |
| `node sound.mjs`, `node sound2.mjs` | T11 |
| `node perf.mjs heavy`, `node perf.mjs soak` | T12, T13 |
| `node robust.mjs` | T15 |

## Kết quả test lại sau khi sửa (đã gỡ mức bot Jev)
Nhật ký thô: `evidence/retest/`. Phép đo đã chỉnh vì luật chơi đổi hoặc đo sai: `aim`, `shots` (chỉ tính khi con trỏ nằm trên món), `soft`, `guise` (gửi màu nhuộm), `robust` (gửi mã phiên, chờ 10 giây mới đổi chủ phòng), `ux`, `keys`. Ca mới: `wifi.mjs` (mạng im bặt), `haunt.mjs` (hồn ma).

| Ca | Trước | Sau |
|---|---|---|
| T01 phép tính ngắm, 8 map | 64% đúng món | 80% (587/730); dưới 7 m khoảng 90% |
| T01b đạn thật qua server | chưa đo đúng cách | 144/161 (89%), lượt trước đó 145/155; phần còn lại bị tường/cột chắn, hầu hết có dấu ✕ |
| T02 đường thoáng | 100% tới ping ~155 ms | 100% tới ping ~163 ms; 71% ở ping ~317 ms |
| T03 trúng vào khoảng trống (giữa) | 42% | 18%, trượt chỗ thấy rõ 0% |
| T04 món mềm giả dạng cản đường | 44 | 0/24 loại; màu nhuộm giống bản thật |
| T12 12 người, nổ liên tục | 60 fps | 60 fps |
| T13 texture sau 24 trận | 155 → 1.649 | 150 → 166 |
| T14 mức Vừa, đồ vật thắng theo map | 38–71% | 46–58% (960 vòng) |
| T15 rớt mạng | mất vai | giữ vai; mất Wi-Fi 4–45 giây tự vào lại sau 3–4 giây |
| Test tự động | 91 | 151/151 |
