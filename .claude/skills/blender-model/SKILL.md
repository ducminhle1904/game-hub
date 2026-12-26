---
name: blender-model
description: Dựng hoặc sửa model 3D low poly bằng Blender (bpy chạy nền) cho Game Hub, theo từng bước có duyệt - bảng bộ phận kèm số đo, khối xám, bo mép, màu, dò khe hở, biến thể. Dùng khi người dùng muốn "dựng model", "tạo model bằng Blender", "thêm đồ vật/đảo/thuyền/quái tự dựng", sửa file trong packages/assets/tools/heroes, dựng lại từ ảnh mẫu, làm biến thể một model, thấy model có bộ phận bay lơ lửng hay sai tỷ lệ, hoặc xin prompt cho Blender. Use for any hand-built Blender/bpy prop in this repo. Không dùng cho việc chỉ đặt model có sẵn vào cảnh three.js.
---

# Dựng model bằng Blender

Model ra khối xám vô hồn thường vì ba lý do: không có số đo, không có hình mẫu, không có cách tự kiểm tra. Các bước dưới đây bù đúng ba chỗ đó. Mỗi bước chỉ đổi một loại thứ, để khi hỏng biết ngay hỏng ở đâu.

Người dùng xin prompt để tự gõ thì đưa từ [references/prompts.md](references/prompts.md).

## Trước khi dựng
- Tìm trong model có sẵn trước: `packages/assets/polypizza.json`, `kaykit.json`, rồi poly.pizza (thêm vào `tools/polypizza-list.mjs`). Chỉ tự dựng món không có.
- Đọc `CLAUDE.md` của game sẽ dùng model (phong cách, ngân sách tam giác), `heroes/_lib.py` và một file gần giống: `lamps.py` (đồ nhỏ), `lighthouse.py` (công trình), `rowboat.py` (vỏ cong), `squid.py` (sinh vật).

## Các bước
Dừng chờ duyệt sau bước 1 và bước 3, vì sai số đo hay tỷ lệ thì mọi bước sau phải làm lại. Người dùng bảo làm một mạch thì ghi giả định rồi đi tiếp.

1. **Bảng bộ phận, chưa viết code.** Mỗi bộ phận: tên, hình, kích thước, vị trí, chạm vào những gì, màu. Tính từ ít nhất một số đo thật (người chơi cao khoảng 1,7 m). Đánh dấu số chưa chắc, hỏi tối đa 5 câu. Cộng chiều cao ra: chân có chạm z = 0 không, món nằm trên có chạm đủ các điểm đỡ không.
2. **Viết `packages/assets/tools/heroes/<tên>.py`.** Số đo đặt thành hằng số ở đầu file, để đổi tỷ lệ là đổi một số. Đặt tên object của các bộ phận chính và khai chỗ chạm trong `ON`:
   ```python
   ON = {'body': ['ground'], 'post_l': ['body'], 'post_r': ['body'], 'handle': ['post_l', 'post_r']}
   ```
   Khai **đủ mọi** điểm tựa. Tay cầm chỉ khai cột trái thì cột phải cụt vẫn báo không hở. Tên lấy từ `o.name` sau khi dựng. `ON` và tên không ảnh hưởng file GLB.
3. **Khối xám**: `--mode grey`. Mở ảnh ra xem, chỉ sửa tỷ lệ.
4. **Bo mép**: `--mode bevel`, cùng góc máy. Không dời bộ phận nào nữa; chỉ tìm cạnh quá sắc hoặc quá tròn.
5. **Màu**: `--mode final`. Sửa lỗi nặng nhất rồi chụp lại, tối đa ba vòng, còn lỗi thì báo người dùng.
6. **Gộp và xem trong game** (mục dưới).

Khi xem ảnh, tự hỏi "lỗi nặng nhất nhìn thấy là gì", đừng hỏi "trông ổn chưa": câu sau luôn được trả lời là ổn. Một bộ phận sai hai lần liền thì quay về bản tốt gần nhất và xem lại số đo, đừng vá tiếp.

## Lệnh soi
```bash
.claude/skills/blender-model/scripts/hero.sh packages/assets/tools/heroes/<tên>.py --mode grey
```
In kích thước, số tam giác, khe hở, rồi ghi ảnh bốn góc (trước, phải, chéo trước, chéo sau) vào `shots/heroes/<prop>-<mode>.png`. Thêm `--prop <tên>` khi file có nhiều prop, `--no-render` khi chỉ cần số.

- `HỞ`: cặp khai trong `ON` cách nhau quá 1 mm, thoát mã 1. Phải sửa.
- `RỜI`: cụm không chạm phần chính, không cần khai. Có thể cố ý (cánh buồm, lá rong): phóng to mà xem, đừng bỏ qua.
- Không báo khi hai vật đâm xuyên nhau, và coi vật nằm trong lòng một khối kín là chạm. Những chỗ đó phải nhìn ảnh.

## Luật của `heroes/`
- `build()` trả `{tên prop: [object]}`. Mét, Z lên, mặt trước -Y, gốc ở tâm đáy (đồ treo: gốc ở tâm). Tên prop không trùng `PROPS`.
- Màu nằm ở thuộc tính đỉnh `Col`, không texture, không kim loại: cả cảnh dùng chung một vật liệu. Muốn sáng thì tách phần đó thành prop riêng `<tên>Glow` cùng gốc, game vẽ bằng vật liệu tự sáng.
- Dựng lại phải ra file trùng từng byte: ngẫu nhiên thì dùng `random.Random(<số>)`, không dùng `random` toàn cục hay giờ máy.
- Không lưu `.blend`, không dựng qua Blender MCP: file chữ mới là bản gốc. Không chạy script hay mở `.blend` lạ.

## Gộp và xem trong game
Dựng thử ra thư mục tạm trước, không đụng file game đang dùng:
```bash
cd packages/assets && mkdir -p /tmp/heroes-out && OUT_DIR=/tmp/heroes-out RAW_DIR=~/git/game-assets-raw/polypizza node tools/build-polypizza.mjs
```
Không được có dòng `thiếu ...`: thiếu model thô thì `props.glb` mất prop. Ổn rồi mới chạy lại bỏ `OUT_DIR`. Model dùng ở sảnh thì thêm tên vào `PICK` trong `tools/build-hub.mjs` rồi `pnpm --filter @hub/assets hub`. Cuối cùng mở game chụp ở đúng khoảng cách người chơi nhìn.

## Biến thể và cảnh lớn
- Biến thể: chỉ làm từ bản đã duyệt, đưa số khác nhau thành tham số của một hàm dựng và trả nhiều prop từ cùng `build()`. Đổi bề rộng thì các bộ phận gắn vào phải dời theo. Soi khe hở từng bản. Việc này giao được cho worker rẻ hơn.
- Cả một đảo hay căn phòng: lên kế hoạch trước (danh sách món, món nào có sẵn, sơ đồ nhìn từ trên theo mét, ngân sách tam giác), chờ duyệt, dựng từng món riêng rồi mới xếp bằng code của game.
