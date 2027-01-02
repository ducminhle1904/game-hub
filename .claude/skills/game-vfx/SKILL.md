---
name: game-vfx
description: Làm, sửa và nghiệm thu hiệu ứng (VFX) và chuyển động của chủ thể trong Game Hub - đòn đánh, phép, nổ, trúng đòn, hạt, sét, khói, vòng báo, cùng dáng đứng, chạy, gồng, vung, giật lùi, chết, nảy của nhân vật, quái, đồ vật. Có công cụ quay từng khung thành tấm phim kèm số đo (đỉnh lúc nào, phủ bao nhiêu màn hình, nháy quá ngưỡng, lệch giữa 30 và 144 khung/giây, khựng shader, giật, trượt chân). Nạp khi người dùng nói "làm hiệu ứng", "thêm effect", "chiêu này nhìn yếu", "nổ chưa đã mắt", "rối mắt, không thấy quái đâu", "chói quá", "nhân vật cứng như tượng", "chuyển động giật", "chân trượt trên đất", "vung kiếm không có lực", "test hiệu ứng", và nạp kèm surgical-coding khi sửa code vẽ hiệu ứng hay hoạt hình. Use for game VFX, particles, shaders for spells or impacts, procedural animation, animation polish, squash and stretch, and for checking an effect frame by frame. Không dùng cho luật chơi, nhớ phím, độ khó (game-keywords), dựng model (blender-model), hay chuyển động của giao diện HTML.
---

# Hiệu ứng và chuyển động

Hiệu ứng hỏng thường vì không ai xem nó ở đúng tốc độ khung: ảnh chụp một phát trúng lúc đẹp nhất, còn chỗ sai nằm ở khung thứ hai, lúc tàn, hay trên máy 144 Hz. Nên ở đây luôn **quay phim trước, sửa sau, quay lại cùng lệnh**.

## Các bước
1. **Viết một câu: hiệu ứng này báo cho người chơi điều gì**, ai cần đọc nó, trong bao lâu. Không viết được thì chưa làm. Đọc `CLAUDE.md` của game đó.
2. **Quay hiện trạng** (lệnh dưới), mở tấm phim ra xem, ghi số. Làm mới hoàn toàn thì quay một hiệu ứng gần giống làm mốc.
3. **Chia nhịp trước, vẽ sau.** Ghi mốc ms cho ba đoạn: gồng, đỉnh, tàn. Dựng bằng hình đơn giản đã có, quay, chỉnh nhịp cho đúng rồi mới thêm hạt và màu: nhịp sai thì thêm hạt không cứu được.
4. **Thử bằng `--do` trước khi sửa code**: ghi đè hàm ngay trong trang quay, có số trước và sau rồi mới xin duyệt.
5. **Thêm từng lớp**, mỗi lần một lớp, quay lại. Lớp nào bỏ đi mà câu ở bước 1 vẫn đọc được thì bỏ.
6. **Nghiệm thu** theo bảng dưới, rồi cho agent khác chấm mù nếu là hiệu ứng lớn ([testing.md](references/testing.md), mục Chấm mù).

| Việc | Đọc |
|---|---|
| Hiệu ứng: nhịp, lớp, màu, cách làm từng loại, chỗ có sẵn trong repo | [references/vfx.md](references/vfx.md) |
| Chuyển động: gồng, vung, giật, đứng thở, lò xo, trượt chân | [references/motion.md](references/motion.md) |
| Cách bật hiệu ứng ở từng game, đọc số, chấm mù | [references/testing.md](references/testing.md) |

## Quay phim
Cần vite đang chạy (`PORT=5231 SERVER_PORT=5232 NO_HMR=1 pnpm exec vite --bypass-lock` nếu cổng thường có người dùng). Không sửa code game.
```bash
node .claude/skills/game-vfx/scripts/film.mjs 'http://127.0.0.1:5231/dungeon/dev-actors.html?scene=foes' /tmp/phim/no \
  --do "dev.emit({k:'boom',x:0,z:0,r:3})" --rates 30,144
```
Ra `no-1.png` (tấm phim và đường cong), `no-2.png` (khung đỉnh đúng cỡ người chơi thấy, kèm bản xám), `no.json`. Thoát mã 1 khi có mục `HỎNG`. Đồng hồ và số ngẫu nhiên bị khoá, nên chạy lại ra đúng hình cũ và so trước sau được. Thêm `--track` để đo chuyển động, `--setup` để dựng cảnh hay đặt máy quay cho cả hai lượt, `--calm` để giả lập người bật giảm chuyển động, `--len` khi hiệu ứng dài.

Phải **mở ảnh ra xem**; số chỉ bắt lỗi, không biết đẹp xấu. Khi xem, hỏi "lỗi nặng nhất là gì", đừng hỏi "ổn chưa".

## Nghiệm thu
| Kiểm | Đạt khi |
|---|---|
| Đọc được | Xem bản xám của khung đỉnh vẫn thấy ai đánh, trúng đâu, vùng nguy hiểm tới đâu |
| Đúng lúc | Đỉnh trùng khung có sát thương, lệch không quá 2 khung (33 ms). Cú trúng thì hiện ngay khung đầu |
| Đúng chỗ | Vùng vẽ trùng vùng tính trúng, gọi chung hàm hình của `shared/`; mỗi tia, mỗi chớp nằm trên một thứ thật sự bị trúng |
| Tàn gọn | Sau đỉnh, không gì che quái và người quá 0,5 giây; không tắt phụt |
| An toàn | Nháy tối đa 3 lần một giây (WCAG 2.3.1). Có `LƯU Ý sát ngưỡng` thì giảm luôn |
| Mọi máy | `--rates 30,144` không báo hỏng |
| Không khựng | Không biên dịch shader, không rò buffer; số lệnh vẽ thêm vào nằm trong ngân sách của game |
| Có tiếng | Tiếng phát cùng khung với đỉnh, hoặc cùng lúc bắt đầu gồng nếu là báo đòn. Chưa có thì làm theo skill `game-audio` |
| Nhiều cái một lúc | Bật 4 cái chồng nhau vẫn thấy nhân vật mình |
| Giảm chuyển động | Tắt rung và nháy đi vẫn hiểu chuyện gì vừa xảy ra |

## Dễ sai nhất ở repo này
- **Lớp phụ mạnh hơn lớp chính.** Đường cong đạt đỉnh sau cú đánh vài trăm ms là vòng trang trí đang át nó: mắt nhìn vòng, không nhìn cú đánh.
- **Tia, đạn, vòng chỉ để trang trí mà trông như trúng.** Tia lan phải nối tới con thật sự bị trúng. Sự kiện không mang danh sách nạn nhân thì phải xin thêm vào sự kiện, đừng toả bừa.
- **Khói và chớp che người** còn lâu sau khi chuyện đã xong.
- **Phản hồi bị nuốt khi trúng liên tiếp.** Trạng thái khựng có hồi riêng, nên phát thứ hai, thứ ba thường chỉ còn chớp. Quay một loạt đòn, đừng quay một đòn.
- **Mỗi khung một hình ngẫu nhiên mới** (tia sét, lửa) thì máy 144 Hz nháy dày hơn máy 60 Hz. Đổi hình theo giây, 8 đến 12 lần, cường độ giữ gần đều.
- **Thêm đèn hay vật liệu giữa trận**: thêm đèn thì hình đứng tới 3 giây, vật liệu mới thì hiện trễ, hiệu ứng ngắn có khi hết rồi mới hiện. Đèn đưa vào cảnh từ lúc nạp, để cường độ 0; vật liệu có sẵn trong cảnh hoặc đưa trước cho `pipe.guest`.
- **Hiệu ứng lúc nhân vật vừa xuất hiện bị mất sạch.** Sự kiện tới cùng gói tin với nhân vật, hình chưa dựng nên chớp, sóng, dáng gầm không có chỗ đặt. Trang xem trước không lộ vì ở đó nhân vật đã đứng sẵn: kiểm trong trận thật (testing.md, mục Giới hạn). Cách sửa: dựng hình rồi mới diễn sự kiện, như `snapshot` ở `dungeon/client/src/main.ts`.
- **Hiệu ứng lộ bí mật**: Prop Hunt, kẻ giả dạng ở Hầm Ngục. Người khác không được thấy thứ luật đang giấu.
- **Dừng mô phỏng để khựng hình**: client sẽ lệch server. Chỉ dừng hoạt hình.

## Khi trả lời
Đưa ảnh trước và sau cùng một lệnh quay, số trước và sau, và điều còn chưa chắc. Cảm giác "đã" chỉ người chơi thử mới xác nhận được, đừng tự nhận.
