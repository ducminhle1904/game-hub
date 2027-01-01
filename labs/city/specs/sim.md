Nhóm `sim`: thuật toán để thành phố tự sinh chuyện vô tận mà vẫn có lý.

Đọc `/private/tmp/city/BRIEF.md` trước, đó là đề bài và luật chung. Bạn làm phần `sim`, ghi vào `/private/tmp/city/sim/`.

## Việc 1: nghiên cứu (ra `research.md`)
So ít nhất 8 hướng, nêu cơ chế, chi phí, vì sao hợp hay không hợp ở đây. Gợi ý, không giới hạn: utility AI và smart object (The Sims), social physics (Prom Week / Comme il Faut / Ensemble), Talk of the Town và luận án của James Ryan về curate thế giới mô phỏng, Neighborly, Dwarf Fortress (lịch sử, ký ức, tin đồn), RimWorld storyteller, CK3 (event, scheme, trait), WorldBox, storylets và quality-based narrative, GOAP/HTN, discrete event simulation với hàng đợi ưu tiên, story sifting (Felt, Winnow), Generative Agents (vì sao không dùng LLM). Đọc bài gốc hoặc mã nguồn, đừng chỉ dựa vào trí nhớ.

## Việc 2: thiết kế (ra `design.md`)
- Mô hình dữ liệu của người, hộ, quan hệ, nơi chốn, việc làm, tổ chức, đồ vật, ký ức. Kèm kiểu TypeScript.
- Bộ sinh sự kiện: điều kiện, xác suất phụ thuộc trạng thái, vai, hậu quả, liên kết nguyên nhân. Phải nói rõ vì sao tổ hợp không cạn và làm sao chống lặp, chống loạn (dân số sập, ai cũng chết, ai cũng giàu, ai cũng yêu một người).
- Sự cố nhiều bước có nhiều bên cùng phản ứng (tai nạn, cháy, án mạng, dịch, bãi công): nguồn lực có hạn, đội cứu hộ phải đi đường thật, tới trễ thì kết quả khác.
- Hai nhịp thời gian: đời người tính bằng năm nhưng tai nạn tính bằng phút. Đề xuất cách để người xem thấy cả hai, kể cả tua nhanh.
- Mức chi tiết của mô phỏng: ai cũng tính như nhau hay tính thưa cho người không được nhìn; nếu tính thưa thì kết quả có đổi theo chỗ người xem đang nhìn không (giả định 1 và 4 trong đề chung).
- Đổi thời kỳ: cái gì là dữ liệu (nghề, nơi, xe, luật, bệnh), cái gì là lõi chung. Thêm một thời kỳ không được phải sửa lõi.
- Bộ chọn chuyện hay (story sifting) để chỉ cho người xem chỗ đáng nhìn.
- Lưu, nạp, và tua lại từ seed.
- Giao diện cho phần vẽ: ảnh chụp trạng thái và dòng sự kiện, ghi kiểu TypeScript cụ thể, ước lượng số byte mỗi giây.

## Việc 3: bản thử không hình (thư mục `proto/`)
TypeScript, chạy bằng `pnpm exec tsx` từ gốc repo, được import `packages/core/src/math.ts` bằng đường dẫn tuyệt đối. Viết đủ sạch để chuyển thẳng vào `games/city/shared/` nếu được duyệt. Tối thiểu: một thành phố có đường, nhà, nơi làm, quán rượu, bệnh viện, đồn cảnh sát, cứu hoả, trường; vài trăm người có nhu cầu, lịch, quan hệ, sức khoẻ, tiền; đủ luật để hai ví dụ của người dùng (say rượu lái xe dẫn tới tai nạn, cấp cứu, dọn hiện trường; hai người lạ yêu, cưới, sinh con, nuôi con) tự nảy ra từ luật, không phải từ kịch bản.

Phải đo và in ra, mỗi mục kèm lệnh chạy lại:
1. Cùng seed ra cùng lịch sử (so mã băm), khác seed ra khác.
2. Dân số, tuổi, tiền, tỉ lệ việc làm qua ít nhất 50 năm trên ít nhất 10 seed: có ổn định không.
3. Độ đa dạng: định nghĩa "một chuyện" là chuỗi nhân quả đã bỏ tên riêng, rồi đếm số chuỗi khác nhau theo thời gian. Đường cong có tiếp tục lên hay bão hoà? Tỉ lệ chuyện trùng với chuyện đã có trong cùng ván?
4. Chuỗi nhân quả dài nhất và 10 chuyện hay nhất, viết ra tiếng Việt từ dữ kiện. Chọn cả chuyện dở để thấy hạn chế.
5. Tốc độ: ms cho mỗi giờ mô phỏng ở 300, 1.000 và 3.000 người, và ước lượng cho điện thoại chậm hơn 5 lần.
6. Kiểm nhân quả: mọi sự kiện đều truy được về nguyên nhân có thật, không có người chết đi làm, không ai ở hai nơi cùng lúc, xe cứu thương không dịch chuyển tức thời.

## Xong khi
`REPORT.md`, `research.md`, `design.md`, `proto/` có đủ; mỗi mục đo ở trên có số thật hoặc ghi rõ chưa làm được; sáu phép kiểm chạy lại được bằng lệnh ghi trong báo cáo. Kết thúc bằng worker_done, thân thư tóm tắt dưới 300 chữ.
