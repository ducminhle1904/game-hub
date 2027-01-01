# Đang dở (1/1/2027, 11:50)

Hai bản mã:
- `ghep/proto`: **mới nhất**, `civ/` đã ghép vào lõi `sim/giao-doi-1`.
- `proto/`: bản trước khi ghép, trùng mã với `_ban/g6b`. Mọi số học bên dưới là của bản này.

## Xong, trên `proto/`
- Chấm lần 1 (`_ban/cham`, seed 9001–9020): **không đạt**. Có học nhẹ hơn bốc đại 4%, t −0,8; nhẹ hơn không chữa 32%, t −6,9.
- Seed chỉnh 1–20, không phải điểm chấm: nhẹ hơn bốc đại 14%, t −2,5. Tắt tin nơi khác: 14%, t −1,8. **Chưa chứng minh được là tự học.**
- Cờ luật: 48 ván, 0 lần sai. `crown-tax`, `red-line` chưa ván nào ban hành.
- Ba chuỗi học: cuối `chuyen.md`.

## Đang dở, trên `ghep/proto`: chạy được
- `tsc --noEmit -p .` sạch, không còn dấu đụng.
- Soi 5 năm, 400 người, mỗi thời một seed (`van-de.ts`): chạy hết. Nhiều vấn đề chưa chạm ngưỡng, quỹ thuộc địa gần cạn. Một seed nên **chưa chắc**; ngưỡng chưa chỉnh.
- Gói tin (`m9-step.ts`, 12 năm) đạt ở hiện đại và thuộc địa, nhưng **trước** lần sửa cuối của `gen`, `gauge`, `pieces`, `era`.
- `1-seed.ts`, `6-cause.ts`: bị cắt, **chưa có kết quả**.

## Chưa xong
- Ván 350 năm: 8/10. Seed 7 **sập** (`here` rỗng, `life.ts:194`; dòng đó còn ở `ghep/proto/core/life.ts:258`), seed 10 bị cắt. Thụt lùi, bốc thăm, hợp nghề: chưa đọc số.
- Chấm lần 2, seed 9021–9040: chưa chạy ván nào. Luật ở `SO-CHAM.md`.
- `REPORT.md`, `design.md` mô tả bản cũ.

## Ba việc kế
1. Sửa chỗ sập, rồi:
```
cd /private/tmp/city/civic/ghep/proto
node check/1-seed.ts --years 2; node check/6-cause.ts --years 3
node check/m9-step.ts --years 12 --seeds 1 --people 500 medieval
```
2. Chỉnh ngưỡng và quỹ theo bản đồ mới (`_tools/vd.sh`), rồi đo lại bảng gốc × cách chữa (`goc-thu.ts`).
3. Chấm lần 2 đúng một lần, chạy lại bảy phép và 350 năm, viết lại `REPORT.md`.

## Để commit
| Giữ | Là gì |
|---|---|
| `ghep/proto`, `ghep/schema.ts`, `ghep/*.md`, `ghep/mau-goi-tin.json` | bản mới nhất |
| `proto`, `schema.ts`, `tsconfig.json` | bản đã đo |
| `*.md`, `_tools` | tài liệu, công cụ |
| `out/*.txt` | bảng số, 336 KB |

| Không đưa lên | Vì sao |
|---|---|
| `_ban`, `_moc`, `_my`, `ghep/_truoc-giai`, `ghep/_bo` | bản chụp cũ, bỏ được |
| `ghep/_sim-snap` | trùng `sim/giao-doi-1`; chép lại trước khi chạy `keo-sim.sh` |
| `out/` còn lại, 58 MB | dựng lại bằng `_tools/hang.py out/hang-*.txt <bản>`, mất nhiều giờ |
| `_src` | chữ rút từ bài báo có bản quyền, nguồn ở `research.md` |
| `art`, `out` trong `ghep` | liên kết |

- Không có mã chép từ ngoài. `citygen` là của `art`, `content/world` của `world`: giấy phép theo hai nhóm đó.
- `content/far.ts` là file máy sinh nhưng phải giữ, vì nguồn nằm trong `out/`.
- Đường dẫn máy này viết cứng ở `core/hub.ts`, `check/worker.mjs`, `tsconfig.json` và `_tools`: chuyển chỗ thì phải sửa.
