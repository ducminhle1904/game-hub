# Đo và chấm

Mục lục: Bật hiệu ứng ở từng game · Đọc số · Trượt chân · Trước và sau · Giới hạn · Chấm mù · Kiểm chính công cụ

## Bật hiệu ứng ở từng game
| Game | Trang | `--do` |
|---|---|---|
| dungeon | `/dungeon/dev-actors.html?scene=heroes\|foes\|king\|crowd` | `dev.emit(<GameEvent>)`, kiểu ở `shared/types.ts`; `dev.actors`, `dev.fx`, `dev.scene` |
| dungeon, trong cảnh thật | `/dungeon/dev-stage.html?n=1` | `dev.emit(...)` |
| homebound | `/homebound/dev-actors.html?s=<cảnh>&t=<giây>&bar=0` | Kịch bản chạy theo giờ thì bỏ `--do`. Muốn tự bật thì theo mục Đường Về bên dưới |
| homebound, phim | `/homebound/dev-ship.html?cine=crash&bar=0` | Bỏ `--do` |
| fishing | `/fishing/dev-world.html?v=dock`, `dev-rig.html?s=fight`, `dev-crew.html?s=giant` | `party(true)`, `nextPhase()` |
| prop-hunt | `/prop-hunt/preview.html?map=<map>&x=0&z=0` | `fx.explosion(at, r, màu)`, `juice.fire('boom', { at, r })`. Trang không có nhân vật: hiệu ứng có che người không thì xem trong trận thật |

Ví dụ của dungeon (id 1 đến 4 là người chơi, 101 trở đi là quái):
```js
dev.emit({k:'hit',id:101,dmg:12,by:0,x:-8.4,z:1.5,heavy:true})                                   // scene=foes
dev.emit({k:'hurt',id:1,dmg:20,fx:0,fz:5})                                                        // scene=heroes
dev.emit({k:'skill',id:1,s:'a',n:2,q:0,x:-4.5,z:0,ax:-4.5,az:4})                                  // scene=heroes, chém
dev.emit({k:'react',id:0,kind:'conduct',x:0,z:0,duo:true,by:1})                                   // scene=foes, sét đôi
```
Phản ứng đôi trong trận còn có quái ướt đứng cạnh và sự kiện `hit` đi kèm: dùng `?scene=reacts&r=conduct&at=999` (`at=999` để kịch bản không tự chạy) rồi `emit` cả `react` lẫn `hit` cho id 101 đến 103.

`--do` chạy trong trang nên thử được cả bản sửa trước khi đụng code: ghi đè một hàm rồi mới bật, mã dài thì `--do @/tmp/phim/thu.js`. `private` của TypeScript không chặn gì lúc chạy: `dev.fx.react = function (kind, x, z) { this.mark(7, ...); this.bolt(...); }`. Số của `SH` ở `packages/core/src/render/particles.ts`, `DE` ở `fx-decals.ts`. Ví dụ tách phần rung khỏi phần hình: `[...document.querySelectorAll('canvas')].find((c) => c.pipe).pipe.shaker.push = () => false` (game nào cũng dùng được).

Nhiều cái một lúc: gọi `emit` bốn lần ở bốn chỗ gần nhau trong cùng `--do`.

### Đường Về
Trang thử mở sẵn `__actors.fx`, `__actors.juice`, `__actors.actors`. Cần thứ khác thì vite cho `import()` đúng module trang đang dùng. `--setup` bắt lấy đối tượng và đặt máy quay lại gần, `--do` bật:
```bash
node .claude/skills/game-vfx/scripts/film.mjs 'http://127.0.0.1:5231/homebound/dev-actors.html?s=gai&bar=0' /tmp/phim/gai \
  --setup "(async () => { const B = '/games/homebound/client/src/render/', { Foes } = await import(B + 'foes.ts'), { Fx } = await import(B + 'fx.ts'), u = Foes.prototype.update, f = Fx.prototype.update; Foes.prototype.update = function (...a) { window.foes = this; return u.apply(this, a); }; Fx.prototype.update = function (dt, cam) { window.fx = this; cam.position.set(0, 1.6, 4.5); cam.lookAt(0, 0.5, 0); cam.updateMatrixWorld(); return f.call(this, dt, cam); }; })()" \
  --do "for (const s of foes.slots) if (s.id) foes.hit(s.id)"
```
`dev-actors` của Đường Về chạy một bước 1/60 giây mỗi khung, bất kể đồng hồ, nên `--rates` ở đó luôn báo sai. Kiểm nhịp khung bằng `dev-stage`, `dev-ship`, hoặc bằng test gọi hàm chuyển động với hai `dt`.

## Đọc số
| In ra | Nghĩa |
|---|---|
| hiện, đỉnh, hết | ms. So với lượt không có hiệu ứng, nên vật nền tự nhúc nhích không lẫn vào |
| phủ | phần màn hình có đổi, lúc rộng nhất |
| nháy | số lần nháy nhiều nhất trong một giây |
| tổng độ mạnh ở 30, 144 | lệch quá 25% là hỏng: có thứ tính theo khung |
| `HỎNG` | phải sửa: nháy quá ngưỡng, biên dịch shader, lỗi trang, lệch nhịp khung, không thấy gì |
| `LƯU Ý` | nhìn ảnh rồi quyết: tắt phụt, chưa tắt, giật, chưa trả buffer, sát ngưỡng nháy |

Đường cong dưới tấm phim: cam là độ mạnh, xanh là diện tích, trắng là tốc độ của thứ đang `--track`. Hình tốt: một đỉnh, dốc lên, thoải xuống. Hai đỉnh thì hỏi đỉnh nào là chuyện chính. Đường răng cưa là đang nháy.

`--track` trả số, `[x,y,z]` hoặc nhiều tên một lúc. Lưỡi kiếm của người chơi 1:
```bash
--track "(() => { const v = dev.actors.hand(1, dev.scene.position.clone()); return { tay: [v.x, v.y, v.z] }; })()"
```

## Trượt chân
Cho hiệp sĩ chạy thẳng 4 m/s và ghi vị trí hai bàn chân:
```bash
node .claude/skills/game-vfx/scripts/film.mjs 'http://127.0.0.1:5231/dungeon/dev-actors.html?scene=heroes' /tmp/phim/chan \
  --do "const A = dev.actors, f = A.players.bind(A), t0 = performance.now(); A.players = (p, me) => { p[0].x = -4.5 + (performance.now() - t0) / 1000 * 4; p[0].z = 4; p[0].yaw = Math.PI / 2; window.at = p[0]; f(p, me); }" \
  --track "(() => { const L = []; dev.scene.traverse((b) => { if (/^toes[lr]$/.test(b.name)) { const p = b.getWorldPosition(dev.scene.position.clone()); if (window.at && Math.hypot(p.x - at.x, p.z - at.z) < 1 && p.y > -1) L.push(p); } }); const o = {}; ['trai', 'phai'].forEach((n, i) => { o[n] = L[i] ? L[i].toArray() : [0, 0, 0]; }); return o; })()"
node -e "
const { track } = JSON.parse(require('fs').readFileSync('/tmp/phim/chan.json')), r = [];
for (const p of Object.values(track)) { const lo = Math.min(...p.slice(20).map((q) => q[1])); p.forEach((q, i) => { if (i > 20 && q[1] < lo + .03 && p[i - 1][1] < lo + .03) r.push((q[0] - p[i - 1][0]) * 60); }); }
r.sort((a, b) => a - b); console.log('chân chạm đất đi', r[r.length >> 1].toFixed(2), 'm/s,', r.length, 'khung');"
```
Âm: clip nhanh hơn mặt đất. Dương: clip chậm hơn.

Thú có ghim chân (`plant` ở `rigs.ts` của dungeon: cọp, cáo) thì đo khác, vì chân còn tự bước lại:
- Chân đang tựa = khung này và khung trước đều có `actor.plant.legs[i].step < 0` và bàn chân cao không quá 3 cm so với lúc đứng. Chỉ nhìn độ cao thì đếm nhầm cả chân vừa nhấc hay sắp đặt: cảnh cọp quay người ở Bến Kiệu ra p95 1,1 tới 5,8 m/giây trong khi chân tựa đứng yên.
- Chân tựa mà cao quá 3 cm thì đếm riêng: duỗi hết cỡ nên hổng khỏi đất cũng là lỗi, mà phép đo trên bỏ qua.
- Lấy vị trí sau khi `animate` chạy xong, chia theo từng đoạn (đi, quay tại chỗ, đứng, đổi clip) ở 30, 60, 144 khung/giây. Gộp cả cảnh hay chỉ đo lúc đi thẳng thì không thấy lỗi lúc quay.
- Đạt: lúc đi, chân tựa dời không quá 15% tốc độ thân; lúc thân đứng hay quay tại chỗ, p95 không quá 0,3 m/giây. Cọp bước kịp tới khoảng 1,75 rad/giây khi quay tại chỗ; xoay thẳng một phát là chân bị quét theo.

## Trước và sau
Cảnh phải dựng bằng `--setup`, chỉ cú bật nằm trong `--do`. Dựng cảnh trong `--do` thì lượt đối chứng là một cảnh khác, mọi số và cả mục `HỎNG` shader đều vô nghĩa.

Quay cùng lệnh, cùng `--len`, đổi tên ảnh. Muốn so trên cùng một địa chỉ thì quay bản trước trước khi sửa. Đưa người dùng hai tấm phim và bảng số, nêu rõ số nào xấu đi.

## Giới hạn
- Đếm nháy là ước lượng ở cỡ màn hình 1280x720, không thay công cụ Harding. WCAG không định nghĩa "cùng lúc" rộng bao nhiêu: công cụ báo hỏng theo cửa sổ hai khung, và nhắc khi cửa sổ ba khung vượt. Nháy phủ dưới 25% của một ô 341x256 được bỏ qua.
- Chỉ ghép các thẻ canvas. Số bay, thanh máu, chớp đỏ làm bằng HTML không vào phim.
- Không có tiếng. Tiếng lệch hình phải nghe thật.
- Trang xem trước dựng sẵn nhân vật nên không lộ hiệu ứng bị mất lúc nhân vật vừa xuất hiện. Kiểm trong trận thật: bọc `pipe.flare.burst` rồi chờ nó được gọi, mẫu ở mục "trùm ra mắt" của `games/dungeon/tools/couch.mjs`.
- Công cụ đứng đồng hồ chờ đủ shader trước khi quay và ngay sau `--do`, nên phim không cho thấy vật hiện trễ trong game thật. Trường hợp đó lộ ra ở mục `HỎNG biên dịch shader giữa lúc diễn`.
- `--cost` đo thời gian mỗi khung trên máy này, chỉ dùng để so trước sau lúc máy rảnh. Điện thoại phải đo trên điện thoại.
- Hiệu ứng nào sửa cảnh mãi mãi (vết cháy, xác quái) thì `LƯU Ý chưa tắt` là đúng, bỏ qua.

## Chấm mù
Cho hiệu ứng lớn hoặc khi đã sửa ba vòng. Gọi một agent mới, chỉ đưa ảnh `-1.png` và `-2.png` với tên trung tính (`a`, `b`), không nói bản nào mới, không nói ý định. Hỏi:
1. Chuyện gì vừa xảy ra, ai làm, trúng ai, vùng nguy hiểm tới đâu?
2. Mắt nhìn vào đâu trước ở khung đỉnh?
3. Khung nào không thấy nhân vật hay quái? Bao lâu?
4. Lỗi nặng nhất của mỗi bản là gì? Bản nào đọc rõ hơn?

Câu 1 sai thì hiệu ứng hỏng dù đẹp. Câu 2 trỏ vào lớp phụ thì giảm lớp phụ, đừng tăng lớp chính.

## Kiểm chính công cụ
Sửa `film.mjs` xong thì chạy `node .claude/skills/game-vfx/scripts/check-film.mjs` (khoảng 20 giây, không cần vite): 16 trang mẫu cài sẵn từng lỗi và bản lành, báo thiếu hay báo nhầm đều thoát mã 1.
