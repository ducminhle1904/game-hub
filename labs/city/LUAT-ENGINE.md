# Luật engine và skill cho game này

Người dùng nhấn mạnh (31/12/2026): "đảm bảo game dựng như skill, dùng đúng engine". Đây là điều kiện nghiệm thu, thiếu một dòng là chưa xong. Chỗ nào không theo được thì ghi lý do kèm số đo, đừng lặng lẽ làm khác.

| Việc | Skill, tài liệu phải theo | Kiểm bằng |
|---|---|---|
| Cảnh, ánh sáng, nước, cỏ, sương, tốc độ | `game-engine` (SKILL.md, look.md, speed.md), `packages/core/CLAUDE.md` | bảng dưới, `scenes.mjs` |
| Model tự dựng | `blender-model`: `ON`, `hero.sh` grey, bevel, final; màu ở `Col`; dựng lại trùng từng byte | `hero.sh` không báo HỞ |
| Hiệu ứng, dáng đi, cháy, khói, đèn ưu tiên | `game-vfx`, hạt bằng `render/particles.ts` của core | `film.mjs`: không HỎNG, dưới 3 nháy một giây |
| Khoảnh khắc lớn (tai nạn, cháy, mốc lịch sử) | `juice.ts` của core, bảng `MOMENTS` ở `client/src/feel.ts` | `film.mjs` |
| Ý tưởng, nhịp xem, mô tả | `game-keywords` | bản một trang đã duyệt |
| Giao diện | `product-design-rules`, `packages/core/src/ui/`, `input/` cho cảm ứng | ảnh máy tính và điện thoại |
| Viết code trong repo | `surgical-coding`, `CLAUDE.md` gốc mục "Thêm game", test và typecheck của gói | `pnpm --filter @hub/<id>` |

## Soi bản thử của `render`, 15 giờ 10 ngày 31/12
**Đã đúng**: một `createPipeline` duy nhất, dựa trên mẫu của skill; không tự tạo renderer, không gọi `renderer.render` hay `compile`; không `PointLight`; `pipe.adapt()` rồi `pipe.render()` mỗi khung; `settle({ all: true })` khi tải; trời vẽ sau cùng; `vivid` bọc ngoài phần vá; nạp GLB bằng `loadGltf`; đo bằng `scenes.mjs`.

**Còn thiếu so với skill**
1. `high` chưa có `mirror`. Sông của bản đồ mới phải dùng `assets/water.ts` của skill `game-engine`, bờ sông theo mục "Sàn bóng, nước" ở look.md. Đường ướt khi mưa dùng `gloss`.
2. Cây chưa dùng `LEAFY`, công viên chưa dùng `buildGrass`. Cỏ chỉ hiện khi gần.
3. `air` mới có `lamps: 0`: chưa có vệt nắng (`air.sun`), sương là là (`air.mist`). Đèn đường tự tính trong shader thì khai quầng ở `air.extra`.
4. Chưa có chế độ Tự động (`pipe.suggest()`), chưa có `restored` dựng lại ảnh đèn, texture xương và `skyProbe` sau khi mất context.
5. Đồ xuất hiện giữa chừng (nhà mới xây, xe cứu thương, món của thời sau) phải qua `pipe.guest(...)`; `pipe.pending` phải về 0.
6. `render/store.ts` đụng vào trường riêng `_indirectTexture` của three. Tìm cách dùng API công khai; không có thì ghi rõ phiên bản three và viết một phép kiểm để lần nâng phiên bản sau biết ngay khi hỏng.
7. **Đã xong (15 giờ 20).** `rng` lấy từ `math.ts` của core. `geometry.ts` không đạt, có số đo ở `art/engine/README.md` mục "Dùng core tới đâu": giữa 4,8 tới 5,0 ms một nhà so với 0,4 tới 0,5 ms trong Worker của Chrome, gói gzip 123 KB so với 8 KB. Giữ `geo.ts` trong thư mục game. Chưa đưa vào core: skill `game-engine` chỉ cho đưa vào thứ ít nhất hai game cần. Nhà ngoài Worker và mọi đồ khác vẫn dùng `geometry.ts` của core.
8. Mỗi thứ thêm vào đều đo lại bằng `--cost`, vẫn trong ngân sách 5 / 4 / 2,5 ms, 60 lệnh vẽ, trần tam giác riêng ở cuối file, và soi cả WebKit.
9. Trước khi nộp vào repo: thêm cảnh tiêu biểu của game vào `SCENES` trong `scenes.mjs`.

## Trần tam giác riêng cho game này (31/12, 20 giờ 20)
`speed.md` cho phép game ghi ngân sách riêng. 280 nghìn là mức của cảnh nặng nhất lúc viết tài liệu, không phải giới hạn máy. Đo trên mẫu `skyline`, góc khu phố, 1920 x 1080, máy M5 đang bận (`kiem/tamgiac.mjs`, thêm quả cầu 1.050 tam giác, không đổ bóng):

| Thêm | `high` | `low` |
|---|---|---|
| 0 | 4,3 ms | 3,1 ms |
| 525 nghìn | +0,9 | +0,9 |
| 1,05 triệu | +1,7 | +1,9 |
| 2,1 triệu | +2,8 | +2,8 |

**Trần mới: `high` 800 nghìn, `medium` 450, `low` 250.** Trần 5 / 4 / 2,5 ms và 60 lệnh vẽ giữ nguyên, và ms mới là điều kiện chính. Tính cả lượt vẽ bóng. Phần thêm chỉ dùng cho đồ ở gần: người, xe, cây, cỏ, cửa tiệm, bậc thềm ở mức vỉa hè và con phố. Mức cả thành phố không thêm, vì tam giác nhỏ hơn điểm ảnh chỉ gây lấp lánh. Chốt lại sau khi đo lúc máy rảnh và đo trên điện thoại thật.
