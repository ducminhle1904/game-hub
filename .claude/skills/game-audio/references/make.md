# Tự tạo và trộn tiếng

Mọi thứ nằm trong `scripts/kit.py`. Viết script dựng ở ngoài repo lúc thử; được duyệt rồi thì đưa vào `packages/assets/tools/` ([wire.md](wire.md)).

```python
import sys; sys.path.insert(0, '<repo>/.claude/skills/game-audio/scripts')
from kit import *
# trùm giậm đất: lực (trầm) + chất (đá thật, hạ tông cho nặng) + gõ dải giữa cho loa nhỏ + bụi
slam = mix(1.5, (0, st(thump(.6, 105, 34, 5.5, 4)), .6),
                (0, to(rate(load('raw/80-cc0-rpg-sfx/x/item_stone_01.ogg'), .5), -16), 1),
                (0, st(knock()), .5),
                (0, st(crack(.3, 300, 1600, 14)), .5))
save('moi/slam.mp3', finish(slam, -15, .35))
```

## Công thức một tiếng
Nghĩ theo lớp, mỗi lớp một việc. Ba lớp là đủ, lớp nào bỏ đi mà không ai nhận ra thì bỏ.

| Lớp | Việc | Lấy từ |
|---|---|---|
| Chạm | Cho biết **đúng lúc**: 10 đến 50 ms đầu | `knock`, `crack`, mẫu gỗ, kim loại |
| Thân | Cho biết **cái gì**: chất liệu | Mẫu thật, đổi `rate` |
| Lực | Cho biết **nặng cỡ nào** | `thump`, `sweep` đi xuống |
| Đuôi | Cho biết **ở đâu** | `reverb`, mảnh vỡ rơi trễ 50 đến 200 ms |

Mẫu có sẵn trong repo, dùng ngay: `load('packages/assets/public/sfx/breakWood_0.mp3')`. Trộn mẫu của người khác thì giấy phép **không phải** "tự tạo": trong `danh-sach.json` ghi `"from": ["raw/a.ogg"], "made": true` cho file từ `source.py`; mẫu có sẵn trong repo thì ghi tác giả, link, `"license": "CC0"`. Ghi lại đúng như vậy trong `CREDITS.md`.

Đưa từng mẫu về cùng mốc bằng `to(x, -20)` trước khi trộn, không là hệ số vô nghĩa. Kết thúc luôn bằng `finish(x, lufs, wet)`.

| Cần | Ghép |
|---|---|
| Bắn tên | `sweep(.14, 240, 95) * decay(.14, 28)` + `pluck(160, .3) * decay(.3, 16)` + `whoosh(.3, 900, 5200)` |
| Súng năng lượng | `crack(.08, 900, 6000, 60)` + `np.tanh(2.5 * sweep(.22, 1500, 140) * decay(.22, 16))` + `thump(.22, 190, 55, 16)` + `knock`. Cả tiếng dưới 0,5 giây, `tail=.3` |
| Quái bị hạ | `knock(.18, 900, 320, 18)` + mẫu vỡ hạ tông + `sweep(.35, 620, 70)` đi xuống + `crack` thứ hai trễ 100 ms |
| Vung, lướt né | `whoosh` nhỏ + vải thật. Nhân vật làm liên tục nên nhỏ và ngắn |
| Đâm trúng | gỗ thật + kim loại nhỏ hơn 7 LU + `thump(.13, 210, 75, 22)` |
| Bị đánh | `thump(.22, 260, 80, 14, 4)` + giáp thật nhỏ hơn 4 LU |
| Xương, đồ vỡ | hai tiếng gỗ lệch 50 ms + sỏi trễ 180 ms |
| Trùm gầm | hai tiếng thú ở `rate` .5 đến .6, lệch 100 ms, vang .45 |
| Báo đòn | `horn()` dâng dần + tiếng ting 1175 và 1763 Hz ở đầu. Nằm ở 400 đến 2600 Hz vì nhạc trùm ít đụng dải đó |
| Hồi sinh, được việc | `pluck` rải lên, cách 110 ms: 220, 330, 440, 523, 659, 880 Hz |
| Thua | `bell(110)`, 1,5 giây sau `bell(98)`, nền `choir` |
| Bước chân | 4 đến 6 file rời, game bốc ngẫu nhiên. Một file lặp lại là nghe ra máy |

Cao độ nói lên nghĩa: đi lên là tốt, đi xuống là xấu, dâng dần là sắp tới. Tiếng có cao độ thì lấy nốt trong giọng của bài đang chơi.

## Chỗ hay sai
- **Trầm không tới loa nhỏ.** `thump` hụt khoảng 19 LU. Xem cột `loa nhỏ`, thêm `knock`, `crack` ở 400 đến 3000 Hz tới khi `M` + `loa nhỏ` không thua tiếng cũ. Hai lần thử mà còn thua thì bớt `thump`: trầm ăn hết chỗ của độ to.
- **Tăng `drive` để to hơn** chỉ làm rè. To nhỏ chỉnh ở `finish`.
- **Dùng `np.random` chung.** Thêm một tiếng là mọi tiếng sau đổi theo. Mỗi hàm trong kit có `seed` riêng: hai tiếng cùng loại thì đổi `seed`.
- **Đuôi vang quá dài.** `finish` thêm 1,6 giây. Tiếng lặp nhanh thì `tail=.3`, không là đuôi chồng lên nhau và chiếm chỗ tiếng khác.
- **Vang hai lần.** Vang đã nướng vào file thì đừng cho game gửi qua bộ vang nữa.
- **Tiếng nghe hơn 5 lần một phút** (chém, bước, bấm nút): ngắn, nhỏ, ít vang, không có giai điệu. Để game đổi cao độ ngẫu nhiên ±7%.

## Nhạc
Nhạc thu sẵn có người chơi thật, có câu có đoạn: thử trước. Tự viết khi không bài nào hợp bối cảnh, khi nhạc phải đổi theo trận từng nhịp, hay khi chỉ cần nền thưa (chuông, tiếng ngân, gió).

### Tự viết bằng nhạc cụ thật
```bash
$PY $S/source.py get raw/harp 'vsco:Strings/Harp/*'
$PY $S/source.py get raw/cello 'vsco:Strings/Cello Section/spic/*'
$PY $S/source.py get raw/timp 'vsco:Percussion/Timpani/*'
```
```python
harp, cello = bank('raw/harp/*.wav'), bank('raw/cello/*.wav')      # {nốt MIDI: file}, tự sửa lệch quãng tám
BPM, BARS = 96, 32                                                 # 80 giây
CH = [(45, 0, 3, 7), (41, 0, 4, 7), (38, 0, 3, 7), (40, 0, 4, 7)]  # Am F Dm E: nốt gốc, ba bậc
lead = [(b * 4 + i * .5, CH[b % 4][0] + 12 + CH[b % 4][1 + k % 3] + 12 * (k // 3), 1, .5 + .2 * (i % 4 == 0))
        for b in range(BARS) if b % 8 != 7 for i, k in enumerate((0, 1, 2, 3, 4, 3, 2, 1) if b < 16 else (4, 2, 3, 1, 2, 0, 1, 2))]
bass = [(b * 4 + s, CH[b % 4][0], .5, .8 if s == 0 else .5) for b in range(8, BARS) for s in (0, 1.5, 3)]   # vào từ ô 9
x = tune(harp, lead, BPM, BARS, -20) + tune(cello, bass, BPM, BARS, -22)
save_loop('moi/di-duong.mp3', level(x))
```
`tune` quấn đuôi ngân về đầu nên lặp khít sẵn. Trống, đe, chiêng không có tên nốt thì tự đặt: `tune({0: glob.glob('raw/trong/*.wav')}, [(phách, 0, 4, mạnh), ...], BPM, BARS, -20)`. Thêm vang nhẹ thì làm trên hai vòng nối nhau rồi lấy vòng thứ hai.

Nghe cho ra nhạc, không ra máy: viết giai điệu có câu hỏi và câu đáp, mỗi 4 ô một chỗ nghỉ; bè vào dần, rút ra ở giữa; đoạn B đổi hợp âm hay đổi nhạc cụ chính; phách 1 mạnh hơn. Màu theo bối cảnh: Hy Lạp là đàn hạc, sáo, trống khung, giọng Rê Dorian; Nhật là thang `0 1 5 7 8`, sáo, trống lớn thưa; hang tối là contrabass kéo dài, chuông, gần như không trống; lén lút là pizzicato, clarinet, nhịp thưa.

### Nhạc bằng code trong game

- **Đã có máy chơi nhạc bằng code**: nhạc cụ ở `packages/core/src/audio/synth.ts`, bài viết bằng bảng hợp âm và chuỗi bước ở `games/dungeon/client/src/audio/music.ts` (`SONGS`). Thêm bài là thêm một dòng, không tốn file tải.
- Đừng để vòng dưới 30 giây: bài trùm cũ của Hầm Ngục lặp sau 7,3 giây và là lý do phải làm lại. Ít nhất 16 ô nhịp, có đoạn A và B, có chỗ nghỉ.
- Trận đánh: 110 đến 140 nhịp một phút. Đi đường: 60 đến 80, thưa nốt. Câu đố: ít trống, để đầu óc nghĩ.
- Chừa dải 400 đến 2600 Hz bớt dày ở nhạc trùm, cho tiếng báo đòn: bè chính nhịp thưa hoặc nằm thấp, nhịp nhanh để trống lo.

### Nhạc code nghe chán
`--find` và `--seam` không dùng cho nhạc code: nó không có file. Xem thẳng bảng bài hát:
1. **Vòng dài bao nhiêu**: số ô nhịp × 4 × 60 / bpm (chia cho tốc độ nếu game tăng nhịp), so với một ván. Trốn Tìm: 59 đến 98 giây, hiệp 180 giây, tức nghe lại 2 đến 3 lần.
2. **Trong vòng có gì mới**: dạng A A B A là ba phần tư thời gian nghe một đoạn. Thường đây mới là chỗ chán, không phải độ dài.
3. **Nhạc có đổi theo trận không**: lớp nào vào lúc nào, có lúc nào nghỉ không.

Sửa theo thứ tự rẻ trước: bớt lớp ở lượt hai, đổi nhạc cụ bè chính mỗi vòng, thêm đoạn C, cho lớp trống vào theo mức căng, rồi mới viết bài mới hay thay bằng nhạc thu. Cho nghe thử bằng cách thu hai bản qua `--scene`.

## Lặp một bài
```python
x = cut(load('raw/.../bai.ogg'), 0, 196)       # bỏ đoạn nhỏ dần ở cuối
points = {}
points['di'] = save_loop('music/di.mp3', level(crossfade(x, 3)))                # không có điểm lặp sẵn
y, at = loop_at(load('raw/.../trum.wav'), 44.207, 115.707, start=0)             # có mở đầu, số lấy từ --find
points['trum'] = save_loop('music/trum.mp3', level(y), at)
points['san'] = save_loop('music/san.mp3', level(load('raw/.../loop.wav')))     # tác giả đã làm khít
```
Ghi `points` ra `music.json` rồi chấm bằng `--seam`. `HẪNG ĐỘ TO` là nối chỗ to với chỗ nhỏ: chọn cặp khác, hoặc `crossfade` dài hơn. `LỤP BỤP` là sóng nhảy: dùng `loop_at` thay vì cắt thẳng. Máy chấm không biết nhạc có lỡ nhịp không: nhạc có trống thì độ dài vòng phải là số chẵn ô nhịp (`60 / bpm * 4` giây mỗi ô), và nhờ người dùng nghe đúng chỗ nối.
