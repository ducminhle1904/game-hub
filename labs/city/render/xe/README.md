# Xe mức C, mặt đường Mỹ, đêm

Xe C là mặc định. Mười một xe; bốn xe mới: cứu hoả, xe kéo, buýt thành phố, bán tải. Mỗi xe một biển số. Thời thuộc địa chỉ có xe ngựa.

## Mở ngay
- Ngày: http://localhost:5421/games/city/dev-city.html?z=1&x=-24&z0=14&h=15
- Đêm: http://localhost:5421/games/city/dev-city.html?z=1&x=-24&z0=14&h=21
- Thuộc địa: http://localhost:5421/games/city/dev-city.html?map=history&phase=0&n=600&m=60&z=1
- Thêm `&q=low`: máy yếu. `&looks=cu`: người và xe cũ, đường vẫn mới.

## Ảnh
- `mat-duong-truoc-sau.png`: trái trước, phải sau; ngày, đêm `high`, đêm `low`
- `bon-xe-moi-canh-nguoi-1m7.png`, `xe-canh-nguoi-1m7.png` (đủ mười một xe)
- `dong-800-nguoi.jpg`; ảnh rời ở `duong/`

## Số đo
2.500 người, 400 xe, 1920 x 1080, chỗ nặng nhất trong bốn mức zoom, ngày và đêm. Chưa đo ms vì máy bận.

| | Lệnh vẽ | Nghìn tam giác | Trần |
|---|---|---|---|
| `high` | 18 | 321 | 60 · 800 |
| `medium` | 18 | 289 | 60 · 450 |
| `low` | 14 | 218 | 60 · 250 |

- **800 người trong khung** (1280 x 720): 704 / 421 / 234 nghìn. Đám đông hiện ra đột ngột thì một khung vọt tới 958 / 749 / 496; `medium` còn lố 2% thêm vài khung.
- **Tải về**: xe 1,5 MB, người 2,1 MB (gzip).
- **Lỗi**: không có, ở Chrome và sáu cảnh WebKit.
- **Người, xe xuyên nhau** trong 60 giây: hiện đại 166 còn 12, lịch sử 1.100 còn 197.

## Bản đồ
`yeu-cau-ban-do.md`: nên thêm **dải đậu xe 2,2 m hai bên phố chính** thay vì nới bo vỉa. Buýt thành phố và xe cứu hoả khi đó lọt với bo 2,6 m đang có, lại có chỗ đậu; đổi lại diện tích đường tăng 8,6%.

## Chỗ xấu
- Bản đồ chưa có đường hai làn một chiều, nên chưa kẻ vạch trắng giữa làn.
- Hiện tại buýt và cứu hoả vẫn leo vỉa khi rẽ phải.
- Cảnh sát và taxi vẫn chung vỏ xe con.
- Vụ va chạm mẫu chưa dùng xe cứu hoả và xe kéo.
- Người lớn mới có hai mẫu C. Hai người mới của `art` cắm thử chạy được; chờ đủ bộ mới bật.

Giấy phép: `NGUON.md`. Năm gói CC BY 4.0, phải ghi tên tác giả trong game.
