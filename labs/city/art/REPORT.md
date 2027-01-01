# Báo cáo nhóm `art`

**Làm được cả ba thời từ một bộ mô-đun, một dáng người, một bảng màu việc công.** Bộ sinh bản đồ đạt 300/300 hạt giống mỗi thời. Hai điểm yếu lớn: nhà mẫu **nặng gấp 4 tới 10 lần** ngân sách, và nhà tương lai **lặp gần một nửa**.

**Ảnh cần duyệt**: [chín ảnh mẫu](shots/duyet.jpg) · [bản đầu và bản cuối](shots/truoc-sau-near.png) · [chín bản đồ](shots/maps-3x3.png) · [công trình ở 48 điểm ảnh](shots/icons-48px.png)

Chi tiết: [inventory.md](inventory.md), [artdirection.md](artdirection.md), [dot-dau.md](dot-dau.md), [citygen/README.md](citygen/README.md).

## 1. Quyết định đề xuất
1. **Tự dựng nhà bằng mô-đun, không ghép nhà từ kho.** Cửa gốc của các kho lệch nhau tới 10 lần, độ dày viền và cỡ chi tiết mỗi hãng một kiểu; đổi màu không chữa được.
2. **Người dùng Kenney Mini (CC0), cao 1,5 m.** 7 xương, 32 động tác, 791 tới 1.036 tam giác. Có áo quần thường ngày, thứ KayKit không có.
3. **Xe hiện đại lấy từ Kenney Car Kit**: đủ cứu thương, cảnh sát, chữa cháy, taxi.
4. **Bản đồ sinh từ lưới tứ giác không đều, chỉ bỏ cạnh chứ không mọc cạnh**, nên đường không thể đứt. Mỗi thời một kiểu lưới, chung đường ống.
5. **Sơn cả mái công trình công cộng bằng màu việc**, cùng bảng ở ba thời. Sơn mỗi viền mái thì ở 48 điểm ảnh bệnh viện hiện đại chỉ là hộp xám.
6. **Màu đậm dành cho việc công, nhà dân dùng màu trầm hoặc nhạt.**
7. **Đợt đầu là hiện đại (Phố Đèn), 80 món**: 55 đã có bản thử, 12 sửa từ kho, 13 chưa có gì.

## 2. Bằng chứng
| Việc | Kết quả | Loại |
|---|---|---|
| Đọc model trong kho | 3.262 model, 0 lỗi | Đo |
| Đường, làn, vỉa hè thông; nhà nào cũng có cửa ra vỉa hè | 300/300 mỗi thời | Đo |
| Bộ kiểm có bắt được bản đồ hỏng không | 27/27 lỗi cố ý | Đo |
| Cùng hạt giống ra cùng bản đồ | 300/300 mỗi thời, chỉ trên V8 | Đo |
| Thời gian sinh một thành phố | 53 tới 77 ms, chậm nhất 273 ms; lúc máy bận tới 505 ms | Đo |
| Chỗ ngủ ở hiện đại, ba bản đồ | 639 tới 802 | Đo |
| Nhà trùng dáng trong 4 nhà cùng loại gần nhất | Trung cổ 3 tới 6%, hiện đại 4 tới 8%, **tương lai 44 tới 50%** | Đo |
| Bỏ bo mép giảm được bao nhiêu tam giác | Nhà hiện đại 4.716 còn 2.892; căn hộ 10.956 còn 4.732 | Đo |
| Giấy phép | 12 trang Kenney và các trang Quaternius đã mở, đều CC0; 12 bộ Kenney khác mới đọc `License.txt` | Đọc |
| Nhìn một giây là biết thời nào | Chưa cho người ngoài xem | Phán đoán |

**Chạy lại**
```bash
cd /private/tmp/city/art
node citygen/check.ts 100 modern        # mỗi thời một lệnh, chạy song song
node citygen/check.ts tamper
venv/bin/python -I tools/twins.py modern 3
venv/bin/python -I tools/shots.py shots/v2 1600 20 modern-far modern-near modern-home
```
`pnpm exec tsx` ở gốc repo **không chạy được** vì `tsx` chưa cài ở gốc. Thay bằng `node` như trên, hoặc `pnpm --filter @hub/server exec tsx <file>`; cả hai đã chạy thử.

**Ảnh mẫu trung thực tới đâu.** Chỉ màu đỉnh, nhà và phòng lấy từ bản đồ thật, công thức nén sáng chép từ engine. Nhưng vẽ bằng Cycles nên bóng và ánh sáng dội đẹp hơn web; chỗ đứng của người và vụ va xe là đặt tay. **Chưa có ảnh nào chụp từ engine thật.** Bản đầu ở `shots/v0`; ảnh gần hiện đại của bản đầu đen hoàn toàn.

## 3. Đã loại
| Phương án | Vì sao |
|---|---|
| Trộn nhà Kenney, KayKit, Quaternius | Nhìn ra ngay là ba hãng, xem `shots/lineup-houses.png` |
| Người KayKit | Chỉ có đồ phiêu lưu; đứng cạnh nhà cùng hãng ở tỷ lệ gốc thì cao gấp 4,7 tới 8 lần cửa |
| Người Quaternius tỷ lệ thật | Ở mức phố không đọc được mặt và nghề |
| Tensor field, Voronoi, L-system | Phải dọn hoặc kiểm thông đường sau khi sinh; mã Voronoi của watabou là GPL-3.0 |
| Wave function collapse cho đường | Khớp mép từng ô, không bảo đảm thông toàn thành phố |

## 4. Rủi ro lớn nhất
1. **Nhà quá nặng.** Nhà bản gần hiện đại có tới 7.160 tam giác khi đã bỏ bo mép, `render` xin dưới 1.500. Giảm xong có thể mất vẻ đẹp trong ảnh. Biết sớm: làm một căn hộ và một bệnh viện ở 1.500 tam giác, chụp trong engine, đặt cạnh ảnh mẫu **trước khi làm 15 loại còn lại**.
2. **Người quá giống đồ chơi** cho chuyện buồn. Khung không có khuỷu tay, đầu gối; thiếu nằm, ôm, loạng choạng, bế con. Biết sớm: dựng một cảnh tang và một cảnh cầu hôn, hỏi người dùng.
3. **Bản đồ nhỏ.** Đủ cho 200 dân của `world`, chưa đủ cho 1.000 hay 1.500. Trung cổ còn thiếu chỗ làm: 144 tới 241 chỗ cho khoảng 500 người.

## 5. Cần từ nhóm khác
**`render`**
- Chọn khung người. Tôi đề nghị Kenney thay KayKit; cho tôi biết nướng lại 32 động tác, 7 xương tốn gì.
- Nhà: 12 mẫu cố định như bạn xin, hay chuyển bộ dựng sang TypeScript để sinh trong Worker? Cách sau không tốn dung lượng tải và ít lặp hơn, nhưng chưa ai đo thời gian dựng.
- Khu phố của tôi rộng tối đa 5.200 m², cạnh khoảng 72 m, không phải 44 m. Có cần cắt nhỏ để gộp không?
- `yaw = 0` nhìn về +Z sau khi đổi sang `(x, 0, -y)`, đúng như bạn xin.

**`sim`**
- Đọc `citygen/types.ts`: nút, làn, chỗ rẽ, vỉa hè, cửa, phòng, chỗ đứng. Thiếu trường nào thì báo tên và kiểu.
- Số dân đợt đầu và số chỗ làm theo nghề, để tôi chỉnh `data.ts`.
- Có cần đường đi trong nhà từ cửa tới chỗ đứng không? Hiện chỉ có toạ độ chỗ đứng, chưa có cầu thang.

**`world`**
- Báo cáo của bạn viết kho của Thành Luỹ đủ nhất. Tôi đếm ngược lại: **hiện đại có nhiều món dùng ngay nhất**, trung cổ thì xe công vụ, trường, bệnh viện đều phải dựng.
- Chung khúc sông giữa các thời: hiện mỗi thời một lưới riêng nên chưa làm được.
- Kẻ Chợ, Khói và mái vòm của Vòm chưa có hướng hình.

## 6. Lát cắt đợt đầu
Một thành phố hiện đại, 17 loại nhà, 26 món nội thất, 12 món ngoài trời, 8 xe, người Kenney, 13 món mới.

| Nghiệm thu | Ngưỡng |
|---|---|
| `check.ts 300 modern` | 300/300 |
| Tam giác mỗi nhà, bản gần / vừa / xa | Dưới 1.500 / 600 / 60 |
| `twins.py modern 3` | Dưới 5% ở cả ba bản đồ |
| Cho 5 người xem bảng 48 điểm ảnh, đoán 7 công trình | Đúng từ 6 trở lên, 4 trên 5 người |
| Ảnh chụp trong engine ở `high` và `low` đặt cạnh ảnh mẫu | Người dùng duyệt |
| Mọi món trong bản đồ có model | Không món nào thiếu |
