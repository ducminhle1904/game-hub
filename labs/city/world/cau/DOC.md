# Câu kể: cách đọc `events/cau-ke.json`

Viết ở `cau/*.txt`, dịch bằng `node cau/dich.mjs`, kiểm bằng `node cau/kiem.mjs [số bộ] [hạt giống]`. Bản mẫu cách đọc: `cau/ke.mjs`. Đừng sửa tay file json.

| Khoá | Là gì |
|---|---|
| `say[loại]` | Các khối, xét từ trên xuống, lấy khối đầu tiên hợp `if`. Khối cuối không có `if` |
| `khối.v` | Từ ba cách nói. Chọn bằng `pick` lấy từ mã sự kiện, để mở lại vẫn ra đúng câu cũ |
| `khối.cast` | Vai của `{0}`, `{1}`, `{2}`; sau dấu hai chấm là quan hệ. Chỉ để bộ kiểm bịa người thử |
| `khối.bare` | Không gắn lý do |
| `khối.goc` | Người ở vị trí đó phải thuộc gốc này (`phi`, `ban-dia`) |
| `khối.quiet` | Không chuông, không nhạc vui, máy quay không tự bay tới |
| `same` | Loại của `world` dùng chung câu với loại của `sim` |
| `vi[mã]` | Lý do: `c` là lớp (n người, c nơi, p cả phố), `sim` là mã do lõi ghi |
| `ly[loại]` | Trạng thái nào được nói thành "vì" ở loại đó. Vắng mặt thì chỉ nhận mã của `sim` |

## Lõi phải đưa
`who` (tên gọi, giới, tuổi, nghề, đã kể tới chưa, là gì của người kia), `P` nơi kèm chữ "ở", `Q` tên nơi, `n` tên vật hay chi tiết con, `x` số, `nx` số khách, `t` khoảng thời gian, `u` đội cứu, `xe` "lái xe" hay "cưỡi ngựa", `when` mốc giờ, `why` mã lý do. Điều kiện: `prev` mắt trước, `same`, `other`, `deep`, `slave` (mẹ đang bị bắt làm nô lệ).

## Luật ghép, sai là nghe gượng ngay
1. Lý do lớp n chỉ gắn khi câu mở bằng `{0}`. "Xưởng bén lửa vì đã quá chén" là lỗi do bỏ luật này.
2. Câu hai vế thì lý do đứng đầu, một vế thì đứng cuối. Trong câu đã có "vì" hay "nhờ" thì thôi.
3. Mốc giờ kết bằng "sau" thì không lấy cách nói mở bằng "sau". Câu mở bằng "nhưng" thì bỏ mốc giờ.
4. Lần đầu: danh xưng, nghề hoặc quan hệ, tên. Lần hai gọi tên. Từ 55 tuổi và dưới 13 tuổi luôn kèm danh xưng.
5. Người có trạng thái `mattudo` không được vào các loại `hire`, `quit`, `raise`, `promo`, `heir`, `retire`, `moved`, `leave`: luật thời đó không cho họ những quyền ấy, kể như thường là nói dối.

## Dạng ngắn `ngan` và mắt nối `noi`
Nguồn: `ngan.txt`, `noi.txt`. `ngan[loại]` là danh sách khối `{ if?, moc, ten?, v }`, lấy khối đầu tiên khớp `if`.
- `v["0"]`, `v["1"]`, `v["2"]`: câu kể từ phía vai đó, luôn mở bằng chính người đó, dưới 12 chữ. `v["-"]`: chuyện chung, không gọi tên ai.
- `moc`: `gio` nói đúng lúc ("vừa nãy", "chiều nay"); `ngay` chỉ nói tới ngày, và chưa tới trưa thì chưa kể chuyện hôm nay; `dao` là "dạo này"; `khong` là không mốc.
- `ten`: gọi người kia bằng tên, không thêm "vợ là". Ngay sau chữ "là" thì luôn vậy.
- `noi["a>b"]`: vế giải thích đứng đầu câu b; rỗng là tự rõ; `x` là cắt chuỗi dù có chung người; không có và không chung ai thì cũng cắt.
