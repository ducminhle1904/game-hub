# Nhóm skyline: báo cáo

**Mở trang**: http://127.0.0.1:5431/games/city-skyline/dev-skyline.html
Thêm `?mood=day|dusk|night|snow`, `&season=thu`, `&view=thanh-pho|khu-pho|via-he|cua-tiem|bac-them|cang`, `&q=low|medium|high`. Phím 1 tới 6 đổi góc, N đổi giờ, C bật tắt cắt nhà.

**Ảnh**: [ba mức nhìn x ba giờ](anh/tong-hop.jpg) · [vỉa hè, tuyết, thu, cảng, ngoại ô, cắt nhà](anh/them.jpg)

## Trong mẫu
- 20 nhà cao, 11 tới 44 tầng, cao nhất 183 m: 4 gạch gang, 4 art deco, 3 hộp kính, 4 tháp kính, 2 tương lai, 3 chung cư.
- Sáu biểu tượng: cầu treo, nghị viện, hải đăng, Mũi Kim, vòng quay trên cầu tàu (Blender), Tháp Kim Tuyến.
- Phố nhà gạch nâu có bậc thềm, tiệm có mặt tiền thật và phòng bên trong, ngoại ô nhà ván, quán, trạm xăng, cảng. Hè, thu, đông.
- Chưa có trường và sân bóng.

## Số
**Đã đo**, Chrome, 106 góc mỗi mức:

| | `high` | `medium` | `low` |
|---|---|---|---|
| Nghìn tam giác, góc nặng nhất / trần mới | 678 / 800 | 383 / 450 | 231 / 250 |
| Lệnh vẽ nhiều nhất / 60 | 42 | 38 | 14 |
| ms lúc máy bận, góc nặng nhất | 12,8 | 8,8 | 6,8 |
| ms **quy đổi** / trần | 4,1 / 5 | 2,7 / 4 | 2,4 / 2,5 |

- ms **chưa đo được lúc máy rảnh**: tải 17 tới 56 suốt buổi. Dòng quy đổi là **tính**: chia cho độ phồng 2,9 tới 3,3 lần của Hầm Ngục và Đường Về đo cùng lượt, so với `speed.md`. `low` sát trần nên phải đo lại: `tools/do-ms.sh`.
- Cả thành phố ở `high`: 214 tới 241 nghìn.
- 20 nhà cao: 13,9 nghìn tam giác. Lưới trên GPU 28 MB, JS 77 MB. Tải về 492 KB đã nén.
- `scenes.mjs` ba mức và WebKit: không lỗi. Mở trang đứng dài nhất 210 ms (trần 300). iPhone thật: chưa thử.
- Model Blender: 0 chỗ hở; dựng hai lần trùng từng byte.

## Điều rút ra
1. `discard` trong shader phủ nhiều điểm ảnh rất đắt trên GPU Apple: bỏ đi, phố bậc thềm ở `low` từ 9,05 xuống 6,65 ms (đo, máy bận).
2. Nhà cao rẻ, cây và cỏ mới nặng: hơn nửa số tam giác ở vỉa hè.
3. Phép soi của core làm vỡ bóng tháp trên sông; mẫu cắt hộp bằng toán trong shader nước.

## Tự chê, chín lượt
Đã sửa: tiệm là hình vẽ, tường trơn, tán lá thành cục, cỏ phẳng, vệt đen giữa đường, hàng hoá nhợt, mặt trời ngày tuyết. Còn lại, nặng nhất trước:
1. Người và xe thô hơn hẳn phố; chờ bản của nhóm người và xe.
2. Cảng ít đồ; nhà kho trơn.
3. Mặt đường, tường bên hông tiệm còn phẳng khi đứng sát.
4. Tuyết chỉ là màu phủ, chưa có bề dày.

## Chưa thật
- Đèn cửa sổ chạy theo **đường cong giờ**, chưa nối với công ty hay người của `sim`.
- 260 người là hình đứng yên; xe chạy xuyên nhau ở ngã tư.
- Xe trích từ `b.glb` của `render`.
- Bảng bộ phận, khối xám chưa ai duyệt, model chưa ai chấm mù như skill `blender-model` đòi.
- Bản quyền: mới đọc luật, chưa tra sổ nhãn hiệu.

## Theo vùng Đông Bắc
Mười lăm tên giữ nguyên nên chuyện của `world` không phải sửa. Bỏ chữ trên đồi. Mũi Kim bỏ dáng Seattle, dựng lại theo hội chợ New York 1964.

## Cần quyết
1. Duyệt "tầng thuê": từ tầng 5 trở lên là công ty có tên, nhân viên ở ngoài thành phố, không hiện trên phố (`design.md` mục a).
2. Cổng Đôi gốc St. Louis, không thuộc Đông Bắc: giữ (đề nghị, vì chuyện đã viết) hay đổi thành vòm đá kiểu Brooklyn?
3. `art` nhận 10 việc, `render` nhận 9 việc trong `yeu-cau.md`.

Tài liệu: `research.md`, `design.md`, `bieu-tuong.md`, `bo-phan.md`, `yeu-cau.md`. Mã ở `games/city-skyline/`, chưa commit, không sửa file có sẵn. Server cổng 5431, PID 28861.
