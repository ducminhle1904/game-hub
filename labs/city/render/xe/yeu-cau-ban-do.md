# Đường và chỗ đậu: `render` cần gì ở bản đồ

**Đề nghị: thêm dải đậu xe 2,2 m hai bên phố chính, giữ nguyên bo vỉa 2,6 m, buýt chỉ chạy trên phố chính.** Dải đậu đẩy làn xe ra xa vỉa, nên buýt và xe cứu hoả rẽ phải lọt mà không phải nới góc. Một việc giải được cả hai: chỗ đậu và góc cua.

## Bo vỉa nhỏ nhất (mét) khi rẽ phải
Bánh và sườn cách vỉa ít nhất 15 cm; xe được lệch hết phần trống trong làn của mình. "Lấn" là mép xe sang làn ngược bao nhiêu mét. Bản đồ hiện bo 2,6 m.

| Từ -> tới (bề rộng lòng đường) | Cứu thương | Xe kéo | Cứu hoả | Buýt trường học | Buýt thành phố |
|---|---|---|---|---|---|
| nhỏ 6,4 -> nhỏ 6,4 | 7,3 | 6,2 | 7,8 (lấn 0,2) | 16,9 | 14,3 (lấn 0,2) |
| chính 8,4 -> nhỏ 6,4 | 6,2 | 5,2 | 6,7 (lấn 0,2) | 15,9 | 13,2 (lấn 0,2) |
| chính 8,4 -> chính 8,4 | 2,3 | 1,7 | 2,8 (lấn 0,6) | 9,9 | 7,5 (lấn 0,5) |
| **8,4 + đậu -> 8,4 + đậu** | **0** | **0** | **0** (lấn 0,7) | **1,2** | **0** (lấn 0,9) |
| 8,4 + đậu -> 6,4 + đậu | 0 | 0 | 0 (lấn 0,7) | 3,5 | 1,3 (lấn 0,8) |
| 8,4 + đậu -> 6,4 không đậu | 3,9 | 2,7 | 4,3 (lấn 0,3) | 13,5 | 10,9 (lấn 0,2) |

Xe con cần nhiều nhất 1,4 m, bán tải 3,4 m (nhỏ -> nhỏ). Hẻm 5 m: chỉ xe con và bán tải. Đường lịch sử 4,6 m: xe con cần 6,5 m, mọi xe lớn đều không lọt.

## Hai cách, so giá
| | Nới bo vỉa ở phố chính | Dải đậu xe ở phố chính |
|---|---|---|
| Buýt rẽ phải | cần 7,5 tới 9,9 m | lọt với bo 2,6 m |
| Có chỗ đậu | không | có |
| Đất thêm (bản 1.000 người, phố chính 1.011 m) | mất góc lô ở mỗi ngã tư, cửa hàng góc phải lùi | 4.450 m², tăng 8,6% diện tích đường |
| Người sang đường | vạch dài hơn vì góc cong sâu | thêm 4,4 m, khoảng 3,4 giây |
| Giống phố Mỹ | NACTO: bo thường 3 tới 4,6 m, trên 4,6 m là hiếm | phổ biến |

## Số cho `citygen`
- **Dải đậu**: rộng 2,2 m, mỗi ô dài 6,4 m (bán tải dài nhất 5,6 m cộng 0,8 m lùi vào). Dừng cách vạch sang đường 6 m.
- **Phố chính**: 2,2 + 4,2 + 4,2 + 2,2 = 12,8 m từ vỉa tới vỉa.
- **Trạm buýt**: chừa 24 m không ô đậu, đặt sau ngã tư: 10,7 m thân, 9 m vào, 4,3 m ra.
- **Trước bệnh viện, trạm cứu hoả**: chừa 12 m không ô đậu ở cửa.
- **Tuyến buýt**: vòng kín chỉ gồm phố chính; buýt trường học cũng vậy, đón học sinh ở góc phố chính.
- **Cứu hoả, cứu thương vào phố nhỏ**: bo 2,6 m không đủ. Khi hú còi cho lấn sang làn ngược, xe khác dừng nhường; mô phỏng phải giữ luật này. Muốn khỏi lấn thì phố nhỏ có đậu một bên phải.
- Mỗi ô đậu ghi: `id`, tâm, hướng, đoạn đường, bên nào, công trình gần nhất. `render` vẽ vạch và xe đậu từ đó.

Tính lại: `node --import ./games/city/tools/hook.mjs games/city/tools/bo-via.mjs` trong worktree của `render`. Góc bẻ lái lớn nhất tôi tự ước (xe con 38 độ, buýt 45 tới 50), chưa có số của xe thật. Cỡ ô đậu và trạm buýt suy từ cỡ xe, không lấy từ tiêu chuẩn.

Nguồn: [NACTO, Corner Radii](https://nacto.org/publication/urban-street-design-guide/intersection-design-elements/corner-radii/); [Minneapolis, đậu xe và tầm nhìn ở ngã tư](https://sdg.minneapolismn.gov/design-guidance/intersections/parking-and-intersection-visibility).
