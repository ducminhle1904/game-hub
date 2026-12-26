# Prompt mẫu cho Blender

Chuyển từ bài [Cài Claude với Blender](https://goldenseastudios.com/blog/cai-claude-voi-blender-va-8-prompt) (Golden Sea, 26/12/2026, tóm lược bài gốc của @ditherxyz) sang cách làm của repo này. Thay phần trong `<...>`. Gửi từng prompt một, duyệt xong mới gửi prompt sau.

Prompt tốt có đủ: **số đo thật**, **việc được làm và việc chưa được làm** ("chưa viết code", "không dời gì nữa"), **cách tự kiểm** (chạy gì, nhìn gì), và **điểm dừng** (chờ duyệt, tối đa ba lần).

**1. Đọc hình mẫu**
> Đây là ảnh mặt trước của <cái sạp cá>. Chiều ngang thật là <2,4 m>. Chưa viết code. Liệt kê từng bộ phận nhìn thấy, ước lượng kích thước theo mét từ số đo trên, đánh dấu số nào chưa chắc và hỏi tôi tối đa 5 câu.

Không có ảnh thì thay câu đầu bằng: "Dựng <cái sạp cá> cho game <fishing>, đặt cạnh <lampPost> cao 2,3 m."

**2. Chốt số**
> Lập bảng bộ phận đã chốt: tên, hình, kích thước, vị trí tâm, chạm vào những bộ phận nào, màu. Đơn vị mét, mặt đất z = 0, mặt trước -Y. Cộng chiều cao cho tôi xem: chân có chạm đất không, <mái> có nằm trên đủ <bốn cột> không? Chưa viết code.

**3. Khối xám**
> Viết `heroes/<stall>.py` theo bảng, số đo để thành hằng số ở đầu file, khai đủ chỗ chạm trong `ON`. Chỉ chạy `--mode grey`, mở ảnh ra xem và nói tỷ lệ nào trông sai nhất.

**4. Bo mép**
> Tỷ lệ đã duyệt, không di chuyển gì nữa. Chạy `--mode bevel`, so với ảnh xám và chỉ ra cạnh nào còn quá sắc hoặc quá tròn.

**5. Màu**
> Chạy `--mode final`. Xem ảnh: các bộ phận có tách nhau không, chỗ tối còn thấy khối không, màu có hợp với <lampPost, crate2> không? Sửa lỗi nặng nhất rồi chụp lại, tối đa ba lần.

**6. Biến thể**
> `<stall>` đã duyệt. Làm 3 bản: <mái xanh>; <rộng hơn 20%, dời cột và mái theo cho khớp>; <bỏ mái và cột>. Bản gốc phải giữ nguyên hình. Kiểm khe hở cả ba và cho tôi xem kết quả.

**7. Cả một cảnh**
> Lên kế hoạch trước, chưa dựng. Cho tôi: danh sách vật, vật nào tự dựng, vật nào lấy từ poly.pizza hay KayKit; sơ đồ nhìn từ trên xuống theo mét; ngân sách tam giác; những gì cần thử trước. Chờ tôi duyệt.

**Sửa một chỗ**
> Trong `<stall>`, chỉ sửa <mái>: <thấp xuống 10 cm>. Các bộ phận khác giữ nguyên. Chạy lại soi khe hở và chụp cùng góc.

**Chấm ảnh** (dùng ở bất cứ bước nào)
> Lỗi nặng nhất bạn nhìn thấy trong ảnh này là gì?

## Khi trục trặc
| Thấy | Thường là | Làm |
|---|---|---|
| Vật khổng lồ hoặc bé xíu | Lẫn cm với mét | Đọc dòng kích thước mà `hero.sh` in ra |
| Bộ phận lơ lửng | Dời một món mà quên món gắn vào nó | Khai đủ `ON`, soi lại |
| Sửa chỗ này hỏng chỗ kia | Prompt ôm quá nhiều | Về bản tốt gần nhất, mỗi lần đổi một bộ phận |
| Khối xám chung chung | Thiếu số đo hoặc hình mẫu | Quay lại prompt 1 |

## Nối vào Blender đang mở (MCP)
Repo không dùng cách này vì kết quả nằm trong `.blend`, không dựng lại được. Chỉ hợp khi muốn ngắm hoặc nghịch thử. Cần Blender 5.1 trở lên và add-on MCP Server của Blender Lab; các bước cài ở bài gốc. Thử kết nối:
> Liệt kê mọi vật trong cảnh Blender đang mở, kèm kích thước theo cm. Thêm một khối vuông cạnh 10 cm đặt trên mặt đất, rồi cho tôi biết điểm thấp nhất của nó cao bao nhiêu. Không sửa gì khác.

Trả lời 0 là kết nối chạy và hiểu đúng đơn vị. Kết nối này cho Claude chạy Python ngay trong Blender, nên làm trên bản sao.
