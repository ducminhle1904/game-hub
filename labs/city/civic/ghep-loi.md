# Ghép `civ/` vào lõi `sim/r2`: cần gì, móc vào đâu, đo lại gì

Chưa ghép. Đợi `sim` xong chuyện đời thường và chuyển sang bản đồ `art/citygen-my`. Từ lúc ghép chỉ còn một lõi: `civ/` và `content/` chép sang `sim/r2`, còn `civic/proto/core` bỏ.

## 1. Lõi phải có thêm gì

**Kiểu dữ liệu** (`core/types.ts`)
| Chỗ | Trường | Ai đọc |
|---|---|---|
| `World` | `civ: Civic` | tất cả |
| `Person` | `bloc`, `comm` (một lượt đi làm quy ra mét đi bộ), `g` (nhóm đang thuộc, dạng bit), `big`, `care`, `careN` | bầu cử, số đo |
| `Household` | `inc`, `burden`, `since`, `leaving`, `med`, `levy` | tiền thuê, viện phí, thuế, dọn đi |
| `Place` | `tier`, `born`, `phase`, `own`, `rent`, `lot`, `site`, `idle` | đất và xây |
| `Org` | `priceK`, `sold`, `quits`, `hurts` | cửa hàng, chỗ làm |
| `CityMap` | `open`, `wet`, `lanes`, `flow`, `ft` | đường mở dần, kẹt |

**Hai hàm trả lời khác theo thời gian.** `eraOf(w)` và `venue(w, kind)` trong `core/world.ts` thôi đọc file thời kỳ cố định, gọi `eraNow`, `kindNow` của `civ/era.ts`. Chỗ nào ở `sim/r2` giữ `Era` trong biến quá một ngày mô phỏng là sai.

**Năm chẵn 12 ngày** (`YEAR_DAYS`). `sim/r2` đổi số này thì sửa cùng lúc: `med`, `levy` (chia 12), `THIN` ở `gauge.ts`, tiền nuôi ở `upkeepDay`.

## 2. Móc vào hàm nào
| File lõi | Móc | Để làm gì |
|---|---|---|
| `gen.ts` | `outfit`, `settle0`, `survey`, `sortPeople`, `sortBlocs`, `elect` | món có sẵn trước, người sau, rồi chia lô, chia phe, chọn người đứng đầu |
| `money.ts` | `civDay` cuối vòng mỗi ngày | một cửa duy nhất cho mọi nhịp ngày, mùa, năm |
| `money.ts` | lương: thuế theo giàu nghèo, `inc`; hàng xuất nhân `civ.pull`; thợ xây gọi `workOn` | ngân sách, cầu bên ngoài, công trường |
| `money.ts` | xưởng lỗ: `trim` trước, `shutDown` sau, nửa năm chỉ sập một xưởng | chống sập dây chuyền |
| `health.ts` | `passOn` khi chết; `giveOnce('birth')`; viện phí cộng `med` | nhà có chủ mới, tiền sinh con |
| `social.ts` | `birthRate` (`civ/root.ts`) thay cả công thức có thai; `giveOnce('wed')`; tiền mừng cưới của thành phố tính vào chỗ xét đủ tiền cưới; đêm khiêu vũ (`civ.ball`) thì người độc thân tìm người độc thân, gặp lại người lần trước | ít trẻ sinh ra |
| `home.ts` | `vacant` theo `FLATS[tier]`; `absent` khi dọn đi; đôi vợ chồng ở chung với người lớn khác thì ra riêng khi có căn trống (lõi cũ: ở chung mãi) | nhà nhiều căn, nhà chật |
| `life.ts` | `comm`; `jam` chỉ tính chuyến đi làm; `leaves`: phí và xe công làm người ta để xe ở nhà; `toll`, `roadCap`; `leaving`; thẻ nơi `care`, `club`, `tea` | đi lại lâu, dọn đi, chỗ mới |
| `rescue.ts` | `crewRole`, `lv('rescuev')` | đội theo thời |
| `crime`, `fire`, `crash`, `world` | `lv(w, hằng số, khu, chỗ làm, hộ)` ở đúng chỗ tung xúc xắc | mọi cách chữa đi qua đây |
| mọi chỗ sinh hay mất tiền | `ext(w, ±x)` | soi sổ: thiếu một chỗ là `audit` báo lệch |

`civ/` không bao giờ được lõi gọi thẳng ngoài các hàm trên.

## 3. Giữ bản của `sim`
- **Hai đội bế một người**: giữ `listHurt` (`core/rescue.ts:30`). Bỏ bản vá của tôi ở `rescue.ts`.
- **Tên người, xưng hô, câu kể**: giữ của `sim`. Bản thử của tôi chỉ ghép tên cho đọc được.
- **Người đang bị bắt làm nô lệ**: `sim` giữ thân phận. `civ/` cần một hàm `free(p)` để không cho họ vào thuê, bỏ việc, bầu, đứng tên nhà; và danh sách họ để lá đơn `plea` do chính họ đứng tên. Bây giờ người đứng tên lấy từ nhóm chống luật.

## 4. Sự kiện mới cần câu kể
`tweak` chỉnh cách làm, `plea` đơn đòi bỏ luật, `struck` luật bị bỏ (với `slavery` dùng câu của `don-xin-tu-do` và `bo-che-do-no-le`), `bust` mất nghề chính, `decay` món hỏng dần, `mended` dựng lại được, `heard` tin về cách làm ở thành phố khác (`x` là mức đỡ theo lời kể, có thể sai; người kể là người mới dọn tới, không có thì là báo). `repeal` có thêm lý do `room`: thôi việc cũ để có người trông việc mới.

## 5. Chuyện của cả thành phố phải phai
- Trong 1 tới 2 năm: mỗi sự kiện cấp thành phố (`act`, `failed`, `repeal`, `struck`, `bust`, `tax`, `regime`...) có hạn làm nguyên nhân. Quá hạn thì `why` không được trỏ tới nữa.
- **Không làm nguyên nhân sức khoẻ cho người không trực tiếp chịu thiệt.** Muốn vào `why` của ốm, căng thẳng, tai nạn, người đó phải có dây nối: mất việc, bị đuổi nhà, tăng tiền thuê, mất người thân. Hiện `feel` ở `learn.ts` rải cho 30% người đang khổ vì vấn đề ấy: khi ghép phải lọc lại theo luật này.
- Kiểm: đếm phần `why` sức khoẻ trỏ tới sự kiện cấp thành phố ở người không có dây nối, phải bằng 0.

## 6. Lỗi phải sửa khi ghép
- `civ/state.ts` dùng `Math.log2`: trái luật lõi (các máy ảo JS không buộc trả cùng bit). Thay bằng bảng 9 số.
- `core/life.ts` đọc `BASE.walk` của `civ/era.ts`; nên đọc từ `eraOf`.

## 7. Phải đo lại sau khi ghép
1. Cùng seed cùng lịch sử, đủ 6 cách chạy. Lưu rồi nạp phải mang theo `civ`.
2. Nhân quả, ổn định: các giới hạn của `sim` và của tôi cùng lúc.
3. Có học so với bốc đại, trên seed mới. Sinh lại `content/far.ts` từ ván bốc đại trên lõi mới, và đừng đo trên chính các seed đã sinh ra nó: lần trước làm vậy thì điểm đẹp giả.
4. Cờ luật: `check/m10-law.ts` và `check/m10b-ep.ts --law <tên>`, 0 lần sai. File sau cần vì `crown-tax`, `red-line` chưa ván nào được ban hành, nên file trước đạt rỗng với hai luật ấy.
5. Từ thuộc địa tới tương lai, gồm phần thụt lùi và bốc thăm.
6. Gói tin khớp thành phố, trên bản đồ `art/citygen-my`: số lô, số khu, bến tàu, cầu đều đổi.
7. Tốc độ ở 1.000 và 3.000 người: phần `civ/` hiện thêm 0,17 và 0,70 ms mỗi giờ mô phỏng.
8. **Nhịp đi lại**: `comm` và `jam` đo bằng mét đi bộ. Bản đồ mới làm quãng đường dài ra thì ngưỡng của `slow-roads` (450, 1.200) phải chỉnh lại.
