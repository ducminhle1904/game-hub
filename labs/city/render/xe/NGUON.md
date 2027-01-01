# Nguồn và giấy phép xe

Giấy phép đọc ở hai chỗ: trường `asset.extras` trong từng file và trang gốc (API của Sketchfab, đối chiếu ngày 31/12/2026). Hai chỗ khớp nhau. CC BY 4.0 cho phép phát lại và sửa, kể cả thương mại, miễn ghi tên, dẫn giấy phép và nói đã sửa.

## Đang dùng (phải ghi tên trong game)
| Xe | Tác phẩm gốc | Tác giả | Giấy phép | Trang gốc |
|---|---|---|---|---|
| Xe con, taxi, cảnh sát | Generic passenger car pack | Comrade1280 | CC BY 4.0 | https://sketchfab.com/3d-models/generic-passenger-car-pack-20f9af9b8a404d5cb022ac6fe87f21f5 |
| Bán tải | cùng gói trên, thân `Pickup Body` | Comrade1280 | CC BY 4.0 | như trên |
| Cứu hoả, xe kéo cứu hộ, buýt thành phố | Generic civil service vehicles pack | Comrade1280 | CC BY 4.0 | https://sketchfab.com/3d-models/generic-civil-service-vehicles-pack-8ff2a13f30914932a70c7950cfa58465 |
| Cứu thương | 2007 Baird C-Series Ambulance | Andrew Duong (aduong278) | CC BY 4.0 | https://sketchfab.com/3d-models/2007-baird-c-series-ambulance-fcc1aed5629849e6bc6d01bd1ca3c7e6 |
| Buýt trường học | School Bus | Macaroni (Macaroniii) | CC BY 4.0 | https://sketchfab.com/3d-models/school-bus-a959ee8ce17d434f9fdbc93cad199a21 |
| Ngựa | Low Poly Horse | Ravenlilli | CC BY 4.0 | https://sketchfab.com/3d-models/low-poly-horse-482710cb9b0b4020a852ee709abd6cb9 |
| Xe thồ mui vải, xe tương lai, bánh xe, hai bậc xa, ảnh dán | tự dựng bằng `games/city/tools/bake-xe.mjs`, `xe-anh.mjs` | | | |

Đã sửa: bỏ ảnh gốc, tô lại màu đỉnh, rút lưới, thay bánh, xoá dấu ở ga lăng, bỏ chữ thập đỏ (dấu được bảo hộ), thêm chữ tiếng Việt, và bảng ký tự để mỗi xe một biển số.

File lấy từ bản sao Objaverse trên Hugging Face (`allenai/objaverse`) vì Sketchfab đòi đăng nhập mới cho tải. Muốn chắc thì đăng nhập Sketchfab tải lại từ năm trang trên rồi so.

## Đã xem mà không dùng
| Nguồn | Giấy phép | Vì sao |
|---|---|---|
| Quaternius (cả trên poly.pizza) | CC0 | dáng đồ chơi, đúng thứ người dùng vừa chê |
| OpenGameArt: Rgsdev, eracoon, 3D Bus của ajanhallinta | CC0, ghi trong gói | dáng khối hộp hoặc đồ chơi |
| OpenGameArt: Quevedo, Low Poly Cars, Public Transport | chưa đọc trang giấy phép, vì loại từ dáng xe | dáng đồ chơi |
| Khronos CarConcept | CC BY 4.0 | xe ý tưởng, file 11,8 MB, lạc phố |
| Sketchfab: PolyLabs City Bus, own.guest Generic Town Bus và Coach bus | CC BY 4.0 | buýt kiểu châu Âu, đề đã đổi sang Mỹ |
| Sketchfab: RCC Design, GRIP420 (cứu thương) | CC BY 4.0 | kiểu châu Âu |
| Sketchfab: Dev Anand Futuristic Car | CC BY 4.0 | không hợp làm xe đi phố |
| Sketchfab: scailman Generic Lowpoly Sedan, Daniel Zhabotinsky '90 Light Commercial Truck, chi3dmodel Low Poly Horse | CC BY 4.0 | có món khác hợp hơn |
| Sketchfab: 5 xe bò, xe thồ trung cổ, 2 xe ngựa khách | CC BY 4.0 | không cái nào là xe mui vải thuộc địa |

## Người (của nhóm `art`)
Microsoft Rocketbox, giấy phép MIT (https://github.com/microsoft/Microsoft-Rocketbox/blob/master/LICENSE.md). **Bản phát hành phải kèm nguyên văn `GIAY-PHEP-ROCKETBOX.txt`**; file đã nằm ở `games/city/assets/nguoi/GIAY-PHEP-ROCKETBOX.txt`. Nguồn chi tiết: `/private/tmp/city/art/nguoi/NGUON.md`.

## Con bò trên bãi cỏ chung thời thuộc địa
"Cow" của Quaternius, giấy phép CC0 (https://poly.pizza/m/26zM1outCr). Đã giảm còn ba bậc và đổi sang màu đỉnh bằng `games/city/tools/bake-bo.mjs`; file ở `games/city/assets/cang/bo.{json,bin}`.
