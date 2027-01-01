Việc nối tiếp cho `art`: trả phần Nợ về lối đi trong nhà, theo đúng dạng `sim` cần. Chỉ sửa trong `/private/tmp/city/art/`.

1. `Spot.walk: number`, bắt buộc: số mét từ ngưỡng cửa ra đường của toà (`Door.at` của `doors[0]`) tới chỗ đó, theo lối đi thật qua cửa phòng và cầu thang. Cầu thang tính theo chiều dài dốc; căn hộ tính cả sảnh và cầu thang chung. Làm tròn 1/16 m, luôn lớn hơn 0.
2. `Building.nav: { at: [x, y, z]; up: number; len: number }[]` và `Spot.nav: number`: cây lối đi trong nhà. Nút 0 là ngưỡng cửa, `up` là nút cha (nút 0 ghi -1), `len` là số mét tới nút cha, toạ độ trong nhà giống `Room`. `Spot.walk` bằng tổng `len` từ nút của chỗ đó về nút 0.
3. Nâng tầng hay sửa nhà thì nút mới thêm vào cuối, số hiệu nút cũ giữ nguyên.
4. Bổ sung chỗ đứng còn thiếu ở trạm cứu hoả, toà thị chính, nhà máy, và bày nốt tầng trên của nhà công. Giảm trùng dáng của xưởng nhỏ hiện đại (đang 36/78).

`check.ts` kiểm thêm: mọi chỗ tới được từ cửa, đoạn nối không xuyên tường, tổng `len` khớp `walk`, số hiệu nút giữ nguyên sau khi mọc và nâng tầng; thêm lỗi cố ý tương ứng để chắc bộ kiểm bắt được.

`sim` và `render` đã chép bản đồ hiện tại để đo nên sửa ở đây không ảnh hưởng họ. Cùng hạt phải giữ nguyên đường, lô và nhà như bản hiện tại, chỉ thêm dữ liệu; chỗ nào buộc phải đổi thì ghi ra.

Xong khi: kiểm đạt trên ít nhất 100 hạt mỗi thời và sau khi mọc, in kết quả; một ảnh mặt cắt có vẽ lối đi cho căn hộ, bệnh viện, trường; cập nhật `citygen/README.md` và `types.ts`. Kết thúc bằng worker_done, thân thư dưới 200 chữ.
