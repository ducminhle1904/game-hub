---
name: blender-model
description: Dựng hoặc sửa model 3D low poly bằng Blender (bpy chạy nền) cho Game Hub, theo từng bước có duyệt - bảng bộ phận kèm số đo, khối xám, bo mép, màu, dò khe hở, kho chi tiết, chấm mù, biến thể. Dùng khi người dùng muốn "dựng model", "tạo model bằng Blender", "thêm đồ vật/đảo/thuyền/quái tự dựng", sửa file trong packages/assets/tools/heroes, dựng lại từ ảnh mẫu, làm biến thể một model, muốn model đẹp hơn hay nhiều chi tiết hơn, thấy model có bộ phận bay lơ lửng hay sai tỷ lệ, hoặc xin prompt cho Blender. Use for any hand-built Blender/bpy prop in this repo. Không dùng cho việc chỉ đặt model có sẵn vào cảnh three.js.
---

# Dựng model bằng Blender

Model ra khối xám vô hồn thường vì ba lý do: không có số đo, không có hình mẫu, không có cách tự kiểm tra. Các bước dưới đây bù đúng ba chỗ đó. Mỗi bước chỉ đổi một loại thứ, để khi hỏng biết ngay hỏng ở đâu.

Người dùng xin prompt để tự gõ thì đưa từ [references/prompts.md](references/prompts.md).

## Trước khi dựng
- Tìm trong model có sẵn trước: `packages/assets/polypizza.json`, `kaykit.json`, rồi poly.pizza (thêm vào `tools/polypizza-list.mjs`). Chỉ tự dựng món không có.
- Đọc `CLAUDE.md` của game sẽ dùng model (phong cách, ngân sách tam giác), `heroes/_lib.py` và một file gần giống: `lamps.py` (đồ nhỏ), `lighthouse.py` (công trình), `rowboat.py` (vỏ cong), `squid.py` (sinh vật).
- Món người chơi đứng sát hay bấm vào thì làm thêm mục [Model nhìn gần](#model-nhìn-gần). Món ở xa thì đừng: chi tiết tốn gấp 5 đến 15 lần tam giác mà không ai thấy.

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
6. **Dựng thử, chụp trong game** (mục dưới). Dựng thật chỉ sau khi người dùng duyệt ảnh.
7. **Người khác chấm**, chỉ cho model nhìn gần: [references/judge.md](references/judge.md).

Từ ba món nhìn gần trở lên thì tự dựng một món mẫu rồi giao các món còn lại cho worker theo [references/brief.md](references/brief.md).

Khi xem ảnh, tự hỏi "lỗi nặng nhất nhìn thấy là gì", đừng hỏi "trông ổn chưa": câu sau luôn được trả lời là ổn. Một bộ phận sai hai lần liền thì quay về bản tốt gần nhất và xem lại số đo, đừng vá tiếp.

## Model nhìn gần
Hình quyết định đẹp hay không: thử trên cái radio của Đường Về, giữ hình cũ rồi thêm texture gần như không khá hơn, thêm chi tiết thật mà vẫn màu phẳng thì khác hẳn. Mẫu để theo: `packages/assets/tools/homebound/cockpit/radio.py`.

- **Bảng bộ phận** có thêm: tên một mẫu thật ngoài đời, ba cỡ hình (khối lớn đọc được từ xa, khối vừa chia mảng, cụm nhỏ), lý do cơ khí của từng chi tiết, và một hai dấu vết người dùng. Các món đứng chung một cảnh thì mỗi món một kiểu dấu vết: năm món cùng tróc sơn, cùng băng keo nhìn ra ngay là công thức.
- **Đồ của nhân vật theo dáng nhân vật trong game**, không theo người thật: quần áo, ghế, vô lăng thì mở ảnh nhân vật ra mà đo.
- **Lắp từ kho `heroes/_kit.py`** trước khi tự viết: tấm bo góc, viền, núm, ốc, đồng hồ, công tắc, thanh trượt, lưới loa, dây xoắn, quai, bản lề, khoá, tróc sơn, băng keo. Xem cả kho: chạy lệnh soi với chính `_kit.py --mode final`. Hàm dùng được cho món khác thì thêm vào kho.
- **Ít mà to.** Chi tiết dưới 5 mm, hoặc dưới 8 điểm ảnh ở góc người chơi, chỉ là nhiễu. Đừng món nào cũng khe gió, nhãn in, sọc cảnh báo, ốc bốn góc: mỗi món giữ một hai thứ có lý do. Cắt bớt thì chừa lại dấu vết người dùng, và nhãn thì dùng số hay hình có nghĩa (04, tia sét, giọt nước) thay cho gạch giả.
- **Màu xem dưới đèn của game**, không xem ở ảnh Blender: đèn tối làm mảng lớn sẫm hơn `0x5a6276` chìm thành đen, dùng `0x8e98ad` cho vỏ kim loại.
- Gọi `finish(...)` một lần sau cùng để nướng bóng khe và mép sáng vào màu. Game vẽ viền sáng quanh món thì trả thêm `<tên>Edge` bằng `outline(...)` với vài khối lớn.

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
**Dựng thử** ra thư mục tạm bằng `OUT_DIR`, không đụng file game đang dùng (`build-dungeon.mjs` không đọc biến này, nó ghi thẳng vào model thật). Chạy từ `packages/assets`:
```bash
# heroes/*.py -> props.glb của Câu Cá và sảnh. Có dòng `thiếu ...` là thiếu model thô, props.glb sẽ mất prop
mkdir -p /tmp/thu && OUT_DIR=/tmp/thu RAW_DIR=~/git/game-assets-raw/polypizza node tools/build-polypizza.mjs
# buồng lái của Đường Về; cockpit/radio thì chỉ dựng radio.py, trong ảnh chỗ các món khác để trống
OUT_DIR=/tmp/thu node tools/homebound/heroes.mjs cockpit
# đồ trại và mạch đào của Đường Về (homebound/camp/*.py): thay riêng món nêu tên, món khác giữ bản đang dùng
OUT_DIR=/tmp/thu node tools/homebound/camp.mjs bench n_ore
```
**Chụp trong game** ở gốc repo, vite đang chạy là đủ: trang nhận GLB ở `/tmp/thu` thay cho bản đang dùng. Chụp đúng góc người chơi nhìn, thêm hai góc chéo lệch khoảng 30 độ:
```bash
node .claude/skills/blender-model/scripts/ingame.mjs http://127.0.0.1:5180 /tmp/anh --swap /tmp/thu \
  'radio-v1-1=/homebound/dev-ship.html?bar=0&spot=radio' \
  'radio-v1-2=/homebound/dev-ship.html?bar=0&spot=deck&cam=-3.05,1.75,-18.26,-2.15,1.3,-19.7' \
  'radio-v1-3=/homebound/dev-ship.html?bar=0&spot=deck&cam=-1.25,1.75,-18.26,-2.15,1.3,-19.7'
```
Trang xem riêng của từng game ghi ở `CLAUDE.md` của game đó. Trang nào không đặt được máy ở chỗ cần thì thêm tham số `cam` cho nó, đừng chụp ở cảnh giả: đèn khác là màu khác.

**Dựng thật**: chạy lại lệnh dựng, bỏ `OUT_DIR`. Dựng hai lần, `cmp` phải trùng. Model dùng ở sảnh thì thêm tên vào `PICK` trong `tools/build-hub.mjs` rồi `pnpm --filter @hub/assets hub`. Thay món cũ thì tìm mọi chỗ dùng nó trước (cảnh khác, phim, bản chép) và xem món mới từ phía người chơi đi tới ở từng chỗ.

## Biến thể và cảnh lớn
- Biến thể: chỉ làm từ bản đã duyệt, đưa số khác nhau thành tham số của một hàm dựng và trả nhiều prop từ cùng `build()`. Đổi bề rộng thì các bộ phận gắn vào phải dời theo. Soi khe hở từng bản. Việc này giao được cho worker rẻ hơn.
- Cả một đảo hay căn phòng: lên kế hoạch trước (danh sách món, món nào có sẵn, sơ đồ nhìn từ trên theo mét, ngân sách tam giác), chờ duyệt, dựng từng món riêng rồi mới xếp bằng code của game.
