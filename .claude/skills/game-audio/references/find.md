# Tìm âm thanh và kiểm giấy phép

Repo này **công khai**, nên file âm thanh đưa vào là phát lại cho cả thiên hạ. "Miễn phí dùng trong game" chưa đủ, phải được phép phát lại cả file.

## Thứ tự tìm
1. **Kho trong repo**: `packages/assets/public/sfx/*.mp3`, tên theo khoá ở `manifest.json`; khoá nào từ mẫu nào của Kenney ghi ở `MAP` trong `packages/assets/tools/build-audio.mjs` (mọi gói Kenney là CC0). Cả `public/dungeon-audio/`. Đổi `rate` và trộn thêm lớp là ra tiếng khác.
2. **Gói gốc đã tải trên máy**: thường ở `~/git/game-assets-raw/`, không thấy thì hỏi, người dùng vắng mặt thì bỏ qua bước này. Trong gói còn nhiều file chưa dùng tới. Tên các gói đã dùng: `packages/assets/tools/dungeon-audio/CREDITS.md`.
3. **Tìm web**, dưới đây.
4. **Tự tạo**: [make.md](make.md).

## Trang nào bạn được tự lấy
Kiểm ngày 2/1/2027. Trước khi cho script gọi trang nào, đọc `https://<trang>/robots.txt`: có `Claude-Code`, `ClaudeBot`, `anthropic-ai` kèm `Disallow: /`, hoặc nhóm `*` cấm đường dẫn đó, thì **không gọi**. Tính cả `curl`, script, công cụ đọc trang web và trình duyệt tự động. Công cụ tìm web thì được, vì nó hỏi máy tìm kiếm chứ không mở trang đó. Không đổi User-Agent để vòng qua.

| Trang | Script, trình duyệt tự động | Ghi chú |
|---|---|---|
| opengameart.org | **Không**: cấm đích danh `Claude-Code` | Kho CC0 hợp game nhất. Người dùng tải |
| freesound.org | **Không**: cấm `ClaudeBot`, và cấm mọi bot vào `/search/`, `/apiv2/` | Người dùng tải, cần tài khoản |
| openverse.org và API | **Không**: cấm `anthropic-ai` | |
| kenney.nl | Chặn lệnh tự động (403) | Mọi gói là CC0. Người dùng tải |
| archive.org | Được | Nhãn CC0 sai rất nhiều: nhạc Dragon Ball, remix Nine Inch Nails cũng ghi CC0. Chỉ lấy bản do chính tác giả đăng |
| commons.wikimedia.org | `/w/` và `/api/` bị cấm; file ở `upload.wikimedia.org` thì được | Rất ít tiếng hợp game |

Nên cách làm là **bạn tìm và lọc, người dùng bấm tải**.

## Cách làm
1. Dùng công cụ tìm web, mỗi lần một món, bằng tiếng Anh: chất liệu, hành động, loại, `CC0`, tên trang. Ví dụ `stone door open sound effect CC0 opengameart`, `koto boss battle loop CC0 opengameart`. Gửi vài câu cùng lúc. Nhạc thì thêm nhạc cụ hay vùng đất: `greek lyre`, `taiko`, `war drums`, `dark ambient loop`.
2. Kết quả tìm **không phải bằng chứng giấy phép**: nó thường chỉ có tên và link, đoạn tóm tắt có khi sai.
3. Đưa người dùng một bảng ngắn, mỗi món 2 đến 3 ứng viên: mã, dùng cho gì, link, vì sao hợp, **"cần xem: ô License(s) ghi đúng CC0"**. Nói rõ là bạn **chưa mở được trang**, chưa biết độ dài: gửi dư ứng viên vì sẽ phải loại bớt sau khi đo. Ưu tiên link dạng `/content/<tên>`; `/node/<số>` là cùng trang nhưng khó nhớ. Kèm một chỗ để bỏ file: `<thư mục raw>/<tên>/`, `<tên>` là đuôi link. Trên OpenGameArt người dùng tự lọc được: trang Advanced Search, Art Type là Music hoặc Sound Effect, License là CC0, xếp theo Favorites.
4. Người dùng báo đã tải thì giải nén vào `<tên>/x/`, đo hết bằng `measure.py`, loại theo số đo, rồi dựng trang nghe thử.

Người dùng không muốn tải thì nói thẳng là sẽ dùng kho có sẵn và tự tạo, rồi làm tiếp, đừng dừng lại.

## Giấy phép
| Ghi | Dùng ở đây |
|---|---|
| CC0, Public Domain | Được. Vẫn ghi nguồn vào `CREDITS.md` |
| CC-BY, OGA-BY | Chỉ khi người dùng đồng ý: phải ghi tên tác giả ở chỗ người chơi thấy |
| CC-BY-SA, GPL | Không: kéo theo điều kiện cho phần còn lại |
| NC, ND, "Sampling" | Không |
| "Royalty free", giấy phép riêng của trang (Pixabay, Mixkit, Sonniss, Zapsplat) | Không: cho dùng trong sản phẩm nhưng thường cấm phát lại file rời |
| Không ghi gì | Không |

Một trang ghi nhiều giấy phép thì được chọn một: có CC0 trong đó là được.

**Nghi ngờ nhãn khi**: tên bài, tên phim, game, ca sĩ nổi tiếng; người đăng không phải người làm ra; cả bộ mấy trăm bài đủ thể loại; có lời hát; bình luận dưới trang nói là của người khác; phần mô tả ghi khác với ô giấy phép. Nghi thì bỏ, món khác còn nhiều.

## Chọn ứng viên bằng số đo
- Nhạc: dài ít nhất 60 giây, `rộng%` trên 2, tên hay mô tả có `loop`. Không có `loop` thì `--find`.
- Bài có `cuối` dưới -40 dB là nhỏ dần rồi tắt: cắt đoạn đó rồi `crossfade`.
- `đỉnh` chạm 0 mà `LUFS` trên -9 là bản nén bẹp, nghe lâu mệt.
- Tiếng ngắn: `đầu` phải cao ngay. Có im lặng đầu file thì cắt, không là bấm xong mới kêu.
- Nhạc trận và nhạc đi đường của cùng một chương nên chung màu nhạc cụ.
