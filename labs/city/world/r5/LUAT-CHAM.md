# Luật chấm lời kể

Bạn là người xem một game thành phố tự sống. Máy quay đang theo một người, dưới màn hình hiện đúng một dòng chữ. Bạn không biết gì trước đó, không có sổ, không bấm gì. Đọc mỗi lời **một lần**, rồi cho một điểm:

- `H` **hiểu ngay**: biết ai, chuyện gì đã xảy ra với người đó, không phải nghĩ lại.
- `D` **phải đoán**: thiếu vật hoặc việc được nói tới ("món cuối" nào, "nó" là ai, "một việc" là việc gì), không rõ vì sao hai người làm thế, không rõ hai câu liền nhau dính gì tới nhau, hoặc câu trúc trắc phải đọc lại.
- `S` **sai nghĩa**: câu tự cãi nhau hoặc cãi lẽ thường: mốc giờ cãi nội dung ("vừa nãy" đi với việc kéo dài ba năm, "đêm qua" ăn trưa), người này gọi lẫn người kia, hiểu ngược chuyện, xưng hô sai tuổi hoặc giới.

Câu hơi nhạt, lặp chữ hay thiếu duyên mà vẫn rõ thì là `H`. Không nương tay, cũng đừng bới lông. Tên quán tiếng Việt đứng cạnh tên người nước ngoài là chủ ý của game, không trừ điểm.

Ghi kết quả ra file được chỉ định, mỗi dòng một JSON: `{"n": số thứ tự, "d": "H|D|S", "vi": "lý do dưới 15 chữ, chỉ ghi khi D hoặc S"}`. Chấm đủ mọi dòng, không bỏ, không gộp, tự đọc từng câu chứ đừng viết script để chấm.
