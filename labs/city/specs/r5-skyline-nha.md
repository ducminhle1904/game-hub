Bản đồ nhận, đạt. Tôi tự thử thêm trên hạt của mình (70001, 81234 và các hạt kế): sinh 12/12, lúc lập 4/4, mọc 3/3, năm chặng 6/6, mở ván 12/12.

# Việc: mọi nhà trên bản đồ mới đẹp như mẫu trung tâm

Người dùng đã thấy mẫu `city-skyline` và không chê gì; bản game đang chạy (`games/city/dev-live.html`) thì vẫn là nhà tạm, mái màu gắt. Việc này nối hai thứ đó.

Làm ở thư mục mới `games/city-nha/` trong worktree `city-render-spike`, trang `dev-nha.html`, dùng bản đồ `citygen-my`. Không sửa `games/city/` (nhóm `render` đang làm ở đó). Mã dùng lại của `games/city-skyline/` thì chuyển sang, đừng để hai bản.

Đọc: `/private/tmp/city/LUAT-ENGINE.md`, `/private/tmp/city/PHONG-CACH.md`, `/private/tmp/city/art/engine/README.md` (cách `house()` sinh nhà trong Worker, bậc xa gần, mở mái), `games/city/client/src/render/city.ts` và `roof.ts` (bên nhận), `/private/tmp/city/render/ROUND2.md` (đổi hình lúc đang xem).

## Phải có
1. **Một hàm sinh nhà** nhận `Building` của bản đồ mới, trả lưới theo đúng dạng `render` đang nhận: chạy trong Worker, bốn bậc xa gần, mở mái thấy phòng, đèn cửa sổ theo từng phòng, đổi được khi xây, nâng tầng, phá. Nhà cao dùng cách vẽ cửa sổ bằng shader như mẫu.
2. **Thứ tự làm**: hiện đại (đủ 17 loại công năng, thêm `row`, `frame`, `tower`) → thuộc địa → tương lai → hơi nước và điện. Xong mỗi thời thì nhắn tôi một tin status kèm ảnh và link.
3. **15 công trình biểu tượng**: sáu cái đã có thì đưa vào, chín cái còn lại dựng theo `bieu-tuong.md` và skill `blender-model`, thời nào làm cùng thời đó.
4. **Tầng trệt chịu được khi đứng cạnh người thật**: kính lõm vào, khung chia ô, tay nắm, số nhà, đèn cửa, bậc thềm, mái hiên mỏng. Người cao 1,77 m và cửa 2,1 m đứng cạnh nhau trong mọi ảnh nghiệm thu.
5. **Không lặp**: trong bán kính 60 m không hai nhà cùng loại trùng cả dáng lẫn màu. Đo và ghi số.
6. **Ngoại ô**: bạn tự chê nhiều chung cư gạch xen nhà gỗ. Thử kiểu nhà gỗ ba tầng ba hộ của vùng Boston (triple-decker) cho loại `flats` ở ngoại ô: giữ số căn mà vẫn ra khu nhà gỗ.

## Trần
800 / 450 / 250 nghìn tam giác **cho cả cảnh**, gồm khoảng 100 nghìn dành cho người và xe ở `high`, 60 ở `medium`, 50 ở `low`. 60 lệnh vẽ. Sinh một nhà trong Worker trung bình dưới 1 ms, đổi một nhà lúc đang xem không làm khung nào quá 4 ms thêm. Lưới nhà trên GPU không quá 60 / 40 / 25 MB.

## Bằng chứng
Ảnh cùng góc, cùng giờ: bản game hiện nay cạnh bản mới, ở vỉa hè, con phố, khu, cả thành phố, ngày và đêm, `high` và `low`. Một nhà mở mái mỗi loại. Phim ngắn một nhà được xây rồi nâng tầng. Bảng số theo trần trên. `scenes.mjs` Chrome và WebKit. Tự chê thẳng. Báo cáo dưới 500 chữ.

Tải máy đã xuống khoảng 15: `nice -n 10`, Blender tối đa 2 luồng, một trình duyệt thử một lúc, kiểm song song tối đa 3 tiến trình. Phép kiểm trong lúc làm nên xong khoảng một phút. Giữ cổng 5431 cho người dùng xem mẫu cũ, trang mới mở thêm ở cùng cổng. Không commit.
