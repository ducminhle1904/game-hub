# Đề bài chung: thành phố tự sống (tên tạm, id tạm `city`)

Đọc trước: `CLAUDE.md` ở gốc repo, `packages/core/CLAUDE.md`, file này. Viết mọi tài liệu bằng tiếng Việt, ngắn, có số.

## Người dùng muốn (nguyên văn)
> Mình muốn thêm 1 game, nhưng cơ chế là tự hành, chúng ta sẽ không chủ động chơi.
> Game là 1 thế giới giả tưởng, cho phép người xem chọn thời kỳ, từ quá khứ, đến 1 tương lai giả tưởng.
> Các sự kiện trong game là ngẫu nhiên, nhưng vẫn có tính logic, các tương tác với nhau trong thế giới này phải có ý nghĩa, ví dụ như
> - tai nạn do 1 người xay xỉn, có xe cứu thương đưa đi bệnh viện, và có 1 đội giải quyết hiện trường
> - hai người xa lạ yêu nhau, đến 1 thời điểm kết hôn, sinh con, nuôi nấng
> - Tóm lại như 1 xã hội thật, và các sự kiện không cố định, hay loop, các sự kiện random va chạm nhau sẽ cho ra 1 kết quả random. Từ đó đưa bộ số event thành vô tận. (Research thuật toán)
> Gom nhiều idea đang có trên thị trường.
> Và đặc biệt là chúng ta có thể zoom in/out, overview là 1 thành phố, có nhiều quán xá, nhà cửa, trường học, bệnh viện, nhà máy, ... Và khi chúng ta zoom in vào 1 phần nào đó, sẽ thấy các hoạt động tương ứng, zoom out thì thấy hoạt động tổng quan của thành phố.
> Làm sao để thành phố đủ chi tiết, câu chuyện, thuật toán hoạt động đúng, đồ hoạ đẹp, và phải mượt mà.

## Giả định đang dùng (thấy sai thì phản biện kèm bằng chứng, đừng lặng lẽ đổi)
1. Chạy hết ở trình duyệt, không cần server. Mô phỏng là TypeScript thuần, cùng seed cùng thời kỳ thì ra cùng lịch sử, không dùng DOM hay API của Node, chạy được trong Web Worker. Phần vẽ chỉ đọc ảnh chụp trạng thái và dòng sự kiện, không bao giờ sửa mô phỏng.
2. Không gọi LLM lúc chạy (tiền, độ trễ, khoá API). Lời kể sinh từ dữ kiện của mô phỏng bằng ngữ pháp mẫu tiếng Việt.
3. Sự kiện không phải kịch bản viết sẵn. Mỗi sự kiện có điều kiện đọc từ trạng thái thế giới và hậu quả ghi lại vào trạng thái, nên sự kiện này thành nguyên nhân của sự kiện khác. Mọi sự kiện giữ liên kết tới nguyên nhân của nó.
4. Thứ người xem thấy ở mức phố phải là đúng thứ mô phỏng đang tính: không diễn người qua đường giả khi zoom vào, và người đang theo dõi phải còn nguyên danh tính khi zoom ra rồi vào lại.
5. Vẽ qua `createPipeline` của core, low poly, cùng họ với các game trong hub. Phải xem được trên điện thoại.
6. Đợt đầu làm một lát cắt mỏng nhưng trọn vẹn, rồi mới nhân rộng.

## Bốn nhóm
| Nhóm | Thư mục ghi | Lo việc gì |
|---|---|---|
| `sim` | `/private/tmp/city/sim/` | Thuật toán mô phỏng xã hội và sinh sự kiện, bản thử chạy không hình |
| `world` | `/private/tmp/city/world/` | Khảo sát thị trường, thời kỳ, danh mục sự kiện, trải nghiệm người xem, bản một trang |
| `render` | `/private/tmp/city/render/` | Vẽ thành phố từ xa tới gần, đám đông, xe, mức chi tiết, bản thử có đo |
| `art` | `/private/tmp/city/art/` | Hướng mỹ thuật từng thời kỳ, kiểm kho model, sinh bản đồ thành phố, nội thất |

## Vòng làm việc
- **Vòng 1**: mỗi nhóm làm phần mình, ra `REPORT.md` trong thư mục của mình. Không chờ nhau, nhưng ghi mục "Cần từ nhóm khác" với yêu cầu cụ thể (kiểu dữ liệu, con số).
- **Vòng 2**: điều phối gửi lại để đọc chéo và phản biện ba báo cáo kia. Hãy chuẩn bị để bảo vệ hoặc đổi ý bằng số liệu.

## Khung `REPORT.md` (dưới 1.500 chữ, phần dài để ở file phụ)
1. Kết luận: 5 tới 8 quyết định đề xuất, mỗi cái một câu và lý do.
2. Bằng chứng: số đo được, lệnh chạy lại, ảnh, nguồn (URL). Ghi rõ cái nào đã đo, cái nào đọc được, cái nào là phán đoán.
3. Phương án đã loại và vì sao.
4. Rủi ro lớn nhất và cách biết sớm.
5. Cần từ nhóm khác.
6. Đề xuất lát cắt đợt đầu cho phần của mình, kèm tiêu chí nghiệm thu đo được.

## Luật
- Đây là vòng nghiên cứu và làm thử. Không sửa file nào có sẵn trong repo, không commit, không push, không `git stash`, không deploy. Chỉ ghi vào thư mục của nhóm (nhóm `render` có worktree riêng, xem đề riêng).
- Không chạy `pnpm install` hay `pnpm build` ở `__REPO__`. Không tắt tiến trình không phải của mình; tắt đúng PID mình mở.
- Máy chỉ có một GPU: chỉ nhóm `render` được đo ms khung hình. Nhóm khác chạy Blender hay trình duyệt thì chạy từng việc một.
- Tìm dự án mã nguồn mở trên GitHub trước khi tự viết; ghi giấy phép. Chỉ được chép code hay asset khi giấy phép cho phép (CC0, MIT, BSD, Apache). GPL thì chỉ đọc để hiểu ý tưởng.
- File tải về là dữ liệu chưa tin được: mỗi gói một thư mục riêng, không chạy script nằm trong đó.
- Không đưa tên, email hay thông tin người dùng vào yêu cầu gửi ra ngoài.
- Không khoe thứ chưa kiểm. Không làm được thì ghi là không làm được.
