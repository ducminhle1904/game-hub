Nhóm `civic`: thành phố tự nhận ra vấn đề, tự tìm cách chữa, tự lớn lên và tự phát minh.

Đọc theo thứ tự: `/private/tmp/city/BRIEF.md` (đề và luật chung), `/private/tmp/city/SCOPE2.md` (yêu cầu mới, là đề chính của bạn), `/private/tmp/city/ROUND2.md`, rồi `/private/tmp/city/sim/REPORT.md`, `design.md` và mã `proto/`; lướt `world/eras.md`, `art/citygen/README.md`. Ghi mọi thứ vào `/private/tmp/city/civic/`.

## Việc 1: `schema.ts`, làm trước tiên
Kiểu TypeScript cho `Problem`, `Remedy`, `Invention`, `Event` mở rộng, phe nhóm, ngân sách, lô đất và công trường. Kèm mỗi loại 2 ví dụ thật. Nhóm `world` đang chờ để viết nội dung vào đó, nên ra bản đầu sớm rồi ghi vào ghi chú task của mình là đã có.

## Việc 2: nghiên cứu (`research.md`, dưới 1.200 chữ)
Đọc nguồn thật, nêu lấy gì, bỏ gì. Gợi ý: Victoria 3 (nhóm lợi ích, luật), Democracy 4 (mạng chính sách), SimCity và Cities: Skylines (nhu cầu nhà, việc), UrbanSim và mô hình giá đất, Songs of Syx, kinh tế mô phỏng theo tác nhân (Mark I, EURACE, JMAB), Brian Arthur và Polak 2006 về công nghệ ghép từ công nghệ, Thompson sampling và học theo bắt chước, bầu cử theo khoảng cách quan điểm. Chỉ chép mã khi giấy phép cho phép.

## Việc 3: thiết kế (`design.md`)
Đủ chín mục trong SCOPE2, mỗi mục nói rõ đọc trạng thái nào của `sim`, ghi trạng thái nào. Ngoài ra:
- Một vòng học dùng chung cho mọi cấp, dữ liệu khác nhau chứ không phải sáu bộ mã.
- Người quyết định đo hiệu quả ra sao khi nhiều thứ cùng đổi; khi nào bỏ một chính sách; chống lặp lại mãi một cách chữa.
- Chính trị cho ba thời: lãnh chúa và phường hội, thị trưởng và đảng phái, và một kiểu quản trị tương lai. Khung chung, dữ liệu khác.
- Kinh tế: dòng tiền và hàng hoá, giá đổi thế nào, cái gì từ ngoài thành phố.
- Đất và xây dựng: ai quyết xây gì ở đâu, vì sao, khi nào phá. Hợp đồng với bản đồ của `art` và với phần vẽ (gói tin báo công trình đổi).
- Phát minh: ghép, thất bại, lan toả, tác dụng phụ, cách mở khoá dữ liệu mới mà không sửa lõi.
- Phanh chống loạn, và điều gì xảy ra khi thành phố chạm trần 3.000 người.

## Việc 4: bản thử (`proto/`, chép từ `sim/proto` rồi thêm module mới, không sửa bản của `sim`)
Tối thiểu: 8 vấn đề (có ít trẻ sinh ra và đường tắc hay đi lại lâu, hai ví dụ của người dùng), 20 cách chữa, 12 phát minh, phe nhóm và bầu cử, ngân sách, giá thuê nhà và giá hàng, lô đất với xây, nâng, phá, dân và xe tăng giảm. Hiện đại trước, rồi trung cổ bằng dữ liệu khác nếu kịp. Nhịp thời gian của người đi đường đang do `sim` chỉnh: để nó là tham số.

Đo và in, mỗi mục kèm lệnh chạy lại, chạy song song theo seed nhưng tối đa 4 tiến trình một lúc:
1. Vẫn cùng seed cùng lịch sử, và các phép kiểm nhân quả cũ của `sim` vẫn đạt.
2. **Có học thật không**: cùng seed, bật và tắt vòng học. So mức độ của từng vấn đề qua 60 năm trên ít nhất 10 seed. Phải thấy cải thiện, nhưng không phải lúc nào cũng thành công: ghi tỉ lệ chữa được, chữa hỏng, chữa xong đẻ vấn đề mới.
3. **Có ngẫu nhiên không**: cùng một vấn đề ở 10 seed thì có bao nhiêu lời giải khác nhau được chọn.
4. Thành phố có thay hình không: đường cong dân số, số nhà, số xe, số công trình xây, nâng, phá, số phát minh qua 100 năm. Không được đứng yên, không được nổ tung.
5. Ổn định: các giới hạn trong `check/2-balance.ts` của `sim`, sửa giới hạn nào vì dân không còn cố định thì nói rõ.
6. Năm chuỗi thật viết bằng tiếng Việt, từ chuyện một người tới chính sách hay phát minh rồi quay lại ảnh hưởng người khác. Kèm một chuỗi dở.
7. Tốc độ thêm bao nhiêu ms mỗi giờ mô phỏng ở 1.000 và 3.000 người.

## Xong khi
`REPORT.md` theo khung trong BRIEF (dưới 1.500 chữ), `research.md`, `design.md`, `schema.ts`, `proto/`, bảy phép đo có số thật hoặc ghi rõ chưa làm được. Kết thúc bằng worker_done, thân thư dưới 300 chữ.
