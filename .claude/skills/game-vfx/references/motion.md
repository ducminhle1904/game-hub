# Chuyển động của chủ thể

Mục lục: Bốn đoạn · Mỗi trạng thái một dáng · Công cụ · Trượt chân · Khi nhìn sai

## Bốn đoạn
Mỗi hành động có **gồng → đánh → đà → về**. Thiếu gồng thì không ai kịp đọc, thiếu đà thì không có sức nặng.

| | Nhẹ, nhanh | Nặng |
|---|---|---|
| Gồng: lùi ngược hướng sắp đi | 30 đến 80 ms | người chơi 130 đến 200 ms, quái ít nhất 500 ms |
| Đánh: nhanh nhất, ít khung nhất | 30 đến 80 ms | 50 đến 100 ms |
| Khựng lúc trúng | 40 ms | 80 ms |
| Đà và về: vượt qua đích rồi mới lắng | 100 đến 200 ms | 300 đến 500 ms |

- Đòn của người chơi: phím bấm phải thấy ngay khung đầu, nên gồng ngắn hoặc gồng trong lúc đã di chuyển. Đòn của quái thì ngược lại, gồng dài là để công bằng (`windup` ở `dungeon/shared/config.ts`).
- Đo: đòn bổ của hiệp sĩ ở Hầm Ngục từng có tay nhanh nhất lúc 233 ms mà vệt chém đạt đỉnh lúc 150 ms. Đó là thứ đường cong của `--track` cho thấy mà mắt chỉ thấy "sai sai". Cho clip bắt đầu muộn hơn thì cả hai cùng 150 ms.
- Giữ dáng cuối của đòn 2 đến 4 khung. Mắt nhớ dáng đứng yên, không nhớ khung đang bay.

## Mỗi trạng thái một dáng
Tắt hết hiệu ứng, nhìn bóng đen của nhân vật ở đúng cỡ trong game: phải phân biệt được đứng, chạy, gồng, đánh, trúng đòn, choáng, chết.

- **Đứng yên**: thở 0,2 đến 0,4 nhịp một giây, biên độ 1 đến 3%, mỗi con lệch pha (`id * 0.37` như `foes.ts`). Cả bầy thở cùng nhịp nhìn như máy.
- **Đi, chạy**: nghiêng theo gia tốc chứ không theo tốc độ, 5 đến 12 độ. Quay thân trễ hơn đầu một chút.
- **Trúng đòn**: khung đầu lệch hẳn ra xa hướng đòn rồi mới về. Chuyển mềm vào dáng trúng đòn là mất lực.
- **Chết**: chớp, dáng cuối, rồi biến đi có lý do (vỡ, tan, nổ). Mẫu: Gai Lăn ở Đường Về phồng 0,3 giây rồi vỡ.
- **Đồ vật**: rơi có nảy tắt dần, nặng thì nảy ít. Đồ nhặt được nhấp nhô 1 giây một nhịp, dưới 10 cm.

## Công cụ
**Bám theo đích** không cần đà: `x += (to - x) * damp(rate, dt)` với `damp` ở `@hub/core/math.ts`. Số đang dùng: 14 vận tốc, 16 đến 20 quay người, 4 đến 12 camera.

**Có đà, có vọt**: lò xo. Dùng nghiệm đúng, vì bản cộng dồn đơn giản đổi hình theo nhịp khung và nổ tung khi khung dài. Repo chưa có, chép hàm này vào chỗ cần; hai game cùng dùng thì đưa vào `core/math.ts` kèm test.
```ts
/** Lò xo tới đích. hz: nhịp, z: độ tắt (1 không vọt, 0,5 vọt 16%, 0,35 vọt 31%). Nghiệm đúng nên không phụ thuộc nhịp khung. */
export function spring(s: { x: number; v: number }, to: number, hz: number, z: number, dt: number): number {
  const w = hz * Math.PI * 2, x = s.x - to;
  if (z >= 1) { const b = s.v + w * x, e = Math.exp(-w * dt); s.x = to + (x + b * dt) * e; s.v = (s.v - w * b * dt) * e; return s.x; }
  const d = w * Math.sqrt(1 - z * z), b = (s.v + z * w * x) / d, c = Math.cos(d * dt), n = Math.sin(d * dt), e = Math.exp(-z * w * dt);
  s.x = to + (x * c + b * n) * e; s.v = (s.v * c - (z * w * b + d * x) * n) * e;
  return s.x;
}
```
| Dùng cho | hz | z | Yên sau |
|---|---|---|---|
| Nghiêng người, camera | 3 | 1 | 0,30 giây |
| Bẹp nảy khi đáp đất, nhặt đồ | 4 | 0,5 | 0,32 giây |
| Râu, tai, quai lắc | 4 | 0,35 | 0,43 giây |
| Giật súng | 6 | 0,6 | 0,15 giây |

Muốn cú hích thì cộng vào `v`, đích giữ nguyên.

- **Bẹp và dãn** giữ thể tích: cao nhân `s` thì ngang nhân `1/√s`. Dãn 1,1 đến 1,25 lúc bay nhanh, bẹp 0,75 đến 0,9 lúc chạm. Kim loại và đá thì đừng.
- **Khựng hình**: dừng hoạt hình của hai bên, không dừng mô phỏng (`hitstop()` ở `dungeon/.../actors.ts`).
- **Chuyển clip**: 0,08 đến 0,2 giây; vào đòn đánh hay trúng đòn thì 0 đến 0,05. Nửa trên và nửa dưới chạy riêng (`Layer` ở Hầm Ngục, Prop Hunt) để vừa chạy vừa đánh.
- **Chuyển động phụ** (áo, tai, râu, đuôi) bám theo bộ phận chính bằng lò xo, trễ 50 đến 120 ms.
- Mọi thứ ở đây là hình, chạy ở client. Đổi vị trí thật, đẩy lùi, lướt là luật của server.

## Trượt chân
Lúc chân chạm đất, nó phải đứng yên so với mặt đất. Nhịp clip = tốc độ thật / tốc độ gốc của clip (`strideSpeed` và `locomote` ở `dungeon/.../rigs.ts`, `actors.ts`). Cách đo ở [testing.md](testing.md), mục Trượt chân.

Đo ở Hầm Ngục: bốn class từng trôi lùi 38 đến 46% tốc độ chạy vì tính sai sải chân, sửa `strideSpeed` xong còn 0 đến 3%. Dưới 15% thì góc nhìn từ trên khó thấy.

## Khi nhìn sai
| Thấy | Thường do | Xem |
|---|---|---|
| Cứng như tượng | Không thở, mọi bộ phận dừng cùng lúc | Thở, chuyển động phụ trễ |
| Vung không có lực | Không gồng, tốc độ đều | Đường cong `--track` phải có một đỉnh nhọn |
| Trôi như trên băng | Trượt chân, `damp` quá thấp | Mục Trượt chân |
| Giật một khung | Hết clip nhảy về đầu, góc qua ±π, vị trí hoà giải với server | `LƯU Ý ... nhảy một khung`, dùng `wrap()` |
| Khác nhau giữa hai máy | `x += (to - x) * 0.1` | `--rates 30,144` |
| Rung lắc không dứt | Lò xo z quá thấp, đích rung theo mạng | z từ 0,5, làm mượt đích trước |
