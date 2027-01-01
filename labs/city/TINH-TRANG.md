# Tình trạng dự án, dừng lúc 11 giờ 50 ngày 01/01/2027

Người dùng cho dừng hết và lưu lên nhánh `feature/living-city`. Chưa nhóm nào đang chạy. Nhật ký cũ: `NHAT-KY.md`.

## Người dùng đã quyết
- Game tự hành, chỉ xem. Bản phát hành đầu đủ ba thời: thuộc địa 1700 (trước đó là trung cổ), hiện đại, tương lai.
- Một thành phố tự đi từ thời đầu tới tương lai, vẫn chọn được thời điểm muốn xem.
- Nhiều chuyện vui, đời thường; đủ cấp họ hàng, trường, siêu thị, thành phố; có chính trị, kinh tế, phát minh, tự tìm cách giải quyết vấn đề; nhà, xe, dân số luôn thay đổi.
- Người và xe phải sát người thật, xe thật hơn (nói lúc xem bản trong engine, 31/12). Bỏ Kenney đầu to và xe đồ chơi. Người dùng nói thêm "làm giống game sim nổi tiếng", hiểu là The Sims 4. Đang làm mẫu hai bản B (màu đỉnh) và C (ảnh dán nhẹ): `specs/r3-sims.md`, `specs/r3-art-nguoi.md`, `specs/r3-render-xe.md`.
- **Xe: chọn mức C** (có ảnh dán), chốt 31/12 lúc 20 giờ 30. **Người: cũng chọn mức C**, chốt lúc 20 giờ 43 dù các nhóm đề nghị B; phải sửa áo loang, tóc, ít mặt, bộ nhớ: `specs/r4-art-nguoi-c.md`. Việc nối tiếp: `specs/r4-render-pho.md`.
- Đồ hoạ, công trình giống SimCity, bối cảnh nước Mỹ, nhiều nhà cao tầng và công trình biểu tượng: `PHONG-CACH.md`. Thời đầu tiên: thị trấn thuộc địa Mỹ khoảng 1700, thay cho trung cổ.
- Vùng: bờ Đông Bắc nước Mỹ. 13 chuyện về nô lệ và người bản địa đưa vào bản phát hành, không khoá.
- Dựng đúng skill và engine của hub: `LUAT-ENGINE.md`.

- Xe chọn C, người chọn C. Tầng 5 trở lên của tháp văn phòng là công ty thuê, không có người thật. Hiện đại bắt đầu năm 2025.
- Người dùng chưa trả lời: có thêm âm thanh không. Chưa có lần thử nào trên điện thoại thật.

## Xem được ngay
`games/city/dev-live.html`: ba thời sống bằng mô phỏng thật trên bản đồ cảng, màn chọn thời, máy quay tự tìm chuyện, hồ sơ, gia phả, nút Vì sao, dòng thời gian (bấm đồng hồ hoặc phím T). Lõi đang dùng: `sim/giao-cang-2b-cuoi` (a1bdcfb9a694), chấm 0/50 ván 50 năm hỏng.

## Từng phần (chi tiết ở `<phần>/DANG-DO.md`)
| Phần | Xong | Dở |
|---|---|---|
| sim | lõi 2b; lõi mới `my/` chịu được xây, phá lúc đang chạy; tuổi uống rượu 21; chữ sai thời | bộ kiểm của `my/` mới chạy 30 phép, hỏng 1; đậu mùa 1700 có vẻ quá nặng; chưa chấm |
| civic | chạy riêng đạt: tự lớn, tự phát minh, chữa đỡ khổ 32%; đã ghép vào lõi ở `ghep/proto` | **phần học chưa chứng minh được** (hơn bốc đại 4%, t -0,8); một ván 350 năm bị sập; chưa chấm lần 2, seed 9021 tới 9040 còn nguyên |
| render | ba thời, chọn thời, dòng thời gian trên trang | bốn lỗi ở `specs/r12-render.md`, ba chỗ ở `specs/r10-render-chon.md`; chưa đo ms |
| art | người hiện đại 29 (đã vào game), thuộc địa 15 (đạt, chưa vào game) | tương lai 10 người, lưới đạt 7/10 |
| skyline | bản đồ cảng, nhà năm chặng, 15 công trình; đồ trong nhà vòng 1 đã vào game | đồ vòng 2 làm xong, chưa giao `render`; chấm mù 5 / 5,5 / 5, mục tiêu 6,5 |
| world | 435 loại có câu kể, bối cảnh, 13 chuyện | bảng tin còn khoảng 13% câu phải đọc lại |

## Làm tiếp theo thứ tự
1. Ghép cái đã xong mà chưa vào trang: người thuộc địa (`art/nguoi/muc-c-xua`), đồ trong nhà vòng 2 (`skyline/do-nha2/gui-render.md`), sửa bốn lỗi ở `specs/r12-render.md`.
2. `sim`: chạy nốt `my/check/all4.sh`, xem đậu mùa và trẻ sơ sinh, giao lõi mới.
3. `civic`: sửa ván sập (`ghep/proto/core/life.ts:258`), ghép lên lõi mới, `render` vẽ công trường và tin chính trị.
4. Chấm cân bằng và phần học đúng một lần trên seed 9021 tới 9040. Đừng báo thành phố biết học khi chưa đạt.
5. Lúc máy rảnh, đo ms thật. Xin kết quả điện thoại thật.
6. Viết kế hoạch tổng cho người dùng duyệt rồi mới đưa vào `main`.
