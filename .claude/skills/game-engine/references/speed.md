# Chạy nhanh, không đứng trang

Mục lục: Ngân sách · Lớp nào tốn bao nhiêu · Tìm chỗ tốn · Đứng trang, hiện trễ · Đo cho đúng

## Ngân sách
Đo ngày 30/12/2026 bằng `--cost --size 1920x1080` trên Apple M5, ms mỗi khung:

| Cảnh | `high` | `medium` | `low` | Lệnh vẽ | Nghìn tam giác ở `high` |
|---|---|---|---|---|---|
| Sảnh | 2,2 đến 2,3 | không có | 1,0 | 21 đến 22 | 137 |
| Câu Cá | 3,1 đến 4,0 | 2,4 đến 3,0 | 1,4 đến 2,0 | 36 đến 58 | 155 đến 222 |
| Prop Hunt | 3,7 đến 4,7 | 3,1 đến 3,8 | 1,6 đến 1,8 | 43 đến 45 | 111 đến 279 |
| Hầm Ngục (02/01/2027) | 4,2 đến 5,1 | 2,3 đến 3,7 | 2,3 đến 3,1 | 44 đến 64 | 95 đến 233 |
| Đường Về | 3,3 đến 3,5 | 1,8 đến 1,9 | 1,6 đến 1,7 | 29 đến 36 | 238 đến 274 |

Cảnh mới giữ dưới **5 ms ở `high`, 4 ở `medium`, 2,5 ở `low`, 60 lệnh vẽ, 280 nghìn tam giác**; game nào ghi ngân sách riêng trong `CLAUDE.md` của nó thì theo đó. Lệnh vẽ và tam giác tính cả lượt vẽ bóng, không tính khoảng 19 lượt phủ màn hình của hậu kỳ. Đây là máy mạnh, máy người chơi chậm hơn nhiều lần: số chỉ để so cảnh này với cảnh kia, đừng đổi ra FPS. Máy khác thì đo lại vài cảnh có sẵn để lấy mốc.

## Lớp nào tốn bao nhiêu
`--layers`, cùng máy, `high`, các cảnh của bốn game và sảnh. Mỗi số là phần bớt được khi tắt hay hạ riêng lớp đó, nên không cộng lại với nhau được:

| Lớp | ms |
|---|---|
| Mật độ điểm ảnh 1,25 thay vì 1, chỉ có ở màn Retina (`--dpr 2`) | 1,0 đến 1,6 |
| Che khuất, ánh sáng dội, bóng của đèn (`ao: 4`) | 0,2 đến 1,1 |
| Khử răng cưa 4 mẫu thay vì 2 | 0,17 đến 0,34 |
| Vẽ lại bóng đổ mỗi khung | 0,24 đến 0,34; Câu Cá gần 0 vì chỉ vẽ lại 8 lần một giây |
| Phản chiếu (`mirror`), theo diện tích mặt bóng | 0,05 đến 0,56 |
| Quầng, vệt nắng, sương (`air`) | tới 0,16 |
| Bloom | 0,02 đến 0,19 |
| Mờ mép (`tilt`) | 0,07 |
| Gộp khung (`taa`) ở Hầm Ngục, đã tính cả phần bớt nhờ bỏ `msaa` | 0,65 đến 0,95 |
| Nhoè chuyển động (`shutter`) | 0,25 đến 0,28 |
| Bóng thật của hai ngọn đuốc (`ao.maps`), Hầm Ngục nay dùng ba | 0,05 đến 0,17 |
| Đợt 02/01/2027 (bóng chạm, gộp bóng khuất, tháp độ sâu, không khí lọc theo độ sâu, ngọn đuốc thứ ba, hạt của mặt đá) | Hầm Ngục thêm 0,9 đến 1,1, Câu Cá và sảnh thêm chừng 0,5 |

Hạ `ao` từ 4 xuống 3 chỉ bớt 0 đến 0,14 ms: muốn rẻ hẳn thì phải tắt. Phần còn lại, thường quá nửa, là vẽ chính cảnh của game.

## Tìm chỗ tốn
```bash
S=.claude/skills/game-engine/scripts/scenes.mjs
node $S http://127.0.0.1:5231 /tmp/soi --only dungeon/3 --levels high,low --cost --size 1920x1080     # do cảnh hay do điểm ảnh
node $S http://127.0.0.1:5231 /tmp/soi --only dungeon/3 --levels high --layers --parts --size 1600x900 --dpr 2
```
Lệnh thứ hai mất chừng 45 giây cho mỗi cảnh ở mỗi mức, nên chọn đúng cảnh đang chậm. Mặc định `--dpr` là 1, tức màn thường; người dùng máy Mac hay điện thoại thì đo với 2. Chậm ở phòng khác, lúc khác thì dời camera tới đó (bảng ở SKILL.md, mục Công cụ soi).
1. `low` cũng chậm thì do cảnh: nhiều lệnh vẽ, nhiều tam giác, vật liệu nặng. Chỉ `high` chậm thì do số điểm ảnh và các lớp của engine.
2. `--layers` chỉ ra lớp, `--parts` chỉ ra vật (giấu từng vật rồi đo lại). Vật không tên thì in số bản và cỡ: đối chiếu với chỗ dựng `BatchedMesh`, `InstancedMesh` trong `render/` của game để biết là vật nào, file nào. Được sửa code thì đặt `mesh.name`.
3. Sửa một chỗ, đo lại cùng lệnh.

| Thấy | Sửa |
|---|---|
| Một mặt phủ kín màn hình tốn nhất (đất, nước, tường) | Bớt việc trên mỗi điểm ảnh: đưa hoa văn từ shader vào màu đỉnh; lớp chỉ hiện ở một vùng thì đặt trong `if`; lưới thưa dần theo khoảng cách, vì tam giác nhỏ hơn vài điểm ảnh bị tô nhiều lần |
| Trên 60 lệnh vẽ | Gộp đồ đứng yên (`merge` ở `geometry.ts`), đồ lặp dùng `InstancedMesh` hoặc `BatchedMesh` |
| Nhiều tam giác ở xa | Bản ít tam giác cho đồ xa, hoặc sương che rồi bỏ hẳn |
| Bóng đổ tốn | Cảnh tĩnh thì `shadowMap.autoUpdate = false`; vật nhỏ bỏ `castShadow` |
| Nhiều `PointLight` | three tính mọi đèn ở mọi điểm ảnh. Đèn nhỏ thay bằng vật tự sáng, hoặc tính trong shader rồi khai ở `air.extra` |
| `ao` tốn ở `medium` | `ao: 0` ở mức đó, như Hầm Ngục và Đường Về |
| `ao` tốn ở `high` | Tắt là mất cả bóng chân, ánh sáng dội và bóng của đèn, cảnh phẳng hẳn đi: để sau cùng, bớt ở vật tốn nhất trước |
| Mật độ điểm ảnh tốn ở `high` | Có `taa` thì hạ tới `dpr: 0.85` vẫn nét: màn Retina của Hầm Ngục từ 7,9 còn 4,1 ms. Không có thì `dpr: 1` ở mức đó, đặt ảnh trước và sau cạnh nhau rồi mới chốt: chữ và mép vật mềm đi thấy được |
| Chậm dần khi chơi lâu | Rò: so `renderer.info.memory` sau vài lần đổi cảnh, tìm chỗ thiếu `dispose()` |
| Hoa văn tính bằng nhiễu trong shader mà không đổi theo thời gian | Vẽ sẵn ra một ảnh lúc dựng cảnh, như vũng trăng ở `moon.ts` của Hầm Ngục: bớt 0,3 đến 0,6 ms |
| Chỉ chậm lúc đánh nhau | Khói, hạt to sát camera: skill `game-vfx` |

## Đứng trang, hiện trễ
```bash
node .claude/skills/game-engine/scripts/scenes.mjs http://127.0.0.1:5231 /tmp/soi --only fishing/dock --levels high --open
```
Giả lập người mở trang lần đầu, máy chưa có shader nào. In tổng thời gian trang không phản hồi và lần dài nhất. Hiện nay: Hầm Ngục 0, sảnh, Prop Hunt và Đường Về dài nhất 62 đến 162 ms, Câu Cá 272 ms.

| Thấy | Do | Sửa |
|---|---|---|
| Một lần đứng dài lúc mở | Vòng lặp dựng hình, đọc file lớn trong một hơi | Chia ra nhiều khung (`slicer()` ở `homebound/client/src/render/slice.ts`), hoặc dựng sẵn thành GLB |
| Đứng nhiều lần, mỗi lần vài chục ms | Có chỗ vẽ ngoài engine nên shader bị chờ | Tìm `renderer.render`, `renderer.compile`; cảnh phụ dùng `Stream` và `stream.draw(rt)` |
| Vật hiện ra trễ giữa trận | Lúc tải chưa có trong cảnh | `pipe.guest(...)` lúc tải |
| Hình đứng vài giây giữa trận | Số đèn vừa đổi, hoặc `fog`, `environment` vừa bật tắt | Giữ nguyên số đèn, chỉnh `intensity` |

Lỗi "mất hình, màn đen" trên điện thoại: đọc mục mất WebGL context ở `packages/core/CLAUDE.md`, xin người dùng ảnh chụp dòng báo lỗi.

## Đo cho đúng
- Số sau dấu ± là độ nhiễu của lượt đo. Hiệu số nhỏ hơn nó thì coi như không có. Thấy `MÁY ĐANG BẬN` thì đo lại, đừng lấy số đó.
- Máy rảnh, không có build, trò chơi hay agent khác đang dùng GPU. So với bản cũ thì dùng `--old`: hai bản đo xen kẽ nên máy nóng lên cũng không lệch.
- `--cost` tắt độ phân giải động và khoá nhịp khung, nên thấy được cả thay đổi 0,1 ms mà FPS không cho thấy.
- WebKit chỉ dùng để soi lỗi và hình. Điện thoại phải đo trên điện thoại.
