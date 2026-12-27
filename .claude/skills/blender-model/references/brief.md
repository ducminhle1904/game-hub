# Giao một món cho worker

Dùng khi có từ ba món nhìn gần trở lên. Tự dựng một món mẫu tới khi đạt, rồi giao các món còn lại, mỗi worker một file, chạy song song. Năm món buồng lái của Đường Về làm theo cách này: mẫu là `radio.py`, bốn món kia do worker Sonnet mức Low dựng.

Người giao tự viết bảng bộ phận của từng món (bước 1 của [SKILL.md](../SKILL.md)): mẫu thật và số đo quyết định đẹp hay không, worker chỉ dựng theo. Nhớ ghi thứ **game tự vẽ chồng lên model** (đèn nhấp nháy, kim chạy) và chỗ phải chừa cho nó. Chép phần dưới, điền chỗ trong ngoặc nhọn.

## Bản giao
> Bạn dựng MỘT món đồ cho game {tên game} bằng Python và Blender chạy nền. Chỉ tạo và sửa đúng một file: `{đường dẫn}.py`. Tự làm hết, không giao lại, không đụng git, không tắt tiến trình nào.
>
> **Đọc trước**
> 1. `.claude/skills/blender-model/SKILL.md`, mục "Model nhìn gần" và "Luật của heroes/".
> 2. `{món mẫu}.py`: theo đúng cấu trúc của nó (docstring có mẫu thật và bảng khối lớn, hằng số, hàm dựng, `finish`, `outline`, `build()`).
> 3. `packages/assets/tools/heroes/_kit.py`: kho chi tiết, dùng trước khi tự viết. Không sửa file này, thấy lỗi thì ghi vào báo cáo.
> 4. Ảnh món mẫu trong game, chuẩn phải đạt: `{ảnh mẫu}`. Ảnh món của bạn bây giờ: `{ảnh bản cũ}`.
>
> **Phong cách:** {một câu}. Màu dùng chung, chép từ món mẫu: {bảng màu}.
>
> **Luật**
> - Hàm của kho dựng quanh gốc trên mặt tường y = 0, nhô ra -Y; đặt vào chỗ bằng `on(list, (x, y, z), face, roll, tilt)`. Riêng `rbox`, `sweep`, `pipe`, `coil`, `grip`, `clamp`, `handle`, `bellows` nhận thẳng toạ độ model.
> - Bộ phận nào cũng chạm bộ phận khác: lệnh soi không còn `RỜI`, trừ prop `<tên>Edge`.
> - Hai mặt song song cách nhau ít nhất 2 mm, không thì nhấp nháy. Hai khối không đâm xuyên nhau thành mép răng cưa ở chỗ nhìn thấy.
> - Mặt tròn lớn 24 đến 32 cạnh, ống nhỏ 6 đến 8.
> - `finish(...)` gọi một lần khi đã đặt xong mọi thứ, rồi mới `outline(...)` với vài khối lớn làm nên dáng ngoài.
>
> **Món của bạn:** {tên, mẫu thật ngoài đời}. Prop trả về: {tên}. Gốc: {ở đâu}. Khung tối đa: {x, y, z}. Người chơi đứng cách {m}, mắt cao {m}. Ngân sách: {số} tam giác. Game tự vẽ chồng: {thứ gì, ở đâu, chừa thế nào}.
>
> | Khối | cỡ và chỗ | màu |
> |---|---|---|
> | {khối lớn trước, rồi khối vừa, cụm nhỏ kèm lý do cơ khí, dấu vết người dùng} | | |
>
> **Vòng làm việc:** soi bằng `{lệnh hero.sh --mode final --out thư mục riêng}`, dựng thử bằng `{lệnh dựng riêng món này, OUT_DIR riêng}`, chụp bằng `{lệnh ingame.mjs: góc người chơi và hai góc chéo}`. Mở ảnh ra xem. Mỗi vòng hỏi "lỗi nặng nhất nhìn thấy là gì" và sửa đúng lỗi đó: khối lớn trước, rồi màu, cuối cùng mới tới chi tiết nhỏ. Tối đa 6 vòng.
>
> **Báo cáo:** vòng cuối, nguyên văn số đo của lệnh soi, đường dẫn ảnh vòng cuối, lỗi còn thấy mà chưa sửa được (nói thật).

Worker báo xong thì tự mở ảnh ra xem trước khi đưa cho người chấm. Vòng sau gửi tiếp cho đúng worker đó, kèm nguyên văn lời chê và ảnh.
