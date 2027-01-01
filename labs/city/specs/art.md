Nhóm `art`: hướng mỹ thuật từng thời kỳ, kho model, bản đồ thành phố, nội thất.

Đọc `/private/tmp/city/BRIEF.md` trước, đó là đề bài và luật chung. Bạn làm phần `art`, ghi vào `/private/tmp/city/art/`. Nạp skill `blender-model` và `game-engine` (phần look.md) trước khi bắt đầu. Đọc thêm bộ nhớ ở `__HOME__/.claude/projects/-Users-ducmle-git-game-hub/memory/model-quality-levers.md` về đòn bẩy làm model đẹp.

## Việc 1: kiểm kho (ra `inventory.md` và ảnh tổng hợp)
- Kho trên máy: `~/git/game-assets-raw/kaykit/` (City Builder Bits, Medieval Hexagon, Space Base Bits, Restaurant Bits, Furniture Bits, Halloween, nhân vật Adventures, Skeletons), `polypizza`, và những gì đã dựng trong `packages/assets/public`.
- Kho mở tải thêm được, chỉ CC0 hoặc giấy phép cho dùng lại: Kenney (City Kit Suburban, Commercial, Industrial, Roads, Car Kit, Space Kit, Fantasy Town Kit, Furniture Kit), Quaternius, KayKit bản mới, poly.pizza. Kiểm giấy phép tại nguồn, ghi URL.
- Lập ma trận: hàng là thứ cần (nhà ở, quán ăn, quán rượu, trường, bệnh viện, đồn cảnh sát, trạm cứu hoả, nhà máy, chợ, toà thị chính, nơi thờ, công viên, nghĩa địa, đường, cầu, xe thường, xe cứu thương hay tương đương, xe chữa cháy, xe cảnh sát, xe kéo, nhân vật theo tuổi và nghề, nội thất), cột là thời kỳ (ít nhất: trung cổ, hiện đại, tương lai). Ô ghi: có sẵn, sửa được, phải dựng, và số tam giác.
- Nói thẳng các kho có hợp phong cách nhau không: đặt cạnh nhau cùng tỷ lệ, cùng ánh sáng, chụp lại. Nhân vật KayKit đầu to: cao bao nhiêu so với cửa nhà của từng bộ?

## Việc 2: hướng mỹ thuật (ra `artdirection.md`)
Bảng màu, ánh sáng, dáng nhà, chất liệu, mật độ chi tiết của từng thời, sao cho nhìn một giây là biết thời nào mà vẫn cùng một game. Tham khảo game có thật, ghi nguồn ảnh. Nói rõ cách làm nhà không lặp: ghép mô-đun, đổi màu, đổi biển hiệu, thêm đồ trên mái, ban công. Cách nhận ra bệnh viện, trường, nhà máy khi zoom xa mà không cần chữ.

## Việc 3: sinh thành phố (thư mục `citygen/`)
Nghiên cứu cách sinh bản đồ (lưới chữ nhật có biến dạng, tensor field, Voronoi, L-system, wave function collapse, kiểu Townscaper, watabou), chọn một cho đợt đầu, có lý do. Viết bản thử TypeScript thuần chạy bằng `pnpm exec tsx` từ gốc repo, cùng seed ra cùng bản đồ: đường có nối thông hết không, mỗi công trình có cửa ra đường không, phân khu hợp lý, có sông hay công viên, vị trí công trình công cộng. Ra ít nhất 3 ảnh nhìn từ trên cho mỗi thời kỳ trong ba thời kỳ (SVG hoặc PNG). Ghi kiểu dữ liệu bản đồ bằng TypeScript để nhóm `sim` và `render` dùng chung: nút, cạnh đường, làn, vỉa hè, lô đất, công trình, cửa, chỗ đứng bên trong.

## Việc 4: ảnh mẫu có hình thật
Dùng Blender chạy nền (qua `uv` như skill hướng dẫn) dựng bố cục một góc phố cho mỗi thời kỳ trong ba thời kỳ từ model thật: một ảnh toàn khu phố nhìn chéo từ trên, một ảnh gần có người, và một căn nhà mở mái thấy nội thất. Đây là ảnh để người dùng duyệt phong cách, nên phải đẹp và trung thực: chỉ dùng thứ mà bản web vẽ được (màu đỉnh hoặc bảng màu nhỏ, ánh sáng kiểu engine của repo). Mở ảnh ra xem, sửa ít nhất hai lượt, giữ cả bản đầu.

## Xong khi
Đủ file trên và `REPORT.md`; ma trận kín ô; ảnh mẫu ba thời kỳ; bộ sinh bản đồ có kiểm tự động (thông đường, cửa ra đường) trên ít nhất 100 seed và in kết quả; danh sách món phải tự dựng cho đợt đầu, kèm ước lượng số món. Kết thúc bằng worker_done, thân thư tóm tắt dưới 300 chữ.
