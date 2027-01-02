---
name: game-keywords
description: Nạp TRƯỚC khi trả lời hay sửa bất cứ thứ gì về cảm giác chơi, thiết kế hoặc giới thiệu game trong Game Hub, kể cả khi người dùng không dùng thuật ngữ, và nạp cùng surgical-coding khi có sửa code. Gồm - (1) game feel "đánh chưa đã", "bấm không ăn", "nhảy hụt", "rung chóng mặt", "chết oan"; (2) ý tưởng game mới, GDD, core loop, "chơi là chán", quá dễ hay quá khó, hướng dẫn người mới, "bạn mình vào không biết làm gì"; (3) tên, mô tả, tag, SEO, đăng itch.io; (4) từ khoá tìm tutorial, prompt AI cho gameplay. Cho biết repo đã có gì ở file nào, số khởi điểm, cách đo và lời khuyên phổ biến nào sai ở đây. Use for game feel, juice, input buffering, coyote time, hitstop, onboarding, difficulty, new game pitches and store listings. Không dùng cho dựng model (blender-model), deploy, hay lỗi không liên quan cảm giác chơi.
---

# Từ khoá làm game

Từ khoá chỉ có ích khi dẫn tới một chỗ sửa và một con số đo được. Lời khuyên chung trên mạng phần lớn viết cho game một người chơi trên Unity hay Godot, chép thẳng vào đây thường sai: server ở đây quyết định luật, client chỉ đoán trước.

## Các bước
1. **Dịch lời than ra từ khoá** bằng bảng dưới. Hai từ khoá cùng hợp thì đo để chọn, đừng làm cả hai.
2. **Tìm trong repo trước:** đọc `CLAUDE.md` của game đó, rồi file ghi ở [references/feel.md](references/feel.md). Phần lớn cơ chế đã có ở một game nào đó.
3. **Đo hiện trạng**, ghi con số. Không đo được thì nói rõ là cần người chơi thử.
4. **Đổi một thứ, đo lại đúng số đó.** Số trong skill là điểm bắt đầu để chỉnh, không phải chuẩn.
5. Chưa có trong repo thì mới tìm ngoài: [references/search.md](references/search.md).

## Dịch lời than
| Người dùng nói | Từ khoá | Đọc |
|---|---|---|
| "bấm mà không ăn", "nhảy hụt", "chiêu không ra" | input buffering, coyote time | feel.md, mục Phím bấm |
| "đánh chưa đã", "bắn như bắn vào không khí" | hitstop, impact flash, knockback, SFX layering | feel.md, mục Cú trúng |
| "không có tiếng", "tiếng yếu", "nhạc chán", "không nghe thấy quái sắp đánh" | SFX layering, mixing, adaptive music | skill `game-audio` |
| "rung chóng mặt", "nhìn mệt" | screen shake (trauma), reduced motion | feel.md, mục Rung |
| "chết oan", "không biết né lúc nào" | telegraph, hitbox/hurtbox | feel.md, mục Công bằng |
| "giật", "khựng", "máy yếu chạy chậm lại" | fixed timestep, delta time, object pooling | feel.md, mục Nền; do vẽ chậm thì skill `game-engine` |
| "chơi một lúc là chán", "không có gì để làm" | core loop, progression, retention | [design.md](references/design.md) |
| "người mới không biết làm gì" | FTUE, onboarding | design.md, mục Năm phút đầu |
| "dễ quá", "khó quá" | difficulty curve, balance | design.md, mục Độ khó |
| "làm game mới về..." | USP, core loop, GDD | design.md, mục Bản một trang |
| "không ai tìm thấy game", "viết mô tả" | SEO, tag, search intent | [listing.md](references/listing.md) |

## Bốn điều dễ sai nhất ở repo này
- **Không dừng mô phỏng để làm hitstop.** Mẫu phổ biến là nhân `delta` với 0,05; ở đây việc đó làm client lệch server. Chỉ dừng hoạt hình của hai bên.
- **Nhớ phím đặt ở chỗ tạo `Input`**, không đặt ở server: server và `Predictor` không phải đổi gì.
- **Coyote time là luật di chuyển**, nên nằm trong `step()` ở `shared/`, và bộ đếm phải là một trường của `MoveState` gửi về client. Để biến riêng ở client thì mỗi lần hoà giải nhân vật bị kéo giật.
- **Phản hồi không được lộ bí mật.** Prop Hunt cấm rung hay đổi tâm khi trỏ trúng đồ giả; Hầm Ngục cấm khựng hình trước khi lật mặt kẻ giả dạng.

## Không dùng ở đây
ECS, tilemap, navmesh, shader graph, spritesheet, texture baking, monetization. Repo dùng class thường, lưới A* hoặc trường khoảng cách, GLSL viết tay, màu đỉnh; game miễn phí cho nhóm bạn. Người dùng hỏi tới thì nói vì sao chưa cần rồi chỉ món tương đương, đừng tự thêm.

Prompt cho model 3D: dùng skill `blender-model`. Âm thanh, nhạc: dùng skill `game-audio`.

## Khi trả lời
Nêu: từ khoá (kèm nghĩa một câu), số đo hiện nay, chỗ sửa, số khởi điểm, cách biết là đã khá hơn. Người dùng chỉ hỏi thì đừng sửa code.
