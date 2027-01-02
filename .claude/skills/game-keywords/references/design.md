# Thiết kế: ý tưởng, vòng chơi, người mới, độ khó

## Bản một trang
Viết trước khi code game mới, gửi người dùng duyệt. Giữ dưới 450 chữ: dài hơn là đang giấu chỗ chưa nghĩ ra.

```markdown
# <Tên>
**Một câu:** <thể loại> ở <bối cảnh>, bạn <động từ chính> để <mục tiêu>, nhưng <thứ cản>.
**Khác gì:** <một điều mà các game đang có trong hub không làm được>
**Vòng 30 giây:** <làm> → <phản hồi> → <được gì> → <vì sao làm lại>
**Vòng một ván (phút):** <mở đầu> → <căng dần> → <đỉnh> → <kết>
**Vì sao mai chơi lại:** <thứ mở ra, thứ đổi khác, hay bạn bè>
**Số người:** <min-max>; chơi một mình thì <bot, robot hay luật đổi>; có người rớt mạng thì <...>
**Thắng / thua:** <điều kiện cụ thể>
**Điều khiển:** <chuột phím>; <chạm, hoặc ghi rõ chưa có>
**Nghe thế nào:** <nhạc cụ, chất liệu>; ba tiếng quan trọng nhất: <...>
**Bản thử đầu tiên:** <một động từ, một phòng trống, khối xám> — đạt khi <quan sát được gì>
**Chưa làm:** <danh sách>
```
- "Một câu" không có động từ của người chơi thì chưa phải game.
- Bản thử đầu chỉ trả lời "vòng 30 giây có vui không". Chưa vui với khối xám thì model đẹp không cứu được.
- Hub đã có câu cá, trốn tìm, hầm ngục, sinh tồn. Liệt kê lại từ `games/*/game.json` trước khi viết "Khác gì".
- Duyệt rồi thì làm theo mục "Thêm game" ở `CLAUDE.md` gốc, dựng cảnh theo skill `game-engine`, làm tiếng theo skill `game-audio`.

## Chơi một lúc là chán
Tìm xem vòng nào đứt, đừng thêm nội dung vội:
1. Vòng 30 giây: tắt hết phần thưởng, hành động chính còn vui không? Không thì sửa cảm giác chơi trước ([feel.md](feel.md)).
2. Vòng một ván: phút thứ 10 có quyết định nào khác phút thứ 2 không?
3. Vòng nhiều ngày: mở lại game thì có gì đang dở, có gì mới?

Progression mở ra cách chơi mới thì bền hơn tăng chỉ số. Retention ở đây là nhóm bạn rủ nhau quay lại, không phải điểm danh hằng ngày. Repo chưa có công cụ đo người chơi quay lại: đừng nói số, hãy đề nghị ngồi xem người chơi thử.

## Năm phút đầu
FTUE (first-time user experience) là từ lúc mở trang tới lần đầu thấy vui.
- Mẫu tốt: `fishing/src/sim/tutor.ts`. Mỗi bước một việc, qua bước nhờ tín hiệu người chơi đã làm, làm trước thì bỏ qua bước thừa, làm hỏng thì lùi lại kèm lời động viên. Thuần, có test.
- homebound: `shared/story.ts` luôn cho đúng một việc tiếp theo, kèm chỗ để tới.
- Dạy bằng làm, một câu mỗi lần. Có bản lời cho phím và bản cho chạm.
- Lần thất bại đầu phải rẻ và hiểu được vì sao.
- Đo: người chưa biết game, không ai nhắc, mất bao nhiêu giây tới lần thành công đầu, dừng lại ở đâu. Máy chơi hướng dẫn tự động (kịch bản `tutor` của fishing) chỉ chứng minh không kẹt, không chứng minh dễ hiểu.

## Độ khó
Đường cong độ khó là răng cưa: khó dần, nghỉ sau đỉnh, thêm một thứ mới mỗi lần. Đổi số trong `config.ts` thì đo bằng bot trước và sau:

| Game | Lệnh (trong thư mục game) |
|---|---|
| dungeon | `npx tsx tools/balance.ts --runs 40 --size 1..4 --level 1` |
| homebound | `pnpm exec tsx tools/sim.ts --human` |
| prop-hunt | `npx tsx tools/balance.ts --rounds 960 --level 1` |
| fishing | `pnpm test tests/balance.test.ts` |

Mẫu nhỏ lệch nhiều (prop-hunt 120 vòng mỗi map vẫn ±9 điểm). Bot đo được tỉ lệ thắng và thời lượng, không đo được vui.
