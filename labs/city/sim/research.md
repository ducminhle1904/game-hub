# Nghiên cứu: làm sao để một thành phố tự sinh chuyện mãi mà vẫn có lý

Ký hiệu nguồn: **[M]** đã đọc mã nguồn hoặc tài liệu kỹ thuật, **[B]** đã đọc bài gốc, **[T]** chỉ đọc trang tổng hợp hay kết quả tìm kiếm, chưa kiểm được trong mã. Chỗ nào là phán đoán của tôi thì ghi rõ.

## Bảng so sánh

| # | Hướng | Cơ chế | Chi phí | Hợp ở đây? |
|---|---|---|---|---|
| 1 | Nhu cầu + vật thông minh (The Sims) [B] | Người có nhu cầu cạn dần; đồ vật, nơi chốn tự rao "làm gì được, bù bao nhiêu"; chọn việc điểm cao | Rẻ. Một bài 2023 chạy 5.000 nhân vật kiểu này ở 60 fps trên M3 Pro (đạt 60 fps ở khoảng 95% số khung) | **Dùng** cho việc hằng ngày. Một mình nó thì chỉ ra thói quen, không ra chuyện |
| 2 | Luật xã hội có trọng số (Comme il Faut, Prom Week, Ensemble) [M, T] | Hàng nghìn luật cộng điểm "muốn làm gì với ai", người kia cũng chấm điểm để nhận hay từ chối | Tính theo từng cặp: n² nếu xét mọi cặp. Prom Week cần hơn 5.000 luật viết tay cho một lớp học | **Lấy ý** hai chiều riêng, có quyền từ chối. Không lấy kho luật: quá nhiều công viết |
| 3 | Talk of the Town [M, B] | Thị trấn sống hơn 100 năm ảo trước khi chơi; hai nhịp mỗi ngày; mỗi người có niềm tin riêng, nghe lại, nhớ sai, nói dối | Rẻ vì chỉ tính thật **10 trên 730 nhịp mỗi năm** (`basic_config.py`), phần còn lại bù bằng hệ số | **Lấy** mô hình tin đồn và quan hệ. **Không lấy** cách nhảy nhịp: người xem phóng to sẽ thấy phố trống |
| 4 | Curate thế giới mô phỏng (luận án James Ryan) [T] | Chuyện hay nằm sẵn trong sổ, việc khó là nhặt ra; muốn nhặt được thì phải ghi nguyên nhân ngay lúc xảy ra (causal bookkeeping) | Vài chục byte mỗi sự kiện | **Dùng, là xương sống.** Mỗi sự kiện của ta có `by` và `why` |
| 5 | Neighborly [M, B] | Bản viết lại Talk of the Town theo ECS, thêm nội dung bằng gói dữ liệu, sự kiện có vai và xác suất | Python, "vài thế kỷ trong vài phút". Tác giả đã ngừng bảo trì | **Lấy** cách tách dữ liệu khỏi lõi. README nói thẳng là không mô hình hoá vị trí chính xác, nên không dùng được cho cứu hộ đi đường thật |
| 6 | Dwarf Fortress [B một phần] | Lịch sử, danh tính giả, nhân chứng, tin đồn: không ai biết hết, tin phải đi qua người | Nặng, viết C++ hơn 20 năm | **Lấy** nguyên tắc "không ai toàn tri": công an của ta chỉ biết điều nhân chứng thấy nên bắt nhầm được |
| 7 | RimWorld storyteller [T] | Đạo diễn điều nhịp: giai đoạn có biến 4,6 ngày, nghỉ 6 ngày; điểm tấn công theo của cải; dân ít thì tăng cơ hội có người mới | Rất rẻ | **Không dùng làm nguồn sự kiện**: nó thả chuyện từ trên trời, trái giả định 3. Chỉ dùng ý "điều nhịp" cho **máy quay**, không cho thế giới |
| 8 | Crusader Kings III [M: tài liệu mod] | Sự kiện có điều kiện, trọng số theo trait; `on_action` gọi sự kiện khi có việc xảy ra; "story cycle" giữ biến cho chuyện nhiều bước | Rẻ lúc chạy, đắt lúc viết: hàng nghìn sự kiện viết tay | **Lấy** căng thẳng (stress) sinh thói xấu, trait nhân xác suất. Không lấy kho sự kiện viết sẵn: cạn khi hết chữ |
| 9 | WorldBox [T] | Luật nhỏ ở mức làng, nước; người xem chỉ nhìn | Rẻ | Bằng chứng thị trường là xem thế giới tự chạy cũng vui. Con người ở đó quá mỏng để có chuyện riêng |
| 10 | Storylet, quality-based narrative [T] | Mẩu truyện mở khoá bằng điều kiện, xong thì đổi trạng thái | Rẻ | Cùng khung "điều kiện, hậu quả" với ta. Nhưng nội dung là đoạn văn viết sẵn nên **hữu hạn** |
| 11 | GOAP (F.E.A.R.) và HTN [B] | Lập kế hoạch bằng A* trên hành động, hoặc phân rã việc lớn thành việc nhỏ | Mỗi lần lập kế hoạch là một lần tìm kiếm | **Không dùng.** Việc ở đây ngắn (đi, làm, về). Đội cứu hộ chỉ cần máy trạng thái 5 bước |
| 12 | Mô phỏng sự kiện rời rạc, hàng đợi ưu tiên | Không có nhịp chung. Ai xong việc thì xếp hẹn giờ thức dậy kế tiếp | O(log n) mỗi việc. Đo được: khoảng 19 việc mỗi người mỗi ngày, thay vì 86.400 nhịp giây | **Dùng, là động cơ.** Nhờ nó tính được **mọi người như nhau** ở mức giây |
| 13 | Story sifting: Felt, Winnow, "Select the Unexpected" [M, B] | Viết mẫu truy vấn để tìm chuyện trong sổ; StU chấm chuyện lạ bằng thống kê: cùng mẫu mà hiếm thì hay | Felt, Winnow cần DataScript. StU chỉ là phép đếm | **Dùng ý của StU**, bỏ mẫu viết tay vì mẫu chỉ tìm ra chuyện mình đã nghĩ tới |
| 14 | Generative Agents [B] | Mỗi nhân vật là một LLM có trí nhớ và tự ngẫm | Bài gốc: 25 nhân vật, 2 ngày, "hàng nghìn đô la" và "nhiều ngày" mới chạy xong | **Không.** 300 người × 50 năm (1.200 ngày của ta) gấp 7.200 lần khối lượng đó; không lặp lại được theo seed; cần mạng và khoá API |
| 15 | Mức chi tiết theo xác suất bị phát hiện (LOD Trader) [B] | Giảm chi tiết ở nơi người chơi khó nhận ra | Cần biết người xem đang nhìn đâu | **Không dùng cho mô phỏng** (lịch sử sẽ đổi theo camera). Hợp cho phần vẽ |

## Kết luận
1. **Động cơ là #12, việc hằng ngày là #1, sổ nguyên nhân là #4, chọn chuyện là #13.** Bốn thứ này không giẫm chân nhau và đều rẻ.
2. **Không dùng kho sự kiện viết sẵn** (#8, #10) làm nguồn chính. Số chuyện khi đó bằng số chữ mình viết. Trong bản thử, 86 loại sự kiện chỉ là "từ vựng"; chuyện là câu ghép từ chúng.
3. **Không có đạo diễn thả biến cố** (#7). Thế giới tự cân bằng bằng hồi tiếp có thật: thiếu thợ thì có người dọn tới, thất nghiệp lâu thì đi.
4. **Chỗ chưa ai trong các hệ trên làm sẵn cho ta:** sự cố nhiều bên có vị trí, đường đi và nguồn lực hữu hạn chạy chung một đồng hồ với đời người. Talk of the Town và Neighborly bỏ vị trí. The Sims có vị trí nhưng chỉ vài nhà. Đây là phần phải tự viết.
5. **Bài học tránh trước:** Cities: Skylines bị "làn sóng chết" vì cả lứa dân dọn tới cùng tuổi rồi chết cùng lúc [T]. Ta cho tuổi ban đầu trải đều và rải ngày chết ngẫu nhiên trong năm.

## Chép mã hay chỉ đọc ý
Không chép dòng mã nào. Giấy phép: Talk of the Town MIT, Neighborly MIT, Ensemble BSD-4-Clause (có điều khoản ghi công trong quảng cáo, nên tránh chép). Felt và Winnow không có file giấy phép trong repo nên chỉ đọc ý.

## Giới hạn của phần này
- File tải về cho Ensemble hoá ra là một bài khác (cân bằng trò chơi đối kháng), nên phần Ensemble dựa vào README và mã nguồn, phần Prom Week dựa vào trang tổng hợp.
- Luận án của Ryan dài hơn 800 trang: chỉ đọc tóm tắt và loạt bài điểm sách của Emily Short.
- RimWorld và WorldBox là mã đóng: chỉ có wiki và bài viết của người chơi.

## Nguồn
- The Sims: Robert Zubek, *Needs-Based AI*; Hill và Horswill, *5000 Characters at Video Frame Rate using Declarative Programming*.
- Prom Week: [bài CiF trên AIIDE](https://ojs.aaai.org/index.php/AIIDE/article/view/12454), [giới thiệu của UCSC](https://news.ucsc.edu/2012/02/prom-week/); Ensemble: [mã nguồn](https://github.com/ensemble-engine/ensemble).
- Talk of the Town: [mã nguồn](https://github.com/james-owen-ryan/talktown); Ryan và cộng sự, *Toward Characters Who Observe, Tell, Misremember, and Lie*.
- Luận án: [Curating Simulated Storyworlds](https://escholarship.org/uc/item/1340j5h2), [điểm sách của Emily Short](https://emshort.blog/2019/05/21/curating-simulated-storyworlds-james-ryan/).
- Neighborly: [mã nguồn](https://github.com/ShiJbey/neighborly), [bài báo](https://shijbey.github.io/publications/Neighborly.pdf).
- Dwarf Fortress: Tarn Adams, *Secret Identities in Dwarf Fortress*.
- RimWorld: [wiki về storyteller](https://rimworldwiki.com/wiki/AI_Storytellers), [Cassandra](https://rimworldwiki.com/wiki/Cassandra_Classic), [Population intent](https://rimworldwiki.com/wiki/Population_intent).
- CK3: [tài liệu mod](https://github.com/jesec/ck3-modding-wiki), các trang Event, Story cycles, Trait.
- WorldBox: [trang Steam](https://store.steampowered.com/app/1206560/WorldBox_-_God_Simulator/).
- Storylet: [Emily Short, Beyond Branching](https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/), [Kreminski, Sketching a Map of the Storylets Design Space](https://mkremins.github.io/publications/Storylets_SketchingAMap.pdf).
- GOAP: Jeff Orkin, *Three States and a Plan*; HTN: Troy Humphreys, *Exploring HTN Planners through Example*.
- Sifting: [Felt](https://github.com/mkremins/felt), [Winnow](https://github.com/mkremins/winnow); Kreminski và cộng sự, *Select the Unexpected*.
- Generative Agents: Park và cộng sự, 2023, mục về chi phí.
- LOD: Ben Sunshine-Hill, *Phenomenal AI Level-of-Detail Control with the LOD Trader*.
- Làn sóng chết: [TechRaptor](https://techraptor.net/gaming/news/cities-skylines-2-developers-reveals-infamous-death-waves-are-gone-in-new-video-about).
