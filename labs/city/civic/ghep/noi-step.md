# Nối `Step` vào lõi: `civic` cần gì, `sim` viết gì

Nền: `sim/giao-cang-2b-cuoi` (a1bdcfb9a694). `civic` không viết gì thêm ở phần này trong `core/`.

## Hai hàm, một bản đồ sống
```ts
// core/reshape.ts, của sim
/** Dọn một toà trước khi đụng vào: khoá cửa, hộ đang ở thành hộ không nhà (`homeless`, nguyên nhân `ev`), chỗ làm đóng, ai đang ở trong thì tự đi ra, ai đang tới thì đổi hướng. Gọi lại nhiều lần cũng không sao */
export const vacate = (w: World, b: number, ev: number): void;
/** Toà này đã sạch người, sạch xe cứu hộ, không ai đang đi tới */
export const isClear = (w: World, b: number): boolean;
/** Áp một việc của `art`. Toà nào sắp mất mà chưa sạch thì ném lỗi, không tự sửa */
export const reshape = (w: World, step: Step, ev: number): Change;
export interface Change { b: number /* toà vừa dựng, -1 */; added: number[] /* số nơi mới */; gone: number[] /* số nơi vừa mất */ }
```
**Vì sao tách `vacate`**: `merge`, `civic`, `renew`, `mark` xoá nhà cũ ngay trong một bước. Dọn trước thì `reshape` không bao giờ phải lo người đang đứng trong nhà, và người xem thấy họ dọn đi trước khi máy tới. `civic` gọi `vacate`, giữ công trường ở trạng thái chờ, mỗi ngày hỏi `isClear`, sạch mới gọi `reshape`.

`w.map.art`: bản đồ sống của `art`, `civic` chỉ đọc (`options`, `wider`, `buildings[b].work`, `lots`). Không lưu. `w.steps: Step[]` thì lưu; `unpack` phát lại từ hạt giống.

## Từng việc phải ra thế nào
| Việc | Nơi chốn (`Place`) |
|---|---|
| `build`, `civic`, `merge`, `renew`, `mark` | Có nơi mới ngay lúc khởi công, `closed: true`, chưa vào `byTag`. Mỗi căn một nơi, như `plan.ts` đang làm |
| `stage` cuối | `civic` tự biết vì `art.buildings[b].work` thành `null`. Căn hộ: mở, vào `byTag.home`. Mặt bằng làm ăn: vẫn `closed`, vào `byTag.empty`; `civic` gọi `foundOrg` |
| `raise` | Căn cũ giữ số hiệu và **người vẫn ở**. Căn mới `closed` tới khi xong |
| `convert` | Mặt bằng làm ăn giữ số hiệu (chỗ làm, người quen, thói quen trỏ vào đó), chỉ đổi ghế, `cap`, `deep`. Căn hộ cũ thì mất |
| `raze` | Dọn trước. `stage` cuối thì mất hẳn |
| `open` | Đường mở, công viên và nghĩa trang thành nơi chốn. Lô mới đọc từ `art.lots` |
| `bridge`, `calm`, `bus`, `pier`, `signal` | Nối lại lưới (`wire`). Trạm, tuyến buýt mới chạy từ hôm sau |
| `widen` | Làn dời và dài ra chút ít: chuyến đang chạy phải giữ đúng chỗ trên màn hình |
| `phase` | Không đụng nơi nào |

Số hiệu nơi chốn không dùng lại. Nơi đã mất: `closed`, `b: -1`, không nằm trong `byTag` và `onEdge`; `occ`, `hhs` rỗng. `w.seat` nối dài theo `art.spots`.

`reshape` chỉ được gọi trong `cityDay` (4 giờ sáng), nên thứ tự luôn xác định.

## `civic` thêm vào lõi, để hai bên khỏi đụng file
- Tôi sửa: `types`, `world`, `gen`, `life`, `money`, `social`, `health`, `home`, `rescue`, `crime`, `fire`, `crash`, `kinds`, `tell`.
- Bạn sửa: `plan`, `city`, `save`, `seat`, `inside`, `line`, `park`, và file mới. Phải đụng file của tôi thì cho tôi danh sách dòng, tôi ghép bằng `git merge-file` với gốc a1bdcfb9a694.
- `Place` có thêm `own` (chủ), `rent`, `born` (năm dựng), `phase`, `idle` (bỏ trống từ lúc nào), `site` (công trường). Nơi mới bạn cứ để `own: -2, rent: 0, born: w.t, phase: art.phase, idle: w.t, site: -1`; `civic` điền lại ngay sau `reshape`.
- `CityMap` có thêm `flow`, `ft`, `cnt`: mảng theo số hiệu đường của `art`, đếm xe để biết chỗ nào kẹt.
- **`eraOf(w)` thôi là hằng số**: phát minh và luật đổi nó giữa ván. Chỗ nào giữ `Era` trong biến quá một ngày là sai. `timetable` phải tính lại khi có buýt.

## Mã dùng lại được (`civic/ghep/proto/civ/land.ts`)
- `convert`: đổi kiểu chỗ làm mà giữ thợ hợp nghề, thợ không hợp thì mất việc có nguyên nhân.
- `clear`, `vanish`: thứ tự gỡ một nơi khỏi `byTag`, `onEdge`, hộ, chủ.
- `check/m9-step.ts`: dựng lại thành phố từ gói tin rồi so với thành phố thật, ở hai thời. Nên dùng cho bản mới.

## Giao sớm
Bản 1 chỉ cần `build` trên lô trống, `stage`, `w.steps` và lưu, nạp. Có bản này là tôi mở phần xây dựng được.
