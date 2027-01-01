# Bảng số đo đầy đủ

Đo 31/12/2026, 13:24 tới 13:31, Apple M5, Chrome (Metal), bằng mã cuối của bản thử. Tải máy lúc đo từ 4,4 tới 9,7 vì nhóm khác còn chạy mô phỏng. Dấu \* là `scenes.mjs` tự báo máy bận: chỉ tham khảo. ms là thời gian một khung của cả CPU và GPU theo `scenes.mjs --cost`. Số thô ở `do/`.

## ms, lệnh vẽ, tam giác
### 1920 x 1080, 3.000 người, 400 xe, ban ngày
| Cảnh | `high` ms | `medium` ms | `low` ms | Lệnh vẽ (h/m/l) | Nghìn tam giác (h/m/l) |
|---|---|---|---|---|---|
| Cả thành phố | 2,82 | 1,89 | 1,90 | 16 / 16 / 16 | 242 / 242 / 242 |
| Khu phố | 2,65 | 1,69 | 1,61 | 29 / 32 / 18 | 176 / 134 / 76 |
| Con phố | 2,44 | 1,43 | 1,59 | 23 / 27 / 29 | 77 / 60 / 47 |
| Vỉa hè | 2,67 | 1,35 | 1,48 | 22 / 22 / 24 | 64 / 64 / 62 |

### 1280 x 720, dpr 1, 1000 người, 150 xe, ban ngày
| Cảnh | `high` ms | `medium` ms | `low` ms | Lệnh vẽ (h/m/l) | Nghìn tam giác (h/m/l) |
|---|---|---|---|---|---|
| Cả thành phố | 1,69 | 1,40* | 1,40 | 16 / 16 / 16 | 201 / 201 / 201 |
| Khu phố | 1,55 | 0,95 | 0,93* | 24 / 16 / 16 | 83 / 64 / 61 |
| Con phố | 1,45 | 0,88 | 0,93 | 9 / 9 / 9 | 38 / 30 / 35 |
| Vỉa hè | 1,31 | 0,97 | 0,96 | 14 / 14 / 14 | 33 / 32 / 30 |

### 1280 x 720, dpr 1, 3000 người, 400 xe, ban ngày
| Cảnh | `high` ms | `medium` ms | `low` ms | Lệnh vẽ (h/m/l) | Nghìn tam giác (h/m/l) |
|---|---|---|---|---|---|
| Cả thành phố | 1,74 | 1,45 | 1,30 | 16 / 16 / 16 | 242 / 242 / 242 |
| Khu phố | 1,46 | 1,02 | 0,93 | 24 / 16 / 16 | 92 / 69 / 66 |
| Con phố | 1,34 | 1,02* | 1,01 | 29 / 25 / 21 | 55 / 41 / 43 |
| Vỉa hè | 1,41 | 0,85 | 0,87 | 22 / 26 / 24 | 62 / 57 / 52 |

### 1280 x 720, dpr 2, 1000 người, 150 xe, ban ngày
| Cảnh | `high` ms | `medium` ms | `low` ms | Lệnh vẽ (h/m/l) | Nghìn tam giác (h/m/l) |
|---|---|---|---|---|---|
| Cả thành phố | 2,70 | 1,46 | 1,16 | 16 / 16 / 16 | 201 / 201 / 201 |
| Khu phố | 2,48 | 1,09 | 0,94 | 30 / 16 / 16 | 110 / 64 / 61 |
| Con phố | 2,12 | 1,05 | 0,86 | 9 / 9 / 9 | 45 / 30 / 35 |
| Vỉa hè | 2,04 | 0,90 | 0,80 | 14 / 14 / 14 | 33 / 32 / 30 |

### 1280 x 720, dpr 2, 3000 người, 400 xe, ban ngày
| Cảnh | `high` ms | `medium` ms | `low` ms | Lệnh vẽ (h/m/l) | Nghìn tam giác (h/m/l) |
|---|---|---|---|---|---|
| Cả thành phố | 2,72 | 1,51 | 1,27 | 16 / 16 / 16 | 242 / 242 / 242 |
| Khu phố | 2,65 | 1,20 | 1,03 | 32 / 16 / 16 | 143 / 69 / 66 |
| Con phố | 2,11 | 1,29 | 1,02 | 27 / 25 / 21 | 67 / 41 / 43 |
| Vỉa hè | 2,20 | 1,02 | 0,88 | 22 / 26 / 24 | 64 / 57 / 52 |

### 1280 x 720, dpr 1, 3.000 người, ban đêm (chỉ `high`)
| Cảnh | `high` ms | `medium` ms | `low` ms | Lệnh vẽ (h/m/l) | Nghìn tam giác (h/m/l) |
|---|---|---|---|---|---|
| Cả thành phố | 1,61 |  |  | 17 / - / - | 242 / - / - |
| Khu phố | 1,34 |  |  | 25 / - / - | 93 / - / - |
| Con phố | 1,27 |  |  | 30 / - / - | 55 / - / - |
| Vỉa hè | 1,30 |  |  | 23 / - / - | 62 / - / - |

### Riêng lẻ
| Cảnh | `high` | `medium` | `low` | Lệnh vẽ | Nghìn tam giác |
|---|---|---|---|---|---|
| Mở mái, ban đêm | 1,35 | 0,80 | 0,84 | 31 | 73 |
| Không gộp nhà, cả thành phố | 3,57 | 3,40 | 3,79 | 16 | 378 |
| Không gộp nhà, khu phố | 1,72 | 1,15 | 1,27 | 25 | 100 |

## CPU mỗi khung, ms
| người/xe | zoom | mô phỏng | chọn bậc | người | xe | gửi lệnh vẽ | tổng | người vẽ | xe vẽ |
|---|---|---|---|---|---|---|---|---|---|
| 1000/150 | cả thành phố | 0,009 | 0,003 | 0,036 | 0,016 | 0,117 | 0,18 | 478 | 132 |
| 1000/150 | khu phố | 0,010 | 0,003 | 0,024 | 0,022 | 0,146 | 0,21 | 75 | 10 |
| 1000/150 | con phố | 0,009 | 0,002 | 0,019 | 0,020 | 0,158 | 0,21 | 8 | 1 |
| 1000/150 | vỉa hè | 0,009 | 0,006 | 0,016 | 0,021 | 0,135 | 0,19 | 2 | 1 |
| 3000/400 | cả thành phố | 0,028 | 0,003 | 0,104 | 0,047 | 0,177 | 0,36 | 1431 | 355 |
| 3000/400 | khu phố | 0,026 | 0,005 | 0,070 | 0,046 | 0,152 | 0,30 | 225 | 43 |
| 3000/400 | con phố | 0,026 | 0,004 | 0,067 | 0,056 | 0,180 | 0,33 | 25 | 5 |
| 3000/400 | vỉa hè | 0,025 | 0,006 | 0,068 | 0,053 | 0,179 | 0,33 | 6 | 5 |

Giả CPU chậm 6 lần:

| người/xe | zoom | mô phỏng | chọn bậc | người | xe | gửi lệnh vẽ | tổng | người vẽ | xe vẽ |
|---|---|---|---|---|---|---|---|---|---|
| 1000/150 | cả thành phố | 0,060 | 0,015 | 0,195 | 0,105 | 0,760 | 1,13 | 478 | 132 |
| 1000/150 | khu phố | 0,032 | 0,009 | 0,102 | 0,081 | 0,628 | 0,85 | 75 | 10 |
| 1000/150 | con phố | 0,026 | 0,013 | 0,090 | 0,091 | 0,829 | 1,05 | 8 | 2 |
| 1000/150 | vỉa hè | 0,032 | 0,012 | 0,076 | 0,115 | 0,831 | 1,07 | 1 | 2 |
| 3000/400 | cả thành phố | 0,098 | 0,010 | 0,507 | 0,300 | 0,724 | 1,64 | 1431 | 355 |
| 3000/400 | khu phố | 0,089 | 0,013 | 0,323 | 0,228 | 0,675 | 1,33 | 225 | 43 |
| 3000/400 | con phố | 0,087 | 0,019 | 0,258 | 0,313 | 0,900 | 1,58 | 25 | 5 |
| 3000/400 | vỉa hè | 0,104 | 0,028 | 0,228 | 0,370 | 0,862 | 1,59 | 6 | 5 |

## Zoom 0 -> 1 -> 0
zoom 0 -> 1 -> 0 trong 480 khung, 3.000 người, 400 xe, ms tới lúc GPU vẽ xong (readPixels mỗi khung nên cao hơn số của scenes.mjs)

| mức | giờ | lượt | giữa | 99% | chậm nhất | ở zoom | khung > 8 ms |
|---|---|---|---|---|---|---|---|
| high | ngày | đầu | 2,10 | 5,50 | 19,10 | 0,00 | 1 |
| high | ngày | hai | 2,00 | 3,70 | 4,70 | 0,89 | 0 |
| high | ngày | ba | 2,00 | 3,60 | 3,90 | 0,00 | 0 |
| high | đêm | đầu | 2,00 | 5,70 | 19,20 | 0,00 | 2 |
| high | đêm | hai | 2,00 | 3,40 | 3,80 | 0,05 | 0 |
| high | đêm | ba | 2,00 | 3,50 | 4,30 | 0,04 | 0 |
| medium | ngày | đầu | 1,60 | 3,70 | 13,60 | 0,00 | 1 |
| medium | ngày | hai | 1,50 | 3,00 | 3,50 | 0,11 | 0 |
| medium | ngày | ba | 1,60 | 2,90 | 3,70 | 0,00 | 0 |
| low | ngày | đầu | 1,30 | 3,70 | 11,40 | 0,00 | 1 |
| low | ngày | hai | 1,30 | 2,60 | 3,00 | 0,92 | 0 |
| low | ngày | ba | 1,30 | 2,70 | 3,10 | 0,19 | 0 |

"Lượt đầu" là ngay sau khi mở trang; khung chậm nhất luôn là khung đầu tiên ở z = 0.

Theo nhịp màn hình 60 Hz:

| zoom | khung/giây | khung trễ (> 1,5 nhịp) | dài nhất, ms |
|---|---|---|---|
| cả thành phố | 60 | 0/360 | 16,8 |
| khu phố | 60 | 0/360 | 16,8 |
| con phố | 60 | 0/360 | 16,8 |
| vỉa hè | 60 | 0/360 | 16,8 |
| đang zoom 0 -> 1 -> 0 | 60 | 0/721 | 16,8 ở zoom 0,09 |

## Giá từng lớp của engine (ms, `high`, dpr 2, ban đêm)
- high z0 | 17 lệnh vẽ, 242 nghìn tam giác | giá từng lớp (±0,13): ao 0,47, bloom -0,04, air 0,02, ao còn 3 0,00, msaa còn 2 0,11, mật độ còn 1 0,75, vẽ lại bóng 0,04
- high z0.5 | 24 lệnh vẽ, 75 nghìn tam giác | giá từng lớp (±0,07): ao 0,47, bloom -0,08, air 0,04, ao còn 3 0,03, msaa còn 2 0,09, mật độ còn 1 0,66, vẽ lại bóng 0,02

## Vật tốn nhất (ms, `high`, ban đêm)
- high z0 | 17 lệnh vẽ, 242 nghìn tam giác | vật tốn nhất: nhà ở xa, gộp theo ô 0,42 (100952 tam giác); đất, đường, vỉa hè 0,37 (9370 tam giác); người ở xa 0,18 (2832 tam giác); xe bậc 2 police 0,15 (840 tam giác); xe bậc 0 sedan 0,13 (0 tam giác); xe bậc 0 taxi 0,13 (0 tam giác); xe bậc 2 taxi 0,07 (3280 tam giác); người bậc 2 knight 0,05 (0 tam giác)
- high z0.5 | 22 lệnh vẽ, 73 nghìn tam giác | vật tốn nhất: đất, đường, vỉa hè 0,17 (9370 tam giác); nhà ở xa, gộp theo ô 0,17 (9712 tam giác); nhà và đồ ở gần 0,13 (17510 tam giác); người bậc 1 mage 0,13 (0 tam giác); người bậc 2 barbarian 0,10 (1848 tam giác); xe bậc 2 hatchback 0,07 (0 tam giác); xe bậc 1 hatchback 0,06 (1260 tam giác)
- high z0.9 | 22 lệnh vẽ, 54 nghìn tam giác | vật tốn nhất: đất, đường, vỉa hè 0,40 (9370 tam giác); nhà ở xa, gộp theo ô 0,12 (1296 tam giác); xe bậc 1 sedan 0,12 (0 tam giác); người bậc 0 knight 0,11 (7600 tam giác); nhà và đồ ở gần 0,11 (10627 tam giác); xe bậc 0 police 0,08 (0 tam giác); đèn pha trên đường 0,05 (6 tam giác)

## Đổi bậc chi tiết
đổi bậc mọi vật nằm trong khoảng ±6% quanh ranh

| zoom | % điểm ảnh đổi thấy được (>12/255) | % đổi mạnh (>60) |
|---|---|---|
| 0,00 | 0,00 | 0,00 |
| 0,04 | 0,00 | 0,00 |
| 0,08 | 0,00 | 0,00 |
| 0,13 | 0,00 | 0,00 |
| 0,17 | 0,00 | 0,00 |
| 0,21 | 0,00 | 0,00 |
| 0,25 | 0,00 | 0,00 |
| 0,29 | 1,25 | 0,34 |
| 0,33 | 0,21 | 0,07 |
| 0,38 | 0,83 | 0,25 |
| 0,42 | 0,09 | 0,03 |
| 0,46 | 1,68 | 0,40 |
| 0,50 | 1,26 | 0,36 |
| 0,54 | 0,20 | 0,04 |
| 0,58 | 0,03 | 0,01 |
| 0,63 | 0,02 | 0,00 |
| 0,67 | 0,06 | 0,01 |
| 0,71 | 0,00 | 0,00 |
| 0,75 | 0,00 | 0,00 |
| 0,79 | 0,00 | 0,00 |
| 0,83 | 0,00 | 0,00 |
| 0,88 | 0,00 | 0,00 |
| 0,92 | 0,00 | 0,00 |
| 0,96 | 0,00 | 0,00 |
| 1,00 | 2,69 | 0,16 |
