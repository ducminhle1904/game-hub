# Lắp vào game

Chỉ làm sau khi người dùng đã nghe và duyệt. Nạp `surgical-coding`, theo quy trình issue, worktree, PR của repo.

## File
1. Script dựng vào `packages/assets/tools/build-<game>-audio.py`, mẫu là `build-dungeon-audio.py`, gọi được bằng một lệnh trong `packages/assets/package.json`. Nó nhận thư mục file gốc, ghi ra `packages/assets/public/<game>-audio/`. Chép các hàm cần dùng từ `kit.py` vào, đừng import từ `.claude/`.
2. File gốc không vào git: ghi các mã của `source.py` ở đầu script dựng, để ai cũng tải lại được đúng file đó. `tools/<game>-audio/CREDITS.md` chép từ `sources.json`, ghi từng file: tên gốc, tác giả, link, giấy phép. Ghi cả tiếng tự tạo.
3. Dựng hai lần, so từng byte. Nhạc 128 kbps khoảng 1 MB mỗi phút; tổng cỡ ghi vào PR.
4. Đừng dựng lại hay sửa file của game khác.

## Code
| Cần | Đã có ở |
|---|---|
| Bàn trộn, nén, chặn đỉnh, nhạc lùi | `packages/core/src/audio/mixer.ts`, mọi game dùng chung |
| Mở tiếng trên iPhone và trình duyệt chặn tự phát | `keepAudio` ở `core/src/audio/unlock.ts`. Đừng tự gắn nghe chạm một lần |
| Nhạc thu sẵn: tải khi cần, lặp, hoà bài, tải hỏng thì lùi về nhạc code | `games/dungeon/client/src/audio/score.ts` |
| Tiếng riêng của game, nhiều file một khoá | `own` ở `games/dungeon/client/src/audio/sounds.ts` |
| Tiếng báo đòn không bị bỏ khi quá nhiều tiếng, nhạc lùi khi có báo | `WARN` và `event()` ở `games/dungeon/client/src/audio/index.ts` |

Game thứ hai cần `score.ts` thì chuyển nó vào core, đừng chép.

- **Nhạc**: lặp bằng `loopStart`, `loopEnd` trong `music.json`. Mỗi cảnh gọi tên bài, không gọi file. Đổi bài thì hoà khoảng 1,5 giây, theo sin và cos để không hụt giữa chừng. Tải sẵn byte của bài kế tiếp, chỉ giải mã khi phát. Không có mạng hay 404 thì game vẫn phải có tiếng.
- **Tiếng báo nguy hiểm**: giảm theo khoảng cách chậm hơn tiếng thường (bậc nhất thay vì bậc hai), không bao giờ bị loại khi hết chỗ, và kéo nhạc lùi (Hầm Ngục: còn 0,45 trong 0,75 giây).
- **Hệ số**: chỉnh độ to trong script dựng. Trong code chỉ giữ một hệ số cho mỗi bài và một bù chung cho bàn trộn.
- Mỗi tiếng dùng ba bản chồng nhau là tối đa. Hồi âm đã có sẵn trong file thì không gửi thêm qua vang.

## Kiểm
```bash
# S và PY như ở SKILL.md, đặt lại ở mỗi lệnh shell. Trước và sau, cùng một lệnh; tiếng báo đo ở chỗ xa nhất còn cần né
node $S/record.mjs http://127.0.0.1:5241 <game> /tmp/sau --keys <khoá đã đổi> --at 0,8 && $PY $S/measure.py /tmp/sau
$PY $S/measure.py --seam packages/assets/public/<game>-audio/music.json packages/assets/public/<game>-audio/music
```
- Chạy typecheck và test của game; đổi core thì cả bốn game.
- Chơi thật một lượt bằng trình duyệt ẩn: mỗi cảnh phát đúng bài, menu chỉ tải nhạc menu, không lỗi ở console. Đếm bằng cách bọc `AudioBufferSourceNode.prototype.start` và nghe sự kiện `request` của Playwright. Bẫy tự mở khoá tiếng của Playwright: `packages/core/CLAUDE.md`.
- Ghi vào `CLAUDE.md` của game: nhạc ở đâu, dựng lại thế nào, đổi bài thì đo lại gì.

Chưa thử trên iPhone thật, trận nhiều người, hay chưa ai nghe bản trong game thì nói ra trong báo cáo.
