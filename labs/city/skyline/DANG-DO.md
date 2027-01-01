# skyline, dừng 01/01/2027 11:50 theo yêu cầu người dùng
Đọc `nha/SO-TAY.md`, rồi `NHA.md`, `DO-NHA.md`. WT = worktree `city-render-spike`.

## Xong, đã kiểm trên mã cuối
- Bản đồ cảng `art/citygen-my`: `check-all.sh 2` đạt 58/58 phần.
- Nhà năm thời, 15 công trình: `WT/games/city-nha`.
- Đồ trong nhà vòng 2: `do-nha2/tron-bo.sh` mã 0 (240 ảnh Chrome, trần tam giác, lối đi 2.320 tầng), WebKit 48 ảnh, `tsc` sạch.
- Thử giao lên mã của `render` lúc 11:45: `do-nha2/thu-chay.sh` mã 0.

## Chưa kiểm, chưa chắc
- ms vẽ khi mở mái; iPhone thật.
- Chấm mù 5 / 5,5 / 5 trên 10, **chưa đạt 6,5**. Bốn chỗ sửa sau đó chưa ai chấm.
- ms ở `NHA.md`: đo lúc máy bận rồi quy đổi, chưa chắc.

## Dở (mọi trang đều chạy)
- **Vòng 2 chưa giao**: `render` chưa nhận thư, game đang dùng đồ vòng 1.
- Cổng 5432 đã tắt; mở lại: `nha/chung/mo-lai.sh`. Cổng 5431 là vite chạy từ WT.
- Công cụ `city-nha/tools/{mo-do.mjs,quet-*.ts,soi-ngoi.ts,do-ms.sh}` và script ở đây ghi cứng `/private/tmp/city/...`: dời thư mục thì phải sửa.

## Kế tiếp
1. Chạy `do-nha2/thu-chay.sh`, rồi gửi `do-nha2/gui-render.md`: chép đúng năm file, kho đồ, bản vá. Chép cả `build/` là mất biển tên `render` vừa thêm.
2. Đo ms khi tải máy dưới 4, thử iPhone.
3. Sửa hàng siêu thị, hộc bàn, giường tương lai; xin quyết có đổi cách xếp bàn, giường trong bản đồ không (`sim` đang khoá).

## Để commit
| Giữ | Là gì |
|---|---|
| `WT/games/city-nha/` | **bản mới nhất** của nhà và đồ; gồm ba file ở `assets/` game cần |
| `WT/games/city-skyline/` | mẫu cũ dạng tĩnh, người dùng đang xem |
| `mau-goc/` trừ `node_modules` | mã gốc của mẫu đó |
| `art/citygen-my/` | **gốc của bản đồ**; `city-nha/client/src/map` và `cang/` của `render` là bản chép, đang trùng. `DANG-DO.md` trong đó đã cũ, bỏ qua |
| `*.md`, `*.txt` ở đây | tài liệu, số đo |
| `nha/`, `do-nha/`, `do-nha2/`: chỉ `*.md`, `*.sh`, `*.mjs`, `*.ts`, `canh.txt`, `va/`, `anh/` | công cụ, ảnh nộp; `nha/chung` chỉ lấy script, cấu hình |
| `anh/*.jpg` | ảnh nộp của mẫu |

| Không đưa lên | Lý do |
|---|---|
| `nguon/` (1,1 GB) | mười repo tải từ GitHub để tham khảo, MIT, riêng kit-cidade-lowpoly CC0; địa chỉ ở `research.md`, `git -C <repo> remote -v` |
| `nha/chung/wt-anh`, `.vite`, `*.log`, `pid*` | bản chép mã `render`; `dong-bang.sh` |
| `shots/`, `nha/{soi,s1,cu}`, `city-nha/shots` | ảnh thử, bản cầu cũ |
| `do-nha*/{truoc,sau,mu*,va2,va3,va4,xem,sat,thu}`, ảnh lẻ | ảnh thử; `tron-bo.sh` chụp lại `sau`, riêng `truoc` không dựng lại được |
| `anh/*.png` | 25 MB, đã ghép trong jpg |
| `node_modules`, `.DS_Store` | |

Giấy phép: model tự dựng bằng Blender, `xe.glb` trích từ kho xe của `render` (`tools/bake-xe.mjs`). Không dùng model của `nguon/`; theo ghi chép chỉ lấy ý, chưa rà từng dòng mã. Dựng lại kho: `node tools/bake-do.mjs`, `bake-bieu-tuong.mjs`.
