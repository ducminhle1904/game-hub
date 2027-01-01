# Gói tin của `civic` cho giao diện

Kiểu: `CityView` trong `schema.ts`. Hàm: `viewOf(w)` trong `proto/civ/view.ts`. Mẫu thật, hiện đại, 400 người, năm 12: `mau-goi-tin.json` (17 KB; thời đầu 9 KB).

Chưa chạy trên lõi 2b: mẫu lấy từ lõi cũ, tên trường và ý nghĩa giữ nguyên khi ghép.

## Hai đường tin
| Đường | Khi nào | Dùng cho |
|---|---|---|
| `viewOf(w)` | gọi khi mở bảng, hoặc mỗi sáng lúc 4 giờ. Đừng gọi mỗi khung | bảng chính quyền, ngân sách, phát minh, chuyện đang chữa |
| `taps.set(w, hàm)` | bắn ngay lúc xảy ra | hình: `Step` của `art` bọc `{ at, ev, step }`, `wear` (mức cũ nát), `tech` (món gắn lên nhà). Theo `HOP-DONG.md` |

## Trong `CityView`
| Trường | Vẽ gì |
|---|---|
| `head`, `rule` | thị trưởng là ai (`who` là số hiệu người: bấm vào thì máy quay bay tới), kỳ thứ mấy, hứa gì, còn bao lâu tới kỳ bầu (`rule.next`, giây; -1 là không có kỳ hạn). `head` là `null` lúc ghế trống |
| `mood` | `trust` 0..100: dân tin; `heat` 0..100: sức ép đòi đổi cách trị |
| `blocs` | phe nào đông, phe nào giàu, lo chuyện gì. Cộng `share` chưa đủ 1: phần còn lại không theo phe nào |
| `laws`, `gone` | luật đang có, sức ép đòi bỏ `press` 0..1, lá đơn gần nhất; luật đã bỏ hẳn |
| `money` | quỹ, thuế lương, thu chi từng khoản của năm đang chạy, các năm đã chốt, giá hàng và giá thuê so với ngày đầu |
| `tech`, `tries` | món đang dùng, bao nhiêu phần người dùng, ai nghĩ ra, món nào đang hỏng dần (`rot`); ai đang mày mò |
| `issues` | chuyện cả phố đang nói: nặng bao nhiêu (`sev`), lúc mới nêu (`was`), **đã thử cách gì và được mấy phần** (`tried[].got`, âm là tệ hơn), đang làm gì. Đây là chỗ người xem thấy thành phố học |
| `doing` | việc đang làm; `pilot` là đang làm thử ở một khu |
| `sites` | công trường: giai đoạn 0..4, xong mấy phần, ai trả tiền, có đang đứng vì hết tiền không |

- `ev` là số hiệu sự kiện: đưa thẳng vào nút "Vì sao". -1 là có từ trước ngày mở sổ, không có gì để hỏi.
- Thời điểm là giây mô phỏng, `share` là 0..1, tiền là đồng của thế giới.
- Mọi `name` đã là tiếng Việt để hiện thẳng.
- `bud.in`, `bud.out` là năm đang chạy nên đầu năm rất nhỏ; biểu đồ nên vẽ `years`.

## Chưa có
- **Phần xây dựng đang tắt** tới khi `sim` nối xong `Step`: `sites` rỗng, `taps` chưa bắn `Step`. Khuôn không đổi khi mở.
- Câu kể cho sự kiện mới của `civic` (`act`, `worked`, `failed`, `struck`, `invent`...): đang đưa vào `core/tell.ts`.
