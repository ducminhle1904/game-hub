# Game Hub

Các game low poly chơi ngay trên trình duyệt, dựng bằng Three.js và TypeScript.

*Low-poly browser games built with Three.js and TypeScript, sharing one core. Runs on Cloudflare Workers or a single local Node server. The UI is in Vietnamese.*

![Trang chọn game: mỗi hòn đảo là một game](docs/images/hub.webp)

| | |
|---|---|
| ![Vịnh Hoàng Hôn](games/fishing/docs/images/bay.webp) | ![Prop Hunt](games/prop-hunt/docs/images/village.webp) |
| [**Vịnh Hoàng Hôn**](games/fishing/README.md): câu cá góc nhìn thứ nhất, một mình hoặc 2 đến 4 người cùng đảo, cùng săn trùm riêng của từng đảo | [**Prop Hunt**](games/prop-hunt/README.md): trốn tìm giả dạng đồ vật, tối đa 12 người trong mạng LAN |
| ![Hầm Ngục](games/dungeon/docs/images/throne.webp) | ![Đường Về](games/homebound/docs/images/bridge.webp) |
| **Hầm Ngục**: 1 đến 4 người xuống hầm đánh xương, giải đố, qua bốn chương với bốn trùm. Mười tướng phối hợp chiêu với nhau | **Đường Về**: 1 đến 4 người dựng trại trên hành tinh lạ, chống bão và quái, ráp tàu bay về |

## Chơi ngay

**https://game-hub.ducle7144.workers.dev** (máy tính, trình duyệt có WebGL2, không cần tài khoản).

## Chạy ở máy

Cần [Node.js](https://nodejs.org) 22.12 trở lên, [pnpm](https://pnpm.io) và trình duyệt có WebGL2.

```bash
pnpm install
pnpm play
```

Mở http://localhost:5181 rồi chọn đảo. Bạn bè cùng Wi-Fi vào bằng địa chỉ IP của máy bạn, cổng 5181.

Trang chọn game có danh sách phòng đang mở, ô nhập mã phòng, tên và nhân vật dùng chung cho mọi game, cùng thành tích của bạn.

## Phát triển

`pnpm dev` chạy ở http://localhost:5180 và tự nạp lại khi sửa code. Cấu trúc, quy ước và cách thêm game nằm trong [CLAUDE.md](CLAUDE.md). Bản trên mạng chạy bằng Cloudflare Workers, cách đưa lên ở [docs/DEPLOY.md](docs/DEPLOY.md).

Dùng Claude Code thì có thể nối vào bộ nhớ chung của dự án: [docs/HINDSIGHT.md](docs/HINDSIGHT.md).

## Giấy phép

Mã nguồn theo [giấy phép MIT](LICENSE). Model và mẫu âm thanh lấy từ ngoài là CC0, nguồn ở [CREDITS.md](packages/assets/CREDITS.md) và README của từng game.
