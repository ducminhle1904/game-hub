# art: bàn giao (dừng 1/1/2027, khoảng 11:50)

Việc: ba bộ người mức C ở `/private/tmp/city/art/nguoi/`. Không còn tiến trình nền. Mã đã soát cú pháp, không hỏng.

## Xong, đã kiểm
Lệnh: `zsh tools/kiem-c.sh $PWD/<thư mục>` và `node tools/taymat.mjs $PWD/<thư mục>`.

| Bộ | Người | Động tác | Mặt lưới | Dạng file | Màu tay | Báo `render` |
|---|---|---|---|---|---|---|
| `muc-c` hiện đại | 29 | 29/29 | 29/29 | 376/376 | 81/81 | rồi |
| `muc-c-xua` thuộc địa | 15 | 15/15 | 15/15 | 250/250 | 42/42 | **chưa** |
| `muc-c-mai` tương lai | 10 | 10/10 | **7/10** | 221/221 | 21/21 | **chưa** |

Ảnh bộ thuộc địa: `anh/xua-*.png`, đúng bản đang có.

## Dở
- `muc-c-mai` mở được, mặt lưới hở quá ngưỡng: `mnam1` (bậc 1), `mnam2` (bậc 0), `mnam3` (bậc 0 và 1, nặng nhất 3,5% lúc ngồi). Chưa soi ảnh sau lần sửa cuối.
- `mac.py`, `nguoi_c.py` đổi sau khi nướng `muc-c`, nên **chưa chắc** mã hiện tại dựng lại ra đúng `muc-c`.
- `README.md` còn tả bản 25 người.

## Chưa kiểm
- Bộ thuộc địa và tương lai trong engine thật; ms.
- So trùng byte hai bộ đó, và `nam1`, `trai2`, `gai3`.

## Kế tiếp
1. Sửa ba người trên trong `tools/do_mai.py`, không nới ngưỡng. Dựng: `zsh tools/lam-thoi.sh mai`. Ảnh: `zsh tools/anh-thoi.sh mai`.
2. Chạy `zsh tools/lam-c.sh`, kiểm lại, dựng cả ba bộ hai lần để so byte.
3. Viết lại `README.md`, báo `render` chép hai bộ mới.

## Để commit
Đường dẫn tính từ `art/`.

**Giữ**
| Đường dẫn | Ghi chú |
|---|---|
| `nguoi/muc-c`, `muc-c-xua`, `muc-c-mai` | bản mới nhất, 14 MB |
| `nguoi/tools`, `nguoi/*.md` | mã, tài liệu |
| `nguoi/GIAY-PHEP-ROCKETBOX.txt` | **bắt buộc** đi kèm model |
| `nguoi/anh` | 59 MB; cần nhất `c-*`, `xua-*` |
| `nguoi/raw/vai` | 8 MB vải Poly Haven; chưa có lệnh tải lại |
| `nguoi/raw/rocketbox/danh-sach.txt` | `tai-c.sh` cần |
| `citygen`, `engine`, `tools`, `*.md`, `*.json` | vòng 1, 2. `citygen/maps-r1/modern-1.json`: `render` còn đọc |
| `shots/duyet.jpg`, `shots/r2`, `shots/r3` | ảnh tài liệu nhắc tới |

`citygen-my` do `skyline` làm tiếp: hỏi họ.

**Không đưa lên**
| Đường dẫn | Lý do |
|---|---|
| `venv`, `node_modules` | môi trường |
| `cache`, `nguoi/tmp` | đệm, log, ảnh thử |
| `nguoi/raw/rocketbox` (2 GB) | gốc, MIT, github.com/microsoft/Microsoft-Rocketbox. Người: `tools/tai-c.sh <tên trong bo.py>`. 75 file động tác `anim/`: **chưa có lệnh tải**, đường dẫn có trong `danh-sach.txt`; mất thì không dựng lại động tác được |
| `nguoi/raw/` còn lại | không dùng; `tu-lieu` là trang bảo tàng, có bản quyền |
| `raw` | Kenney, Quaternius CC0, nguồn ở `inventory.md`; `ref` là ảnh game khác, có bản quyền |
| `nguoi/muc-a`, `muc-b`, `maps-r1` còn lại, `citygen-1000`, `shots/v0` tới `v2` | bản cũ |
| `__pycache__` | tự sinh |

Công cụ ghi cứng `/private/tmp/city/art` và đường dẫn GameHub-2: chuyển chỗ thì phải sửa.
