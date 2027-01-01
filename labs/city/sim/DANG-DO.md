# sim: dừng ngày 1/1/2027

Bản mới nhất: **`my/`** (lõi `350e84f6bf2b`), typecheck sạch. Không còn tiến trình nền.

## Xong
1. **Thành phố đổi hình lúc đang chạy**: `my/core/reshape.ts`, `plan.ts`. Giao sớm ở `giao-doi-1/` (`7638c0b2ef91`), cách gọi ở `doi/GHEP-DOI.md`. Lõi ấy đạt 6 ván, mỗi ván 200 việc; không có việc nào thì mã băm y hệt 2b (`node _tools/bam.ts giao-cang-2b-cuoi giao-doi-1`).
2. **`specs/sim-ban-sau.md`**, chỉ có trong `my/`: tuổi uống rượu 21 (thuộc địa giữ 15), trẻ đi cùng có việc riêng, chữ sai thời. Sửa cả `world/events/cau-ke.json`. Kiểm: `narrate.ts`, `kiem/cang/tre-uong.ts`.
3. **Chết vì cứu trễ ở 1700**: trước đây mọi ca chết thường ngày đều thành cấp cứu, nay phần lớn là bệnh tại nhà. Hai ván: 65/305 còn 21/283, 74/488 còn 15/385.

## Chưa xong
- Bộ kiểm `zsh my/check/all4.sh` bị dừng giữa chừng: 30 phép có kết quả, 29 đạt (`results/doi/kiem/MA-THOAT`).
- **Hỏng 1**: `love-age-pha-modern`. Một trong sáu kiểu cố ý phá không bị bắt trong 8 ván. Chưa tìm nguyên nhân.
- **Chưa có kết quả trên `my/` hiện tại**: reshape, 1-seed, bytes, homes, stairs, warm, carry, outdoor, audit-run.
- Chưa chấm cân bằng, chờ `civic` ghép. `ROUND6.md` chưa viết.

## Số chưa chắc
- **Đậu mùa có vẻ quá nặng**: ván 1700 seed 83132 (600 người, 15 năm) chết 161 người vì đậu mùa, dân cuối ván 680. Boston năm dịch 1721 chết 103/1.000. Chưa đếm số ca.
- Tử suất 1700: 26,3 và 38,6/1.000, mới hai ván. Vinovskis: làng quê New England 15 tới 25, Boston 30 tới 40.
- Trẻ dưới 1 tuổi chết 14 và 33/1.000 ca sinh, quá thấp so với 115 tới 313. Mức chết của tuổi 0 không được dùng tới. Chưa sửa.

## Ba việc kế tiếp
1. Chạy lại `all4.sh` cho đủ, xem `love-age-pha-modern`.
2. Chạy `node _tools/chet.ts my medieval 83132 600 15` (đã thêm phần đếm đậu mùa), rồi hỏi có chỉnh đậu mùa, trẻ sơ sinh không.
3. Giao bản mới (`zsh _tools/giao.sh <tên>`), làm lại `doi/file-cua-civic.diff`, ghép với `civic`, rồi chấm.

## Để commit
| Giữ | Là gì |
|---|---|
| `my/` | mới nhất |
| `giao-doi-1/` | `civic` đang ghép |
| `giao-cang-2b-cuoi/` | `render` đang dùng, gốc để so mã băm |
| `doi/`, `_tools/` | tài liệu ghép, công cụ |
| `*.md` | thiết kế, báo cáo |
| `results/cang/`, `results/doi/` | kết quả kiểm |

| Không đưa lên | Vì sao |
|---|---|
| `_dl/` (60 MB) | tải về để đọc, PDF có bản quyền. GitHub: ShiJbey/neighborly, james-owen-ryan/talktown (MIT); ensemble-engine/ensemble (BSD-4); jesec/ck3-modding-wiki (riêng); mkremins/felt, winnow (không thấy giấy phép) |
| `_thu/` | bản thử, log |
| `proto/`, `r2/`, `r2-truoc/`, `r2-v3/`, `cang/`, `giao-cang/`, `giao-cang-2b/` | bản cũ, bỏ được |
| phần còn lại của `results/` | vòng cũ; `r2/snap/` dựng lại bằng `node check/seedpack.ts` |

Bản `giao-*` khoá ghi.
Nguồn tử suất: Vinovskis, "Angels' Heads and Weeping Willows", americanantiquarian.org/sites/default/files/proceedings/44524984.pdf
