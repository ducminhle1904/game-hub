# Prop Hunt

Game trốn tìm giả dạng đồ vật, chơi ngay trên trình duyệt với bạn bè cùng mạng LAN. Một phe biến thành ghế, thùng, bí ngô để trốn. Phe kia đi tìm món đồ biết thở.

*A low-poly, isometric prop hunt party game for the browser, built with Three.js and an authoritative Node server. The game UI is in Vietnamese.*

![Thợ săn ở Làng cổ](docs/images/village.webp)

## Chơi

Cần [Node.js](https://nodejs.org) 22.12 trở lên và trình duyệt có WebGL2.

```bash
# ở thư mục gốc của game-hub
pnpm install
pnpm play
```

Mở http://localhost:5181/prop-hunt/ rồi bấm **Tạo phòng**. Sảnh chờ có sẵn địa chỉ kèm mã phòng, gửi cho bạn bè cùng Wi-Fi là vào thẳng. Phòng chứa tối đa 12 người, thiếu người thì thêm bot, nên chơi một mình cũng được.

## Có gì trong game

- **8 map**, một phần đồ đạc đổi chỗ mỗi vòng.
- **3 chế độ:** Cổ điển, Lây nhiễm (bị bắt thì thành thợ săn), Hỗn loạn (cứ 20 giây mọi món đồ đổi hình).
- **Tương tác với map:** cửa, cổng cần gạt, đèn, cổng dịch chuyển, bệ nhún, thùng nổ, xe tông.
- **Bot** 3 mức: Dễ, Vừa, Khó.
- **Rớt mạng** hoặc lỡ tải lại trang giữa trận thì vào lại đúng chỗ, giữ nguyên vai và điểm.
- **Bị hạ vẫn còn việc:** đồ vật thành hồn ma, làm rung đồ thật để đánh lừa thợ săn.

| | |
|---|---|
| ![Căn hộ](docs/images/apartment.webp) Căn hộ | ![Góc phố](docs/images/city.webp) Góc phố |
| ![Nghĩa địa](docs/images/graveyard.webp) Nghĩa địa | ![Trạm vũ trụ](docs/images/space.webp) Trạm vũ trụ |
| ![Nhà hàng](docs/images/restaurant.webp) Nhà hàng | ![Hầm ngục](docs/images/dungeon.webp) Hầm ngục |
| ![Nhà kho](docs/images/warehouse.webp) Nhà kho | |

## Điều khiển

**Chung:** `WASD` di chuyển, `Space` nhảy, `Shift` lướt và chạy nhanh, `E` tương tác, kéo chuột phải để xoay camera.

| Đồ vật | | Thợ săn | |
|---|---|---|---|
| Chuột trái | Biến thành món đang trỏ | Chuột trái | Bắn |
| `Z` | Khoá hướng | `1`–`4` | Đổi vũ khí |
| `Q` | Mồi nhử | `R` | Nạp đạn |
| `R` | Biến hình ngẫu nhiên | `Q` | Sóng dò |
| `F` | Bom choáng | `G` | Lựu đạn |
| `C` | Tàng hình | `C` | Bẫy kẹp |
| `X` | Đổi chỗ với mồi nhử | `F` | Chim mồi |
| `V` | Hoá đá | `X` | Thần tốc |
| `T` | Khiêu khích | `V` | Bổ rìu |

Thợ săn bắn nhầm đồ thật thì mất máu.

## Phát triển

```bash
pnpm dev          # ở thư mục gốc, mở http://localhost:5180/prop-hunt/
pnpm --filter @hub/prop-hunt test
pnpm --filter @hub/prop-hunt typecheck
```

Cấu trúc mã nguồn, quy tắc khi sửa và cách đo cân bằng nằm trong [CLAUDE.md](CLAUDE.md).

## Giấy phép

Mã nguồn theo [giấy phép MIT](../../LICENSE). Model của [KayKit](https://kaylousberg.com) và mẫu âm thanh của [Kenney](https://kenney.nl) là CC0.
