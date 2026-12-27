# Tên, mô tả, từ khoá khi phát hành

Game chạy trên web nên đây là SEO và trang itch.io, không phải ASO: không có ô "keywords" của App Store, và Google bỏ qua thẻ `meta keywords`.

## Chọn từ khoá
Ghép ba nhóm, mỗi nhóm một hai từ người chơi thật sự gõ:

| Nhóm | Ví dụ | Vai trò |
|---|---|---|
| Thể loại | game câu cá, trốn tìm, dungeon crawler | nhiều người tìm, khó lên đầu |
| Cách chơi | chơi cùng bạn, co-op, trên trình duyệt, không cần tải | đúng điểm mạnh của hub |
| Chủ đề | low poly, hầm ngục, hành tinh lạ | ít người tìm, dễ lên đầu |

Chỉ dùng từ mà game làm được thật. Ghi "chơi trên điện thoại" thì mở `game.json` xem có `touch` không. Không có công cụ đo lượng tìm thì nói là phỏng đoán.

## Chỗ đặt
| Chỗ | Viết gì |
|---|---|
| `games/<id>/game.json` | `tagline` một câu có động từ, dưới 60 ký tự; `how` 3 đến 6 câu; `players` |
| `<title>` của trang game | tên, rồi thể loại và cách chơi, dưới 60 ký tự |
| `<meta name="description">` | 120 đến 155 ký tự: làm gì, với mấy người, không cần tải |
| `og:title`, `og:description`, `og:image` | cái bạn bè thấy khi dán link phòng vào chat. Với game rủ bạn chơi, chỗ này đáng làm trước SEO |
| itch.io | một thể loại chính, tag đúng game. Tag sai có thể bị gỡ khỏi trang duyệt |

Hiện trạng 27/12/2026: trang của từng game chưa có `description` và `og:*`; mô tả của sảnh chưa nhắc Hầm Ngục. Kiểm tra lại trước khi nói:
```bash
grep -nE '<title|name="description"|og:' apps/hub/index.html games/*/index.html
```

Cần nghiên cứu từ khoá hay soát SEO sâu thì dùng skill `seo-geo`.
