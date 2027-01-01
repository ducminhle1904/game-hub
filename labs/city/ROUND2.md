# Vòng 2: phản biện chéo và gỡ mâu thuẫn

Đọc `REPORT.md` và `design.md` (hay file chính) của ba nhóm kia. Luật chung vẫn theo `BRIEF.md`. Ra `ROUND2.md` trong thư mục của nhóm mình, dưới 900 chữ:
1. **Phản đối**: với mỗi nhóm kia, tối đa 3 điểm bạn cho là sai hoặc sẽ vỡ khi ghép, kèm số hoặc file:dòng làm bằng chứng. Không có thì ghi không có, đừng khen.
2. **Lập trường** cho từng mục trong bảng dưới có tên nhóm mình: đồng ý hay phản đối đề xuất tạm, kèm số. Đổi ý so với vòng 1 thì ghi rõ vì sao.
3. **Kết quả thí nghiệm** của nhóm mình.
4. **Hợp đồng cuối**: kiểu dữ liệu và con số bên mình cam kết giữ khi làm thật.

## Mâu thuẫn phải gỡ
| # | Chuyện | Các bên đang nói | Đề xuất tạm của điều phối | Ai trả lời |
|---|---|---|---|---|
| 1 | **Nhịp thời gian và bước chân** | `sim`: người đi 1,35 m/s theo giờ thành phố, tốc độ thường 1 giây = 1 phút. Vậy trên màn hình họ lao 81 m/s. `render`: trên 8 lần là người thành vệt mờ. `world`: muốn đi 2,5 m/s trên màn hình ở 1× | Quãng đường tính theo nhịp của màn hình, kiểu The Sims: ở 1×, 1 giây thật = S giây thành phố, người đi khoảng 2,5 m và xe khoảng 9 m mỗi giây thật. Mọi thời hạn có đường đi (cứu thương, giờ chết, đi làm) chỉnh theo. Tìm S trong 20 tới 60 sao cho người ta không mất quá 15% ngày để đi đường | `sim` đo, `world`, `render` góp ý |
| 2 | **Một năm mấy ngày** | `world` 4, `sim` 12 | 12, tính lại bảng tốc độ và chuyện "đi vắng" theo S mới | `world`, `sim` |
| 3 | **Khung người** | `render` xin khung KayKit; `art` đề nghị Kenney Mini, 7 xương | Kenney Mini. Thiếu dáng nằm, ôm, bế con, loạng choạng, khóc thì đặt thêm dáng bằng số cho 7 xương | `art`, `render` |
| 4 | **Nhà** | `render`: tối đa 12 mẫu cố định, dưới 1.500 tam giác. `art`: 2.892 tới 7.160, muốn sinh trong Worker | Trần 1.500 giữ nguyên. Mẫu cố định hay sinh: chọn theo thí nghiệm, tiêu chí là hình trong engine, dung lượng tải và tỉ lệ nhà trùng dáng | `art`, `render` |
| 5 | **Cỡ thành phố** | `sim` 1.000 người cần chừng 450 nhà ở; `art` mới có 639 tới 802 chỗ ngủ; `render` nói 1.500; `world` cần nhà cách chỗ làm 120 m | 1.000 người. `art` nới bản đồ, trộn nhà với chỗ làm | `art`, `sim` |
| 6 | **Mấy thời kỳ** | Cả bốn nhóm muốn đợt đầu chỉ hiện đại. Người dùng muốn chọn từ quá khứ tới tương lai | **ĐÃ CHỐT (người dùng, 31/12/2026)**: bản phát hành đầu phải đủ ba thời trung cổ, hiện đại, tương lai, chọn được ngay khi vào. Hiện đại chỉ là lát cắt nội bộ làm trước. **Và một thành phố tự đi được từ trung cổ tới tương lai**, xem mục Dòng thời gian trong `SCOPE2.md`. Không bàn lại hai điều này. Mỗi nhóm ghi chính xác phải làm thêm gì cho mỗi thời, tính bằng số món, số luật, số chữ | cả bốn |
| 7 | **Nhìn xa chưa thấy sống** | `render` tự nhận mức cả thành phố chưa kể được chuyện | Góc chúc 45 tới 50 độ, bản đồ của `art` thay bàn cờ, mái việc công có màu, cửa sổ sáng ban đêm, dấu chuyện của `world` | `render`, `world`, `art` |
| 8 | **Kiểu chuyện lặp và lệch về buồn** | `sim`: chuỗi 2 mắt bão hoà ở 189 khung; bảng 10 chuyện toàn ngoại tình, tù, đánh nhau | Thêm loại sự kiện vào đúng chỗ nối nhiều; bảng chuyện có ngăn riêng cho chuyện vui, chuyện đẹp; sửa **bộ chọn** trước: ngoại tình chỉ xảy ra 9,4 lần mỗi 10.000 dân mỗi năm mà chiếm 4 trong 5 chuyện đầu bảng, tức là bộ chọn thiên vị chứ không phải nhịp quá dày. Riêng tù (266) thì xét hạ nhịp | `world`, `sim` |
| 9 | **Lời kể khó theo** | Một chuyện có hai người cùng tên Phúc; câu khô, nhiều ngoặc | Hai người trùng tên gọi trong một chuyện thì phân biệt bằng nghề hay quan hệ, đặt tên lúc sinh tránh trùng trong nhà và bạn bè; tối đa 3 người có tên mỗi chuyện | `world`, `sim` |
| 10 | **Vào trang là có chuyện** | `sim`: chạy sẵn 20 năm tốn 34 giây trên điện thoại, bản lưu 3,3 MB cho 10 năm; `render`: tổng tải 1,5 MB | Tìm cách để thế giới có quá khứ trong dưới 3 giây trên điện thoại hoặc dưới 1 MB | `sim` |

## Thí nghiệm mỗi nhóm
- **`sim`**: chạy bản thử trên **bản đồ hiện đại của `art`** (`citygen/`), 1.000 người, năm 12 ngày, với S = 20, 30, 60. Đo: phần ngày đi đường, thời gian cứu thương tới, dân số và tiền có còn ổn định không, hai ví dụ gốc còn nảy ra không. Chọn S. Chạy trong Web Worker thật trên Chrome, so mã băm với Node, thêm Firefox nếu máy có. Thử một cách cho mục 10.
- **`art`**: ra `engine/` gồm: căn hộ và bệnh viện dưới 1.500 tam giác ở bản gần, đủ bậc xa và mảnh kính tách rời theo mục 5 của `render/REPORT.md`; hai người Kenney Mini với bảng vùng màu theo da, tóc, áo, quần, giày và tối thiểu 6 dáng thiếu ở mục 3; bản đồ hiện đại đủ 1.000 người vẫn đạt `check.ts`. Đặt cạnh ảnh mẫu cũ, nói thẳng mất gì.
- **`render`** (bắt đầu sau khi `art` xong): đưa bản đồ, hai nhà và người của `art` vào trang thử, chụp đúng góc của ảnh mẫu `modern-far` và `modern-near`, đặt cạnh nhau, đo ms. Trả lời mục 7 bằng ảnh.
- **`world`**: đối chiếu 115 loại với luật đã có trong `sim/proto`, chọn những loại phải thêm để gỡ mục 8 và nói vì sao bằng đồ thị; viết luật kể chuyện cho mục 9 rồi kể lại 10 chuyện thật ở `sim/results/4-stories-modern.md`; tính lại bảng tốc độ và nhịp xem cho năm 12 ngày.
