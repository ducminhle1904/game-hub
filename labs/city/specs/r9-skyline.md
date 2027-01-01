Làm tiếp theo `skyline/DANG-DO.md`.

1. **Nộp nốt vòng nhà**: đo lại hai góc còn nghi và lần đầu mở trang, chụp lại ảnh, báo cáo dưới 500 chữ, nhắn `render` (dispatch:ctx_4eca3cef1516) chép bản `build/` và `render/{may,nha,paint}.ts` mới. Nhắn tôi một tin status kèm ảnh năm thời, không cần worker_done.

2. **Nhận thêm việc trong nhà theo thời** (mục 3 của `specs/r8-render.md`, tôi chuyển từ `render` sang bạn để hai bên chạy song song). Nhà năm 1700 đang có ghế sofa đỏ và kệ sách nhiều màu như phòng trẻ em (`render/ghep/cang-mo-mai.jpg`). Người và xe đã ở mức C, đồ đạc còn ở mức đồ chơi.
   - Bạn giữ bản duy nhất của `build/props.ts`; `render` chép từ bạn.
   - Giữ nguyên số hiệu và vị trí chỗ ngồi, đứng, nằm: `sim` đang dựa vào đó. Chỉ đổi hình và loại đồ.
   - Thuộc địa: ghế băng, bàn ván, lò sưởi, giường có màn, rương, bánh xe quay sợi. Hơi nước và điện: pha dần. Hiện đại: sofa, TV, bếp, tủ lạnh, đèn. Tương lai: hợp với nhà và xe tương lai đang có.
   - Lớp học, bệnh viện, siêu thị, quán, nhà thờ, toà thị chính, xưởng: mỗi nơi vài món để nhìn là biết nơi nào.
   - Màu trầm, có vân gỗ và vải bằng cách rẻ nhất. Chuẩn: nhìn ở cách 6 m, cạnh người mức C cao 1,77 m, không thấy lệch.
   - Trần thêm khi mở mái: 60 / 40 / 25 nghìn tam giác. Kho lưới nhà giữ 60 / 40 / 25 MB.
   - Bằng chứng: mỗi thời một nhà ở và ba nơi công cộng, trước và sau cùng góc, ngày và đêm, `high` và `low`, có người đang dùng đồ.

Đồ tự dựng theo skill `blender-model`, cảnh theo `game-engine`. Tối đa 2 tiến trình, `nice -n 10`. Không commit.
