# Game thành phố tự hành: bản lưu lúc dừng, 01/01/2027

Đây là bàn làm việc của dự án: nghiên cứu, lõi mô phỏng, dữ liệu, công cụ dựng model, ghi chú từng phần. **Chưa phải game hoàn chỉnh, và chưa được duyệt để vào `main`.** Phần chạy trên trình duyệt ở `games/city/`, nhà và đồ trong nhà ở `games/city-nha/`, mẫu đường chân trời ở `games/city-skyline/`. Ba thư mục đó chưa có `index.html` và `game.json` nên sảnh và bản build không thấy chúng.

## Mở xem
```bash
pnpm install
PORT=5421 SERVER_PORT=5422 NO_HMR=1 pnpm exec vite --bypass-lock
```
- Thành phố sống, chọn một trong ba thời: http://127.0.0.1:5421/games/city/dev-live.html
- Bản đồ cảng năm chặng, bốn mùa: http://127.0.0.1:5421/games/city/dev-city.html?map=cang&phase=3&mua=2

## Làm tiếp
1. `bash labs/city/khoi-phuc.sh` chép thư mục này về `/private/tmp/city`. Nhiều công cụ ghi cứng đường dẫn đó; `__REPO__` và `__HOME__` trong file được thay lại theo máy.
2. Đọc `TINH-TRANG.md` (điều người dùng đã chốt, việc kế tiếp), rồi `DANG-DO.md` trong thư mục từng phần.

| Thư mục | Phần |
|---|---|
| `sim/` | lõi mô phỏng, cách chấm |
| `civic/` | chính trị, kinh tế, phát minh, tự chữa vấn đề |
| `world/` | sự kiện, câu kể, bối cảnh, mẫu giao diện |
| `art/` | người, bản đồ (`citygen-my/`), công cụ Blender |
| `skyline/` | nhà, công trình biểu tượng, đồ trong nhà |
| `render/` | báo cáo và script kiểm của phần hình |
| `specs/`, `kiem/` | đề bài đã giao, script kiểm lại |

## Không có ở đây
File gốc tải về (Rocketbox 2 GB, gói xe, repo tham khảo), môi trường Python, bản cũ, log, ảnh thử. Chỗ tải và lệnh dựng lại ghi trong `DANG-DO.md` từng phần. Ảnh tài liệu đã thu nhỏ và đổi sang `.jpg`.

## Giấy phép model
- Người: Microsoft Rocketbox, MIT. `GIAY-PHEP-ROCKETBOX.txt` phải đi kèm.
- Xe, ngựa: CC BY 4.0, phải ghi tên tác giả: `games/city/assets/xe/NGUON.md`.
- `xe.glb` trong `games/city-nha` và xe trong `games/city-skyline` cũng lấy từ kho xe đó, ghi tên như trên.
- Xe cũ Kenney, bò Quaternius: CC0. Biểu tượng Phosphor: MIT.
- Vải ở `art/nguoi/raw/vai`: Poly Haven, chưa ghi trang giấy phép vào `NGUON.md`.
- Nhà, công trình, đồ trong nhà: tự dựng.
