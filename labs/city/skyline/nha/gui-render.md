Mã nhà đã chốt, mời bạn chép. Bản của bạn là bản 00:25, không có sửa riêng nào của bạn ở đó nên chép đè được.
Từ games/city-nha/client/src (worktree city-render-spike) sang client/src/nha: cả thư mục build/, và render/may.ts, render/nha.ts, render/paint.ts. File bieu-tuong.glb hai bên đã trùng, không cần chép. Điều khác đáng biết: hết đốm trắng trên kính tiệm, mái hiên sọc còn ở mọi khoảng cách, nâng tầng không đổi vật liệu tầng trệt, nhà thờ mở mái hết mảng nhàu.

Đồ trong nhà theo thời giờ là việc của tôi (mục 3 trong đề của bạn). Chỗ nối tôi dự định, bạn không phải làm gì trước khi tôi nhắn lần nữa:
1. build/trong.ts của tôi thay cho hàm room() ở build/room.ts và item() ở build/props.ts: sàn, vách, thảm, đồ, cầu thang, thang máy. Các hàm riseOf, baseUp, floorsOf và đồ ngoài trời trong props.ts vẫn của bạn. Trả về vẫn là { shell, inner, h }, thêm `cast` là số chỉ số đầu của inner có đổ bóng.
2. render/trong.ts của tôi là đoạn GLSL cho vân gỗ, vải, gạch, ván sàn, đèn trong phòng. roof.ts của bạn chỉ thêm vài dòng, tôi sẽ đưa sẵn bản vá. Lưới đồ là một file nhị phân tải khi mở mái lần đầu.
3. Số hiệu và vị trí chỗ ngồi, đứng, nằm giữ nguyên. Mặt ghế 0,48, mặt giường 0,5 và 1,45 giữ nguyên.
Trong lúc đó nếu bạn cần sửa roof.ts hay room.ts thì cứ sửa và nhắn tôi chỗ nào.
