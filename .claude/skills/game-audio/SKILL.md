---
name: game-audio
description: Tìm, tự tạo, đo, cho nghe thử và lắp âm thanh vào game trong Game Hub - nhạc nền, nhạc trùm, tiếng đòn đánh, tiếng báo đòn, bước chân, tiếng nền, tiếng giao diện. Agent tự làm hết rồi đưa một trang HTML để người dùng nghe. Gồm máy tìm và tải nguồn CC0, kho mẫu âm tự tạo bằng code, nhạc cụ thật để tự viết nhạc, máy đo độ to và chỗ nối khi lặp, máy thu tiếng thật qua bàn trộn của game, trang nghe thử cũ cạnh mới có mã để người dùng chọn. Nạp khi người dùng nói "thêm âm thanh", "làm nhạc nền", "đổi nhạc", "game chưa có tiếng", "tiếng này nghe chán", "nhạc lặp nghe mệt", "nhỏ quá", "to quá", "không nghe thấy quái đánh", "tìm âm thanh miễn phí", "không dính bản quyền", "tự tạo tiếng", "cho mình nghe thử", "đánh giá âm thanh", hay sửa file ở audio/, và ở bước âm thanh khi làm game mới, màn mới, quái, trùm hay chiêu mới; nạp kèm surgical-coding khi sửa code. Use for game music, sound effects, ambience, loudness and mixing, loop points, audio licensing and procedural sound in this repo. Không dùng cho hiệu ứng hình (game-vfx), luật và cảm giác chơi (game-keywords), hay lỗi tiếng không mở được do trình duyệt chặn khi không đổi âm thanh nào.
---

# Âm thanh cho game

**Bạn không nghe được.** Số đo bắt được tiếng quá nhỏ, vỡ, lặp hẫng, hụt trên loa nhỏ. Hay dở, hợp cảnh hay không thì chỉ người dùng nghe mới biết. Nên mọi việc ở đây đi theo một đường: bạn **tự làm hết** tới khi có một trang HTML mở ra là nghe được, người dùng nghe và chọn, rồi mới lắp vào game. Giữa đường không hỏi, không chờ ai tải hộ: chỗ nào phân vân thì tự quyết theo số đo, ghi giả định, và để hai bản trên trang cho họ chọn. Khi báo cáo, nói rõ là bạn chọn theo mô tả và số đo.

## Các bước
1. **Nghe hộ bằng máy.** Đọc `CLAUDE.md` của game và `audio/` của nó. Thu tiếng đang có qua bàn trộn thật, đo, ghi bảng (lệnh ở dưới). Chưa có số hiện trạng thì chưa đề xuất.
2. **Viết bảng cần gì.** Mỗi dòng: mã, phát lúc nào, phải báo cho người chơi điều gì, chất liệu (đồng, gỗ, xương, đá), dài bao lâu, độ to đích. Chất liệu lấy từ bối cảnh của game: quái thời Hy Lạp bắn tên thì không dùng mẫu súng laser.
3. **Tìm trước, tự tạo sau.** Tự tìm và tải bằng `source.py`, chọn theo số đo: [references/find.md](references/find.md). Tiếng nào không có mẫu hợp thì tự tạo: [references/make.md](references/make.md). Nhạc phải có cả hai đường: bài thu sẵn, và khi không bài nào hợp bối cảnh thì tự viết bằng nhạc cụ thật. Hay nhất thường là trộn: một mẫu thật lo chất liệu, một lớp tự tạo lo lực.
4. **Dựng trang nghe thử**, cũ cạnh mới, mỗi dòng một mã. Tiếng động mới phải đi qua bàn trộn (`record.mjs --files`) rồi mới đặt cạnh bản thu cũ: so file thô với bản thu là so nhầm. Nhạc thì đưa thẳng file vào, trang tự đưa về cùng độ to. Người dùng không chỉ chỗ thì để ngoài repo, ở `discussion/<tên>/nghe-thu/` cạnh thư mục `game-hub`. Mỗi chỗ một bản đề nghị (`pick`), chỗ nào là chuyện gu thì hai bản. `preview.py` đã tự đọc lại từng file, không báo lỗi là trang dùng được. Mở hộ người dùng nếu máy cho phép (`start`, `open`), rồi dừng. Cuối trang có thể thêm vài link OpenGameArt để họ tự tải nếu muốn (find.md, mục Gợi ý link): trang phải đủ dùng khi không có phần đó.
5. **Người dùng nghe.** Họ nhắn "N3 đổi, T6 giữ" thì chỉ đổi mã đó. Chưa nghe thì không đụng vào game, trừ khi họ đã bảo lắp luôn: khi đó lắp các bản `pick` và vẫn đưa trang để họ nghe lại.
6. **Lắp vào game** theo [references/wire.md](references/wire.md).
7. **Thu lại đúng lệnh ở bước 1**, so số trước và sau, rồi chạy test của game.

Bảng ở bước 2 là để bạn làm việc; gửi người dùng thì rút gọn. Ví dụ một dòng: `T3 | trùm gầm | đòn lớn sắp tới | đồng, thú lớn | 2 giây | M -15`.

Chỉ dừng ở hai chỗ: người dùng chỉ hỏi đánh giá thì dừng sau bước 2, còn lại thì dừng ở trang nghe. Một tiếng lẻ thì vẫn đủ các bước, chỉ là bảng có một dòng.

## Trong quy trình làm game
Âm thanh làm cùng lúc với thứ phát ra nó, không dồn tới cuối.

| Đang làm | Việc ở đây |
|---|---|
| Ý tưởng, bản một trang (`game-keywords`) | Một dòng "Nghe thế nào": nhạc cụ, chất liệu, ba tiếng quan trọng nhất |
| Bản thử khối xám | Năm tiếng đủ chơi: hành động chính, trúng, bị đánh, được thưởng, thua. Lấy thẳng từ kho, chưa cần nhạc |
| Cảnh, màn mới (`game-engine`) | Nhạc đi và tiếng nền của cảnh, nhạc đánh, nhạc trùm |
| Quái, trùm, chiêu, vũ khí mới (`game-vfx`) | Tiếng báo đòn trước, rồi ra đòn, trúng, chết. Đỉnh của tiếng trùng đỉnh của hình |
| Trước khi mở PR | Thu lại, đo theo bảng Nghiệm thu, đưa trang nghe |

Game chưa có `audio/` thì mẫu gọn nhất là `games/prop-hunt/client/src/audio/index.ts` (file mp3), bàn trộn lấy ở core. Chưa có tiếng cũ để so thì cột "Đang có" để trống, độ to lấy theo mức Hầm Ngục ở dưới.

## Công cụ
Chạy ở gốc repo. Tiếng Python dùng `uv`, không cần cài gì thêm:
```bash
S=.claude/skills/game-audio/scripts
PY="uv run --no-project --with imageio-ffmpeg --with numpy python -B"
```
| Việc | Lệnh |
|---|---|
| Tìm, tải âm thanh CC0 | `$PY $S/source.py search <từ> --kind sfx\|music\|inst`, rồi `get <thư mục> '<mã>' ...` |
| Đo nhạc: nhịp, giọng, độ dày | `$PY $S/measure.py --music <thư mục>` |
| Đo file, cả thư mục | `$PY $S/measure.py <file hoặc thư mục> ...` |
| Chấm chỗ nối khi lặp | `$PY $S/measure.py --seam <file> <start> <end>`, hoặc `--seam <music.json> <thư mục bài>` |
| Dò điểm lặp | `$PY $S/measure.py --find <file>` |
| Nghe thử kho mẫu âm tự tạo | `$PY $S/kit.py <thư mục ra>` |
| Dựng trang nghe thử | `$PY $S/preview.py <danh-sach.json> <thư mục ra>` (mẫu JSON ở đầu file) |
| Thu tiếng thật của game | `node $S/record.mjs <địa chỉ vite> <game> <thư mục ra> --keys a,b --at 0,8` |
| Cho file mới qua bàn trộn | `node $S/record.mjs <địa chỉ vite> <game> <thư mục ra> --files a.mp3,b.mp3`, nhạc thêm `--bus music` |

Máy thu cần vite: `PORT=5241 SERVER_PORT=5242 NO_HMR=1 pnpm exec vite --bypass-lock`, xong thì tắt đúng PID. Thu cả cảnh, có nhạc và nhiều tiếng chồng nhau:
```bash
node $S/record.mjs http://127.0.0.1:5241 dungeon /tmp/thu --setup "a.place('crypt')" --len 20 \
  --scene "trum=[[0,'a.track(\"boss\")'],[6,'a.play(\"warn\",{x:0,y:0,z:8})']]"
```
Mỗi bản thu `--keys` dài 3,9 giây nên phần im ở cuối là bình thường. Gọi nhạc ở từng game (thu ít nhất trọn một vòng, `--len 100`):

| Game | Khoá tiếng | Gọi nhạc trong `--scene` |
|---|---|---|
| `dungeon` | `SoundKey` ở `client/src/contracts.ts` | `a.place('crypt')` rồi `a.track('boss')`; đoạn cuối của trùm `a.track('boss', true)` |
| `prop-hunt` | như trên | `a.music('cozy'); a.intensity(.35)` là lúc đi săn, `1` là 30 giây cuối. Mỗi map một bài: `cozy`, `adventure`, `spooky`, `city`, `kitchen`, `space` (`music` ở `shared/maps/`) |
| `homebound` | như trên | `a.ambience({place:'menu',night:0,storm:0,danger:0,alarm:0,power:false}, .1)`, `danger` là mức căng; có cả tiếng nền |
| `fishing` | `Sfx` ở `src/audio/index.ts` | `a.schedule(20)` xếp sẵn 20 giây nhạc vịnh; đảo khác, lúc căng thì gọi `a.update` |

Câu Cá đặt chỗ phát khác ba game kia nên thu có khoảng cách thì dùng `--scene` với `a.play(k, {at})`. `a.play` không tự kéo nhạc lùi khi game làm việc đó ở `event()`.

## Đọc bảng đo
| Cột | Nghĩa |
|---|---|
| `LUFS` | Độ to cả bài: thước cho nhạc, tiếng nền |
| `M` | Độ to 400 ms lớn nhất: thước cho tiếng ngắn |
| `trầm%` | Phần năng lượng dưới 120 Hz |
| `sáng Hz` | Trọng tâm phổ: cao là chói, thấp là đục |
| `rộng%` | Trái khác phải bao nhiêu. 0 = một kênh |
| `loa nhỏ` | Hụt bao nhiêu LU khi loa không phát được dưới 300 Hz. `M` cộng số này là độ to nghe trên laptop, điện thoại |
| `đầu`, `cuối` | Độ to 100 ms đầu và cuối (dB). Bài để lặp mà `cuối` rất thấp là có đoạn nhỏ dần, phải cắt |

## Nghiệm thu
| Kiểm | Đạt khi |
|---|---|
| Tiếng báo nguy hiểm | Thu ở khoảng cách xa nhất còn cần né, `M` to hơn `LUFS` của nhạc **lúc đó** ít nhất 3 LU |
| Thứ bậc | Nổ, trùm > hạ quái, trúng đòn > bắn, chém > bước chân, bấm nút. Đo cả tiếng hàng xóm. Cùng vai lệch nhau không quá 3 LU |
| Thêm lực | Sửa chất trước, to hơn sau: 2 đến 3 LU là nghe rõ khác, quá 5 LU là lấn tiếng khác. Tiếng lặp liên tục thì càng phải dè |
| Loa nhỏ | `M` + `loa nhỏ` không thấp hơn **tiếng cũ**. Tiếng hoàn toàn mới: không thấp hơn tiếng cùng vai khác |
| Lặp | File: `--seam` báo ổn. Nhạc code: theo mục Nhạc ở make.md. Nhạc trận dài ít nhất 60 giây mới lặp |
| Không vỡ | `đỉnh` dưới 0 trong file, và trong bản thu qua bàn trộn |
| Giấy phép | Mỗi file có tác giả, link, giấy phép trong `CREDITS.md`; file máy sinh, sửa ở script |
| Dựng lại | Chạy script hai lần, `cmp` trùng từng byte |
| Hợp cảnh | Người dùng đã nghe và chọn |

Mức đã dùng ở Hầm Ngục. **Game khác thì cân theo tiếng đang có của chính nó**, bảng này chỉ để tham khảo (file, LUFS): nhạc -18 rồi hạ bằng hệ số trong game; `M` của nổ trùm -13, gầm -15, báo đòn và trúng đòn -19, bắn -22, chém -25, bấm nút -29, bước chân -31. Qua bàn trộn, âm lượng mặc định 0,8, 0,6, 1: nhạc đi đường -30, đánh -27, trùm -25, tiếng nền hang -38. Hệ số của bài mới trong game: thu bằng `--files --bus music` với hệ số 1, rồi lấy `10 ** ((đích - đo được) / 20)`. Đừng chép hệ số của bài khác.

## Dễ sai nhất
- **Nhạc quá to, tiếng quan trọng quá nhỏ.** Hai thứ chỉnh riêng thì đều nghe ổn. Phải đo chung qua bàn trộn.
- **Tải nhạc ngay lúc mở trang.** 11 bài nặng khoảng 20 MB. Chỉ tải bài sắp dùng, và giải mã ra 40 đến 90 MB mỗi bài nên chỉ giữ một hai bài.
- **Lặp cả file mp3.** Mp3 chèn im lặng ở hai đầu, nên lặp cả file là hẫng. Dùng `save_loop` và `loopStart`, `loopEnd`.
- **Cú nặng toàn trầm.** Đeo tai nghe thì rung, mở laptop thì im. Thêm lớp dải giữa.
- **Tin nhãn giấy phép.** Nhãn do người đăng tự khai, nên `source.py` chỉ lấy từ danh sách đã đọc. Xem find.md trước khi thêm nguồn.
- **Dừng lại hỏi khi chưa có gì để nghe.** Người dùng muốn mở một trang, không muốn trả lời câu hỏi.
- **Lộ bí mật bằng tiếng**: Prop Hunt, kẻ giả dạng ở Hầm Ngục. Tiếng chân, tiếng thở không được tố ai đang trốn.
