Người dùng chọn **mức C cho người** (31/12, 20 giờ 43), sau khi đã đọc các điểm yếu của C. Không bàn lại B hay C nữa; việc là làm C hết các điểm yếu đó.

ĐỔI THỨ TỰ: làm đề này trước, xong thì quay lại bản đồ (`r4-art-ban-do.md`). Phần bản đồ đang dở thì ghi vài dòng vào `citygen-my/DANG-DO.md` rồi để đó.

Vòng này chỉ làm **bộ người hiện đại**. Thuộc địa và tương lai làm vòng sau, khi bộ này đã đạt.

## Phải hết
1. **Áo đổi màu bị loang.** Tôi đọc `tools/atlas.py`: ảnh vải được chia theo trung bình từng kênh màu, nên vết đậm nhạt và lệch màu của vải gốc còn nguyên rồi nhân với màu mới. Hướng thử trước: chỉ giữ độ sáng, bỏ sắc màu; lọc bỏ mảng loang lớn, giữ sợi vải, đường may, nếp; nén tương phản lại. Đo bằng số: độ lệch sáng trong một vùng áo sau khi đổi sang vàng, trắng, đỏ, xanh.
2. **Tóc không đổi màu được.** Cùng cách: đưa ảnh tóc về độ sáng trung tính rồi nhân màu tóc. Đủ đen, nâu, vàng, hung, bạc, và hợp với da.
3. **Da đổi màu làm mặt trông giả** (người tóc hung ở `ba-muc.jpg` mặt trắng bệch, miệng loá). Dùng da thật của từng người mẫu, chỉ nhích nhẹ sáng tối, không kéo một khuôn mặt sang màu da khác hẳn.
4. **Ít mặt.** Rocketbox có nhiều người mẫu, trong `raw/rocketbox` đã có 16. Bộ hiện đại cần ít nhất: 6 nam, 6 nữ, 2 trẻ trai, 2 trẻ gái, 2 ông, 2 bà, nhiều gốc người như một thành phố bờ Đông Bắc. Thêm đồ nghề y tá, cảnh sát, lính cứu hoả, cứu thương, thợ. Cặp nào khó phân biệt ở cách 6 m thì thay.
5. **Bộ nhớ.** Trần ảnh người trong GPU, tính cả mipmap: `high` 40 MB, `medium` 20, `low` 8. Tải về cả bộ hiện đại không quá 4 MB. Ảnh chỉ dùng cho hai bậc gần (`~c`, `~0`), bậc xa dùng màu đỉnh. Cách làm để bạn và `render` chọn; hai hướng đáng so: ảnh nén KTX2 (three có sẵn bộ giải, engine của hub chưa dùng) và một mảng ảnh 512 hoặc 256 mỗi người. Phải ra một vật liệu chung để số lệnh vẽ không tăng theo số khuôn mặt.

## Giữ
Tỷ lệ, khung 23 xương, bảy động tác, nét vui và buồn, bậc xa gần, dựng lại trùng từng byte, bộ kiểm 347 phép đo. 35 động tác làm sau.

## Bằng chứng
- `anh/c-doi-mau.jpg`: cùng một người với 6 màu áo và 5 màu tóc, cách 2 m và 6 m.
- `anh/c-ca-bo.jpg`: cả bộ đứng thành hàng, cùng nắng. `anh/c-mat.jpg`: mặt từng người.
- Ảnh trước và sau của đúng cảnh `ba-muc.jpg`.
- Bộ kiểm đạt hết, bảng bộ nhớ và dung lượng tải.
- Tự chê thẳng, ghi chỗ còn xấu.

Xong hàng 1 và 2 với hai người đang có thì nhắn tôi một tin status kèm ảnh, đừng đợi cả bộ. Đưa cho `render` ở cùng dạng file như `muc-c/` hiện nay, có đổi gì thì ghi rõ. Blender tối đa 2 luồng, `nice -n 10`. Không commit.
