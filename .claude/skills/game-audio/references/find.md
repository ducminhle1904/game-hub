# Tự tìm và tải âm thanh

Bạn tự làm hết: tìm, tải, đo, chọn. Nguồn nào máy được vào thì cứ lấy, không hỏi. Người dùng chỉ vào ở cuối, nghe trang HTML. **Trang đó phải đủ dùng mà họ không phải tải gì**; link để họ tự tải chỉ là phần thêm, xem [Gợi ý link](#gợi-ý-link-để-người-dùng-tự-tải).

Repo này **công khai**, nên file đưa vào là phát lại cho cả thiên hạ. Vì vậy chỉ dùng CC0.

## Lấy ở đâu
```bash
$PY $S/source.py search stone door heavy --kind sfx          # tiếng động
$PY $S/source.py search boss fight --kind music --max 40     # nhạc, có thời lượng
$PY $S/source.py search cello timpani --kind inst            # nhạc cụ thu từng nốt, để tự viết nhạc
$PY $S/source.py get <thư mục raw> '<mã>' '<mã>' ...         # mã lấy từ search, * là nhiều file
```
| Loại | Nguồn trong `source.py` | Hợp với |
|---|---|---|
| `sfx` | Khoảng 4.000 tiếng của Kenney, rubberduck, Ben Burnes, The Motion Monkey, Warfork | Mọi tiếng động. Phép thuật, thú, kim loại, đá, nước, giao diện |
| `music` | Komiku, Monplaisir, Loyalty Freak Music, HoliznaCC0: nghệ sĩ tự phát hành CC0 | Komiku viết nhạc game: đánh, trùm, đi đường, cửa hàng, hài. Loyalty Freak có nhạc ma vui |
| `inst` | VSCO 2 CE, VCSL: dàn nhạc và nhạc cụ thu thật | Nhạc cổ đại, hùng tráng, nhạc hợp đúng một cảnh: xem [make.md](make.md), mục Nhạc |

`get` ghi tác giả, link, giấy phép vào `sources.json` cạnh file. `preview.py` đọc thẳng từ đó, `CREDITS.md` cũng chép từ đó, đừng gõ tay.

- Trước đó xem kho trong repo: `packages/assets/public/sfx/*.mp3`, tên theo khoá ở `manifest.json`, khoá nào từ mẫu nào của Kenney ghi ở `MAP` trong `packages/assets/tools/build-audio.mjs`. Trên máy có `~/git/game-assets-raw/` thì xem luôn.
- Từ khoá tiếng Anh, 2 đến 3 từ: chất liệu, hành động. Ít kết quả thì đổi từ gần nghĩa, đừng thêm từ.
- Nhạc tìm theo tâm trạng, một hai từ: `spooky`, `run`, `fight`, `boss`, `adventure`, `happy`, `funny`, `sad`, `night`, `calm`, `halloween`. Từ hẹp như `sneaky`, `mystery` không có. Đồng, chuông, đe, chiêng: tìm cả `--kind inst` (`anvil`, `gong`).
- Tên bài nhạc hay đùa, không nói lên chất nhạc. Lấy rộng 8 đến 12 bài rồi chọn bằng số đo.
- Tìm hai ba lượt mà không có thì [tự tạo](make.md), đừng đi tìm trang khác mãi.

## Chọn khi không nghe được
```bash
$PY $S/measure.py --music <thư mục raw>     # nhịp, giọng, độ dày, lên xuống
$PY $S/measure.py <thư mục raw>             # độ to, sáng tối, loa nhỏ
```
| Cảnh | Nhịp | `gõ/giây` | `sáng Hz` | Giọng |
|---|---|---|---|---|
| Trùm, rượt đuổi | 120 đến 160 | trên 4 | trên 350 | thường là thứ |
| Đánh quái | 100 đến 140 | 3 đến 6 | trên 500 | thứ |
| Đi đường, khám phá | 60 đến 100 | dưới 3 | dưới 600 | thứ thì u ám, trưởng thì ấm |
| Câu đố | 70 đến 100 | 1 đến 3 | tuỳ | ít `lên xuống` |
| Vui, lén lút, hài | 90 đến 130 | 2 đến 5 | tuỳ | trưởng hay thứ đều được |
| Menu, nghỉ | 60 đến 90 | dưới 2 | dưới 500 | trưởng |

Số trong bảng là chỗ bắt đầu, và máy có thể đo nhịp thành gấp đôi hay một nửa: nhịp 75 mà `gõ/giây` trên 5 thì coi là 150. Máy chỉ biết trưởng và thứ, không biết các điệu khác. Loại ngay: bài dưới 60 giây cho trận đánh; bốn phần bài chênh quá 10 dB (có đoạn gần im); tên có `song`, `vocal`, `feat`. Lời hát thì máy không biết chắc: ghi trên trang để người dùng để ý. Bài của cùng một chương nên gần giọng nhau.

Còn lại hai ba bài ngang nhau thì **đưa cả vào trang nghe**, mã N1a, N1b, đánh dấu bản đề nghị. Đó là chỗ người dùng quyết định, không phải chỗ dừng lại hỏi.

## Gợi ý link để người dùng tự tải
OpenGameArt có nhiều nhạc và tiếng CC0 hay nhưng cấm agent vào. Nên làm xong phần của mình rồi thì gợi ý thêm vài link ở cuối trang nghe:
1. Tìm bằng công cụ tìm web, giới hạn `opengameart.org`, mỗi lần một món: `greek boss battle music loop CC0`. Công cụ này hỏi máy tìm kiếm, không mở trang đó. Không có công cụ tìm web thì bỏ qua phần này.
2. Chọn 2 đến 5 link cho những chỗ bản của mình còn yếu, ưu tiên dạng `/content/<tên>`. Chỉ ghi điều kết quả tìm có nói. Bạn chưa mở trang nên không khẳng định giấy phép, thời lượng hay chất lượng.
3. Ghi vào `links` của `danh-sach.json` (mẫu ở đầu `preview.py`). Trang tự kèm lời dặn: không bắt buộc, xem ô License có CC0, bỏ file vào đâu.

**Khi họ báo đã tải**: file nằm ở `~/git/game-assets-raw/<tên>/`, `<tên>` là đuôi link. Giải nén vào `<tên>/x/`. Hỏi tên tác giả và ô License nếu họ chưa nói, vì bạn không xem được trang. Không phải CC0 thì không dùng. Rồi tự ghi `sources.json` cạnh file, cùng dạng `source.py` ghi (`src`, `author`, `url`, `license`), đo, và đưa vào trang nghe như mọi bản khác.

## Thêm nguồn mới
Chỉ khi các nguồn trên không đủ, và đủ cả bốn điều, rồi thêm vào `REPOS` hay `ARTISTS` trong `source.py`:
1. `https://<trang>/robots.txt` không có `Claude-Code`, `ClaudeBot`, `anthropic-ai` kèm `Disallow: /`, và nhóm `*` không cấm đường dẫn cần gọi. Kho GitHub thì đọc qua `gh`.
2. Giấy phép CC0 ghi trong chính gói đó hay trên trang của chính tác giả. Nhãn CC0 do người khác gắn thì không tính: trên Internet Archive cả nhạc Skyrim, Dragon Ball cũng mang nhãn CC0. Kho gom nhạc không ghi tác giả thì bỏ.
3. Biết ai làm ra.
4. Không cần đăng nhập, không cần khoá.

**Không gọi bằng bất cứ cách nào** (curl, script, công cụ đọc trang, trình duyệt tự động, đổi User-Agent), kiểm ngày 2/1/2027: opengameart.org (cấm đích danh `Claude-Code`), freesound.org (cấm `ClaudeBot`), openverse.org và API của nó (cấm `anthropic-ai`). Kenney.nl chặn lệnh tự động, nhưng các gói của Kenney đã có trong `sfx`. Phần lớn gói của rubberduck trên OpenGameArt cũng đã có ở đó.

Không dùng: CC-BY, OGA-BY (phải ghi tên ở chỗ người chơi thấy), CC-BY-SA, GPL, NC, ND, và giấy phép riêng của trang như Pixabay, Mixkit, Sonniss, Zapsplat (thường cấm phát lại file rời).
