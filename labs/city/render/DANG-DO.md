# render: dừng giữa vòng 9 (01/01/2027, 11:50)

Trang chạy được: `http://127.0.0.1:5421/games/city/dev-live.html` (`?thoi=thuoc-dia|hien-dai|tuong-lai`, `&t=2232000` là 20 giờ). Không có file dở.

## Xong
Script ở `render/kiem/m9`. Chúng trỏ cứng vào `render/wt2` và `/tmp/cityspike`; đặt `BASE=` (riêng `chon.mjs` là `GOC=`) để đổi cổng.
| Việc | Kiểm bằng |
|---|---|
| Ba thời, lõi `giao-cang-2b-cuoi` | `p5421.sh`: 24 lượt mở, Chrome và WebKit, 0 lỗi. Băm khớp `sim` |
| Hình khớp lời | `khop-het.sh`: 180/180. **Chưa chắc**: điều phối thấy hai cảnh sai mà phép này bỏ sót |
| Đúng chỗ trên 4.000 | hiện đại 3.964, tương lai 3.974, 1700 3.218 (cố ý rải 744 lượt nông dân) |
| Màn chọn thời | `chon.mjs`, đạt |
| Dòng thời gian, lướt | `dong2.mjs` rồi `bam-moc.ts`: băm 9/9. `nhay-luot.mjs`: tối đa 1 lần đổi sáng mỗi giây |
| Trẻ em | `tre-em-thoi.ts`, 60 ngày, 1700 và tương lai: 13 trẻ qua đời, 0 lọt |

**Chưa kiểm:** ms, điện thoại thật. Đúng chỗ, khớp lời, trần tam giác đo trước khi mở khoá dòng thời gian. 20 cảnh đêm đo trên lõi cũ.

## Ba việc kế
1. Bốn lỗi ở thư `msg_3684ca09ede7`: người bị sạp, cột đèn che; lời nói ngồi mà hình đứng; cảnh không lời; biển tách cà phê năm 1700.
2. Bốn chỗ ở `msg_2780cb78cf4e` (1700 còn đèn đường và vỉa hè lát ô; nút "Trong nhà"; góc mở không thấy biển; năm thì đã sửa) và `msg_72d87ec72f0e` (người thành khối đen trong bóng râm, đài kèn che).
3. Viết Vòng 9 vào `GHEP.md`. Rồi ghép gói `step` (`sim/doi/GHEP-DOI.md`) và `civic/ghep/goi-tin.md`.

Chi tiết: `SO-TAY-R9.md`.

## Để commit
**Bản mới nhất là `games/city` trong worktree `city-render-spike`.** Đừng chạy git trong `render/wt`, `render/wt2`: file `.git` ở đó trỏ vào chính worktree này.

**Clone mới sẽ chưa chạy:** `games/city` chưa có `package.json`, `node_modules` là liên kết tay. Nối lại, ở `games/city`:
`mkdir -p node_modules/@hub && ln -s ../../prop-hunt/node_modules/three ../../prop-hunt/node_modules/@types node_modules/ && ln -s ../../../../packages/core ../../../../packages/assets node_modules/@hub/`

| Giữ | Ghi chú |
|---|---|
| `games/city` (297 file, 21 MB) | `sim/` chép từ `sim`, `client/src/nha` từ `city-nha`, `assets/nguoi` từ `art` |
| `render/*.md`, `render/kiem` | tài liệu, script, log |
| `render/xe/*.md`; `render/ghep/*.jpg` | báo cáo, ảnh bằng chứng |

| Không đưa lên | Vì sao |
|---|---|
| `render/wt`, `wt2` | bản sao, bỏ được |
| `games/city-xem` | bản xem vòng 2, đã cũ |
| `render/xe/nguon` (233 MB) | file gốc; chỗ tải ở `xe/NGUON.md`; dựng lại: `RAW_DIR=<nguon> node games/city/tools/bake-xe.mjs` |
| `render/{r2,r8,shots,do,nguoi-mat}`, `render/xe/{anh,duong,out}` | ảnh thử, số đo cũ |
| `render/ghep/*.khung`, `*.mp4`, thư mục con | khung phim, phim 130 MB |
| `/tmp/cityspike` | nháp, script đã cất vào `kiem` |

**Giấy phép:** xe CC BY 4.0, phải ghi tên (`assets/xe/NGUON.md`); người Microsoft Rocketbox, MIT (`assets/nguoi/GIAY-PHEP-ROCKETBOX.txt` phải đi kèm); xe cũ Kenney và bò Quaternius CC0; biểu tượng Phosphor MIT.
