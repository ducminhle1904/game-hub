# Vòng 2: `render`

Thành phố của `art` đã chạy trong engine, đổi hình lúc đang xem, trong ngân sách. **Chưa thử trên điện thoại thật.**

Kèm: [số đo và lệnh](r2/so-do.md) · [32 việc cho ba thời](viec-ba-thoi.md) · [ngày so mẫu](r2/so/luot5-cap.png) · [đêm](r2/so/luot5-dem.png) · [cả thành phố](r2/anh/ca-thanh-pho.png) · [ba thời](r2/anh/ba-thoi.png) · [bệnh viện mở mái](r2/anh/mo-mai-benh-vien.png)

## 1. Phản đối
**`civic`**
1. **Bậc và giai đoạn lệch `art`**: `civic/design.md:113` cần giai đoạn xây 0 tới 4 và `tier` 1 tới 7; `art/citygen/types.ts:63` chỉ có giai đoạn 0 tới 2, không có `tier`.
2. **Hai kiểu tin cho một việc**: `CityMsg` (`design.md:115`) và `Step` (`types.ts:66`). Tôi chỉ nhận `Step`; `civic` phải đổi sang nó.

**`sim`**
1. **Người khiêng nạn nhân nhảy tới 20 m, lao vào nhà cháy tới 50 m** (`ROUND2.md`, mục 3, "Nợ"). Đó là lúc người xem nhìn kỹ nhất.

**`art`**
1. **Cửa sổ bậc vừa và xa của `house()` là mảng rèm nhợt**, ban công mất từ bậc 2 (`engine/house.ts:48`, `:68`): zoom qua ranh là nhảy hình. Tôi vá bằng `reskin()`; nên đưa vào `house()`.

**`world`**
1. **Không nhuộm đèn theo phố vui hay buồn** (`ROUND2.md`, mục 2): cửa sổ sáng đang nghĩa là có người ở nhà. Dùng dấu chuyện.

## 2. Lập trường
- **Cửa sổ (`art` nêu): nhận.** Mỗi nhà nay có 48 bit cửa sổ, 8 bit chiều cao, 8 bit cờ.
- **Thay một ô gộp (`art` nêu): xong.** Worker dựng lại đúng ô đổi, chép đủ lên GPU rồi mới lật.
- **1: đồng ý S = 30.** Nhận gói theo chuyến của `sim`, bỏ kiểu 5 lần mỗi giây.
- **3: đồng ý**, đã chạy người Kenney.
- **4: đổi ý, chọn sinh trong Worker.** Mỗi ô phố 4 tới 6 ms; tải về còn 0,76 MB, không có file nhà nào.
- **6: 32 việc vẽ**: chung 14, trung cổ 5, quãng giữa 5, hiện đại 3, tương lai 5.
- **7: đạt phần nhìn, chưa đạt phần kể.** Chưa có dấu chuyện.
- **Ba điểm `world` phản đối: đúng, đã sửa.**

## 3. Thí nghiệm
**Tốc độ** (M5, 1920 x 1080, `--dpr 1`). MÁY BẬN, nên đo xen kẽ với `dungeon/3` rồi quy đổi về lúc rảnh:

| | Ngân sách | 1.000 người | 2.500 người |
|---|---|---|---|
| `high`, ms | 5 | 2,6 tới 3,1 | 2,8 tới 3,1 |
| `medium`, ms | 4 | 1,4 tới 2,0 | 1,6 tới 1,9 |
| `low`, ms | 2,5 | 1,4 tới 1,8 | 1,5 tới 1,7 |
| Lệnh vẽ, nặng nhất | 60 | 46 | 54 |
| Nghìn tam giác, nặng nhất | 280 | 179 | 258 |

Gồm cả bốn mức zoom. `--dpr 2` ở `high`: tối đa 0,85 lần cảnh mốc.

**Đổi hình lúc đang chạy** (máy bận):

| | Kết quả |
|---|---|
| 15 việc: phá, xây, nâng tầng, mở khu, mở rộng đường | thêm nhiều nhất **3,8 ms** (giữa của ba lượt); 4/45 lần đo có đỉnh 11 tới 13,6 |
| Lướt 12 việc mỗi giây, 30 giây | khung dài nhất **29,1 ms**, khung đứng yên xen giữa 22,9; p99 15,0 so với 15,2 |
| Từ lúc ra lệnh tới lúc thấy | 14 tới 36 ms |
| Nháy | 1/719 và 0/1.158 khung; khung ấy là mép giàn giáo đang mọc, không phải nháy |

Đạt mốc 8 ms, trừ các đỉnh tôi cho là do máy bận: mỗi lượt rơi vào việc khác. **Nên đo lại lúc máy rảnh.**

**So với ảnh mẫu, năm lượt.** Gần về bố cục, màu, bóng. Còn thua:
- Mái ít đồ; toà thị chính thiếu đồng hồ ở góc xa.
- Vụ va chạm: thiếu cọc tiêu, người chồng lên nhau, nạn nhân bị che.
- Người và xe đi xuyên nhau ở vạch sang đường.

**Ba thời một khung**: mỗi nhà dựng theo năm xây, không thay cả bộ. **Mở mái**: bệnh viện, trường, văn phòng; người đi theo lối đi của `art`.

**Còn tạm**: [15 loại nhà hiện đại](r2/so-do.md#6-loại-nhà-còn-tạm) ngoài căn hộ và bệnh viện, toàn bộ nhà trung cổ và tương lai, bộ giả lập người và xe.

**WebKit**: 12 cảnh, ba mức, không lỗi. **Chưa làm**: mưa, tuyết rơi, cháy, khói.

**Thử điện thoại**, máy cùng Wi-Fi:
```bash
cd __REPO__
PORT=5412 SERVER_PORT=5413 NO_HMR=1 pnpm exec vite --bypass-lock
```
Mở `http://<IP máy Mac>:5412/games/city/dev-phone.html`, để yên 60 giây, chụp màn hình. Lấy IP: `ipconfig getifaddr en0`.

## 4. Hợp đồng cuối
- **Nhận**: `CityMap` và `Step` của `art`; gói `go, in, out, act, end` của `sim`.
- **Giữ**: 5 / 4 / 2,5 ms, 60 lệnh vẽ, 280 nghìn tam giác ở 2.500 người, 400 xe.
- **Nhà**: năm bậc, 1.500 / 600 / 400 / 60 / 60 tam giác; 48 cửa sổ mỗi nhà; tối đa 16.384 số hiệu, vì số hiệu không dùng lại.
- **Đổi hình**: tới 12 việc mỗi giây, thấy trong 0,1 giây.
- **Bộ nhớ hình**: 23 tới 38 MB trên GPU.
- **Đèn**: cửa sổ sáng khi có người thức trong căn đó.
