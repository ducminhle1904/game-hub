# Nghiên cứu: lấy gì, bỏ gì

Ký hiệu: **[đọc]** đọc bản gốc; **[phụ]** chỉ đọc bài kể lại hay trích đoạn; **[không]** không mở được. Không chép dòng mã nào, mọi thứ trong `proto/civ/` là tự viết.

## Vòng học
**Thompson sampling**, Russo và cộng sự, *A Tutorial on Thompson Sampling* ([arXiv 1707.02038](https://arxiv.org/abs/1707.02038)) **[đọc]**
- Lấy: mỗi lần chọn thì rút thử một con số từ niềm tin rồi lấy cách cao nhất. Cách chưa thử có niềm tin rộng nên thỉnh thoảng được chọn, không cần luật "khám phá" riêng.
- Lấy mục 6.3 về thế giới đổi: số lần thử tương đương bị chặn trần (ở đây là 6, riêng hộ gia đình 16) để không bao giờ chắc chắn tuyệt đối. Một thành phố đi từ trung cổ tới tương lai không thể dùng mãi bài học cũ.
- Bỏ: giả định phần thưởng độc lập. Nhiều chính sách chạy cùng lúc nên phải chia công (xem `design.md` mục 2).

**Chính sách lan ra sao**, Shipan và Volden 2008 ([EconPapers](https://econpapers.repec.org/RePEc:wly:amposc:v:52:y:2008:i:4:p:840-857)) **[phụ: chỉ phần tóm tắt]**
- Lấy: học từ nơi đã làm khác với bắt chước nơi lớn; thành phố lớn học tốt hơn. Trong bản thử, mọi khu, trường, xưởng cùng cấp góp chung một sổ niềm tin, và quyết định "vì thấy nơi khác làm được" ghi rõ nguyên nhân là lần thành công ấy.
- Bỏ: cạnh tranh giữa các thành phố, vì chỉ có một.

## Chính trị
**Democracy 4**, tài liệu sửa đổi ([modding](https://positech.co.uk/democracy4/modding.html), [policies](https://positech.co.uk/democracy4/mod_policies.html), [situations](https://positech.co.uk/democracy4/mod_situations.html)) **[đọc]**
- Lấy: tác dụng là dữ liệu (đích, công thức, độ trễ), không phải mã; "tình huống" có ngưỡng bật và ngưỡng tắt khác nhau để khỏi nhấp nháy; bỏ một chính sách cũng tốn vốn chính trị.
- Bỏ: người chơi thấy trước tác dụng. Ở đây người quyết định không thấy.

**Victoria 3**, nhóm lợi ích ([GameWatcher thuật lại nhật ký số 6](https://www.gamewatcher.com/news/victoria-3-dev-diary-6-interest-groups-political-parties)) **[phụ; diễn đàn Paradox không mở được]**
- Lấy: tiếng nói của một nhóm là phần của nó trong tổng sức mạnh, sức mạnh đến từ của cải và từ lá phiếu. Bản thử viết thành `người^heads × của^coins`, mỗi kiểu cai trị đặt hai số mũ khác nhau.
- Bỏ: ba bậc mạnh, vừa, ngoài lề. Dùng số liên tục.

**Mở rộng quyền bầu cử**, Acemoglu và Robinson 2000, *Why Did the West Extend the Franchise?* **[đọc]**
- Lấy: giới cầm quyền nhường quyền bầu khi sợ nổi dậy; tăng trợ cấp tạm thời không đủ vì không ai tin nó sẽ còn. Đây là lõi của `change()`: đủ ý tưởng cộng đủ oán thì hoặc nhường, hoặc nổi dậy, có khi thua.

**Bầu theo khoảng cách quan điểm**, Laver và Sergenti ([điểm sách ở JASSS](https://jasss.soc.surrey.ac.uk/15/3/reviews/5.html)) **[phụ]**
- Lấy: cử tri chọn người gần mình, cộng phần "không phải chính sách" (quen mặt, công tội đương nhiệm).
- Bỏ: đảng tự dời lập trường mỗi vòng. Phe ở đây cố định lập trường, người thì đổi phe theo hoàn cảnh.

## Kinh tế
**Mark I**, Gualdi và cộng sự, *Tipping points in macroeconomic ABMs* ([arXiv 1307.5319](https://arxiv.org/abs/1307.5319)) **[đọc]**
- Lấy: hãng không tối ưu gì cả, chỉ nhìn hàng ế hay cháy hàng rồi nhích giá hoặc lượng vài phần trăm mỗi quý. Tiền thuê và số thợ xây dùng đúng kiểu nhích này.
- Lấy lời cảnh báo: hệ có hai trạng thái bền, đủ việc và thất nghiệp hàng loạt, đổi một tham số nhỏ là nhảy từ bên này sang bên kia. Vì vậy có phanh ở `pull` và trần nhích mỗi mùa.
- Bỏ: ngân hàng và vỡ nợ dây chuyền.

**JMAB** ([github.com/S120/jmab](https://github.com/S120/jmab)): repo không ghi giấy phép nên không đọc mã, chỉ lấy nguyên tắc tiền phải khớp sổ. Bản thử kiểm: tổng tiền trừ tiền qua cổng thành lệch 0,00. **EURACE** **[không đọc]**.

## Đất và nhà
**UrbanSim, gói developer** ([tài liệu](https://udst.github.io/developer/developer.html), [mã, BSD-3](https://github.com/UDST/developer)) **[đọc]**
- Lấy cả hai ý chính: số căn cần xây tính từ tỉ lệ trống mong muốn, và chỗ xây rút ngẫu nhiên theo mức lời chứ không lấy chỗ lời nhất.
- Bỏ: hồi quy giá đất từ dữ liệu thật. Giá đất ở đây là hàm của khoảng cách, khói, cây.

**Cities: Skylines 1 và 2**, wiki chính thức ([Land value](https://skylines.paradoxwikis.com/Land_value), [Zoning CS2](https://cs2.paradoxwikis.com/Zoning)) **[phụ: trích đoạn]**
- Lấy từ bản 2: không trả nổi tiền thuê thì nhà không được sửa, xuống cấp rồi bỏ hoang. Cũng lấy: công viên nâng giá đất, khói hạ giá.
- Bỏ: thanh nhu cầu nhà, tiệm, xưởng. Nó là con số do luật đặt ra; ở đây thay bằng người có tiền thấy lời.

**Songs of Syx** ([wiki Knowledge](https://songsofsyx.com/wiki/index.php/Knowledge)) **[phụ, trang không mở được]**
- Lấy: kiến thức phải có người giữ, thiếu người thì mất nghề. Trong bản thử, nghề truyền tay mà chưa có máy in thì có thể thất truyền.

## Phát minh
**Arthur và Polak**, *The Evolution of Technology within a Simple Computer Model* (bản Santa Fe 2004-12-042, in 2006) **[đọc]**
- Lấy: cái mới ghép từ cái đã có; cái phức tạp chỉ xuất hiện sau khi nhu cầu đơn giản hơn đã giữ lại viên gạch đơn giản hơn; món mới làm món cũ và cả những thứ dựa vào nó lỗi thời theo từng đợt.
- Lấy một điều họ tự nhận là thiếu: nhu cầu nên do con người trong mô hình sinh ra. Ở đây nhu cầu chính là các vấn đề đang có người nêu.
- Bỏ: ghép tự do. Ghép tự do cần cách chấm điểm tự động (họ có bảng chân trị); đồ vật ngoài đời thì không, và người xem không hiểu được "TECH-712".

## So với những gì đang có
Không tìm thấy trò chơi nào có đủ ba thứ: người quyết định không biết đáp án, mỗi quyết định truy được về một người cụ thể, và thành phố tự đổi thời. Democracy 4 gần nhất ở phần chính sách, nhưng người chơi quyết và thấy trước tác dụng. Đây là phán đoán từ khảo sát ngắn này, không phải kết luận về cả thị trường.
