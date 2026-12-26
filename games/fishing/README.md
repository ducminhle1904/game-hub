# Vịnh Hoàng Hôn

Game câu cá góc nhìn thứ nhất trên những hòn đảo low poly như mô hình sa bàn, chơi ngay trên trình duyệt. Nhìn bóng cá dưới nước, quăng đúng chỗ, đợi phao chìm rồi giật.

*A first-person, low-poly fishing game set on diorama islands, built with TypeScript, Three.js and WebGL2. The game UI is in Vietnamese.*

![Màn hình tiêu đề với đảo Vịnh Hoàng Hôn](docs/images/title.webp)

## Chơi

Cần [Node.js](https://nodejs.org) 22.12 trở lên, chuột, bàn phím và trình duyệt có WebGL2. Game mới được thử trên Chrome máy tính.

```bash
# ở thư mục gốc của game-hub
pnpm install
pnpm play
```

Mở http://localhost:5181/fishing/ rồi bấm **Ra khơi**. Lần đầu chơi có thuyền trưởng chỉ từng bước. Tiến độ tự lưu trong trình duyệt.

## Có gì trong game

- **4 đảo**, mỗi đảo một bộ cá và một bài nhạc riêng.
- **28 loài cá và sinh vật biển.** Có loài chỉ ra ban đêm, lúc chạng vạng, khi mưa hoặc sương mù. Bóng cá bạn thấy dưới nước chính là con sẽ cắn câu.
- **Mỗi loài một kiểu đánh trả:** chạy xa, lặn, nhảy, phồng mình, bám đáy, lắc đầu. Kéo căng quá thì dây tưa dần rồi đứt.
- **4 cá huyền thoại**, mỗi đảo một con, đánh ba hiệp. Bắt đủ số loài của đảo, chờ đúng giờ và thời tiết thì xoáy nước hiện ngoài khơi.
- **Thuyền:** tự lái, câu ngay trên thuyền, ra mép vịnh để sang đảo khác.
- **Ngày đêm và thời tiết:** mưa, bão, sương mù, tuyết.
- **Sạp Râu Cam:** bán cá, mua 5 loại cần và 5 loại mồi, nhận việc vặt, nghe lời đồn về cá huyền thoại.
- **Sổ tem cá**, và một chú mèo cho vận may khi được cho ăn.

| | |
|---|---|
| ![Vịnh Hoàng Hôn](docs/images/bay.webp) Vịnh Hoàng Hôn | ![Đảo Băng Tâm](docs/images/frost.webp) Đảo Băng Tâm |
| ![Đảo Hỏa Sơn](docs/images/ember.webp) Đảo Hỏa Sơn | ![Đảo Cổ Thành](docs/images/ruins.webp) Đảo Cổ Thành |
| ![Xoáy nước báo hiệu cá huyền thoại](docs/images/whirlpool.webp) Xoáy nước ngoài khơi | ![Trận đấu với Bạch Ma](docs/images/legend.webp) Bạch Ma nổi giận |
| ![Bắt được Thần Đuối Sao](docs/images/caught.webp) Bắt được Thần Đuối Sao | ![Sổ tem cá](docs/images/book.webp) Sổ tem cá |

## Điều khiển

| Phím | Việc |
|---|---|
| `WASD`, chuột | Đi và nhìn. Trên thuyền: `W` `S` ga và lùi, `A` `D` lái |
| Giữ rồi thả chuột trái | Lấy lực và quăng cần |
| Chuột phải | Nhử cá |
| Chuột trái khi phao chìm hẳn | Giật cần |
| `R` | Thu dây về |
| `E` | Tương tác, bỏ cá vào xô |
| `F` | Thả cá về biển |
| `1`–`5` | Đổi mồi |
| `B`, `M`, `Esc` | Sổ cá, bản đồ và đi đảo khác, tạm dừng |

**Khi kéo cá:** giữ chuột trái để cuốn, thả ra khi dây căng quá, `A` `D` ghìm ngược hướng cá, `S` hạ cần khi cá nhảy.

## Phát triển

```bash
pnpm dev          # ở thư mục gốc, mở http://localhost:5180/fishing/
pnpm --filter @hub/fishing test
pnpm --filter @hub/fishing typecheck
```

Cấu trúc mã nguồn, quy ước khi sửa và cách cho máy tự chơi thử nằm trong [CLAUDE.md](CLAUDE.md).

## Giấy phép

Mã nguồn theo [giấy phép MIT](../../LICENSE). Model 3D đều là CC0, lấy từ [poly.pizza](https://poly.pizza), danh sách đầy đủ ở [CREDITS.md](../../packages/assets/CREDITS.md). Nhạc và tiếng động do code tạo ra khi chạy.
