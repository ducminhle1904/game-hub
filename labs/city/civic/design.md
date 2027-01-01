# Thiết kế: thành phố tự nhận ra, tự chữa, tự lớn, tự phát minh

Kiểu dữ liệu ở `schema.ts`. Mã ở `proto/civ/` (11 file), nội dung ở `proto/content/`. Mọi trạng thái nằm trong `World.civ`, là dữ liệu trần nên lưu, nạp, chép như phần còn lại.

**Nhịp.** Mỗi ngày: tiền ăn, tiền nhà, trợ cấp, tiền nuôi chính sách, buổi gặp, công trường. Mỗi mùa (3 ngày): giá, đo, học, bầu bán, phát minh, xây. Mỗi năm (12 ngày): định giá đất, chỉnh thuế, chốt sổ.

**Hai cửa duy nhất vào lõi `sim`.**
- `eraOf(w)`, `venue(w, kind)`: trước đọc object `Era` cố định, nay ghép lúc cần từ một bộ số gốc trung cổ × tác dụng của mọi phát minh, luật, cách chữa đang có. Có nhớ kết quả, tính lại khi `civ.rev` đổi.
- `lv(w, 'crash', khu, chỗ làm, hộ)`: hệ số của một hằng số ở đúng phạm vi. Cả thành phố × khu × nơi × hộ.

Nhờ vậy mọi số đều truy được: muốn biết vì sao nhà cháy ít đi thì lọc `civ.mods` theo `blaze`, mỗi dòng có số hiệu sự kiện.

## 1. Nhận ra vấn đề
| Đọc | Ghi |
|---|---|
| hoàn cảnh từng người (thuê nhà, việc, đường đi làm, ốm, nợ), trí nhớ, sổ sự kiện 3 năm | `civ.g` số đo theo phạm vi, `civ.issues`, sự kiện `named` |

- **Than phiền**: đủ tỉ lệ người đang tự mình khổ. Người đứng ra nêu là người gan, quen nhiều, đang căng; nguyên nhân ghi là chuyện của chính họ.
- **Đếm sổ**: mỗi năm một lần, sai ngẫu nhiên theo `noise`. Có thể báo động nhầm.
- **Chuyện xảy ra nhiều**: đủ số sự kiện trong mấy năm.
- **Đơn gửi lên**: khu hay xưởng hết cách thì gửi lên thành phố.

**Kẹt đường** đo bằng cái nặng hơn trong hai cái: một phần tư người đi làm lâu nhất đi bao lâu, và xe đang chậm hơn lúc đường vắng mấy lần. Chỉ đo thời gian tuyệt đối thì thành phố nhỏ không bao giờ thấy kẹt, dù xe chậm hơn 2,6 lần. Ngưỡng của `world` (550 giây) vì vậy hạ còn 450, ghi ở `TUNE` trong `content/index.ts`.

Lúc nêu, máy soi xem có việc nào trước đây đang đẩy đúng số đo này xấu đi không (`PUSH`). Có thì ghi nguyên nhân `sidefx` trỏ về việc ấy. Đây chỉ là ghi lời khai, hậu quả đã tự xảy ra từ trước.

## 2. Vòng học chung cho sáu cấp
Một file `learn.ts` cho hộ, trường, chợ, chỗ làm, khu, thành phố. Khác nhau chỉ ở bảng `PACE` (làm mấy việc một lúc, bao lâu thì xét, nghỉ bao lâu) và ở nội dung.

**Chọn.** Mỗi cách có niềm tin `m` (giảm được bao nhiêu phần) và `n` (chắc cỡ nào). Điểm = rút thử quanh `m`, độ rộng `0,62/√(n+0,6)`, trừ giá so với túi tiền, trừ tiền nuôi mỗi năm so với thu, trừ số lần đã dùng, cộng độ ưa của phe. Lúc lập thành phố, niềm tin là tin đồn ngẫu nhiên, không dính gì tới sự thật.

**Sự thật bị giấu.** `fitOf`: mỗi thành phố hợp với mỗi cách từ 0,2 tới 2,1 lần tác dụng ghi trong dữ liệu. Không ai trong thành phố đọc được số này. Tác dụng phụ thì luôn đủ 1.

**Đo khi nhiều thứ cùng đổi.** Bốn bước:
1. Nền so sánh không phải mùa trước mà là trộn giữa một năm và ba năm gần nhất. Nơi giữ sổ kém (`Regime.blur` lớn) chỉ nhớ năm gần nhất nên hay tưởng việc tự đỡ là công của mình.
2. Dưới cấp thành phố thì trừ đi mức đỡ chung của mọi nơi cùng cấp.
3. Hai cách cùng chữa một việc trong hai năm thì chia công theo niềm tin sẵn có. Vì thế có thể chia sai.
4. Cộng nhiễu theo `blur`. Đo riêng: đếm được số lần "học nhầm".

**Khi nào bỏ.**
- Chữa hỏng, hoặc không ra gì mà tốn kém: gỡ đúng những gì nó đã đặt. Nhà và cầu ở lại.
- Đang chạy tốt nhưng đẩy một vấn đề khác nặng hơn phần nó đỡ: có người đòi bỏ, xác suất tăng theo mức hại trừ 1,5 lần mức lợi. Bản đầu tính tác hại quá tay nên thành phố bỏ cả những cách đang có ích, và học xong còn tệ hơn bốc đại.
- Việc đã xong mà quỹ thiếu: bỏ cho đỡ tốn. Quỹ đủ thì gần như để yên. Quỹ cạn nặng thì cắt cả việc chưa xong, thứ ít đỡ nhất trước. Vài năm sau vấn đề có thể quay lại.

**Chống lặp mãi một cách.** Nghỉ 3 tới 4 năm giữa hai lần, dài thêm 50% mỗi lần dùng; mỗi lần dùng trừ 0,12 điểm; `n` chặn ở 6 (hộ: 16, vì hộ thử nhiều nhất) nên không bao giờ hết nghi ngờ.

**Cách biết là học thật.** So với không chữa thì chưa đủ, vì cứ làm gì đó cũng đỡ. Chế độ bốc đại là phép thử ngẫu nhiên có sẵn: mức đỡ trung bình của từng cách ở đó là sự thật, rồi xem chế độ có học dồn về cách tốt hơn bốc đều bao nhiêu điểm. Phép đo này từng bắt được một lỗi mà tổng gánh nặng không lộ ra.

**Đo được tới đâu.** Hộ gia đình học được, thành phố thì chưa: 60 năm chỉ thử mỗi cách 1,2 lần (hộ 75 lần), nên có học bằng đúng bốc đại. Đề xuất: thử ở một khu trước rồi mới làm cả thành phố. Số ở `REPORT.md` mục 2.

**Bắt chước.** Mọi nơi cùng cấp dùng chung sổ niềm tin. Xưởng này làm được thì xưởng khác tin hơn, và sự kiện `act` của họ ghi nguyên nhân `copy` trỏ về lần thành công ấy.

## 3. Phát minh
| Đọc | Ghi |
|---|---|
| nghề, học vấn, số năm nghề, chuyện buồn riêng, vấn đề đang nêu, món đã có | `civ.tech`, `civ.proj`, `civ.mods`, nơi chốn đổi kiểu, sự kiện `idea fiasco invent took improve lost2` |

- **Ghép**: một món làm được khi mọi thứ trong `from` đang có ít nhất 12% người dùng. Phần tử là mảng thì một trong số đó là đủ, nên mỗi thành phố đi một đường.
- **Ai**: đúng loại chỗ làm, đủ học vấn và tay nghề. Người ấy có tên, và lý do là chuyện của họ.
- **Hỏng**: mỗi mùa thử nhiều nhất một lần. Hỏng có thể cháy, bị thương, mắc nợ, bẽ mặt; cháy và bị thương chạy qua đúng hệ cứu hoả, cứu thương của `sim`. Người ấy mất thì đồng nghiệp thân nối tiếp, không có ai thì dở dang.
- **Lan**: từng hộ, từng xưởng mua. Người khá và ham mới mua trước, rồi tăng theo số người đã dùng. Tác dụng, cả tốt lẫn xấu, nhân với phần người đang dùng.
- **Thay**: món mới chiếm chỗ thì tác dụng món cũ rút dần. Nơi chốn đổi kiểu từng cái một, khi có tiền.
- **Mất nghề**: nghề truyền tay mà chưa có máy in thì hết thợ là mất.
- **Đời sau**: món dùng rộng rồi vẫn được cải tiến, mỗi đời thêm ít hơn. Nhờ vậy hết danh mục vẫn còn việc để nghĩ.
- **Thêm nội dung không sửa lõi**: một phát minh là một dòng dữ liệu. Muốn mở nơi chốn, xe, đội cứu hộ mới thì thêm một món ở `content/pieces.ts` với `need: ['tên-phát-minh']`.

**Nhãn thời kỳ** suy ra từ tám lĩnh vực, mỗi lĩnh vực một bậc 0..4 theo phần món đang được dùng thật. Lõi không bao giờ hỏi nhãn để quyết định.

## 4. Chính trị: một khung, ba bộ số
| Đọc | Ghi |
|---|---|
| hoàn cảnh, của cải, quen biết, lòng oán, vấn đề, kết quả các chính sách | `civ.blocs`, `civ.head`, `civ.regime`, `town.mayor`, `town.tax`, sự kiện `mayor reject rally scandal revolt crushed regime` |

**Phe** sinh từ quyền lợi: mỗi người lớn ngả về phe hợp hoàn cảnh mình nhất, có thói quen giữ lại 0,18 điểm. Mất việc thì đổi phe. Phe có `need` thì chỉ hình thành khi đủ (công đoàn cần ý tưởng công đoàn).

| | Lãnh chúa, phường hội | Hội đồng, thị trưởng | Rút thăm, máy khuyên |
|---|---|---|---|
| Chọn người | con nối cha, không con thì nhà giàu nhất | bầu | bốc thăm trong dân |
| Tiếng nói | của cải nặng | đầu người nặng | đầu người |
| Sổ sách (`blur`) | kém | khá | tốt |
| Theo ý riêng (`will`) | nhiều | ít | rất ít |
| Mất ghế | qua đời, bị lật | hết nhiệm kỳ, tai tiếng, dân oán | hết phiên |

- **Bỏ phiếu**: khoảng cách quan điểm, lời hứa có đúng chỗ mình đau không, quen mặt, công tội đương nhiệm.
- **Phủ quyết**: phe chống nắm quá ngưỡng thì chặn, có tên người đứng ra. Bị chặn thì 3 năm sau mới trình lại.
- **Biểu tình**: người thật kéo tới toà quyền, nên hôm đó xưởng vắng.
- **Tham nhũng**: người cầm quyền kém thật thà bốc của công, viên chức thật thà phát hiện, báo in làm dễ lộ hơn.
- **Đổi kiểu cai trị**: cần ý tưởng (hiến chương, lá phiếu, máy tính) và cần lòng oán đủ nóng. Người cầm quyền tốt bụng thì nhường, không thì nổi dậy, có khi thua.
- **Bốc thăm** chưa ván nào tự đi tới. Ép chạy bằng `check/lots.ts` thì không lỗi.

## 5. Kinh tế
| Đọc | Ghi |
|---|---|
| ca làm, khách, nhà, nợ | tiền của hộ, nơi làm, thành phố; `civ.rentK`, `civ.P`, `org.priceK`, `civ.ext` |

**Chạy trong thành phố**: lương → ăn ở, quán, tiệm → chủ; tiền nhà → đúng người chủ nhà; thuế → lương viên chức, trợ cấp, hưu, công trình; tiền nuôi chính sách 75% quay lại làm công nhật, người thất nghiệp và người nghèo trước.

**Qua cổng thành** (`civ.ext`, ghi từng đồng): tiền bán hàng xuất vào; vật liệu, hàng nhập, phần lời của chủ ở xa đi ra. Kiểm: tổng tiền trừ ròng qua cổng phải đứng yên.

**Giá**: tiền thuê nhích theo tỉ lệ căn trống (mục tiêu 7%), mỗi mùa tối đa −5% tới +3,5%. Quá 14% số hộ cạn tiền thì chủ hết nâng được, quá nữa thì phải hạ; thiếu điều này thì một lần khan nhà kéo nửa thành phố vào nợ. Giá hàng theo năng suất nơi khác và mất mùa. Tiệm tự nhích giá qua vòng học. **Lương**: nơi đang lãi mà thiếu thợ thì trả cao hơn, tới 1,4 lần; lỗ bốn ngày thì hạ. Thiếu luật này, một hộ có năm cơ sở từng giữ 58% tiền của cả thành phố. Sức mua bên ngoài lớn dần theo năng suất và nhích nhẹ theo tiếng tăm (căn bậc bốn của `come`; để thẳng thì bỏ một chính sách mời người là mất một phần ba việc làm), và lợi thế năng suất mòn đi vì nơi khác học theo.

**Quỹ chung** để dành từ nửa năm tới gần một năm chi tiêu: dưới thì nhích thuế lên, trên thì giảm; dư quá một năm rưỡi thì chảy ra ngoài (cống nạp, mua hàng xa).

**Từ ngoài**: mất mùa, chợ lên xuống, người mới tới. Còn lại là hậu quả bên trong.

## 6. Đất và xây dựng
| Đọc | Ghi |
|---|---|
| căn trống, tiền thuê, giá đất, tiền của người giàu, thợ rảnh | `civ.lots`, `civ.sites`, `places[].tier/cond/own/phase`, `map.open/lanes` |

- **Xây nhà**: thiếu căn trống thì người có tiền xét mười chỗ (lô trống hay nâng tầng), tính tiền thuê mười năm trên tiền xây, rút ngẫu nhiên theo mức lời.
- **Tiệm, xưởng**: người tham vọng đủ vốn mở khi bên ngoài còn mua hoặc dân thiếu chỗ mua. **Công trình công**: theo số dân hoặc do một cách chữa.
- **Công trường** lên theo giờ công thật của đội thợ. Người trả hết tiền thì đứng lại; quá hai năm thì bán dở hoặc dọn đi. Việc xếp hàng thì đội thợ tuyển thêm.
- **Xuống cấp** 0,62% mỗi mùa, trống thì nhanh gấp đôi. Chủ còn tiền thì sửa; giá thuê bị ghìm thì ít sửa hẳn.
- **Phá**: trống quá 3 năm và nát, hoặc thừa nhà.
- **Đất**: hết lô thì kẻ phố mới; hết đất bên này thì bắc cầu sang bên kia sông.

**Hợp đồng với `art` và `render`** theo `HOP-DONG.md`: hình thành phố chỉ đổi qua `Step` của `art`, gửi kèm giờ và nguyên nhân: `{ at, ev, step }`.

| Việc trong `civic` | Phát ra |
|---|---|
| cắm mốc | chưa phát gì |
| khởi công (đủ 8% công) | `build`, `raise`, `convert` hoặc `raze` |
| 35%, 70%, xong | mỗi mốc một `stage`; `raze` thì mốc cuối nhà biến mất |
| dựng dở rồi bỏ | `raze` rồi ba `stage` |
| tiệm dọn vào mặt bằng trống | `convert` rồi ba `stage` trong ngày |
| mở phố, công viên, nghĩa địa | `open` |
| mở rộng đường, bắc cầu | `widen`, `bridge` lúc xong |
| nhãn thời kỳ đổi | `phase` |
| nhà cũ đi, cháy rụi, được sửa | `wear` mức 0..3, chỉ khi đổi mức |
| hộ, xưởng mua một phát minh | `tech` cho từng nhà; `building: -1` khi mọi nhà đã có, hay khi món bị thay |

`check/m9-step.ts` dựng lại thành phố chỉ từ gói tin rồi so với lõi. Nó từng bắt được tiệm mới đổi công năng mà không báo.

**Lúc ghép vào bản đồ thật.** Bản thử chạy trên lưới phố của `sim`: không có khu, nên `block` của `open` tạm mang số phố, và nơi công dựng bằng `build` trên một lô thường. Trên bản đồ của `art`, danh sách mười chỗ xét xây lấy từ `options(map, need)` ở `grow.ts` (nó đã liệt kê cả `civic`, `merge`, `renew`); `civic` chỉ chấm điểm và chọn. `signal`, `calm` có trong hợp đồng nhưng chưa cách chữa nào gọi. Nhà trẻ, kho lương, nhà chung, quán trà mượn kiểu nhà gần nhất (`shape.ts`).

## 7. Dân và xe
Đường vắng vì nhà hai bên đã phá thì tai nạn không ai thấy; quá 5 giờ chưa về thì người nhà đi tìm. Sinh: ý muốn có con giảm theo tiền nhà, nhà chật, căng thẳng, giá nuôi con. Đến: chỗ làm trống và nhà trống. Đi: thất nghiệp lâu, vỡ nợ, bị đuổi. Xe: đủ tiền thì mua, nợ thì bán, cũ thì bỏ. Xe thật chạy trên đoạn thật; quá sức chứa thì chậm theo luỹ thừa ba, nên người đi làm trễ, xe cứu thương tới chậm.

## 8. Phanh chống loạn
| Nguy cơ | Phanh |
|---|---|
| Tác dụng cộng dồn vô hạn | mỗi hằng số có trần, sàn ở `era.ts`; đời sau món cũ theo log |
| Kinh tế xoáy | giá nhích có trần mỗi mùa; sức mua ngoài kéo lại; nợ sâu quá thì xoá và ghi sổ |
| Mọi xưởng sập cùng lúc | nơi yếu sập trước; nửa năm sau đó các xưởng khác chỉ co bớt người, chờ đơn hàng dồn về. Thiếu luật này, có năm chỉ còn 25% người có việc |
| Thành phố chữa bằng thuế mãi | thuế kẹp trong khung của kiểu cai trị; tiền nuôi tính vào điểm chọn |
| Quá nhiều việc một lúc | số việc mỗi cấp có trần (thành phố 5) |
| Cùng một cách mãi | mục 2 |
| Sổ phình | vấn đề đã đóng và việc đã xong được cắt; sự kiện do `sim` cắt |

**Chạm trần dân số.** Trần `cap` cố định theo ván. Tới nơi thì người ngoài thôi vào, đất hết, nhà chỉ còn cách nâng tầng, tiền thuê lên. Không ai bị xoá; thành phố thôi rộng ra và bắt đầu cao lên. Có đúng một phanh nhân tạo: từ 94% trần, ý muốn có con giảm dần, tới trần thì bằng 0. Không có nó thì dân từng vượt trần 4,8%.

## 9. Truy ra được vì sao
Mọi `act, site, road, invent, regime, tax…` có `by` (sự kiện gây ra) và `why` (lý do kèm độ nặng). "Vì sao cầu này được xây": `road` ← `act bridge` ← `named slow-roads` ← `fired` của một người vào ca trễ.

## Chưa làm, và vì sao
- **Ngân hàng, vay để xây**: người thiếu tiền thì công trình dở dang. Đủ chuyện để kể, thêm sau.
- **Đảng tự đổi lập trường**, **liên minh**: phe cố định lập trường.
- **Thành phố khác**: chỉ là một cái chợ ở ngoài cổng.
