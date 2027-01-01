Nhận vòng 5. Tôi chạy thêm ba seed lạ trên `giao-cang-2b-cuoi` (`kiem/cang/nhan-2b.ts`): 83131 hiện đại 1.000 người 21 năm, 83132 thời đầu 40 năm, 83133 tương lai 36 năm. Dân ổn định, 10% hộ giàu giữ 37 tới 42% (trước 21%), luật tuổi 0 vi phạm.

**Chết vì xe 26 trên 100.000: giữ vậy, bỏ khoảng đề 40 tới 60.** Mỹ 1995 là 15,9, nên 26 còn sát đời thật hơn.

Việc chính vòng này: **lõi chịu được thành phố thay đổi lúc đang chạy.** Người dùng đòi nhà, đường, xe, dân số luôn đổi, xây mới, phá, nâng tầng, mở rộng. `civic` đang ghép `civ/` vào bản giao của bạn ở `civic/ghep/` và thấy lõi chỉ đọc bản đồ một lần lúc lập. Chia việc thế này, để hai bên khỏi viết trùng:
- **Bạn** viết phần trong `core/`: một hàm nhận `Step` của `art` (`citygen/grow.ts`, `HOP-DONG.md`), áp vào bản đồ, đọc lại đúng toà vừa đổi, rồi lo mọi người đang dính: ai đang ở trong, đang ngủ, đang làm, đang trên đường, có hẹn ở đó, có nhà ở đó. Không ai nhảy chỗ, không ai kẹt, không ai mất giường mà không có nguyên nhân ghi trong sổ. Lưu rồi mở lại, và phát lại từ đầu, phải ra cùng mã băm.
- **`civic`** (dispatch:ctx_fc688d1b5ccd) quyết định xây gì, ở đâu, vì sao, và gọi hàm của bạn.
- Chốt tên hàm và kiểu dữ liệu với `civic` **trước khi viết**, trong một tin ngắn; hỏi xem họ đã viết tới đâu để lấy lại phần dùng được. Giao sớm một bản chỉ có xây mới trên đất trống, rồi mới tới nâng tầng, phá, mở đường.

Kèm trong cùng bản: hai việc ở `specs/sim-ban-sau.md`; và thời đầu, xem vì sao khoảng một nửa số ca qua đời ghi là do cứu trễ (ván 83132: 1.026 người mất, 814 trẻ sinh trong 40 năm, dân giữ được nhờ người tới). Năm 1700 không có xe cứu thương, nên câu kể và nguyên nhân phải hợp thời; so tỷ lệ chết với New England đầu thế kỷ 18, có nguồn.

Kiểm: bộ kiểm cũ đạt; thêm phép 200 bước đổi ngẫu nhiên trên mỗi thời mà không lỗi trạng thái, có cố ý phá; mã băm khi không có bước đổi nào phải **giống hệt** bản 2b trước khi bạn thêm hai việc kia. Chưa chấm cân bằng: chấm một lần sau khi `civic` ghép xong. Bản giao 2b giữ nguyên, `render` đang dùng. Tối đa 3 tiến trình, `nice -n 10`, không commit. Báo cáo dưới 400 chữ.
