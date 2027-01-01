# Phong cách chung, chốt 31/12/2026

Người dùng nói, nguyên văn:
- "Mình muốn dùng bản sát với người thật hơn, cũng như phương tiện" rồi "làm giống game sim nổi tiếng".
- "về đồ hoạ, và công trình, mình muốn giống game SimCity, cũng như lấy bối cảnh là nước Mỹ, nên chúng ta cần các toà nhà SkyLine, công trình biểu tượng nhiều hơn".

| Phần | Chuẩn nhìn |
|---|---|
| Người | The Sims 4: tỷ lệ gần thật, mặt và cử chỉ đọc được |
| Nhà, đường, ánh sáng, nhìn từ xa | SimCity bản 2013: mô hình thành phố sắc nét, nhà có nhịp cửa sổ, vật liệu, đồ trên mái rõ; nắng mềm, bóng dài; phố kẻ ô kiểu Mỹ; trung tâm cao vút, thấp dần ra ngoại ô |
| Bối cảnh | Một thành phố hư cấu ở nước Mỹ. Chữ trong game vẫn tiếng Việt |
| Câu "phố đồ chơi bằng gỗ sơn" trong `art/artdirection.md` | Hết hiệu lực |

**Không chép**: model, ảnh, giao diện, tên, dấu hiệu của The Sims, SimCity hay hãng nào; không lấy file rút từ game. Chỉ học tỷ lệ và cách tạo hình. Nguồn chỉ nhận CC0, MIT, CC-BY.

**Công trình biểu tượng**: công trình cũ đã hết hạn bản quyền thì dựng gần giống được, nhưng phải kiểm từng cái. Công trình mới hay có đăng ký nhãn hiệu thì chỉ lấy ý, dựng dáng riêng, đặt tên riêng.

**Thời đầu tiên: thị trấn thuộc địa Mỹ khoảng năm 1700** (người dùng chốt lúc 19 giờ 55, thay cho trung cổ). Nhà gỗ, nhà thờ tháp nhọn, cối xay, bến cảng, xe ngựa, rồi lớn dần thành đô thị. Ba thời của bản phát hành đầu: thuộc địa, hiện đại, tương lai; quãng giữa vẫn có hơi nước, điện. Bỏ: tường thành, lãnh chúa, lời thề có phép, nhà khung gỗ kiểu châu Âu. Trong mã, `medieval` tạm giữ làm số hiệu của thời đầu cho tới khi ghép vào repo, chỉ đổi dữ liệu và hình.

**Vùng: bờ Đông Bắc nước Mỹ**, kiểu Boston và New York, thành phố hư cấu bên cảng (người dùng chốt 31/12). Bốn mùa rõ, có tuyết; nhà gạch nâu có bậc thềm, nhà ván, hải đăng, bến tàu, rồi nhà chọc trời.

**13 chuyện về người bị bắt làm nô lệ và người bản địa: đưa vào bản phát hành, không khoá** (người dùng chốt 31/12). Giữ cách viết trong `world/thoi-dau.md`: họ là người hành động, luật này không cho ai lợi ích nào, nói thẳng là sai, không biến cảnh đau thành trò xem.

**Engine và asset**: nâng cấp engine hiện có của hub, không thay engine. Thứ chỉ thành phố cần thì nằm trong thư mục game; thứ ít nhất hai game cần mới vào `packages/core`, và phải so hình với bốn game và sảnh trước khi nhận. Asset chính thức vào `packages/assets/public/models/<id>/`, script dựng ở `packages/assets/tools/`.

**Máy đang quá tải** (tải 74 trên 10 nhân lúc 19 giờ 40): việc nặng chạy `nice -n 10`, Blender tối đa 2 luồng, mỗi nhóm chỉ một trình duyệt thử cùng lúc.
