# Vịnh Hoàng Hôn

Game câu cá góc nhìn thứ nhất trên những hòn đảo low poly như mô hình sa bàn, chơi ngay trên trình duyệt. Nhìn bóng cá dưới nước, quăng đúng chỗ, đợi phao chìm rồi giật. Chơi một mình, hoặc rủ bạn câu chung một đảo.

*A first-person, low-poly fishing game set on diorama islands, built with TypeScript, Three.js and WebGL2. The game UI is in Vietnamese.*

![Màn hình tiêu đề với đảo Vịnh Hoàng Hôn](docs/images/title.webp)

## Chơi

Cần [Node.js](https://nodejs.org) 22.12 trở lên, trình duyệt có WebGL2, và chuột với bàn phím hoặc màn hình cảm ứng cầm ngang. Game mới được thử trên Chrome máy tính, phần cảm ứng thử bằng giả lập điện thoại.

```bash
# ở thư mục gốc của game-hub
pnpm install
pnpm play
```

Mở http://localhost:5181/fishing/ rồi bấm **Ra khơi** để chơi một mình, hoặc **Chơi cùng bạn bè** để tạo phòng 2 đến 4 người. Lần đầu chơi có thuyền trưởng chỉ từng bước. Tiến độ tự lưu trong trình duyệt.

## Có gì trong game

- **4 đảo**, mỗi đảo một bộ cá và một bài nhạc riêng.
- **28 loài cá và sinh vật biển.** Có loài chỉ ra ban đêm, lúc chạng vạng, khi mưa hoặc sương mù. Bóng cá bạn thấy dưới nước chính là con sẽ cắn câu.
- **Mỗi loài một kiểu đánh trả:** chạy xa, lặn, nhảy, phồng mình, bám đáy, lắc đầu. Kéo căng quá thì dây tưa dần rồi đứt.
- **4 cá huyền thoại**, mỗi đảo một con, đánh ba hiệp. Bắt đủ số loài của đảo, chờ đúng giờ và thời tiết thì xoáy nước hiện ngoài khơi.
- **Thuyền:** tự lái, câu ngay trên thuyền. Có hải đồ thì mở bản đồ bằng `M` để sang đảo khác.
- **Biển sống:** mỗi loài một lối sống, đàn cá dạt ra né cá mập, hải âu bổ xuống chỗ cá mồi tụ lại. Thỉnh thoảng có cá heo, rùa, sứa, cá voi.
- **Trời và biển theo giờ:** nắng đỏ dần khi xuống thấp, trăng khuyết rồi tròn và kéo vệt sáng trên nước, sóng lớn theo gió. Có mưa, bão, sương mù, tuyết.
- **Sạp Râu Cam:** bán cá, mua 5 loại cần và 5 loại mồi, nhận việc vặt, nghe lời đồn về cá huyền thoại.
- **Sổ tem cá**, và một chú mèo cho vận may khi được cho ăn.

| | |
|---|---|
| ![Vịnh Hoàng Hôn](docs/images/bay.webp) Vịnh Hoàng Hôn | ![Đảo Băng Tâm](docs/images/frost.webp) Đảo Băng Tâm |
| ![Đảo Hỏa Sơn](docs/images/ember.webp) Đảo Hỏa Sơn | ![Đảo Cổ Thành](docs/images/ruins.webp) Đảo Cổ Thành |
| ![Xoáy nước báo hiệu cá huyền thoại](docs/images/whirlpool.webp) Xoáy nước ngoài khơi | ![Trận đấu với Bạch Ma](docs/images/legend.webp) Bạch Ma nổi giận |
| ![Rạn san hô cạnh cầu câu](docs/images/reef.webp) Rạn san hô cạnh cầu | ![Đêm trăng tròn](docs/images/moon.webp) Đêm trăng tròn |
| ![Bắt được Thần Đuối Sao](docs/images/caught.webp) Bắt được Thần Đuối Sao | ![Sổ tem cá](docs/images/book.webp) Sổ tem cá |

## Chơi chung

Cả phòng chung đàn cá, giờ và thời tiết. Xu, đồ và sổ cá là của riêng từng người. Ai cũng vào ra lúc nào cũng được.

| | |
|---|---|
| ![Ba người cùng đánh Mực Khổng Lồ](docs/images/squid.webp) Đánh Mực Khổng Lồ | ![Cùng kéo thùng hàng trôi](docs/images/crew.webp) Cùng kéo thùng hàng |

- **Giúp nhau:** kéo cùng, vợt cá, thả mồi chung, tặng cá. Người giúp kéo từ 3 giây trở lên và người vợt cũng nhận một con y hệt.
- **Đơn hàng thuyền trưởng:** cả phòng gom một đơn ba dòng, ai cũng góp thì thưởng thêm một nửa.
- **Việc bất chợt:** đàn cá về, câu tiếp sức, thùng hàng trôi, chiếc nhẫn vàng, kho báu chôn giấu.
- **Nồi canh chung:** mỗi người góp một con cá, cả phòng được may mắn.
- **Trùm của đảo:** câu đủ nhiều thì nó nổi lên, cần ít nhất hai người.
  - **Mực Khổng Lồ** (Vịnh Hoàng Hôn): lao vào một người, lặn, ghì chặt.
  - **Kỳ Lân Biển** (Đảo Băng Tâm): đóng băng một người, bạn bè nhấp chuột liên tục để đập băng.
  - **Cua Dung Nham** (Đảo Hỏa Sơn): dây nóng, mỗi nhịp chỉ một người được cuốn.
  - **Rùa Cổ Thành** (Đảo Cổ Thành): cả nhóm cùng ghì cần sang một phía (<kbd>A</kbd> / <kbd>D</kbd>) để lật ngửa nó.

## Điều khiển

| Phím | Việc |
|---|---|
| `WASD`, chuột | Đi và nhìn. Trên thuyền: `W` `S` ga và lùi, `A` `D` lái |
| `Space` | Nhảy. Đang kéo cá thì hạ cần |
| Giữ rồi thả chuột trái | Lấy lực và quăng cần |
| Chuột phải | Nhử cá |
| Chuột trái khi phao chìm hẳn | Giật cần |
| Giữ chuột trái khi đang kéo cá | Cuốn, thả ra khi được nhắc |
| `A` `D` khi đang kéo cá | Ghìm cá |
| `S` khi đang kéo cá | Hạ cần (cũng như `Space`) |
| `R` | Thu dây về |
| `E` | Tương tác, bỏ cá vào xô |
| `F` | Thả cá về biển |
| `1`–`5` | Đổi mồi |
| `B`, `M`, `Esc` | Sổ cá, bản đồ và đi đảo khác, tạm dừng |

**Khi chơi chung:**

| Phím | Việc |
|---|---|
| `E` | Kéo cùng bạn, đi nhờ thuyền, góp cá vào nồi canh. Giữ để đào kho báu |
| `F` | Vợt cá giúp bạn |
| `T` | Tặng cá cho bạn đứng gần |
| `C` | Thả mồi chung, tốn một con cá trong xô |
| `G` | Đánh dấu chỗ có cá |
| `6`–`9`, `Enter` | Biểu cảm, chat |

**Trên điện thoại:** cầm ngang; cần ảo bên trái để đi và ghìm cá, kéo bên phải để nhìn, nút lớn để quăng, giật, cuốn; các việc khác hiện thành nút khi làm được.

**Khi kéo cá:** giữ chuột trái để cuốn, thả ra khi ô nhắc báo THẢ CHUỘT, giữ `A` hoặc `D` khi ô đó sáng lên để ghìm ngược hướng cá, `S` hoặc `Space` hạ cần khi cá nhảy. Rê chuột không có tác dụng trong trận.

## Phát triển

```bash
pnpm dev          # ở thư mục gốc, mở http://localhost:5180/fishing/
pnpm --filter @hub/fishing test
pnpm --filter @hub/fishing typecheck
```

Cấu trúc mã nguồn, quy ước khi sửa và cách cho máy tự chơi thử nằm trong [CLAUDE.md](CLAUDE.md).

## Giấy phép

Mã nguồn theo [giấy phép MIT](../../LICENSE). Phần lớn model 3D là CC0 của Quaternius, lấy từ [poly.pizza](https://poly.pizza). Hải đăng, thuyền chèo, bốn con trùm, đồ cầu cảng và rạn san hô tự dựng bằng Blender, script ở [`packages/assets/tools/heroes`](../../packages/assets/tools/heroes). Danh sách đầy đủ ở [CREDITS.md](../../packages/assets/CREDITS.md). Nhạc và tiếng động do code tạo ra khi chạy.
