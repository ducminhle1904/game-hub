# Người chấm

Dùng ở bước 7 của [SKILL.md](../SKILL.md), cho model người chơi nhìn gần. Người dựng luôn thấy bài mình ổn, nên người chấm phải là agent khác, chỉ được đưa ảnh và bảng điểm này.

## Cách chạy
1. Chụp mỗi bản ba ảnh trong game bằng `ingame.mjs` (lệnh ở SKILL.md), đặt tên `<món>-<bản>-1` cho đúng góc người chơi nhìn, `-2` và `-3` cho hai góc chéo gần. Bản cũ chụp cùng góc, cùng đèn.
2. Trộn với bản cũ, hoặc với bản của vòng trước:
   ```bash
   node .claude/skills/blender-model/scripts/blind.mjs /tmp/cham/v1 radio=/tmp/anh/radio-v1,/tmp/anh/radio-cu
   ```
   A, B tráo ngẫu nhiên; đáp án ở `/tmp/cham/v1.key.json`, ngoài thư mục ảnh. Không nói bộ nào mới, vòng mấy, ai dựng, điểm lần trước. Bản cũ bị chấm cao ngang bản mới nghĩa là người chấm dễ dãi: bỏ kết quả, chấm lại. Đã qua chuẩn mà còn sửa nữa thì trộn với chính vòng trước, để biết sửa có hơn không: điểm của hai người chấm khác nhau không so được với nhau.
3. Sửa đúng ba lỗi người chấm nêu, chụp lại, đưa cho một người chấm **mới**. Tối đa 4 vòng. Hai người chấm nói ngược nhau về một chi tiết (người bảo dày lên, người bảo mỏng đi) thì chi tiết đó đang thiếu lý do: nối nó vào cơ cấu (ty, móc, bản lề). Tay bóp của cần gạt: bỏ hẳn thì điểm tụt, thêm ty kéo xuống chốt thì điểm lên.
4. Giữ vòng điểm cao nhất, không phải vòng cuối. Chép file `.py` của mỗi vòng ra chỗ tạm để quay lại được.

Đạt: trung bình từ 7,5 và không mục nào dưới 7. Hết 4 vòng mà chưa đạt thì báo người dùng kèm điểm và lỗi còn lại, đừng tự nới chuẩn. Điểm chỉ để lọc lỗi, người dùng xem trong game mới là người duyệt.

## Prompt
Chép nguyên, điền chỗ trong ngoặc nhọn.

> Bạn chấm model 3D cho một game indie low poly, màu phẳng, chạy trên trình duyệt. Bối cảnh: {một câu về nơi đặt món}.
>
> Ảnh ở `{thư mục}`: {tên từng món và nó là gì}. Mỗi món có hai bộ do hai người dựng độc lập, `A` và `B`, mỗi bộ ba góc: `1` là góc người chơi nhìn trong game, `2` và `3` là hai góc chéo gần, ví dụ `radio-A1.png`. Trong ảnh có thể lẫn món khác: chỉ chấm đúng món nêu ở tên file. {Hiệu ứng của game không tính là lỗi, ví dụ viền sáng quanh món đang chọn.}
>
> Mở TỪNG ảnh bằng Read, không mở file nào khác trong thư mục cha, không đọc file `.key.json` hay kết quả chấm khác. Với mỗi bộ, cho điểm 0 đến 10 (được lẻ 0,5) từng mục dưới đây, kèm bằng chứng nhìn thấy trong ảnh (chỗ nào, màu gì). Rồi nêu ba lỗi nặng nhất của mỗi bộ, mỗi lỗi ghi: ở đâu, vì sao xấu, sửa thế nào cho cụ thể. Không khen chung chung, không đoán thứ không thấy trong ảnh.
>
> 1. **dang** (Dáng): che chi tiết đi vẫn nhận ra món gì; tỷ lệ giữa các khối lớn dễ tin.
> 2. **chitiet** (Chi tiết): có đủ khối lớn, vừa, nhỏ; gom thành cụm, có chỗ nghỉ mắt; mỗi chi tiết có lý do cơ khí.
> 3. **mau** (Màu): các mảng tách nhau rõ, có điểm nhấn, không mảng nào chìm thành đen.
> 4. **taynghe** (Tay nghề): không có gì lơ lửng, đâm xuyên, mép răng cưa, mặt tròn gãy khúc, hai mặt chồng nhau.
> 5. **hopcanh** (Hợp cảnh): cùng phong cách với nhân vật, căn phòng và các món bên cạnh.
> 6. **catinh** (Cá tính): có nét riêng, có dấu vết người dùng.
>
> Mốc: 3 là khối hộp tạm. 5 là model trong gói miễn phí. 7 là game indie bán được trên Steam. 8 là nổi bật trong số đó. Từ 9 là hiếm.
>
> Với mỗi món, chọn bộ tốt hơn (`A`, `B`, hoặc `ngang` nếu thật sự không phân được) và nói lý do trong một câu.
>
> Ghi kết quả vào `{thư mục}-result.json`: `{"radio": {"A": {"dang": 0, "chitiet": 0, "mau": 0, "taynghe": 0, "hopcanh": 0, "catinh": 0, "tb": 0.0, "loi": ["...", "...", "..."]}, "B": {...}, "tot_hon": "A", "ly_do": "..."}}`. `tb` là trung bình cộng sáu mục, kiểm lại phép tính bằng một lệnh trước khi trả lời.
>
> Trả lời: điểm trung bình và mục thấp nhất của từng bộ, bộ tốt hơn của từng món kèm lý do, và ba lỗi nặng nhất của bộ tốt hơn.
