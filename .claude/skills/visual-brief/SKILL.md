---
name: visual-brief
description: Trình bày một đề xuất, bản đánh giá, kết quả nghiên cứu, kế hoạch hay so sánh phương án thành MỘT file HTML nhiều hình ít chữ - wireframe màn hình, truyện tranh luật chơi, bản đồ tầng, phòng nhìn từ trên, biểu đồ, lộ trình, thẻ chọn. Nạp khi người dùng nói "trình bày cho mình", "tổng hợp thành file HTML", "vẽ wireframe cho dễ hình dung", "đừng nhiều chữ", "minh hoạ cho mình xem", hoặc khi sắp gửi người dùng một bản đánh giá dài mà họ phải chọn hay duyệt. Không dùng cho một biểu đồ lẻ hay một sơ đồ lẻ trong chat.
---

# Trang trình bày nhiều hình

Người duyệt không đọc báo cáo dài, họ nhìn hình rồi chọn. Trang tốt là trang mà lướt chỉ xem hình và tiêu đề vẫn biết: đề nghị gì, trông ra sao, tốn bao nhiêu, mình phải chọn gì.

## Các bước
1. **Chốt nội dung trước khi vẽ.** Đọc hết nguồn, chọn **một** đề nghị. Đối chiếu số với nguồn là đủ, không phải đo lại. Hai nguồn ra số khác nhau thì ghi là chưa biết, đừng chọn số đẹp hơn.
2. **Ghi ra các câu người duyệt sẽ hỏi**, mỗi câu thành một mục, mỗi mục chọn một hình theo bảng dưới. Câu nào không có hình thì gộp vào mục khác hoặc đưa xuống khối gập.
3. **Xem hình thật trước khi vẽ phác thảo.** Mở game hoặc ảnh có sẵn ở `games/<id>/docs/images/` để khung giao diện, màu, dáng nhân vật giống thật. Có ảnh dựng thử trong game thì dùng ảnh, đừng vẽ lại.
4. **Viết script dựng trang** ở thư mục tạm, ngoài repo: chép phần cần dùng từ [examples/mau.py](examples/mau.py), import `scripts/visual_kit.py` và `scripts/scene.py`. Tham số của từng hàm nằm trong docstring; cách ghép xem mục [Ghép hình](#ghép-hình).
5. **Dựng, kiểm, mở ảnh ra xem**, sửa rồi lặp lại cho tới khi sạch:
   ```bash
   python3 <script của bạn> && node .claude/skills/visual-brief/scripts/check_page.mjs <trang.html> --out <thư mục ảnh>
   ```
   Lệnh này bắt chữ đè nhau, chữ bị cắt, chữ quá nhỏ, ảnh thiếu, trang tràn ngang, ở cả nền sáng, nền tối, máy tính và điện thoại. Dòng `cuộn` nghĩa là trên điện thoại phải vuốt ngang mới thấy hết: chấp nhận được với bản đồ hay đường độ căng, không chấp nhận với cột. Nó không biết hình có dễ hiểu không: tự xem từng ảnh và hỏi "che chữ đi thì có hiểu hình này nói gì không".
6. **So lại từng con số trên trang với nguồn** rồi mới giao.

## Hỏi gì thì vẽ gì
| Người duyệt hỏi | Vẽ | Hàm |
|---|---|---|
| Nó trông thế nào? | Một cảnh lớn đầu trang, có khung giao diện | `Scene(960, 540)` + `Page.header` |
| Luật chơi ra sao? | Truyện tranh 3 đến 4 khung, mỗi khung một việc | `strip` |
| Màn hình, menu đổi gì? | Wireframe điện thoại hoặc trình duyệt | `ui_screen`, `ui_box`, `ui_button` |
| Đi qua những đâu? Phòng bố trí sao? | Bản đồ, phòng nhìn từ trên, có chấm số | `svg` + `callout` + `numbered` |
| Căng hay êm ở đâu? | Đường độ căng | `journey` |
| Cái nào hơn? Hơn bao nhiêu? | Cột, tô màu đúng một thứ cần nhìn | `hbars`, `columns` |
| Có đạt mục tiêu không? | Vùng mục tiêu và chấm đo được | `bands`, `gauge`, `columns(zone=...)` |
| Hiếm tới mức nào? | Lưới 100 chấm | `waffle` |
| Máy còn chịu được không? | Thanh đã dùng trên mức trần | `meters` |
| Tốn bao nhiêu, sai số ra sao? | Khoảng thấp tới cao, kèm một việc đã làm để so | `ranges` |
| Làm theo thứ tự nào, mình xem lúc nào? | Các bước có điểm dừng | `roadmap` |
| Mình phải chọn gì? | Thẻ chọn, tối đa 4 câu | `choice` |

Thứ tự hay dùng: đề nghị và cảnh lớn, bốn ô số, luật chơi, bố trí, số đo, công sức, lộ trình, thẻ chọn, rồi khối gập.

## Ghép hình
- Biểu đồ giữ nguyên `w` mặc định, đặt hai cái một hàng bằng `grid(2, ...)`, ba cái nhỏ thì `grid(3, ...)` với `w=340`. `cls='wide'` chỉ dành cho cảnh lớn, bản đồ, `journey`, `ranges`, `gauge`.
- Hai chuỗi trở lên thì đặt `legend(('hl', 'tên'), ('mu', 'tên'))` ngay trước biểu đồ.
- Ảnh: `img('tên.jpg', 'mô tả')`, tên file tính từ thư mục `assets` đưa cho `Page.save`.
- Đồ vật chưa có hình sẵn: `block()` cho thùng, hộp; còn lại đưa thẳng SVG tự vẽ cho `put()`, 20 đơn vị là 1 m, chân ở (0, 0).

## Viết chữ
- Câu đầu trang nói luôn **đề nghị**, không mở bài.
- Mỗi hình một câu chú thích ngắn nói điều cần thấy. Đoạn dài hơn hai dòng thì tìm cách vẽ. `Page.save` báo mục không có hình, hoặc quá 45 chữ cho mỗi hình: bớt chữ cho tới khi hết báo, trừ mục lộ trình.
- Chữ đời thường. "Vùng báo đòn", không phải "telegraph"; tên file, tên hàm chỉ nằm trong khối gập.
- Hình cho người đang chơi thì tô màu người chơi và quái giống game, để nhìn là nhận ra.

## Giữ cho thật
- Mục có số hay hình vẽ thì gắn nhãn: `do` (đo thật), `code` (hệ số lấy từ code), `uoc` (ước lượng), `ve` (phác thảo). Đây là chỗ người duyệt biết nên tin tới đâu. Số do bot chơi thì nói rõ là bot.
- **Không bịa số cho đủ biểu đồ.** Thiếu số thì bỏ biểu đồ hoặc ghi chưa đo. Số trong `examples/mau.py` là số bịa, đừng để sót lại.
- Điều bất lợi cho đề nghị của mình phải nằm trên trang, không chỉ trong khối gập.
- Luôn có khối gập "Điều nào chắc, điều nào chưa" và bảng số của các biểu đồ.
- Thẻ chọn nào mình có ý kiến thì đánh dấu đúng một lựa chọn. Câu chỉ người dùng mới biết (họ chơi trên TV hay máy riêng) thì để trống.

## Bẫy khi vẽ
- Cam sọc là vùng báo đòn. Đừng dùng màu đó cho thứ khác.
- Vẽ từng lá, từng cây riêng thì trang phình lên cả MB. Dùng `blob`, hình chung qua `<use>`.
- Hình tự vẽ trong `Scene` thêm bằng `add(độ sâu, svg)`; toạ độ lấy từ `at(x, z, cao)` chứ đừng đoán điểm ảnh.
- Chuyển động chỉ dùng khi nó giải thích luật (cây đổ, vách khép). Viết CSS qua `Page(css=...)`, đặt trong `@media(prefers-reduced-motion:no-preference)`, và khung đứng yên vẫn phải hiểu được.
- Ảnh chụp cắt còn khoảng 900 điểm ngang, lưu JPEG (Pillow, hoặc `sips` trên macOS). Mỗi ảnh một ý: cắt bỏ phần không nói tới.

## Giao
- File chính: `Page.save(out, assets, inline=True)`, một file gửi đi đâu cũng mở được. Để ở chỗ người dùng chỉ; không chỉ thì để cạnh tài liệu của việc đó, **ngoài repo**. Bản cập nhật thì ghi đè file cũ.
- Đang chạy trong Orca (có biến `ORCA_CHAT_SCRATCH_DIR`): lưu thêm một bản `inline=False` vào thư mục đó, tên mới, dưới 512 KB, ảnh chép sang cùng chỗ, rồi hiện bằng `::orca-visual{file="..." title="..."}`. Ảnh không hiện trong chat thì đây là lý do hay gặp nhất.
- Lời nhắn kèm theo chỉ gồm: đề nghị, điều đã đổi so với lần trước, và câu cần người dùng chọn. Đừng kể lại nội dung trang.
