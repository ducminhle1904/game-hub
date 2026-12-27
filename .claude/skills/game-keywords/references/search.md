# Tìm tài liệu và viết prompt

## Tìm
Tìm bằng tiếng Anh: `<từ khoá> + <ràng buộc của repo> + <thứ muốn lấy>`. Thiếu ràng buộc thì ra toàn bài Unity và Godot.

| Cần | Câu tìm |
|---|---|
| Số để chỉnh | `coyote time jump buffer milliseconds platformer` |
| Công thức | `camera shake trauma squared GDC juicing your cameras` |
| Game nhiều người | `client side prediction reconciliation` |
| three.js | `three.js InstancedMesh particle pool` |
| Mã nguồn mở | `gh search repos "threejs game" --sort stars`, xem giấy phép trước khi chép |

Đã thử ngày 27/12/2026:
- Số giữa các bài lệch nhau nhiều (coyote 80 đến 200 ms, nhớ phím 100 đến 300 ms): lấy khoảng, đừng lấy một số.
- `input buffering` tìm chung với netcode ra nghĩa khác: gom nhiều input rồi gửi một lượt. Tìm nghĩa "bấm sớm vẫn tính" thì dùng `jump buffer`.
- Ghép quá nhiều khái niệm vào một câu (netcode, timestep, jump buffer) không ra bài nào trả lời đủ. `gh search` cũng vậy: `game feel three.js` ra rỗng, `threejs game` thì có.
- Hai bộ skill mở đáng xem khi feel.md thiếu: `majidmanzarpour/threejs-game-skills` (MIT, `threejs-gameplay-systems/references/game-feel.md`) và `gamedev-skills/awesome-gamedev-agent-skills` (Apache-2.0, `skills/disciplines/game-feel`). Cả hai làm hitstop bằng cách làm chậm mô phỏng: bỏ phần đó.
- Rung và chớp: Xbox Accessibility Guideline 117 (cho tắt hoặc chỉnh mức rung) và 118 (nhạy sáng).

Đọc bài xong ghi lại ba thứ: con số, điều kiện của con số (60 fps? một người chơi?), chỗ nào không hợp repo.

## Prompt cho AI làm gameplay
Câu đầu có đủ thể loại, thắng thua, điều khiển; sau đó mới tới ràng buộc. Thiếu câu đầu thì AI tự chọn luật.

```text
Bản thử chơi được: <thể loại>, góc nhìn <...>, <số người>. Thắng khi <...>, thua khi <...>. Điều khiển: <...>.
Vòng 30 giây: <...>. Chỉ làm vòng này, khối xám, một phòng.
Ràng buộc: TypeScript, three.js, luật thuần ở shared/ (không three.js, không DOM), bước cố định 1/60 giây, ngẫu nhiên qua rng truyền vào.
Xong khi: <điều quan sát được> và <lệnh kiểm tra> chạy qua.
Không làm: menu, âm thanh, lưu tiến độ, model.
```

Ảnh tham khảo hay ảnh bìa: nêu góc máy (`isometric`, `three-quarter view`), chất liệu (`low poly, flat vertex colors, soft bevels`), ánh sáng (`warm key, cool rim light`), bảng màu bằng mã hex, và thứ không muốn có (`no text, no texture noise`). Ảnh chỉ để định hướng: ảnh bìa trong `game.json` là ảnh chụp game thật. `seamless texture`, `spritesheet` không dùng được vì repo tô màu đỉnh.
